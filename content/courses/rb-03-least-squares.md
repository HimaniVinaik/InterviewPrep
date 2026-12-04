# Level 3 · Derivatives, Gradients & Least Squares

> **Key idea:** Measurements are noisy and plentiful: hundreds of tracker poses, thousands of probed points. We rarely solve a system exactly. Instead we find the parameters that make the **residuals** (prediction − measurement) as small as possible, usually by minimising their sum of squares. Calculus says the minimum is where the **gradient** is zero. For linear models that condition becomes a linear system, the **normal equations**. This is the workhorse behind calibration, fitting and registration.

**What you'll learn**
- Derivatives, partial derivatives, gradients, Jacobians and the chain rule, and how to check them numerically.
- Gradient descent and why the step size matters.
- Linear least squares: residuals, SSE and RMS; the normal equations from two directions (calculus and geometry).
- Why QR is preferred to the normal equations, weighted least squares, and robust losses against outliers.

**Where this shows up:** pivot calibration and sphere fitting (Level 7), the Gauss–Newton steps of axis fitting (Level 8), every ICP iteration (Level 10), shape-model fitting error (Level 12), and the RBF regularisation term (Level 13).

---

## 1. Derivatives and gradients

**Derivative:** `f'(x) = lim_{h→0} (f(x + h) − f(x)) / h`, the slope of the tangent. It tells you how fast `f` changes when `x` moves.

**Partial derivative** `∂f/∂xᵢ`: differentiate with respect to one variable, holding the others fixed.

**Gradient:** `∇f = (∂f/∂x₁, …, ∂f/∂xₙ)` points in the direction of **steepest ascent**, and its length is the rate of increase in that direction. At a smooth minimum, `∇f = 0`.

**Example.** `f(x, y) = (x − 3)² + 2(y + 1)²` has `∇f = (2(x − 3), 4(y + 1))`, which is zero at `(3, −1)`, the minimum.

**Jacobian:** for a vector function `r: ℝⁿ → ℝᵐ`, `J` is the `m × n` matrix with `Jᵢⱼ = ∂rᵢ/∂xⱼ`. It is the best linear approximation: `r(x + δ) ≈ r(x) + J δ`.

**Chain rule:** `d/dx f(g(x)) = f'(g(x)) g'(x)`. For vectors, `J_{f∘g} = J_f · J_g`. Backpropagation and Gauss–Newton both rely on it.

### Checking derivatives numerically

Analytic derivatives are easy to get wrong. Always compare against **central differences**:

```text
∂f/∂xᵢ ≈ (f(x + h eᵢ) − f(x − h eᵢ)) / (2h)       error O(h²); h ≈ 1e-5 is typical for doubles
```

The forward difference `(f(x + h) − f(x))/h` has error O(h). Make `h` too small and rounding error dominates.

### Gradient descent

Repeat `x ← x − α ∇f(x)`. With step size `α` too large it diverges; too small and it crawls. On `f = (x − 3)²` (gradient `2(x − 3)`), any `α < 1` converges, `α = 0.5` lands exactly in one step, and `α > 1` diverges. Gradient descent is simple but slow on ill-conditioned problems. That is why least-squares problems use the linear-algebra solutions below, and why nonlinear ones use Gauss–Newton (Level 8).

---

## 2. Linear least squares

We have a model with parameters `x` that predicts measurements linearly: `prediction = A x`. Each row of `A` is one measurement. The residual vector is `r = A x − b`.

```text
minimise  E(x) = ‖A x − b‖² = Σᵢ rᵢ²          (SSE: sum of squared errors)
RMS = √(E / m)                                (root-mean-square residual, in measurement units)
```

### Derivation 1: calculus

`E(x) = (Ax − b)ᵀ(Ax − b)`, so `∇E = 2Aᵀ(Ax − b)`. Setting it to zero gives the **normal equations**:

```text
AᵀA x = Aᵀ b
```

If `A` has full column rank, `AᵀA` is symmetric positive definite, and the solution is unique (Cholesky solves it).

### Derivation 2: geometry

`A x` ranges over the column space of `A`, a subspace. The closest point to `b` in it is the **orthogonal projection**, so the residual must be perpendicular to every column: `Aᵀ(Ax − b) = 0`. That is the same equation. **At the least-squares solution, the residual is orthogonal to the model's directions.** This is a powerful sanity check.

### Worked example: fitting a line by hand

Fit `y = m x + c` to the points `(0, 1)`, `(1, 3)`, `(2, 4)`.

```text
A = [0 1; 1 1; 2 1],   x = [m; c],   b = [1; 3; 4]
AᵀA = [Σx² Σx; Σx n] = [5 3; 3 3]
Aᵀb = [Σxy; Σy]      = [11; 8]
Solve: 5m + 3c = 11,  3m + 3c = 8   →  2m = 3, m = 1.5, c = 7/6 ≈ 1.1667
```

The residuals are `(1.1667 − 1, 2.6667 − 3, 4.1667 − 4) = (0.1667, −0.3333, 0.1667)`, so SSE = 1/6 and RMS ≈ 0.236. Check: they sum to zero (orthogonal to the column of ones) ✓.

---

## 3. Normal equations vs QR

The normal equations square the condition number: `κ(AᵀA) = κ(A)²`. With `κ(A) = 10⁶` you lose 12 digits instead of 6. **QR** factorises `A = QR` with orthonormal `Q`, then solves `R x = Qᵀ b` directly, without squaring anything.

| Method | Speed | Accuracy | Use when |
|---|---|---|---|
| Normal equations + Cholesky | fastest | loses digits when ill-conditioned | well-conditioned, small, many solves |
| QR (`colPivHouseholderQr`) | moderate | good | **default choice** |
| SVD | slowest | best; handles rank deficiency | near-singular problems; you also want κ |

### Weighted least squares

If measurements have different reliability (variances `σᵢ²`), minimise `Σ wᵢ rᵢ²` with `wᵢ = 1/σᵢ²`. With `W = diag(w)`, the solution solves `AᵀWA x = AᵀW b`, or equivalently: multiply each row of `A` and `b` by `√wᵢ` and solve the ordinary problem.

### Robust losses: when some measurements are wrong

Squared error gives an outlier 10 mm away **100 times** the influence of a 1 mm residual. One mis-probed point can drag a fit badly. **Robust losses** grow more slowly:

| Loss ρ(r) | Behaviour |
|---|---|
| Squared `r²` | efficient for Gaussian noise; outliers dominate |
| Huber: `r²/2` if `|r| ≤ k`, else `k(|r| − k/2)` | quadratic near 0, linear tails |
| Tukey biweight | ignores residuals beyond a cutoff completely |
| Trimming / gating | drop residuals above a threshold (used by ICP, Level 10) |

**IRLS (iteratively reweighted least squares):** solve a weighted least squares, compute residuals, set weights `wᵢ = ψ(rᵢ)/rᵢ` (Huber: `1` inside `k`, `k/|rᵢ|` outside), and repeat.

```cpp
#include <Eigen/Dense>
#include <cmath>
#include <cstdio>
#include <random>
#include <vector>

using Eigen::MatrixXd;
using Eigen::Vector2d;
using Eigen::VectorXd;

// Design matrix for y = m x + c.
MatrixXd lineDesign(const VectorXd& xs) {
    MatrixXd A(xs.size(), 2);
    A.col(0) = xs;
    A.col(1).setOnes();
    return A;
}

double rms(const VectorXd& r) {
    return std::sqrt(r.squaredNorm() / static_cast<double>(r.size()));
}

// Huber IRLS: robust line fit.
Vector2d huberFit(const MatrixXd& A, const VectorXd& b, double k, int iters = 20) {
    VectorXd w = VectorXd::Ones(b.size());
    Vector2d x = Vector2d::Zero();
    for (int it = 0; it < iters; ++it) {
        VectorXd sw = w.array().sqrt();
        MatrixXd Aw = sw.asDiagonal() * A;                       // scale each row by sqrt(w)
        VectorXd bw = sw.asDiagonal() * b;
        x = Aw.colPivHouseholderQr().solve(bw);
        VectorXd r = A * x - b;
        for (int i = 0; i < r.size(); ++i) {
            double a = std::abs(r(i));
            w(i) = a <= k ? 1.0 : k / a;                         // Huber weight
        }
    }
    return x;
}

int main() {
    // 1. The hand example.
    VectorXd xs(3), ys(3);
    xs << 0, 1, 2;
    ys << 1, 3, 4;
    MatrixXd A = lineDesign(xs);
    Vector2d viaNormal = (A.transpose() * A).ldlt().solve(A.transpose() * ys);
    Vector2d viaQr = A.colPivHouseholderQr().solve(ys);
    VectorXd r = A * viaQr - ys;
    std::printf("normal eq: m=%.4f c=%.4f | QR: m=%.4f c=%.4f | RMS=%.4f | A^T r = (%.1e, %.1e)\n",
                viaNormal(0), viaNormal(1), viaQr(0), viaQr(1), rms(r),
                (A.transpose() * r)(0), (A.transpose() * r)(1));

    // 2. Noisy line with one gross outlier: ordinary vs Huber.
    std::mt19937 rng(7);
    std::normal_distribution<double> noise(0.0, 0.2);
    const int n = 40;
    VectorXd x2(n), y2(n);
    for (int i = 0; i < n; ++i) {
        x2(i) = i * 0.5;
        y2(i) = 2.0 * x2(i) + 1.0 + noise(rng);       // true m = 2, c = 1
    }
    y2(n - 1) += 40.0;                                  // one mis-measured point
    MatrixXd A2 = lineDesign(x2);
    Vector2d ols = A2.colPivHouseholderQr().solve(y2);
    Vector2d robust = huberFit(A2, y2, 0.5);
    std::printf("with outlier: OLS m=%.3f c=%.3f | Huber m=%.3f c=%.3f (truth m=2, c=1)\n",
                ols(0), ols(1), robust(0), robust(1));

    // 3. Conditioning: the normal equations square kappa.
    MatrixXd V(6, 4);                                   // Vandermonde-like, ill-conditioned
    for (int i = 0; i < 6; ++i) {
        for (int j = 0; j < 4; ++j) {
            V(i, j) = std::pow(10.0 + i * 0.01, j);
        }
    }
    Eigen::JacobiSVD<MatrixXd> s1(V), s2(V.transpose() * V);
    std::printf("kappa(A) = %.2e, kappa(A^T A) = %.2e\n",
                s1.singularValues()(0) / s1.singularValues()(3),
                s2.singularValues()(0) / s2.singularValues()(3));
    return 0;
}
```

---

## 4. Fitting a plane

Fit `z = a x + b y + c` to probed points `(xᵢ, yᵢ, zᵢ)`: each row of `A` is `[xᵢ  yᵢ  1]` and `b = zᵢ`. This minimises **vertical** (z) errors, which suits a nearly horizontal plane. When the plane can face any direction, minimise **perpendicular** distances instead: the normal is the smallest-variance direction of the centred points (Level 4, SVD).

## 5. Checking gradients: a habit to keep

```cpp
#include <cmath>
#include <cstdio>
#include <functional>
#include <vector>

using Vec = std::vector<double>;

// Central-difference gradient.
Vec numericGradient(const std::function<double(const Vec&)>& f, Vec x, double h = 1e-5) {
    Vec g(x.size());
    for (std::size_t i = 0; i < x.size(); ++i) {
        double keep = x[i];
        x[i] = keep + h;
        double fp = f(x);
        x[i] = keep - h;
        double fm = f(x);
        x[i] = keep;
        g[i] = (fp - fm) / (2 * h);
    }
    return g;
}

int main() {
    // f(x, y) = (x - 3)^2 + 2 (y + 1)^2 + x y
    auto f = [](const Vec& v) { return std::pow(v[0] - 3, 2) + 2 * std::pow(v[1] + 1, 2) + v[0] * v[1]; };
    auto analytic = [](const Vec& v) { return Vec{2 * (v[0] - 3) + v[1], 4 * (v[1] + 1) + v[0]}; };

    Vec p{1.5, -0.25};
    Vec gn = numericGradient(f, p), ga = analytic(p);
    std::printf("analytic (%.6f, %.6f) vs numeric (%.6f, %.6f)\n", ga[0], ga[1], gn[0], gn[1]);

    // Gradient descent on the same function with two step sizes.
    for (double alpha : {0.1, 0.44, 0.5}) {
        Vec x{0, 0};
        for (int it = 0; it < 200; ++it) {
            Vec g = analytic(x);
            x[0] -= alpha * g[0];
            x[1] -= alpha * g[1];
        }
        std::printf("alpha=%.2f -> x=(%.4f, %.4f), f=%.4g\n", alpha, x[0], x[1], f(x));
    }
    return 0;
}
```

This function's Hessian is `[2 1; 1 4]`, with eigenvalues `3 ± √2` (about 4.414 and 1.586). Gradient descent is stable only for `α < 2/λ_max ≈ 0.453`. So `α = 0.1` converges, `α = 0.44` still converges but zig-zags slowly, and `α = 0.5` blows up to astronomically large values. The safe step size is set by the **largest curvature**, and convergence speed by the smallest. That ratio is the condition number again.

---

## 6. Common mistakes

| Mistake | Effect | Fix |
|---|---|---|
| Forgetting a column of ones | the line is forced through the origin | include the intercept unless the physics says otherwise |
| Comparing SSE across datasets | bigger datasets look "worse" | report RMS (or mean), in measurement units |
| Normal equations on an ill-conditioned problem | digits lost | QR or SVD |
| Squared loss with outliers | the fit is dragged off | gate, trim, or Huber/IRLS |
| Untested analytic gradients | slow or wrong convergence | central-difference check |

---

## Quiz

:::quiz Least squares
? Where is the minimum of `f(x, y) = (x − 3)² + 2(y + 1)²`?
- [ ] (−3, 1)
- [x] (3, −1)
- [ ] (0, 0)
- [ ] (3, 1)
> The gradient `(2(x − 3), 4(y + 1))` is zero at `(3, −1)`, and both terms are non-negative.

? The normal equations for minimising `‖Ax − b‖²` are:
- [ ] `A x = b`
- [ ] `A Aᵀ x = b`
- [x] `AᵀA x = Aᵀ b`
> Setting the gradient `2Aᵀ(Ax − b)` to zero gives `AᵀAx = Aᵀb`.

? At the least-squares solution, the residual `Ax − b` is:
- [x] orthogonal to every column of `A`
- [ ] always zero
- [ ] parallel to `b`
> `Aᵀ(Ax − b) = 0`: the residual is perpendicular to the column space. With an intercept column this means the residuals sum to zero.

? Why is QR usually preferred to the normal equations?
- [ ] QR gives a different (better) minimiser
- [x] The normal equations square the condition number, losing roughly twice as many digits
- [ ] QR needs fewer measurements
> Both solve the same problem, but `κ(AᵀA) = κ(A)²`.

? In ordinary least squares, how does a residual of 10 mm compare to one of 1 mm?
- [ ] 10× the influence
- [x] 100× the contribution to the cost
- [ ] the same influence
> The cost is the sum of squares: `10² = 100` versus `1² = 1`. That's why outliers dominate.

? What does a central difference estimate, and with what error?
- [x] A derivative, with error O(h²)
- [ ] An integral, with error O(h)
- [ ] A second derivative, exactly
> `(f(x + h) − f(x − h))/(2h)` approximates `f'(x)` with error proportional to `h²`.

? You fit with weights `wᵢ = 1/σᵢ²`. A point measured with σ = 2 mm gets what weight relative to one with σ = 1 mm?
- [ ] half
- [x] a quarter
- [ ] double
> `1/2² = 1/4`. Noisier measurements count less.
:::

---

## Practice

1. By hand, fit `y = m x + c` to `(1, 2)`, `(2, 2)`, `(3, 4)`, `(4, 4)`. Give m, c, the residuals and the RMS.
2. Fit the plane `z = a x + b y + c` to 50 synthetic points from `z = 0.1x − 0.2y + 5` with σ = 0.05 mm noise. Report the recovered coefficients and the RMS.
3. A fit returns `m = 2.01, c = 0.98` on clean data, but `m = 2.9` after adding one far-away point. Explain what happened, and two ways to defend against it.
4. Derive the gradient of `E(p) = Σᵢ (‖p − qᵢ‖ − R)²` with respect to `p`. (It is used in sphere fitting, Level 7.) Check it numerically in code.

:::details Show solution
1. `Σx = 10, Σy = 12, Σx² = 30, Σxy = 34, n = 4`. Solving `30m + 10c = 34, 10m + 4c = 12` gives `m = 0.8, c = 1.0`. Predictions `1.8, 2.6, 3.4, 4.2`; residuals `−0.2, 0.6, −0.6, 0.2`; SSE = 0.8; RMS = √0.2 ≈ 0.447.
3. Squared loss lets one far point dominate the cost, and the line tilts towards it (a high-leverage outlier). Defences: (a) gate or trim residuals beyond a threshold, (b) use a robust loss (Huber or Tukey via IRLS), (c) check for outliers in the residual plot before trusting a fit.
4. `∂E/∂p = Σᵢ 2(‖p − qᵢ‖ − R) · (p − qᵢ)/‖p − qᵢ‖` (chain rule: the derivative of `‖v‖` is `v/‖v‖`).
```cpp
#include <Eigen/Dense>
#include <cassert>
#include <cmath>
#include <cstdio>
#include <random>
#include <vector>

using Eigen::Vector3d;

int main() {
    // 2. Plane fit.
    std::mt19937 rng(3);
    std::uniform_real_distribution<double> u(-50, 50);
    std::normal_distribution<double> nz(0, 0.05);
    Eigen::MatrixXd A(50, 3);
    Eigen::VectorXd b(50);
    for (int i = 0; i < 50; ++i) {
        double x = u(rng), y = u(rng);
        A.row(i) << x, y, 1.0;
        b(i) = 0.1 * x - 0.2 * y + 5 + nz(rng);
    }
    Eigen::Vector3d coef = A.colPivHouseholderQr().solve(b);
    double rmsv = std::sqrt((A * coef - b).squaredNorm() / 50);
    std::printf("2. a=%.4f b=%.4f c=%.4f RMS=%.4f mm\n", coef(0), coef(1), coef(2), rmsv);
    assert(std::abs(coef(0) - 0.1) < 0.01 && std::abs(coef(1) + 0.2) < 0.01 && std::abs(coef(2) - 5) < 0.05);

    // 4. Sphere-distance cost gradient: analytic vs central difference.
    std::vector<Vector3d> q = {{10, 0, 0}, {0, 12, 0}, {0, 0, 9}, {-11, 1, 0}, {1, -10, 2}};
    double R = 10;
    auto E = [&](const Vector3d& p) {
        double e = 0;
        for (const auto& qi : q) {
            e += std::pow((p - qi).norm() - R, 2);
        }
        return e;
    };
    Vector3d p(0.5, -0.3, 0.2), g = Vector3d::Zero();
    for (const auto& qi : q) {
        double d = (p - qi).norm();
        g += 2 * (d - R) * (p - qi) / d;
    }
    Vector3d gn;
    for (int i = 0; i < 3; ++i) {
        Vector3d h = Vector3d::Zero();
        h(i) = 1e-6;
        gn(i) = (E(p + h) - E(p - h)) / 2e-6;
    }
    std::printf("4. analytic (%.5f, %.5f, %.5f) numeric (%.5f, %.5f, %.5f)\n", g(0), g(1), g(2), gn(0), gn(1), gn(2));
    assert((g - gn).norm() < 1e-5);
    return 0;
}
```
:::

---

## Papers & further reading

- **Å. Björck — *Numerical Methods for Least Squares Problems*** (SIAM, 1996): the definitive treatment of normal equations vs QR.
- **P. J. Huber — "Robust estimation of a location parameter,"** *Annals of Mathematical Statistics* 35(1), 1964. The origin of the Huber loss.
- **J. Nocedal, S. J. Wright — *Numerical Optimization*** (2nd ed., Springer, 2006), chapter 10 on least-squares problems.

## External resources

- **MIT 18.06 (Strang),** lectures 15–16: projections and least squares.
- **3Blue1Brown — *Essence of Calculus*,** especially "Derivative formulas through geometry" and "Visualizing the chain rule".
- **Eigen — "Solving linear least squares systems"**: SVD, QR and normal-equation examples.
