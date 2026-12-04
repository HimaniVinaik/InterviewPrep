# Level 11 · Global Registration, Distance Fields & GICP

> **Key idea:** ICP is a local method: give it a bad start and it confidently converges to the wrong answer. **Global** methods search the entire space of rotations (and translations) for the best alignment. Branch-and-bound does it with a *proof* of optimality, by bounding how good any pose inside a region of the search space could possibly be and discarding regions that can't win. RANSAC does it probabilistically from candidate correspondences. Precomputed **distance fields** make evaluating a pose cheap. Once a global method has found the right basin, **Generalized-ICP** polishes the alignment by modelling the local surface structure of both point sets.

**What you'll learn**
- Local vs global optimisation, and the capture range.
- Distance fields: definition, grid storage, trilinear interpolation and gradients.
- Branch-and-bound over rotations: rotation cubes, uncertainty-radius bounds, best-first search (the core of Go-ICP).
- RANSAC: hypothesise and verify, and the iteration-count formula.
- Generalized-ICP: plane-to-plane covariances, and how it reduces to point-to-point and point-to-plane.
- A typical coarse-to-fine pipeline, and its failure modes.

**Where this shows up:** registering points painted on the bone to a preoperative CT-derived bone model when the initial alignment is rough; robust starts before fine registration.

---

## 1. Why local methods fail

ICP minimises a non-convex function of the pose. Its basin of attraction around the true pose has finite size: the **capture range**. Outside it, ICP converges to a local minimum, often with a deceptively small RMS (part of the bone surface aligned with a different, similar-looking part). Smooth, nearly symmetric anatomy makes this worse. Global methods trade more computation for a guarantee (branch-and-bound) or a high probability (RANSAC) of reaching the right basin.

---

## 2. Distance fields

A **distance field** stores, at every point x of a 3D grid, the distance to the target surface: `D(x) = min_{q∈Q} ‖x − q‖`. A **signed** distance field (SDF) is negative inside the object.

- **Cost of a pose** = `Σᵢ D(R pᵢ + t)²`. Evaluating it is just N grid lookups, with no nearest-neighbour search. Ideal for evaluating millions of candidate poses, and easy to parallelise on a GPU.
- **Trilinear interpolation** between the 8 surrounding grid nodes makes `D` continuous. Its **gradient** points away from the surface (normalised, it is the surface normal), which gives you derivatives for local refinement.
- **Building it:** brute force (nearest point per node, using a k-d tree), or exact linear-time **Euclidean distance transforms** (Felzenszwalb & Huttenlocher), or fast marching. Resolution trades memory for accuracy: 1 mm voxels over a 150 mm cube is 3.4 M cells.
- Outside the grid, clamp to a large constant (a "truncated" field), which also limits the influence of outliers.

```text
trilinear: with fractional offsets (fx, fy, fz) inside a cell,
D ≈ Σ over the 8 corners of  D(corner) · (fx or 1−fx)(fy or 1−fy)(fz or 1−fz)
```

---

## 3. Branch-and-bound over rotations

Search the rotation space for `R* = argmin_R Σ D(R pᵢ)²`, where the point sets are centred so that translation is handled separately. (Full Go-ICP nests a translation search inside the rotation search.)

1. **Parameterise** rotations by axis–angle vectors `r = θn` inside the cube `[−π, π]³`.
2. **Split** the space into sub-cubes recursively (8 children each).
3. **Upper bound** for a cube: evaluate the cost at its centre rotation `R_c`. That is an actual achievable value.
4. **Lower bound**: any rotation in a cube of half-side σ moves a point p at most `γ = 2 sin(min(√3σ/2, π/2)) ‖p‖` away from `R_c p` (Hartley & Kahl's bound). Since `D` is 1-Lipschitz, `D(R p) ≥ D(R_c p) − γ`, so
   ```text
   LB(cube) = Σᵢ max(0, D(R_c pᵢ) − γᵢ)²
   ```
5. **Best-first search**: always expand the cube with the lowest lower bound. Prune any cube whose LB ≥ the best UB found so far. Stop when the best UB − the smallest open LB < ε, or the cubes are small enough. Then hand over to local refinement.

Bounds shrink as cubes shrink, so most of the space is discarded early, and the answer is *guaranteed* to be within ε of the global optimum (given the model). The costs are time (exponential in the worst case) and memory. Practical systems cap the time and use GPUs to evaluate many cubes in parallel.

```cpp
#include <Eigen/Dense>
#include <Eigen/Geometry>
#include <algorithm>
#include <cmath>
#include <cstdio>
#include <queue>
#include <random>
#include <vector>

using Eigen::Matrix3d;
using Eigen::Vector3d;

constexpr double kPi = 3.14159265358979323846;

// Distance field on a regular grid, filled by brute force from target points, with trilinear lookup.
struct DistanceField {
    Vector3d origin;
    double h;
    int n;
    std::vector<float> d;
    DistanceField(const std::vector<Vector3d>& target, Vector3d lo, double cell, int cells) : origin(lo), h(cell), n(cells), d(static_cast<std::size_t>(cells) * cells * cells) {
        for (int k = 0; k < n; ++k) {
            for (int j = 0; j < n; ++j) {
                for (int i = 0; i < n; ++i) {
                    Vector3d x = origin + h * Vector3d(i, j, k);
                    double best = 1e300;
                    for (const auto& q : target) {
                        best = std::min(best, (q - x).squaredNorm());
                    }
                    d[idx(i, j, k)] = static_cast<float>(std::sqrt(best));
                }
            }
        }
    }
    std::size_t idx(int i, int j, int k) const { return (static_cast<std::size_t>(k) * n + j) * n + i; }
    double operator()(const Vector3d& x) const {
        Vector3d g = (x - origin) / h;
        int i = static_cast<int>(std::floor(g.x())), j = static_cast<int>(std::floor(g.y())), k = static_cast<int>(std::floor(g.z()));
        if (i < 0 || j < 0 || k < 0 || i >= n - 1 || j >= n - 1 || k >= n - 1) {
            return 30.0;                                            // truncated outside the grid
        }
        double fx = g.x() - i, fy = g.y() - j, fz = g.z() - k, v = 0;
        for (int c = 0; c < 8; ++c) {
            int dx = c & 1, dy = (c >> 1) & 1, dz = (c >> 2) & 1;
            double w = (dx ? fx : 1 - fx) * (dy ? fy : 1 - fy) * (dz ? fz : 1 - fz);
            v += w * d[idx(i + dx, j + dy, k + dz)];
        }
        return v;
    }
};

Matrix3d fromRotVec(const Vector3d& r) {
    double a = r.norm();
    return a < 1e-12 ? Matrix3d::Identity() : Eigen::AngleAxisd(a, r / a).toRotationMatrix();
}

double cost(const DistanceField& D, const std::vector<Vector3d>& P, const Matrix3d& R) {
    double s = 0;
    for (const auto& p : P) {
        s += std::pow(D(R * p), 2);
    }
    return s;
}

struct Cube {
    Vector3d c;
    double half, lb;
    bool operator<(const Cube& o) const { return lb > o.lb; }      // min-heap on the lower bound
};

int main() {
    std::mt19937 rng(3);
    // Target: an asymmetric "bone-like" blob (ellipsoid + a knob), centred at the origin.
    std::vector<Vector3d> target;
    std::uniform_real_distribution<double> uu(-1, 1);
    while (target.size() < 1200) {
        Vector3d v(uu(rng), uu(rng), uu(rng));
        if (v.norm() < 1e-3) {
            continue;
        }
        v.normalize();
        Vector3d p(30 * v.x(), 18 * v.y(), 12 * v.z());
        if (v.x() > 0.6 && v.y() > 0.3) {
            p += Vector3d(6, 6, 0) * v.x();                         // the knob breaks the symmetry
        }
        target.push_back(p);
    }
    DistanceField D(target, Vector3d(-48, -40, -40), 2.0, 46);

    // Source: 60 target points rotated by an unknown, LARGE rotation (centred, so translation ~ 0).
    Matrix3d Rtrue = Eigen::AngleAxisd(150 * kPi / 180, Vector3d(1, 1, 0.3).normalized()).toRotationMatrix();
    std::vector<Vector3d> src;
    for (int i = 0; i < 60; ++i) {
        src.push_back(Rtrue.transpose() * target[(i * 37) % target.size()]);
    }

    // Local descent from the identity (what ICP-like methods would do): coordinate search on the rotation vector.
    Vector3d r = Vector3d::Zero();
    double step = 0.2;
    double c0 = cost(D, src, fromRotVec(r));
    while (step > 1e-3) {
        bool moved = false;
        for (int a = 0; a < 3; ++a) {
            for (double s : {step, -step}) {
                Vector3d rn = r;
                rn(a) += s;
                double cn = cost(D, src, fromRotVec(rn));
                if (cn < c0) {
                    r = rn;
                    c0 = cn;
                    moved = true;
                }
            }
        }
        if (!moved) {
            step /= 2;
        }
    }
    double localErr = Eigen::AngleAxisd(Rtrue.transpose() * fromRotVec(r)).angle() * 180 / kPi;
    std::printf("local descent from identity: RMS %.2f mm, rotation error %.1f deg (stuck)\n", std::sqrt(c0 / src.size()), localErr);

    // Branch-and-bound over the rotation cube [-pi, pi]^3.
    std::priority_queue<Cube> open;
    double bestUB = 1e300;
    Vector3d bestR = Vector3d::Zero();
    auto evaluate = [&](const Vector3d& c, double half) {
        Matrix3d Rc = fromRotVec(c);
        double ub = 0, lb = 0;
        double gammaScale = 2 * std::sin(std::min(std::sqrt(3.0) * half / 2, kPi / 2));
        for (const auto& p : src) {
            double dist = D(Rc * p);
            ub += dist * dist;
            double lo = std::max(0.0, dist - gammaScale * p.norm());
            lb += lo * lo;
        }
        if (ub < bestUB && c.norm() <= kPi + 1e-9) {
            bestUB = ub;
            bestR = c;
        }
        return lb;
    };
    open.push({Vector3d::Zero(), kPi, evaluate(Vector3d::Zero(), kPi)});
    int expanded = 0;
    while (!open.empty() && expanded < 40000) {
        Cube cb = open.top();
        open.pop();
        if (cb.lb >= bestUB * 0.999 || cb.half < 0.5 * kPi / 180) {
            continue;                                               // pruned, or small enough
        }
        ++expanded;
        double h = cb.half / 2;
        for (int k = 0; k < 8; ++k) {
            Vector3d c = cb.c + h * Vector3d((k & 1) ? 1 : -1, (k & 2) ? 1 : -1, (k & 4) ? 1 : -1);
            if (c.norm() - std::sqrt(3.0) * h > kPi) {
                continue;                                           // entirely outside the rotation ball
            }
            double lb = evaluate(c, h);
            if (lb < bestUB) {
                open.push({c, h, lb});
            }
        }
    }
    double globalErr = Eigen::AngleAxisd(Rtrue.transpose() * fromRotVec(bestR)).angle() * 180 / kPi;
    std::printf("branch-and-bound: %d cubes expanded, RMS %.2f mm, rotation error %.2f deg\n", expanded,
                std::sqrt(bestUB / src.size()), globalErr);
    return 0;
}
```

In the test run, local descent from the identity converged to a pose **174.6° away from the truth, with an RMS of only 1.9 mm**. The nearly symmetric blob fits quite well upside down. That is the dangerous "low RMS but wrong" failure in its purest form. Branch-and-bound expanded about 5,700 cubes and found the true rotation to within 0.75° (its stopping resolution plus distance-field interpolation error), with no initial guess at all. A real pipeline would now refine this with ICP or GICP.

---

## 4. RANSAC: hypothesise and verify

If you can propose **candidate correspondences**, for example by matching local shape descriptors such as FPFH between the two point sets, then most candidates may be wrong, but a few are right. RANSAC:

```text
repeat k times:
   pick 3 random candidate pairs → rigid transform (Kabsch)
   count inliers: candidate pairs with ‖T p − q‖ < τ
keep the transform with the most inliers; refit on all its inliers
```

The number of iterations needed to draw at least one all-inlier sample with probability `p`, given inlier ratio `w` and sample size 3:

```text
k = log(1 − p) / log(1 − w³)          w = 0.5, p = 0.999  →  k ≈ 52;   w = 0.2 → k ≈ 860
```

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
    Matrix3d Dm = Matrix3d::Identity();
    Dm(2, 2) = (svd.matrixV() * svd.matrixU().transpose()).determinant() < 0 ? -1 : 1;
    Matrix3d R = svd.matrixV() * Dm * svd.matrixU().transpose();
    return {R, qc - R * pc};
}

int main() {
    std::mt19937 rng(6);
    std::uniform_real_distribution<double> u(-50, 50);
    std::normal_distribution<double> noise(0, 0.3);
    Matrix3d R = Eigen::AngleAxisd(2.0, Vector3d(0.3, -1, 0.5).normalized()).toRotationMatrix();
    Vector3d t(20, 5, -10);
    // 100 candidate correspondences, 60% of them wrong.
    std::vector<Vector3d> P, Q;
    for (int i = 0; i < 100; ++i) {
        Vector3d p(u(rng), u(rng), u(rng));
        P.push_back(p);
        Q.push_back(i < 40 ? Vector3d(R * p + t + Vector3d(noise(rng), noise(rng), noise(rng))) : Vector3d(u(rng), u(rng), u(rng)));
    }
    const double w = 0.4, prob = 0.999;
    int k = static_cast<int>(std::ceil(std::log(1 - prob) / std::log(1 - w * w * w)));
    std::uniform_int_distribution<int> pick(0, 99);
    Rigid best{Matrix3d::Identity(), Vector3d::Zero()};
    std::vector<int> bestIn;
    for (int it = 0; it < k; ++it) {
        int a = pick(rng), b = pick(rng), c = pick(rng);
        if (a == b || b == c || a == c) {
            continue;
        }
        Rigid T = kabsch({P[a], P[b], P[c]}, {Q[a], Q[b], Q[c]});
        std::vector<int> in;
        for (int i = 0; i < 100; ++i) {
            if ((T.R * P[i] + T.t - Q[i]).norm() < 2.0) {
                in.push_back(i);
            }
        }
        if (in.size() > bestIn.size()) {
            bestIn = in;
            best = T;
        }
    }
    std::vector<Vector3d> Pi, Qi;                                   // refit on all inliers
    for (int i : bestIn) {
        Pi.push_back(P[i]);
        Qi.push_back(Q[i]);
    }
    best = kabsch(Pi, Qi);
    Rigid naive = kabsch(P, Q);                                     // least squares on everything
    std::printf("iterations %d; inliers found %zu/40; RANSAC rotation error %.3f deg; naive LS error %.1f deg\n",
                k, bestIn.size(), Eigen::AngleAxisd(R.transpose() * best.R).angle() * 57.29578,
                Eigen::AngleAxisd(R.transpose() * naive.R).angle() * 57.29578);
    return 0;
}
```

---

## 5. Generalized-ICP

Point-to-point treats both clouds as exact points. Point-to-plane treats the target as locally planar. **GICP** (Segal, Haehnel & Thrun) models **both** surfaces as locally planar via covariances:

```text
dᵢ = R pᵢ + t − qᵢ
E  = Σᵢ dᵢᵀ (C_qᵢ + R C_pᵢ Rᵀ)⁻¹ dᵢ
C  = Rₙ · diag(ε, 1, 1) · Rₙᵀ      (ε ≈ 0.001: small variance along the local normal, unit variance in the tangent plane)
```

| Choice of covariances | Becomes |
|---|---|
| `C_p = 0, C_q = I` | point-to-point |
| `C_p = 0, C_q` = the normal projector `nnᵀ`, inverted as a limit | point-to-plane |
| both "flat discs" | plane-to-plane (GICP) |

**Why it helps:** when the two clouds are sampled *differently* (sparse probed points vs a dense model, or two scans), there is no exact point pairing. GICP tolerates that while keeping point-to-plane's fast convergence and adding robustness from the source side. Each iteration solves a weighted 6×6 Gauss–Newton step with Jacobian `[−[R p]×  I]` and weight matrix `Mᵢ = (C_q + R C_p Rᵀ)⁻¹`.

```cpp
#include <Eigen/Dense>
#include <Eigen/Geometry>
#include <cmath>
#include <cstdio>
#include <random>
#include <vector>

using Eigen::Matrix3d;
using Eigen::Vector3d;

double surf(double x, double y) { return 10 * std::sin(x / 18) * std::cos(y / 14); }
Vector3d surfN(double x, double y) {
    return Vector3d(-10 * std::cos(x / 18) / 18 * std::cos(y / 14), 10 * std::sin(x / 18) * std::sin(y / 14) / 14, 1).normalized();
}
Matrix3d discCov(const Vector3d& n, double eps = 1e-3) {           // R_n diag(eps, 1, 1) R_n^T
    return Matrix3d::Identity() - (1 - eps) * n * n.transpose();
}
Matrix3d skew(const Vector3d& v) {
    Matrix3d K;
    K << 0, -v(2), v(1), v(2), 0, -v(0), -v(1), v(0), 0;
    return K;
}

// mode 0: point-to-point, 1: point-to-plane, 2: GICP. Brute-force matching (small clouds).
int run(int mode, const std::vector<Vector3d>& src, const std::vector<Vector3d>& srcN, const std::vector<Vector3d>& tgt,
        const std::vector<Vector3d>& tgtN, Matrix3d& R, Vector3d& t) {
    for (int it = 1; it <= 200; ++it) {
        Eigen::Matrix<double, 6, 6> H = Eigen::Matrix<double, 6, 6>::Zero();
        Eigen::Matrix<double, 6, 1> g = Eigen::Matrix<double, 6, 1>::Zero();
        for (std::size_t i = 0; i < src.size(); ++i) {
            Vector3d p = R * src[i] + t;
            std::size_t j = 0;
            for (std::size_t k = 1; k < tgt.size(); ++k) {
                if ((tgt[k] - p).squaredNorm() < (tgt[j] - p).squaredNorm()) {
                    j = k;
                }
            }
            Vector3d d = p - tgt[j];
            Matrix3d M = Matrix3d::Identity();
            if (mode == 1) {
                M = tgtN[j] * tgtN[j].transpose() + 1e-6 * Matrix3d::Identity();
            } else if (mode == 2) {
                M = (discCov(tgtN[j]) + R * discCov(srcN[i]) * R.transpose()).inverse();
            }
            Eigen::Matrix<double, 3, 6> J;
            J << -skew(p), Matrix3d::Identity();                      // d(d)/d(omega, t), left perturbation
            H += J.transpose() * M * J;
            g += J.transpose() * M * d;
        }
        Eigen::Matrix<double, 6, 1> x = H.ldlt().solve(-g);
        Vector3d w = x.head<3>();
        Matrix3d dR = w.norm() > 1e-12 ? Eigen::AngleAxisd(w.norm(), w.normalized()).toRotationMatrix() : Matrix3d::Identity();
        R = dR * R;
        t = dR * t + x.tail<3>();
        if (x.norm() < 1e-7) {
            return it;
        }
    }
    return 200;
}

int main() {
    std::mt19937 rng(14);
    std::uniform_real_distribution<double> u(-40, 40);
    std::normal_distribution<double> noise(0, 0.15);
    std::vector<Vector3d> tgt, tgtN, src, srcN;
    for (int i = 0; i < 1500; ++i) {                                   // dense target samples
        double x = u(rng), y = u(rng);
        tgt.emplace_back(x, y, surf(x, y));
        tgtN.push_back(surfN(x, y));
    }
    Matrix3d Rt = Eigen::AngleAxisd(0.06, Vector3d(1, 0.4, -0.2).normalized()).toRotationMatrix();
    Vector3d tt(1.5, -1.0, 0.8);
    for (int i = 0; i < 120; ++i) {                                    // different, sparse samples
        double x = u(rng) * 0.8, y = u(rng) * 0.8;
        src.push_back(Rt.transpose() * (Vector3d(x, y, surf(x, y)) - tt) + Vector3d(noise(rng), noise(rng), noise(rng)));
        srcN.push_back(Rt.transpose() * surfN(x, y));
    }
    const char* names[] = {"point-to-point", "point-to-plane", "GICP          "};
    for (int mode = 0; mode < 3; ++mode) {
        Matrix3d R = Matrix3d::Identity();
        Vector3d t = Vector3d::Zero();
        int its = run(mode, src, srcN, tgt, tgtN, R, t);
        std::printf("%s: %3d iterations, rotation error %.3f deg, translation error %.3f mm\n", names[mode], its,
                    Eigen::AngleAxisd(Rt.transpose() * R).angle() * 57.29578, (t - tt).norm());
    }
    return 0;
}
```

With different sampling on the two sides, point-to-point stalls at about 1.2° and 1.6 mm, while point-to-plane and GICP both reach about 0.2° and 0.1 mm in 5–6 iterations. GICP's advantage grows with noisier and sparser sources (exercise 4).

---

## 6. A coarse-to-fine pipeline

```text
1. Validate input: enough points? spread? (degeneracy check, Level 10)
2. Coarse: landmarks (Level 9), and/or a global search (B&B over a bounded range, RANSAC on features)
3. Fine: GICP / point-to-plane ICP with annealed gating
4. Verify: RMS, inlier count, motion from coarse within limits, checkpoint distances
5. Report: success + quality metrics, or a specific failure reason
```

| Failure | Typical cause | Response |
|---|---|---|
| Global search hits its time limit | search space too large (no prior), too few distinctive points | bound the search around the coarse alignment; collect more distinctive regions |
| Fine stage diverges or stalls | wrong basin, too few inliers | report "insufficient data"; ask for more points in specific regions |
| Out of memory / slow | distance-field resolution too high | coarser grid, or a narrow band around the surface |
| Low RMS but wrong | symmetric surfaces, a local minimum | independent verification points; motion plausibility limits |

Heavy registration runs on a **worker thread**, never in the real-time loop (Level 17). If a shared resource such as a GPU context isn't thread-safe, guard it with a mutex, and support cancellation if the user starts collecting again.

---

## 7. Common mistakes

| Mistake | Effect | Fix |
|---|---|---|
| Unbounded global search | too slow for clinical use | constrain the range using the coarse alignment |
| Distance field too coarse | biased cost, residual error floor | refine near the surface; refine locally afterwards |
| Using the non-truncated distance | outliers dominate the cost | truncate/clamp, or use robust costs |
| RANSAC iterations from an optimistic `w` | misses the right model | estimate `w` conservatively; adapt k as the best inlier ratio improves |
| GICP covariance ε = 0 | singular matrices | small ε, e.g. 1e-3 |

---

## Quiz

:::quiz Global registration and GICP
? Why do we need a global method when ICP already converges?
- [ ] ICP is too slow
- [x] ICP converges only to the nearest local minimum; from outside its capture range it finds the wrong pose
- [ ] ICP can't handle rotations
> ICP is a local descent method. Global methods search the whole space.

? Why is a precomputed distance field useful for global search?
- [ ] it stores the correspondences
- [x] it makes evaluating a pose's cost a cheap lookup per point, with no nearest-neighbour search
- [ ] it removes the need for rotations
> Branch-and-bound evaluates huge numbers of candidate poses, so the per-pose cost must be tiny.

? In rotation branch-and-bound, what makes the lower bound valid?
- [ ] the distance field is convex
- [x] every rotation in a cube moves each point at most γ from its position under the cube's centre rotation, and the distance function is 1-Lipschitz
- [ ] the upper bound is always zero
> So `D(Rp) ≥ D(R_c p) − γ` for every rotation R in the cube.

? Which cube does best-first branch-and-bound expand next?
- [x] the open cube with the smallest lower bound
- [ ] the largest cube
- [ ] the cube with the largest upper bound
> It is the most promising region, and expanding it either finds a better solution or tightens the bound.

? RANSAC with inlier ratio 0.5 and samples of 3: about how many iterations give a 99.9% chance of drawing one all-inlier sample?
- [ ] 6
- [x] about 52
- [ ] about 1000
> `log(0.001)/log(1 − 0.125) ≈ 51.7`.

? GICP with source covariance 0 and target covariance equal to the identity reduces to:
- [x] point-to-point ICP
- [ ] point-to-plane ICP
- [ ] RANSAC
> The weight matrix becomes the identity, giving plain squared Euclidean distances.

? What does the small ε in GICP's `diag(ε, 1, 1)` represent?
- [ ] the noise of the tracker
- [x] the small uncertainty along the surface normal; large uncertainty in the tangent plane
- [ ] the step size
> Points can slide within the local plane, but not off it, and ε > 0 keeps the matrix invertible.
:::

---

## Practice

1. Implement the **gradient** of the trilinear distance field (by differentiating the interpolation weights), and verify it against central differences at 100 random points.
2. Extend the branch-and-bound example with a **time limit**, and report the gap between the best upper bound and the smallest open lower bound when it fires.
3. In the RANSAC example, adapt `k` online: after each improvement set `w = inliers/100`, and recompute the required iterations. How many iterations does it actually run?
4. In the GICP example, reduce the source to 30 points and raise the noise to 0.5 mm. Which method degrades most gracefully?

:::details Show solution
1. Each derivative comes from differentiating the weights. For example, `∂D/∂x = (1/h) Σ_corners D(corner) · (±1) · (fy or 1−fy)(fz or 1−fz)`, with +1 for corners at `dx = 1` and −1 at `dx = 0`. Central differences with a step well inside one cell (e.g. 0.01 h) should agree to about 1e-6. At cell boundaries the field is only C⁰, so pick points away from them.
2. Track `std::chrono::steady_clock` in the main loop. When the time is up, the gap is `bestUB − open.top().lb` (or 0 if the queue is empty), and its ratio to `bestUB` is the "optimality gap". Clinical systems report the result together with this gap, or fall back when it is large.
3. With the true inlier ratio of 0.4 discovered early, `k = log(0.001)/log(1 − 0.064) ≈ 105`. Adaptive RANSAC stops after about 105 iterations instead of a fixed, pessimistic count. Start from a conservative w such as 0.1 (k ≈ 6900) and watch k collapse as soon as a good model is found.
4. Point-to-plane and GICP stay close to each other and far ahead of point-to-point. GICP is usually the most stable when the sampling differs and the noise grows, because it also uses the source normals. Always compare on your own data. The test program in §5 is the template.
:::

---

## Papers & further reading

- **J. Yang, H. Li, D. Campbell, Y. Jia — "Go-ICP: A globally optimal solution to 3D ICP point-set registration,"** *IEEE TPAMI* 38(11), 2016 (ICCV 2013 version). Nested rotation/translation branch-and-bound with ICP refinement.
- **R. I. Hartley, F. Kahl — "Global optimization through rotation space search,"** *International Journal of Computer Vision* 82(1), 2009. The rotation uncertainty bounds.
- **A. Segal, D. Haehnel, S. Thrun — "Generalized-ICP,"** *Robotics: Science and Systems* (RSS), 2009.
- **M. A. Fischler, R. C. Bolles — "Random sample consensus,"** *Communications of the ACM* 24(6):381–395, 1981.
- **R. B. Rusu, N. Blodow, M. Beetz — "Fast Point Feature Histograms (FPFH) for 3D registration,"** *ICRA* 2009.
- **P. F. Felzenszwalb, D. P. Huttenlocher — "Distance transforms of sampled functions,"** *Theory of Computing* 8:415–428, 2012.
- **S. F. Frisken et al. — "Adaptively sampled distance fields,"** *SIGGRAPH* 2000.

## External resources

- **Go-ICP reference implementation** (github.com/yangjiaolong/Go-ICP).
- **Open3D** — "Global registration" tutorial (FPFH + RANSAC, then ICP refinement).
- **small_gicp / fast_gicp** (GitHub): efficient C++ GICP implementations.
