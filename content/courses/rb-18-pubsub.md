# Level 18 · Publish/Subscribe Middleware & DDS Concepts

> **Key idea:** In a distributed robot or navigation system, the tracking service, the workflow engine and the user interface may be separate threads, processes or computers. They talk through **publish/subscribe middleware**. Producers *publish* typed samples on named **topics**. Consumers *subscribe* without knowing who produces them. **Quality-of-Service (QoS)** policies say how the data behaves: reliable or best-effort, how many samples to keep, whether a late joiner gets the last value. The Data Distribution Service (**DDS**) standard is the common industrial form. This level covers its concepts and builds a small in-process version, so you can see exactly what each policy does.

**What you'll learn**
- Pub/sub vs point-to-point; DDS entities: domain, participant, topic, writer, reader, keys and instances.
- QoS policies: reliability, history, durability, deadline, liveliness, ownership. When to use which.
- Two interaction styles: **data feeds** (state, latest value wins) and **request/reply RPC** (commands with a result).
- IDL, serialisation (CDR) and type evolution without breaking old peers.
- Snapshots and **double/triple buffering** for handing data between threads without blocking.
- Testing and debugging distributed data flows.

**Where this shows up:** ROS 2 (built on DDS), surgical and industrial robots, autonomous vehicles, defence and air-traffic systems.

---

## 1. Why publish/subscribe

| Style | Coupling | Good for |
|---|---|---|
| Direct calls / sockets | sender knows the receiver | simple, fixed pairs |
| Client/server RPC | client knows the server | commands needing a reply |
| **Publish/subscribe** | both know only the *topic* and its *type* | streams of state shared by many consumers |

Pub/sub decouples **in space** (no addresses), **in time** (with durability, a late subscriber still gets data) and **in flow** (the publisher never waits for slow readers, given the right QoS). It's also how you insert recorders, simulators and test harnesses: they're just more participants.

## 2. DDS vocabulary

| Entity | Meaning |
|---|---|
| **Domain** | an isolated "data space" identified by a number; participants in different domains never see each other (useful to separate, say, safety-relevant device traffic from display traffic) |
| **DomainParticipant** | a process's membership in a domain |
| **Topic** | name + data type + QoS, e.g. `"ToolPose"` of type `Pose` |
| **DataWriter / DataReader** | typed endpoints that publish or receive samples on one topic |
| **Key / instance** | fields marked as the key split one topic into *instances*, e.g. one pose stream per tracker id; history and QoS apply per instance |
| **Sample** | one published value plus metadata (timestamp, writer id, sequence number) |
| **Discovery** | participants find each other automatically and match writers to readers with compatible types and QoS |

`read()` leaves samples in the reader's cache. `take()` removes them. A reader can also wait on a *condition* (data available) or use a *listener* callback. Callbacks run on a middleware thread, so they should just hand data off (Level 17).

## 3. QoS policies that matter most

| Policy | Options | Choose |
|---|---|---|
| **Reliability** | BEST_EFFORT / RELIABLE | best effort for high-rate sensor streams where the next sample supersedes the last; reliable for commands, plans and events |
| **History** | KEEP_LAST(n) / KEEP_ALL | keep-last-1 for state; keep-all (bounded by resource limits) for event logs |
| **Durability** | VOLATILE / TRANSIENT_LOCAL / … | transient-local so a late-joining UI immediately gets the current plan |
| **Deadline** | period | detect a publisher that went silent (e.g. tracking stopped) |
| **Liveliness** | automatic / manual, lease | detect a dead participant |
| **Ownership** | shared / exclusive + strength | redundant publishers with automatic fail-over |

A reader's requested QoS must be **compatible** with the writer's offered QoS. For example, a RELIABLE reader doesn't match a BEST_EFFORT writer. Incompatible pairs silently don't connect, which is the most common "why don't I get data?" bug. Middleware reports it as a status; log those statuses.

## 4. Data feeds vs RPC

**Data feed (state):** the producer publishes the latest view model, pose or status whenever it changes. Consumers call something like `getIfNew()`, or keep a `version` and copy only when it changed. Missing an intermediate sample is fine.

**Request/reply (command):** "accept registration", "set cut depth". Modelled with a request topic and a reply topic:
- Each request carries a **correlation id** (and the requester's id).
- The server executes it **on the thread that owns the data**. A middleware listener only enqueues it into a *dispatcher* that the control thread drains (Level 17).
- The reply carries the same correlation id, a status, and an error message.
- The client applies a **timeout**: no reply in time means a failed command, shown to the user. It never means "assume success".

## 5. IDL, serialisation and type evolution

Types are declared in **IDL** (Interface Definition Language) and code-generated into C++ structs and serialisers:

```text
// no-test (IDL, not C++)
module nav {
  struct Pose {
    @key long trackerId;
    double t[3];
    double q[4];          // unit quaternion (w, x, y, z)
    unsigned long long stampNs;
  };
};
```

On the wire, DDS uses **CDR** (Common Data Representation): primitives aligned to their size, a byte-order flag, strings as length + bytes. Type evolution uses **extensibility** annotations. *Appendable* types may add fields at the end: old readers ignore them, and new readers fill in defaults when they're missing. *Mutable* types tag each member, so it can be added, removed or reordered. *Final* types never change.

Rules for safe evolution: never reuse or reorder existing fields of an appendable type; give new fields sensible defaults; version your topics when semantics change.

## 6. Snapshots and double buffering

A **snapshot** is a consistent copy of several related values taken at one instant: e.g. all tracker poses from the same camera frame. The service thread builds it; consumers read a whole snapshot, never fields from different frames.

To hand snapshots between threads without blocking:
- **Double buffering** (front/back + swap under a short lock): simple; the writer may wait briefly.
- **Triple buffering** (lock-free): the writer always has a free buffer and the reader always has a complete one. The newest buffer is exchanged through one atomic index. Writer and reader never block each other, and intermediate values may be skipped (that's fine for state).

---

## 7. A tiny typed bus with QoS (in-process)

```cpp
#include <cstdio>
#include <deque>
#include <functional>
#include <map>
#include <memory>
#include <optional>
#include <string>
#include <vector>

enum class Durability { Volatile, TransientLocal };

struct Qos {
    int historyDepth = 1;                 // KEEP_LAST(n)
    Durability durability = Durability::Volatile;
};

template <class T>
struct Sample {
    long seq;
    T value;
};

template <class T>
class Topic;

template <class T>
class Reader {
public:
    explicit Reader(int depth) : depth_(depth) {}
    std::vector<Sample<T>> take() {                     // remove and return everything queued
        std::vector<Sample<T>> out(q_.begin(), q_.end());
        q_.clear();
        return out;
    }
    std::optional<T> latest() const { return q_.empty() ? std::nullopt : std::optional<T>(q_.back().value); }
    int dropped() const { return dropped_; }

private:
    friend class Topic<T>;
    void deliver(const Sample<T>& s) {
        q_.push_back(s);
        if (static_cast<int>(q_.size()) > depth_) {     // KEEP_LAST: oldest is overwritten
            q_.pop_front();
            ++dropped_;
        }
    }
    int depth_, dropped_ = 0;
    std::deque<Sample<T>> q_;
};

template <class T>
class Topic {
public:
    Topic(std::string name, Qos qos) : name_(std::move(name)), qos_(qos) {}
    void write(const T& v) {
        Sample<T> s{++seq_, v};
        if (qos_.durability == Durability::TransientLocal) {
            last_ = s;
        }
        for (auto& r : readers_) {
            r->deliver(s);
        }
    }
    std::shared_ptr<Reader<T>> subscribe(int depth) {
        auto r = std::make_shared<Reader<T>>(depth);
        if (last_) {
            r->deliver(*last_);                         // late joiner gets the last value
        }
        readers_.push_back(r);
        return r;
    }
    const std::string& name() const { return name_; }

private:
    std::string name_;
    Qos qos_;
    long seq_ = 0;
    std::optional<Sample<T>> last_;
    std::vector<std::shared_ptr<Reader<T>>> readers_;
};

struct Pose {
    int trackerId;
    double x;
};
struct Plan {
    std::string implant;
    double depthMm;
};

int main() {
    Topic<Pose> poses("ToolPose", {1, Durability::Volatile});
    Topic<Plan> plan("Plan", {1, Durability::TransientLocal});

    auto controlPoses = poses.subscribe(1);          // control loop: latest pose only
    auto recorder = poses.subscribe(100);            // recorder: keeps a history
    plan.write({"size 4", 9.0});
    plan.write({"size 5", 9.5});                     // the plan changed before the UI started

    for (int i = 1; i <= 10; ++i) {
        poses.write({7, 0.5 * i});
    }
    auto latest = controlPoses->take();
    std::printf("control reader (KEEP_LAST 1): got %zu sample, seq %ld x=%.1f, %d overwritten\n", latest.size(),
                latest.back().seq, latest.back().value.x, controlPoses->dropped());
    std::printf("recorder (KEEP_LAST 100): got %zu samples\n", recorder->take().size());

    auto lateUi = plan.subscribe(1);                 // UI starts late
    auto p = lateUi->latest();
    std::printf("late-joining UI sees plan: %s at %.1f mm (transient-local durability)\n", p->implant.c_str(), p->depthMm);
    auto lateRecorder = poses.subscribe(10);
    std::printf("late-joining pose reader sees %zu samples (volatile: nothing from the past)\n", lateRecorder->take().size());
    return 0;
}
```

A real middleware adds discovery, transports, threads, keyed instances and QoS matching, but the observable behaviour of these two policies is exactly this.

---

## 8. Request/reply with correlation ids and timeouts

```cpp
#include <cstdio>
#include <deque>
#include <functional>
#include <map>
#include <string>

struct Request {
    long id;
    std::string op;
    double arg;
};
struct Reply {
    long id;
    bool ok;
    std::string message;
};

// The server side: a dispatcher queue drained by the thread that owns the data.
class Server {
public:
    void enqueue(const Request& r) { inbox_.push_back(r); }      // called from the middleware's thread
    std::deque<Reply> process() {                              // called on the control thread
        std::deque<Reply> out;
        while (!inbox_.empty()) {
            Request r = inbox_.front();
            inbox_.pop_front();
            if (r.op == "set-depth") {
                if (r.arg < 0 || r.arg > 12) {
                    out.push_back({r.id, false, "depth out of range"});
                } else {
                    depth_ = r.arg;
                    out.push_back({r.id, true, "depth set"});
                }
            } else {
                out.push_back({r.id, false, "unknown operation"});
            }
        }
        return out;
    }
    double depth() const { return depth_; }

private:
    std::deque<Request> inbox_;
    double depth_ = 9.0;
};

// The client side: remembers outstanding requests and expires them.
class Client {
public:
    long send(Server& s, const std::string& op, double arg, int nowMs, bool lost = false) {
        long id = ++next_;
        pending_[id] = {op, nowMs};
        if (!lost) {
            s.enqueue({id, op, arg});
        }
        return id;
    }
    void receive(const Reply& r) {
        auto it = pending_.find(r.id);
        if (it == pending_.end()) {
            std::printf("  reply %ld ignored (unknown or already timed out)\n", r.id);
            return;
        }
        std::printf("  reply %ld (%s): %s - %s\n", r.id, it->second.op.c_str(), r.ok ? "OK" : "FAILED", r.message.c_str());
        pending_.erase(it);
    }
    void expire(int nowMs, int timeoutMs) {
        for (auto it = pending_.begin(); it != pending_.end();) {
            if (nowMs - it->second.sentMs > timeoutMs) {
                std::printf("  request %ld (%s) TIMED OUT -> report failure to the user\n", it->first, it->second.op.c_str());
                it = pending_.erase(it);
            } else {
                ++it;
            }
        }
    }

private:
    struct Pending {
        std::string op;
        int sentMs;
    };
    long next_ = 0;
    std::map<long, Pending> pending_;
};

int main() {
    Server server;
    Client ui;
    ui.send(server, "set-depth", 10.5, 0);
    ui.send(server, "set-depth", 30.0, 0);           // invalid
    ui.send(server, "set-depth", 11.0, 0, true);     // this request is lost in transit
    ui.send(server, "self-destruct", 0, 0);
    std::printf("control tick processes requests:\n");
    for (const auto& r : server.process()) {
        ui.receive(r);
    }
    std::printf("depth now %.1f mm\n", server.depth());
    std::printf("at t = 600 ms the client checks timeouts (500 ms):\n");
    ui.expire(600, 500);
    return 0;
}
```

---

## 9. Serialisation with versioning

```cpp
#include <cassert>
#include <cstdint>
#include <cstdio>
#include <cstring>
#include <stdexcept>
#include <string>
#include <vector>

// A minimal CDR-like little-endian encoder: aligned primitives, length-prefixed strings.
class Writer {
public:
    template <class T>
    void put(T v) {
        align(sizeof(T));
        unsigned char b[sizeof(T)];
        std::memcpy(b, &v, sizeof(T));               // (assumes a little-endian host, as x86 and ARM are)
        buf.insert(buf.end(), b, b + sizeof(T));
    }
    void putString(const std::string& s) {
        put<std::uint32_t>(static_cast<std::uint32_t>(s.size()));
        buf.insert(buf.end(), s.begin(), s.end());
    }
    std::vector<unsigned char> buf;

private:
    void align(std::size_t n) {
        while (buf.size() % n) buf.push_back(0);
    }
};

class Reader {
public:
    explicit Reader(const std::vector<unsigned char>& b) : buf_(b) {}
    template <class T>
    T get() {
        align(sizeof(T));
        if (pos_ + sizeof(T) > buf_.size()) throw std::out_of_range("truncated");
        T v;
        std::memcpy(&v, buf_.data() + pos_, sizeof(T));
        pos_ += sizeof(T);
        return v;
    }
    std::string getString() {
        auto n = get<std::uint32_t>();
        if (pos_ + n > buf_.size()) throw std::out_of_range("truncated string");
        std::string s(buf_.begin() + pos_, buf_.begin() + pos_ + n);
        pos_ += n;
        return s;
    }
    bool atEnd() const { return pos_ >= buf_.size(); }

private:
    void align(std::size_t n) {
        while (pos_ % n) ++pos_;
    }
    const std::vector<unsigned char>& buf_;
    std::size_t pos_ = 0;
};

// "Appendable" evolution: v2 adds a field at the end. Each message starts with its payload length.
struct StatusV1 {
    std::int32_t step;
    std::string text;
};
struct StatusV2 {
    std::int32_t step;
    std::string text;
    double progress = -1;                            // new in v2; default when absent
};

std::vector<unsigned char> encodeV2(const StatusV2& s) {
    Writer w;
    w.put<std::int32_t>(s.step);
    w.putString(s.text);
    w.put<double>(s.progress);
    return w.buf;
}
std::vector<unsigned char> encodeV1(const StatusV1& s) {
    Writer w;
    w.put<std::int32_t>(s.step);
    w.putString(s.text);
    return w.buf;
}
StatusV1 decodeV1(const std::vector<unsigned char>& b) {      // old reader: ignores trailing bytes
    Reader r(b);
    StatusV1 s;
    s.step = r.get<std::int32_t>();
    s.text = r.getString();
    return s;
}
StatusV2 decodeV2(const std::vector<unsigned char>& b) {      // new reader: default if the field is absent
    Reader r(b);
    StatusV2 s;
    s.step = r.get<std::int32_t>();
    s.text = r.getString();
    if (!r.atEnd()) s.progress = r.get<double>();
    return s;
}

int main() {
    auto v2bytes = encodeV2({3, "registering", 0.4});
    auto v1bytes = encodeV1({3, "registering"});
    std::printf("v2 message: %zu bytes (int32, len+string, padding to 8, double)\n", v2bytes.size());
    auto oldReadsNew = decodeV1(v2bytes);
    auto newReadsOld = decodeV2(v1bytes);
    auto newReadsNew = decodeV2(v2bytes);
    std::printf("old reader, new data:  step %d '%s'\n", oldReadsNew.step, oldReadsNew.text.c_str());
    std::printf("new reader, old data:  step %d '%s' progress %.1f (default)\n", newReadsOld.step, newReadsOld.text.c_str(),
                newReadsOld.progress);
    std::printf("new reader, new data:  step %d '%s' progress %.1f\n", newReadsNew.step, newReadsNew.text.c_str(),
                newReadsNew.progress);
    v2bytes.resize(6);
    try {
        decodeV2(v2bytes);
    } catch (const std::exception& e) {
        std::printf("truncated message rejected: %s\n", e.what());
    }
    return 0;
}
```

The 32-byte size comes from: 4 (int32) + 4 (length) + 11 ("registering") = 19, padded to 24 for the 8-byte double, + 8 = 32. Alignment padding is part of the wire format, so both sides must agree on it. That's why generated code is preferred to hand-written serialisers.

---

## 10. Lock-free triple buffer for snapshots

```cpp
#include <array>
#include <atomic>
#include <cstdio>
#include <thread>

struct Snapshot {
    long frame = 0;
    double femur[3] = {0, 0, 0};
    double tibia[3] = {0, 0, 0};                     // all six values must come from the same frame
};

class TripleBuffer {
public:
    Snapshot& writeBuffer() { return buf_[w_]; }
    void publish() {                                  // writer: hand over the buffer just filled
        int old = mid_.exchange(w_ | kFresh, std::memory_order_acq_rel);
        w_ = old & kIndex;
    }
    const Snapshot* readLatest() {                    // reader: swap in the newest if there is one
        if (mid_.load(std::memory_order_acquire) & kFresh) {
            int old = mid_.exchange(r_, std::memory_order_acq_rel);
            r_ = old & kIndex;
            return &buf_[r_];
        }
        return nullptr;                               // nothing new since the last read
    }

private:
    static constexpr int kFresh = 4, kIndex = 3;
    std::array<Snapshot, 3> buf_{};
    int w_ = 0, r_ = 1;                               // each used by one thread only
    std::atomic<int> mid_{2};
};

int main() {
    TripleBuffer tb;
    std::atomic<bool> done{false};
    const long frames = 200000;
    std::thread writer([&] {
        for (long f = 1; f <= frames; ++f) {
            Snapshot& s = tb.writeBuffer();
            s.frame = f;
            for (int i = 0; i < 3; ++i) {
                s.femur[i] = f + i;
                s.tibia[i] = f + i;
            }
            tb.publish();
        }
        done = true;
    });
    long reads = 0, torn = 0, outOfOrder = 0, lastFrame = 0;
    while (!done || lastFrame < frames) {
        if (const Snapshot* s = tb.readLatest()) {
            ++reads;
            for (int i = 0; i < 3; ++i) {
                torn += s->femur[i] != s->frame + i || s->tibia[i] != s->frame + i;
            }
            outOfOrder += s->frame <= lastFrame;
            lastFrame = s->frame;
        }
    }
    writer.join();
    std::printf("writer published %ld frames; reader got %ld snapshots (skipping is expected)\n", frames, reads);
    std::printf("torn snapshots: %ld, out-of-order: %ld, last frame seen: %ld\n", torn, outOfOrder, lastFrame);
    return torn == 0 && outOfOrder == 0 && lastFrame == frames ? 0 : 1;
}
```

Neither side ever waits for the other. The reader sees a strictly increasing sequence of complete snapshots, and the last one it sees is the final frame. Run it under `-fsanitize=thread` to confirm there are no data races.

---

## 11. Common mistakes

| Mistake | Effect | Fix |
|---|---|---|
| Incompatible QoS between writer and reader | they silently never match | log QoS-incompatibility statuses; share QoS profiles |
| RELIABLE + KEEP_ALL for high-rate sensor data | memory growth, latency spikes when a reader is slow | BEST_EFFORT + KEEP_LAST(1) for state streams |
| Doing heavy work in middleware listener callbacks | blocks the middleware's threads | enqueue and return |
| No timeout on RPC | the UI hangs on a lost request | correlation id + timeout → explicit failure |
| Assuming success when the reply is missing | the user believes a command happened | missing reply = failure |
| Reordering or reusing fields in an evolving type | old peers misinterpret data | append only; version topics when semantics change |
| Reading related fields from different samples | inconsistent geometry (poses from different frames) | snapshots |

---

## Quiz

:::quiz Pub/sub and DDS
? Which QoS combination fits a 300 Hz tool-pose stream consumed by a control loop?
- [ ] RELIABLE, KEEP_ALL, TRANSIENT_LOCAL
- [x] BEST_EFFORT, KEEP_LAST(1), VOLATILE
- [ ] RELIABLE, KEEP_LAST(1000), TRANSIENT_LOCAL
> The next sample replaces the last one. Retransmitting old poses only adds latency.

? A UI starts after the plan was published. Which policy makes it receive the current plan immediately?
- [ ] reliability RELIABLE
- [ ] deadline
- [x] durability TRANSIENT_LOCAL
> The writer keeps the last sample(s) and sends them to late joiners.

? A reader requests RELIABLE but the writer offers BEST_EFFORT. What happens?
- [x] they don't match; no data flows, and an incompatibility status is raised
- [ ] the reader receives data best-effort
- [ ] the writer is upgraded to reliable
> A requested QoS must be at most as strict as the offered one.

? What is the role of a correlation id in request/reply over pub/sub?
- [ ] to encrypt the request
- [x] to match each reply to its request (and detect late or unknown replies)
- [ ] to choose the topic
> Replies may arrive out of order or after a timeout.

? A command's reply never arrives within the timeout. What should the client do?
- [x] treat it as failed and tell the user (and only retry if the command is idempotent)
- [ ] assume it succeeded
- [ ] resend it forever
> Silence isn't success.

? A topic type is "appendable" and v2 adds a field at the end. What happens when a v1 reader receives v2 data?
- [ ] it crashes
- [ ] it reads garbage into the existing fields
- [x] it reads the fields it knows and ignores the rest
> That is the point of appendable extensibility.

? Why use a triple buffer instead of a single mutex-protected struct for 300 Hz snapshots?
- [x] neither the writer nor the reader ever blocks, and the reader always gets a complete, newest snapshot
- [ ] it uses less memory
- [ ] mutexes don't work across threads
> Intermediate frames may be skipped, which is fine for state.
:::

---

## Practice

1. Add **keyed instances** to `Topic<Pose>`: history is kept per `trackerId`, so a KEEP_LAST(1) reader holds the latest pose *of each tracker*.
2. Add a **deadline** check: a reader records the time of the last sample and reports a "deadline missed" status if more than `period` passes without one.
3. Encode the `Pose` IDL type from section 5 with the `Writer` class and compute its size by hand before running it.

:::details Show solution
```cpp
#include <cstdint>
#include <cstdio>
#include <cstring>
#include <map>
#include <vector>

struct Pose {
    int trackerId;
    double x;
};

// 1. Keyed KEEP_LAST(1) reader: one slot per instance key.
class KeyedLatestReader {
public:
    void deliver(const Pose& p) { latest_[p.trackerId] = p; }
    const std::map<int, Pose>& all() const { return latest_; }

private:
    std::map<int, Pose> latest_;
};

// 2. Deadline monitor.
class DeadlineMonitor {
public:
    explicit DeadlineMonitor(int periodMs) : period_(periodMs) {}
    void onSample(int nowMs) { last_ = nowMs; }
    bool missed(int nowMs) const { return nowMs - last_ > period_; }

private:
    int period_, last_ = 0;
};

// 3. Writer as in section 9.
class Writer {
public:
    template <class T>
    void put(T v) {
        while (buf.size() % sizeof(T)) buf.push_back(0);
        unsigned char b[sizeof(T)];
        std::memcpy(b, &v, sizeof(T));
        buf.insert(buf.end(), b, b + sizeof(T));
    }
    std::vector<unsigned char> buf;
};

int main() {
    KeyedLatestReader r;
    for (int i = 0; i < 6; ++i) {
        r.deliver({i % 3, 1.0 * i});                 // trackers 0, 1, 2 interleaved
    }
    for (auto& [id, p] : r.all()) {
        std::printf("1. tracker %d latest x = %.1f\n", id, p.x);
    }

    DeadlineMonitor dm(20);
    for (int t : {0, 10, 20, 30}) dm.onSample(t);
    std::printf("2. at t=45: %s; at t=55: %s\n", dm.missed(45) ? "missed" : "ok", dm.missed(55) ? "missed" : "ok");

    Writer w;
    w.put<std::int32_t>(7);                          // trackerId: 4 bytes
    for (int i = 0; i < 3; ++i) w.put<double>(0.0);  // pad to 8, then 24 bytes
    for (int i = 0; i < 4; ++i) w.put<double>(0.0);  // 32 bytes
    w.put<std::uint64_t>(123);                       // 8 bytes
    std::printf("3. Pose encodes to %zu bytes (4 + 4 padding + 24 + 32 + 8 = 72)\n", w.buf.size());
    return 0;
}
```
:::

---

## Papers & further reading

- **Object Management Group — *Data Distribution Service (DDS) specification*, v1.4,** 2015. The standard: entities and QoS.
- **OMG — *DDS Interoperability Wire Protocol (DDSI-RTPS)*, v2.5,** 2022.
- **OMG — *Extensible and Dynamic Topic Types for DDS (DDS-XTypes)*, v1.3,** 2020. Appendable/mutable types.
- **P. Th. Eugster, P. A. Felber, R. Guerraoui, A.-M. Kermarrec — "The many faces of publish/subscribe,"** *ACM Computing Surveys* 35(2), 2003.
- **G. Pardo-Castellote — "OMG Data-Distribution Service: architectural overview,"** *ICDCS Workshops* 2003.
- **S. Macenski, T. Foote, B. Gerkey, C. Lalancette, W. Woodall — "Robot Operating System 2: Design, architecture, and uses in the wild,"** *Science Robotics* 7(66), 2022.

## External resources

- **ROS 2 documentation: "About Quality of Service settings"** (docs.ros.org).
- **Eclipse Cyclone DDS** and **eProsima Fast DDS**: open-source DDS implementations with tutorials.
- **OMG DDS portal** (dds-foundation.org).
