# Level 17 · Layers, Startup & the Threading Model

> **Key idea:** A navigation or robotics application is not one loop. It is a few **threads with clear owners**. A **control thread** runs the workflow state machine and all safety-relevant logic at a fixed rate. A **UI thread** draws at the display rate and turns clicks into requests. A **service thread** talks to devices and middleware. **Worker threads** run long computations such as registration. Correctness comes from rules about *who owns which data* and *how data crosses threads*: copy-under-lock snapshots, request queues, double buffers. Locking things ad hoc isn't enough.

**What you'll learn**
- Layered architecture: what goes in each layer and why dependencies point one way.
- MVC and MVVM, and the "hybrid" form used when the model lives on a different thread from the view.
- A startup sequence that fails safely, and a shutdown that releases things in reverse order.
- The control / UI / service / worker thread model, fixed-rate loops and their overruns.
- Cross-thread patterns: request queues, snapshots, and futures for async work.
- What to do with exceptions on a thread, and why "safe state" beats "crash".

**Where this shows up:** any interactive system with hardware in the loop: surgical navigation, robot cells, drones, medical imaging consoles.

---

## 1. Layers

| Layer | Contains | Example responsibilities |
|---|---|---|
| **Application** | executables, startup, thread wiring, configuration | `main`, choosing which workflow to load |
| **Presentation** | views, view models, input handling | 3D scene, buttons, guidance graphics |
| **Workflow / procedure** | state machine, procedure data, computations (Levels 19–20) | "registration step complete?", plan updates |
| **Domain libraries** | pure maths and algorithms (Levels 1–16) | transforms, registration, voxels, statistics |
| **Communication** | middleware, serialisation, device protocols (Level 18) | tracking feed, tool commands |
| **Platform / drivers** | OS, timing, hardware access | camera driver, clocks, logging |

**Rule:** a layer may depend on the layers **below** it, never above. The maths library doesn't know there is a UI. When a lower layer must call back up (e.g. "new tracking frame arrived"), it does so through an **interface** or callback the upper layer registers: **dependency inversion**.

Why it matters:
- Domain libraries become unit-testable without hardware or a screen (every code block in this course is such a test).
- Safety analysis can focus on a smaller set of components.
- A different UI, or simulated devices, can be swapped in.

## 2. MVC, MVVM and the threaded "hybrid"

| Pattern | Model | View | Glue |
|---|---|---|---|
| **MVC** | data + rules | draws the model | *Controller* turns input into model changes |
| **MVVM** | data + rules | binds to the view model | *ViewModel* exposes view-ready state (strings, colours, enabled flags) and *commands* |

In a real-time system, the model (procedure data, registration results, voxel state) is **owned by the control thread**. The view runs on the **UI thread**. So the "binding" can't be a direct pointer. It becomes:

1. The control thread computes a **view-model snapshot**: a plain struct, copied under a short lock (or published on a feed, Level 18).
2. The UI thread draws from its latest copy.
3. User actions become **requests** (command objects, Level 20) pushed to a queue the control thread drains at the start of each tick.

The UI never mutates the model directly, and the control thread never waits on the UI.

## 3. Startup and shutdown

A typical startup order, each step depending on the previous one:

1. Logging and configuration (so every later failure is recorded).
2. Persistent data (databases, calibration files): **validate** checksums and versions.
3. Communication layer: participants, topics, device connections.
4. Workflow: construct the state machine and initial procedure data.
5. Threads: start the service thread, then the UI thread (wait for "graphics ready"), then the control loop.

**Failure handling:** if step k fails, undo steps k−1 … 1 in **reverse** order and show a clear error. Don't continue half-initialised. In C++ that is RAII: each step is an object whose destructor undoes it. Objects declared later are destroyed first, so reverse order comes for free.

**Shutdown:** request stop → threads finish their current tick → join in reverse start order → flush logs. Never `detach` a thread that touches shared state, and never kill one mid-tick.

## 4. The thread model

| Thread | Rate | Owns | Must never |
|---|---|---|---|
| **Control** | fixed, hundreds of Hz | workflow state, procedure model, safety checks, tool commands | block on UI, disk or network |
| **UI** | display rate (~60 Hz) | views, input | modify the model directly |
| **Service** | fixed or event-driven | device and middleware I/O, snapshots of incoming data | run workflow logic |
| **Workers** | on demand | one long computation each (registration, model fitting) | touch the model except through their result |

**Fixed-rate loops.** Use an absolute schedule: `next += period; sleep_until(next)`. `sleep_for(period)` after the work drifts by the work time every tick. Count **overruns** (ticks where the work exceeded the period) and log them. An occasional overrun is a warning. Repeated overruns mean the budget is wrong, and the system should degrade safely.

**Thread-ownership checks.** Record each thread's id at startup and assert in debug builds that functions like `processRequests()` run on the control thread. That catches a whole class of bugs immediately.

## 5. Crossing threads safely

| Need | Pattern | Notes |
|---|---|---|
| UI → control: "do X" | **request queue** (commands) | the control thread drains it at a known point in the tick |
| control → UI: "here's the state" | **snapshot / view model**, copied under a short lock or double-buffered | the UI may skip frames; it never sees half-updated data |
| service → control: latest tracking | **latest-value slot** (overwrite, don't queue) | old poses are useless, so keep only the newest |
| control → worker → control | **future/promise** or a result slot polled each tick | the control loop never blocks waiting |
| Many readers, rare writers | copy-on-write `shared_ptr<const T>` | readers grab a pointer; writers publish a new one |

**Exceptions.** An exception escaping a `std::thread` calls `std::terminate`. Catch at the top of every thread function, store it (`std::exception_ptr`), and signal the control thread. The control thread moves the system to a **safe state**: stop the tool, show the error, allow recovery. Then the main thread can rethrow or log it after joining.

---

## 6. A three-thread skeleton in C++

```cpp
#include <atomic>
#include <chrono>
#include <condition_variable>
#include <cstdio>
#include <deque>
#include <mutex>
#include <optional>
#include <stdexcept>
#include <string>
#include <thread>
#include <vector>

using Clock = std::chrono::steady_clock;
using namespace std::chrono_literals;

// --- A small thread-safe request queue (UI -> control). ---
template <class T>
class RequestQueue {
public:
    void push(T v) {
        std::lock_guard lk(m_);
        q_.push_back(std::move(v));
    }
    std::vector<T> drain() {                        // take everything at once: one short lock per tick
        std::lock_guard lk(m_);
        std::vector<T> out(q_.begin(), q_.end());
        q_.clear();
        return out;
    }

private:
    std::mutex m_;
    std::deque<T> q_;
};

// --- Latest-value slot (service -> control, control -> UI). ---
template <class T>
class LatestValue {
public:
    void publish(const T& v) {
        std::lock_guard lk(m_);
        v_ = v;
        ++version_;
    }
    // Returns a copy only if newer than what the caller has seen.
    std::optional<T> getIfNew(unsigned long& seen) const {
        std::lock_guard lk(m_);
        if (version_ == seen) {
            return std::nullopt;
        }
        seen = version_;
        return v_;
    }

private:
    mutable std::mutex m_;
    T v_{};
    unsigned long version_ = 0;
};

struct TrackingFrame {                               // written by the service thread
    long seq = 0;
    double x = 0, xCopy = 0;                          // two fields that must always agree (detects torn reads)
};
struct ViewModel {                                   // written by the control thread, drawn by the UI
    long tick = 0;
    std::string step;
    double toolX = 0;
    int requestsHandled = 0;
};

int main() {
    RequestQueue<std::string> requests;
    LatestValue<TrackingFrame> tracking;
    LatestValue<ViewModel> view;
    std::atomic<bool> stop{false};

    // Service thread: produces tracking frames at ~100 Hz.
    std::thread service([&] {
        TrackingFrame f;
        auto next = Clock::now();
        while (!stop) {
            ++f.seq;
            f.x = f.xCopy = 0.1 * f.seq;
            tracking.publish(f);
            next += 10ms;
            std::this_thread::sleep_until(next);
        }
    });

    // UI thread: draws at ~30 Hz and sends a few user requests.
    std::vector<std::string> drawn;
    std::thread ui([&] {
        unsigned long seen = 0;
        int frame = 0;
        auto next = Clock::now();
        while (!stop) {
            if (auto vm = view.getIfNew(seen)) {
                if (drawn.empty() || drawn.back() != vm->step) {
                    drawn.push_back(vm->step);       // "draw" each new step (only the UI thread touches `drawn`)
                }
            }
            if (frame == 3) requests.push("start-registration");
            if (frame == 6) requests.push("accept-registration");
            if (frame == 9) requests.push("start-cutting");
            ++frame;
            next += 33ms;
            std::this_thread::sleep_until(next);
        }
    });

    // Control thread: the main loop at 200 Hz (period 5 ms) owns the workflow.
    std::string step = "idle";
    long ticks = 0, overruns = 0, torn = 0, framesUsed = 0;
    int handled = 0;
    std::vector<std::string> log;
    std::thread control([&] {
        unsigned long seenTracking = 0;
        double toolX = 0;
        const auto period = 5ms;
        auto next = Clock::now();
        auto end = next + 600ms;
        while (Clock::now() < end) {
            for (auto& r : requests.drain()) {       // 1. inputs
                log.push_back(step + " + " + r);
                if (r == "start-registration" && step == "idle") step = "registering";
                else if (r == "accept-registration" && step == "registering") step = "planned";
                else if (r == "start-cutting" && step == "planned") step = "cutting";
                ++handled;
            }
            if (auto f = tracking.getIfNew(seenTracking)) {   // 2. latest sensor data
                torn += f->x != f->xCopy;
                toolX = f->x;
                ++framesUsed;
            }
            view.publish({ticks, step, toolX, handled});      // 3. outputs for the UI
            ++ticks;
            next += period;                                   // 4. absolute schedule
            if (Clock::now() > next) {
                ++overruns;
            }
            std::this_thread::sleep_until(next);
        }
        stop = true;                                          // control decides when the session ends
    });

    control.join();                                           // join in reverse dependency order
    ui.join();
    service.join();

    for (auto& l : log) std::printf("request: %s\n", l.c_str());
    std::printf("final step: %s, requests handled: %d\n", step.c_str(), handled);
    std::printf("control ticks: %ld (expected ~120), overruns: %ld\n", ticks, overruns);
    std::printf("tracking frames used: %ld (service ran ~60), torn reads: %ld\n", framesUsed, torn);
    std::printf("UI drew steps:");
    for (auto& d : drawn) std::printf(" %s", d.c_str());
    std::printf("\n");
    return torn == 0 && step == "cutting" ? 0 : 1;
}
```

Every piece of shared state is reached through exactly one mechanism: the queue, a latest-value slot, or the `stop` flag. `step`, `log` and `toolX` belong to the control thread, and `drawn` to the UI thread. They are read in `main` only **after** `join()`, which makes those reads safe. The tick and frame counts vary from run to run (the OS schedules threads as it likes). The workflow result doesn't.

---

## 7. Startup with rollback, and exceptions on a worker

```cpp
#include <cstdio>
#include <exception>
#include <functional>
#include <memory>
#include <stdexcept>
#include <string>
#include <thread>
#include <vector>

// RAII "step": runs init in the constructor, undo in the destructor.
class Step {
public:
    Step(std::string name, const std::function<void()>& init, std::function<void()> undo)
        : name_(std::move(name)), undo_(std::move(undo)) {
        init();                                   // may throw: then the destructor never runs for *this* step
        std::printf("  started  %s\n", name_.c_str());
    }
    ~Step() {
        undo_();
        std::printf("  stopped  %s\n", name_.c_str());
    }
    Step(const Step&) = delete;
    Step& operator=(const Step&) = delete;

private:
    std::string name_;
    std::function<void()> undo_;
};

bool startSystem(bool commsFails) {
    std::printf("startup (comms %s):\n", commsFails ? "fails" : "ok");
    try {
        std::vector<std::unique_ptr<Step>> steps;
        auto nop = [] {};
        steps.push_back(std::make_unique<Step>("logging", nop, nop));
        steps.push_back(std::make_unique<Step>("calibration data", nop, nop));
        steps.push_back(std::make_unique<Step>("communication", [&] {
            if (commsFails) throw std::runtime_error("tracking device not found");
        }, nop));
        steps.push_back(std::make_unique<Step>("workflow", nop, nop));
        std::printf("  ... running ...\n");
        while (!steps.empty()) {
            steps.pop_back();                     // orderly shutdown: reverse order
        }
        return true;
    } catch (const std::exception& e) {
        // `steps` was destroyed during unwinding, in whatever order std::vector uses (see the note below).
        std::printf("  startup failed: %s -> showing error screen\n", e.what());
        return false;
    }
}

// A worker computation that may throw; the exception is carried back to the owner.
struct WorkerResult {
    std::exception_ptr error;
    double value = 0;
};

WorkerResult runWorker(bool fail) {
    WorkerResult r;
    std::thread t([&] {
        try {
            if (fail) throw std::runtime_error("registration diverged");
            r.value = 0.42;
        } catch (...) {
            r.error = std::current_exception();   // never let it escape the thread (that calls std::terminate)
        }
    });
    t.join();
    return r;
}

int main() {
    startSystem(false);
    startSystem(true);
    for (bool fail : {false, true}) {
        auto r = runWorker(fail);
        if (r.error) {
            try {
                std::rethrow_exception(r.error);
            } catch (const std::exception& e) {
                std::printf("worker failed: %s -> control thread enters safe state (tool off, retry offered)\n", e.what());
            }
        } else {
            std::printf("worker result: %.2f\n", r.value);
        }
    }
    return 0;
}
```

**Note on ordering.** Plain local variables are destroyed in reverse declaration order, which is guaranteed. A `std::vector`'s elements are destroyed in an order the standard doesn't specify (in practice, first to last). That is why the success path pops explicitly. Run the program and look at the failure path's output: on this standard library the vector destroys "logging" before "calibration data", which is the wrong order. A robust design uses explicit reverse teardown in a destructor, or a stack of locals.

---

## 8. Fixed-rate loops: drift and overruns

```cpp
#include <chrono>
#include <cstdio>
#include <thread>

using Clock = std::chrono::steady_clock;
using namespace std::chrono_literals;

void busy(std::chrono::microseconds d) {               // simulated work
    auto end = Clock::now() + d;
    while (Clock::now() < end) {
    }
}

int main() {
    const int ticks = 50;
    const auto period = 4ms, work = 1ms;

    auto t0 = Clock::now();
    for (int i = 0; i < ticks; ++i) {
        busy(work);
        std::this_thread::sleep_for(period);             // relative: adds the work time every tick
    }
    double relMs = std::chrono::duration<double, std::milli>(Clock::now() - t0).count();

    t0 = Clock::now();
    auto next = t0;
    int overruns = 0;
    for (int i = 0; i < ticks; ++i) {
        busy(i == 25 ? 6ms : work);                      // one slow tick
        next += period;
        if (Clock::now() > next) {
            ++overruns;                                  // log it; don't try to "catch up" with a burst of ticks
            next = Clock::now();                         // re-anchor after an overrun
        }
        std::this_thread::sleep_until(next);
    }
    double absMs = std::chrono::duration<double, std::milli>(Clock::now() - t0).count();

    std::printf("ideal: %d ms\n", ticks * 4);
    std::printf("sleep_for:   %.0f ms (drifts by ~work time per tick)\n", relMs);
    std::printf("sleep_until: %.0f ms with %d overrun(s)\n", absMs, overruns);
    return 0;
}
```

After an overrun there are two policies. **Re-anchor** (as here): skip the lost time and keep the period. **Catch up**: run the missed ticks back-to-back. Catching up is dangerous for control loops: it bursts commands computed from stale data.

---

## 9. Common mistakes

| Mistake | Effect | Fix |
|---|---|---|
| UI thread mutates the model directly | data races, inconsistent state mid-tick | requests queued to the owner |
| Control thread waits on the UI, disk or network | missed deadlines, frozen tool control | the control loop never blocks; use async I/O and workers |
| Holding a lock while doing heavy work | other threads stall | copy under the lock, work outside it |
| `sleep_for` in a periodic loop | drifting rate | `sleep_until` with an absolute schedule |
| Queuing sensor data | the control loop processes stale frames | latest-value slot |
| Exceptions escaping threads | `std::terminate`, no safe state | catch at the top of the thread, forward `exception_ptr` |
| Detached threads at shutdown | use-after-free on exit | join everything, in reverse order |
| Lower layers calling UI code | tangled dependencies, untestable maths | callbacks and interfaces (dependency inversion) |

---

## Quiz

:::quiz Threads and architecture
? In a layered architecture, which dependency is allowed?
- [x] the workflow layer calling a registration function in the maths library
- [ ] the maths library calling a UI widget to show progress
- [ ] the device driver calling the workflow state machine directly
> Dependencies point downward. Upward notification goes through a registered callback or interface.

? Why should tracking data from the service thread be passed through a latest-value slot rather than a queue?
- [ ] queues can't hold structs
- [x] the control loop only needs the newest pose; a queue would make it process stale frames or fall behind
- [ ] slots are lock-free by definition
> Sensor data is "state", not "events": only the latest value matters.

? A periodic loop does `work(); sleep_for(period);`. What happens to its rate?
- [ ] it is exactly 1/period
- [ ] it speeds up over time
- [x] it is slower than intended: each tick lasts period + work time
> Use `next += period; sleep_until(next);`.

? An exception escapes the function running in a `std::thread`. What happens?
- [ ] it's rethrown in the thread that calls `join()`
- [x] `std::terminate` is called and the process ends
- [ ] it's silently ignored
> Catch at the top of the thread and pass a `std::exception_ptr` to the owner.

? In the threaded "hybrid" MVVM, how does a button press reach the model?
- [ ] the UI thread locks the model and edits it
- [x] the UI enqueues a request (command); the control thread applies it at a defined point in its tick
- [ ] the model polls the button state
> The control thread owns the model. Requests are its only input from the UI.

? Startup fails at the communication step. What should happen?
- [ ] continue without communication and hope
- [x] undo the completed steps in reverse order and show a clear error
- [ ] restart the computer
> No half-initialised running. RAII gives reverse teardown.

? Why record thread ids at startup and assert them in functions like `processRequests()`?
- [ ] to speed up scheduling
- [ ] the OS requires it
- [x] to catch, in testing, calls made from the wrong thread, which would otherwise be intermittent races
> Ownership rules are only useful if violations are caught.
:::

---

## Practice

1. Add a **worker thread** to the skeleton in section 6. On "start-registration", the control thread launches a computation (sleep 100 ms, then produce a value) using `std::async`. Each tick, it checks `wait_for(0s) == ready` without blocking, and moves to "planned" automatically when the result arrives.
2. Implement a debug-only `assertThread(Owner)` that compares `std::this_thread::get_id()` with the id recorded for that owner, and call it at the top of `drain()` on the consumer side.
3. Rewrite `startSystem` so the reverse teardown is guaranteed without relying on `std::vector`'s destruction order.

:::details Show solution
```cpp
#include <cassert>
#include <chrono>
#include <cstdio>
#include <future>
#include <memory>
#include <stdexcept>
#include <string>
#include <thread>
#include <vector>

using namespace std::chrono_literals;

// 2. Thread-ownership assertions.
enum class Owner { Control, Ui, Service, Count };
std::thread::id g_owner[static_cast<int>(Owner::Count)];
void registerThread(Owner o) { g_owner[static_cast<int>(o)] = std::this_thread::get_id(); }
void assertThread(Owner o) { assert(std::this_thread::get_id() == g_owner[static_cast<int>(o)] && "called from the wrong thread"); }

// 3. Guaranteed reverse teardown: a stack that pops in its destructor.
class StartupStack {
public:
    void push(std::string name) {
        std::printf("  started  %s\n", name.c_str());
        names_.push_back(std::move(name));
    }
    ~StartupStack() {
        while (!names_.empty()) {
            std::printf("  stopped  %s\n", names_.back().c_str());
            names_.pop_back();
        }
    }

private:
    std::vector<std::string> names_;
};

void startSystem(bool commsFails) {
    std::printf("startup (comms %s):\n", commsFails ? "fails" : "ok");
    try {
        StartupStack s;
        s.push("logging");
        s.push("calibration data");
        if (commsFails) throw std::runtime_error("tracking device not found");
        s.push("communication");
        s.push("workflow");
    } catch (const std::exception& e) {
        std::printf("  startup failed: %s\n", e.what());
    }
}

int main() {
    // 1. Non-blocking async worker polled by a control loop.
    registerThread(Owner::Control);
    std::string step = "registering";
    std::future<double> reg = std::async(std::launch::async, [] {
        std::this_thread::sleep_for(100ms);
        return 0.37;
    });
    int ticks = 0;
    while (step == "registering") {
        assertThread(Owner::Control);
        if (reg.wait_for(0s) == std::future_status::ready) {
            std::printf("1. registration finished (rms %.2f mm) after ~%d ticks -> planned\n", reg.get(), ticks);
            step = "planned";
        }
        ++ticks;
        std::this_thread::sleep_for(5ms);           // (use sleep_until in a real loop)
    }
    startSystem(false);
    startSystem(true);
    return 0;
}
```
:::

---

## Papers & further reading

- **D. L. Parnas — "On the criteria to be used in decomposing systems into modules,"** *Communications of the ACM* 15(12), 1972. Information hiding, the root of layering.
- **R. C. Martin — "The Dependency Inversion Principle,"** *C++ Report*, 1996.
- **J. Gossman — "Introduction to Model/View/ViewModel pattern for building WPF apps,"** blog post, 2005. The origin of MVVM.
- **D. C. Schmidt, M. Stal, H. Rohnert, F. Buschmann — *Pattern-Oriented Software Architecture, Vol. 2: Patterns for Concurrent and Networked Objects*,** Wiley, 2000. Active Object, Monitor Object, Half-Sync/Half-Async.
- **A. Williams — *C++ Concurrency in Action*, 2nd ed.,** Manning, 2019.
- **IEC 62304 — Medical device software: software life cycle processes.** Why architecture, segregation and traceability are required in medical software.

## External resources

- **cppreference: Thread support library** (en.cppreference.com/w/cpp/thread).
- **ThreadSanitizer** (clang.llvm.org/docs/ThreadSanitizer.html): run your concurrency code under `-fsanitize=thread`.
- **Herb Sutter — "Effective Concurrency"** column series (herbsutter.com).
