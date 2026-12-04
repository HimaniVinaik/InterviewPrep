# Level 5 · Frames & Rotations

> **Key idea:** A **coordinate frame** is an origin plus three orthonormal axes. A **rotation matrix** is just the frame's axes written as columns, and multiplying by it converts coordinates from the rotated frame to the reference frame. Rotations can be stored as matrices, Euler angles, axis–angle or **quaternions**. Each is good for something, and each has a trap: gimbal lock for Euler angles, the double cover for quaternions, numerical drift for matrices. Navigation software converts between them constantly, so you need all four and the rules for moving between them.

**What you'll learn**
- Basis vectors and change of basis: the same point in two frames.
- Rotation matrices: their columns, orthogonality, `det = +1`, inverse = transpose, and composition order.
- Euler angles, their many conventions, extracting them with `atan2`, and **gimbal lock**.
- Axis–angle and Rodrigues' formula; the rotation angle between two orientations.
- Quaternions: multiplication, conversion, the `q ≡ −q` double cover, normalisation, **slerp** and averaging.
- Repairing a matrix that has drifted away from a rotation.

**Where this shows up:** every tracker pose contains a rotation; jitter smoothing averages orientations; reporting "how far off" an implant is uses the rotation angle; and a registration result must be a *proper* rotation (Level 9).

---

## 1. Frames, bases and change of basis

A frame B is described *in* frame A by its origin `ᴬo_B` and its axes `ᴬx_B, ᴬy_B, ᴬz_B` (unit vectors expressed in A's coordinates). Put the axes side by side as columns:

```text
ᴬR_B = [ ᴬx_B  ᴬy_B  ᴬz_B ]        (3×3)
```

A point with coordinates `ᴮp` in frame B has coordinates in A:

```text
ᴬp = ᴬR_B ᴮp + ᴬo_B
```

That is `ᴮp`'s x-coordinate times B's x-axis, plus y times the y-axis, plus z times the z-axis, all moved to B's origin. **The rotation matrix is literally the frame's axes.**

**Hand example.** Frame B is rotated 90° about z relative to A, with the same origin: `ᴬx_B = (0, 1, 0)`, `ᴬy_B = (−1, 0, 0)`, `ᴬz_B = (0, 0, 1)`. A point one unit along B's x-axis, `ᴮp = (1, 0, 0)`, is at `ᴬp = (0, 1, 0)` in A. ✓

---

## 2. Rotation matrices

A matrix `R` is a **proper rotation** (a member of SO(3)) if and only if:
- `RᵀR = I`: the columns are orthonormal, so lengths and angles are preserved;
- `det R = +1`: it is right-handed, not a mirror.

Consequences: `R⁻¹ = Rᵀ` (cheap and exact), and the rows are orthonormal too.

### Elementary rotations (angle θ, right-hand rule)

```text
Rx(θ) = [1  0   0 ]   Ry(θ) = [ c  0  s]   Rz(θ) = [c −s  0]
        [0  c  −s ]           [ 0  1  0]           [s  c  0]
        [0  s   c ]           [−s  0  c]           [0  0  1]        (c = cos θ, s = sin θ)
```

(Ry's signs look "backwards" compared with the others. That isn't a typo: it keeps the cyclic order x → y → z → x.)

### Composition order

`R = R₂ R₁` applies `R₁` **first**, then `R₂`, both about the **fixed** (reference) axes. Equivalently, it applies `R₂` first and then `R₁` about the **moving** (body) axes. Rotations don't commute: `Rx(90°) Rz(90°) ≠ Rz(90°) Rx(90°)`. Try it with a book.

### The angle between two orientations

The relative rotation `ΔR = R₁ᵀ R₂` has angle

```text
θ = acos((trace(ΔR) − 1) / 2)        // trace(R) = 1 + 2 cos θ
```

For precision near 0° and 180°, use `θ = atan2(‖vee(ΔR − ΔRᵀ)‖/2, (trace − 1)/2)` (or Eigen's `AngleAxisd`). This is **the** standard orientation-error metric ("the implant is rotated 2.3° from plan").

---

## 3. Euler angles and gimbal lock

An orientation can be written as three successive rotations about coordinate axes: for example ZYX "yaw–pitch–roll", `R = Rz(ψ) Ry(θ) Rx(φ)`. There are **12 orderings** (XYZ, ZYX, ZXZ, …), each **intrinsic** (about moving axes) or **extrinsic** (about fixed axes). Always document which one you use.

**Extracting ZYX angles from R:**

```text
θ (pitch) = −asin(R₃₁)                      (R₃₁ = row 3, column 1)
ψ (yaw)   = atan2(R₂₁, R₁₁)
φ (roll)  = atan2(R₃₂, R₃₃)
```

**Gimbal lock.** When the pitch is ±90°, `R₁₁ = R₂₁ = R₃₂ = R₃₃ = 0`. Yaw and roll then rotate about the **same** physical axis, and only their sum (or difference) is defined. One degree of freedom has vanished. Near ±90° the extracted angles jump wildly in response to tiny changes.

| Representation | Parameters | Good for | Trap |
|---|---|---|---|
| Matrix | 9 (3 DOF) | composing, transforming points | drift from orthonormality |
| Euler angles | 3 | human-readable display, clinical angles (flexion, varus) | gimbal lock, 12 conventions |
| Axis–angle / rotation vector | 3–4 | errors, small rotations, optimisation | angle wrap at π |
| Quaternion | 4 (unit) | interpolation, averaging, storage, no singularities | `q` and `−q` are the same rotation |

> **Tip:** Clinicians speak in anatomical angles (flexion–extension, varus–valgus, internal–external rotation). Those are Euler angles in a specific joint-coordinate-system convention. Compute in matrices or quaternions, and convert to Euler only for display.

---

## 4. Axis–angle and Rodrigues' formula

Any rotation is a rotation by angle θ about some unit axis `n` (Euler's rotation theorem). Rodrigues' formula builds the matrix:

```text
R = I + sin θ [n]× + (1 − cos θ) [n]×²

[n]× = [  0   −n₃   n₂ ]      (the "skew" or "hat" matrix: [n]× v = n × v)
       [  n₃   0   −n₁ ]
       [ −n₂   n₁   0  ]
```

The **rotation vector** `ω = θ n` packs axis and angle into three numbers. For small angles, `R ≈ I + [ω]×`. That makes it the natural parameterisation for **optimisation updates** in Gauss–Newton and ICP (Levels 8 and 10).

**Inverse (log map):** `θ = acos((trace R − 1)/2)` and `n = (R₃₂ − R₂₃, R₁₃ − R₃₁, R₂₁ − R₁₂) / (2 sin θ)`. This is unstable near θ = 0 (no defined axis) and θ = π, so use a library.

---

## 5. Quaternions

A quaternion `q = w + x i + y j + z k`, written `(w, v)` with `v = (x, y, z)`. A **unit** quaternion represents the rotation by θ about axis n:

```text
q = (cos(θ/2), sin(θ/2) n)
```

| Operation | Formula |
|---|---|
| Product (compose) | `q₁q₂ = (w₁w₂ − v₁·v₂,  w₁v₂ + w₂v₁ + v₁ × v₂)`; `q₁q₂` applies `q₂` first |
| Conjugate (inverse of a unit q) | `q* = (w, −v)` |
| Rotate a point | `p' = q (0, p) q*` |
| Double cover | `q` and `−q` give the **same** rotation (θ/2 vs θ/2 + π) |
| Angle between rotations | `θ = 2 acos(|q₁ · q₂|)` (note the absolute value) |
| Normalise | `q /= ‖q‖` after many multiplications, to stop drift |

### Slerp: interpolating orientations

Spherical linear interpolation moves at constant angular speed along the shortest arc:

```text
slerp(q₀, q₁, t) = sin((1−t)Ω)/sin Ω · q₀ + sin(tΩ)/sin Ω · q₁,     cos Ω = q₀·q₁
```

If `q₀·q₁ < 0`, negate `q₁` first, or slerp takes the long way round (more than 180°). For very small Ω, fall back to normalised linear interpolation.

### Averaging orientations

Averaging Euler angles is wrong (think of 359° and 1°). Averaging matrices gives a non-rotation. A robust average of unit quaternions `qᵢ` is the **eigenvector with the largest eigenvalue of `M = Σ qᵢqᵢᵀ`** (4×4). It is immune to sign flips, because `qqᵀ = (−q)(−q)ᵀ`. This is useful for smoothing a jittery tracker pose, or for averaging repeated calibrations.

---

## 6. Keeping matrices honest

After many multiplications, rounding makes `R` drift away from orthonormal. Project it back to the **nearest** rotation with the SVD: `R = U Vᵀ` (and if `det < 0`, flip the sign of the last column of `U`). That's the same fix Kabsch uses in Level 9. A cheaper alternative is to re-orthonormalise the columns with Gram–Schmidt.

```cpp
#include <Eigen/Dense>
#include <Eigen/Geometry>
#include <algorithm>
#include <cmath>
#include <cstdio>
#include <vector>

using Eigen::AngleAxisd;
using Eigen::Matrix3d;
using Eigen::Quaterniond;
using Eigen::Vector3d;

constexpr double kPi = 3.14159265358979323846;
constexpr double kDeg = kPi / 180.0;

Matrix3d skew(const Vector3d& n) {
    Matrix3d K;
    K << 0, -n(2), n(1),
         n(2), 0, -n(0),
        -n(1), n(0), 0;
    return K;
}

Matrix3d rodrigues(const Vector3d& axis, double theta) {
    Vector3d n = axis.normalized();
    Matrix3d K = skew(n);
    return Matrix3d::Identity() + std::sin(theta) * K + (1 - std::cos(theta)) * K * K;
}

double rotationAngle(const Matrix3d& A, const Matrix3d& B) {
    return AngleAxisd(A.transpose() * B).angle();          // robust log map
}

// ZYX (yaw, pitch, roll) extraction.
Vector3d eulerZYX(const Matrix3d& R) {
    double pitch = -std::asin(std::clamp(R(2, 0), -1.0, 1.0));
    double yaw = std::atan2(R(1, 0), R(0, 0));
    double roll = std::atan2(R(2, 1), R(2, 2));
    return {yaw, pitch, roll};
}

Matrix3d nearestRotation(const Matrix3d& M) {
    Eigen::JacobiSVD<Matrix3d> svd(M, Eigen::ComputeFullU | Eigen::ComputeFullV);
    Matrix3d U = svd.matrixU(), V = svd.matrixV();
    if ((U * V.transpose()).determinant() < 0) {
        U.col(2) *= -1;
    }
    return U * V.transpose();
}

int main() {
    // 1. Rodrigues == Eigen's AngleAxis.
    Vector3d axis(1, 2, 2);
    Matrix3d Rr = rodrigues(axis, 30 * kDeg);
    Matrix3d Re = AngleAxisd(30 * kDeg, axis.normalized()).toRotationMatrix();
    std::printf("Rodrigues vs Eigen: max diff %.1e; R^T R = I? %s; det = %.6f\n",
                (Rr - Re).cwiseAbs().maxCoeff(), (Rr.transpose() * Rr).isIdentity(1e-12) ? "yes" : "no", Rr.determinant());

    // 2. Order matters.
    Matrix3d Rx = AngleAxisd(90 * kDeg, Vector3d::UnitX()).toRotationMatrix();
    Matrix3d Rz = AngleAxisd(90 * kDeg, Vector3d::UnitZ()).toRotationMatrix();
    Vector3d p(1, 0, 0);
    Vector3d a = Rx * Rz * p, b = Rz * Rx * p;
    std::printf("Rx*Rz*(1,0,0) = (%.0f, %.0f, %.0f); Rz*Rx*(1,0,0) = (%.0f, %.0f, %.0f)\n", a(0), a(1), a(2), b(0), b(1), b(2));

    // 3. Gimbal lock: at pitch = 90 deg, only yaw - roll matters.
    auto zyx = [](double y, double pch, double r) {
        return Matrix3d(AngleAxisd(y, Vector3d::UnitZ()) * AngleAxisd(pch, Vector3d::UnitY()) * AngleAxisd(r, Vector3d::UnitX()));
    };
    Matrix3d G1 = zyx(30 * kDeg, 90 * kDeg, 10 * kDeg), G2 = zyx(50 * kDeg, 90 * kDeg, 30 * kDeg);
    std::printf("gimbal lock: (yaw 30, roll 10) vs (yaw 50, roll 30) at pitch 90 -> angle between = %.2e deg\n",
                rotationAngle(G1, G2) / kDeg);
    Vector3d e = eulerZYX(zyx(20 * kDeg, 35 * kDeg, -15 * kDeg)) / kDeg;
    std::printf("Euler round trip (20, 35, -15) -> (%.3f, %.3f, %.3f)\n", e(0), e(1), e(2));

    // 4. Quaternions: double cover, composition, slerp.
    Quaterniond q1(AngleAxisd(40 * kDeg, Vector3d::UnitZ()));
    Quaterniond q1neg(-q1.w(), -q1.x(), -q1.y(), -q1.z());
    std::printf("q and -q rotate (1,0,0) to the same point: %s\n",
                (q1 * Vector3d::UnitX()).isApprox(q1neg * Vector3d::UnitX()) ? "yes" : "no");
    Quaterniond q2(AngleAxisd(100 * kDeg, Vector3d::UnitZ()));
    Quaterniond mid = q1.slerp(0.5, q2);
    std::printf("slerp halfway between 40 and 100 deg about z = %.1f deg\n", AngleAxisd(mid).angle() / kDeg);
    std::printf("angle between q1 and q2 = %.1f deg (= 2 acos|q1.q2| = %.1f)\n",
                q1.angularDistance(q2) / kDeg, 2 * std::acos(std::abs(q1.dot(q2))) / kDeg);

    // 5. Averaging noisy orientations (with random sign flips) via the 4x4 eigenvector.
    std::vector<Quaterniond> samples;
    for (int i = 0; i < 6; ++i) {
        double jitter = (i - 2.5) * 0.4 * kDeg;
        Quaterniond qi(AngleAxisd(60 * kDeg + jitter, Vector3d(0, 0.1 * (i % 3), 1).normalized()));
        if (i % 2) {
            qi.coeffs() *= -1;                                    // same rotation, opposite sign
        }
        samples.push_back(qi);
    }
    Eigen::Matrix4d M = Eigen::Matrix4d::Zero();
    for (const auto& qi : samples) {
        M += qi.coeffs() * qi.coeffs().transpose();
    }
    Eigen::SelfAdjointEigenSolver<Eigen::Matrix4d> es(M);
    Quaterniond avg(es.eigenvectors().col(3));                    // coeffs order: x, y, z, w
    std::printf("average orientation: %.2f deg (naive coefficient mean would be broken by the sign flips)\n",
                AngleAxisd(avg).angle() / kDeg);

    // 6. Repair a drifted matrix.
    Matrix3d drift = Re;
    drift(0, 1) += 0.01;
    drift(2, 2) -= 0.005;
    Matrix3d fixedR = nearestRotation(drift);
    std::printf("drifted: |R^T R - I| = %.3e -> repaired: %.3e, det = %.6f\n",
                (drift.transpose() * drift - Matrix3d::Identity()).norm(),
                (fixedR.transpose() * fixedR - Matrix3d::Identity()).norm(), fixedR.determinant());
    return 0;
}
```

---

## 7. GLM equivalents

```cpp
#include <cstdio>
#include <glm/glm.hpp>
#include <glm/gtc/quaternion.hpp>
#include <glm/gtx/quaternion.hpp>

int main() {
    // GLM uses radians, column-major matrices, and quaternion constructors (w, x, y, z).
    const double pi = 3.14159265358979323846;
    glm::dquat qa = glm::angleAxis(pi / 2, glm::dvec3(0, 0, 1));   // 90 deg about z
    glm::dvec3 v = qa * glm::dvec3(1, 0, 0);
    std::printf("90 deg about z: (1,0,0) -> (%.1f, %.1f, %.1f)\n", v.x, v.y, v.z);

    glm::dmat3 R = glm::mat3_cast(qa);
    std::printf("column 0 of R (the rotated x-axis) = (%.1f, %.1f, %.1f)\n", R[0][0], R[0][1], R[0][2]);

    glm::dquat qb = glm::angleAxis(pi, glm::dvec3(0, 0, 1));
    glm::dquat half = glm::slerp(qa, qb, 0.5);
    std::printf("slerp(90, 180, 0.5) = %.1f deg\n", glm::degrees(glm::angle(half)));
    return 0;
}
```

> **Pitfall:** In GLM, `R[i]` is **column** i (column-major), so `R[0][1]` is row 1 of column 0. Eigen's `R(r, c)` is row-first. Mixing the two indexing styles is a classic transposition bug, and transposing a rotation inverts it.

---

## 8. Common mistakes

| Mistake | Symptom | Fix |
|---|---|---|
| Degrees passed into a radian API | rotations about 57× too big | convert at the boundary |
| Wrong composition order | rotation about the wrong axis | write it out: which is applied first? fixed or moving axes? |
| Euler angles from a different convention | "almost right" angles, large errors near 90° | document the convention; round-trip test |
| Averaging Euler angles or quaternion coefficients | jumps at ±180°, sign-flip garbage | eigenvector method, or slerp in pairs |
| Using `acos(q₁·q₂)` without abs | reports 300° instead of 60° | use `|q₁·q₂|` |
| Not normalising after many updates | slow drift, then shear in the rendering | normalise quaternions; project matrices back to SO(3) |

---

## Quiz

:::quiz Frames and rotations
? What are the columns of the rotation matrix `ᴬR_B`?
- [ ] A's axes expressed in B
- [x] B's axes expressed in A
- [ ] the Euler angles of B
> `ᴬR_B ᴮp = ᴬp`, and plugging in `ᴮp = (1,0,0)` gives the first column: B's x-axis in A's coordinates.

? Which property does a rotation matrix have that a reflection doesn't?
- [ ] `RᵀR = I`
- [x] `det R = +1`
- [ ] It is symmetric
> Both are orthogonal (`RᵀR = I`). A reflection has det −1.

? The trace of a rotation matrix is 2. What is its rotation angle?
- [ ] 30°
- [x] 60°
- [ ] 90°
- [ ] 0°
> `trace = 1 + 2 cos θ = 2`, so `cos θ = 0.5` and θ = 60°.

? In a ZYX (yaw–pitch–roll) convention, gimbal lock occurs when:
- [ ] yaw = 90°
- [x] pitch = ±90°
- [ ] roll = 0°
> At pitch ±90° the yaw and roll axes line up, and only their combination is defined.

? Quaternions `q` and `−q` represent:
- [ ] inverse rotations
- [x] the same rotation
- [ ] rotations differing by 180°
> The double cover: a quaternion encodes θ/2, and negating it adds π to θ/2, i.e. 2π to θ.

? What is the unit quaternion for a 90° rotation about z?
- [ ] (0, 0, 0, 1)
- [ ] (1, 0, 0, 0)
- [x] (cos 45°, 0, 0, sin 45°) ≈ (0.707, 0, 0, 0.707)
> `(cos(θ/2), sin(θ/2) n)` with θ = 90° and n = z.

? Why is "average the Euler angles" a bad way to smooth a jittery orientation?
- [ ] It is too slow
- [x] Angles wrap around (359° and 1° average to 180°), and Euler averages don't respect the rotation geometry
- [ ] Euler angles cannot be negative
> Use the quaternion eigenvector average, or slerp.

? In GLM, what does `R[2]` give for a `glm::mat3 R`?
- [ ] row 2
- [x] column 2
- [ ] the element R(2,2)
> GLM is column-major, and `operator[]` returns a column.
:::

---

## Practice

1. By hand: apply `Rz(90°)` to `(2, 1, 0)`, then `Rx(90°)` to the result. Give the final point, and then the single matrix `Rx Rz`.
2. Compute the rotation angle of `R = [0 −1 0; 1 0 0; 0 0 1]` from its trace, and find the axis.
3. Write `quatFromMatrix` yourself, using the trace-based formula with the largest-diagonal branch for stability. Test it on 1000 random rotations against Eigen.
4. A tracker reports a series of orientations with ±0.5° jitter about a true pose. Average 20 samples with the eigenvector method and report the error relative to the truth.
5. Show numerically that slerp has constant angular velocity but normalised linear interpolation (nlerp) does not.

:::details Show solution
1. `Rz(90°)(2, 1, 0) = (−1, 2, 0)`, and `Rx(90°)(−1, 2, 0) = (−1, 0, 2)`. Matrix: `Rx Rz = [0 −1 0; 0 0 −1; 1 0 0]`.
2. `trace = 1 = 1 + 2 cos θ`, so θ = 90°. The axis is z, because `(R₃₂ − R₂₃, R₁₃ − R₃₁, R₂₁ − R₁₂) = (0, 0, 2)`.
3.–5.:
```cpp
#include <Eigen/Dense>
#include <Eigen/Geometry>
#include <cassert>
#include <cmath>
#include <cstdio>
#include <random>

using Eigen::AngleAxisd;
using Eigen::Matrix3d;
using Eigen::Quaterniond;
using Eigen::Vector3d;

Quaterniond quatFromMatrix(const Matrix3d& R) {
    double tr = R.trace();
    double w, x, y, z;
    if (tr > 0) {
        double s = std::sqrt(tr + 1.0) * 2;                  // s = 4w
        w = 0.25 * s;
        x = (R(2, 1) - R(1, 2)) / s;
        y = (R(0, 2) - R(2, 0)) / s;
        z = (R(1, 0) - R(0, 1)) / s;
    } else if (R(0, 0) > R(1, 1) && R(0, 0) > R(2, 2)) {
        double s = std::sqrt(1.0 + R(0, 0) - R(1, 1) - R(2, 2)) * 2;   // s = 4x
        w = (R(2, 1) - R(1, 2)) / s;
        x = 0.25 * s;
        y = (R(0, 1) + R(1, 0)) / s;
        z = (R(0, 2) + R(2, 0)) / s;
    } else if (R(1, 1) > R(2, 2)) {
        double s = std::sqrt(1.0 + R(1, 1) - R(0, 0) - R(2, 2)) * 2;   // s = 4y
        w = (R(0, 2) - R(2, 0)) / s;
        x = (R(0, 1) + R(1, 0)) / s;
        y = 0.25 * s;
        z = (R(1, 2) + R(2, 1)) / s;
    } else {
        double s = std::sqrt(1.0 + R(2, 2) - R(0, 0) - R(1, 1)) * 2;   // s = 4z
        w = (R(1, 0) - R(0, 1)) / s;
        x = (R(0, 2) + R(2, 0)) / s;
        y = (R(1, 2) + R(2, 1)) / s;
        z = 0.25 * s;
    }
    return Quaterniond(w, x, y, z).normalized();
}

int main() {
    const double deg = 3.14159265358979323846 / 180;
    std::mt19937 rng(9);
    // 3. Compare with Eigen on random rotations (including near-180 degree ones).
    double worst = 0;
    for (int i = 0; i < 1000; ++i) {
        Quaterniond q = Quaterniond::UnitRandom();
        Matrix3d R = q.toRotationMatrix();
        worst = std::max(worst, quatFromMatrix(R).angularDistance(q));
    }
    std::printf("3. worst angular error over 1000 rotations: %.2e rad\n", worst);
    assert(worst < 1e-9);

    // 4. Average 20 jittered samples.
    Quaterniond truth(AngleAxisd(35 * deg, Vector3d(1, 1, 0).normalized()));
    std::normal_distribution<double> jit(0, 0.5 * deg);
    Eigen::Matrix4d M = Eigen::Matrix4d::Zero();
    for (int i = 0; i < 20; ++i) {
        Vector3d w(jit(rng), jit(rng), jit(rng));
        Quaterniond qi = truth * Quaterniond(AngleAxisd(w.norm(), w.normalized()));
        M += qi.coeffs() * qi.coeffs().transpose();
    }
    Quaterniond avg(Eigen::SelfAdjointEigenSolver<Eigen::Matrix4d>(M).eigenvectors().col(3));
    std::printf("4. average error = %.3f deg (single-sample jitter ~0.87 deg)\n", avg.angularDistance(truth) / deg);

    // 5. Angular speed of slerp vs nlerp between 0 and 150 degrees about z.
    Quaterniond a = Quaterniond::Identity(), b(AngleAxisd(150 * deg, Vector3d::UnitZ()));
    double prevS = 0, prevN = 0;
    for (int k = 1; k <= 4; ++k) {
        double t = k / 4.0;
        double s = a.angularDistance(a.slerp(t, b)) / deg;
        Quaterniond n(a.coeffs() * (1 - t) + b.coeffs() * t);
        n.normalize();
        double nl = a.angularDistance(n) / deg;
        std::printf("5. t=%.2f slerp step %.1f deg, nlerp step %.1f deg\n", t, s - prevS, nl - prevN);
        prevS = s;
        prevN = nl;
    }
    return 0;
}
```
   slerp advances 37.5° per quarter-step. nlerp's steps are uneven: faster in the middle, slower at the ends.
:::

---

## Papers & further reading

- **K. Shoemake — "Animating rotation with quaternion curves,"** *SIGGRAPH* 1985. Introduced slerp to computer graphics.
- **F. L. Markley, Y. Cheng, J. L. Crassidis, Y. Oshman — "Averaging quaternions,"** *Journal of Guidance, Control, and Dynamics* 30(4), 2007. The eigenvector method used above.
- **J. Solà — "Quaternion kinematics for the error-state Kalman filter,"** arXiv:1711.02508, 2017. A thorough, practical guide to quaternion conventions.
- **E. S. Grood, W. J. Suntay — "A joint coordinate system for the clinical description of three-dimensional motions: application to the knee,"** *J. Biomechanical Engineering* 105(2), 1983. How clinical knee angles are defined.

## External resources

- **Modern Robotics (Lynch & Park),** chapter 3: rigid-body motions, exponential coordinates, the matrix log.
- **3Blue1Brown & Ben Eater — "Visualizing quaternions"** (interactive explorable videos).
- **Eigen — "Space transformations"** (Geometry module): `AngleAxis`, `Quaternion`, `slerp`, `angularDistance`.
- **GLM** `gtc/quaternion.hpp` and `gtx/quaternion.hpp` references.
