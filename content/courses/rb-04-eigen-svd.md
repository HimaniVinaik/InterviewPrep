# Level 4 · Eigenvalues, SVD & PCA

> **Key idea:** Most matrices have special directions that they only stretch, never turn. These are the **eigenvectors**, and the stretch factors are the **eigenvalues**. For a cloud of points, the eigenvectors of its covariance matrix are its **principal axes**: the long direction of a bone, or the normal of a flat patch. The **singular value decomposition (SVD)** generalises this to any matrix: every linear map is a rotation, then an axis-aligned scaling, then another rotation. These two tools power plane fitting, principal-axis frames, statistical shape models (Level 12) and closed-form registration (Level 9).

**What you'll learn**
- Eigenvalues and eigenvectors: definition, a hand calculation, and the special (excellent) case of symmetric matrices.
- Power iteration, the simplest way to compute a dominant eigenvector.
- Covariance and PCA: principal axes, explained variance, and planarity/linearity tests.
- The SVD: geometric meaning, its relation to eigenvalues, rank, pseudo-inverse, condition number and low-rank approximation.
- Best-fit lines and planes by minimising perpendicular distances.

**Where this shows up:** the principal-axis bone frame and the best-fit plane through probed points (Level 8); detecting degenerate point sets before registration (Level 10); the SVD step of Kabsch/Umeyama (Level 9); shape modes (Level 12).

---

## 1. Eigenvalues and eigenvectors

`A v = λ v` with `v ≠ 0`: applying `A` to `v` only scales it, by λ.

### Hand calculation (2×2)

`A = [2 1; 1 2]`. The eigenvalues solve `det(A − λI) = 0`:

```text
(2 − λ)² − 1 = 0   →   λ = 3 or λ = 1
λ = 3:  (A − 3I)v = 0 → [−1 1; 1 −1]v = 0 → v = (1, 1)/√2
λ = 1:  (A − I)v = 0  → [1 1; 1 1]v = 0   → v = (1, −1)/√2
```

`A` stretches the diagonal direction by 3 and the anti-diagonal by 1. The eigenvectors are **orthogonal**, which is always the case for a symmetric matrix.

### The spectral theorem (symmetric matrices)

If `A = Aᵀ`, then all eigenvalues are real, the eigenvectors can be chosen **orthonormal**, and `A = Q Λ Qᵀ` with `Q` orthogonal and `Λ` diagonal. Covariance matrices, `AᵀA`, Hessians and kernel matrices are all symmetric. Use a symmetric eigensolver (`Eigen::SelfAdjointEigenSolver`): it is faster, more accurate, and returns eigenvalues sorted in increasing order.

Useful identities: `trace A = Σλᵢ` and `det A = Πλᵢ`.

### Power iteration

Repeatedly multiply a random vector by `A` and normalise. The component along the largest-|λ| eigenvector grows fastest. It converges at a rate `|λ₂/λ₁|` per step, slowly if the top two eigenvalues are close. The eigenvalue estimate is the **Rayleigh quotient** `λ ≈ vᵀAv / vᵀv`.

---

## 2. Covariance and PCA

For points `pᵢ` (i = 1..n) with centroid `p̄ = (1/n) Σ pᵢ`:

```text
C = (1/n) Σᵢ (pᵢ − p̄)(pᵢ − p̄)ᵀ          (3×3, symmetric, positive semi-definite)
```

- `C`'s eigenvectors are the **principal axes**. The eigenvalue `λᵢ` is the **variance** of the points along axis `i`.
- The largest eigenvector is the direction of greatest spread (a long bone's shaft). The smallest is the direction of least spread, which for a flat patch is its **normal**.
- **Explained variance** of axis `i` = `λᵢ / Σλ`.

### Shape descriptors from eigenvalues (sorted λ₁ ≥ λ₂ ≥ λ₃)

| Shape of the cloud | Eigenvalue pattern | Test |
|---|---|---|
| line-like | λ₁ ≫ λ₂ ≈ λ₃ | linearity `(λ₁ − λ₂)/λ₁ ≈ 1` |
| plane-like | λ₁ ≈ λ₂ ≫ λ₃ | planarity `(λ₂ − λ₃)/λ₁` large |
| blob | λ₁ ≈ λ₂ ≈ λ₃ | sphericity `λ₃/λ₁ ≈ 1` |

> **Tip:** Before running registration on probed points, check that they aren't all collinear or coplanar. If `λ₃/λ₁` is tiny, rotation about some axis is unconstrained (Level 10 calls this degeneracy). Tell the user to collect more widely spread points.

### Sign ambiguity

Eigenvectors are only defined up to sign: `v` and `−v` are equally valid. When you build a frame from PCA axes, **fix the signs with anatomy or a reference direction**. For example, make the long axis point from knee to hip: `if (v.dot(hip − knee) < 0) v = −v`. Then make the frame right-handed (`z = x × y`).

---

## 3. The singular value decomposition

Every `m × n` matrix factors as

```text
A = U Σ Vᵀ
U: m×m orthogonal (output directions)    Σ: m×n diagonal, σ₁ ≥ σ₂ ≥ … ≥ 0    V: n×n orthogonal (input directions)
```

**Geometry:** `Vᵀ` rotates the input, `Σ` scales each axis by σᵢ, and `U` rotates the result. The unit sphere maps to an ellipsoid with semi-axes σᵢ along the columns of `U`.

| Fact | Consequence |
|---|---|
| `AᵀA = V Σ² Vᵀ` | the singular values are square roots of the eigenvalues of `AᵀA` |
| rank = number of σᵢ > tolerance | robust rank estimate |
| `κ(A) = σ₁/σₙ` | the condition number (Level 2) |
| `A⁺ = V Σ⁺ Uᵀ` (invert the non-zero σ) | pseudo-inverse: the minimum-norm least-squares solution |
| Keep the top k terms `Σᵢ σᵢ uᵢ vᵢᵀ` | best rank-k approximation (Eckart–Young) |
| `min_{‖x‖=1} ‖Ax‖` is attained at `x = vₙ` | **homogeneous least squares**: plane fitting, null vectors |

### Best-fit plane and line (orthogonal distances)

Centre the points, `X = [p₁ − p̄; …; pₙ − p̄]` (n×3), and take the SVD of X:
- **Plane normal** = the right singular vector with the **smallest** σ (= the smallest eigenvector of the covariance). The plane passes through `p̄`.
- **Line direction** = the right singular vector with the **largest** σ. The line passes through `p̄`.
- **RMS of the perpendicular distances** to the plane = `σ₃/√n`.

This is the total least-squares fit. Unlike `z = ax + by + c` (Level 3), it treats all axes equally and works for vertical planes.

```cpp
#include <Eigen/Dense>
#include <cmath>
#include <cstdio>
#include <random>
#include <vector>

using Eigen::Matrix3d;
using Eigen::MatrixXd;
using Eigen::Vector3d;

// Power iteration for the dominant eigenvector of a symmetric matrix.
Vector3d powerIteration(const Matrix3d& A, int iters, double& lambda) {
    Vector3d v(1, 0.3, -0.2);
    for (int i = 0; i < iters; ++i) {
        v = (A * v).normalized();
    }
    lambda = v.dot(A * v);                                  // Rayleigh quotient
    return v;
}

struct PlaneFit {
    Vector3d centroid, normal;
    double rms;
};

PlaneFit fitPlane(const std::vector<Vector3d>& pts) {
    Vector3d c = Vector3d::Zero();
    for (const auto& p : pts) {
        c += p;
    }
    c /= static_cast<double>(pts.size());
    MatrixXd X(pts.size(), 3);
    for (std::size_t i = 0; i < pts.size(); ++i) {
        X.row(static_cast<Eigen::Index>(i)) = (pts[i] - c).transpose();
    }
    Eigen::JacobiSVD<MatrixXd> svd(X, Eigen::ComputeThinV);
    Vector3d n = svd.matrixV().col(2);                      // smallest singular value
    double rms = svd.singularValues()(2) / std::sqrt(static_cast<double>(pts.size()));
    return {c, n, rms};
}

int main() {
    // 1. Hand example: eigen-decomposition of [2 1; 1 2] (embedded in 3x3 with a third eigenvalue 0.5).
    Matrix3d A;
    A << 2, 1, 0,
         1, 2, 0,
         0, 0, 0.5;
    Eigen::SelfAdjointEigenSolver<Matrix3d> es(A);
    std::printf("eigenvalues (ascending): %.3f %.3f %.3f\n", es.eigenvalues()(0), es.eigenvalues()(1), es.eigenvalues()(2));
    double lam;
    Vector3d v = powerIteration(A, 60, lam);
    std::printf("power iteration: lambda=%.6f v=(%.4f, %.4f, %.4f)\n", lam, v(0), v(1), v(2));

    // 2. PCA of an elongated, noisy cloud along direction (1, 2, 2)/3.
    std::mt19937 rng(11);
    std::normal_distribution<double> along(0, 40), across(0, 3);
    Vector3d dir = Vector3d(1, 2, 2).normalized();
    Vector3d side1 = dir.unitOrthogonal(), side2 = dir.cross(side1);
    std::vector<Vector3d> cloud;
    for (int i = 0; i < 500; ++i) {
        cloud.push_back(Vector3d(5, -2, 30) + along(rng) * dir + across(rng) * side1 + across(rng) * side2);
    }
    Vector3d mean = Vector3d::Zero();
    for (const auto& p : cloud) {
        mean += p;
    }
    mean /= cloud.size();
    Matrix3d C = Matrix3d::Zero();
    for (const auto& p : cloud) {
        C += (p - mean) * (p - mean).transpose();
    }
    C /= cloud.size();
    Eigen::SelfAdjointEigenSolver<Matrix3d> pca(C);
    Vector3d axis = pca.eigenvectors().col(2);              // largest eigenvalue
    if (axis.dot(dir) < 0) {
        axis = -axis;                                       // fix the sign ambiguity
    }
    Eigen::Vector3d l = pca.eigenvalues();
    std::printf("PCA axis=(%.3f, %.3f, %.3f) truth=(%.3f, %.3f, %.3f), explained=%.1f%%, linearity=%.3f\n",
                axis(0), axis(1), axis(2), dir(0), dir(1), dir(2), 100 * l(2) / l.sum(), (l(2) - l(1)) / l(2));

    // 3. Best-fit plane through noisy points on the tilted plane x + y + z = 10.
    std::uniform_real_distribution<double> u(-20, 20);
    std::normal_distribution<double> nz(0, 0.1);
    Vector3d trueN = Vector3d(1, 1, 1).normalized();
    std::vector<Vector3d> patch;
    for (int i = 0; i < 200; ++i) {
        double a = u(rng), b = u(rng);
        Vector3d onPlane = Vector3d(10, 0, 0) + a * Vector3d(1, -1, 0).normalized() + b * Vector3d(1, 1, -2).normalized();
        patch.push_back(onPlane + nz(rng) * trueN);
    }
    PlaneFit f = fitPlane(patch);
    std::printf("plane normal=(%.4f, %.4f, %.4f) (|n.truth|=%.6f), RMS=%.3f mm\n",
                f.normal(0), f.normal(1), f.normal(2), std::abs(f.normal.dot(trueN)), f.rms);

    // 4. SVD facts: singular values vs eigenvalues of M^T M, pseudo-inverse.
    Eigen::Matrix<double, 3, 2> M;
    M << 1, 0,
         0, 2,
         0, 0;
    Eigen::JacobiSVD<Eigen::Matrix<double, 3, 2>> s(M, Eigen::ComputeFullU | Eigen::ComputeFullV);
    Eigen::Matrix<double, 2, 3> Mplus = s.solve(Eigen::Matrix3d::Identity());
    std::printf("sigma = (%.1f, %.1f); pinv(M)*M =\n[%.1f %.1f; %.1f %.1f]\n",
                s.singularValues()(0), s.singularValues()(1), (Mplus * M)(0, 0), (Mplus * M)(0, 1), (Mplus * M)(1, 0), (Mplus * M)(1, 1));
    return 0;
}
```

---

## 4. Low-rank approximation: the idea behind shape models

`A ≈ Σᵢ₌₁ᵏ σᵢ uᵢ vᵢᵀ` keeps the k most important patterns. Stack many bone shapes as rows of a matrix (each shape = all vertex coordinates flattened), subtract the mean, and take the SVD. Then a handful of components describe most of the variation in shape. That is a **statistical shape model**, the subject of Level 12. The fraction of variance kept by k components is `Σᵢ≤ₖ σᵢ² / Σ σᵢ²`.

## 5. Common mistakes

| Mistake | Effect | Fix |
|---|---|---|
| Forgetting to centre the points | the "principal axis" points at the centroid from the origin | subtract the mean first |
| Assuming a fixed sort order | wrong axis chosen | `SelfAdjointEigenSolver` sorts ascending; `JacobiSVD` sorts descending |
| Ignoring the sign ambiguity | the frame flips between runs | orient with a reference direction, then enforce right-handedness |
| General eigensolver on a symmetric matrix | complex output, slower | `SelfAdjointEigenSolver` |
| Fitting a vertical plane with `z = ax + by + c` | huge or unstable coefficients | total least squares via the SVD |

---

## Quiz

:::quiz Eigenvalues, SVD and PCA
? What are the eigenvalues of `[2 1; 1 2]`?
- [ ] 2 and 2
- [x] 3 and 1
- [ ] 2 and 1
- [ ] 4 and 0
> `(2 − λ)² − 1 = 0` gives `λ = 3, 1`. Their sum is 4 (the trace) and their product 3 (the determinant).

? A symmetric matrix always has:
- [ ] complex eigenvalues
- [x] real eigenvalues and orthogonal eigenvectors
- [ ] a zero eigenvalue
> That's the spectral theorem: `A = QΛQᵀ` with `Q` orthogonal.

? For a flat patch of probed points, which covariance eigenvector is the patch's normal?
- [x] the one with the smallest eigenvalue
- [ ] the one with the largest eigenvalue
- [ ] the average of all three
> The points vary least across the patch, so the smallest-variance direction is the normal.

? How quickly does power iteration converge?
- [ ] it always takes 3 steps for a 3×3 matrix
- [x] the error shrinks by about `|λ₂/λ₁|` per step
- [ ] it converges to the smallest eigenvalue
> The second-largest component decays relative to the largest by that ratio each iteration.

? In `A = UΣVᵀ`, the singular values of A are:
- [ ] the eigenvalues of A
- [x] the square roots of the eigenvalues of `AᵀA`
- [ ] the diagonal of A
> `AᵀA = VΣ²Vᵀ`.

? You compute a PCA axis for a bone and it sometimes points proximally and sometimes distally. Why?
- [ ] The SVD is non-deterministic
- [x] Eigenvectors are only defined up to sign; you must orient them with a reference direction
- [ ] The points are not centred
> `v` and `−v` are both eigenvectors. Fix the sign with a dot product against a known direction.

? The eigenvalues of a point cloud's covariance are 900, 880 and 0.04. What shape is it?
- [ ] line-like
- [x] plane-like
- [ ] spherical
> Two large, similar eigenvalues and one tiny one: a flat patch.
:::

---

## Practice

1. Compute the eigenvalues and eigenvectors of `[4 0; 0 1]` and `[3 2; 2 0]` by hand.
2. For the points `(0,0,0), (2,0,0), (0,2,0), (2,2,0)`, compute the centroid and covariance by hand. What are the principal axes and the normal?
3. Use `fitPlane` from §3 on points sampled from the **vertical** plane `x = 5`. Then try the `z = ax + by + c` fit from Level 3 on the same points, and explain the difference.
4. Generate points on a line segment plus small noise, and compute the three eigenvalues. Add more and more noise across the line, and plot (or print) how the linearity score changes.

:::details Show solution
1. `[4 0; 0 1]`: λ = 4 with e₁ and λ = 1 with e₂ (a diagonal matrix's eigenvectors are the axes). `[3 2; 2 0]`: `λ² − 3λ − 4 = 0` gives λ = 4 with `(2, 1)/√5` and λ = −1 with `(1, −2)/√5`.
2. The centroid is `(1, 1, 0)`. The centred points are `(±1, ±1, 0)`, so `C = (1/4)·diag(4, 4, 0) = diag(1, 1, 0)`. The principal axes are x and y (variance 1 each), and the normal is z (variance 0).
3. and 4.:
```cpp
#include <Eigen/Dense>
#include <cassert>
#include <cmath>
#include <cstdio>
#include <random>
#include <vector>

using Eigen::Vector3d;

int main() {
    std::mt19937 rng(5);
    std::uniform_real_distribution<double> u(-10, 10);
    // 3. Vertical plane x = 5.
    std::vector<Vector3d> pts;
    for (int i = 0; i < 100; ++i) {
        pts.emplace_back(5.0, u(rng), u(rng));
    }
    Vector3d c = Vector3d::Zero();
    for (const auto& p : pts) {
        c += p;
    }
    c /= pts.size();
    Eigen::MatrixXd X(pts.size(), 3);
    for (std::size_t i = 0; i < pts.size(); ++i) {
        X.row(static_cast<Eigen::Index>(i)) = (pts[i] - c).transpose();
    }
    Eigen::JacobiSVD<Eigen::MatrixXd> svd(X, Eigen::ComputeThinV);
    Vector3d n = svd.matrixV().col(2);
    std::printf("3. SVD normal = (%.3f, %.3f, %.3f)\n", n(0), n(1), n(2));
    assert(std::abs(std::abs(n(0)) - 1.0) < 1e-9);
    Eigen::MatrixXd A(pts.size(), 3);
    Eigen::VectorXd b(pts.size());
    for (std::size_t i = 0; i < pts.size(); ++i) {
        A.row(static_cast<Eigen::Index>(i)) << pts[i](0), pts[i](1), 1.0;
        b(static_cast<Eigen::Index>(i)) = pts[i](2);
    }
    Eigen::JacobiSVD<Eigen::MatrixXd> sA(A);
    std::printf("   z=ax+by+c design matrix: rank %ld of 3 (x column is constant = 5 * ones)\n",
                static_cast<long>(sA.rank()));

    // 4. Linearity vs across-line noise.
    std::normal_distribution<double> g(0, 1);
    for (double s : {0.1, 1.0, 5.0, 20.0}) {
        Eigen::Matrix3d C = Eigen::Matrix3d::Zero();
        std::vector<Vector3d> L;
        for (int i = 0; i < 400; ++i) {
            L.push_back(Vector3d(u(rng) * 5, s * g(rng), s * g(rng)));
        }
        Vector3d m = Vector3d::Zero();
        for (const auto& p : L) {
            m += p;
        }
        m /= L.size();
        for (const auto& p : L) {
            C += (p - m) * (p - m).transpose();
        }
        Eigen::Vector3d l = Eigen::SelfAdjointEigenSolver<Eigen::Matrix3d>(C / L.size()).eigenvalues();
        std::printf("4. noise %5.1f -> linearity %.3f\n", s, (l(2) - l(1)) / l(2));
    }
    return 0;
}
```
   In exercise 3, `z = ax + by + c` fails: every `x` is 5, so the x column is a multiple of the ones column and the design matrix is rank-deficient. The plane `x = 5` can't be written as a function `z(x, y)` at all. The SVD fit treats all axes equally and finds the normal `(±1, 0, 0)`.
:::

---

## Papers & further reading

- **K. Pearson — "On lines and planes of closest fit to systems of points in space,"** *Philosophical Magazine* 2(11), 1901. The original PCA / orthogonal-regression paper.
- **C. Eckart, G. Young — "The approximation of one matrix by another of lower rank,"** *Psychometrika* 1(3), 1936. The best low-rank approximation theorem.
- **G. H. Golub, C. Reinsch — "Singular value decomposition and least squares solutions,"** *Numerische Mathematik* 14(5), 1970. The classic SVD algorithm.
- **I. T. Jolliffe — *Principal Component Analysis*** (2nd ed., Springer, 2002).

## External resources

- **3Blue1Brown — *Essence of Linear Algebra*,** chapter 14 ("Eigenvectors and eigenvalues").
- **MIT 18.06 (Strang),** lectures 21–22 (eigenvalues, diagonalisation) and 29 (SVD).
- **Eigen** — the `SelfAdjointEigenSolver`, `JacobiSVD` and `BDCSVD` class references.
