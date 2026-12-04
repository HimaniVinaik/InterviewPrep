# Level 8 · Axes, Anatomical Frames & Nonlinear Least Squares

> **Key idea:** A bone's tracker frame is arbitrary: wherever the surgeon happened to fix the marker. Clinically meaningful directions (the mechanical axis, the flexion axis, anterior–posterior) must be **built** from collected data: joint centres, probed landmarks and recorded motion. Some are simple vector constructions (Gram–Schmidt from two directions). Others, like the knee's functional flexion axis, are **nonlinear** fits solved iteratively with Gauss–Newton or Levenberg–Marquardt. Every constructed axis inherits error from its inputs, and you can predict how much with error propagation.

**What you'll learn**
- Gauss–Newton and Levenberg–Marquardt: derivation, damping, convergence and parameterisation pitfalls, with a generic C++ solver.
- Fitting a functional rotation axis to recorded motion: a PCA start, then a nonlinear refinement.
- Building anatomical frames from landmarks: the mechanical axis plus a secondary direction, origin, and handedness.
- Alternative frame definitions (landmark-based vs principal axes vs functional), and choosing between them.
- The relative pose of two bones, and joint angles (flexion, varus/valgus, rotation).
- Error propagation: `Σ_out = J Σ_in Jᵀ`, and checking it by Monte Carlo.

**Where this shows up:** femur and tibia anatomical frames for planning; reporting limb alignment; measuring gaps between bones (Level 15).

---

## 1. Nonlinear least squares

We want `x* = argmin_x ½ Σᵢ rᵢ(x)²` where the residuals `rᵢ` depend **nonlinearly** on the parameters `x`.

### Gauss–Newton

Linearise around the current estimate: `r(x + δ) ≈ r(x) + J δ`, with `J = ∂r/∂x` (the Jacobian). Minimising the linearised problem is a **linear** least-squares problem:

```text
(JᵀJ) δ = −Jᵀ r          →   x ← x + δ
```

Repeat until the step or the cost change is tiny. Near a good solution with small residuals, Gauss–Newton converges very fast (almost quadratically). Far away it can overshoot or diverge.

### Levenberg–Marquardt (LM)

Add damping:

```text
(JᵀJ + λ D) δ = −Jᵀ r           D = I, or diag(JᵀJ) (Marquardt's scaling)
```

- Large λ: a short step in the gradient-descent direction (safe).
- Small λ: Gauss–Newton (fast).
- Adapt it: if the step **reduces** the cost, accept it and decrease λ (×0.1). If not, reject it and increase λ (×10).

LM is the default workhorse for small calibration and fitting problems.

### Practical rules

| Issue | Advice |
|---|---|
| Initial guess | Start from a closed-form or linear solution (PCA, algebraic fit). NLLS only refines. |
| Jacobian | Analytic if you can; otherwise central differences. Check one against the other (Level 3). |
| Constraints like `‖n‖ = 1` | Parameterise: spherical angles (singular at the poles), or update in the local tangent plane and renormalise. |
| Stopping | `‖δ‖ < tol`, relative cost change `< tol`, or max iterations. Report which one fired. |
| Outliers | NLLS is least squares: gate or robustify first (Level 3). |

---

## 2. Fitting a functional rotation axis

During knee flexion, the tibia rotates relative to the femur about an (approximately) fixed axis. Record the tibia pose in the femur frame, `femurTtibia_k`, over a flexion range. Any point fixed on the tibia (a landmark, or the tibia tracker's origin) then traces a **circle** about that axis, in a plane **perpendicular** to it.

### Step 1: closed-form start (PCA)

For the trajectory of one tibia-fixed point, the **smallest** principal direction of its positions is the circle-plane normal, which is the **axis direction** (Level 4). With several points, sum their centred covariances.

### Step 2: nonlinear refinement

Parameterise the axis by a direction `n(θ, φ) = (sin θ cos φ, sin θ sin φ, cos θ)` and a point `a`. A point `x_k` on a circle of radius ρ about the axis, in the plane at height h along it, gives **two** residuals:

```text
r_radial = dist(x_k, line(a, n)) − ρ          (distance to the axis minus the radius)
r_axial  = n · (x_k − a) − h                  (out-of-plane distance)
```

Fix the redundancy (a can slide along the line) by keeping `a` in the plane through the trajectory centroid. Solve for `(θ, φ, a, ρ, h)` with LM.

> **Pitfall (found while testing this lesson):** With only the radial residual, the model is a **cylinder**, not a circle. A short, noisy arc fits a cylinder with a badly tilted axis almost as well as the right one. The first version of this example made the axis 20° *worse* than its PCA start. The axial residual encodes "the points lie in a plane perpendicular to the axis", which is what makes the problem well posed. Always ask whether your residuals fully describe the model.

> **Tip:** Restrict the data to the part of the motion where the joint behaves most like a hinge. For the knee, a mid-flexion band (roughly 20–110° of flexion) is commonly used, because near full extension the screw-home rotation adds motion about other axes. Filter by the measured flexion angle before fitting.

```cpp
#include <Eigen/Dense>
#include <Eigen/Geometry>
#include <cmath>
#include <cstdio>
#include <functional>
#include <random>
#include <vector>

using Eigen::MatrixXd;
using Eigen::Vector3d;
using Eigen::VectorXd;

constexpr double kPi = 3.14159265358979323846;

// Generic Levenberg-Marquardt with a central-difference Jacobian.
struct LmResult {
    VectorXd x;
    int iterations;
    double cost;
};

LmResult levenbergMarquardt(const std::function<VectorXd(const VectorXd&)>& residual, VectorXd x, int maxIter = 100) {
    double lambda = 1e-3;
    VectorXd r = residual(x);
    double cost = 0.5 * r.squaredNorm();
    int it = 0;
    for (; it < maxIter; ++it) {
        MatrixXd J(r.size(), x.size());
        for (int j = 0; j < x.size(); ++j) {
            VectorXd h = VectorXd::Zero(x.size());
            h(j) = 1e-6;
            J.col(j) = (residual(x + h) - residual(x - h)) / 2e-6;
        }
        MatrixXd JtJ = J.transpose() * J;
        VectorXd g = J.transpose() * r;
        bool improved = false;
        while (lambda < 1e10) {
            MatrixXd Aug = JtJ;
            Aug.diagonal() += lambda * JtJ.diagonal().cwiseMax(1e-12);       // Marquardt scaling
            VectorXd step = Aug.ldlt().solve(-g);
            VectorXd rNew = residual(x + step);
            double costNew = 0.5 * rNew.squaredNorm();
            if (costNew < cost) {
                x += step;
                r = rNew;
                bool converged = step.norm() < 1e-10 || (cost - costNew) < 1e-14 * cost;
                cost = costNew;
                lambda = std::max(lambda * 0.1, 1e-12);
                improved = true;
                if (converged) {
                    return {x, it + 1, cost};
                }
                break;
            }
            lambda *= 10;
        }
        if (!improved) {
            break;                                                           // cannot decrease further
        }
    }
    return {x, it, cost};
}

Vector3d dirFromAngles(double th, double ph) {
    return {std::sin(th) * std::cos(ph), std::sin(th) * std::sin(ph), std::cos(th)};
}

int main() {
    // Synthetic knee flexion: a tibia point at radius 45 mm circles the true axis through (5, -3, 2).
    std::mt19937 rng(4);
    std::normal_distribution<double> noise(0, 0.3);
    Vector3d trueN = Vector3d(0.05, 0.99, 0.1).normalized(), trueA(5, -3, 2);
    Vector3d u = trueN.unitOrthogonal(), v = trueN.cross(u);
    std::vector<Vector3d> pts;
    for (int k = 0; k <= 60; ++k) {
        double flex = (20 + 90.0 * k / 60) * kPi / 180;                  // 20..110 degree band
        pts.push_back(trueA + 45 * (std::cos(flex) * u + std::sin(flex) * v) + Vector3d(noise(rng), noise(rng), noise(rng)));
    }

    // Step 1: PCA start (smallest-variance direction = plane normal = axis).
    Vector3d c = Vector3d::Zero();
    for (const auto& p : pts) {
        c += p;
    }
    c /= pts.size();
    Eigen::Matrix3d C = Eigen::Matrix3d::Zero();
    for (const auto& p : pts) {
        C += (p - c) * (p - c).transpose();
    }
    Vector3d n0 = Eigen::SelfAdjointEigenSolver<Eigen::Matrix3d>(C).eigenvectors().col(0);
    if (n0.dot(trueN) < 0) {
        n0 = -n0;                                                            // orient (e.g. medial-to-lateral)
    }

    // Step 2: LM over (theta, phi, axis point a = c + s*e1 + t*e2, radius rho, plane offset h).
    // A circle needs TWO residuals per point: radial (distance to the axis minus rho) and
    // axial (height along the axis minus h). Radial alone describes a cylinder, which a short
    // noisy arc can fit with a badly tilted axis.
    Vector3d e1 = n0.unitOrthogonal(), e2 = n0.cross(e1);
    auto residual = [&](const VectorXd& x) {
        Vector3d n = dirFromAngles(x(0), x(1));
        Vector3d a = c + x(2) * e1 + x(3) * e2;
        VectorXd r(2 * pts.size());
        for (std::size_t i = 0; i < pts.size(); ++i) {
            Vector3d d = pts[i] - a;
            auto k = static_cast<Eigen::Index>(2 * i);
            r(k) = (d - d.dot(n) * n).norm() - x(4);                          // radial
            r(k + 1) = d.dot(n) - x(5);                                       // axial (planarity)
        }
        return r;
    };
    VectorXd x0(6);
    x0 << std::acos(n0.z()), std::atan2(n0.y(), n0.x()), 0, 0, 40, 0;
    LmResult res = levenbergMarquardt(residual, x0);
    Vector3d nFit = dirFromAngles(res.x(0), res.x(1));
    Vector3d aFit = c + res.x(2) * e1 + res.x(3) * e2;
    double distA = ((aFit - trueA) - (aFit - trueA).dot(trueN) * trueN).norm();   // offset across the axis
    std::printf("PCA start: axis error %.3f deg\n", std::acos(std::min(1.0, n0.dot(trueN))) * 180 / kPi);
    std::printf("LM       : axis error %.3f deg, axis offset %.3f mm, radius %.2f mm, %d iterations, RMS %.3f mm\n",
                std::acos(std::min(1.0, nFit.dot(trueN))) * 180 / kPi, distA, res.x(4), res.iterations,
                std::sqrt(2 * res.cost / (2.0 * pts.size())));
    return 0;
}
```

With isotropic noise, the PCA direction is already essentially optimal: it is the total-least-squares plane fit, and LM's direction agrees within noise. What LM adds is everything PCA can't give: the axis **location** (here within 0.1 mm) and the circle radius, which a joint model needs. The nonlinear fit also becomes essential when you weight measurements differently, combine several points with different radii, or add constraints. Exercise 3 shows the other big lesson: a short arc hurts every method.

---

## 3. Anatomical frames from landmarks

A frame needs an **origin**, a **primary axis** (trusted most), and a **secondary direction** (used only to fix rotation about the primary axis). Then:

```text
z = normalize(primary)                                  e.g. the mechanical axis (knee centre → hip centre)
x = normalize(secondary − (secondary·z) z)              secondary made perpendicular to z (Gram–Schmidt)
y = z × x                                               right-handed third axis
trackerTanat = [x y z origin; 0 0 0 1]
```

### Common femur and tibia constructions

| Frame | Origin | Primary axis | Secondary direction (one of) |
|---|---|---|---|
| Femur (landmark) | knee centre | knee centre → hip centre (**mechanical axis**) | transepicondylar axis; anterior–posterior trochlear line (Whiteside's line, ⟂ to it); posterior condylar axis |
| Femur (functional) | knee centre | mechanical axis | functional flexion axis (§2) |
| Femur (principal axes) | landmark centroid | largest PCA axis of the landmarks, oriented proximally | second PCA axis, oriented by a landmark |
| Tibia | tibial knee centre | ankle centre (malleoli midpoint) → knee centre | tibial AP direction (e.g. tubercle-based) or the transmalleolar axis |

- **Left vs right:** "lateral" points to opposite sides of the body for the two legs. Define `x` from a landmark direction (e.g. medial → lateral), then build `y` and `z` by cross products, so the frame is right-handed on both sides. The meaning of `+x` (lateral) is preserved, and `det = +1` always (Level 6).
- **Alternative definitions disagree by a few degrees**, because different landmark sets have different noise and anatomical variability. Systems often let the user choose, or redefine one axis later (e.g. adjust the AP direction) without recollecting everything.

### Relative pose of two bones and joint angles

With `femurTanatF` and `tibiaTanatT` built, plus the tracked poses:

```text
anatFTanatT = (camTfemur · femurTanatF)⁻¹ · (camTtibia · tibiaTanatT)
```

A joint coordinate system (Grood & Suntay) reads clinical angles from this relative rotation:
- **flexion–extension** about the femoral medial–lateral axis;
- **varus–valgus (ab/adduction)** about a "floating axis" perpendicular to the femoral ML axis and the tibial long axis;
- **internal–external rotation** about the tibial long axis.

A simplified version extracts Euler angles in the order flexion (x), varus–valgus (y), rotation (z) from `R = anatFRanatT`.

```cpp
#include <Eigen/Dense>
#include <Eigen/Geometry>
#include <cmath>
#include <cstdio>
#include <optional>

using Eigen::Isometry3d;
using Eigen::Matrix3d;
using Eigen::Vector3d;

constexpr double kDeg = 3.14159265358979323846 / 180.0;

// origin + primary (z) + secondary hint (x) -> right-handed frame; rejects near-parallel input.
std::optional<Isometry3d> buildFrame(const Vector3d& origin, const Vector3d& primary, const Vector3d& secondary) {
    if (primary.norm() < 1e-9) {
        return std::nullopt;
    }
    Vector3d z = primary.normalized();
    Vector3d xr = secondary - secondary.dot(z) * z;
    if (xr.norm() < 1e-3 * secondary.norm()) {
        return std::nullopt;                         // secondary almost parallel to primary
    }
    Vector3d x = xr.normalized(), y = z.cross(x);
    Isometry3d T = Isometry3d::Identity();
    T.linear() << x, y, z;
    T.translation() = origin;
    return T;
}

// Simplified joint angles: R = Rx(flex) * Ry(varus) * Rz(rotation).
Vector3d jointAngles(const Matrix3d& R) {
    double varus = std::asin(std::clamp(R(0, 2), -1.0, 1.0));
    double flex = std::atan2(-R(1, 2), R(2, 2));
    double rot = std::atan2(-R(0, 1), R(0, 0));
    return Vector3d(flex, varus, rot) / kDeg;
}

int main() {
    // Femur landmarks in the femur-tracker frame (mm), right leg.
    Vector3d hip(10, -20, 440), kneeF(0, 0, 0), medialEpi(-42, 3, 5), lateralEpi(40, -2, 4);
    auto femur = buildFrame(kneeF, hip - kneeF, lateralEpi - medialEpi);   // z: up the mechanical axis, x: med->lat
    // Tibia landmarks in the tibia-tracker frame (different tracker!), knee straight.
    Vector3d kneeT(1, 0, 0), ankle(4, 6, -380), medMal(-30, 8, -385), latMal(36, 4, -375);
    auto tibia = buildFrame(kneeT, kneeT - ankle, latMal - medMal);
    if (!femur || !tibia) {
        std::printf("frame construction failed\n");
        return 1;
    }
    std::printf("femur frame det = %.6f, x.z = %.1e\n", femur->linear().determinant(), femur->linear().col(0).dot(femur->linear().col(2)));

    // Tracking: knee flexed 45 deg with 3 deg varus and 5 deg internal rotation of the tibia (simulated).
    Isometry3d camTfemur = Isometry3d::Identity();
    camTfemur.translation() = Vector3d(0, 0, 1000);
    Matrix3d Rrel = (Eigen::AngleAxisd(45 * kDeg, Vector3d::UnitX()) * Eigen::AngleAxisd(3 * kDeg, Vector3d::UnitY()) *
                     Eigen::AngleAxisd(5 * kDeg, Vector3d::UnitZ())).toRotationMatrix();
    Isometry3d anatFTanatT = Isometry3d::Identity();
    anatFTanatT.linear() = Rrel;
    Isometry3d camTtibia = camTfemur * *femur * anatFTanatT * tibia->inverse();   // what the camera would see

    Isometry3d rel = (camTfemur * *femur).inverse() * (camTtibia * *tibia);
    Vector3d ang = jointAngles(rel.linear());
    std::printf("recovered angles: flexion %.2f, varus %.2f, rotation %.2f deg\n", ang(0), ang(1), ang(2));

    auto bad = buildFrame(kneeF, hip - kneeF, (hip - kneeF) * 2 + Vector3d(1e-6, 0, 0));
    std::printf("near-parallel secondary: %s\n", bad ? "accepted (BUG)" : "rejected");
    return 0;
}
```

---

## 4. Error propagation

Every constructed quantity `y = f(x)` inherits uncertainty from its inputs. To first order:

```text
Σ_y ≈ J Σ_x Jᵀ          J = ∂f/∂x evaluated at the estimate
```

**Example: the direction between two landmarks.** Two points a distance L apart, each with isotropic noise σ. The angular error of the axis is about `σ√2 / L` radians (one standard deviation, per perpendicular direction). For σ = 1 mm:

| Landmark separation L | Angular SD |
|---|---|
| 40 mm (e.g. epicondyles) | ≈ 2.0° |
| 400 mm (hip centre to knee centre) | ≈ 0.2° |

This is why the **mechanical axis** (long baseline) is a reliable primary axis, while the **rotational** reference (short baseline) is the most uncertain part of a femoral frame, and why alternative rotational references exist.

**Monte Carlo check.** Perturb the inputs with their noise many times, rebuild the output each time, and measure the spread. Do this whenever the linearisation is doubtful (large noise, near-degenerate geometry).

```cpp
#include <Eigen/Dense>
#include <cmath>
#include <cstdio>
#include <random>

using Eigen::Vector3d;

int main() {
    std::mt19937 rng(12);
    const double sigma = 1.0, kRad2Deg = 180.0 / 3.14159265358979323846;
    for (double L : {40.0, 100.0, 400.0}) {
        std::normal_distribution<double> g(0, sigma);
        Vector3d a(0, 0, 0), b(0, 0, L), truth = (b - a).normalized();
        double sumSq = 0;
        const int trials = 20000;
        for (int t = 0; t < trials; ++t) {
            Vector3d an = a + Vector3d(g(rng), g(rng), g(rng)), bn = b + Vector3d(g(rng), g(rng), g(rng));
            Vector3d d = (bn - an).normalized();
            double ang = std::atan2(d.cross(truth).norm(), d.dot(truth));
            sumSq += ang * ang;
        }
        // Each perpendicular component has SD sigma*sqrt(2)/L; the total angle combines two of them.
        double predictedPerAxis = sigma * std::sqrt(2.0) / L * kRad2Deg;
        double measuredPerAxis = std::sqrt(sumSq / trials / 2) * kRad2Deg;
        std::printf("L = %5.0f mm: predicted %.3f deg, Monte Carlo %.3f deg (per perpendicular axis)\n",
                    L, predictedPerAxis, measuredPerAxis);
    }
    return 0;
}
```

---

## 5. Common mistakes

| Mistake | Effect | Fix |
|---|---|---|
| Starting LM from a random guess | converges to a wrong local minimum | closed-form start (PCA, linear fit) |
| Spherical angles near the pole (θ ≈ 0) | φ undefined; poor steps | rotate the parameterisation so the start is near the equator, or use tangent-plane updates |
| Treating the secondary direction as exact | the frame tilts with landmark noise | Gram–Schmidt: the primary axis dominates; only rotation about it uses the secondary |
| Same axis order for both legs, but mirrored landmarks | left-handed frame (`det = −1`) | build from landmark directions plus cross products; assert `det = +1` |
| Fitting the axis over the whole motion | the screw-home motion near extension biases it | filter to a hinge-like band |
| Reporting angles without uncertainty | false precision | propagate (`JΣJᵀ`) or Monte Carlo |

---

## Quiz

:::quiz Axes, frames and nonlinear least squares
? What equation does one Gauss–Newton step solve?
- [ ] `J δ = r`
- [x] `(JᵀJ) δ = −Jᵀ r`
- [ ] `δ = −r`
> Linearise `r(x + δ) ≈ r + Jδ` and solve the resulting linear least-squares problem.

? In Levenberg–Marquardt, a step increased the cost. What do you do?
- [ ] accept it and decrease λ
- [x] reject it, increase λ, and try a shorter, more gradient-like step
- [ ] stop immediately
> Larger damping moves towards a short gradient-descent step, which is guaranteed to reduce the cost for small enough steps.

? A tibia-fixed point traces a circular arc during knee flexion. Which principal direction of the arc's points estimates the flexion axis?
- [ ] the largest
- [ ] the middle one
- [x] the smallest (the arc's plane normal)
> The points lie (roughly) in a plane perpendicular to the axis, so the axis is the direction of least spread.

? In Gram–Schmidt frame construction, which input mostly determines the frame's orientation?
- [x] the primary axis; the secondary only fixes rotation about it
- [ ] both equally
- [ ] the secondary
> The primary is normalised as is. Only the part of the secondary perpendicular to it is used.

? Two landmarks 40 mm apart each have 1 mm noise. Roughly, what is the angular SD of the line through them?
- [ ] 0.02°
- [ ] 0.2°
- [x] 2°
> `σ√2/L = 1.41/40 rad ≈ 0.035 rad ≈ 2°` per perpendicular direction.

? Why use a mid-flexion band when fitting a knee flexion axis?
- [ ] the camera can't see the leg in extension
- [x] the joint behaves most like a hinge there; near extension, extra rotation (screw-home) biases a single-axis fit
- [ ] it reduces the number of samples to process
> A single fixed axis is a model. Fit it only where the model holds.

? First-order error propagation for `y = f(x)` uses:
- [ ] `Σ_y = Σ_x`
- [ ] `Σ_y = Jᵀ Σ_x J`
- [x] `Σ_y = J Σ_x Jᵀ`
> J maps input perturbations to output perturbations, so the covariance transforms by `J · Jᵀ`.
:::

---

## Practice

1. **Gauss–Newton by hand.** Fit `y = e^{kx}` to the points `(0, 1)` and `(1, 2.7)` starting from `k = 0.5`. Do one GN step by hand. (`r_i = e^{k xᵢ} − yᵢ`, `∂r_i/∂k = xᵢ e^{k xᵢ}`.)
2. Use `levenbergMarquardt` to fit the geometric sphere from Level 7 (centre and radius), starting from the algebraic fit. Compare with the Gauss–Newton version.
3. Repeat the axis fit in §2 with only a 25° arc, and compare the PCA and LM axis errors over 100 trials. Compare them with the 90° arc.
4. Extend `jointAngles` to return the angles of a **left** knee using the mirrored landmark construction, and test that a pure 30° flexion gives `(30, 0, 0)` for both sides.
5. Propagate landmark noise (σ = 1 mm on each of hip, knee and both epicondyles) through `buildFrame` by Monte Carlo. Report the SD of the frame's rotation about each axis.

:::details Show solution
1. At k = 0.5: `r = (e⁰ − 1, e^0.5 − 2.7) = (0, −1.0513)` and `J = (0, e^0.5) = (0, 1.6487)`. Then `δ = −(Jᵀr)/(JᵀJ) = −(1.6487 · −1.0513)/1.6487² = 0.6376`, so `k ← 1.1376`. The true k is ln 2.7 ≈ 0.993, so GN overshoots on its first step from a poor start, and the next steps converge.
2., 3. and 5.:
```cpp
#include <Eigen/Dense>
#include <cassert>
#include <cmath>
#include <cstdio>
#include <functional>
#include <random>
#include <vector>

using Eigen::MatrixXd;
using Eigen::Vector3d;
using Eigen::VectorXd;

constexpr double kPi = 3.14159265358979323846;

VectorXd lm(const std::function<VectorXd(const VectorXd&)>& f, VectorXd x) {
    double lambda = 1e-3;
    VectorXd r = f(x);
    for (int it = 0; it < 200; ++it) {
        MatrixXd J(r.size(), x.size());
        for (int j = 0; j < x.size(); ++j) {
            VectorXd h = VectorXd::Zero(x.size());
            h(j) = 1e-6;
            J.col(j) = (f(x + h) - f(x - h)) / 2e-6;
        }
        MatrixXd A = J.transpose() * J;
        A.diagonal() *= (1 + lambda);
        VectorXd step = A.ldlt().solve(-J.transpose() * r);
        VectorXd rn = f(x + step);
        if (rn.squaredNorm() < r.squaredNorm()) {
            x += step;
            r = rn;
            lambda *= 0.1;
            if (step.norm() < 1e-12) {
                break;
            }
        } else {
            lambda *= 10;
            if (lambda > 1e12) {
                break;
            }
        }
    }
    return x;
}

int main() {
    std::mt19937 rng(21);
    std::normal_distribution<double> g(0, 0.5);
    // 2. Geometric sphere via LM, from a deliberately rough start.
    std::vector<Vector3d> pts;
    for (int i = 0; i < 100; ++i) {
        double th = (i % 10) * 0.08, ph = (i / 10) * 0.08;
        pts.push_back(Vector3d(10, 20, 30) + 300 * Vector3d(std::sin(th) * std::cos(ph), std::sin(ph), std::cos(th) * std::cos(ph)) +
                      Vector3d(g(rng), g(rng), g(rng)));
    }
    auto sphereRes = [&](const VectorXd& x) {
        VectorXd r(pts.size());
        for (std::size_t i = 0; i < pts.size(); ++i) {
            r(static_cast<Eigen::Index>(i)) = (pts[i] - x.head<3>()).norm() - x(3);
        }
        return r;
    };
    VectorXd s0(4);
    s0 << 0, 0, 0, 250;
    VectorXd s = lm(sphereRes, s0);
    std::printf("2. sphere centre (%.2f, %.2f, %.2f) radius %.2f (truth (10,20,30), 300)\n", s(0), s(1), s(2), s(3));
    assert((s.head<3>() - Vector3d(10, 20, 30)).norm() < 10);

    // 3. Short arc: PCA vs LM axis error.
    double ePca = 0, eLm = 0;
    for (int trial = 0; trial < 100; ++trial) {
        Vector3d n(0, 1, 0), u(1, 0, 0), w(0, 0, 1), a(0, 0, 0);
        std::vector<Vector3d> arc;
        for (int k = 0; k <= 40; ++k) {
            double t = (40 + 25.0 * k / 40) * kPi / 180;
            arc.push_back(a + 45 * (std::cos(t) * u + std::sin(t) * w) + Vector3d(g(rng), g(rng), g(rng)) * 0.4);
        }
        Vector3d c = Vector3d::Zero();
        for (auto& p : arc) {
            c += p;
        }
        c /= arc.size();
        Eigen::Matrix3d C = Eigen::Matrix3d::Zero();
        for (auto& p : arc) {
            C += (p - c) * (p - c).transpose();
        }
        Vector3d n0 = Eigen::SelfAdjointEigenSolver<Eigen::Matrix3d>(C).eigenvectors().col(0);
        if (n0.dot(n) < 0) {
            n0 = -n0;
        }
        ePca += std::acos(std::min(1.0, n0.dot(n))) * 180 / kPi / 100;
        Vector3d e1 = n0.unitOrthogonal(), e2 = n0.cross(e1);
        auto res = [&](const VectorXd& x) {
            Vector3d nn(std::sin(x(0)) * std::cos(x(1)), std::sin(x(0)) * std::sin(x(1)), std::cos(x(0)));
            Vector3d aa = c + x(2) * e1 + x(3) * e2;
            VectorXd r(2 * arc.size());
            for (std::size_t i = 0; i < arc.size(); ++i) {
                Vector3d d = arc[i] - aa;
                auto k = static_cast<Eigen::Index>(2 * i);
                r(k) = (d - d.dot(nn) * nn).norm() - x(4);                   // radial
                r(k + 1) = d.dot(nn) - x(5);                                  // axial
            }
            return r;
        };
        VectorXd x0(6);
        x0 << std::acos(n0.z()), std::atan2(n0.y(), n0.x()), 0, 0, 40, 0;
        VectorXd x = lm(res, x0);
        Vector3d nf(std::sin(x(0)) * std::cos(x(1)), std::sin(x(0)) * std::sin(x(1)), std::cos(x(0)));
        eLm += std::acos(std::min(1.0, std::abs(nf.dot(n)))) * 180 / kPi / 100;
    }
    std::printf("3. 25-degree arc: mean axis error PCA %.2f deg, LM %.2f deg\n", ePca, eLm);

    // 5. Monte Carlo of frame rotation noise.
    auto frame = [](Vector3d hip, Vector3d knee, Vector3d med, Vector3d lat) -> Eigen::Matrix3d {
        Vector3d z = (hip - knee).normalized(), s = lat - med;
        Vector3d x = (s - s.dot(z) * z).normalized();
        Eigen::Matrix3d R;
        R << x, z.cross(x), z;
        return R;
    };
    Eigen::Matrix3d R0 = frame({0, 0, 440}, {0, 0, 0}, {-41, 0, 0}, {41, 0, 0});
    Vector3d sq = Vector3d::Zero();
    std::normal_distribution<double> n1(0, 1.0);
    // Explicit return type: "auto" would return an Eigen expression that refers to destroyed temporaries.
    auto jitter = [&](Vector3d p) -> Vector3d { return p + Vector3d(n1(rng), n1(rng), n1(rng)); };
    for (int t = 0; t < 20000; ++t) {
        Eigen::Matrix3d R = frame(jitter({0, 0, 440}), jitter({0, 0, 0}), jitter({-41, 0, 0}), jitter({41, 0, 0}));
        Eigen::AngleAxisd d(R0.transpose() * R);
        Vector3d rv = d.angle() * d.axis();
        sq += rv.cwiseProduct(rv);
    }
    Vector3d sd = (sq / 20000).cwiseSqrt() * 180 / kPi;
    std::printf("5. rotation SD about x %.2f, y %.2f, z %.2f deg (z = rotation about the mechanical axis)\n", sd(0), sd(1), sd(2));
    return 0;
}
```
   Exercise 3: on a 25° arc both methods degrade to about 4.5–5° of axis error, roughly ten times worse than on the 90° arc. Collecting a wide range of motion matters far more than the choice of solver. Exercise 5 shows the pattern from §4. Rotation about the long mechanical axis (z) is set by the short epicondylar baseline (82 mm), so it is several times noisier than the tilts set by the 440 mm hip–knee baseline.
:::

---

## Papers & further reading

- **K. Levenberg — "A method for the solution of certain non-linear problems in least squares,"** *Quarterly of Applied Mathematics* 2, 1944; **D. W. Marquardt — "An algorithm for least-squares estimation of nonlinear parameters,"** *SIAM J. Applied Mathematics* 11(2), 1963.
- **R. M. Ehrig, W. R. Taylor, G. N. Duda, M. O. Heller — "A survey of formal methods for determining functional joint axes,"** *Journal of Biomechanics* 40(10), 2007.
- **E. S. Grood, W. J. Suntay — "A joint coordinate system for the clinical description of three-dimensional motions: application to the knee,"** *J. Biomechanical Engineering* 105(2), 1983.
- **L. A. Whiteside, J. Arima — "The anteroposterior axis for femoral rotational alignment in valgus total knee arthroplasty,"** *Clinical Orthopaedics and Related Research* 321, 1995. The origin of "Whiteside's line".
- **K. Madsen, H. B. Nielsen, O. Tingleff — *Methods for Non-Linear Least Squares Problems*** (DTU lecture notes, 2004). A free, excellent tutorial.

## External resources

- **Ceres Solver** documentation (ceres-solver.org): a production nonlinear least-squares library, whose tutorial covers robust losses and parameterisations.
- **Eigen unsupported `LevenbergMarquardt` module**: a ready-made LM if you'd rather not write your own.
- **ISB recommendations** (International Society of Biomechanics) on joint coordinate systems: the standard definitions for reporting joint angles.
