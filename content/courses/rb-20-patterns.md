# Level 20 · Design Patterns for Robotic Systems

> **Key idea:** Design patterns are named solutions to recurring structural problems. In a robotics or navigation codebase the same few problems come up again and again. You need to choose an algorithm at run time (registration method, speed law), react to changes (reactive data, UI updates), and turn user actions into queued, undoable operations. You also need to hide a device or middleware API behind your own types, and run work on another thread without sharing state. This level shows each pattern in compact, runnable C++, explains when it helps and when it's overkill, and maps it to the earlier levels where you already used it.

**What you'll learn**
- Creational: **Factory** (with a registry), **Abstract Factory**, **Dependency Injection**.
- Behavioural: **Strategy**, **State**, **Template Method**, **Observer**, **Command** (with undo), **Mediator**.
- Structural: **Adapter**, **Facade**, **Bridge**.
- Concurrency: **Active Object**, **Guarded Suspension**, **Double Buffering**.
- Anti-patterns to avoid: singletons everywhere, god objects, observer leaks.

---

## 1. Pattern map for this course

| Pattern | Problem it solves | Where you met it |
|---|---|---|
| Factory | create one of several implementations chosen by configuration | registration pipelines (Level 14) |
| Abstract Factory | create a *family* of matching objects | real vs simulated devices; topic families (Level 18) |
| Dependency Injection | give components what they need instead of letting them find it | testable control loops (Level 17) |
| Strategy | swap an algorithm behind one interface | speed laws (Level 16), registration methods (Levels 9–11) |
| State | behaviour that depends on the current mode | the workflow (Level 19) |
| Template Method | fixed skeleton, customisable steps | every workflow step: enter → operate → exit |
| Observer | notify dependents of change | reactive data (Level 19) |
| Command | turn a request into an object (queue, log, undo) | UI → control requests (Level 17) |
| Mediator | a central hub instead of many-to-many references | the request dispatcher (Level 18) |
| Adapter | make a foreign interface fit yours | IDL ↔ maths types; Eigen ↔ your own matrices |
| Facade | a simple entry point to a complex subsystem | application startup (Level 17) |
| Bridge | vary an abstraction and its implementation independently | screens × rendering back-ends |
| Active Object | method calls executed on the object's own thread | async computers (Level 19) |
| Guarded Suspension | wait until a condition holds | "wait for graphics ready" at startup |
| Double/Triple Buffering | hand over complete data between threads | snapshots (Level 18) |

---

## 2. Creational: Factory, Abstract Factory, Dependency Injection

**Factory with a registry.** Implementations register a constructor under a name. Configuration selects by name, and adding a new method needs no change to the factory.

**Abstract Factory.** One factory creates a *consistent family*, e.g. tracker + tool + clock, all real or all simulated. You can never mix a simulated tracker with a real tool by accident.

**Dependency Injection.** A component receives its collaborators (usually as interfaces) through its constructor, instead of constructing them or reaching for globals. That makes it testable with fakes.

```cpp
#include <cmath>
#include <cstdio>
#include <functional>
#include <map>
#include <memory>
#include <stdexcept>
#include <string>
#include <vector>

// --- Factory with self-registration ---
struct Registration {
    virtual ~Registration() = default;
    virtual std::string describe() const = 0;
};
struct PairedPoint : Registration {
    std::string describe() const override { return "paired-point (closed form)"; }
};
struct Icp : Registration {
    std::string describe() const override { return "ICP (iterative, needs an initial guess)"; }
};

class RegistrationFactory {
public:
    using Maker = std::function<std::unique_ptr<Registration>()>;
    static RegistrationFactory& instance() {               // a function-local static: safe initialisation order
        static RegistrationFactory f;
        return f;
    }
    void add(const std::string& name, Maker m) { makers_[name] = std::move(m); }
    std::unique_ptr<Registration> create(const std::string& name) const {
        auto it = makers_.find(name);
        if (it == makers_.end()) throw std::invalid_argument("unknown registration method: " + name);
        return it->second();
    }

private:
    std::map<std::string, Maker> makers_;
};
// Registration happens at static-initialisation time, next to each implementation.
const bool regPP = (RegistrationFactory::instance().add("paired", [] { return std::make_unique<PairedPoint>(); }), true);
const bool regIcp = (RegistrationFactory::instance().add("icp", [] { return std::make_unique<Icp>(); }), true);

// --- Abstract Factory: families of devices ---
struct Tracker {
    virtual ~Tracker() = default;
    virtual double toolX() = 0;
};
struct Clock {
    virtual ~Clock() = default;
    virtual double now() = 0;
};
struct DeviceFactory {
    virtual ~DeviceFactory() = default;
    virtual std::unique_ptr<Tracker> tracker() = 0;
    virtual std::unique_ptr<Clock> clock() = 0;
};
struct SimTracker : Tracker {
    double x = 0;
    double toolX() override { return x += 0.5; }            // scripted motion
};
struct SimClock : Clock {
    double t = 0;
    double now() override { return t += 0.002; }            // deterministic 500 Hz time
};
struct SimulationDevices : DeviceFactory {
    std::unique_ptr<Tracker> tracker() override { return std::make_unique<SimTracker>(); }
    std::unique_ptr<Clock> clock() override { return std::make_unique<SimClock>(); }
};

// --- Dependency injection: the loop is handed its collaborators ---
class GuidanceLoop {
public:
    GuidanceLoop(Tracker& t, Clock& c) : tracker_(t), clock_(c) {}
    void tick() {
        double x = tracker_.toolX(), t = clock_.now();
        std::printf("  t=%.3f s  tool x=%.1f mm\n", t, x);
    }

private:
    Tracker& tracker_;
    Clock& clock_;
};

int main() {
    for (const char* m : {"paired", "icp", "magic"}) {
        try {
            std::printf("factory('%s') -> %s\n", m, RegistrationFactory::instance().create(m)->describe().c_str());
        } catch (const std::exception& e) {
            std::printf("factory('%s') -> error: %s\n", m, e.what());
        }
    }
    std::unique_ptr<DeviceFactory> devices = std::make_unique<SimulationDevices>();   // chosen once, at startup
    auto tracker = devices->tracker();
    auto clock = devices->clock();
    GuidanceLoop loop(*tracker, *clock);
    std::printf("guidance loop with simulated devices:\n");
    for (int i = 0; i < 3; ++i) loop.tick();
    return 0;
}
```

---

## 3. Behavioural: Strategy, State, Template Method, Observer, Command, Mediator

```cpp
#include <algorithm>
#include <cstdio>
#include <deque>
#include <functional>
#include <map>
#include <memory>
#include <string>
#include <vector>

// --- Strategy: interchangeable speed laws (Level 16) ---
struct SpeedLaw {
    virtual ~SpeedLaw() = default;
    virtual double factor(double clearanceMm, double approachMmPerS) const = 0;   // 0..1
    virtual const char* name() const = 0;
};
struct DistanceRamp : SpeedLaw {
    double safe, full;
    DistanceRamp(double s, double f) : safe(s), full(f) {}
    double factor(double d, double) const override { return std::clamp((d - safe) / (full - safe), 0.0, 1.0); }
    const char* name() const override { return "distance ramp"; }
};
struct ApproachAware : SpeedLaw {                       // slower when moving fast towards the boundary
    DistanceRamp base{0.5, 3.0};
    double factor(double d, double v) const override {
        double lookahead = d - std::max(0.0, v) * 0.05;  // where we'll be in 50 ms
        return base.factor(lookahead, v);
    }
    const char* name() const override { return "approach-aware"; }
};

// --- Template Method: a fixed step skeleton with customisable hooks ---
class WorkflowStep {
public:
    virtual ~WorkflowStep() = default;
    void run() {                                        // the invariant skeleton
        std::printf("  [%s] enter\n", name());
        onEnter();
        for (int i = 0; i < 2; ++i) operate();
        onExit();
        std::printf("  [%s] exit\n", name());
    }

protected:
    virtual const char* name() const = 0;
    virtual void onEnter() {}
    virtual void operate() = 0;
    virtual void onExit() {}
};
struct CollectPoints : WorkflowStep {
    int n = 0;
    const char* name() const override { return "collect"; }
    void operate() override { std::printf("    point %d collected\n", ++n); }
};

// --- Observer with unsubscribe-by-token (no dangling observers) ---
class PlanChanged {
public:
    using Fn = std::function<void(double)>;
    int subscribe(Fn f) {
        subs_[++next_] = std::move(f);
        return next_;
    }
    void unsubscribe(int token) { subs_.erase(token); }
    void notify(double depth) const {
        for (const auto& [_, f] : subs_) f(depth);
    }

private:
    std::map<int, Fn> subs_;
    int next_ = 0;
};

// --- Command with undo, executed through a Mediator (dispatcher) ---
struct Plan {
    double depth = 9.0, rotation = 0.0;
};
struct Command {
    virtual ~Command() = default;
    virtual void execute(Plan&) = 0;
    virtual void undo(Plan&) = 0;
    virtual std::string text() const = 0;
};
struct AdjustDepth : Command {
    double delta;
    explicit AdjustDepth(double d) : delta(d) {}
    void execute(Plan& p) override { p.depth += delta; }
    void undo(Plan& p) override { p.depth -= delta; }
    std::string text() const override {
        char b[32];
        std::snprintf(b, sizeof b, "depth %+.1f mm", delta);
        return b;
    }
};
struct Rotate : Command {
    double deg;
    explicit Rotate(double d) : deg(d) {}
    void execute(Plan& p) override { p.rotation += deg; }
    void undo(Plan& p) override { p.rotation -= deg; }
    std::string text() const override {
        char b[32];
        std::snprintf(b, sizeof b, "rotate %+.1f deg", deg);
        return b;
    }
};

// The mediator: UI widgets talk only to it; it owns the queue, the undo stack and notifications.
class PlanDispatcher {
public:
    PlanDispatcher(Plan& p, PlanChanged& ev) : plan_(p), changed_(ev) {}
    void post(std::unique_ptr<Command> c) { queue_.push_back(std::move(c)); }   // from the UI thread
    void undoLast() { undoRequested_ = true; }
    void process() {                                                            // on the control thread
        while (!queue_.empty()) {
            auto c = std::move(queue_.front());
            queue_.pop_front();
            c->execute(plan_);
            std::printf("  executed: %s\n", c->text().c_str());
            done_.push_back(std::move(c));
        }
        if (undoRequested_ && !done_.empty()) {
            done_.back()->undo(plan_);
            std::printf("  undone:   %s\n", done_.back()->text().c_str());
            done_.pop_back();
        }
        undoRequested_ = false;
        changed_.notify(plan_.depth);
    }

private:
    Plan& plan_;
    PlanChanged& changed_;
    std::deque<std::unique_ptr<Command>> queue_;
    std::vector<std::unique_ptr<Command>> done_;
    bool undoRequested_ = false;
};

int main() {
    std::printf("Strategy:\n");
    std::vector<std::unique_ptr<SpeedLaw>> laws;
    laws.push_back(std::make_unique<DistanceRamp>(0.5, 3.0));
    laws.push_back(std::make_unique<ApproachAware>());
    for (const auto& law : laws) {
        std::printf("  %-15s clearance 2 mm: still %.2f, approaching at 20 mm/s %.2f\n", law->name(), law->factor(2, 0),
                    law->factor(2, 20));
    }

    std::printf("Template Method:\n");
    CollectPoints step;
    step.run();

    std::printf("Command + Mediator + Observer:\n");
    Plan plan;
    PlanChanged changed;
    int viewToken = changed.subscribe([](double d) { std::printf("  view: depth now %.1f mm\n", d); });
    changed.subscribe([](double d) { std::printf("  logger: depth %.1f\n", d); });
    PlanDispatcher dispatcher(plan, changed);
    dispatcher.post(std::make_unique<AdjustDepth>(1.0));
    dispatcher.post(std::make_unique<Rotate>(2.5));
    dispatcher.post(std::make_unique<AdjustDepth>(-0.5));
    dispatcher.process();
    changed.unsubscribe(viewToken);                     // the view closed: it must stop receiving callbacks
    dispatcher.undoLast();
    dispatcher.process();
    std::printf("  final plan: depth %.1f mm, rotation %.1f deg\n", plan.depth, plan.rotation);
    return 0;
}
```

**State** is the remaining behavioural pattern. Each state is an object with `onEnter / operate / onExit / handle(event)`, and the context delegates to the current one. The table-driven machine in Level 19 is the compact alternative. Use state *classes* when states carry substantial behaviour and data. Use a *table* when the logic is mostly "which transitions are allowed".

---

## 4. Structural: Adapter, Facade, Bridge

```cpp
#include <array>
#include <cmath>
#include <cstdio>
#include <memory>
#include <string>

// --- Adapter: a vendor tracker API with its own conventions -> our Pose type ---
namespace vendor {                                     // pretend third-party API (metres, quaternion x,y,z,w)
struct RawPose {
    float pos_m[3];
    float quat_xyzw[4];
    int status;                                         // 0 = ok
};
inline RawPose readTool() { return {{0.1f, -0.02f, 1.5f}, {0.f, 0.f, 0.38268343f, 0.92387953f}, 0}; }
}  // namespace vendor

struct Pose {                                           // ours: millimetres, quaternion w,x,y,z, explicit validity
    std::array<double, 3> t_mm;
    std::array<double, 4> q_wxyz;
    bool valid;
};

class TrackerAdapter {
public:
    Pose read() const {
        vendor::RawPose r = vendor::readTool();
        Pose p;
        for (int i = 0; i < 3; ++i) p.t_mm[i] = 1000.0 * r.pos_m[i];
        p.q_wxyz = {r.quat_xyzw[3], r.quat_xyzw[0], r.quat_xyzw[1], r.quat_xyzw[2]};
        p.valid = r.status == 0;
        return p;                                       // the only place that knows the vendor's conventions
    }
};

// --- Bridge: screens (abstraction) x renderers (implementation) vary independently ---
struct Renderer {
    virtual ~Renderer() = default;
    virtual void text(const std::string& s) = 0;
};
struct ConsoleRenderer : Renderer {
    void text(const std::string& s) override { std::printf("  [console] %s\n", s.c_str()); }
};
struct LogRenderer : Renderer {                         // e.g. headless test runs
    std::string all;
    void text(const std::string& s) override { all += s + "; "; }
};
class Screen {
public:
    explicit Screen(Renderer& r) : r_(r) {}
    virtual ~Screen() = default;
    virtual void draw(const Pose& p) = 0;

protected:
    Renderer& r_;
};
class ToolScreen : public Screen {
public:
    using Screen::Screen;
    void draw(const Pose& p) override {
        char buf[96];
        std::snprintf(buf, sizeof buf, "tool at (%.0f, %.0f, %.0f) mm, yaw %.0f deg", p.t_mm[0], p.t_mm[1], p.t_mm[2],
                      2 * std::atan2(p.q_wxyz[3], p.q_wxyz[0]) * 180 / 3.14159265358979);
        r_.text(buf);
    }
};

// --- Facade: one simple entry point over several subsystems ---
class NavigationSystem {
public:
    NavigationSystem() : screen_(renderer_) {}
    void showTool() {
        Pose p = tracker_.read();
        if (!p.valid) {
            renderer_.text("tool not visible");
            return;
        }
        screen_.draw(p);
    }

private:
    TrackerAdapter tracker_;
    ConsoleRenderer renderer_;
    ToolScreen screen_;                                  // declared after renderer_: constructed after it
};

int main() {
    NavigationSystem nav;                               // callers see one class, not the subsystem wiring
    nav.showTool();
    LogRenderer log;                                    // same screen, different renderer (Bridge)
    ToolScreen headless(log);
    headless.draw(TrackerAdapter().read());
    std::printf("  [log] %s\n", log.all.c_str());
    return 0;
}
```

The adapter turns metres into millimetres and xyzw into wxyz. Those two silent convention mismatches cause many integration bugs. Putting them in **one** adapter, with a unit test, is the fix. (The yaw printed is 45°: the vendor quaternion `(0, 0, sin 22.5°, cos 22.5°)` is a 45° rotation about z.)

---

## 5. Concurrency: Active Object, Guarded Suspension

**Active Object:** callers invoke methods that *enqueue* a request and immediately return a future. The object's own thread executes the requests one at a time, so its internal state needs no locks.

**Guarded Suspension:** a thread waits until a condition becomes true (`condition_variable::wait` with a predicate), e.g. "the UI is ready" or "the queue isn't empty".

```cpp
#include <condition_variable>
#include <cstdio>
#include <deque>
#include <functional>
#include <future>
#include <mutex>
#include <thread>
#include <vector>

class ActiveObject {
public:
    ActiveObject() : worker_([this] { loop(); }) {}
    ~ActiveObject() {
        {
            std::lock_guard lk(m_);
            stopping_ = true;
        }
        cv_.notify_one();
        worker_.join();                                 // drains remaining requests first
    }
    // Public "method": enqueue and return a future.
    std::future<double> fitModel(std::vector<double> points) {
        auto task = std::make_shared<std::packaged_task<double()>>([this, pts = std::move(points)] {
            ++fits_;                                     // internal state, touched only by the worker thread
            double s = 0;
            for (double p : pts) s += p;
            return s / pts.size();
        });
        auto fut = task->get_future();
        {
            std::lock_guard lk(m_);
            queue_.push_back([task] { (*task)(); });
        }
        cv_.notify_one();
        return fut;
    }

private:
    void loop() {
        for (;;) {
            std::function<void()> job;
            {
                std::unique_lock lk(m_);
                cv_.wait(lk, [this] { return stopping_ || !queue_.empty(); });   // guarded suspension
                if (queue_.empty()) return;              // stopping and fully drained
                job = std::move(queue_.front());
                queue_.pop_front();
            }
            job();                                       // run outside the lock
        }
    }
    std::mutex m_;
    std::condition_variable cv_;
    std::deque<std::function<void()>> queue_;
    bool stopping_ = false;
    int fits_ = 0;
    std::thread worker_;                                 // last member: started after everything else exists
};

int main() {
    std::vector<std::future<double>> results;
    {
        ActiveObject fitter;
        for (int i = 0; i < 4; ++i) {
            results.push_back(fitter.fitModel({1.0 * i, 2.0 * i, 3.0 * i}));
        }
        std::printf("4 requests queued; caller continues immediately\n");
    }                                                     // destructor drains the queue and joins
    for (std::size_t i = 0; i < results.size(); ++i) {
        std::printf("result %zu: %.1f\n", i, results[i].get());
    }
    return 0;
}
```

Note the member order: `worker_` is declared **last**. Members are constructed in declaration order, so the thread starts only after the mutex, queue and flags exist. Declaring it first is a classic race. The thread could run `loop()` against unconstructed members.

---

## 6. Anti-patterns

| Anti-pattern | Why it hurts | Instead |
|---|---|---|
| Singletons for everything | hidden global dependencies, untestable, order-of-initialisation bugs | dependency injection; at most a few function-local statics |
| God object ("the AppManager does everything") | every change touches it; no clear owner of data | split by responsibility and thread ownership |
| Observers that never unsubscribe | callbacks into destroyed objects | tokens / RAII subscriptions |
| Deep inheritance hierarchies | fragile base classes | composition + small interfaces |
| Patterns for their own sake | indirection without benefit | introduce a pattern when the second variant actually appears |
| Leaking vendor types through the codebase | every module depends on the vendor's conventions | one adapter at the boundary |

---

## Quiz

:::quiz Design patterns
? You need to switch between three registration algorithms from a configuration file without editing the calling code. Which pattern is the most direct?
- [x] Factory (with a name → constructor registry) creating objects behind a Strategy interface
- [ ] Singleton
- [ ] Facade
> The factory picks by name. The common interface makes them interchangeable.

? Why use an Abstract Factory for real vs simulated devices?
- [ ] it makes devices faster
- [x] it guarantees a consistent family (no mixing a simulated tracker with a real tool)
- [ ] it removes the need for interfaces
> The whole family is chosen at one point.

? What does the Command pattern add over calling `plan.adjustDepth(1)` directly?
- [x] requests become objects that can be queued to another thread, logged, and undone
- [ ] nothing
- [ ] faster execution
> That's why UI → control-thread requests are commands.

? An observer is destroyed but never unsubscribes. What happens on the next notification?
- [ ] it's skipped automatically
- [ ] a compile error
- [x] a callback runs into a destroyed object: undefined behaviour
> Use tokens or RAII subscriptions.

? Which pattern isolates a vendor's units and quaternion order from the rest of the system?
- [x] Adapter
- [ ] Bridge
- [ ] Mediator
> One conversion point, tested once.

? In an Active Object, why can the object's internal state be lock-free?
- [ ] atomics are used everywhere
- [ ] the state is const
- [x] only the object's own worker thread ever touches it; callers just enqueue requests
> The queue is the only shared structure, and it's protected.

? In the ActiveObject class, why must the `std::thread` member be declared last?
- [ ] style preference
- [x] members are constructed in declaration order; the thread must start only after the mutex, queue and flags exist
- [ ] threads must be destroyed first
> Otherwise `loop()` may touch members that aren't constructed yet.
:::

---

## Practice

1. Implement the **State** pattern for three workflow steps (Register, Plan, Cut) as classes with `onEnter`, `handle(event)` returning the next state, and `onExit`. Compare its size with Level 19's table.
2. Make subscriptions RAII: `subscribe` returns a `Subscription` object whose destructor unsubscribes.
3. Add `redo` to the command dispatcher.

:::details Show solution
```cpp
#include <cstdio>
#include <functional>
#include <map>
#include <memory>
#include <string>
#include <vector>

// 1. State pattern.
struct Context;
struct State {
    virtual ~State() = default;
    virtual const char* name() const = 0;
    virtual void onEnter(Context&) {}
    virtual void onExit(Context&) {}
    virtual std::unique_ptr<State> handle(Context&, const std::string& ev) = 0;   // nullptr = stay
};
struct Context {
    bool regAccepted = false;
    std::unique_ptr<State> s;
    void fire(const std::string& ev) {
        if (auto next = s->handle(*this, ev)) {
            s->onExit(*this);
            std::printf("  %s --%s--> %s\n", s->name(), ev.c_str(), next->name());
            s = std::move(next);
            s->onEnter(*this);
        } else {
            std::printf("  %s handles '%s' (no transition)\n", s->name(), ev.c_str());
        }
    }
};
struct Cut : State {
    const char* name() const override { return "Cut"; }
    void onEnter(Context&) override { std::printf("    tool enabled\n"); }
    void onExit(Context&) override { std::printf("    tool disabled\n"); }
    std::unique_ptr<State> handle(Context&, const std::string&) override;
};
struct Plan : State {
    const char* name() const override { return "Plan"; }
    std::unique_ptr<State> handle(Context&, const std::string& ev) override;
};
struct Register : State {
    const char* name() const override { return "Register"; }
    std::unique_ptr<State> handle(Context& c, const std::string& ev) override {
        if (ev == "accept") c.regAccepted = true;
        if (ev == "next" && c.regAccepted) return std::make_unique<Plan>();
        return nullptr;
    }
};
std::unique_ptr<State> Plan::handle(Context&, const std::string& ev) {
    if (ev == "next") return std::make_unique<Cut>();
    if (ev == "back") return std::make_unique<Register>();
    return nullptr;
}
std::unique_ptr<State> Cut::handle(Context&, const std::string& ev) {
    if (ev == "back") return std::make_unique<Plan>();
    return nullptr;
}

// 2. RAII subscription.
class Event {
public:
    class Subscription {
    public:
        Subscription(Event* e, int id) : e_(e), id_(id) {}
        Subscription(Subscription&& o) noexcept : e_(o.e_), id_(o.id_) { o.e_ = nullptr; }
        Subscription(const Subscription&) = delete;
        ~Subscription() {
            if (e_) e_->subs_.erase(id_);
        }

    private:
        Event* e_;
        int id_;
    };
    Subscription subscribe(std::function<void()> f) {
        subs_[++next_] = std::move(f);
        return {this, next_};
    }
    void notify() {
        for (auto& [_, f] : subs_) f();
    }
    std::size_t count() const { return subs_.size(); }

private:
    std::map<int, std::function<void()>> subs_;
    int next_ = 0;
};

// 3. Undo/redo stacks.
struct UndoRedo {
    std::vector<double> done, undone;
    double value = 0;
    void exec(double d) {
        value += d;
        done.push_back(d);
        undone.clear();                                  // a new action invalidates the redo history
    }
    void undo() {
        if (done.empty()) return;
        value -= done.back();
        undone.push_back(done.back());
        done.pop_back();
    }
    void redo() {                                        // re-execute without clearing the rest of the redo stack
        if (undone.empty()) return;
        double d = undone.back();
        undone.pop_back();
        value += d;
        done.push_back(d);
    }
};

int main() {
    std::printf("1.\n");
    Context c;
    c.s = std::make_unique<Register>();
    for (const char* ev : {"next", "accept", "next", "next", "back"}) c.fire(ev);

    Event e;
    {
        auto sub = e.subscribe([] { std::printf("2. notified\n"); });
        e.notify();
    }
    std::printf("2. after scope: %zu subscribers\n", e.count());

    UndoRedo u;
    u.exec(1.0);
    u.exec(2.0);
    u.undo();
    std::printf("3. after undo: %.1f\n", u.value);
    u.redo();
    std::printf("3. after redo: %.1f\n", u.value);
    return 0;
}
```
:::

---

## Papers & further reading

- **E. Gamma, R. Helm, R. Johnson, J. Vlissides — *Design Patterns: Elements of Reusable Object-Oriented Software*,** Addison-Wesley, 1994.
- **R. G. Lavender, D. C. Schmidt — "Active Object: an object behavioral pattern for concurrent programming,"** *PLoP* 1995.
- **F. Buschmann et al. — *Pattern-Oriented Software Architecture, Vol. 1: A System of Patterns*,** Wiley, 1996. Layers, Broker, MVC.
- **M. Fowler — "Inversion of Control Containers and the Dependency Injection pattern,"** martinfowler.com, 2004.
- **B. P. Douglass — *Real-Time Design Patterns*,** Addison-Wesley, 2002. Patterns for safety-critical embedded systems.
- **H. Sutter, A. Alexandrescu — *C++ Coding Standards*,** Addison-Wesley, 2004.

## External resources

- **refactoring.guru/design-patterns**: illustrated catalogue with C++ examples.
- **C++ Core Guidelines** (isocpp.github.io/CppCoreGuidelines): ownership, interfaces, concurrency rules.
- **Game Programming Patterns** (gameprogrammingpatterns.com, R. Nystrom): Command, Observer, State, Double Buffer explained for real-time loops.
