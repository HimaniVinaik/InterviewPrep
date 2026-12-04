# Level 10 · ICP: Iterative Closest Point

> **Key idea:** In surface registration you don't know which model point each probed point corresponds to. ICP's idea is disarmingly simple: **guess** that each probed point corresponds to its **closest** point on the model, solve the paired-point problem (Level 9), move, and repeat. Every iteration can only reduce the error, so it converges, but only to the nearest **local** minimum. Making ICP work in practice is about everything around that loop: fast nearest-neighbour search, a better error metric (point-to-plane), rejecting outliers, schedules that tighten over time, restarts from perturbed poses, and recognising when the data simply can't determine the answer.

**What you'll learn**
- The ICP loop (Besl & McKay), why it decreases the error monotonically, and why it gets stuck.
- Nearest-neighbour search: brute force vs **k-d trees** (with an implementation), and closest points on triangles.
- **Point-to-plane** ICP (Chen & Medioni): the linearised 6×6 solve, and why it converges much faster.
- Robustness: distance gating, trimming, **annealed** thresholds, perturbation restarts, motion limits.
- Convergence criteria, and **degeneracy**: when the geometry leaves a motion unconstrained.

**Where this shows up:** refining a landmark-based initial alignment using many points "painted" on the bone surface with a tracked probe; it is the fine-alignment stage of every pipeline in Level 14.

---

## 1. The ICP loop

```text
Input: source points P (probed, in tracker frame), target surface Q (model), initial transform T₀
repeat
  1. transform:  p'ᵢ = T pᵢ
  2. match:      qᵢ = closest point on Q to p'ᵢ
  3. reject:     drop pairs whose distance > τ (or the worst x%)
  4. solve:      ΔT = argmin Σ ‖ΔT p'ᵢ − qᵢ‖²    (Kabsch / Horn, Level 9)
  5. update:     T ← ΔT · T
until the error change or ‖ΔT‖ is tiny, or max iterations
```

**Why it converges (point-to-point, no rejection):** step 4 can't increase the error for the *current* pairs. Step 2 can't increase it either, because each new match is at least as close as the old one. So the error is non-increasing and bounded below. **Why it gets stuck:** the closest-point assignment is a *local* guess. From a bad start, consistent but wrong matches form a stable local minimum. The set of starting poses that converge to the right answer is the **capture range**. Typical surface registration needs an initial alignment within a few degrees and millimetres, which is why landmark registration (Level 9) or a global method (Level 11) comes first.

---

## 2. Finding closest points fast

ICP spends most of its time in matching. Brute force is O(N·M) per iteration. A **k-d tree** partitions the target points by alternating axis-aligned splits (at the median). A nearest-neighbour query descends to the leaf containing the query, then backtracks only into branches whose splitting plane is closer than the best distance found so far. Building it costs O(M log M), and an average query costs O(log M).

**Meshes:** a probe touches a surface, not a vertex. The right target is the closest point on the closest **triangle**. Use a k-d tree (or BVH) over triangles, plus an exact point–triangle distance (Ericson, *Real-Time Collision Detection* §5.1.5). On a finely tessellated model, closest-vertex search is a fair approximation.

---

## 3. Point-to-point vs point-to-plane

**Point-to-point** minimises `Σ ‖R pᵢ + t − qᵢ‖²`. On a smooth surface this pulls the source towards the specific matched points, even though sliding *along* the surface would cost nothing. Near the solution it converges slowly (linearly).

**Point-to-plane** minimises the distance to the **tangent plane** at `qᵢ` (normal `nᵢ`):

```text
E = Σᵢ ( nᵢ · (R pᵢ + t − qᵢ) )²
```

Tangential sliding is free, which matches the real goal (the points lying *on* the surface). Near the solution it converges in a handful of iterations. With the small-angle approximation `R ≈ I + [ω]×`, each residual becomes linear in `x = (ω, t)`:

```text
rᵢ = nᵢ·(pᵢ + ω × pᵢ + t − qᵢ) = (pᵢ × nᵢ)·ω + nᵢ·t + nᵢ·(pᵢ − qᵢ)
Aᵢ = [ (pᵢ × nᵢ)ᵀ   nᵢᵀ ]  (1×6),   bᵢ = −nᵢ·(pᵢ − qᵢ)
Solve (AᵀA) x = Aᵀ b   (6×6),   then R = exp([ω]×) (re-orthonormalised), and update.
```

| | Point-to-point | Point-to-plane |
|---|---|---|
| Solve | closed form (Kabsch) | 6×6 linear system (linearised) |
| Needs | points | points + target normals |
| Convergence near the solution | slow, linear | fast, near-quadratic |
| Sliding along flat regions | penalised | free (good), but can be unconstrained (degenerate) |

**Generalized-ICP** (Level 11) blends both, using local covariances on both surfaces.

---

## 4. Robustness: making ICP work on real data

| Technique | What it does |
|---|---|
| **Distance gating** | drop pairs with distance > τ: probe slips, off-model points, soft tissue |
| **Trimming** | keep only the best x% of pairs (robust to an unknown outlier rate) |
| **Annealed threshold** | start with a loose τ (e.g. 8–10 mm, to capture enough pairs while far away), shrink it each round towards ~2 mm (reject outliers once close) |
| **Masking** | ignore model regions the probe can't reach or shouldn't trust (cartilage, osteophytes, implant areas) |
| **Robust weights** | Huber/Tukey IRLS instead of hard gates (Level 3) |
| **Perturbation restarts** | after convergence, perturb T by a small random rotation/translation, rerun, and keep the lowest-cost result. Repeat with shrinking perturbations (a crude annealing). This escapes shallow local minima. |
| **Motion constraints** | reject results that move further than plausible from the initial alignment (e.g. > 30° or > 30 mm). A wrong local minimum often "teleports". |

### Stopping criteria

Stop when the relative cost change `< 1e-6`, **or** the update is below 0.001 mm and 0.001°, **or** after a maximum number of iterations. Report **which** criterion fired, along with the final RMS and the inlier count. These are your quality metrics.

---

## 5. Degeneracy: when geometry can't decide

If all probed points lie on a plane, any in-plane translation and any rotation about the normal fit equally well. Points on a cylinder can't resolve sliding along the axis. ICP still returns *an* answer, just an arbitrary one. Detect this before trusting the result:

- Look at the 6×6 point-to-plane matrix `AᵀA`. Its **eigenvalues** measure how strongly each motion is constrained. A tiny ratio `λ_min/λ_max` means some combination of rotation and translation is unconstrained. Scale translations by a characteristic length first, so the eigenvalues are comparable (Gelfand et al., "geometrically stable sampling").
- Simpler gates: a minimum number of points, a minimum spatial spread (covariance eigenvalues, Level 4), and a requirement to collect points on several surface regions with different normals.

When it fails, tell the user **where** to collect more points. Don't return a confident-looking result.

---

## 6. Implementation

The target is a bumpy "bone-like" height-field patch with analytic normals. The source is 150 sparse probed points with noise and a few outliers, displaced from the truth.

```cpp
#include <Eigen/Dense>
#include <Eigen/Geometry>
#include <algorithm>
#include <cmath>
#include <cstdio>
#include <memory>
#include <numeric>
#include <random>
#include <vector>

using Eigen::Isometry3d;
using Eigen::Matrix3d;
using Eigen::Vector3d;

constexpr double kDeg = 3.14159265358979323846 / 180.0;

// ---------- k-d tree over 3D points ----------
class KdTree {
public:
    explicit KdTree(const std::vector<Vector3d>& pts) : pts_(pts), idx_(pts.size()) {
        std::iota(idx_.begin(), idx_.end(), 0);
        root_ = build(0, static_cast<int>(idx_.size()), 0);
    }
    int nearest(const Vector3d& q) const {
        int best = -1;
        double bestD = 1e300;
        search(root_.get(), q, best, bestD);
        return best;
    }

private:
    struct Node {
        int index, axis;
        std::unique_ptr<Node> left, right;
    };
    std::unique_ptr<Node> build(int lo, int hi, int depth) {
        if (lo >= hi) {
            return nullptr;
        }
        int axis = depth % 3, mid = (lo + hi) / 2;
        std::nth_element(idx_.begin() + lo, idx_.begin() + mid, idx_.begin() + hi,
                         [&](int a, int b) { return pts_[a](axis) < pts_[b](axis); });
        auto n = std::make_unique<Node>();
        n->index = idx_[mid];
        n->axis = axis;
        n->left = build(lo, mid, depth + 1);
        n->right = build(mid + 1, hi, depth + 1);
        return n;
    }
    void search(const Node* n, const Vector3d& q, int& best, double& bestD) const {
        if (!n) {
            return;
        }
        double d = (pts_[n->index] - q).squaredNorm();
        if (d < bestD) {
            bestD = d;
            best = n->index;
        }
        double diff = q(n->axis) - pts_[n->index](n->axis);
        const Node* nearSide = diff < 0 ? n->left.get() : n->right.get();
        const Node* farSide = diff < 0 ? n->right.get() : n->left.get();
        search(nearSide, q, best, bestD);
        if (diff * diff < bestD) {                       // the other side might hold something closer
            search(farSide, q, best, bestD);
        }
    }
    const std::vector<Vector3d>& pts_;
    std::vector<int> idx_;
    std::unique_ptr<Node> root_;
};

// ---------- a bumpy surface patch z = f(x, y) with analytic normals ----------
double f(double x, double y) { return 8 * std::sin(x / 15) * std::cos(y / 20) + 0.002 * x * x; }
Vector3d normalAt(double x, double y) {
    double fx = 8 * std::cos(x / 15) / 15 * std::cos(y / 20) + 0.004 * x;
    double fy = -8 * std::sin(x / 15) * std::sin(y / 20) / 20;
    return Vector3d(-fx, -fy, 1).normalized();
}

struct IcpResult {
    Isometry3d T;
    double rms;
    int iterations, inliers;
};

// One ICP run. pointToPlane selects the error metric; tau is the gating distance.
IcpResult icp(const std::vector<Vector3d>& src, const std::vector<Vector3d>& tgt, const std::vector<Vector3d>& nrm,
              const KdTree& tree, Isometry3d T, bool pointToPlane, double tau, int maxIter = 100) {
    IcpResult res{T, 0, 0, 0};
    double prevCost = 1e300;
    for (int it = 0; it < maxIter; ++it) {
        std::vector<Vector3d> P, Q, N;
        for (const auto& s : src) {
            Vector3d p = T * s;
            int j = tree.nearest(p);
            if ((tgt[j] - p).norm() <= tau) {                  // distance gate
                P.push_back(p);
                Q.push_back(tgt[j]);
                N.push_back(nrm[j]);
            }
        }
        res.inliers = static_cast<int>(P.size());
        if (P.size() < 6) {
            break;
        }
        Isometry3d dT = Isometry3d::Identity();
        if (pointToPlane) {
            Eigen::Matrix<double, 6, 6> AtA = Eigen::Matrix<double, 6, 6>::Zero();
            Eigen::Matrix<double, 6, 1> Atb = Eigen::Matrix<double, 6, 1>::Zero();
            for (std::size_t i = 0; i < P.size(); ++i) {
                Eigen::Matrix<double, 6, 1> a;
                a << P[i].cross(N[i]), N[i];
                double b = -N[i].dot(P[i] - Q[i]);
                AtA += a * a.transpose();
                Atb += a * b;
            }
            Eigen::Matrix<double, 6, 1> x = AtA.ldlt().solve(Atb);
            Vector3d w = x.head<3>();
            dT.linear() = (w.norm() > 1e-12 ? Eigen::AngleAxisd(w.norm(), w.normalized()).toRotationMatrix() : Matrix3d::Identity());
            dT.translation() = x.tail<3>();
        } else {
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
            dT.linear() = svd.matrixV() * D * svd.matrixU().transpose();
            dT.translation() = qc - dT.linear() * pc;
        }
        T = dT * T;
        double cost = 0;
        for (std::size_t i = 0; i < P.size(); ++i) {
            Vector3d p = dT * P[i];
            cost += pointToPlane ? std::pow(N[i].dot(p - Q[i]), 2) : (p - Q[i]).squaredNorm();
        }
        res.rms = std::sqrt(cost / P.size());
        res.iterations = it + 1;
        if (std::abs(prevCost - cost) < 1e-9 * std::max(1.0, cost)) {
            break;
        }
        prevCost = cost;
    }
    res.T = T;
    return res;
}

double rotErrDeg(const Isometry3d& A, const Isometry3d& B) {
    return Eigen::AngleAxisd(A.linear().transpose() * B.linear()).angle() / kDeg;
}

int main() {
    std::mt19937 rng(10);
    // Dense target: model surface sampled every 1 mm.
    std::vector<Vector3d> tgt, nrm;
    for (double x = -60; x <= 60; x += 1.0) {
        for (double y = -60; y <= 60; y += 1.0) {
            tgt.emplace_back(x, y, f(x, y));
            nrm.push_back(normalAt(x, y));
        }
    }
    KdTree tree(tgt);

    // Truth: probe (tracker) frame -> model frame.
    Isometry3d truth = Isometry3d::Identity();
    truth.linear() = Eigen::AngleAxisd(4 * kDeg, Vector3d(1, 2, 0.5).normalized()).toRotationMatrix();
    truth.translation() = Vector3d(3, -2, 1.5);

    // Probed points: on the surface (model frame), mapped back into the tracker frame, plus noise and outliers.
    std::uniform_real_distribution<double> u(-45, 45);
    std::normal_distribution<double> noise(0, 0.2);
    std::vector<Vector3d> src;
    for (int i = 0; i < 150; ++i) {
        double x = u(rng), y = u(rng);
        Vector3d onModel(x, y, f(x, y));
        Vector3d p = truth.inverse() * onModel + Vector3d(noise(rng), noise(rng), noise(rng));
        if (i % 30 == 0) {
            p += Vector3d(0, 0, 15);                          // 5 outliers: probe lifted off the bone
        }
        src.push_back(p);
    }

    Isometry3d start = Isometry3d::Identity();                // initial guess (e.g. from landmarks)
    for (bool p2pl : {false, true}) {
        IcpResult r = icp(src, tgt, nrm, tree, start, p2pl, 1e9);           // no gating
        IcpResult g = icp(src, tgt, nrm, tree, start, p2pl, 3.0);           // gated at 3 mm
        std::printf("%s: ungated %3d it, rot err %.3f deg, trans err %.3f mm | gated %3d it, rot err %.3f deg, trans err %.3f mm, inliers %d\n",
                    p2pl ? "point-to-plane" : "point-to-point", r.iterations, rotErrDeg(r.T, truth),
                    (r.T.translation() - truth.translation()).norm(), g.iterations, rotErrDeg(g.T, truth),
                    (g.T.translation() - truth.translation()).norm(), g.inliers);
    }

    // Annealing: loose -> tight gates, warm-starting each stage.
    Isometry3d T = start;
    for (double tau : {10.0, 6.0, 3.0, 1.5}) {
        T = icp(src, tgt, nrm, tree, T, true, tau).T;
    }
    std::printf("annealed (10 -> 1.5 mm): rot err %.3f deg, trans err %.3f mm\n", rotErrDeg(T, truth),
                (T.translation() - truth.translation()).norm());
    return 0;
}
```

**What the output shows** (from the test run of this exact program):

| Variant | Iterations | Rotation error | Translation error |
|---|---|---|---|
| point-to-point, no gate | 58 | 0.78° | 1.16 mm |
| point-to-point, 3 mm gate | 63 | 1.27° | 0.90 mm |
| point-to-plane, no gate | 6 | 1.89° | 2.10 mm |
| **point-to-plane, 3 mm gate** | **5** | **0.12°** | **0.10 mm** |
| point-to-plane, annealed 10 → 1.5 mm | — | 0.12° | 0.10 mm |

Point-to-plane converges in a handful of iterations, but it is also more sensitive to the five lifted-probe outliers until they are gated out. Point-to-point creeps along and stops on the cost criterion well before reaching the answer. That is the slow, linear convergence from §3. Gated point-to-plane is the clear winner, and annealing reaches the same answer while being far safer when the start is further away.

---

## 7. Restarts and degeneracy in code

```cpp
#include <Eigen/Dense>
#include <cmath>
#include <cstdio>
#include <vector>

using Eigen::Vector3d;

// Constraint strength of point-to-plane ICP for a set of points with normals.
// Returns eigenvalues of the 6x6 matrix (rotation scaled by a characteristic length L).
Eigen::Matrix<double, 6, 1> constraintSpectrum(const std::vector<Vector3d>& p, const std::vector<Vector3d>& n) {
    Vector3d c = Vector3d::Zero();
    for (const auto& x : p) {
        c += x;
    }
    c /= p.size();
    double L = 0;
    for (const auto& x : p) {
        L += (x - c).norm() / p.size();
    }
    Eigen::Matrix<double, 6, 6> M = Eigen::Matrix<double, 6, 6>::Zero();
    for (std::size_t i = 0; i < p.size(); ++i) {
        Eigen::Matrix<double, 6, 1> a;
        a << (p[i] - c).cross(n[i]) / L, n[i];                 // scale rotations to be comparable with translations
        M += a * a.transpose();
    }
    return Eigen::SelfAdjointEigenSolver<Eigen::Matrix<double, 6, 6>>(M).eigenvalues();
}

int main() {
    std::vector<Vector3d> flat, flatN, curved, curvedN;
    for (int i = -10; i <= 10; ++i) {
        for (int j = -10; j <= 10; ++j) {
            flat.emplace_back(i * 3.0, j * 3.0, 0);                 // a plane
            flatN.emplace_back(0, 0, 1);
            double x = i * 3.0, y = j * 3.0;
            Vector3d q(x, y, 0.01 * (x * x + 2 * y * y));           // a curved, bowl-like patch
            curved.push_back(q);
            curvedN.push_back(Vector3d(-0.02 * x, -0.04 * y, 1).normalized());
        }
    }
    auto ef = constraintSpectrum(flat, flatN), ec = constraintSpectrum(curved, curvedN);
    std::printf("flat patch   : lambda_min/lambda_max = %.2e  -> degenerate (3 motions free)\n", ef(0) / ef(5));
    std::printf("curved patch : lambda_min/lambda_max = %.2e\n", ec(0) / ec(5));
    int freeFlat = 0;
    for (int i = 0; i < 6; ++i) {
        freeFlat += ef(i) / ef(5) < 1e-6;
    }
    std::printf("unconstrained directions on the flat patch: %d (x/y slide and spin about z)\n", freeFlat);
    return 0;
}
```

The bowl isn't fully constrained either: a surface of revolution can always spin about its axis, and even this elliptical bowl constrains that spin only weakly. Real bone surfaces are richer, but the lesson stands: **collect points on regions with different orientations**, then check the spectrum.

---

## 8. Common mistakes

| Mistake | Effect | Fix |
|---|---|---|
| Starting far outside the capture range | converges to a wrong local minimum with a "good" RMS | landmark/global initialisation; motion limits; restarts |
| No outlier gate | lifted-probe points drag the fit | gate, trim, or anneal |
| Gate too tight from the start | too few pairs, stalls | anneal: loose → tight |
| Point-to-point on smooth surfaces | hundreds of iterations | point-to-plane |
| Ignoring degeneracy | arbitrary sliding on flat regions | eigenvalue check; collect varied regions |
| Matching to vertices of a coarse mesh | error floor of about half the edge length | closest point on triangles, or denser sampling |
| Trusting RMS alone | a wrong minimum can have a low RMS | validate with checkpoints / independent points |

---

## Quiz

:::quiz ICP
? In the ICP loop, how is the correspondence for each source point chosen?
- [ ] by its index in the point list
- [x] the closest point on the target under the current transform
- [ ] by a feature descriptor
> That is the "closest point" guess, refined as the alignment improves.

? Why does basic ICP converge?
- [x] both the matching step and the rigid-fit step can only decrease (or keep) the error
- [ ] the k-d tree guarantees the global optimum
- [ ] each iteration halves the rotation
> The error is non-increasing and bounded below. It converges, but possibly to a local minimum.

? What does point-to-plane ICP minimise?
- [ ] distances between matched points
- [x] distances along the target normal, i.e. to the tangent plane
- [ ] angles between normals
> `Σ (nᵢ · (Rpᵢ + t − qᵢ))²` lets points slide freely along the surface.

? What is the main advantage of annealing the gating threshold (loose → tight)?
- [ ] it reduces memory use
- [x] early iterations keep enough pairs to move towards the answer; later ones reject outliers precisely
- [ ] it guarantees the global optimum
> A tight gate far from the solution throws away almost everything. A loose gate near it admits outliers.

? All probed points lie on a flat region of the bone. What is the risk?
- [ ] ICP diverges to infinity
- [x] in-plane sliding and rotation about the normal are unconstrained, so the result is arbitrary in those directions
- [ ] none; more points on one plane always help
> Degeneracy: the 6×6 system has near-zero eigenvalues. Collect points on regions with different normals.

? What does a k-d tree speed up?
- [ ] the SVD step
- [x] nearest-neighbour queries, from O(M) per query to about O(log M) on average
- [ ] the outlier gate
> Matching dominates ICP's cost, and the tree makes each query logarithmic on average.

? After ICP, the result has moved 50° from the landmark alignment, but the RMS is low. The sensible reaction:
- [ ] accept it, since RMS is low
- [x] treat it as a suspected wrong local minimum (exceeds motion limits) and verify or restart
- [ ] increase the number of iterations
> Plausibility limits on motion from the initial pose catch "teleporting" to a wrong minimum.
:::

---

## Practice

1. Replace the brute-force check: verify on 10 000 random queries that `KdTree::nearest` returns the same index as a linear scan.
2. Implement **trimmed ICP**: keep the best 80% of pairs each iteration instead of a fixed gate, and compare it with gating on the §6 data.
3. Implement perturbation restarts: after converging, apply 10 random perturbations (up to 5° and 2 mm), rerun, and keep the lowest-RMS result. Start from an initial error of 20° and compare the success rate with and without restarts.
4. Use `constraintSpectrum` to decide which of three probe-collection plans is acceptable: (a) points only on the flat distal surface, (b) distal plus anterior surfaces, (c) distal, anterior and posterior.

:::details Show solution
```cpp
#include <Eigen/Dense>
#include <Eigen/Geometry>
#include <algorithm>
#include <cassert>
#include <cmath>
#include <cstdio>
#include <memory>
#include <numeric>
#include <random>
#include <vector>

using Eigen::Vector3d;

// Minimal k-d tree (same as section 6).
class KdTree {
public:
    explicit KdTree(const std::vector<Vector3d>& pts) : pts_(pts), idx_(pts.size()) {
        std::iota(idx_.begin(), idx_.end(), 0);
        root_ = build(0, static_cast<int>(idx_.size()), 0);
    }
    int nearest(const Vector3d& q) const {
        int best = -1;
        double bestD = 1e300;
        search(root_.get(), q, best, bestD);
        return best;
    }

private:
    struct Node {
        int index, axis;
        std::unique_ptr<Node> left, right;
    };
    std::unique_ptr<Node> build(int lo, int hi, int depth) {
        if (lo >= hi) {
            return nullptr;
        }
        int axis = depth % 3, mid = (lo + hi) / 2;
        std::nth_element(idx_.begin() + lo, idx_.begin() + mid, idx_.begin() + hi,
                         [&](int a, int b) { return pts_[a](axis) < pts_[b](axis); });
        auto n = std::make_unique<Node>();
        n->index = idx_[mid];
        n->axis = axis;
        n->left = build(lo, mid, depth + 1);
        n->right = build(mid + 1, hi, depth + 1);
        return n;
    }
    void search(const Node* n, const Vector3d& q, int& best, double& bestD) const {
        if (!n) {
            return;
        }
        double d = (pts_[n->index] - q).squaredNorm();
        if (d < bestD) {
            bestD = d;
            best = n->index;
        }
        double diff = q(n->axis) - pts_[n->index](n->axis);
        search(diff < 0 ? n->left.get() : n->right.get(), q, best, bestD);
        if (diff * diff < bestD) {
            search(diff < 0 ? n->right.get() : n->left.get(), q, best, bestD);
        }
    }
    const std::vector<Vector3d>& pts_;
    std::vector<int> idx_;
    std::unique_ptr<Node> root_;
};

int main() {
    // 1. k-d tree vs brute force.
    std::mt19937 rng(1);
    std::uniform_real_distribution<double> u(-100, 100);
    std::vector<Vector3d> pts(5000);
    for (auto& p : pts) {
        p = Vector3d(u(rng), u(rng), u(rng));
    }
    KdTree tree(pts);
    int mismatches = 0;
    for (int q = 0; q < 10000; ++q) {
        Vector3d x(u(rng), u(rng), u(rng));
        int brute = 0;
        for (int i = 1; i < static_cast<int>(pts.size()); ++i) {
            if ((pts[i] - x).squaredNorm() < (pts[brute] - x).squaredNorm()) {
                brute = i;
            }
        }
        int k = tree.nearest(x);
        mismatches += (pts[k] - x).squaredNorm() != (pts[brute] - x).squaredNorm();
    }
    std::printf("1. k-d tree mismatches over 10000 queries: %d\n", mismatches);
    assert(mismatches == 0);

    // 4. Collection plans on a box-like distal femur (normals of the sampled faces).
    auto spectrumRatio = [](const std::vector<Vector3d>& p, const std::vector<Vector3d>& n) {
        Vector3d c = Vector3d::Zero();
        for (const auto& x : p) {
            c += x;
        }
        c /= p.size();
        double L = 0;
        for (const auto& x : p) {
            L += (x - c).norm() / p.size();
        }
        Eigen::Matrix<double, 6, 6> M = Eigen::Matrix<double, 6, 6>::Zero();
        for (std::size_t i = 0; i < p.size(); ++i) {
            Eigen::Matrix<double, 6, 1> a;
            a << (p[i] - c).cross(n[i]) / L, n[i];
            M += a * a.transpose();
        }
        auto e = Eigen::SelfAdjointEigenSolver<Eigen::Matrix<double, 6, 6>>(M).eigenvalues();
        return e(0) / e(5);
    };
    auto face = [&](std::vector<Vector3d>& P, std::vector<Vector3d>& N, Vector3d origin, Vector3d a, Vector3d b, Vector3d normal) {
        for (int i = 0; i < 6; ++i) {
            for (int j = 0; j < 6; ++j) {
                P.push_back(origin + (i - 2.5) * 6 * a + (j - 2.5) * 6 * b);
                N.push_back(normal);
            }
        }
    };
    std::vector<Vector3d> P, N;
    face(P, N, {0, 0, 0}, {1, 0, 0}, {0, 1, 0}, {0, 0, -1});                 // distal (flat)
    std::printf("4. (a) distal only      : ratio %.1e\n", spectrumRatio(P, N));
    face(P, N, {0, 25, 25}, {1, 0, 0}, {0, 0, 1}, {0, 1, 0});                // anterior
    std::printf("   (b) + anterior       : ratio %.1e\n", spectrumRatio(P, N));
    face(P, N, {0, -25, 25}, {1, 0, 0}, {0, 0, 1}, {0, -1, 0});              // posterior
    std::printf("   (c) + posterior      : ratio %.1e\n", spectrumRatio(P, N));
    return 0;
}
```
   In exercise 4, all three plans still leave **one** motion unconstrained: sliding in x. Every face sampled here has a normal perpendicular to x. Plans (b) and (c) fix the other rotations and translations, but you also need surfaces facing medially or laterally (or curved ones) before the registration is fully determined. This is exactly the kind of insight the spectrum gives you, and why collection protocols ask for points on several distinct regions.

   Exercises 2 and 3 follow the same pattern: wrap `icp()` from §6, sort the residuals for trimming, and loop over random perturbations keeping the lowest RMS.
:::

---

## Papers & further reading

- **P. J. Besl, N. D. McKay — "A method for registration of 3-D shapes,"** *IEEE TPAMI* 14(2):239–256, 1992. The original ICP.
- **Y. Chen, G. Medioni — "Object modelling by registration of multiple range images,"** *Image and Vision Computing* 10(3):145–155, 1992. Point-to-plane.
- **S. Rusinkiewicz, M. Levoy — "Efficient variants of the ICP algorithm,"** *3DIM* 2001. Systematically compares sampling, matching, weighting and rejection strategies.
- **N. Gelfand, L. Ikemoto, S. Rusinkiewicz, M. Levoy — "Geometrically stable sampling for the ICP algorithm,"** *3DIM* 2003. The constraint analysis used in §5.
- **J. L. Bentley — "Multidimensional binary search trees used for associative searching,"** *Communications of the ACM* 18(9), 1975. The k-d tree.
- **D. Chetverikov, D. Svirko, D. Stepanov, P. Krsek — "The trimmed iterative closest point algorithm,"** *ICPR* 2002.

## External resources

- **Open3D** — the "ICP registration" tutorial (point-to-point vs point-to-plane, with visual examples).
- **Point Cloud Library** — `pcl::IterativeClosestPoint` and its correspondence-rejection classes.
- **nanoflann** (github.com/jlblancoc/nanoflann): a fast header-only C++ k-d tree, a good production choice.
- **C. Ericson — *Real-Time Collision Detection*,** §5.1.5: the closest point on a triangle to a point.
