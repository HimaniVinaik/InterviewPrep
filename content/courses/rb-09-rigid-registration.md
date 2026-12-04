# Level 9 · Paired-Point Registration (Kabsch & Horn)

> **Key idea:** You have the same physical points measured in two frames: landmarks on a 3D bone model, and the same landmarks probed on the patient. You want the rigid transform `(R, t)` that best maps one set onto the other. Remarkably, this has an exact, closed-form answer. Subtract the centroids, build a 3×3 cross-covariance matrix, and read the rotation off its SVD (Kabsch/Arun/Umeyama) or off a 4×4 eigenvector (Horn's quaternions). The translation follows from the centroids. It is the building block inside every ICP iteration (Level 10), and it comes with a beautiful error theory: the **FRE you can see** is not the **TRE you care about**.

**What you'll learn**
- The absolute-orientation problem: `min_{R,t} Σ wᵢ ‖R pᵢ + t − qᵢ‖²`.
- Why centring decouples rotation from translation.
- The SVD solution, and the **reflection fix** `diag(1, 1, det(VUᵀ))`.
- Horn's quaternion solution: the 4×4 matrix N and its largest eigenvector, and why both methods agree.
- Weights, scale (Umeyama), the minimum number of points, and degenerate configurations.
- Error theory: FLE, FRE and TRE, Fitzpatrick's TRE formula, and how to place landmarks.

**Where this shows up:** initial landmark-based alignment of a model to the patient; the rigid step inside every ICP iteration; aligning shapes for a statistical model (Level 12); checking a registration against fiducials.

---

## 1. The problem and the centring trick

Given pairs `(pᵢ, qᵢ)`, i = 1..N (source and target, the **same** physical points in two frames):

```text
E(R, t) = Σᵢ ‖R pᵢ + t − qᵢ‖²          R ∈ SO(3)
```

**Translation.** Setting `∂E/∂t = 0` gives `t = q̄ − R p̄`, where `p̄` and `q̄` are the centroids. The best transform always maps one centroid onto the other. Substitute this back, with centred points `p'ᵢ = pᵢ − p̄` and `q'ᵢ = qᵢ − q̄`:

```text
E(R) = Σ ‖R p'ᵢ − q'ᵢ‖² = Σ (‖p'ᵢ‖² + ‖q'ᵢ‖²) − 2 Σ q'ᵢᵀ R p'ᵢ
```

The first sum doesn't depend on R. So **minimising E means maximising** `Σ q'ᵢᵀ R p'ᵢ = trace(R H)`, where

```text
H = Σᵢ p'ᵢ q'ᵢᵀ            (3×3 cross-covariance)
```

## 2. The SVD solution (Kabsch / Arun et al.)

Take the SVD `H = U Σ Vᵀ`. Then `trace(R H) = trace(Σ Vᵀ R U)`. This is maximised when `Vᵀ R U` is as close to the identity as a rotation allows:

```text
R = V · diag(1, 1, d) · Uᵀ,        d = sign(det(V Uᵀ))
t = q̄ − R p̄
```

**The reflection fix `d`.** Without it, `R = V Uᵀ` can have `det = −1` (a mirror). That happens when the data really is mirrored (left/right mixed up, a sign error in one axis), and also with noisy, nearly coplanar points or badly mismatched correspondences. Flipping the sign associated with the smallest singular value gives the best **proper** rotation. Forgetting this is the classic Kabsch bug.

## 3. Horn's quaternion solution

Write the rotation as a unit quaternion `q`. Then `Σ q'ᵢᵀ R p'ᵢ = qᵀ N q` for a symmetric 4×4 matrix N built from `S_ab = Σ p'ᵢ,ₐ q'ᵢ,ᵦ` (the entries of H):

```text
    [ Sxx+Syy+Szz   Syz−Szy        Szx−Sxz        Sxy−Syx      ]
N = [ Syz−Szy       Sxx−Syy−Szz    Sxy+Syx        Szx+Sxz      ]
    [ Szx−Sxz       Sxy+Syx       −Sxx+Syy−Szz    Syz+Szy      ]
    [ Sxy−Syx       Szx+Sxz        Syz+Szy       −Sxx−Syy+Szz  ]
```

Maximising `qᵀNq` with `‖q‖ = 1` is a Rayleigh quotient, so **the optimal `q` is the eigenvector of N with the largest eigenvalue** (components ordered `(w, x, y, z)`). It always yields a proper rotation, with no reflection case to handle. Both methods give the same R (up to rounding).

| | SVD (Kabsch/Umeyama) | Quaternion (Horn) |
|---|---|---|
| Core step | 3×3 SVD | 4×4 symmetric eigenproblem |
| Reflection | must apply the `det` fix | impossible by construction |
| Extensions | scale (Umeyama), weights | weights; the scale formula is in Horn's paper |
| Degenerate input | singular values reveal it | eigenvalue gap reveals it |

### Weights and scale

- **Weights** `wᵢ` (e.g. inverse variance): use weighted centroids and `H = Σ wᵢ p'ᵢ q'ᵢᵀ`.
- **Similarity (scale s):** Umeyama gives `s = trace(Σ D) / Σ‖p'ᵢ‖²`, with D the diag(1,1,d) above. Medical rigid registration normally fixes `s = 1`; scale is a sign that something is wrong (units!).

### How many points, and where?

- **Minimum: 3 non-collinear** pairs. With collinear points the rotation about that line is undetermined (one singular value of H ≈ 0, or two equal eigenvalues of N).
- **Spread matters more than count.** Landmarks clustered on one side give small errors near them and large errors far away (§4).

```cpp
#include <Eigen/Dense>
#include <Eigen/Geometry>
#include <cmath>
#include <cstdio>
#include <random>
#include <vector>

using Eigen::Matrix3d;
using Eigen::Matrix4d;
using Eigen::Quaterniond;
using Eigen::Vector3d;

struct Rigid {
    Matrix3d R;
    Vector3d t;
};

Vector3d centroid(const std::vector<Vector3d>& P) {
    Vector3d c = Vector3d::Zero();
    for (const auto& p : P) {
        c += p;
    }
    return c / static_cast<double>(P.size());
}

Matrix3d crossCovariance(const std::vector<Vector3d>& P, const std::vector<Vector3d>& Q, const Vector3d& pc, const Vector3d& qc) {
    Matrix3d H = Matrix3d::Zero();
    for (std::size_t i = 0; i < P.size(); ++i) {
        H += (P[i] - pc) * (Q[i] - qc).transpose();
    }
    return H;
}

Rigid kabsch(const std::vector<Vector3d>& P, const std::vector<Vector3d>& Q, bool fixReflection = true) {
    Vector3d pc = centroid(P), qc = centroid(Q);
    Eigen::JacobiSVD<Matrix3d> svd(crossCovariance(P, Q, pc, qc), Eigen::ComputeFullU | Eigen::ComputeFullV);
    Matrix3d U = svd.matrixU(), V = svd.matrixV();
    Matrix3d D = Matrix3d::Identity();
    if (fixReflection && (V * U.transpose()).determinant() < 0) {
        D(2, 2) = -1;
    }
    Matrix3d R = V * D * U.transpose();
    return {R, qc - R * pc};
}

Rigid horn(const std::vector<Vector3d>& P, const std::vector<Vector3d>& Q) {
    Vector3d pc = centroid(P), qc = centroid(Q);
    Matrix3d S = crossCovariance(P, Q, pc, qc);           // S(a,b) = sum p'_a q'_b
    double Sxx = S(0, 0), Sxy = S(0, 1), Sxz = S(0, 2), Syx = S(1, 0), Syy = S(1, 1), Syz = S(1, 2),
           Szx = S(2, 0), Szy = S(2, 1), Szz = S(2, 2);
    Matrix4d N;
    N << Sxx + Syy + Szz, Syz - Szy, Szx - Sxz, Sxy - Syx,
         Syz - Szy, Sxx - Syy - Szz, Sxy + Syx, Szx + Sxz,
         Szx - Sxz, Sxy + Syx, -Sxx + Syy - Szz, Syz + Szy,
         Sxy - Syx, Szx + Sxz, Syz + Szy, -Sxx - Syy + Szz;
    Eigen::SelfAdjointEigenSolver<Matrix4d> es(N);
    Eigen::Vector4d v = es.eigenvectors().col(3);         // largest eigenvalue; (w, x, y, z)
    Matrix3d R = Quaterniond(v(0), v(1), v(2), v(3)).normalized().toRotationMatrix();
    return {R, qc - R * pc};
}

double rms(const Rigid& T, const std::vector<Vector3d>& P, const std::vector<Vector3d>& Q) {
    double s = 0;
    for (std::size_t i = 0; i < P.size(); ++i) {
        s += (T.R * P[i] + T.t - Q[i]).squaredNorm();
    }
    return std::sqrt(s / P.size());
}

int main() {
    std::mt19937 rng(5);
    std::uniform_real_distribution<double> u(-60, 60);
    std::normal_distribution<double> noise(0, 0.3);

    // Ground truth transform model -> patient.
    Matrix3d Rtrue = Eigen::AngleAxisd(0.8, Vector3d(1, -2, 0.5).normalized()).toRotationMatrix();
    Vector3d ttrue(25, -40, 300);

    std::vector<Vector3d> model, patient;
    for (int i = 0; i < 8; ++i) {
        Vector3d p(u(rng), u(rng), u(rng));
        model.push_back(p);
        patient.push_back(Rtrue * p + ttrue + Vector3d(noise(rng), noise(rng), noise(rng)));
    }
    Rigid k = kabsch(model, patient), h = horn(model, patient);
    double rotErr = Eigen::AngleAxisd(Rtrue.transpose() * k.R).angle() * 180 / 3.14159265358979323846;
    std::printf("Kabsch: FRE (RMS) %.3f mm, rotation error %.3f deg, translation error %.3f mm\n",
                rms(k, model, patient), rotErr, (k.t - ttrue).norm());
    std::printf("Horn vs Kabsch: max |R diff| = %.1e, |t diff| = %.1e\n",
                (h.R - k.R).cwiseAbs().maxCoeff(), (h.t - k.t).norm());

    // Reflection trap: the target is a mirror image of the source (e.g. left/right data mixed up).
    std::vector<Vector3d> srcP, mirQ;
    for (int i = 0; i < 6; ++i) {
        Vector3d p(u(rng), u(rng), u(rng));
        srcP.push_back(p);
        mirQ.emplace_back(-p.x(), p.y(), p.z());                  // reflect x
    }
    Rigid noFix = kabsch(srcP, mirQ, false), fixd = kabsch(srcP, mirQ, true);
    std::printf("mirrored target -- without det fix: det(R) = %+.0f (a reflection!), RMS %.1f mm; with fix: det(R) = %+.0f, RMS %.1f mm\n",
                noFix.R.determinant(), rms(noFix, srcP, mirQ), fixd.R.determinant(), rms(fixd, srcP, mirQ));
    return 0;
}
```

Look at the mirrored case. Without the fix, the "registration" is **perfect** (RMS 0.0 mm), but only because it mirrors the model, which would put a left-knee plan on a right knee. With the fix you get the best *proper* rotation, and its large residual (about 39 mm here) correctly signals that the data can't be aligned rigidly. Always check `det(R) = +1` **and** the residual.

---

## 4. Error theory: FLE, FRE and TRE

| Term | Meaning |
|---|---|
| **FLE** — fiducial localisation error | the noise in locating each landmark (probe placement, image segmentation) |
| **FRE** — fiducial registration error | RMS distance between registered fiducials after the fit: the number you can **see** |
| **TRE** — target registration error | the error at a point of interest **not** used in the fit (e.g. a planned cut): the number you **care** about |

**FRE is a poor predictor of TRE.** Fitzpatrick and colleagues showed that, for a given configuration, FRE and TRE are essentially **uncorrelated** across random noise. A registration with a low FRE isn't necessarily accurate where it matters. What *does* predict TRE is the landmark configuration. Fitzpatrick, West & Maurer (1998):

```text
⟨TRE²(r)⟩ ≈ (⟨FLE²⟩ / N) · ( 1 + (1/3) Σₖ₌₁³ dₖ² / fₖ² )
```

- N = the number of fiducials.
- `dₖ` = the distance of the target from principal axis k of the fiducial configuration.
- `fₖ` = the RMS distance of the fiducials from that same axis.

**Design lessons:** use more fiducials (1/N), spread them widely (large fₖ), and keep targets **near the fiducials' centroid** (small dₖ). Targets far outside the fiducial cloud suffer the "lever-arm" effect of small rotation errors. Also, `⟨FRE²⟩ ≈ (1 − 2/N)⟨FLE²⟩`: FRE is *smaller* than the true localisation noise.

```cpp
#include <Eigen/Dense>
#include <Eigen/Geometry>
#include <cmath>
#include <cstdio>
#include <random>
#include <vector>

using Eigen::Matrix3d;
using Eigen::Vector3d;

struct Rigid {
    Matrix3d R;
    Vector3d t;
};

Rigid kabsch(const std::vector<Vector3d>& P, const std::vector<Vector3d>& Q) {
    Vector3d pc = Vector3d::Zero(), qc = Vector3d::Zero();
    for (std::size_t i = 0; i < P.size(); ++i) {
        pc += P[i];
        qc += Q[i];
    }
    pc /= P.size();
    qc /= Q.size();
    Matrix3d H = Matrix3d::Zero();
    for (std::size_t i = 0; i < P.size(); ++i) {
        H += (P[i] - pc) * (Q[i] - qc).transpose();
    }
    Eigen::JacobiSVD<Matrix3d> svd(H, Eigen::ComputeFullU | Eigen::ComputeFullV);
    Matrix3d D = Matrix3d::Identity();
    D(2, 2) = (svd.matrixV() * svd.matrixU().transpose()).determinant() < 0 ? -1 : 1;
    Matrix3d R = svd.matrixV() * D * svd.matrixU().transpose();
    return {R, qc - R * pc};
}

// Fitzpatrick-West-Maurer prediction of RMS TRE at target r.
double predictedTre(const std::vector<Vector3d>& F, const Vector3d& r, double fle) {
    Vector3d c = Vector3d::Zero();
    for (const auto& f : F) {
        c += f;
    }
    c /= F.size();
    Matrix3d C = Matrix3d::Zero();
    for (const auto& f : F) {
        C += (f - c) * (f - c).transpose();
    }
    Eigen::SelfAdjointEigenSolver<Matrix3d> es(C);
    double sum = 0;
    for (int k = 0; k < 3; ++k) {
        Vector3d axis = es.eigenvectors().col(k);
        auto distToAxis = [&](const Vector3d& x) { Vector3d d = x - c; return (d - d.dot(axis) * axis).squaredNorm(); };
        double fk2 = 0;
        for (const auto& f : F) {
            fk2 += distToAxis(f) / F.size();
        }
        sum += distToAxis(r) / fk2;
    }
    return std::sqrt(fle * fle / F.size() * (1 + sum / 3));
}

int main() {
    std::mt19937 rng(17);
    const double fle = 0.5;                                     // RMS 3D localisation error (mm)
    std::normal_distribution<double> g(0, fle / std::sqrt(3.0));  // per axis
    // Four fiducials around a 100 mm region.
    std::vector<Vector3d> F = {{-50, -40, 0}, {50, -40, 10}, {45, 45, -5}, {-40, 50, 5}};
    for (Vector3d target : {Vector3d(0, 0, 0), Vector3d(0, 0, 150)}) {
        double sumTre = 0, sumFre = 0;
        const int trials = 20000;
        for (int t = 0; t < trials; ++t) {
            std::vector<Vector3d> noisy;
            for (const auto& f : F) {
                noisy.push_back(f + Vector3d(g(rng), g(rng), g(rng)));
            }
            Rigid T = kabsch(F, noisy);                          // truth is identity
            sumTre += (T.R * target + T.t - target).squaredNorm();
            for (std::size_t i = 0; i < F.size(); ++i) {
                sumFre += (T.R * F[i] + T.t - noisy[i]).squaredNorm() / F.size();
            }
        }
        std::printf("target (%3.0f,%3.0f,%3.0f): TRE Monte Carlo %.3f mm, formula %.3f mm | FRE %.3f mm\n",
                    target.x(), target.y(), target.z(), std::sqrt(sumTre / trials),
                    predictedTre(F, target, fle), std::sqrt(sumFre / trials));
    }
    return 0;
}
```

The Monte Carlo and the formula agree to the third decimal. The target at the centre of the fiducials is registered **more accurately** (0.25 mm) than the fiducials are localised (FLE 0.5 mm). The target 150 mm away has almost three times the error, even though FRE is identical in both cases. FRE itself matches `√(1 − 2/N) · FLE = √0.5 · 0.5 ≈ 0.354` mm.

---

## 5. Paired points in practice

- **Correspondence is the hard part.** Kabsch assumes the i-th model point and the i-th patient point are the same physical point. With anatomical landmarks the pairing is known, but each probed landmark has several millimetres of FLE (landmarks are fuzzy on real bone).
- Landmark registration is therefore usually the **initial alignment**. It's good enough to start surface ICP (Level 10) inside its capture range.
- **Validate** with an independent check: probe a few extra points not used in the fit and report their distance to the registered surface, or use a checkpoint (Level 6).
- **Degeneracy check:** look at the singular values of H (or the eigenvalue gap of N). A tiny smallest value means nearly collinear landmarks. Reject the fit.

---

## 6. Common mistakes

| Mistake | Effect | Fix |
|---|---|---|
| No reflection fix | `det(R) = −1`: a mirrored registration | `diag(1, 1, det(VUᵀ))` |
| `H = Σ q p'ᵀ` vs `Σ p' q'ᵀ` mixed up | you get `R` or `Rᵀ` (the inverse direction) | write out which frame maps to which; test with a known transform |
| Not centring | translation leaks into the rotation estimate | subtract the centroids first |
| Judging accuracy by FRE | false confidence | estimate TRE (formula or Monte Carlo); use independent check points |
| Clustered landmarks | large TRE far away | spread them; keep targets inside the cloud |
| Mismatched pairs | garbage transform with a large FRE | check FRE against the expected FLE; use robust/RANSAC pairing (Level 11) |

---

## Quiz

:::quiz Paired-point registration
? In the optimal rigid registration, which points are mapped onto each other exactly?
- [x] the two centroids
- [ ] the first pair of points
- [ ] the farthest pair
> `t = q̄ − R p̄`: the transformed source centroid equals the target centroid.

? In Kabsch's method, why multiply by `diag(1, 1, det(VUᵀ))`?
- [ ] to normalise the scale
- [x] to guarantee a proper rotation (det = +1) instead of a reflection
- [ ] to make the method faster
> `VUᵀ` can be a reflection for noisy, near-coplanar or mismatched data. The fix gives the closest proper rotation.

? In Horn's method, the optimal quaternion is:
- [ ] the eigenvector of N with the smallest eigenvalue
- [x] the eigenvector of N with the largest eigenvalue
- [ ] the first column of N
> The objective `qᵀNq` with `‖q‖ = 1` is maximised by the top eigenvector.

? What is the minimum number of non-collinear point pairs that determine a rigid transform?
- [ ] 2
- [x] 3
- [ ] 4
- [ ] 6
> Two points leave rotation about their joining line free. Three non-collinear points fix all six degrees of freedom.

? A registration has a very low FRE. What can you conclude about the TRE at a surgical target?
- [ ] it is equally low
- [x] very little: FRE and TRE are essentially uncorrelated for a given configuration
- [ ] it is exactly √2 × FRE
> Fitzpatrick's result. Estimate TRE from the configuration, or measure it at independent points.

? According to the TRE formula, which change reduces TRE at a target far from the landmarks?
- [ ] moving the landmarks closer together
- [x] spreading the landmarks so they surround the target, and adding more
- [ ] reducing the number of landmarks
> TRE grows with the target's distance from the fiducial axes relative to the fiducials' own spread, and falls with 1/N.

? You swap the source and target roles in the cross-covariance. What do you get?
- [ ] the same R
- [x] the inverse rotation `Rᵀ`
- [ ] a reflection
> Swapping roles solves the reverse problem (target → source). A known-transform test catches this.
:::

---

## Practice

1. **By hand (2D).** Source points `(1, 0), (−1, 0)` and target points `(0, 1), (0, −1)`. Find θ and t. Then do it with source `(1, 0), (−1, 0), (0, 2)` and target `(0, 1), (0, −1), (−2, 0)`.
2. Show that `Σ q'ᵢᵀ R p'ᵢ = trace(R H)` with `H = Σ p'ᵢ q'ᵢᵀ`.
3. Add weights to `kabsch()` and verify that, with one point given weight 0, the result equals the unweighted fit on the remaining points.
4. Using `predictedTre`, design a 4-landmark configuration that keeps the predicted TRE below 0.5 mm everywhere inside a 60 mm sphere at the origin, with FLE = 0.5 mm. Verify by Monte Carlo.

:::details Show solution
1. Both centroids are the origin. The pairs say `(1, 0) → (0, 1)` and `(−1, 0) → (0, −1)`: a rotation of θ = 90°, with t = (0, 0). (In 2D, two distinct points are enough.) For the 3-point version: `(0, 2) → (−2, 0)` is also a 90° rotation. The centroids are `(0, 2/3)` and `(−2/3, 0)`, and `t = q̄ − R p̄ = (−2/3, 0) − R(0, 2/3) = (−2/3, 0) − (−2/3, 0) = (0, 0)`.
2. `q'ᵀ R p'` is a scalar, so it equals `trace(q'ᵀ R p') = trace(R p' q'ᵀ)` (cyclic property of the trace). Summing gives `trace(R Σ p' q'ᵀ) = trace(R H)`.
3. and 4.:
```cpp
#include <Eigen/Dense>
#include <Eigen/Geometry>
#include <cassert>
#include <cmath>
#include <cstdio>
#include <random>
#include <vector>

using Eigen::Matrix3d;
using Eigen::Vector3d;

struct Rigid {
    Matrix3d R;
    Vector3d t;
};

Rigid kabschW(const std::vector<Vector3d>& P, const std::vector<Vector3d>& Q, const std::vector<double>& w) {
    double W = 0;
    Vector3d pc = Vector3d::Zero(), qc = Vector3d::Zero();
    for (std::size_t i = 0; i < P.size(); ++i) {
        pc += w[i] * P[i];
        qc += w[i] * Q[i];
        W += w[i];
    }
    pc /= W;
    qc /= W;
    Matrix3d H = Matrix3d::Zero();
    for (std::size_t i = 0; i < P.size(); ++i) {
        H += w[i] * (P[i] - pc) * (Q[i] - qc).transpose();
    }
    Eigen::JacobiSVD<Matrix3d> svd(H, Eigen::ComputeFullU | Eigen::ComputeFullV);
    Matrix3d D = Matrix3d::Identity();
    D(2, 2) = (svd.matrixV() * svd.matrixU().transpose()).determinant() < 0 ? -1 : 1;
    Matrix3d R = svd.matrixV() * D * svd.matrixU().transpose();
    return {R, qc - R * pc};
}

int main() {
    std::mt19937 rng(2);
    std::normal_distribution<double> g(0, 0.3);
    // 3. Weight 0 == dropping the point.
    std::vector<Vector3d> P = {{0, 0, 0}, {40, 0, 5}, {0, 50, -3}, {-30, -20, 20}, {10, 10, 60}};
    Matrix3d R = Eigen::AngleAxisd(0.4, Vector3d(0, 1, 1).normalized()).toRotationMatrix();
    std::vector<Vector3d> Q;
    for (const auto& p : P) {
        Q.push_back(R * p + Vector3d(5, 5, 5) + Vector3d(g(rng), g(rng), g(rng)));
    }
    Q[4] += Vector3d(10, 0, 0);                                       // a bad point...
    Rigid a = kabschW(P, Q, {1, 1, 1, 1, 0});                         // ...given zero weight
    std::vector<Vector3d> P4(P.begin(), P.begin() + 4), Q4(Q.begin(), Q.begin() + 4);
    Rigid b = kabschW(P4, Q4, {1, 1, 1, 1});
    std::printf("3. weight-0 equals dropped point: %s\n", a.R.isApprox(b.R) && a.t.isApprox(b.t) ? "yes" : "no");
    assert(a.R.isApprox(b.R));

    // 4. Tetrahedral landmarks 80 mm out: Monte Carlo TRE at points on a 60 mm sphere.
    std::vector<Vector3d> F = {{80, 80, 80}, {80, -80, -80}, {-80, 80, -80}, {-80, -80, 80}};
    std::normal_distribution<double> fle(0, 0.5 / std::sqrt(3.0));
    double worst = 0;
    for (Vector3d target : {Vector3d(60, 0, 0), Vector3d(0, 60, 0), Vector3d(0, 0, 60), Vector3d(35, 35, 35)}) {
        double s = 0;
        for (int t = 0; t < 5000; ++t) {
            std::vector<Vector3d> N;
            for (const auto& f : F) {
                N.push_back(f + Vector3d(fle(rng), fle(rng), fle(rng)));
            }
            Rigid T = kabschW(F, N, {1, 1, 1, 1});
            s += (T.R * target + T.t - target).squaredNorm();
        }
        worst = std::max(worst, std::sqrt(s / 5000));
    }
    std::printf("4. worst RMS TRE inside the 60 mm sphere: %.3f mm\n", worst);
    assert(worst < 0.5);
    return 0;
}
```
   A tetrahedron of landmarks 80 mm from the centre (about 139 mm from the centre along each diagonal) **surrounds** the region of interest, which keeps the TRE well under 0.5 mm.
:::

---

## Papers & further reading

- **B. K. P. Horn — "Closed-form solution of absolute orientation using unit quaternions,"** *Journal of the Optical Society of America A* 4(4):629–642, 1987.
- **K. S. Arun, T. S. Huang, S. D. Blostein — "Least-squares fitting of two 3-D point sets,"** *IEEE TPAMI* 9(5):698–700, 1987.
- **S. Umeyama — "Least-squares estimation of transformation parameters between two point patterns,"** *IEEE TPAMI* 13(4):376–380, 1991. The reflection-safe SVD solution, with scale.
- **W. Kabsch — "A solution for the best rotation to relate two sets of vectors,"** *Acta Crystallographica A* 32:922–923, 1976.
- **J. M. Fitzpatrick, J. B. West, C. R. Maurer — "Predicting error in rigid-body point-based registration,"** *IEEE Trans. Medical Imaging* 17(5):694–702, 1998.
- **J. M. Fitzpatrick — "Fiducial registration error and target registration error are uncorrelated,"** *Proc. SPIE Medical Imaging* 7261, 2009.

## External resources

- **Eigen** — `Eigen::umeyama()` (Geometry module) implements the Umeyama solution directly.
- **Open3D** (open3d.org) — `TransformationEstimationPointToPoint` (the same closed form, used in its ICP).
- **Point Cloud Library** (pointclouds.org) — `TransformationEstimationSVD` documentation.
