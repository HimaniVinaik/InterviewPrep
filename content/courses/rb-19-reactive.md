# Level 19 · Reactive Data Graphs & Workflow State Machines

> **Key idea:** A procedure's data forms a **dependency graph**. Collected landmarks determine an anatomical frame. The frame and the registration determine an implant pose, which determines the resection depths, which determine what the screen shows. When any input changes, everything downstream must update, and *only* what's downstream, *only* when someone needs it. A **reactive data graph** does that automatically with dirty flags and versions. On top of it, a **workflow state machine** decides which step the user is in and which transitions are allowed. Together they replace a tangle of "remember to recompute X when Y changes" calls with structure that can be checked.

**What you'll learn**
- Input ("independent") vs derived ("dependent") data; push-dirty / pull-compute evaluation.
- Versions, early cut-off, and per-consumer "get if new".
- Synchronous vs asynchronous computers; discarding stale async results with generations.
- Cycle detection and topological order when the graph is wired.
- Error propagation through the graph.
- Workflow state machines: guards (`canEnter` / `canExit`), entry and exit actions, back navigation that invalidates downstream data, safe-state recovery, and exhaustive testing.

**Where this shows up:** surgical workflows, robot task executives, spreadsheets, build systems, UI frameworks (signals, observables), incremental compilers.

---

## 1. Inputs, derived data and lazy evaluation

| Kind | Set by | Example |
|---|---|---|
| **Input** (independent) | user actions, devices | collected landmarks, chosen implant size, surgeon's adjustments |
| **Derived** (dependent) | a *computer* (function of other nodes) | anatomical frame, registration transform, resection depths |

Evaluation strategy, **push-dirty / pull-compute**:
1. Setting an input marks it changed and **pushes a dirty flag** to every transitive dependent. That's cheap: no computation.
2. Reading a derived node **pulls**: if it's dirty, it first pulls its inputs, then recomputes itself.

So nothing is computed that nobody reads, and several input changes between two reads cost only one recomputation.

**Versions and early cut-off.** Each node has a version that increments only when its *value actually changes*. A derived node remembers the versions of its inputs at its last compute. If, after pulling, none of them changed (e.g. an input was set to the same value, or an intermediate result came out identical), it skips the computation. That's **early cut-off**: big savings when expensive nodes sit downstream of frequently "touched" inputs.

**Get-if-new.** A consumer (a UI publisher, a logger) remembers the version it last saw. `getIfNew(seen)` returns a value only when the version moved on. That's how feeds publish only on change (Level 18).

## 2. Synchronous and asynchronous computers

| Computer | Runs | Use for |
|---|---|---|
| **Synchronous** | inside the `get()` call, on the caller's thread (the control thread) | microseconds to a few milliseconds: frames, transforms, depths |
| **Asynchronous** | on a worker thread; exposes `running`, `result`, `failed` | hundreds of ms or more: registration, model fitting |

Async computers need two extra rules:
- **Inputs are copied** when the job starts. The worker never reads live graph data.
- **Stale results are discarded.** Each job carries a *generation* number. If inputs changed while the job ran, the generation moved on, and the old result is dropped (the job may also be cancelled cooperatively).

## 3. Wiring: cycles and topological order

A derived node can't depend on itself, directly or indirectly. Check this when the graph is built, not at run time:
- **Kahn's algorithm**: repeatedly remove nodes with no remaining inputs. If nodes remain, they lie on or downstream of a cycle.
- **DFS with three colours** (white / grey / black): reaching a grey node means a back edge, i.e. a cycle, and the grey path *is* the cycle to report.

The resulting **topological order** is also a valid evaluation order for eager (push-compute) designs and a useful debugging view.

## 4. Errors in the graph

If a computer fails (too few landmarks, registration diverged), its node holds an **error state** instead of a value. Every dependent that pulls it fails too, carrying the original message. The UI shows *why* (e.g. "Implant plan unavailable: femur frame: need at least 3 landmarks"). When the input is fixed, normal dirty propagation clears the error automatically.

---

## 5. A reactive graph in C++

```cpp
#include <cmath>
#include <cstdio>
#include <functional>
#include <memory>
#include <optional>
#include <stdexcept>
#include <string>
#include <vector>

class Node {
public:
    virtual ~Node() = default;
    void addDependent(Node* n) { dependents_.push_back(n); }
    unsigned long version() const { return version_; }
    virtual void pull() = 0;                                  // bring this node up to date
    const std::string& name() const { return name_; }

protected:
    explicit Node(std::string name) : name_(std::move(name)) {}
    void markDependentsDirty() {
        for (Node* d : dependents_) d->markDirty();
    }
    virtual void markDirty() {}
    std::string name_;
    unsigned long version_ = 1;
    std::vector<Node*> dependents_;
};

template <class T>
class Input : public Node {
public:
    Input(std::string name, T v) : Node(std::move(name)), v_(std::move(v)) {}
    void set(const T& v) {
        if (v == v_) return;                                  // no change: nothing downstream becomes dirty
        v_ = v;
        ++version_;
        markDependentsDirty();
    }
    const T& get() const { return v_; }
    void pull() override {}

private:
    T v_;
};

int g_computations = 0;

template <class T>
class Computed : public Node {
public:
    Computed(std::string name, std::vector<Node*> deps, std::function<T()> fn)
        : Node(std::move(name)), deps_(std::move(deps)), seen_(deps_.size(), 0), fn_(std::move(fn)) {
        for (Node* d : deps_) d->addDependent(this);
    }
    const T& get() {
        pull();
        if (error_) throw std::runtime_error(*error_);
        return *v_;
    }
    void pull() override {
        if (!dirty_) return;
        dirty_ = false;
        bool changed = false;
        for (std::size_t i = 0; i < deps_.size(); ++i) {
            deps_[i]->pull();
            changed |= deps_[i]->version() != seen_[i];
            seen_[i] = deps_[i]->version();
        }
        if (!changed && (v_ || error_)) return;               // early cut-off
        ++g_computations;
        std::printf("    computing %s\n", name_.c_str());
        try {
            T nv = fn_();
            bool same = v_ && !error_ && nv == *v_;
            v_ = std::move(nv);
            if (error_ || !same) ++version_;
            error_.reset();
        } catch (const std::exception& e) {
            error_ = name_ + ": " + e.what();                 // keep the original cause in the message
            ++version_;
        }
    }
    // Consumer-side "get if new".
    std::optional<T> getIfNew(unsigned long& seen) {
        pull();
        if (version_ == seen || error_) return std::nullopt;
        seen = version_;
        return *v_;
    }

private:
    void markDirty() override {
        if (dirty_) return;                                   // already dirty: dependents are too
        dirty_ = true;
        markDependentsDirty();
    }
    std::vector<Node*> deps_;
    std::vector<unsigned long> seen_;
    std::function<T()> fn_;
    std::optional<T> v_;
    std::optional<std::string> error_;
    bool dirty_ = true;
};

int main() {
    // A toy procedure: landmarks -> frame width -> implant size; implant size + depth -> resection; resection -> display.
    Input<std::vector<double>> landmarks("landmarks", {});
    Input<double> extraDepth("extraDepth", 0.0);
    Computed<double> width("width", {&landmarks}, [&] {
        const auto& p = landmarks.get();
        if (p.size() < 3) throw std::runtime_error("need at least 3 landmarks");
        return std::round(p[2] - p[0]);                       // width rounded to whole mm
    });
    Computed<int> size("implantSize", {&width}, [&] { return static_cast<int>(width.get()) / 10; });
    Computed<double> resection("resection", {&size, &extraDepth}, [&] { return 8.0 + 0.5 * size.get() + extraDepth.get(); });
    Computed<std::string> display("display", {&resection}, [&] { return "cut " + std::to_string(resection.get()).substr(0, 4) + " mm"; });

    auto show = [&](const char* what) {
        std::printf("%s\n", what);
        try {
            std::printf("  -> %s\n", display.get().c_str());
        } catch (const std::exception& e) {
            std::printf("  -> unavailable: %s\n", e.what());
        }
    };

    show("1. no landmarks yet:");
    landmarks.set({10.0, 40.0, 72.2});
    show("2. three landmarks collected:");
    landmarks.set({10.0, 40.0, 71.9});                          // width rounds to the same 62 mm
    show("3. a landmark moved slightly (same rounded width):");
    extraDepth.set(1.0);
    show("4. surgeon adds 1 mm depth:");
    extraDepth.set(1.0);
    show("5. same value set again:");
    std::printf("total computations: %d\n", g_computations);

    unsigned long seen = 0;
    int published = 0;
    for (double d : {1.0, 1.0, 2.0, 2.0, 2.0, 3.0}) {
        extraDepth.set(d);
        if (resection.getIfNew(seen)) ++published;
    }
    std::printf("6 updates of extraDepth -> resection published %d times (only on change)\n", published);
    return 0;
}
```

Read the "computing" lines. In step 3 only `width` recomputes: it comes out identical, so `implantSize`, `resection` and `display` are skipped (early cut-off). In step 4 the chain below `extraDepth` recomputes, but `width` doesn't. In step 5 nothing runs. In step 1 the error raised in `width` surfaces at `display` with its original cause.

---

## 6. Asynchronous computers, generations, and cycle detection

```cpp
#include <algorithm>
#include <chrono>
#include <cstdio>
#include <functional>
#include <future>
#include <map>
#include <optional>
#include <string>
#include <thread>
#include <vector>

using namespace std::chrono_literals;

// An asynchronous computer: copies its input, runs on a worker, drops results from old generations.
class AsyncRegistration {
public:
    void inputsChanged(double landmarkNoise) {
        ++generation_;
        result_.reset();
        int gen = generation_;
        double input = landmarkNoise;                      // copy: the worker never touches live data
        jobs_.push_back({gen, std::async(std::launch::async, [input, gen] {
                             std::this_thread::sleep_for(gen == 1 ? 60ms : 20ms);   // the first job is slower
                             return 0.5 + input;                                    // "rms error"
                         })});
    }
    // Called every control tick; never blocks.
    void poll() {
        for (auto it = jobs_.begin(); it != jobs_.end();) {
            if (it->f.wait_for(0s) != std::future_status::ready) {
                ++it;
                continue;
            }
            double rms = it->f.get();
            if (it->gen == generation_) {
                result_ = rms;
                std::printf("  generation %d finished: rms %.2f -> accepted\n", it->gen, rms);
            } else {
                std::printf("  generation %d finished: rms %.2f -> DISCARDED (inputs changed since)\n", it->gen, rms);
            }
            it = jobs_.erase(it);
        }
    }
    bool running() const { return !jobs_.empty(); }
    std::optional<double> result() const { return result_; }

private:
    struct Job {
        int gen;
        std::future<double> f;
    };
    int generation_ = 0;
    std::vector<Job> jobs_;
    std::optional<double> result_;
};

// Wiring-time cycle check with three-colour DFS; returns the cycle path if there is one.
std::vector<std::string> findCycle(const std::map<std::string, std::vector<std::string>>& deps) {
    std::map<std::string, int> colour;                     // 0 white, 1 grey (on stack), 2 black (done)
    std::vector<std::string> stack, cycle;
    std::function<bool(const std::string&)> dfs = [&](const std::string& n) {
        colour[n] = 1;
        stack.push_back(n);
        auto it = deps.find(n);
        if (it != deps.end()) {
            for (const auto& d : it->second) {
                if (colour[d] == 1) {                      // back edge: the cycle is the stack from d onwards
                    auto from = std::find(stack.begin(), stack.end(), d);
                    cycle.assign(from, stack.end());
                    cycle.push_back(d);
                    return true;
                }
                if (colour[d] == 0 && dfs(d)) return true;
            }
        }
        stack.pop_back();
        colour[n] = 2;
        return false;
    };
    for (const auto& [n, _] : deps) {
        if (colour[n] == 0 && dfs(n)) return cycle;
    }
    return {};
}

int main() {
    std::printf("async registration:\n");
    AsyncRegistration reg;
    reg.inputsChanged(0.30);                               // generation 1 starts
    std::this_thread::sleep_for(10ms);
    reg.inputsChanged(0.10);                               // user re-collects a point: generation 2
    int ticks = 0;
    while (reg.running()) {
        reg.poll();
        ++ticks;
        std::this_thread::sleep_for(2ms);
    }
    std::printf("  final result: rms %.2f (after ~%d control ticks)\n", *reg.result(), ticks);

    std::map<std::string, std::vector<std::string>> ok = {
        {"frame", {"landmarks"}}, {"registration", {"frame", "points"}}, {"plan", {"registration", "size"}}};
    std::map<std::string, std::vector<std::string>> bad = ok;
    bad["frame"].push_back("plan");                        // someone made the frame depend on the plan
    for (auto* g : {&ok, &bad}) {
        auto c = findCycle(*g);
        if (c.empty()) {
            std::printf("graph OK: no cycles\n");
        } else {
            std::printf("cycle detected:");
            for (std::size_t i = 0; i < c.size(); ++i) std::printf("%s %s", i ? " ->" : "", c[i].c_str());
            std::printf("\n");
        }
    }
    return 0;
}
```

The slow first job finishes *after* the user changed the input, so its result is discarded. Without the generation check, the screen would briefly show a registration computed from points that no longer exist.

---

## 7. Workflow state machines

The workflow is a set of **states** (steps): setup, calibration, registration, planning, cutting, review. Plus **events** (next, back, error, resume) and a **transition table**. Each state can define:

| Hook | Purpose | Example |
|---|---|---|
| `canEnter()` | guard: preconditions for entering | planning requires an accepted registration |
| `canExit()` | guard: may we leave now? | can't leave cutting while the tool is running |
| `onEnter()` | start feeds, enable devices, reset view | enable tool power in cutting |
| `onExit()` | stop feeds, disable devices | disable tool power |

Design rules:
- **Table-driven** transitions (`(state, event) → state`) are easy to review, print as a diagram, and test exhaustively.
- **Back navigation** is allowed, but it must invalidate downstream approvals: going back to registration and changing points marks the plan "needs re-approval" (the reactive graph does that automatically).
- **Safe state.** Any state can receive an `error` event (tracking lost, device fault). It goes to a *paused* state that disables actuators, and from there `resume` returns to the previous state only if that state's `canEnter` still holds.
- Hierarchical states (Harel statecharts) help when many states share handling, e.g. "all cutting sub-steps react to tracking loss the same way".

```cpp
#include <cstdio>
#include <functional>
#include <map>
#include <string>
#include <utility>
#include <vector>

enum class S { Setup, Calibrate, Register, Plan, Cut, Review, Paused };
enum class E { Next, Back, Error, Resume, ToolOn, ToolOff, AcceptReg, ApprovePlan, ChangePoints };
const char* nm(S s) {
    static const char* n[] = {"Setup", "Calibrate", "Register", "Plan", "Cut", "Review", "Paused"};
    return n[static_cast<int>(s)];
}

struct Workflow {
    S state = S::Setup, resumeTo = S::Setup;
    bool calibrated = false, regAccepted = false, planApproved = false, toolOn = false;

    bool canEnter(S s) const {
        switch (s) {
            case S::Plan: return regAccepted;
            case S::Cut: return regAccepted && planApproved;
            default: return true;
        }
    }
    bool canExit(S s) const { return !(s == S::Cut && toolOn); }
    void onEnter(S s) {
        if (s == S::Calibrate) calibrated = true;
    }
    void onExit(S s) {
        if (s == S::Cut) toolOn = false;                   // exit action: tool disabled
    }
    bool go(S to) {
        if (!canExit(state) || !canEnter(to)) return false;
        onExit(state);
        state = to;
        onEnter(to);
        return true;
    }
    // Returns false if the event was rejected.
    bool handle(E e) {
        static const std::map<std::pair<S, E>, S> table = {
            {{S::Setup, E::Next}, S::Calibrate},    {{S::Calibrate, E::Next}, S::Register},
            {{S::Register, E::Next}, S::Plan},      {{S::Plan, E::Next}, S::Cut},
            {{S::Cut, E::Next}, S::Review},         {{S::Calibrate, E::Back}, S::Setup},
            {{S::Register, E::Back}, S::Calibrate}, {{S::Plan, E::Back}, S::Register},
            {{S::Cut, E::Back}, S::Plan},           {{S::Review, E::Back}, S::Cut}};
        switch (e) {
            case E::Error:
                if (state == S::Paused) return false;
                toolOn = false;                            // safe state: actuators off first
                resumeTo = state;
                state = S::Paused;
                return true;
            case E::Resume:
                if (state != S::Paused || !canEnter(resumeTo)) return false;
                state = resumeTo;
                return true;
            case E::ToolOn:
                if (state != S::Cut) return false;
                toolOn = true;
                return true;
            case E::ToolOff:
                toolOn = false;
                return true;
            case E::AcceptReg:
                if (state != S::Register) return false;
                regAccepted = true;
                return true;
            case E::ApprovePlan:
                if (state != S::Plan) return false;
                planApproved = true;
                return true;
            case E::ChangePoints:
                if (state != S::Register) return false;
                regAccepted = planApproved = false;        // invalidate downstream approvals
                return true;
            default: {
                auto it = table.find({state, e});
                return it != table.end() && go(it->second);
            }
        }
    }
};

int main() {
    Workflow w;
    const std::vector<std::pair<E, const char*>> script = {
        {E::Next, "next"},           {E::Next, "next"},       {E::Next, "next (no registration yet)"},
        {E::AcceptReg, "accept reg"}, {E::Next, "next"},       {E::Next, "next (plan not approved)"},
        {E::ApprovePlan, "approve"},  {E::Next, "next"},       {E::ToolOn, "tool on"},
        {E::Back, "back (tool running)"}, {E::Error, "TRACKING LOST"}, {E::Resume, "resume"},
        {E::Back, "back"},           {E::Back, "back"},       {E::ChangePoints, "change points"},
        {E::Next, "next (registration invalidated)"}};
    for (auto& [e, label] : script) {
        S before = w.state;
        bool ok = w.handle(e);
        std::printf("%-34s %-9s -> %-9s %s%s\n", label, nm(before), nm(w.state), ok ? "" : "REJECTED",
                    w.toolOn ? "  [tool ON]" : "");
    }

    // Exhaustive check: every event sequence up to length 7 keeps the safety invariants.
    const std::vector<E> all = {E::Next, E::Back, E::Error, E::Resume, E::ToolOn, E::ToolOff, E::AcceptReg, E::ApprovePlan, E::ChangePoints};
    long sequences = 0, violations = 0;
    std::function<void(Workflow, int)> explore = [&](Workflow wf, int depth) {
        ++sequences;
        bool bad = (wf.state == S::Cut && !(wf.regAccepted && wf.planApproved)) || (wf.toolOn && wf.state != S::Cut);
        violations += bad;
        if (depth == 0) return;
        for (E e : all) {
            Workflow next = wf;
            next.handle(e);
            explore(next, depth - 1);
        }
    };
    explore(Workflow{}, 7);
    std::printf("explored %ld event sequences (up to length 7): %ld invariant violations\n", sequences, violations);
    return violations == 0 ? 0 : 1;
}
```

The exhaustive search is the key engineering move. The invariants are "never in Cut without an accepted registration and an approved plan" and "the tool is never on outside Cut". With 9 events and depth 7 that's 5.3 million sequences, and every one of them is checked. Model checkers (and property-based testing) generalise this to larger systems.

---

## 8. Common mistakes

| Mistake | Effect | Fix |
|---|---|---|
| Manual "recompute X after Y" calls scattered in the UI | forgotten updates, stale displays | declare dependencies in a graph |
| Eagerly recomputing on every input change | wasted work (several edits → several expensive runs) | push dirty, pull compute |
| Bumping versions even when the value didn't change | downstream recomputes for nothing | compare and cut off early |
| Async worker reading live inputs | races and inconsistent results | copy inputs at job start |
| Accepting async results without a generation check | stale results overwrite fresh state | generation counter |
| Cycles discovered at run time | infinite recursion or deadlock | check at wiring time |
| Back navigation keeps old approvals | cutting with a plan based on old data | invalidate downstream approvals |
| Error state hidden as a default value (e.g. 0 mm) | silent wrong guidance | explicit error state, shown to the user |

---

## Quiz

:::quiz Reactive graphs and state machines
? In push-dirty / pull-compute evaluation, what happens when an input is set?
- [ ] all dependents are recomputed immediately
- [ ] nothing until the next frame
- [x] dependents are only marked dirty; they recompute when someone reads them
> Marking is cheap. Computation happens lazily on demand.

? A derived node recomputes and gets exactly its previous value. With early cut-off, what happens downstream?
- [x] its version doesn't change, so dependents see unchanged inputs and skip their computations
- [ ] everything downstream recomputes anyway
- [ ] the graph throws an error
> Versions change only when values change.

? An async registration is running when the user re-collects a point. What must happen when the old job finishes?
- [ ] its result is shown, then replaced later
- [x] its result is discarded because its generation is no longer current
- [ ] the new job is cancelled
> The generation number identifies which inputs a result belongs to.

? During DFS cycle detection, what indicates a cycle?
- [x] reaching a node that is currently grey (on the recursion stack)
- [ ] reaching a black node
- [ ] a node with two parents
> Black nodes are finished. Reaching one is just a shared dependency (a diamond), not a cycle.

? The user goes back from planning to registration and changes the points. What should happen to the plan approval?
- [ ] nothing; the plan was already approved
- [ ] the plan is deleted
- [x] it's invalidated, so cutting requires re-approval
> Downstream approvals depend on upstream data.

? Where should the guard "can't leave cutting while the tool is running" live?
- [x] in the cutting state's `canExit()`
- [ ] in the UI button handler
- [ ] in the tool driver
> Every path out of the state goes through the guard, whichever UI element triggers it.

? A computer throws "need at least 3 landmarks". What should a node three levels downstream show?
- [ ] its last good value
- [ ] zero
- [x] an error state carrying the original cause
> Hidden defaults mislead. Propagate the error with its cause.
:::

---

## Practice

1. Add **Kahn's algorithm** to the wiring check: return a topological order or the set of nodes that couldn't be ordered.
2. Add a "tool running" timer to the workflow: `ToolOn` in Cut, and `Error` must always leave `toolOn == false`. Add that invariant to the exhaustive check.
3. Implement `Computed::invalidate()` for cases where an external resource changed (e.g. a calibration file reloaded) without any input node changing.

:::details Show solution
```cpp
#include <cstdio>
#include <map>
#include <queue>
#include <set>
#include <string>
#include <vector>

// 1. Kahn's algorithm. deps[n] = the nodes n depends on.
std::vector<std::string> topoOrder(const std::map<std::string, std::vector<std::string>>& deps, std::set<std::string>& stuck) {
    std::map<std::string, int> indeg;
    std::map<std::string, std::vector<std::string>> users;
    for (const auto& [n, ds] : deps) {
        indeg[n];                                           // make sure every node exists
        for (const auto& d : ds) {
            indeg[d];
            ++indeg[n];
            users[d].push_back(n);
        }
    }
    std::queue<std::string> ready;
    for (const auto& [n, k] : indeg) {
        if (k == 0) ready.push(n);
    }
    std::vector<std::string> order;
    while (!ready.empty()) {
        auto n = ready.front();
        ready.pop();
        order.push_back(n);
        for (const auto& u : users[n]) {
            if (--indeg[u] == 0) ready.push(u);
        }
    }
    for (const auto& [n, k] : indeg) {
        if (k > 0) stuck.insert(n);
    }
    return order;
}

int main() {
    std::map<std::string, std::vector<std::string>> g = {
        {"frame", {"landmarks"}}, {"registration", {"frame", "points"}}, {"plan", {"registration", "size"}}};
    std::set<std::string> stuck;
    auto order = topoOrder(g, stuck);
    std::printf("1. order:");
    for (auto& n : order) std::printf(" %s", n.c_str());
    std::printf("  (stuck: %zu)\n", stuck.size());
    g["frame"].push_back("plan");
    stuck.clear();
    topoOrder(g, stuck);
    std::printf("   with a cycle, unordered nodes:");
    for (auto& n : stuck) std::printf(" %s", n.c_str());
    std::printf("\n");
    return 0;
}
```
2. In `explore`, add `bad |= wf.state == S::Paused && wf.toolOn;`. The `Error` branch sets `toolOn = false` before anything else, so the check passes. Now delete that line from the `Error` branch and rerun: depth 7 still reports **0 violations**. The shortest path to the bug is 8 events (next, next, accept reg, next, approve, next, tool on, error), so the search must go to depth 8 to find it. Lesson: pick the search depth from the shortest path to the dangerous states, or use a model checker that explores the reachable state space instead of bounded sequences.
3. Add `void invalidate() { dirty_ = true; std::fill(seen_.begin(), seen_.end(), 0); markDependentsDirty(); }`. Resetting `seen_` defeats the early cut-off, forcing a real recomputation on the next `get()`.
:::

---

## Papers & further reading

- **D. Harel — "Statecharts: a visual formalism for complex systems,"** *Science of Computer Programming* 8(3), 1987.
- **A. B. Kahn — "Topological sorting of large networks,"** *Communications of the ACM* 5(11), 1962.
- **E. Bainomugisha, A. L. Carreton, T. Van Cutsem, S. Mostinckx, W. De Meuter — "A survey on reactive programming,"** *ACM Computing Surveys* 45(4), 2013.
- **A. Mokhov, N. Mitchell, S. Peyton Jones — "Build systems à la carte,"** *ICFP* 2018. Dirty bits, versions ("verifying traces") and early cut-off, formalised.
- **U. A. Acar — "Self-adjusting computation,"** PhD thesis, Carnegie Mellon University, 2005.
- **M. Samek — *Practical UML Statecharts in C/C++*, 2nd ed.,** Newnes, 2008. Hierarchical state machines for embedded systems.

## External resources

- **SCXML (W3C State Chart XML)** recommendation: a standard notation for statecharts.
- **Boost.SML / Boost.MSM**: C++ state machine libraries.
- **Jane Street "Incremental"** (OCaml): a production self-adjusting computation library with good documentation.
