# Level 21 · Capstone: a Navigation Geometry Sandbox

> **Key idea:** Everything in this course fits into one chain. A tracked probe is **calibrated** (pivot). It **digitises** landmarks and surface points. Those are **registered** to a bone model (coarse paired-point, then ICP). A **plan** is expressed in the bone frame. The cutter's position is mapped through the registration into a **voxel model**, where **speed control** keeps it out of protected bone. The capstone builds that chain end to end on synthetic data, with acceptance checks at each stage. It also shows what goes wrong when one link is weak: a cutter guarded by perfectly good speed control still cuts protected bone when the registration feeding it is off by a few millimetres.

**What you'll do**
- Build a single C++ program with separate modules for transforms, pivot calibration, registration (behind a **Strategy** interface), a small **reactive** dependency graph, and voxel cutting with speed control.
- Check each stage against synthetic ground truth, and reject degenerate inputs.
- Run the cutting simulation three ways (no speed control; speed control with coarse registration; speed control with ICP registration) and explain the difference.
- Document the threads and data flow you would use for a real-time version (Levels 17–19).
- Use the 10-week study plan and the reading list to review the whole course.

> **Note:** Synthetic data, educational code. Real navigation software is developed under medical-device quality systems, with independent safety mechanisms, hazard analysis and clinical validation.

---

## 1. Project layout

A real version of this sandbox would be a small CMake project with one library per module, so that each module is tested on its own:

```text
sandbox/
  CMakeLists.txt
  geometry/      transforms.hpp/.cpp      (Levels 5–6)
  calibration/   pivot.hpp/.cpp           (Level 7)
  registration/  strategy.hpp, kabsch.cpp, icp.cpp   (Levels 9–11)
  reactive/      graph.hpp                (Level 19)
  cutting/       voxels.hpp/.cpp, speed_law.hpp      (Level 16)
  app/           main.cpp — wiring only; no maths here
  tests/         one test file per module + an end-to-end test
```

```text
# no-test (CMake)
cmake_minimum_required(VERSION 3.20)
project(sandbox CXX)
set(CMAKE_CXX_STANDARD 20)
find_package(Eigen3 3.4 REQUIRED NO_MODULE)
add_library(geometry calibration/pivot.cpp registration/kabsch.cpp registration/icp.cpp cutting/voxels.cpp)
target_link_libraries(geometry PUBLIC Eigen3::Eigen)
add_executable(sandbox app/main.cpp)
target_link_libraries(sandbox PRIVATE geometry)
enable_testing()
add_executable(tests tests/all.cpp)
target_link_libraries(tests PRIVATE geometry)
add_test(NAME tests COMMAND tests)
```

To keep it runnable on this page, the code below puts all modules in one file, with clear section markers.

## 2. Acceptance checks

| # | Check | Pass criterion |
|---|---|---|
| 1 | Transform chain round-trip | `T · T⁻¹ = I` within 1e-10 |
| 2 | Pivot calibration (40 poses, 0.1 mm noise) | tip offset error < 1 mm |
| 2b | Degenerate pivot input (no rotation) | rejected with a message |
| 3 | Registration (4 landmarks with 1.5 mm picking error + 51 surface points on the exposed upper side) | max error over the whole model < 0.5 mm vs ground truth |
| 3b | Collinear landmarks | rejected with a message |
| 4 | Reactive update | editing the plan doesn't rerun registration |
| 5 | Cutting with speed control and the refined registration | 0 protected voxels touched; > 70 % of the planned volume removed |

Two details matter. **Residuals are not errors.** The registration RMS (fit to the data) is reported next to the **true** error (against ground truth, only available in simulation). Each stage also uses the outputs of the previous one: probe points are computed with the *calibrated* tip offset, so calibration error propagates into registration and from there into cutting.

---

## 3. The sandbox

```cpp
// Capstone: a miniature navigation geometry sandbox (synthetic data only).
#include <Eigen/Dense>
#include <algorithm>
#include <cmath>
#include <cstdio>
#include <functional>
#include <limits>
#include <memory>
#include <optional>
#include <random>
#include <stdexcept>
#include <string>
#include <vector>

using Eigen::Isometry3d;
using Eigen::Matrix3d;
using Eigen::Vector3d;
using Points = std::vector<Vector3d>;

// ============ module: transforms ============
Isometry3d makePose(const Vector3d& axis, double deg, const Vector3d& t) {
    Isometry3d T = Isometry3d::Identity();
    T.linear() = Eigen::AngleAxisd(deg * M_PI / 180.0, axis.normalized()).toRotationMatrix();
    T.translation() = t;
    return T;
}
double rotationErrorDeg(const Isometry3d& A, const Isometry3d& B) {
    Eigen::AngleAxisd d(A.linear().transpose() * B.linear());
    return std::abs(d.angle()) * 180.0 / M_PI;
}

// ============ module: pivot calibration ============
struct PivotResult {
    Vector3d tipInTool, pivotInCamera;
    double rms;
};
PivotResult pivotCalibrate(const std::vector<Isometry3d>& toolPoses) {
    const int n = static_cast<int>(toolPoses.size());
    if (n < 4) throw std::invalid_argument("pivot: need at least 4 poses");
    Eigen::MatrixXd A(3 * n, 6);
    Eigen::VectorXd b(3 * n);
    for (int i = 0; i < n; ++i) {                                    // R_i t - P = -p_i
        A.block<3, 3>(3 * i, 0) = toolPoses[i].linear();
        A.block<3, 3>(3 * i, 3) = -Matrix3d::Identity();
        b.segment<3>(3 * i) = -toolPoses[i].translation();
    }
    Eigen::JacobiSVD<Eigen::MatrixXd> svd(A, Eigen::ComputeThinU | Eigen::ComputeThinV);
    const auto& s = svd.singularValues();
    if (s(5) < 1e-3 * s(0)) throw std::invalid_argument("pivot: poses do not span enough rotation (degenerate)");
    Eigen::VectorXd x = svd.solve(b);
    double rms = std::sqrt((A * x - b).squaredNorm() / n);
    return {x.head<3>(), x.tail<3>(), rms};
}

// ============ module: registration (Strategy) ============
struct RegResult {
    Isometry3d T;                                                    // maps camera points into the bone (model) frame
    double rms;
    int iterations;
};
Isometry3d kabsch(const Points& src, const Points& dst) {          // least-squares rigid fit, dst ~ T * src
    const int n = static_cast<int>(src.size());
    if (n < 3) throw std::invalid_argument("registration: need at least 3 point pairs");
    Vector3d cs = Vector3d::Zero(), cd = Vector3d::Zero();
    for (int i = 0; i < n; ++i) cs += src[i], cd += dst[i];
    cs /= n, cd /= n;
    Matrix3d H = Matrix3d::Zero();
    for (int i = 0; i < n; ++i) H += (src[i] - cs) * (dst[i] - cd).transpose();
    Eigen::JacobiSVD<Matrix3d> svd(H, Eigen::ComputeFullU | Eigen::ComputeFullV);
    if (svd.singularValues()(1) < 1e-6 * svd.singularValues()(0)) throw std::invalid_argument("registration: points are collinear (degenerate)");
    Matrix3d D = Matrix3d::Identity();
    D(2, 2) = (svd.matrixV() * svd.matrixU().transpose()).determinant() < 0 ? -1 : 1;   // no reflections
    Isometry3d T = Isometry3d::Identity();
    T.linear() = svd.matrixV() * D * svd.matrixU().transpose();
    T.translation() = cd - T.linear() * cs;
    return T;
}
double pairedRms(const Isometry3d& T, const Points& src, const Points& dst) {
    double s = 0;
    for (std::size_t i = 0; i < src.size(); ++i) s += (T * src[i] - dst[i]).squaredNorm();
    return std::sqrt(s / src.size());
}

struct RegistrationStrategy {
    virtual ~RegistrationStrategy() = default;
    virtual const char* name() const = 0;
    // `probe` in camera coordinates; `model` in bone coordinates; `pairs` are landmark correspondences.
    virtual RegResult solve(const Points& probe, const Points& model, const Points& lmCam, const Points& lmModel) const = 0;
};
struct LandmarksOnly : RegistrationStrategy {
    const char* name() const override { return "landmarks only"; }
    RegResult solve(const Points&, const Points&, const Points& lmCam, const Points& lmModel) const override {
        Isometry3d T = kabsch(lmCam, lmModel);
        return {T, pairedRms(T, lmCam, lmModel), 0};
    }
};
struct LandmarksThenIcp : RegistrationStrategy {
    const char* name() const override { return "landmarks + ICP"; }
    RegResult solve(const Points& probe, const Points& model, const Points& lmCam, const Points& lmModel) const override {
        Isometry3d T = kabsch(lmCam, lmModel);
        double prev = std::numeric_limits<double>::max(), rms = 0;
        int it = 0;
        for (; it < 50; ++it) {
            Points matched(probe.size());
            double s = 0;
            for (std::size_t i = 0; i < probe.size(); ++i) {           // brute-force nearest model point
                Vector3d p = T * probe[i];
                double best = std::numeric_limits<double>::max();
                for (const auto& m : model) {
                    double d = (m - p).squaredNorm();
                    if (d < best) best = d, matched[i] = m;
                }
                s += best;
            }
            rms = std::sqrt(s / probe.size());
            if (prev - rms < 1e-6) break;
            prev = rms;
            T = kabsch(probe, matched);
        }
        return {T, rms, it};
    }
};

// ============ module: tiny reactive graph (Observer-style dirty propagation) ============
struct Cell {
    std::vector<Cell*> dependents;
    bool dirty = true;
    void invalidate() {
        if (dirty) return;
        dirty = true;
        for (Cell* d : dependents) d->invalidate();
    }
    void touch() {                                                    // an input changed
        for (Cell* d : dependents) d->invalidate();
    }
};
template <class T>
struct Computed : Cell {
    std::function<T()> fn;
    std::optional<T> value;
    int runs = 0;
    Computed(std::function<T()> f, std::vector<Cell*> deps) : fn(std::move(f)) {
        for (Cell* d : deps) d->dependents.push_back(this);
    }
    const T& get() {
        if (dirty || !value) {
            value = fn();
            ++runs;
            dirty = false;
        }
        return *value;
    }
};

// ============ module: voxels + speed control ============
enum Label : unsigned char { EMPTY, REMOVE, PROTECT };
struct Grid {
    Vector3d origin;
    double h;
    int nx, ny, nz;
    std::vector<Label> L;
    Vector3d centre(int i, int j, int k) const { return origin + h * Vector3d(i + 0.5, j + 0.5, k + 0.5); }
    Label& at(int i, int j, int k) { return L[(static_cast<std::size_t>(k) * ny + j) * nx + i]; }
    int count(Label x) const { return static_cast<int>(std::count(L.begin(), L.end(), x)); }
};
struct SweepStats {
    int removed = 0, overcut = 0;
};
SweepStats sweep(Grid& g, const Vector3d& a, const Vector3d& b, double r) {
    SweepStats s;
    Vector3d lo = a.cwiseMin(b).array() - r, hi = a.cwiseMax(b).array() + r;
    auto idx = [&](double v, double o, int n) { return std::clamp(static_cast<int>(std::floor((v - o) / g.h)), 0, n - 1); };
    Vector3d ab = b - a;
    double len2 = ab.squaredNorm();
    for (int k = idx(lo.z(), g.origin.z(), g.nz); k <= idx(hi.z(), g.origin.z(), g.nz); ++k)
        for (int j = idx(lo.y(), g.origin.y(), g.ny); j <= idx(hi.y(), g.origin.y(), g.ny); ++j)
            for (int i = idx(lo.x(), g.origin.x(), g.nx); i <= idx(hi.x(), g.origin.x(), g.nx); ++i) {
                Vector3d v = g.centre(i, j, k);
                double t = len2 > 0 ? std::clamp((v - a).dot(ab) / len2, 0.0, 1.0) : 0.0;
                if ((v - (a + t * ab)).norm() > r) continue;
                Label& l = g.at(i, j, k);
                if (l == REMOVE) l = EMPTY, ++s.removed;
                else if (l == PROTECT) ++s.overcut;
            }
    return s;
}
double speedFactor(double clearance, double dSafe, double dFull) { return std::clamp((clearance - dSafe) / (dFull - dSafe), 0.0, 1.0); }

// ============ the sandbox ============
int main() {
    std::mt19937 rng(21);
    std::normal_distribution<double> noise(0.0, 1.0);
    std::uniform_real_distribution<double> uni(-1.0, 1.0);
    auto jitter = [&](double sd) -> Vector3d { return Vector3d(noise(rng), noise(rng), noise(rng)) * sd; };   // -> Vector3d: no dangling expression
    int failures = 0;
    auto check = [&](const char* what, bool ok, const std::string& detail) {
        std::printf("[%s] %-44s %s\n", ok ? "PASS" : "FAIL", what, detail.c_str());
        failures += !ok;
    };
    char buf[160];

    // Synthetic bone: ellipsoid surface (semi-axes 30, 25, 20 mm) sampled with a Fibonacci spiral.
    Points model;
    const int nm = 1500;
    for (int i = 0; i < nm; ++i) {
        double z = 1 - 2 * (i + 0.5) / nm, rr = std::sqrt(1 - z * z), phi = i * M_PI * (3 - std::sqrt(5.0));
        model.emplace_back(30 * rr * std::cos(phi), 25 * rr * std::sin(phi), 20 * z);
    }
    Points lmModel = {{30, 0, 0}, {-30, 0, 0}, {0, 25, 0}, {0, 0, 20}};   // four "anatomical landmarks"

    // 1. Transforms: camera <- bone tracker <- bone; round trip.
    Isometry3d camFromTracker = makePose({0.2, 1, 0.3}, 35, {120, -40, 900});
    Isometry3d trackerFromBone = makePose({1, 0, 0.4}, -20, {15, 60, -30});
    Isometry3d camFromBone = camFromTracker * trackerFromBone;           // ground truth
    double rt = ((camFromBone * camFromBone.inverse()).matrix() - Eigen::Matrix4d::Identity()).norm();
    std::snprintf(buf, sizeof buf, "residual %.1e", rt);
    check("1. transform chain round-trips", rt < 1e-10, buf);

    // 2. Pivot calibration of the probe (true tip offset (0, 0, 150) mm), 0.1 mm tracking noise.
    Vector3d tipTrue(0, 0, 150), pivotCam(50, 20, 1000);
    std::vector<Isometry3d> poses;
    for (int i = 0; i < 40; ++i) {
        Isometry3d P = makePose({uni(rng), uni(rng), 0.3 * uni(rng)}, 25 * std::abs(uni(rng)) + 5, Vector3d::Zero());
        P.translation() = pivotCam - P.linear() * tipTrue + jitter(0.1);
        poses.push_back(P);
    }
    PivotResult piv = pivotCalibrate(poses);
    double tipErr = (piv.tipInTool - tipTrue).norm();
    std::snprintf(buf, sizeof buf, "tip error %.2f mm, fit rms %.2f mm", tipErr, piv.rms);
    check("2. pivot calibration recovers the tip", tipErr < 1.0, buf);
    try {
        std::vector<Isometry3d> same(10, poses[0]);
        pivotCalibrate(same);
        check("2b. degenerate pivot input rejected", false, "accepted!");
    } catch (const std::invalid_argument& e) {
        check("2b. degenerate pivot input rejected", true, e.what());
    }

    // Digitising: the probe tip is computed with the *calibrated* offset, so calibration error propagates.
    auto digitise = [&](const Vector3d& pBone, double sd) {
        Vector3d trueCam = camFromBone * pBone;
        Isometry3d P = makePose({uni(rng), uni(rng), uni(rng)}, 30 * uni(rng), Vector3d::Zero());
        P.translation() = trueCam - P.linear() * tipTrue + jitter(sd);
        return Vector3d(P * piv.tipInTool);
    };
    Points lmCam, probe;
    for (const auto& l : lmModel) lmCam.push_back(digitise(l + jitter(1.5), 0.1));   // landmarks: ~1.5 mm picking error
    for (int i = 0; i < 80; ++i) {
        const Vector3d& m = model[(i * 37 + 11) % nm];
        if (m.z() > -5) probe.push_back(digitise(m, 0.1));                            // only the exposed upper surface
    }

    // 3. Registration through the Strategy interface + reactive graph.
    Cell landmarksIn, probeIn, planDepthIn;
    double planCutZ = 12.0;                                                         // cut plane z = 12 mm in the bone frame
    const RegistrationStrategy* strategy = nullptr;
    LandmarksOnly coarse;
    LandmarksThenIcp fine;
    Computed<RegResult> registration([&] { return strategy->solve(probe, model, lmCam, lmModel); }, {&landmarksIn, &probeIn});
    Computed<Vector3d> cutNormalInCamera([&] {
        Isometry3d camFromBoneEst = registration.get().T.inverse();
        return Vector3d(camFromBoneEst.linear() * Vector3d::UnitZ());
    }, {&registration, &planDepthIn});

    auto truthError = [&](const Isometry3d& boneFromCam) {
        double worst = 0;                                                            // max error over the model
        for (const auto& m : model) worst = std::max(worst, (boneFromCam * (camFromBone * m) - m).norm());
        return worst;
    };
    std::optional<RegResult> coarseResult;
    for (const RegistrationStrategy* s : {static_cast<const RegistrationStrategy*>(&coarse), static_cast<const RegistrationStrategy*>(&fine)}) {
        strategy = s;
        landmarksIn.touch();
        const RegResult& r = registration.get();
        double err = truthError(r.T);
        std::snprintf(buf, sizeof buf, "rms %.2f mm, true max error %.2f mm, %d ICP iterations", r.rms, err, r.iterations);
        std::printf("       %-16s %s\n", s->name(), buf);
        if (s == &coarse) coarseResult = r;
    }
    double fineErr = truthError(registration.get().T);
    std::snprintf(buf, sizeof buf, "true max error %.2f mm", fineErr);
    check("3. ICP registration within 0.5 mm", fineErr < 0.5, buf);
    try {
        kabsch({{0, 0, 0}, {1, 1, 1}, {2, 2, 2}}, {{0, 0, 0}, {1, 1, 1}, {2, 2, 2}});
        check("3b. collinear landmarks rejected", false, "accepted!");
    } catch (const std::invalid_argument& e) {
        check("3b. collinear landmarks rejected", true, e.what());
    }

    // 4. Reactive updates: a plan change must not re-run registration.
    int regRunsBefore = registration.runs;
    cutNormalInCamera.get();
    planDepthIn.touch();
    cutNormalInCamera.get();
    std::snprintf(buf, sizeof buf, "registration runs %d -> %d, plane runs %d", regRunsBefore, registration.runs, cutNormalInCamera.runs);
    check("4. plan edit recomputes only the plan", registration.runs == regRunsBefore && cutNormalInCamera.runs == 2, buf);

    // 5. Voxel cutting with speed control. Physics uses the TRUE pose; software uses the ESTIMATED one.
    auto runCut = [&](const Isometry3d& boneFromCamEst, bool speedControl) {
        Grid g{{-24, -20, 4}, 0.5, 96, 80, 36, {}};
        g.L.assign(static_cast<std::size_t>(g.nx) * g.ny * g.nz, EMPTY);
        for (int k = 0; k < g.nz; ++k)
            for (int j = 0; j < g.ny; ++j)
                for (int i = 0; i < g.nx; ++i) {
                    Vector3d c = g.centre(i, j, k);
                    if (std::pow(c.x() / 30, 2) + std::pow(c.y() / 25, 2) + std::pow(c.z() / 20, 2) > 1) continue;
                    g.at(i, j, k) = c.z() > planCutZ ? REMOVE : PROTECT;
                }
        int planned = g.count(REMOVE);
        const double r = 2.0, dSafe = 0.5, dFull = 2.0;
        SweepStats total;
        std::optional<Vector3d> prevTrue;
        for (double z : {19.0, 17.0, 15.6, 14.6, 13.2}) {                          // the last pass is too deep
            for (int row = 0; row <= 24; ++row)                                      // serpentine raster
                for (int col = 0; col <= 88; ++col) {
                    double x = -22 + 0.5 * (row % 2 ? 88 - col : col), y = -18 + 1.5 * row;
                    Vector3d trueBone(x, y, z);
                    Vector3d cam = camFromBone * trueBone;                           // where the tool really is
                    Vector3d est = boneFromCamEst * cam;                             // where the software thinks it is
                    double clearance = est.z() - r - planCutZ;
                    bool spinning = !speedControl || speedFactor(clearance, dSafe, dFull) > 0;
                    if (spinning && prevTrue) {
                        SweepStats s = sweep(g, *prevTrue, trueBone, r);
                        total.removed += s.removed, total.overcut += s.overcut;
                    }
                    prevTrue = spinning ? std::optional<Vector3d>(trueBone) : std::nullopt;
                }
        }
        return std::make_pair(total, 100.0 * total.removed / planned);
    };
    Isometry3d fineT = registration.get().T;
    auto [noCtl, noCtlPct] = runCut(fineT, false);
    auto [coarseCut, coarsePct] = runCut(coarseResult->T, true);
    auto [fineCut, finePct] = runCut(fineT, true);
    std::printf("       no speed control:          removed %.1f%% of plan, protected voxels touched %d\n", noCtlPct, noCtl.overcut);
    std::printf("       speed control, coarse reg: removed %.1f%% of plan, protected voxels touched %d\n", coarsePct, coarseCut.overcut);
    std::printf("       speed control, ICP reg:    removed %.1f%% of plan, protected voxels touched %d\n", finePct, fineCut.overcut);
    std::snprintf(buf, sizeof buf, "%d protected voxels touched, %.1f%% of plan removed", fineCut.overcut, finePct);
    check("5. no overcut with ICP registration", fineCut.overcut == 0 && finePct > 70, buf);

    std::printf("%s: %d failed check(s)\n", failures ? "SANDBOX FAILED" : "ALL CHECKS PASSED", failures);
    return failures ? 1 : 0;
}
```

### Reading the results

- **Stage 2.** 40 poses with 0.1 mm noise give a tip error below 0.1 mm. The fit RMS (≈ 0.17 mm) is larger than the tip error: the RMS measures scatter of the data, the tip error measures the estimate.
- **Stage 3.** Four landmarks with 1.5 mm picking error give a coarse registration whose *worst* error over the bone is about 4 mm, far more than its 1 mm RMS suggests. Landmark errors are amplified by the lever arm (Level 9). ICP on surface points brings the true error to about 0.1 mm in a few iterations.
- **Stage 4.** The dependency graph recomputes the plan when the plan changes, and leaves the expensive registration alone.
- **Stage 5** is the important one:

| Run | Removed | Protected voxels touched | Why |
|---|---|---|---|
| no speed control | 100 % | tens of thousands | the deep pass cuts straight into protected bone |
| speed control, coarse registration | ~94 % | tens of thousands | the software *thinks* the cutter is millimetres higher than it is, so it keeps spinning |
| speed control, ICP registration | ~89 % | **0** | the deep pass is stopped; a thin safety layer (≈ d_safe) remains |

Speed control can only be as good as the pose it receives. A safety margin of 0.5 mm protects nothing against a 4 mm registration error. That's why real systems verify registration accuracy (landmark checks, surface RMS, independent checkpoints) before enabling cutting, and keep checking during it.

---

## 4. Threads and data flow for a real-time version

Write this down before writing threaded code. It's part of the acceptance criteria.

| Data | Owner thread | Produced from | Consumed by | Mechanism |
|---|---|---|---|---|
| Tracker poses | service | camera driver | control | latest-value slot / best-effort feed |
| Calibration, registration | control (results from a worker) | async computers | control, UI | reactive graph; generation checks |
| Plan | control | UI commands | control, UI | command queue in; transient-local feed out |
| Voxel grid | control | cutter sweep each tick | UI | snapshot of changed blocks (triple buffer) |
| Speed command | control | voxels + clearance + speed law | tool driver | reliable feed with deadline |
| View model | control | everything above | UI | latest-value snapshot |

The control loop (fixed rate) per tick: drain commands → read the latest poses (reject stale timestamps) → map the cutter into the bone frame → clearance and thickness → speed law with hysteresis → publish the speed → sweep the voxels → publish snapshots. Any missing or stale input → speed 0.

---

## 5. 10-week study plan

| Week | Maths focus | Levels | Architecture track |
|---|---|---|---|
| 1 | Vectors and geometry | 0, 1 | 17 (layers, MVC/MVVM, startup) |
| 2 | Linear algebra, least squares, eigen/SVD | 2, 3, 4 | 17 (threads, queues) |
| 3 | Rotations and rigid transforms | 5, 6 | 18 (pub/sub, QoS, RPC, snapshots) |
| 4 | Calibration and anatomical frames | 7, 8 | 17–18 (hybrid MVVM, dispatchers) |
| 5 | Rigid registration and shape statistics | 9, 12 | 19 (reactive graphs) |
| 6 | ICP and global registration | 10, 11 | 19 (state machines) |
| 7 | RBF deformation | 13 | 20 (creational, behavioural patterns) |
| 8 | Registration pipelines | 14 | 20 (structural patterns, DI) |
| 9 | Planning and alignment | 15 | 20 (concurrency patterns) |
| 10 | Voxels and integration | 16, 21 | review of 17–20 |

Daily rhythm (30–60 min): concepts → hand calculation → code (run the examples, then the practice) → reading → quiz. In weeks 2, 4, 6 and 8, explain the week's algorithm without notes and test it on new synthetic data. In week 10, finish this capstone and explain how the software layers communicate.

---

## Quiz

:::quiz Capstone
? Coarse registration has RMS 1.1 mm on the landmarks, but its maximum error over the bone is about 4 mm. Why?
- [ ] the RMS is computed wrongly
- [x] the RMS measures fit to the few landmarks; rotation error is amplified at points far from them (lever arm)
- [ ] the bone model is wrong
> Fit residuals are not accuracy. Small rotation errors grow with distance.

? With speed control on, why does the coarse-registration run still touch protected bone?
- [x] the clearance is computed from the *estimated* pose; with mm-level registration error, the software believes the cutter is further away than it is
- [ ] speed control is disabled for coarse registration
- [ ] the voxel grid is too coarse
> A safety function is only as good as its inputs.

? Why are probe points computed with the *calibrated* tip offset rather than the true one?
- [ ] it's faster
- [ ] the true offset is unknown to the simulator
- [x] to model reality: errors from each stage propagate into the next, and the end-to-end check must include them
> End-to-end tests should include the real error chain.

? Which check catches a pivot calibration done without rotating the tool?
- [x] the singular-value (rank) check on the stacked system
- [ ] the round-trip test
- [ ] the voxel overcut count
> Without rotation, the tip offset is unobservable, and the system is rank-deficient.

? Changing the planned cut depth should cause which recomputation?
- [ ] registration and everything after it
- [ ] nothing until restart
- [x] only the plan-dependent nodes; registration is unaffected
> That's the point of the dependency graph.

? In the real-time design, what should happen when the latest tracking pose is stale?
- [ ] reuse the last pose and keep cutting
- [x] command speed 0 until fresh, valid poses arrive
- [ ] extrapolate indefinitely
> Missing or stale input → safe output.
:::

---

## Practice (capstone extensions)

1. **Swap strategies.** Add a third `RegistrationStrategy` that runs ICP from several perturbed starting poses and keeps the lowest RMS (Level 11). Check that it still passes, and measure its cost.
2. **Error budget.** Sweep the landmark picking noise (0.5, 1.5, 3 mm) and the tracking noise (0.05, 0.1, 0.3 mm). For each, record the true registration error and the overcut count. Which source dominates?
3. **Thickness strategy.** Replace the plane clearance with a distance-transform lookup (Level 16), so the protected region can be any shape.
4. **Threads.** Move the cutting loop to its own thread at 500 Hz and the "UI" (a progress printout) to another, using a request queue and a snapshot as in Levels 17–18. Run it under ThreadSanitizer.
5. **Write-up.** In one page, explain the data flow from camera to speed command, which thread owns each piece of data, and what happens when tracking is lost mid-cut.

:::details Hints
1. Implement `MultiStartIcp : RegistrationStrategy` that perturbs the coarse pose by ±10° about random axes and ±5 mm, runs the same ICP loop from each start, and keeps the best. The reactive graph and the cutting code don't change. That's the Strategy pattern paying off.
2. Expect landmark noise to dominate the coarse result, and tracking noise to dominate after ICP. ICP averages over many points, so 0.3 mm tracking noise still gives sub-0.2 mm registration.
3. Precompute the EDT of `PROTECT` voxels once after labelling. Each tick, clearance = EDT(cutter centre) − r.
4. Keep `Grid` owned by the cutting thread. Publish `removed` / `overcut` counters and a small 2D height map as the snapshot.
5. Use the table in section 4 as the skeleton.
:::

---

## Consolidated reading list

**Foundations**
- G. Strang — *Introduction to Linear Algebra*, 6th ed., Wellesley-Cambridge, 2023.
- K. M. Lynch, F. C. Park — *Modern Robotics: Mechanics, Planning, and Control*, Cambridge University Press, 2017 (free PDF and videos).
- J. Nocedal, S. J. Wright — *Numerical Optimization*, 2nd ed., Springer, 2006.

**Calibration and registration**
- B. K. P. Horn — "Closed-form solution of absolute orientation using unit quaternions," *JOSA A* 4(4), 1987.
- K. S. Arun, T. S. Huang, S. D. Blostein — "Least-squares fitting of two 3-D point sets," *IEEE TPAMI* 9(5), 1987.
- P. J. Besl, N. D. McKay — "A method for registration of 3-D shapes," *IEEE TPAMI* 14(2), 1992.
- J. Yang, H. Li, D. Campbell, Y. Jia — "Go-ICP: a globally optimal solution to 3D ICP point-set registration," *IEEE TPAMI* 38(11), 2016.
- A. Segal, D. Haehnel, S. Thrun — "Generalized-ICP," *RSS* 2009.
- J. M. Fitzpatrick, J. B. West, C. R. Maurer — "Predicting error in rigid-body point-based registration," *IEEE TMI* 17(5), 1998.

**Shape and deformation**
- T. F. Cootes, C. J. Taylor, D. H. Cooper, J. Graham — "Active shape models — their training and application," *CVIU* 61(1), 1995.
- F. L. Bookstein — "Principal warps: thin-plate splines and the decomposition of deformations," *IEEE TPAMI* 11(6), 1989.
- H. Wendland — *Scattered Data Approximation*, Cambridge University Press, 2005.

**Planning and cutting**
- S. J. MacDessi et al. — "Coronal Plane Alignment of the Knee (CPAK) classification," *Bone Joint J* 103-B(2), 2021.
- P. F. Felzenszwalb, D. P. Huttenlocher — "Distance transforms of sampled functions," *Theory of Computing* 8, 2012.
- G. Brisson, T. Kanade, A. DiGioia, B. Jaramaz — "Precision freehand sculpting of bone," *MICCAI* 2004.

**Software architecture**
- E. Gamma, R. Helm, R. Johnson, J. Vlissides — *Design Patterns*, Addison-Wesley, 1994.
- D. C. Schmidt et al. — *Pattern-Oriented Software Architecture, Vol. 2*, Wiley, 2000.
- OMG — *Data Distribution Service specification*, v1.4, 2015.
- D. Harel — "Statecharts: a visual formalism for complex systems," *Sci. Comput. Program.* 8(3), 1987.
- A. Williams — *C++ Concurrency in Action*, 2nd ed., Manning, 2019.

## External resources

- **3Blue1Brown — Essence of Linear Algebra** (YouTube): visual intuition for weeks 1–5.
- **Modern Robotics** course videos (Northwestern, on Coursera / YouTube): rigid-body motion.
- **Eigen documentation** (eigen.tuxfamily.org): decompositions and the "lazy evaluation and aliasing" pages.
- **GLM** (github.com/g-truc/glm): graphics-style vector and quaternion maths.
- **Point Cloud Library** and **Open3D**: production ICP and point-cloud tools to compare against.
- **refactoring.guru**: design patterns, illustrated.
