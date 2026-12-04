# Level 14 · Building Registration Pipelines

> **Key idea:** No single algorithm registers a bone reliably. Production systems chain several: validate the input → coarse alignment → robust rigid refinement → shape and non-rigid refinement → verification. Each stage hands the next one a starting point inside its capture range, and every stage can **refuse** with a specific reason. The pipeline also has to respect anatomy (skip regions the model shouldn't be matched to), stay within plausible motion, run without freezing the user interface, and be measurable. This level assembles the earlier algorithms into complete pipelines and tests them the way they should be tested: many randomised trials, with success rates.

**What you'll learn**
- Three pipeline archetypes: sparse-point (no image), CT-model-based, and MRI-model-based, and why each uses the stages it does.
- Input validation: point count, spatial spread, per-region coverage.
- Region masking (e.g. cartilage or osteophytes) and why it matters.
- Annealed, perturbed ICP with motion constraints, as one robust rigid stage.
- Running registration asynchronously: progress, cancellation, shared-resource locks and result hand-off.
- Testing pipelines: success rate vs initial error, regression data, and quality outputs.

**Where this shows up:** the free-hand "paint the bone with the probe" registration step, behind the progress spinner and the "please collect more points here" message.

---

## 1. Three pipeline archetypes

| Stage | Sparse points, no image | Model from CT | Model from MRI |
|---|---|---|---|
| Model | statistical shape model (Level 12) | patient-specific bone mesh (+ distance field) | patient-specific mesh, often incl. cartilage |
| Coarse | landmarks → Kabsch (Level 9) | landmarks / anatomical frame (Level 8) | landmarks / anatomical frame |
| Global | — (the shape fit absorbs it) | bounded branch-and-bound over the residual pose (Level 11) | perturbation restarts within motion limits |
| Rigid fine | ICP/GICP | GICP (Level 11) | annealed, perturbed ICP (§3) |
| Non-rigid | shape weights + **global** RBF (sparse data, Level 13) | usually none (the model *is* the patient) | **compact** RBF + smoothing (dense data) |
| Special regions | probe-radius offset | mask cartilage (CT shows bone only) | mask osteophytes/defects; inflate/deflate for the probe |

The logic: **no image** → a shape prior must fill the gaps, and sparse data means a smooth, global deformation. **CT** → the bone shape is known exactly, so the job is purely rigid, and since CT doesn't show cartilage, cartilage regions must be excluded or offset. **MRI** → the model is detailed but includes soft structures and may differ locally, so use robust rigid alignment followed by local deformation.

## 2. Validating input before computing

| Check | Rule (example values) | Message when it fails |
|---|---|---|
| Count | ≥ 40 points | "Collect more points" |
| Spread | covariance eigenvalues: λ₃/λ₁ > 0.01, and extent > 30 mm | "Points too clustered: cover more of the surface" |
| Coverage | ≥ 5 points in each required region (e.g. distal, anterior, medial, lateral) | "Collect points on the *medial* side" |
| Degeneracy | point-to-plane 6×6 spectrum (Level 10) | "Surface region too flat: add points on curved areas" |
| Outlier pre-screen | distance to the coarse-aligned model < 15 mm | (silently drop; report the count) |

Failing **early with a specific instruction** is better UX and safer than running a doomed registration.

---

## 3. Robust rigid refinement: annealed, perturbed, constrained ICP

A schedule of levels `ℓ = 0 … L−1` interpolates (geometrically) from loose to tight:

```text
gate τ_ℓ        : 8 mm → 2.5 mm        (inlier distance threshold)
perturbation δ_ℓ: 5°, 2 mm → 1°, 0.5 mm (random restart size)
at each level:
    T ← ICP(T, τ_ℓ)
    repeat K times:  T' ← ICP(perturb(T, δ_ℓ), τ_ℓ);  keep T' if cost(T') < cost(T) and T' within limits
constraint: reject any T whose rotation from T_coarse > 30° or translation > 30 mm
```

**Masking.** Each model vertex carries a region label. A probed point whose closest model point lies in an **excluded region** (one that is unreliable for matching) is not used as an inlier. Here's why. If the patient has a bony growth (osteophyte) that the model lacks, the probe touches it 2–5 mm "outside" the model. Treating those points as inliers drags the whole registration. An equivalent trick keeps **two** search structures, one for the usable surface and one for the excluded region, and rejects a point if it is closer to the excluded one.

**Cost for comparing candidates.** Compare restarts with the same gate: the RMS of inliers under τ_ℓ, plus a penalty for losing inliers (otherwise a pose that ignores most points looks great).

```cpp
#include <Eigen/Dense>
#include <Eigen/Geometry>
#include <algorithm>
#include <cmath>
#include <cstdio>
#include <memory>
#include <numeric>
#include <random>
#include <vector>

using Eigen::Isometry3d;
using Eigen::Matrix3d;
using Eigen::Vector3d;

constexpr double kDeg = 3.14159265358979323846 / 180.0;

class KdTree {                                                    // as in Level 10
public:
    explicit KdTree(const std::vector<Vector3d>& pts) : pts_(pts), idx_(pts.size()) {
        std::iota(idx_.begin(), idx_.end(), 0);
        root_ = build(0, static_cast<int>(idx_.size()), 0);
    }
    int nearest(const Vector3d& q) const {
        int best = -1;
        double bd = 1e300;
        search(root_.get(), q, best, bd);
        return best;
    }

private:
    struct Node {
        int index, axis;
        std::unique_ptr<Node> l, r;
    };
    std::unique_ptr<Node> build(int lo, int hi, int depth) {
        if (lo >= hi) {
            return nullptr;
        }
        int ax = depth % 3, mid = (lo + hi) / 2;
        std::nth_element(idx_.begin() + lo, idx_.begin() + mid, idx_.begin() + hi, [&](int a, int b) { return pts_[a](ax) < pts_[b](ax); });
        auto n = std::make_unique<Node>();
        n->index = idx_[mid];
        n->axis = ax;
        n->l = build(lo, mid, depth + 1);
        n->r = build(mid + 1, hi, depth + 1);
        return n;
    }
    void search(const Node* n, const Vector3d& q, int& best, double& bd) const {
        if (!n) {
            return;
        }
        double d = (pts_[n->index] - q).squaredNorm();
        if (d < bd) {
            bd = d;
            best = n->index;
        }
        double diff = q(n->axis) - pts_[n->index](n->axis);
        search(diff < 0 ? n->l.get() : n->r.get(), q, best, bd);
        if (diff * diff < bd) {
            search(diff < 0 ? n->r.get() : n->l.get(), q, best, bd);
        }
    }
    const std::vector<Vector3d>& pts_;
    std::vector<int> idx_;
    std::unique_ptr<Node> root_;
};

struct Model {
    std::vector<Vector3d> v, n;
    std::vector<bool> excluded;                                   // region mask
};

// A curved "bone" patch; an elliptical region around (25, 15) is excluded from matching.
double height(double x, double y) { return 10 * std::sin(x / 16) * std::cos(y / 13) + 0.004 * x * x - 0.003 * y * y; }
Model makeModel() {
    Model m;
    for (double x = -60; x <= 60; x += 1) {
        for (double y = -50; y <= 50; y += 1) {
            m.v.emplace_back(x, y, height(x, y));
            double hx = (height(x + 1e-3, y) - height(x - 1e-3, y)) / 2e-3, hy = (height(x, y + 1e-3) - height(x, y - 1e-3)) / 2e-3;
            m.n.push_back(Vector3d(-hx, -hy, 1).normalized());
            m.excluded.push_back(std::pow((x - 25) / 12, 2) + std::pow((y - 15) / 10, 2) < 1);
        }
    }
    return m;
}

struct Result {
    Isometry3d T;
    double rms;
    int inliers;
};

// Point-to-plane ICP with gate tau and region masking.
Result icp(const std::vector<Vector3d>& src, const Model& m, const KdTree& tree, Isometry3d T, double tau, bool useMask, int iters = 30) {
    Result r{T, 1e9, 0};
    for (int it = 0; it < iters; ++it) {
        Eigen::Matrix<double, 6, 6> A = Eigen::Matrix<double, 6, 6>::Zero();
        Eigen::Matrix<double, 6, 1> b = Eigen::Matrix<double, 6, 1>::Zero();
        double sse = 0;
        int in = 0;
        for (const auto& s : src) {
            Vector3d p = T * s;
            int j = tree.nearest(p);
            double d = m.n[j].dot(p - m.v[j]);
            if ((m.v[j] - p).norm() > tau || (useMask && m.excluded[j])) {
                continue;
            }
            Eigen::Matrix<double, 6, 1> a;
            a << p.cross(m.n[j]), m.n[j];
            A += a * a.transpose();
            b -= a * d;
            sse += d * d;
            ++in;
        }
        r.inliers = in;
        r.rms = in ? std::sqrt(sse / in) : 1e9;
        if (in < 10) {
            break;
        }
        Eigen::Matrix<double, 6, 1> x = A.ldlt().solve(b);
        Isometry3d dT = Isometry3d::Identity();
        Vector3d w = x.head<3>();
        if (w.norm() > 1e-12) {
            dT.linear() = Eigen::AngleAxisd(w.norm(), w.normalized()).toRotationMatrix();
        }
        dT.translation() = x.tail<3>();
        T = dT * T;
        if (x.norm() < 1e-6) {
            break;
        }
    }
    r.T = T;
    return r;
}

double score(const Result& r, int n) { return r.rms + 5.0 * (1.0 - static_cast<double>(r.inliers) / n); }  // penalise lost inliers

Result robustRegister(const std::vector<Vector3d>& src, const Model& m, const KdTree& tree, const Isometry3d& coarse, std::mt19937& rng) {
    const int levels = 3, perturbs = 6;
    Result best = icp(src, m, tree, coarse, 8.0, true);
    std::normal_distribution<double> g(0, 1);
    for (int l = 0; l < levels; ++l) {
        double f = static_cast<double>(l) / (levels - 1);
        double tau = 8.0 * std::pow(2.5 / 8.0, f), rotDeg = 5.0 * std::pow(1.0 / 5.0, f), trans = 2.0 * std::pow(0.5 / 2.0, f);
        best = icp(src, m, tree, best.T, tau, true);
        for (int k = 0; k < perturbs; ++k) {
            Isometry3d P = Isometry3d::Identity();
            Vector3d ax(g(rng), g(rng), g(rng));
            P.linear() = Eigen::AngleAxisd(rotDeg * kDeg * g(rng), ax.normalized()).toRotationMatrix();
            P.translation() = trans * Vector3d(g(rng), g(rng), g(rng));
            Result cand = icp(src, m, tree, P * best.T, tau, true);
            Isometry3d delta = coarse.inverse() * cand.T;              // motion constraint vs the coarse pose
            bool plausible = Eigen::AngleAxisd(delta.linear()).angle() < 30 * kDeg && delta.translation().norm() < 30;
            if (plausible && score(cand, static_cast<int>(src.size())) < score(best, static_cast<int>(src.size()))) {
                best = cand;
            }
        }
    }
    return icp(src, m, tree, best.T, 2.5, true);
}

int main() {
    std::mt19937 rng(31);
    Model model = makeModel();
    KdTree tree(model.v);
    std::uniform_real_distribution<double> ux(-50, 50), uy(-40, 40);
    std::normal_distribution<double> noise(0, 0.25), g(0, 1);

    // The patient: model surface + an osteophyte (bump up to 4 mm) inside the excluded region, probe noise, 4 lifted points.
    auto patientSurface = [&](double x, double y) {
        double bump = 4 * std::exp(-(std::pow((x - 25) / 7, 2) + std::pow((y - 15) / 6, 2)));
        return Vector3d(x, y, height(x, y) + bump);
    };
    std::vector<Vector3d> onPatient;
    for (int i = 0; i < 160; ++i) {
        Vector3d p = patientSurface(ux(rng), uy(rng)) + Vector3d(noise(rng), noise(rng), noise(rng));
        if (i % 40 == 0) {
            p.z() += 12;
        }
        onPatient.push_back(p);
    }
    // Also a dense patch of probes deliberately painted on the osteophyte.
    for (int i = 0; i < 40; ++i) {
        onPatient.push_back(patientSurface(25 + 5 * g(rng), 15 + 4 * g(rng)));
    }

    const int trials = 40;
    std::printf("success (< 1 deg and < 1 mm) over %d random starts per row:\n", trials);
    std::printf("coarse error (sigma) | plain ICP, 2.5 mm gate, masked | 8->2.5 mm gate, NO mask | robust + mask\n");
    for (double coarseDeg : {6.0, 15.0}) {
        int okPlain = 0, okNoMask = 0, okRobust = 0;
        for (int t = 0; t < trials; ++t) {
            Isometry3d truth = Isometry3d::Identity();                     // tracker -> model
            truth.linear() = Eigen::AngleAxisd(10 * kDeg * g(rng), Vector3d(g(rng), g(rng), g(rng)).normalized()).toRotationMatrix();
            truth.translation() = Vector3d(5 * g(rng), 5 * g(rng), 3 * g(rng));
            std::vector<Vector3d> src;
            for (const auto& p : onPatient) {
                src.push_back(truth.inverse() * p);
            }
            Isometry3d coarse = Isometry3d::Identity();                    // landmark alignment error
            coarse.linear() = Eigen::AngleAxisd(coarseDeg * kDeg * g(rng), Vector3d(g(rng), g(rng), g(rng)).normalized()).toRotationMatrix();
            coarse.translation() = (coarseDeg / 2) * Vector3d(g(rng), g(rng), g(rng));
            coarse = coarse * truth;
            auto success = [&](const Isometry3d& T) {
                return Eigen::AngleAxisd(T.linear().transpose() * truth.linear()).angle() < 1 * kDeg &&
                       (T.translation() - truth.translation()).norm() < 1.0;
            };
            okPlain += success(icp(src, model, tree, coarse, 2.5, true).T);
            Result noMask = icp(src, model, tree, coarse, 8.0, false);
            noMask = icp(src, model, tree, noMask.T, 2.5, false);
            okNoMask += success(noMask.T);
            okRobust += success(robustRegister(src, model, tree, coarse, rng).T);
        }
        std::printf("        %4.0f deg      |            %2d/%d               |         %2d/%d          |    %2d/%d\n",
                    coarseDeg, okPlain, trials, okNoMask, trials, okRobust, trials);
    }
    return 0;
}
```

**Result of this exact program** (40 randomised trials per row):

| Coarse alignment error (σ) | Plain ICP, 2.5 mm gate, masked | Two-stage gate, **no mask** | Annealed + perturbed + constrained + mask |
|---|---|---|---|
| 6° / 3 mm | 40/40 | 31/40 | 40/40 |
| 15° / 7.5 mm | 31/40 | 28/40 | **40/40** |

Two separate lessons. **Masking** matters at every error level: without it, about a quarter of the registrations are dragged off by the points painted on the osteophyte. **Annealing and restarts** only start to matter once the coarse alignment leaves plain ICP's capture range. That is exactly why you measure success rates as a function of the initial error (exercise 2), not on one hand-picked case.

---

## 4. Non-rigid stage and outputs

After the rigid stage:
1. Compute residual displacements at the inlier probes: from each probe's closest point on the model to the probe itself (along the normal).
2. Fit the RBF (Level 13): a global kernel with λ for sparse data, a compact kernel for dense data. Exclude masked regions, so the model isn't bent towards an osteophyte the plan should ignore.
3. Smooth, recompute normals, and undo any probe-radius inflation.
4. Run the validation checks: no folds, maximum displacement, residual RMS.

**Outputs** of a registration component, consumed by planning and the user interface:

| Output | Example |
|---|---|
| Final transform | `trackerTmodel` (4×4) |
| Deformed mesh | vertices + normals in the model frame |
| Quality | inlier RMS, inlier count, points used / rejected (and why) |
| Status | success / insufficient input (with region) / failed to converge / implausible motion |
| Flags | `isRunning`, `hasFailed`, a progress fraction |

---

## 5. Running it asynchronously

Registration takes from hundreds of milliseconds to seconds. It must never block the real-time tracking loop or the user interface (Level 17). The standard shape:

```cpp
#include <atomic>
#include <chrono>
#include <cstdio>
#include <mutex>
#include <optional>
#include <stop_token>
#include <thread>

// A cancellable background job that publishes progress and, on completion, its result.
class AsyncRegistration {
public:
    void start(int workUnits) {
        worker_ = std::jthread([this, workUnits](std::stop_token st) { run(st, workUnits); });
    }
    void cancel() { worker_.request_stop(); }                    // e.g. the user collected new points
    void join() {
        if (worker_.joinable()) {
            worker_.join();
        }
    }
    bool running() const { return running_.load(); }
    double progress() const { return progress_.load(); }
    std::optional<double> result() const {
        std::lock_guard lock(resultMutex_);
        return result_;
    }

private:
    void run(std::stop_token st, int units) {
        running_ = true;
        double acc = 0;
        for (int i = 0; i < units; ++i) {
            if (st.stop_requested()) {                               // cooperative cancellation point
                running_ = false;
                return;
            }
            {
                std::lock_guard lock(sharedSolverMutex());           // a non-thread-safe shared resource (e.g. a GPU context)
                acc += 0.001;                                        // ... one ICP iteration ...
            }
            std::this_thread::sleep_for(std::chrono::milliseconds(2));
            progress_ = static_cast<double>(i + 1) / units;
        }
        {
            std::lock_guard lock(resultMutex_);
            result_ = acc;                                           // publish atomically, all at once
        }
        running_ = false;
    }
    static std::mutex& sharedSolverMutex() {
        static std::mutex m;
        return m;
    }
    std::jthread worker_;
    std::atomic<bool> running_{false};
    std::atomic<double> progress_{0};
    mutable std::mutex resultMutex_;
    std::optional<double> result_;
};

int main() {
    AsyncRegistration femur, tibia;
    femur.start(50);
    tibia.start(50);                                    // two jobs share the solver mutex safely
    std::this_thread::sleep_for(std::chrono::milliseconds(30));
    tibia.cancel();                                     // new tibia points arrived: restart later
    femur.join();
    tibia.join();
    std::printf("femur: progress %.0f%%, result %s\n", 100 * femur.progress(), femur.result() ? "ready" : "none");
    std::printf("tibia: progress %.0f%%, result %s (cancelled)\n", 100 * tibia.progress(), tibia.result() ? "ready" : "none");
    return 0;
}
```

Key rules:
- The UI thread **reads** status flags. It never waits on the worker.
- **Cancellation is cooperative**: the worker checks the stop token at safe points.
- Results are **published whole** (under a lock, or by swapping a pointer). Consumers never see a half-updated transform.
- A process-wide mutex serialises access to a shared, non-thread-safe resource, at the cost of serialising those sections.

---

## 6. Testing a pipeline

| Test | Purpose |
|---|---|
| **Synthetic ground truth**, many random trials | success rate and error distribution vs initial misalignment, noise and outliers (§3 is a small example) |
| **Capture-range curve** | success rate as a function of initial rotation/translation error; defines how good the coarse stage must be |
| **Adversarial inputs** | flat regions, too few points, all points on the masked region, huge outliers. Must fail **with the right reason** |
| **Regression datasets** | stored real cases with accepted results; any change in output is reviewed |
| **Phantoms** | physical bones with known geometry and fiducials: end-to-end TRE |
| **Timing** | worst-case latency within budget; cancellation latency |

---

## 7. Common mistakes

| Mistake | Effect | Fix |
|---|---|---|
| One algorithm, no coarse stage | works on the bench, fails on outliers | coarse → robust → fine |
| No region masking | registration drags towards anatomy the model lacks | mask unreliable regions |
| Comparing restarts by RMS alone | restarts "win" by discarding points | penalise lost inliers |
| No motion limits | silently accepts a wrong local minimum | constrain vs the coarse pose |
| Running in the UI or real-time thread | frozen display, missed tracking frames | worker thread + cooperative cancellation |
| A single overall "failed" | the user doesn't know what to do | specific reasons and regions |

---

## Quiz

:::quiz Registration pipelines
? With a CT-derived bone model, why is the non-rigid stage usually unnecessary?
- [ ] CT has no noise
- [x] the model is already the patient's own bone shape, so only the rigid pose must be found
- [ ] RBFs don't work with CT
> CT gives a patient-specific shape. (Cartilage, which CT doesn't show, must be masked or offset.)

? Why does a no-image pipeline use a global, smooth deformation kernel?
- [x] the probed data is sparse, so each correction should influence broad regions smoothly
- [ ] global kernels are always faster
- [ ] compact kernels can't be used in 3D
> Compact kernels suit dense data. Sparse data needs wide influence plus regularisation.

? Probes touch a bony growth that the model lacks. What does region masking achieve?
- [ ] it adds the growth to the model
- [x] it stops those points from acting as inliers that would pull the registration off the true surface
- [ ] it increases the gate threshold
> Points in excluded regions are ignored for matching, so they can't bias the pose.

? Why add a penalty for lost inliers when comparing perturbation restarts?
- [ ] to make the code shorter
- [x] otherwise a pose that rejects most points can show a deceptively low RMS and "win"
- [ ] because RMS can't be computed for few points
> A low RMS over a handful of inliers is not a good registration.

? What should happen when a validation check finds too few points on the medial side?
- [ ] run the registration anyway and hope
- [x] stop early with a specific instruction: "collect points on the medial side"
- [ ] silently duplicate the existing medial points
> Specific, early feedback is safer and faster for the user.

? Which design keeps the user interface responsive during registration?
- [ ] running registration in the UI thread between redraws
- [x] a worker thread with progress/status flags, cooperative cancellation, and results published whole
- [ ] busy-waiting on the result
> The UI only reads state and never blocks on the worker.

? How should a pipeline's robustness be characterised?
- [ ] with one successful example case
- [x] with success rates over many randomised trials (initial error, noise, outliers), plus regression and phantom data
- [ ] by the RMS of one run
> Registration is a statistical process: measure distributions and capture ranges.
:::

---

## Practice

1. Implement the input validator from §2 (count, spread, per-region coverage, degeneracy), returning a specific reason. Test it with five adversarial inputs.
2. Using §3, plot (or print) the **capture-range curve**: the success rate of plain ICP and of the robust pipeline as the coarse rotation error grows from 2° to 20°.
3. In §3, increase the osteophyte to 8 mm and paint 80 probes on it. How do the masked and unmasked success rates change?
4. Extend `AsyncRegistration` with a `restart()` that cancels any running job and starts a new one with fresh data, guaranteeing that a stale result is never published.

:::details Show solution
1. Order the checks from cheapest to most specific: count → spread (covariance eigenvalues) → per-region counts (classify each point by the region of its closest model vertex) → the 6×6 degeneracy spectrum. Return an enum plus a region name. Adversarial cases: 10 points; 100 points within 5 mm; 100 points on the anterior region only; 100 points on a flat patch; 100 points of which 60 are 20 mm off the surface. Each must produce its own distinct reason.
2. Wrap the trial loop in an outer loop over the coarse error σ ∈ {2, 4, …, 20}°. Plain ICP's success falls off quickly beyond its capture range. The robust pipeline holds up much longer, until the 30° motion constraint and the perturbation sizes cap it. The curve tells you how accurate the coarse (landmark) stage must be.
3. Without the mask, a bigger, heavily probed osteophyte drags the fit further and the unmasked success rate drops. With the mask, those points are ignored, so the success rate barely changes, provided enough points remain elsewhere.
4. Give each job a monotonically increasing **generation number**. `restart()` increments it, requests stop on the old `jthread`, joins it, and starts the new one with the new generation. The worker publishes its result only if its generation still equals the current one (checked under the result mutex). Then a slow, stale job that finishes late can never overwrite a newer result.
:::

---

## Papers & further reading

- **P. Besl, N. McKay** (1992) and **S. Rusinkiewicz, M. Levoy** (2001), from Level 10: the building blocks and their variants.
- **S. Kirkpatrick, C. D. Gelatt, M. P. Vecchi — "Optimization by simulated annealing,"** *Science* 220(4598), 1983. The origin of annealing schedules.
- **G. Zheng, X. Dong, K. T. Rajamani, X. Zhang, M. Styner, R. U. Thoranaghatte, L.-P. Nolte, M. A. González Ballester — "Accurate and robust reconstruction of a surface model of the proximal femur from sparse-point data and a dense-point distribution model for surgical navigation,"** *IEEE Trans. Biomedical Engineering* 54(12), 2007. A complete sparse-point pipeline with statistical models.
- **ISO 14971** (risk management for medical devices) and **IEC 62304** (medical device software life-cycle): the regulatory context for how such pipelines are specified, verified and validated.

## External resources

- **Open3D "Pipelines" tutorials**: global registration → ICP refinement, end to end.
- **3D Slicer** (slicer.org): open-source registration tools and a practical environment for experimenting with real image data.
- **cppreference — `std::jthread`, `std::stop_token`**: cooperative cancellation in standard C++20.
