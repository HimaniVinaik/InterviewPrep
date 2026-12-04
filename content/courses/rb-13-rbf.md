# Level 13 · RBF Interpolation & Mesh Deformation

> **Key idea:** After rigid registration and a shape-model fit, the model is close to the patient's bone but not exact. Small local differences remain. A **radial basis function (RBF)** deformation fixes them. At a set of control points we know how far the surface must move. RBFs build a smooth displacement field through those points, a weighted sum of "bumps" centred on each control point plus an affine part, and apply it to every vertex of the mesh. Choosing the **kernel** (global Gaussian vs compactly supported Wendland), its **width**, and the **regularisation** decides whether the result is faithful, smooth and numerically stable.

**What you'll learn**
- Scattered-data interpolation, and the RBF form `f(x) = Σ wᵢ φ(‖x − cᵢ‖) + affine(x)`.
- The **saddle-point system** `[K P; Pᵀ 0]`, why the polynomial tail matters, and solving x, y, z with one factorisation.
- Kernels: Gaussian, polyharmonic/thin-plate, and Wendland C⁶ (compact support); positive definiteness and sparsity.
- Conditioning vs kernel width, and **regularisation** (smoothing instead of interpolation).
- Deforming meshes: displacement fields, recomputing normals, offsetting along normals (inflate/deflate), Laplacian and curvature smoothing.
- Validation: exactness, leave-one-out error, and detecting **folds** with the Jacobian determinant.

**Where this shows up:** final non-rigid refinement of the bone model to dense probed points; compensating for probe-tip radius; smoothing artefacts between probed patches.

---

## 1. RBF interpolation

Given control points `cᵢ` (i = 1..n) with values `fᵢ`, find a smooth `f` with `f(cᵢ) = fᵢ`:

```text
f(x) = Σᵢ wᵢ φ(‖x − cᵢ‖) + a₀ + a₁x + a₂y + a₃z
```

Requiring interpolation, plus the side conditions `Σ wᵢ = 0` and `Σ wᵢ cᵢ = 0` (the RBF part carries no affine component), gives a **saddle-point system**:

```text
[ K + λI   P ] [ w ]   [ f ]          K_ij = φ(‖cᵢ − cⱼ‖)        (n × n)
[ Pᵀ       0 ] [ a ] = [ 0 ]          P = rows [1  xᵢ  yᵢ  zᵢ]   (n × 4)
```

- **λ = 0** interpolates exactly. **λ > 0** (Tikhonov) lets `f` miss noisy values slightly in exchange for smoothness (§3).
- **The polynomial tail** reproduces affine motions *exactly*: if every control point is displaced by the same affine map, then `w = 0` and the affine part captures it. That matters when the residual misalignment is partly a small global shift or rotation. For conditionally positive definite kernels (thin-plate, polyharmonic), the tail is also required for a unique solution.
- **For displacements**, solve three systems (x, y and z displacements) with the **same** matrix. Factorise once and back-substitute three times.

---

## 2. Kernels

| Kernel φ(r) | Support | Definiteness | Character |
|---|---|---|---|
| Gaussian `exp(−r²/(2σ²))` | global | positive definite | very smooth; σ sets the range of influence; ill-conditioned when σ ≫ spacing |
| Polyharmonic `r` (3D biharmonic), `r³` | global | conditionally PD (needs the tail) | minimal-bending interpolation, no width to tune; dense |
| Thin-plate `r² log r` (2D) | global | conditionally PD | classic 2D warping (Bookstein) |
| **Wendland C⁶** `(1 − r̃)₊⁸ (32r̃³ + 25r̃² + 8r̃ + 1)`, `r̃ = r/ρ` | compact (r < ρ) | positive definite in ≤ 3D | local influence, **sparse** K, six times differentiable |

**Global vs compact support:**
- **Global** kernels (Gaussian with a large σ) spread each correction smoothly over the whole surface. That suits **sparse** data, where you want a few probes to shape broad regions.
- **Compact** kernels (Wendland with support radius ρ) affect only a neighbourhood. That suits **dense** data, where you want local corrections and efficiency. With n = 5000 control points, K is sparse: most pairs are farther apart than ρ.

The choice mirrors the data. Sparse probing pairs with a global, smooth kernel. Dense surface data (say, from imaging) pairs with a compact kernel.

---

## 3. Conditioning and regularisation

As the Gaussian's σ grows relative to the control-point spacing, the columns of K become nearly identical: the condition number explodes and the weights become huge and alternating (the "flat limit" problem). There is a genuine trade-off, sometimes called the **uncertainty principle** of RBFs (Schaback). For exact, smooth data, a wider kernel is often *more accurate*, right up to the point where rounding error destroys the solve. With noisy data, the wide, unregularised fit amplifies the noise badly. Remedies:

- Keep σ (or ρ) at a few times the typical spacing, no more.
- Add `λI`: this lifts the smallest eigenvalues, improves κ, and turns interpolation into **approximation**, which is right anyway when the control values are noisy (probed points have about 0.2–0.5 mm of noise).
- Remove near-duplicate control points (two probes 0.01 mm apart with different values give a near-singular K).
- Use a stable solver (LDLT/LU on the saddle matrix, which is symmetric indefinite).

```cpp
#include <Eigen/Dense>
#include <cmath>
#include <cstdio>
#include <functional>
#include <random>
#include <vector>

using Eigen::MatrixXd;
using Eigen::Vector2d;
using Eigen::VectorXd;

using Kernel = std::function<double(double)>;

struct Rbf {
    std::vector<Vector2d> c;
    Kernel phi;
    VectorXd w, a;                                    // weights + affine (a0 + a1 x + a2 y)
    double eval(const Vector2d& x) const {
        double s = a(0) + a(1) * x.x() + a(2) * x.y();
        for (std::size_t i = 0; i < c.size(); ++i) {
            s += w(static_cast<Eigen::Index>(i)) * phi((x - c[i]).norm());
        }
        return s;
    }
};

// Solve the saddle-point system; also returns the condition number of K + lambda I.
Rbf fitRbf(const std::vector<Vector2d>& c, const VectorXd& f, Kernel phi, double lambda, double* condK = nullptr) {
    const int n = static_cast<int>(c.size());
    MatrixXd M = MatrixXd::Zero(n + 3, n + 3);
    for (int i = 0; i < n; ++i) {
        for (int j = 0; j < n; ++j) {
            M(i, j) = phi((c[i] - c[j]).norm());
        }
        M(i, i) += lambda;
        M(i, n) = M(n, i) = 1;
        M(i, n + 1) = M(n + 1, i) = c[i].x();
        M(i, n + 2) = M(n + 2, i) = c[i].y();
    }
    if (condK) {
        Eigen::JacobiSVD<MatrixXd> svd(M.topLeftCorner(n, n));
        *condK = svd.singularValues()(0) / svd.singularValues()(n - 1);
    }
    VectorXd rhs = VectorXd::Zero(n + 3);
    rhs.head(n) = f;
    VectorXd sol = M.fullPivLu().solve(rhs);         // symmetric indefinite: use a pivoting solver
    return {c, phi, sol.head(n), sol.tail(3)};
}

int main() {
    std::mt19937 rng(8);
    std::uniform_real_distribution<double> u(0, 100);
    auto truth = [](const Vector2d& p) { return 2 * std::sin(p.x() / 15) * std::cos(p.y() / 20) + 0.01 * p.x(); };
    std::vector<Vector2d> ctrl;
    VectorXd f(40);
    for (int i = 0; i < 40; ++i) {
        ctrl.emplace_back(u(rng), u(rng));
        f(i) = truth(ctrl.back());
    }
    // Held-out evaluation grid.
    auto testError = [&](const Rbf& r) {
        double s = 0;
        int k = 0;
        for (double x = 5; x < 100; x += 10) {
            for (double y = 5; y < 100; y += 10) {
                s += std::pow(r.eval({x, y}) - truth({x, y}), 2);
                ++k;
            }
        }
        return std::sqrt(s / k);
    };

    for (double sigma : {5.0, 15.0, 40.0}) {
        Kernel g = [sigma](double r) { return std::exp(-r * r / (2 * sigma * sigma)); };
        double kappa = 0;
        Rbf r = fitRbf(ctrl, f, g, 0.0, &kappa);
        std::printf("Gaussian sigma=%4.0f: cond(K)=%.1e, max|w|=%.1e, held-out RMS %.3f\n", sigma, kappa, r.w.cwiseAbs().maxCoeff(), testError(r));
    }
    for (double rho : {25.0, 50.0}) {
        Kernel wd = [rho](double r) {
            double t = r / rho;
            return t >= 1 ? 0.0 : std::pow(1 - t, 8) * (32 * t * t * t + 25 * t * t + 8 * t + 1);
        };
        double kappa = 0;
        Rbf r = fitRbf(ctrl, f, wd, 0.0, &kappa);
        int nonzero = 0;
        for (const auto& a : ctrl) {
            for (const auto& b : ctrl) {
                nonzero += (a - b).norm() < rho;
            }
        }
        std::printf("Wendland rho=%3.0f : cond(K)=%.1e, K density %.0f%%, held-out RMS %.3f\n", rho, kappa,
                    100.0 * nonzero / (ctrl.size() * ctrl.size()), testError(r));
    }

    // Affine reproduction: if all values come from an affine function, w = 0 and the tail takes it all.
    VectorXd fa(40);
    for (int i = 0; i < 40; ++i) {
        fa(i) = 3 + 0.5 * ctrl[i].x() - 0.2 * ctrl[i].y();
    }
    Rbf ra = fitRbf(ctrl, fa, [](double r) { return std::exp(-r * r / 450.0); }, 0.0);
    std::printf("affine data: max|w| = %.1e, a = (%.3f, %.3f, %.3f)\n", ra.w.cwiseAbs().maxCoeff(), ra.a(0), ra.a(1), ra.a(2));

    // Regularisation with noisy values: exact interpolation vs smoothing.
    std::normal_distribution<double> noise(0, 0.3);
    VectorXd fn = f;
    for (int i = 0; i < 40; ++i) {
        fn(i) += noise(rng);
    }
    Kernel g15 = [](double r) { return std::exp(-r * r / (2 * 15.0 * 15.0)); };
    for (double lambda : {0.0, 0.05, 0.5}) {
        std::printf("noisy data, lambda=%.2f: held-out RMS %.3f\n", lambda, testError(fitRbf(ctrl, fn, g15, lambda)));
    }
    return 0;
}
```

**Reading the output.** On this exact, smooth test function the widest Gaussian (σ = 40) has the smallest held-out error, 0.024. But look at the price: condition number 3.8×10¹⁰ and weights of about 6×10⁴, a solution balanced on a knife edge. As soon as the values carry 0.3 mm of noise, exact interpolation (λ = 0) with the moderate σ = 15 already gives a held-out error of 1.66, and λ = 0.05 brings it down to 0.33. Wendland with ρ = 25 (barely wider than the 16 mm average spacing) is too local to fill the gaps. ρ = 50 is much better and still sparse (52% non-zeros). The affine test confirms the tail: all RBF weights are at rounding level (2×10⁻¹¹) and the affine coefficients are recovered exactly.

---

## 4. Deforming a mesh

**Displacement field.** For each control point, the target is where that point *should* be (e.g. the probed point), and the source is its current location (e.g. its closest point on the model surface). The displacement is `dᵢ = targetᵢ − sourceᵢ`. Fit three RBFs (for the x, y and z components of d) at the **source** locations, and move every vertex: `v' = v + d(v)`.

**After deforming:**
1. **Recompute normals.** A face normal is `(v₁ − v₀) × (v₂ − v₀)`. A vertex normal is the sum of its adjacent face normals (area-weighted, because the cross product's length is twice the area), then normalised.
2. **Offset along normals** where needed. A ball-tipped probe of radius r records its **ball centre**, which lies `r` *outside* the surface. Inflate the model by r (`v' = v + r n`) before fitting probe centres, then deflate by r afterwards. Equivalently, offset the probed points inwards along the model normals.
3. **Smooth** to remove bumps between probed patches. **Laplacian (umbrella) smoothing** moves each vertex towards the average of its neighbours: `v ← v + α(mean(neighbours) − v)`. Repeated, it shrinks the mesh. **Taubin λ|μ smoothing** alternates a positive and a negative step to avoid shrinkage. Curvature-based smoothing (mean-curvature flow) targets bumps more selectively.
4. **Check for folds.** The deformation `x ↦ x + d(x)` must stay invertible. Its Jacobian `J = I + ∇d` must have `det J > 0` everywhere (in practice, at sample points). `det J ≤ 0` means the surface folds through itself. Reduce the deformation, increase the kernel width or λ, or remove outlier control points.

```cpp
#include <Eigen/Dense>
#include <cmath>
#include <cstdio>
#include <vector>

using Eigen::MatrixXd;
using Eigen::Vector3d;
using Eigen::VectorXd;

constexpr double kPi = 3.14159265358979323846;

struct Mesh {
    std::vector<Vector3d> v;
    std::vector<std::array<int, 3>> f;
};

// UV sphere of radius R.
Mesh sphere(double R, int nu, int nv) {
    Mesh m;
    for (int i = 0; i <= nu; ++i) {
        for (int j = 0; j < nv; ++j) {
            double th = kPi * i / nu, ph = 2 * kPi * j / nv;
            m.v.emplace_back(R * std::sin(th) * std::cos(ph), R * std::sin(th) * std::sin(ph), R * std::cos(th));
        }
    }
    for (int i = 0; i < nu; ++i) {
        for (int j = 0; j < nv; ++j) {
            int a = i * nv + j, b = i * nv + (j + 1) % nv, c = (i + 1) * nv + j, d = (i + 1) * nv + (j + 1) % nv;
            m.f.push_back({a, c, b});
            m.f.push_back({b, c, d});
        }
    }
    return m;
}

std::vector<Vector3d> vertexNormals(const Mesh& m) {
    std::vector<Vector3d> n(m.v.size(), Vector3d::Zero());
    for (const auto& t : m.f) {
        Vector3d fn = (m.v[t[1]] - m.v[t[0]]).cross(m.v[t[2]] - m.v[t[0]]);     // length = 2 * area
        for (int k : t) {
            n[k] += fn;
        }
    }
    for (auto& x : n) {
        if (x.norm() > 1e-12) {
            x.normalize();
        }
    }
    return n;
}

int main() {
    Mesh m = sphere(30, 24, 48);
    // Control points: 30 source points on the sphere; targets push a local "bump" outwards by up to 3 mm.
    std::vector<Vector3d> src, dsp;
    for (int k = 0; k < 30; ++k) {
        double th = 0.3 + 2.5 * k / 29, ph = 2.4 * k;
        Vector3d p(30 * std::sin(th) * std::cos(ph), 30 * std::sin(th) * std::sin(ph), 30 * std::cos(th));
        double bump = 3 * std::exp(-std::pow(std::acos(p.normalized().z()) - 1.2, 2) / 0.1);
        src.push_back(p);
        dsp.push_back(bump * p.normalized());
    }
    // Wendland C6 RBF + affine tail, three right-hand sides, one factorisation.
    const double rho = 25;
    auto phi = [rho](double r) { double t = r / rho; return t >= 1 ? 0.0 : std::pow(1 - t, 8) * (32 * t * t * t + 25 * t * t + 8 * t + 1); };
    const int n = static_cast<int>(src.size());
    MatrixXd M = MatrixXd::Zero(n + 4, n + 4);
    MatrixXd rhs = MatrixXd::Zero(n + 4, 3);
    for (int i = 0; i < n; ++i) {
        for (int j = 0; j < n; ++j) {
            M(i, j) = phi((src[i] - src[j]).norm());
        }
        M(i, i) += 1e-6;                                              // tiny regularisation
        M(i, n) = M(n, i) = 1;
        for (int k = 0; k < 3; ++k) {
            M(i, n + 1 + k) = M(n + 1 + k, i) = src[i](k);
        }
        rhs.row(i) = dsp[i].transpose();
    }
    Eigen::FullPivLU<MatrixXd> lu(M);
    MatrixXd sol = lu.solve(rhs);                                      // n weights + 4 affine terms, for x, y, z
    auto disp = [&](const Vector3d& x) -> Vector3d {
        Vector3d d = sol.row(n).transpose();
        for (int k = 0; k < 3; ++k) {
            d += x(k) * sol.row(n + 1 + k).transpose();
        }
        for (int i = 0; i < n; ++i) {
            d += phi((x - src[i]).norm()) * sol.row(i).transpose();
        }
        return d;
    };
    double interpErr = 0;
    for (int i = 0; i < n; ++i) {
        interpErr = std::max(interpErr, (disp(src[i]) - dsp[i]).norm());
    }
    // Fold check: det(I + grad d) by central differences at every vertex.
    double minDet = 1e9;
    for (const auto& v : m.v) {
        Eigen::Matrix3d J;
        for (int k = 0; k < 3; ++k) {
            Vector3d h = Vector3d::Zero();
            h(k) = 1e-4;
            J.col(k) = (disp(v + h) - disp(v - h)) / 2e-4;
        }
        minDet = std::min(minDet, (Eigen::Matrix3d::Identity() + J).determinant());
    }
    Mesh def = m;
    for (auto& v : def.v) {
        v = v + disp(v);
    }
    auto nrm = vertexNormals(def);
    // Deflate by a 1.5 mm "probe radius" along the new normals.
    Mesh deflated = def;
    for (std::size_t i = 0; i < def.v.size(); ++i) {
        deflated.v[i] = def.v[i] - 1.5 * nrm[i];
    }
    double maxR = 0, minR = 1e9;
    for (const auto& v : def.v) {
        maxR = std::max(maxR, v.norm());
        minR = std::min(minR, v.norm());
    }
    std::printf("max error at control points %.2e mm; min det(J) = %.3f -> %s\n", interpErr, minDet,
                minDet > 0.1 ? "no folds" : "FOLDS: reject this deformation");
    std::printf("deformed radius range %.2f..%.2f mm; after 1.5 mm deflation: %.2f..%.2f mm\n", minR, maxR,
                [&] { double r = 1e9; for (auto& v : deflated.v) { r = std::min(r, v.norm()); } return r; }(),
                [&] { double r = 0; for (auto& v : deflated.v) { r = std::max(r, v.norm()); } return r; }());
    return 0;
}
```

---

## 5. Validation checklist

| Check | How | Pass criterion |
|---|---|---|
| Exactness | residual at the control points (λ = 0) | ≈ 0 (rounding level) |
| Generalisation | leave-one-out, or held-out probe points | close to the noise level |
| Smoothness | max displacement gradient, curvature change | below the anatomical plausibility limits |
| No folds | `det(I + ∇d) > 0` at all vertices | strictly positive, with margin |
| Conditioning | condition number of the saddle matrix | well below `1/ε_machine` |
| Magnitude | max displacement | within what the earlier stages make plausible (a few mm) |

A large required displacement usually means the earlier stages (rigid registration, shape fit) failed. Don't let RBF "fix" a bad registration by bending the bone.

---

## 6. Common mistakes

| Mistake | Effect | Fix |
|---|---|---|
| Gaussian σ much larger than the spacing | huge, oscillating weights; numerical garbage | σ ≈ 2–5× spacing, plus λ |
| Exact interpolation of noisy probes | bumpy surface reproducing the noise | λ > 0, chosen by leave-one-out |
| No polynomial tail | global shifts absorbed poorly; non-unique for polyharmonic kernels | include the affine tail |
| Solving the saddle system with Cholesky | fails: the matrix is indefinite | LU/LDLT with pivoting |
| Forgetting to recompute normals | wrong shading, wrong offsets | recompute after every deformation |
| Repeated Laplacian smoothing | the mesh shrinks | Taubin λ\|μ, or constrain the volume |
| No fold check | self-intersecting surface | `det J` check; reduce the deformation |

---

## Quiz

:::quiz RBF deformation
? What does the affine polynomial tail in an RBF interpolant guarantee?
- [ ] the weights are all positive
- [x] affine motions (shifts, rotations, scaling) of all control points are reproduced exactly, with zero RBF weights
- [ ] the kernel matrix is sparse
> If the data is affine, the tail captures it completely and the side conditions force w = 0.

? Why is the full system `[K P; Pᵀ 0]` called a saddle-point system?
- [x] it is symmetric but indefinite (a zero block), so it needs pivoting solvers rather than Cholesky
- [ ] it is always singular
- [ ] it has a saddle-shaped kernel
> The zero block makes the matrix indefinite: positive and negative eigenvalues.

? What is the main advantage of the Wendland C⁶ kernel over a Gaussian for dense control points?
- [ ] it is smoother everywhere
- [x] compact support: each control point affects only a neighbourhood, so K is sparse and the corrections are local
- [ ] it needs no linear solve
> Beyond the support radius the kernel is exactly zero.

? A Gaussian kernel's σ is made 10× larger than the control-point spacing. What happens?
- [ ] the fit becomes exact and stable
- [x] K becomes severely ill-conditioned, with huge alternating weights
- [ ] the kernel becomes compact
> Columns of K become almost identical: the flat-limit problem.

? Probed points carry about 0.3 mm of noise. What should you do with λ?
- [ ] keep λ = 0 so the surface passes through every probe
- [x] use λ > 0 (chosen by leave-one-out) so the surface approximates rather than reproduces the noise
- [ ] make λ as large as possible
> Exact interpolation of noisy data creates bumps. Too much λ flattens the real detail.

? A ball-tipped probe of radius r records its ball centre. How should the model be adjusted before fitting?
- [ ] shrink the probed points by r towards the origin
- [x] inflate the model surface by r along its normals (then deflate after fitting), or offset the points inwards along the normals
- [ ] nothing, because the radius cancels out
> The recorded centres lie on a surface offset outwards by r.

? The deformation's Jacobian determinant `det(I + ∇d)` is negative at some vertices. What does that mean?
- [ ] the surface was smoothed too much
- [x] the deformation folds the surface through itself there, so it is invalid
- [ ] the normals point inwards, which is fine
> A non-positive determinant means the local mapping is not invertible: a fold.
:::

---

## Practice

1. **By hand.** With two 1D control points `c = {0, 1}`, values `f = {0, 1}`, a Gaussian kernel with σ = 1, and **no** polynomial tail, solve for the weights.
2. Implement **leave-one-out** error for the 2D example in §3 (refit without point i and predict it), and use it to pick λ for the noisy data from `{0, 0.01, 0.05, 0.1, 0.5}`.
3. Add Taubin smoothing (λ = 0.5, μ = −0.53) to the mesh example, and compare the mean radius after 20 iterations with plain Laplacian smoothing.
4. In the §4 example, first make the bump 20 mm high with ρ = 10 and run the fold check. Then instead push two control points (indices 5 and 6, about 39 mm apart) **past each other**: `dsp[5] = 1.5(src[6] − src[5])` and `dsp[6] = 1.5(src[5] − src[6])`. Which case folds, and why?

:::details Show solution
1. `K = [1  e^{−0.5}; e^{−0.5}  1] = [1 0.6065; 0.6065 1]`. Solve `K w = (0, 1)`: `det = 1 − 0.3679 = 0.6321`, so `w = (1/0.6321)(−0.6065, 1) = (−0.9595, 1.582)`. Check: `f(1) = −0.9595 · 0.6065 + 1.582 = 1.0` ✓.
2.–4.:
```cpp
#include <Eigen/Dense>
#include <cmath>
#include <cstdio>
#include <random>
#include <vector>

using Eigen::MatrixXd;
using Eigen::Vector2d;
using Eigen::VectorXd;

// Gaussian RBF + affine tail in 2D; returns the prediction at x.
double fitPredict(const std::vector<Vector2d>& c, const VectorXd& f, double sigma, double lambda, const Vector2d& x) {
    const int n = static_cast<int>(c.size());
    auto phi = [sigma](double r) { return std::exp(-r * r / (2 * sigma * sigma)); };
    MatrixXd M = MatrixXd::Zero(n + 3, n + 3);
    for (int i = 0; i < n; ++i) {
        for (int j = 0; j < n; ++j) {
            M(i, j) = phi((c[i] - c[j]).norm());
        }
        M(i, i) += lambda;
        M(i, n) = M(n, i) = 1;
        M(i, n + 1) = M(n + 1, i) = c[i].x();
        M(i, n + 2) = M(n + 2, i) = c[i].y();
    }
    VectorXd rhs = VectorXd::Zero(n + 3);
    rhs.head(n) = f;
    VectorXd s = M.fullPivLu().solve(rhs);
    double out = s(n) + s(n + 1) * x.x() + s(n + 2) * x.y();
    for (int i = 0; i < n; ++i) {
        out += s(i) * phi((x - c[i]).norm());
    }
    return out;
}

int main() {
    // 2. Leave-one-out selection of lambda on noisy data.
    std::mt19937 rng(8);
    std::uniform_real_distribution<double> u(0, 100);
    std::normal_distribution<double> noise(0, 0.3);
    auto truth = [](const Vector2d& p) { return 2 * std::sin(p.x() / 15) * std::cos(p.y() / 20) + 0.01 * p.x(); };
    std::vector<Vector2d> c;
    VectorXd f(40);
    for (int i = 0; i < 40; ++i) {
        c.emplace_back(u(rng), u(rng));
        f(i) = truth(c.back()) + noise(rng);
    }
    for (double lambda : {0.0, 0.01, 0.05, 0.1, 0.5}) {
        double loo = 0, test = 0;
        for (int i = 0; i < 40; ++i) {
            std::vector<Vector2d> c2;
            VectorXd f2(39);
            for (int j = 0, k = 0; j < 40; ++j) {
                if (j != i) {
                    c2.push_back(c[j]);
                    f2(k++) = f(j);
                }
            }
            loo += std::pow(fitPredict(c2, f2, 15, lambda, c[i]) - f(i), 2) / 40;
        }
        for (double x = 5; x < 100; x += 15) {
            for (double y = 5; y < 100; y += 15) {
                test += std::pow(fitPredict(c, f, 15, lambda, {x, y}) - truth({x, y}), 2) / 49;
            }
        }
        std::printf("2. lambda %.2f: leave-one-out RMS %.3f, true held-out RMS %.3f\n", lambda, std::sqrt(loo), std::sqrt(test));
    }
    return 0;
}
```
   Leave-one-out tracks the true held-out error and picks a moderate λ. Pure interpolation (λ = 0) has the worst LOO error on noisy data.

   3. Taubin smoothing keeps the mean radius essentially constant. Plain Laplacian smoothing shrinks the sphere a little more with every iteration.

   4. Tested: the **20 mm bump does not fold** (min det(J) ≈ 0.39). Even a large *outward* push keeps neighbouring points in order, so the mapping stays invertible. **Crossing** control points does fold: min det(J) ≈ −4.4, because pushing two points past each other forces the surface between them through itself. Folds come from conflicting or crossing displacements, which in practice means mismatched correspondences or outlier probes, not from large smooth corrections. Large corrections are still a warning sign that an earlier stage failed.
:::

---

## Papers & further reading

- **H. Wendland — "Piecewise polynomial, positive definite and compactly supported radial functions of minimal degree,"** *Advances in Computational Mathematics* 4:389–396, 1995.
- **J. C. Carr et al. — "Reconstruction and representation of 3D objects with radial basis functions,"** *SIGGRAPH* 2001.
- **F. L. Bookstein — "Principal warps: thin-plate splines and the decomposition of deformations,"** *IEEE TPAMI* 11(6):567–585, 1989.
- **M. D. Buhmann — *Radial Basis Functions: Theory and Implementations*** (Cambridge, 2003).
- **G. Taubin — "A signal processing approach to fair surface design,"** *SIGGRAPH* 1995. λ|μ smoothing without shrinkage.
- **M. Desbrun, M. Meyer, P. Schröder, A. H. Barr — "Implicit fairing of irregular meshes using diffusion and curvature flow,"** *SIGGRAPH* 1999.
- **G. E. Fasshauer — *Meshfree Approximation Methods with MATLAB*** (World Scientific, 2007): kernels, conditioning and the flat limit.

## External resources

- **libigl** (libigl.github.io): C++ mesh-processing tutorials covering normals, Laplacian smoothing and deformation.
- **SciPy `RBFInterpolator`** documentation: a clear description of kernels, smoothing and the polynomial degree.
- **Eigen `SparseLU` / `SimplicialLDLT`**: for large compactly supported systems.
