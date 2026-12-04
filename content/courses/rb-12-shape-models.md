# Level 12 · Statistical Shape Models & Nelder–Mead

> **Key idea:** Without a CT or MRI scan, a navigation system doesn't know the patient's bone shape. It only has a few hundred points probed on the exposed surface. A **statistical shape model** fills the gap with prior knowledge. From many training bones, PCA learns a mean shape plus a handful of **modes** of variation (longer/shorter, wider/narrower, a deeper groove), so any plausible bone is `mean + Σ weights × modes`. Fitting then means finding the few weights (and pose) whose surface passes closest to the probed points, while a regularisation term keeps the shape plausible where no points were collected. Because the objective involves closest points, it is non-smooth and awkward to differentiate, so a derivative-free optimiser like **Nelder–Mead** is a natural fit.

**What you'll learn**
- Shapes as long vectors, and why every training shape needs the **same** vertex correspondence.
- Generalised Procrustes analysis: removing pose before learning shape.
- PCA modes, variances, explained variance, choosing K, and generating plausible shapes.
- Projecting a full shape onto the model, and fitting to **sparse** points with point-to-surface distances.
- Regularisation as a prior: the trade-off between fitting the data and staying plausible.
- The Nelder–Mead simplex method: reflection, expansion, contraction, shrink, termination and restarts.

**Where this shows up:** "image-free" bone reconstruction from probed points, which gives the model a surface to plan on, followed by local refinement with RBF deformation (Level 13).

---

## 1. Shapes as vectors

Represent each training bone as a mesh with the **same** N vertices, in the same anatomical order: vertex 517 is the same anatomical spot on every bone. Stack its coordinates into one long vector:

```text
x = (x₁, y₁, z₁, x₂, y₂, z₂, …, x_N, y_N, z_N)ᵀ  ∈ ℝ³ᴺ
```

Building these correspondences is a major step in its own right (template registration to each segmented training bone). Here we assume it's done.

### Generalised Procrustes analysis (GPA)

Training bones were scanned in different positions, and that pose difference must not be learnt as "shape". GPA:

```text
mean ← first shape
repeat:
   rigidly align every shape to the current mean (Kabsch, Level 9)
   mean ← average of the aligned shapes
until the mean stops changing
```

(Optionally also normalise scale. For anatomy, size is real variation, so it is usually kept.)

---

## 2. PCA of shapes

With aligned shapes `x⁽¹⁾ … x⁽ᴹ⁾` and mean `x̄`, stack the centred shapes as the rows of `X` (M × 3N) and take the thin SVD `X = U Σ Vᵀ`:

```text
modes   φₖ = column k of V                    (3N-vectors, orthonormal)
variance λₖ = σₖ² / (M − 1)
shape   x(w) = x̄ + Σₖ₌₁ᴷ wₖ √λₖ φₖ         (wₖ are standardised: plausible range about −3 … +3)
```

- **Explained variance** `Σₖ≤K λₖ / Σ λ` guides the choice of K (often 90–98%). M training shapes give at most M − 1 modes.
- **Projection** of a *complete* new shape x onto the model: `wₖ = φₖᵀ(x − x̄)/√λₖ`. The reconstruction error measures how well the model generalises.
- The **Mahalanobis** norm `Σ wₖ²` measures how unusual a shape is. Under a Gaussian model, `−log p(shape) = ½ Σ wₖ² + const`.

## 3. Fitting to sparse probed points

Probed points `sⱼ` lie on *some* part of the surface, with unknown vertex correspondence. Use the closest point on the model surface:

```text
E(w) = (1/J) Σⱼ dist(sⱼ, surface(x(w)))²  +  λ Σₖ wₖ²
         ↑ data term (mean squared point-to-surface distance)   ↑ prior / regulariser
```

- With **λ = 0**, the fit bends the surface to every noisy point, and places unprobed regions arbitrarily.
- With **λ too large**, the result stays near the mean shape and ignores the data.
- The principled choice is MAP estimation: `λ = σ²_noise / (prior variance) ...`, or choose λ by cross-validation (hold some points out and measure their distance).
- **Pose:** often fixed by a prior rigid registration. Better systems alternate "fit pose (Level 9/10) ↔ fit shape" or optimise both together.
- The reported **fit error** is the RMS point-to-surface distance of the probed points. A large value means the model can't explain the data (unusual anatomy, outliers, bad registration). Show it to the user, with a threshold.

The data term involves `min` over surface points, so it is piecewise smooth with kinks. Gradients exist almost everywhere but jump. For a handful of weights, a **derivative-free** optimiser is simple and robust.

---

## 4. The Nelder–Mead simplex method

Keep `n + 1` points (a **simplex**) in the n-dimensional parameter space. At each step, move the worst point through the centroid of the others:

```text
order: f(x₁) ≤ … ≤ f(x_{n+1});   centroid c of the best n points
reflect  x_r = c + α (c − x_worst)                 α = 1
  if f(x₁) ≤ f(x_r) < f(x_n):        accept x_r
  if f(x_r) < f(x₁): expand  x_e = c + γ(x_r − c)  γ = 2   → keep the better of x_e, x_r
  else contract  x_c = c + ρ(x_worst − c)          ρ = 0.5 → accept if better than the worst
  else shrink every point towards x₁ by σ          σ = 0.5
stop when the spread of f values (or of the simplex) is tiny, or after max evaluations
```

| Strengths | Weaknesses |
|---|---|
| no derivatives needed | slow in high dimensions (fine up to about 10–20 parameters) |
| tolerates non-smooth objectives | can stall on non-stationary points; use restarts |
| simple and robust in practice | no convergence guarantee in general |

**Restarting** from the best point with a fresh, full-size simplex is a cheap, effective guard against premature collapse.

```cpp
#include <Eigen/Dense>
#include <Eigen/Geometry>
#include <algorithm>
#include <cmath>
#include <cstdio>
#include <functional>
#include <numeric>
#include <random>
#include <vector>

using Eigen::MatrixXd;
using Eigen::Vector3d;
using Eigen::VectorXd;

constexpr double kPi = 3.14159265358979323846;

// ---------- Nelder-Mead ----------
VectorXd nelderMead(const std::function<double(const VectorXd&)>& f, VectorXd x0, double step, int maxEval, int& evals) {
    const int n = static_cast<int>(x0.size());
    std::vector<VectorXd> s(n + 1, x0);
    std::vector<double> fv(n + 1);
    for (int i = 0; i < n; ++i) {
        s[i + 1](i) += step;
    }
    evals = 0;
    auto F = [&](const VectorXd& x) { ++evals; return f(x); };
    for (int i = 0; i <= n; ++i) {
        fv[i] = F(s[i]);
    }
    while (evals < maxEval) {
        std::vector<int> o(n + 1);
        std::iota(o.begin(), o.end(), 0);
        std::sort(o.begin(), o.end(), [&](int a, int b) { return fv[a] < fv[b]; });
        std::vector<VectorXd> s2;
        std::vector<double> f2;
        for (int i : o) {
            s2.push_back(s[i]);
            f2.push_back(fv[i]);
        }
        s = s2;
        fv = f2;
        if (fv[n] - fv[0] < 1e-10 * (1 + std::abs(fv[0]))) {
            break;
        }
        VectorXd c = VectorXd::Zero(n);
        for (int i = 0; i < n; ++i) {
            c += s[i] / n;
        }
        VectorXd xr = c + (c - s[n]);
        double fr = F(xr);
        if (fr < fv[0]) {
            VectorXd xe = c + 2 * (xr - c);
            double fe = F(xe);
            if (fe < fr) {
                s[n] = xe;
                fv[n] = fe;
            } else {
                s[n] = xr;
                fv[n] = fr;
            }
        } else if (fr < fv[n - 1]) {
            s[n] = xr;
            fv[n] = fr;
        } else {
            VectorXd xc = c + 0.5 * (s[n] - c);
            double fc = F(xc);
            if (fc < fv[n]) {
                s[n] = xc;
                fv[n] = fc;
            } else {
                for (int i = 1; i <= n; ++i) {
                    s[i] = s[0] + 0.5 * (s[i] - s[0]);
                    fv[i] = F(s[i]);
                }
            }
        }
    }
    return s[std::min_element(fv.begin(), fv.end()) - fv.begin()];
}

// ---------- synthetic "bone" family with consistent vertices ----------
// Seven latent factors: half-lengths (a, b, c), condyle bump height and width, a shaft flare, and a twist.
// Vertex (iu, iv) is the same anatomical spot on every shape.
const int NU = 40, NV = 60;
VectorXd makeShape(const VectorXd& f) {                 // f: 7 latent factors (standard normal = typical)
    double a = 25 + 2.5 * f(0), b = 20 + 2.0 * f(1), c = 60 + 6.0 * f(2);
    double bump = 0.12 + 0.04 * f(3), width = 0.08 + 0.02 * f(4), flare = 0.10 * f(5), twist = 0.15 * f(6);
    VectorXd x(3 * NU * NV);
    for (int iu = 0; iu < NU; ++iu) {
        for (int iv = 0; iv < NV; ++iv) {
            double th = kPi * (iu + 0.5) / NU, ph = 2 * kPi * iv / NV + twist * std::cos(th);
            Vector3d d(std::sin(th) * std::cos(ph), std::sin(th) * std::sin(ph), std::cos(th));
            double r = (1 + bump * std::exp(-std::pow(th - 2.4, 2) / std::max(0.02, width)) * std::pow(std::cos(ph), 2)) *
                       (1 + flare * std::cos(th));
            x.segment<3>(3 * (iu * NV + iv)) = r * Vector3d(a * d.x(), b * d.y(), c * d.z());
        }
    }
    return x;
}

// For each probe, the indices of its nearest vertices on the MEAN shape. Shape variation moves vertices only
// a few millimetres, so a probe's closest vertex on any plausible shape is among these candidates: we pay the
// full search once per probe instead of once per optimiser evaluation.
std::vector<std::vector<int>> candidates(const VectorXd& mean, const std::vector<Vector3d>& probes, int k = 60) {
    std::vector<std::vector<int>> out;
    const int n = static_cast<int>(mean.size() / 3);
    for (const auto& p : probes) {
        std::vector<int> idx(n);
        std::iota(idx.begin(), idx.end(), 0);
        std::partial_sort(idx.begin(), idx.begin() + k, idx.end(), [&](int a, int b) {
            return (mean.segment<3>(3 * a) - p).squaredNorm() < (mean.segment<3>(3 * b) - p).squaredNorm();
        });
        out.emplace_back(idx.begin(), idx.begin() + k);
    }
    return out;
}

// Mean squared distance from probed points to the (densely sampled) surface: nearest candidate vertex as a proxy.
double dataTerm(const VectorXd& shape, const std::vector<Vector3d>& probes, const std::vector<std::vector<int>>& cand) {
    double s = 0;
    for (std::size_t j = 0; j < probes.size(); ++j) {
        double best = 1e300;
        for (int i : cand[j]) {
            best = std::min(best, (shape.segment<3>(3 * i) - probes[j]).squaredNorm());
        }
        s += best;
    }
    return s / probes.size();
}

int main() {
    std::mt19937 rng(21);
    std::normal_distribution<double> g(0, 1);
    auto randomFactors = [&]() -> VectorXd { VectorXd f(7); for (int i = 0; i < 7; ++i) { f(i) = g(rng); } return f; };
    // Training set: 40 bones. (Generated already aligned here; real data would go through GPA first.)
    std::vector<VectorXd> train;
    for (int m = 0; m < 40; ++m) {
        train.push_back(makeShape(randomFactors()));
    }
    VectorXd mean = VectorXd::Zero(train[0].size());
    for (const auto& t : train) {
        mean += t / train.size();
    }
    MatrixXd X(train.size(), mean.size());
    for (std::size_t m = 0; m < train.size(); ++m) {
        X.row(static_cast<Eigen::Index>(m)) = (train[m] - mean).transpose();
    }
    Eigen::BDCSVD<MatrixXd> svd(X, Eigen::ComputeThinV);
    VectorXd var = svd.singularValues().array().square() / (train.size() - 1);
    const int K = 8;
    std::printf("explained variance with K = 1, 3, %d modes: %.1f%%, %.1f%%, %.1f%%\n", K, 100 * var(0) / var.sum(),
                100 * var.head(3).sum() / var.sum(), 100 * var.head(K).sum() / var.sum());
    auto shapeOf = [&](const VectorXd& w) -> VectorXd {
        VectorXd x = mean;
        for (int k = 0; k < K; ++k) {
            x += w(k) * std::sqrt(var(k)) * svd.matrixV().col(k);
        }
        return x;
    };

    // Two scenarios, each averaged over 6 new patients (not in the training set), probed on ONE exposed region:
    //   rich: many points, 0.3 mm noise      poor: few points on a smaller region, 1.0 mm noise
    struct Scenario { const char* name; int stride; double zMax, sigma; };
    const double lambdas[] = {0.0, 0.01, 0.1, 1.0};
    for (Scenario sc : {Scenario{"rich", 13, -20, 0.3}, Scenario{"poor", 37, -35, 1.0}}) {
        double whole[4] = {0, 0, 0, 0}, probeRms[4] = {0, 0, 0, 0}, meanOnly = 0;
        std::size_t nProbes = 0;
        const int patients = 6;
        for (int pt = 0; pt < patients; ++pt) {
            VectorXd patient = makeShape(randomFactors());
            std::normal_distribution<double> noise(0, sc.sigma);
            std::vector<Vector3d> probes;
            for (int i = 0; i < patient.size() / 3; i += sc.stride) {
                Vector3d v = patient.segment<3>(3 * i);
                if (v.z() < sc.zMax && v.x() > 0) {
                    probes.push_back(v + Vector3d(noise(rng), noise(rng), noise(rng)));
                }
            }
            nProbes = probes.size();
            auto cand = candidates(mean, probes);
            meanOnly += std::sqrt((mean - patient).squaredNorm() / (patient.size() / 3)) / patients;
            for (int li = 0; li < 4; ++li) {
                double lambda = lambdas[li];
                auto E = [&](const VectorXd& w) { return dataTerm(shapeOf(w), probes, cand) + lambda * w.squaredNorm(); };
                int evals = 0;
                VectorXd w = nelderMead(E, VectorXd::Zero(K), 1.0, 2000, evals);
                w = nelderMead(E, w, 0.5, 1000, evals);                          // one restart
                VectorXd fit = shapeOf(w);
                probeRms[li] += std::sqrt(dataTerm(fit, probes, cand)) / patients;
                whole[li] += std::sqrt((fit - patient).squaredNorm() / (patient.size() / 3)) / patients;
            }
        }
        std::printf("%s (~%zu probes): mean shape alone %.2f mm\n", sc.name, nProbes, meanOnly);
        for (int li = 0; li < 4; ++li) {
            std::printf("   lambda %4.2f: probe fit RMS %.2f mm, whole-surface error %.2f mm\n", lambdas[li], probeRms[li], whole[li]);
        }
    }
    return 0;
}
```

Here is the output of this exact program (averaged over 6 synthetic patients per scenario):

| Scenario | λ = 0 | λ = 0.01 | λ = 0.1 | λ = 1 | mean shape alone |
|---|---|---|---|---|---|
| **Data-rich** (~38 probes, 0.3 mm noise): whole-surface error | **1.05 mm** | 1.12 | 1.88 | 2.84 | 3.98 |
| probe-fit RMS | 0.51 | 0.51 | 0.57 | 0.92 | — |
| **Data-poor** (~11 probes, 1 mm noise): whole-surface error | 7.19 mm | 5.39 | **4.19** | 4.73 | 5.50 |
| probe-fit RMS | 0.99 | 1.06 | 1.14 | 1.42 | — |

Three lessons:
1. **With plenty of good data**, the data constrains all 8 weights and regularisation only adds bias. λ = 0 wins.
2. **With little or noisy data**, the unregularised fit *overfits*: 7.2 mm is worse than not fitting at all (the mean shape gives 5.5 mm). A moderate λ is best, and too much λ drifts back towards the mean.
3. **The probe-fit RMS is always lowest at λ = 0**, in both scenarios. It is a misleading guide. In a real system you can't compute the whole-surface error (you don't have the true bone), so λ is tuned on held-out training data or by cross-validation (exercise 3), never on the probe RMS.

The `candidates()` helper is a standard speed-up worth knowing. Each probe's closest point can only be near its closest point on the mean shape, because shape variation moves vertices by millimetres. So the expensive search runs once per probe, not once per optimiser evaluation. In testing it gave practically the same results as the exhaustive search, about 4–6× faster.

---

## 5. Practical notes

- **Mode truncation** loses fine detail (osteophytes, unusual ridges). The usual remedy is a local, non-rigid refinement after the PCA fit: RBF deformation (Level 13).
- **Probe radius:** a ball-tipped probe touches the surface with its tip-ball surface, so the probed *centres* lie offset by the ball radius along the normal. Inflate the model surface along its normals by that radius before fitting, and deflate afterwards (Level 13 §5).
- **Cartilage:** probing presses through or onto soft tissue. Some systems exclude or downweight cartilage regions, depending on what the model represents (bone or cartilage surface).
- **Speed:** the closest-point search dominates. Use a k-d tree or BVH over triangles (Level 10), or precompute a distance field for the mean and perturb it.
- **Failure handling:** a fit error above a threshold means "ask the user to collect more points in these regions" or "use a different registration path". Never silently accept a poor fit.

---

## 6. Common mistakes

| Mistake | Effect | Fix |
|---|---|---|
| Training shapes without correspondence | modes mix up anatomy and become meaningless | dense correspondence first (template fitting) |
| Skipping Procrustes alignment | the first modes describe pose, not shape | GPA before PCA |
| Unregularised fit to sparse points | wild shapes in unprobed regions | prior term, chosen by cross-validation |
| Judging the fit by probe RMS only | overfitting looks good | hold-out validation |
| Nelder–Mead in 50 dimensions | stalls, very slow | few modes, gradient methods, or analytic Jacobians |
| A collapsed simplex | premature stop | restart from the best point with a fresh simplex |

---

## Quiz

:::quiz Shape models and Nelder–Mead
? Why must every training shape have the same vertex correspondence?
- [ ] to save memory
- [x] so that each coordinate in the shape vector refers to the same anatomical point on every bone, and PCA learns real anatomical variation
- [ ] because PCA needs square matrices
> Without correspondence, averaging and PCA mix unrelated points.

? What does generalised Procrustes analysis remove before PCA?
- [x] differences in position and orientation (pose) between training shapes
- [ ] noise in the vertex positions
- [ ] the mean shape
> Otherwise the leading modes would describe how the bones were placed in the scanner.

? A shape model built from 30 training shapes can have at most how many non-trivial modes?
- [ ] 3N
- [x] 29
- [ ] 30
> Centred data from M shapes spans at most M − 1 dimensions.

? In `x(w) = x̄ + Σ wₖ √λₖ φₖ`, roughly what range of each wₖ is plausible?
- [ ] 0 to 1
- [x] about −3 to +3
- [ ] any real number equally
> The wₖ are standardised: each has unit variance under the training distribution.

? Increasing the regularisation weight λ in the sparse-point fit:
- [ ] always reduces the error everywhere
- [x] pulls the shape towards the mean: less overfitting to noise and unprobed regions, but too much ignores the data
- [ ] has no effect on the probed points
> It's the classic bias–variance trade-off. Tune it on held-out data.

? Why use Nelder–Mead here rather than plain gradient descent?
- [ ] it is always faster
- [x] the closest-point data term is non-smooth (kinks where the nearest point switches) and has only a few parameters, which suits a derivative-free method
- [ ] gradient descent can't handle regularisation
> With few parameters and a kinked objective, derivative-free simplex search is simple and robust.

? In Nelder–Mead, what happens when the reflected point is better than every current vertex?
- [ ] the simplex shrinks
- [x] it tries an expansion further in the same direction
- [ ] it stops
> A very good reflection suggests a downhill direction, so it is worth stepping further.
:::

---

## Practice

1. With two training shapes `x₁ = (0, 0, 2, 0)` and `x₂ = (0, 0, 4, 0)` (2 points in 2D), compute the mean, the single mode, and its variance by hand.
2. Implement GPA: randomly rotate and translate the training shapes in the example, then align them iteratively to the mean. Show that without GPA the first mode's explained variance is dominated by pose.
3. Replace the fixed λ by **leave-out validation**: split the probes 80/20, fit on 80% for several λ, pick the λ with the smallest error on the held-out 20%, and compare with the whole-surface error.
4. Test Nelder–Mead on the Rosenbrock function `f(x, y) = (1 − x)² + 100(y − x²)²` from `(−1.2, 1)`. How many evaluations does it need to reach `f < 1e-8`?

:::details Show solution
1. The mean is `(0, 0, 3, 0)`, and the centred shapes are `(0, 0, −1, 0)` and `(0, 0, +1, 0)`. The single mode is `φ = (0, 0, 1, 0)` (the second point moves along x). Its variance is `(1² + 1²)/(2 − 1) = 2`.
2.–4.:
```cpp
#include <Eigen/Dense>
#include <Eigen/Geometry>
#include <cmath>
#include <cstdio>
#include <functional>
#include <numeric>
#include <random>
#include <vector>

using Eigen::Matrix3d;
using Eigen::MatrixXd;
using Eigen::Vector3d;
using Eigen::VectorXd;

// Rigidly align shape s (3N vector) to reference r.
VectorXd alignTo(const VectorXd& s, const VectorXd& r) {
    int n = static_cast<int>(s.size() / 3);
    Vector3d cs = Vector3d::Zero(), cr = Vector3d::Zero();
    for (int i = 0; i < n; ++i) {
        cs += s.segment<3>(3 * i) / n;
        cr += r.segment<3>(3 * i) / n;
    }
    Matrix3d H = Matrix3d::Zero();
    for (int i = 0; i < n; ++i) {
        H += (s.segment<3>(3 * i) - cs) * (r.segment<3>(3 * i) - cr).transpose();
    }
    Eigen::JacobiSVD<Matrix3d> svd(H, Eigen::ComputeFullU | Eigen::ComputeFullV);
    Matrix3d D = Matrix3d::Identity();
    D(2, 2) = (svd.matrixV() * svd.matrixU().transpose()).determinant() < 0 ? -1 : 1;
    Matrix3d R = svd.matrixV() * D * svd.matrixU().transpose();
    VectorXd out(s.size());
    for (int i = 0; i < n; ++i) {
        out.segment<3>(3 * i) = R * (s.segment<3>(3 * i) - cs) + cr;
    }
    return out;
}

double totalVariance(const std::vector<VectorXd>& S) {
    VectorXd m = VectorXd::Zero(S[0].size());
    for (const auto& s : S) {
        m += s / S.size();
    }
    double v = 0;
    for (const auto& s : S) {
        v += (s - m).squaredNorm() / (S.size() - 1);
    }
    return v;
}

double firstModeShare(const std::vector<VectorXd>& S) {
    VectorXd m = VectorXd::Zero(S[0].size());
    for (const auto& s : S) {
        m += s / S.size();
    }
    MatrixXd X(S.size(), m.size());
    for (std::size_t i = 0; i < S.size(); ++i) {
        X.row(static_cast<Eigen::Index>(i)) = (S[i] - m).transpose();
    }
    VectorXd sv = Eigen::BDCSVD<MatrixXd>(X).singularValues();
    return sv(0) * sv(0) / sv.squaredNorm();
}

int main() {
    std::mt19937 rng(4);
    std::normal_distribution<double> g(0, 1);
    // 2. Shapes = a scaled box of 8 points, then randomly posed.
    std::vector<VectorXd> posed;
    for (int m = 0; m < 20; ++m) {
        double a = 30 + 2 * g(rng), b = 20 + 1.5 * g(rng), c = 50 + 3 * g(rng);
        VectorXd s(24);
        int k = 0;
        for (int i : {-1, 1}) {
            for (int j : {-1, 1}) {
                for (int l : {-1, 1}) {
                    s.segment<3>(3 * k++) = Vector3d(i * a, j * b, l * c);
                }
            }
        }
        Matrix3d R = Eigen::AngleAxisd(0.5 * g(rng), Vector3d(g(rng), g(rng), g(rng)).normalized()).toRotationMatrix();
        Vector3d t(20 * g(rng), 20 * g(rng), 20 * g(rng));
        for (int i = 0; i < 8; ++i) {
            s.segment<3>(3 * i) = R * s.segment<3>(3 * i) + t;
        }
        posed.push_back(s);
    }
    std::vector<VectorXd> aligned = posed;
    VectorXd mean = aligned[0];
    for (int it = 0; it < 10; ++it) {
        for (auto& s : aligned) {
            s = alignTo(s, mean);
        }
        VectorXd newMean = VectorXd::Zero(mean.size());
        for (const auto& s : aligned) {
            newMean += s / aligned.size();
        }
        mean = newMean;
    }
    std::printf("2. total variance: without GPA %.0f mm^2, with GPA %.0f mm^2 -> %.0f%% of the raw variance was pose\n",
                totalVariance(posed), totalVariance(aligned), 100 * (1 - totalVariance(aligned) / totalVariance(posed)));
    std::printf("   first-mode share: without GPA %.1f%%, with GPA %.1f%%\n", 100 * firstModeShare(posed), 100 * firstModeShare(aligned));

    // 4. Nelder-Mead on Rosenbrock (compact implementation).
    auto rosen = [](const VectorXd& v) { return std::pow(1 - v(0), 2) + 100 * std::pow(v(1) - v(0) * v(0), 2); };
    std::vector<VectorXd> s = {VectorXd::Zero(2), VectorXd::Zero(2), VectorXd::Zero(2)};
    s[0] << -1.2, 1;
    s[1] << -0.7, 1;
    s[2] << -1.2, 1.5;
    std::vector<double> fv = {rosen(s[0]), rosen(s[1]), rosen(s[2])};
    int evals = 3;
    while (evals < 5000) {
        std::vector<int> o = {0, 1, 2};
        std::sort(o.begin(), o.end(), [&](int a, int b) { return fv[a] < fv[b]; });
        std::vector<VectorXd> s2 = {s[o[0]], s[o[1]], s[o[2]]};
        std::vector<double> f2 = {fv[o[0]], fv[o[1]], fv[o[2]]};
        s = s2;
        fv = f2;
        if (fv[0] < 1e-8) {
            break;
        }
        VectorXd c = (s[0] + s[1]) / 2, xr = c + (c - s[2]);
        double fr = rosen(xr);
        ++evals;
        if (fr < fv[0]) {
            VectorXd xe = c + 2 * (xr - c);
            double fe = rosen(xe);
            ++evals;
            s[2] = fe < fr ? xe : xr;
            fv[2] = std::min(fe, fr);
        } else if (fr < fv[1]) {
            s[2] = xr;
            fv[2] = fr;
        } else {
            VectorXd xc = c + 0.5 * (s[2] - c);
            double fc = rosen(xc);
            ++evals;
            if (fc < fv[2]) {
                s[2] = xc;
                fv[2] = fc;
            } else {
                for (int i = 1; i < 3; ++i) {
                    s[i] = s[0] + 0.5 * (s[i] - s[0]);
                    fv[i] = rosen(s[i]);
                    ++evals;
                }
            }
        }
    }
    std::printf("4. Rosenbrock: f = %.2e at (%.6f, %.6f) after %d evaluations\n", fv[0], s[0](0), s[0](1), evals);
    return 0;
}
```
   In exercise 2, the total variance collapses once pose is removed, and what remains is genuine shape variation. In exercise 4, Nelder–Mead needs about 150 evaluations to follow Rosenbrock's curved valley. That is acceptable for small problems, but you can see why it doesn't scale to many parameters.

   Exercise 3: split `probes` into fit and held-out sets, run the λ loop from §4 on the fit set, and evaluate `dataTerm(shapeOf(w), heldOut)` for each λ. The λ that minimises the held-out error tracks the λ that minimises the true whole-surface error much better than the probe RMS does.
:::

---

## Papers & further reading

- **T. F. Cootes, C. J. Taylor, D. H. Cooper, J. Graham — "Active shape models — their training and application,"** *Computer Vision and Image Understanding* 61(1):38–59, 1995. The foundational statistical shape model paper.
- **J. C. Gower — "Generalized Procrustes analysis,"** *Psychometrika* 40:33–51, 1975.
- **T. Heimann, H.-P. Meinzer — "Statistical shape models for 3D medical image segmentation: a review,"** *Medical Image Analysis* 13(4):543–563, 2009.
- **J. A. Nelder, R. Mead — "A simplex method for function minimization,"** *The Computer Journal* 7(4):308–313, 1965.
- **J. C. Lagarias, J. A. Reeds, M. H. Wright, P. E. Wright — "Convergence properties of the Nelder–Mead simplex method in low dimensions,"** *SIAM J. Optimization* 9(1), 1998.
- **G. Zheng, S. Schumann — "3D reconstruction of a patient-specific surface model of the proximal femur from calibrated X-ray radiographs,"** *Medical Image Analysis* 13(6), 2009. An example of fitting statistical shape models to sparse data in orthopaedics.

## External resources

- **Scalismo** (scalismo.org, University of Basel): an open library and free online course on statistical shape modelling.
- **Statismo** (github.com/statismo/statismo): a C++ framework for statistical shape models.
- **Numerical Recipes, "Downhill simplex method in multidimensions"**: a classic implementation-oriented description of Nelder–Mead.
