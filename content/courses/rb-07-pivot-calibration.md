# Level 7 · Pivot & Sphere Calibration

> **Key idea:** Some points can't be seen by the camera: a probe's tip, a burr's centre, the centre of the hip joint. But if a tracked rigid body **rotates about** such a point, the point stays fixed in two frames at once: fixed relative to the moving tracker, and fixed in space. Every tracked pose then gives three linear equations, and a few dozen poses pin the point down by least squares. The same maths calibrates a tool tip in a divot and locates the hip centre as the leg is circled. Its accuracy depends entirely on **how much the body rotates, and about how many axes**.

**What you'll learn**
- The pivot equations `R_k p + t_k = c`, stacked into one linear least-squares system.
- Hip-centre location as the same problem, and what has to stay still.
- Sphere fitting: algebraic (linear) vs geometric (nonlinear), and why short arcs bias the algebraic fit.
- Quality checks: residual RMS, spread of the implied centre, condition number and angular coverage.
- Outlier rejection, and how noise and motion range turn into error (Monte Carlo).

**Where this shows up:** calibrating a pointer or cutter tip before use; verifying tip length against a reference divot; locating the hip centre to define the femur's mechanical axis (Level 8).

---

## 1. The pivot model

A tracked tool has its marker frame M. Its tip is at an unknown point `ᴹp` (fixed in M). Put the tip in a small divot and rotate the tool about it. At each sample k the camera reports `camTM_k = (R_k, t_k)`. The tip is at the unknown fixed point `c` in the camera frame:

```text
R_k ᴹp + t_k = c          for every k = 1..N
```

Six unknowns (`ᴹp` and `c`), three equations per pose. Rearranged, it is **linear**:

```text
[ R_k   −I ] [ ᴹp ]  =  −t_k               stack all poses  →   A (3N×6) · x (6) = b (3N)
             [ c  ]
```

Solve with QR (Level 3). Use `ᴹp` as the tool's tip offset (`markerTtip`), and `c` as the divot position (useful as a check).

**Why rotation is essential:** if every `R_k` is the same, the columns `[R −I]` give the same equation repeatedly: `ᴹp` and `c` trade off and nothing is determined. Rotating about **one** fixed axis is still not enough: the component of `ᴹp` along that axis is unobservable. **Pivot in a cone**: tilt the tool in several directions, typically ±20–40°.

---

## 2. The hip centre is a pivot too

The femur rotates about the hip joint, approximately a ball joint. With a tracker rigidly fixed to the femur:

```text
R_k ᶠp_hip + t_k = c_hip          (ᶠp_hip: hip centre in the femur-tracker frame)
```

It is the same equation and the same solver. Requirements:
- The **pelvis must not move** in the camera frame during collection, or you measure relative to a pelvic tracker: replace `camTfemur` by `pelvisTfemur = (camTpelvis)⁻¹ camTfemur`.
- The leg must be moved through a **wide range of directions** (flexion/extension *and* abduction/adduction, circling). Small or one-plane arcs give large errors along the unobserved direction.

The result, `ᶠp_hip`, combined with a knee centre, defines the femur's **mechanical axis** (Level 8).

---

## 3. Sphere fitting

An alternative view: as the body pivots, *the tracker's origin* `t_k` moves on a **sphere** centred at `c` with radius `r = ‖ᴹp‖`. Fitting a sphere to points `x_k` comes in two flavours.

### Algebraic (Kåsa) fit: linear

`‖x − c‖² = r²` expands to `2 xᵀc + (r² − ‖c‖²) = ‖x‖²`. With `d = r² − ‖c‖²` it is linear in `(c, d)`:

```text
[ 2xₖᵀ  1 ] [ c ]  =  ‖xₖ‖²          (N×4)
            [ d ]
```

It is fast and needs no initial guess, but it minimises an **algebraic** residual `‖x‖² − …` instead of the geometric distance. With noise and **short arcs** it is biased: it tends to fit a smaller sphere.

### Geometric fit: nonlinear

Minimise `Σ (‖x_k − c‖ − r)²`, the true distances to the sphere surface. There is no closed form, so iterate with Gauss–Newton (Level 8), starting from the algebraic fit. The Jacobian row for sample k is `[−(x_k − c)ᵀ/‖x_k − c‖,  −1]`.

| Approach | Uses | Pros | Cons |
|---|---|---|---|
| Pivot (stacked `[R −I]`) | full poses (R and t) | linear, uses orientation, also gives `ᴹp` | needs good rotation spread |
| Algebraic sphere | positions only | linear, simple | biased on short arcs |
| Geometric sphere | positions only | statistically right | iterative, needs a start |

---

## 4. Quality metrics

A calibration result is useless without a confidence measure. Typical checks:

| Metric | How | Typical use |
|---|---|---|
| **RMS residual** | `√(‖Ax − b‖²/N)` from the pivot solve | overall consistency, in mm |
| **Implied-centre spread** | `c_k = R_k p̂ + t_k` for each sample; mean and max of `‖c_k − c̄‖` (Euclidean or Manhattan) | per-sample outliers; a "wobble" figure for the user |
| **Condition number** of A | `σ_max/σ_min` from the SVD | rejects one-axis or tiny motions |
| **Angular coverage** | bin the tool's axis direction (or the leg's direction) over a sphere; require a minimum number of samples in enough bins | rejects incomplete arcs |
| **Repeatability** | collect twice, compare | process check |

Reject the calibration (and ask the user to repeat it) if any check fails. Don't silently return a bad tip.

### Outlier rejection

A sample taken while the tip slipped out of the divot gives a large residual. A simple, effective loop: solve, compute each sample's implied-centre deviation, drop samples above `k ×` median deviation (or the worst one), and re-solve while anything was dropped. Cap the fraction removed (say ≤ 20%): too many outliers means a bad collection, not bad luck.

---

## 5. Implementation

```cpp
#include <Eigen/Dense>
#include <Eigen/Geometry>
#include <algorithm>
#include <cmath>
#include <cstdio>
#include <random>
#include <vector>

using Eigen::Matrix3d;
using Eigen::MatrixXd;
using Eigen::Vector3d;
using Eigen::VectorXd;

constexpr double kDeg = 3.14159265358979323846 / 180.0;

struct Pose {
    Matrix3d R;
    Vector3d t;
};

struct PivotResult {
    Vector3d tipInMarker, pivotInCamera;
    double rms, meanDev, maxDev, cond;
};

PivotResult pivotCalibrate(const std::vector<Pose>& poses) {
    const int n = static_cast<int>(poses.size());
    MatrixXd A(3 * n, 6);
    VectorXd b(3 * n);
    for (int k = 0; k < n; ++k) {
        A.block<3, 3>(3 * k, 0) = poses[k].R;
        A.block<3, 3>(3 * k, 3) = -Matrix3d::Identity();
        b.segment<3>(3 * k) = -poses[k].t;
    }
    Eigen::JacobiSVD<MatrixXd> svd(A, Eigen::ComputeThinU | Eigen::ComputeThinV);
    VectorXd x = svd.solve(b);
    PivotResult r;
    r.tipInMarker = x.head<3>();
    r.pivotInCamera = x.tail<3>();
    r.rms = std::sqrt((A * x - b).squaredNorm() / n);
    r.cond = svd.singularValues()(0) / svd.singularValues()(5);
    r.meanDev = 0;
    r.maxDev = 0;
    for (const auto& p : poses) {                       // implied centre of each sample
        double d = (p.R * r.tipInMarker + p.t - r.pivotInCamera).norm();
        r.meanDev += d / n;
        r.maxDev = std::max(r.maxDev, d);
    }
    return r;
}

// Simulate pivoting about a divot: tilt the tool up to maxTiltDeg in random directions.
std::vector<Pose> simulate(const Vector3d& tip, const Vector3d& divot, double maxTiltDeg, int n,
                           double noiseMm, std::mt19937& rng, bool singleAxis = false, bool spin = true) {
    std::uniform_real_distribution<double> tilt(-maxTiltDeg * kDeg, maxTiltDeg * kDeg), az(0, 2 * 3.14159265358979323846);
    std::normal_distribution<double> noise(0, noiseMm);
    std::vector<Pose> out;
    for (int k = 0; k < n; ++k) {
        Vector3d axis = singleAxis ? Vector3d::UnitX() : Vector3d(std::cos(az(rng)), std::sin(az(rng)), 0);
        Matrix3d R = Eigen::AngleAxisd(tilt(rng), axis).toRotationMatrix() *
                     Eigen::AngleAxisd(spin ? 0.3 * k : 0.0, Vector3d::UnitZ()).toRotationMatrix();   // optional spin about the tool axis
        Vector3d t = divot - R * tip + Vector3d(noise(rng), noise(rng), noise(rng));     // R tip + t = divot (+ noise)
        out.push_back({R, t});
    }
    return out;
}

int main() {
    std::mt19937 rng(42);
    Vector3d trueTip(2.0, -1.0, -150.0);            // mm, in the marker frame
    Vector3d divot(100, 50, 1200);                  // mm, in the camera frame

    auto poses = simulate(trueTip, divot, 30, 60, 0.15, rng);
    PivotResult r = pivotCalibrate(poses);
    std::printf("one run    : tip=(%.2f, %.2f, %.2f) err=%.3f mm, rms=%.3f, mean/max dev=%.3f/%.3f, cond=%.1f\n",
                r.tipInMarker.x(), r.tipInMarker.y(), r.tipInMarker.z(), (r.tipInMarker - trueTip).norm(),
                r.rms, r.meanDev, r.maxDev, r.cond);

    // Average each protocol over 100 simulated calibrations (noise 0.3 mm).
    struct Case { const char* name; double tilt; bool oneAxis, spin; };
    for (Case c : {Case{"30 deg cone + spin", 30, false, true}, Case{" 3 deg cone + spin", 3, false, true},
                   Case{"one axis + spin    ", 30, true, true}, Case{"one axis, no spin  ", 30, true, false}}) {
        double err = 0, cond = 0;
        for (int t = 0; t < 100; ++t) {
            PivotResult q = pivotCalibrate(simulate(trueTip, divot, c.tilt, 60, 0.3, rng, c.oneAxis, c.spin));
            err += (q.tipInMarker - trueTip).norm() / 100;
            cond += q.cond / 100;
        }
        std::printf("%s: mean tip error %8.3f mm, mean condition number %.3g\n", c.name, err, cond);
    }

    // A slipped sample: the tip left the divot by 8 mm.
    poses[10].t += Vector3d(8, 0, 0);
    PivotResult bad = pivotCalibrate(poses);
    std::printf("one outlier: err=%.3f mm, max dev=%.2f mm -> detectable\n", (bad.tipInMarker - trueTip).norm(), bad.maxDev);
    return 0;
}
```

Read the four protocol lines together. Shrinking the tilt from 30° to 3° multiplies the error by about 7–8 and the condition number by ten. "One axis + spin" survives only because spinning about the tool's own axis supplies a second rotation axis. With **one axis and no spin**, the tip's component along that axis is unobservable: the condition number is astronomically large and the error is meaningless. A calibration routine must detect this (condition number, coverage check) and refuse to return a result.

---

## 6. Sphere fit: algebraic vs geometric on a short arc

```cpp
#include <Eigen/Dense>
#include <cmath>
#include <cstdio>
#include <random>
#include <vector>

using Eigen::Vector3d;
using Eigen::Vector4d;

struct Sphere {
    Vector3d c;
    double r;
};

Sphere fitAlgebraic(const std::vector<Vector3d>& x) {
    Eigen::MatrixXd A(x.size(), 4);
    Eigen::VectorXd b(x.size());
    for (std::size_t i = 0; i < x.size(); ++i) {
        auto k = static_cast<Eigen::Index>(i);
        A.row(k) << 2 * x[i].x(), 2 * x[i].y(), 2 * x[i].z(), 1.0;
        b(k) = x[i].squaredNorm();
    }
    Vector4d s = A.colPivHouseholderQr().solve(b);
    Vector3d c = s.head<3>();
    return {c, std::sqrt(s(3) + c.squaredNorm())};
}

// Gauss-Newton on sum (|x - c| - r)^2, started from the algebraic fit.
Sphere fitGeometric(const std::vector<Vector3d>& x, Sphere s, int iters = 30) {
    for (int it = 0; it < iters; ++it) {
        Eigen::MatrixXd J(x.size(), 4);
        Eigen::VectorXd res(x.size());
        for (std::size_t i = 0; i < x.size(); ++i) {
            auto k = static_cast<Eigen::Index>(i);
            Vector3d d = x[i] - s.c;
            double dist = d.norm();
            res(k) = dist - s.r;
            J.row(k) << -d.transpose() / dist, -1.0;
        }
        Vector4d step = J.colPivHouseholderQr().solve(-res);
        s.c += step.head<3>();
        s.r += step(3);
        if (step.norm() < 1e-10) {
            break;
        }
    }
    return s;
}

int main() {
    std::mt19937 rng(3);
    std::normal_distribution<double> noise(0, 0.5);
    Vector3d c0(0, 0, 0);
    double r0 = 450;                                         // e.g. a tracker 450 mm from the hip centre
    for (double arcDeg : {90.0, 30.0, 15.0}) {
        double sa = 0, sg = 0;
        const int trials = 200;
        for (int t = 0; t < trials; ++t) {
            std::uniform_real_distribution<double> ang(-arcDeg / 2, arcDeg / 2);
            std::vector<Vector3d> pts;
            for (int i = 0; i < 80; ++i) {
                double th = ang(rng) * 3.14159265358979323846 / 180, ph = ang(rng) * 3.14159265358979323846 / 180;
                Vector3d u(std::sin(th) * std::cos(ph), std::sin(ph), std::cos(th) * std::cos(ph));
                pts.push_back(c0 + r0 * u + Vector3d(noise(rng), noise(rng), noise(rng)));
            }
            Sphere a = fitAlgebraic(pts);
            Sphere g = fitGeometric(pts, a);
            sa += (a.c - c0).norm() / trials;
            sg += (g.c - c0).norm() / trials;
        }
        std::printf("arc %4.0f deg: mean centre error algebraic %.2f mm, geometric %.2f mm\n", arcDeg, sa, sg);
    }
    return 0;
}
```

Both fits degrade sharply as the arc shrinks. That is the real lesson: **collect wide motion**. The geometric fit is consistently better on noisy short arcs. (The 15° row shows how unforgiving a small range of motion is.)

---

## 7. How noise becomes error

Each component of the tip is pinned down by how far the rotations **move** it. A tip at distance `L` along the tool axis moves sideways by about `L sin α` when the tool tilts by α, so its error along the axis scales like `σ / (√N · sin α)`. The components across the axis are moved by spinning or tilting the tool about the other axes. Doubling the tilt helps far more than doubling the samples, which only gains a factor `√2`. Monte Carlo simulation is the honest way to quantify a specific protocol: simulate it many times with realistic noise, calibrate, and report the error distribution (exercise 4).

---

## 8. Common mistakes

| Mistake | Symptom | Fix |
|---|---|---|
| Rotating about only one axis | tip wrong along that axis; huge condition number | pivot in a cone; check the condition number |
| Small arcs at the hip | hip centre tens of mm off, biased | require coverage (angle bins), geometric fit |
| Pelvis moving during hip collection | inconsistent samples, large spread | pelvic tracker, or keep the pelvis still |
| Ignoring per-sample deviation | one slipped sample biases everything | outlier rejection with a cap |
| Poses from different time stamps | apparent noise that grows with speed | synchronised frames |

---

## Quiz

:::quiz Pivot and sphere calibration
? How many unknowns does the basic pivot calibration solve for?
- [ ] 3
- [x] 6
- [ ] 12
> Three for the tip in the marker frame, and three for the pivot point in the camera frame.

? Each pose contributes how many scalar equations to the stacked system?
- [x] 3
- [ ] 1
- [ ] 6
> One vector equation `R_k p + t_k = c` = three scalar equations.

? All samples rotate the tool about one fixed axis. What happens?
- [ ] the result is exact
- [ ] the system has no solution at all
- [x] the tip's component along that axis is unobservable, and the system is badly conditioned
> Rotating about an axis leaves points on that axis unchanged, so moving the tip along it changes nothing in the equations.

? Why can the hip centre be found with the same equations as a pointer tip?
- [ ] because the femur is straight
- [x] because the femur rotates about a (nearly) fixed point that is constant in both the femur-tracker frame and the camera (or pelvis) frame
- [ ] because the camera is attached to the pelvis
> It is the same "fixed in both frames" structure, as long as the pelvis doesn't move (or you measure relative to a pelvic tracker).

? The algebraic sphere fit on a short noisy arc tends to:
- [ ] be unbiased
- [x] be biased (typically towards a smaller radius) and wander off
- [ ] fail to compute
> It minimises an algebraic, not geometric, residual. Use a geometric refinement, and above all collect a wider arc.

? Which change most improves pivot accuracy?
- [ ] doubling the number of samples at the same small tilt
- [x] increasing the tilt range in several directions
- [ ] using single-precision floats
> Error falls with `sin α` and `1 − cos α` much faster than with `√N`.

? One sample has a much larger implied-centre deviation than all the others. The best response:
- [ ] average it in; least squares handles it
- [x] reject it (with a cap on the fraction rejected), re-solve, and report the quality
- [ ] restart the whole procedure every time
> A single slip biases least squares. Trimmed re-solving is standard, but too many outliers means re-collect.
:::

---

## Practice

1. **By hand (2D).** A 2D tool with unknown tip `p` pivots about an unknown point `c`. Pose 1: `R = I, t = (0, 100)`. Pose 2: `R = Rot(90°), t = (100, 0)`. Solve `R_k p + t_k = c` for p and c. (Hint: subtract the two equations.)
2. Add iterative outlier rejection to `pivotCalibrate` (drop samples with deviation > 3× median, at most 20% total), and test it with 3 slipped samples.
3. Add an **angular-coverage** check: compute each pose's tool axis `R_k · (0, 0, 1)`, bin the directions by azimuth into 8 sectors, and require ≥ 5 samples in at least 6 sectors.
4. Monte Carlo: for tilt ranges 5°, 10°, 20° and 40°, run 200 simulated calibrations (N = 60, σ = 0.2 mm) and report the mean tip error. Fit the trend against `1/sin α`.

:::details Show solution
1. Subtract: `(R₁ − R₂) p = t₂ − t₁`. `R₁ − R₂ = [1 1; −1 1]` and `t₂ − t₁ = (100, −100)`. Solve `p₁ + p₂ = 100`, `−p₁ + p₂ = −100`: `p = (100, 0)`. Then `c = R₁ p + t₁ = (100, 0) + (0, 100) = (100, 100)`. Check pose 2: `Rot(90°)(100, 0) + (100, 0) = (0, 100) + (100, 0) = (100, 100)` ✓.
2.–4.:
```cpp
#include <Eigen/Dense>
#include <Eigen/Geometry>
#include <algorithm>
#include <cassert>
#include <cmath>
#include <cstdio>
#include <random>
#include <vector>

using Eigen::Matrix3d;
using Eigen::Vector3d;

constexpr double kPi = 3.14159265358979323846;

struct Pose {
    Matrix3d R;
    Vector3d t;
};

Vector3d solveTip(const std::vector<Pose>& P, Vector3d* pivot = nullptr) {
    const int n = static_cast<int>(P.size());
    Eigen::MatrixXd A(3 * n, 6);
    Eigen::VectorXd b(3 * n);
    for (int k = 0; k < n; ++k) {
        A.block<3, 3>(3 * k, 0) = P[k].R;
        A.block<3, 3>(3 * k, 3) = -Matrix3d::Identity();
        b.segment<3>(3 * k) = -P[k].t;
    }
    Eigen::VectorXd x = A.colPivHouseholderQr().solve(b);
    if (pivot) {
        *pivot = x.tail<3>();
    }
    return x.head<3>();
}

// 2. Trimmed re-solve.
Vector3d robustTip(std::vector<Pose> P, int& removed) {
    const std::size_t n0 = P.size();
    removed = 0;
    while (true) {
        Vector3d c;
        Vector3d tip = solveTip(P, &c);
        std::vector<double> dev;
        for (const auto& p : P) {
            dev.push_back((p.R * tip + p.t - c).norm());
        }
        std::vector<double> sorted = dev;
        std::nth_element(sorted.begin(), sorted.begin() + sorted.size() / 2, sorted.end());
        double med = sorted[sorted.size() / 2];
        auto worst = std::max_element(dev.begin(), dev.end());
        if (*worst <= 3 * med || (removed + 1) > static_cast<int>(0.2 * n0)) {
            return tip;
        }
        P.erase(P.begin() + (worst - dev.begin()));
        ++removed;
    }
}

std::vector<Pose> simulate(const Vector3d& tip, double tiltDeg, int n, double sigma, std::mt19937& rng) {
    std::uniform_real_distribution<double> az(0, 2 * kPi), tl(-tiltDeg, tiltDeg);
    std::normal_distribution<double> g(0, sigma);
    std::vector<Pose> out;
    for (int k = 0; k < n; ++k) {
        Matrix3d R = Eigen::AngleAxisd(tl(rng) * kPi / 180, Vector3d(std::cos(az(rng)), std::sin(az(rng)), 0)).toRotationMatrix() *
                     Eigen::AngleAxisd(0.3 * k, Vector3d::UnitZ()).toRotationMatrix();
        out.push_back({R, Vector3d(50, 0, 900) - R * tip + Vector3d(g(rng), g(rng), g(rng))});
    }
    return out;
}

int main() {
    std::mt19937 rng(8);
    Vector3d tip(1, 2, -140);
    // 2.
    auto P = simulate(tip, 30, 50, 0.15, rng);
    for (int i : {3, 17, 31}) {
        P[i].t += Vector3d(6, -5, 4);
    }
    int removed = 0;
    Vector3d plain = solveTip(P), robust = robustTip(P, removed);
    std::printf("2. plain err %.3f mm, robust err %.3f mm (%d samples removed)\n",
                (plain - tip).norm(), (robust - tip).norm(), removed);
    assert((robust - tip).norm() < (plain - tip).norm());

    // 3. Coverage check: azimuth sectors of the tool axis.
    auto coverageOk = [](const std::vector<Pose>& Q) {
        int bins[8] = {0};
        for (const auto& q : Q) {
            Vector3d a = q.R * Vector3d::UnitZ();
            double phi = std::atan2(a.y(), a.x()) + kPi;                // 0..2pi
            bins[std::min(7, static_cast<int>(phi / (2 * kPi) * 8))]++;
        }
        int good = 0;
        for (int b : bins) {
            good += b >= 5;
        }
        return good >= 6;
    };
    std::printf("3. coverage: cone sweep %s; ", coverageOk(simulate(tip, 30, 60, 0.1, rng)) ? "ok" : "FAIL");
    std::vector<Pose> oneSide;
    for (int k = 0; k < 60; ++k) {
        Matrix3d R = Eigen::AngleAxisd((5 + k % 20) * kPi / 180, Vector3d::UnitX()).toRotationMatrix();
        oneSide.push_back({R, Vector3d(50, 0, 900) - R * tip});
    }
    std::printf("tilting one way only %s\n", coverageOk(oneSide) ? "ok (BUG)" : "rejected");

    // 4. Monte Carlo.
    for (double tilt : {5.0, 10.0, 20.0, 40.0}) {
        double e = 0;
        for (int t = 0; t < 200; ++t) {
            e += (solveTip(simulate(tip, tilt, 60, 0.2, rng)) - tip).norm() / 200;
        }
        std::printf("4. tilt %4.0f deg: mean error %.3f mm, error*sin(tilt) = %.3f\n", tilt, e, e * std::sin(tilt * kPi / 180));
    }
    return 0;
}
```
   In exercise 4, `error × sin(tilt)` stays nearly constant (about 0.04 mm) from 5° to 40°, confirming the `1/sin α` law: going from 5° to 10° halves the error. It creeps up slightly at 40°, because `sin α` grows more slowly there and the other error terms stop being negligible.
:::

---

## Papers & further reading

- **R. M. Ehrig, W. R. Taylor, G. N. Duda, M. O. Heller — "A survey of formal methods for determining the centre of rotation of ball joints,"** *Journal of Biomechanics* 39(15), 2006. Compares sphere-fit and transformation-based methods, including the SCoRE approach.
- **S. S. H. U. Gamage, J. Lasenby — "New least squares solutions for estimating the average centre of rotation and the axis of rotation,"** *Journal of Biomechanics* 35(1), 2002.
- **I. Kåsa — "A circle fitting procedure and its error analysis,"** *IEEE Trans. Instrumentation and Measurement* 25(1), 1976. The algebraic fit.
- **Z. Yaniv — "Which pivot calibration?"** *Proc. SPIE Medical Imaging* 9415, 2015. Compares pivot-calibration formulations for tracked tools.

## External resources

- **3D Slicer / PLUS toolkit documentation** (plustoolkit.github.io): practical pivot-calibration workflows for tracked tools.
- **Eigen** — `JacobiSVD::solve` and `ColPivHouseholderQR` for the stacked least-squares system.
