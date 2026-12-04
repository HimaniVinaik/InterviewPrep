# Level 6 · Homogeneous Transforms & Transform Chains

> **Key idea:** A rigid pose is a rotation plus a translation. Packing both into one **4×4 homogeneous matrix** turns "rotate, then shift" into a single multiplication, and turns long chains of poses into products of matrices. The whole art is **bookkeeping**: name every transform `aTb` ("from b to a"), compose so the inner letters cancel (`aTc = aTb · bTc`), and invert with the closed form. Most navigation bugs are not wrong maths but wrong order, wrong inverse, wrong memory layout or wrong side (left/right). This level gives you the rules and the tests that catch them.

**What you'll learn**
- The 4×4 homogeneous matrix, points (`w = 1`) vs directions (`w = 0`), and how normals transform.
- The `aTb` naming rule, composition, and the closed-form rigid inverse.
- Tracking chains: probe tip in bone, tool cutter in a workpiece, model mesh to camera.
- A small **transform graph** that answers "aTb" for any two frames.
- Static vs dynamic transforms, timing, and checkpoint verification.
- Pitfalls: row- vs column-major storage, multiplication-order conventions, mirroring for left/right sides, and mixed units.

**Where this shows up:** everywhere. Every pose from the tracking camera, every tool and anatomical calibration, every registration result and every implant plan is a node in a transform chain.

---

## 1. The homogeneous transform

```text
       [ R  t ]       [ r11 r12 r13 tx ]
aTb =  [ 0  1 ]   =   [ r21 r22 r23 ty ]          ᵃp = aTb · ᵇp   with   p = (x, y, z, 1)
                      [ r31 r32 r33 tz ]
                      [  0   0   0   1 ]
```

- **Points** have `w = 1`: they are rotated **and** translated, `ᵃp = R ᵇp + t`.
- **Directions** (axes, displacement vectors, velocities) have `w = 0`: they are only rotated, `ᵃv = R ᵇv`. Translating a direction is meaningless.
- **Surface normals** under a rigid transform also use just `R`. (Under non-uniform scaling they would need `(R⁻¹)ᵀ`. Rigid transforms never scale.)
- The columns of R are frame b's axes expressed in frame a, and `t` is frame b's **origin** expressed in frame a.

### The naming rule

Write a transform as `aTb`: **it takes coordinates in b and gives coordinates in a**. Then composition reads like cancelling fractions:

```text
aTc = aTb · bTc          (b cancels)
ᵃp  = aTb · bTc · ᶜp     (read right to left: c → b → a)
```

If the inner letters don't match (`aTb · cTd`), the product is meaningless, so the naming catches bugs at a glance.

### Inverse

```text
(aTb)⁻¹ = bTa = [ Rᵀ   −Rᵀt ]
                [ 0      1  ]
```

Don't use a general 4×4 inverse for rigid transforms: the closed form is exact, faster, and keeps `R` orthonormal. (`glm::inverse` and `Eigen::Isometry3d::inverse()` handle this for you, provided you use the right type.)

**Hand example.** `aTb` = rotate 90° about z, then translate by `(10, 0, 0)`:

```text
R = [0 −1 0; 1 0 0; 0 0 1],  t = (10, 0, 0)
ᵇp = (1, 0, 0)  →  ᵃp = R(1,0,0) + t = (0, 1, 0) + (10, 0, 0) = (10, 1, 0)
bTa: Rᵀ = [0 1 0; −1 0 0; 0 0 1],  −Rᵀt = −(0, −10, 0) = (0, 10, 0)
check: bTa · (10, 1, 0) = Rᵀ(10, 1, 0) + (0, 10, 0) = (1, −10, 0) + (0, 10, 0) = (1, 0, 0) ✓
```

---

## 2. Tracking chains

An optical tracking camera reports the pose of each **marker array** (rigid body) in the camera frame: `camTfemur`, `camTtibia`, `camTprobe`, `camTtool`. Everything else is derived from them.

```text
camera
  ├── camTfemur ──── femurTanat (anatomical calibration, Level 8) ── anatTmodel (registration) ── modelTimplant (plan)
  ├── camTtibia ──── tibiaTanat
  ├── camTprobe ──── probeTtip      (fixed tool calibration, Level 7)
  └── camTtool  ──── toolTcutter    (cutter centre offset)
```

### Probe tip in the bone frame

To record a landmark you need the tip **in the bone's own frame**. Then it stays valid when the leg moves:

```text
femurTtip = femurTcam · camTprobe · probeTtip = (camTfemur)⁻¹ · camTprobe · probeTtip
ᶠᵉᵐᵘʳp_tip = femurTtip · (0, 0, 0, 1)        (the tip is the origin of the "tip" frame)
```

The bone's tracker is rigidly fixed to the bone, so any point expressed in the femur-tracker frame is constant. That is why points are always **stored relative to the bone tracker**, never relative to the camera.

### Cutter in the workpiece / plan frame

```text
workpieceTcutter = (camTfemur · femurTworkpiece)⁻¹ · camTtool · toolTcutter
```

The cutting loop (Level 16) evaluates this every tracking frame, often hundreds of times per second.

### Displaying a registered model

```text
camTmodel = camTfemur · femurTanat · anatTmodel        (then the renderer applies view and projection)
```

---

## 3. A transform graph

Real systems keep frames in a **tree** (each frame has one parent, plus a transform `parentTchild`). Some edges are static (calibrations) and some dynamic (tracking). Finding `aTb` means walking up from both frames to a common ancestor:

```text
rootTa = rootT… · … · parentTa          (multiply down the path)
aTb    = (rootTa)⁻¹ · rootTb
```

```cpp
#include <Eigen/Geometry>
#include <cmath>
#include <cstdio>
#include <map>
#include <stdexcept>
#include <string>

using Eigen::AngleAxisd;
using Eigen::Isometry3d;
using Eigen::Vector3d;

constexpr double kDeg = 3.14159265358979323846 / 180.0;

// A frame tree: every frame stores its parent and parentTframe.
class TransformGraph {
public:
    void set(const std::string& parent, const std::string& child, const Isometry3d& parentTchild) {
        if (parent == child) {
            throw std::invalid_argument("a frame cannot be its own parent");
        }
        edges_[child] = {parent, parentTchild};
    }

    // rootTframe, walking up the tree.
    Isometry3d rootT(const std::string& frame) const {
        Isometry3d T = Isometry3d::Identity();
        std::string cur = frame;
        int guard = 0;
        while (edges_.count(cur)) {
            const auto& e = edges_.at(cur);
            T = e.second * T;                     // parentTcur * curTframe
            cur = e.first;
            if (++guard > 64) {
                throw std::runtime_error("cycle in transform graph");
            }
        }
        if (cur != root_) {
            throw std::runtime_error("frame '" + frame + "' is not connected to the root");
        }
        return T;
    }

    // aTb for any two connected frames.
    Isometry3d T(const std::string& a, const std::string& b) const {
        return rootT(a).inverse() * rootT(b);
    }

private:
    std::string root_ = "camera";
    std::map<std::string, std::pair<std::string, Isometry3d>> edges_;
};

Isometry3d pose(double rotDeg, const Vector3d& axis, const Vector3d& t) {
    Isometry3d T = Isometry3d::Identity();
    T.linear() = AngleAxisd(rotDeg * kDeg, axis.normalized()).toRotationMatrix();
    T.translation() = t;
    return T;
}

int main() {
    TransformGraph g;
    // Dynamic: tracking camera poses (mm).
    g.set("camera", "femur", pose(20, {0, 0, 1}, {100, 50, 1500}));
    g.set("camera", "probe", pose(-35, {1, 1, 0}, {140, 90, 1480}));
    // Static: tool calibration (tip 150 mm along the probe's -z axis).
    g.set("probe", "tip", pose(0, {0, 0, 1}, {0, 0, -150}));

    // 1. Probe tip in the femur frame: femurTtip * origin.
    Vector3d tipInFemur = g.T("femur", "tip") * Vector3d::Zero();
    std::printf("tip in femur frame = (%.2f, %.2f, %.2f) mm\n", tipInFemur.x(), tipInFemur.y(), tipInFemur.z());

    // 2. Same thing written out by hand: inv(camTfemur) * camTprobe * probeTtip.
    Isometry3d camTfemur = g.T("camera", "femur"), camTprobe = g.T("camera", "probe");
    Vector3d byHand = camTfemur.inverse() * camTprobe * Vector3d(0, 0, -150);
    std::printf("by hand            = (%.2f, %.2f, %.2f) mm\n", byHand.x(), byHand.y(), byHand.z());

    // 3. The leg moves; the landmark stored in the femur frame stays put relative to bone.
    Vector3d worldBefore = camTfemur * tipInFemur;
    g.set("camera", "femur", pose(35, {0, 1, 1}, {80, 70, 1450}));       // new tracking frame
    Vector3d worldAfter = g.T("camera", "femur") * tipInFemur;
    std::printf("landmark in camera: before (%.1f, %.1f, %.1f) after (%.1f, %.1f, %.1f) -- moves with the bone\n",
                worldBefore.x(), worldBefore.y(), worldBefore.z(), worldAfter.x(), worldAfter.y(), worldAfter.z());

    // 4. Round-trip tests that every transform library should pass.
    Isometry3d A = pose(33, {1, 2, 3}, {4, 5, 6});
    double err = ((A * A.inverse()).matrix() - Eigen::Matrix4d::Identity()).norm();
    Isometry3d closedForm = Isometry3d::Identity();
    closedForm.linear() = A.rotation().transpose();
    closedForm.translation() = -A.rotation().transpose() * A.translation();
    std::printf("A*inv(A) = I error %.1e; closed-form inverse matches: %s\n",
                err, closedForm.isApprox(A.inverse()) ? "yes" : "no");

    // 5. Points vs directions: a direction ignores translation.
    Vector3d dir(1, 0, 0);
    Vector3d rotatedDir = A.linear() * dir;                 // NOT A * dir
    std::printf("|A*dir - (rotated dir + t)| = %.1e (A*dir wrongly adds the translation)\n",
                ((A * dir) - (rotatedDir + A.translation())).norm());

    try {
        g.T("femur", "unknown_frame");
    } catch (const std::exception& e) {
        std::printf("lookup error caught: %s\n", e.what());
    }
    return 0;
}
```

---

## 4. Static vs dynamic transforms and timing

| Kind | Examples | Changes |
|---|---|---|
| Static (calibrated) | `probeTtip`, `toolTcutter`, implant CAD offsets | at calibration time only |
| Semi-static (computed) | `femurTanat`, `anatTmodel` (registration), the plan | when the user collects data or re-registers |
| Dynamic (tracked) | `camTfemur`, `camTtool` | every camera frame (tens to hundreds of Hz) |

- **Timing matters.** `femurTtip = inv(camTfemur) · camTprobe · …` is only valid if both camera poses come from the **same** frame. Mixing a femur pose from frame N with a probe pose from frame N+1 adds error proportional to the motion. Tracking systems timestamp each frame so consumers combine poses consistently.
- **Visibility.** If a marker array is hidden, its pose is invalid. Propagate validity flags (or `std::optional`) through chains, and don't silently reuse stale poses.
- **Checkpoint verification.** A small divot fixed to the bone is probed after registration. Its position is later re-measured and compared with the stored value. A difference above a threshold (millimetres, or degrees for axes) means a tracker has moved on the bone, so the user must re-register.

---

## 5. Conventions that cause real bugs

### Storage order vs multiplication convention

Two independent choices are often confused:

| Choice | Option A | Option B |
|---|---|---|
| **Memory layout** | column-major (GLM, Eigen default, OpenGL) | row-major (C arrays, many legacy libraries, DirectX) |
| **Vector convention** | column vectors: `p' = T p`, translation in the **last column** | row vectors: `p' = p T`, translation in the **last row** |

If you copy 16 numbers from a row-major buffer into a column-major matrix, you get the **transpose**. For a rotation, the transpose is the **inverse**: the object rotates the wrong way and the translation lands in the bottom row, where it does nothing. The typical symptoms are a constant angular error or "mirrored" motion. Convert explicitly at every library boundary, and test with a non-symmetric transform.

```cpp
#include <cmath>
#include <cstdio>
#include <glm/glm.hpp>
#include <glm/gtc/matrix_transform.hpp>
#include <glm/gtc/type_ptr.hpp>

int main() {
    // Build T = translate(10, 20, 30) * rotate(90 deg about z) in GLM (column-major).
    glm::dmat4 T = glm::translate(glm::dmat4(1.0), glm::dvec3(10, 20, 30));
    T = glm::rotate(T, glm::radians(90.0), glm::dvec3(0, 0, 1));

    auto clean = [](double v) { return std::abs(v) < 1e-12 ? 0.0 : v; };   // hide cos(90 deg) rounding noise
    const double* raw = glm::value_ptr(T);                   // memory order
    std::printf("memory: ");
    for (int i = 0; i < 16; ++i) {
        std::printf("%g ", clean(raw[i]));
    }
    std::printf("\ntranslation = column 3 = (%g, %g, %g) -> elements 12..14 in memory\n", T[3][0], T[3][1], T[3][2]);

    glm::dvec4 p = T * glm::dvec4(1, 0, 0, 1);
    std::printf("T * (1,0,0,1) = (%g, %g, %g)\n", p.x, p.y, p.z);

    // The classic bug: read the same 16 numbers as if row-major -> you get the transpose.
    glm::dmat4 wrong = glm::transpose(T);
    glm::dvec4 q = wrong * glm::dvec4(1, 0, 0, 1);
    std::printf("misread layout: (%g, %g, %g)  <- rotated the wrong way, translation lost\n", clean(q.x), clean(q.y), clean(q.z));

    glm::dmat4 Tinv = glm::inverse(T);
    glm::dvec4 back = Tinv * p;
    std::printf("round trip: (%g, %g, %g)\n", back.x, back.y, back.z);
    return 0;
}
```

### Left vs right: mirroring

The two knees are mirror images. To reuse a plan or a template designed for a right knee on a left knee, reflect across the sagittal plane with `M = diag(−1, 1, 1, 1)` (assuming x is the medial–lateral axis in the template frame). The mirrored plan is the conjugation:

```text
leftPlanT = M · rightPlanT · M        (M = M⁻¹)
```

The conjugation keeps the rotation proper (`det = +1`), because the two reflections cancel. Multiplying by `M` only **once** gives `det = −1`: a mirrored, left-handed frame that renders inside-out and breaks every cross product. Always check `det(R) = +1` after side conversions.

### Units

A calibration stored in metres and poses in millimetres put the tool tip 999 mm out. Keep one unit (mm), and convert at input/output boundaries with named constants.

---

## 6. Testing transforms

| Test | What it catches |
|---|---|
| `aTb · bTa ≈ I` | wrong inverse |
| `aTb · bTc · cTa ≈ I` around any loop | wrong composition order |
| a non-symmetric known transform maps a known point to its known image | transposition / layout bugs |
| `det(R) = +1`, `RᵀR ≈ I` | mirroring and drift |
| random property tests (1000 random poses) | edge cases you didn't think of |
| a physical phantom with known geometry | end-to-end calibration and registration (in real systems) |

---

## 7. Common mistakes

| Mistake | Symptom | Fix |
|---|---|---|
| `aTb · cTd` (letters don't cancel) | nonsense pose | rename variables; enforce the naming rule |
| Inverting the wrong side (`aTb⁻¹` vs `bTa`) | object moves opposite to the tool | draw the arrow; check with a known point |
| Applying the translation to a direction | axes drift when the bone moves | `w = 0`, or use `linear()` only |
| Mixing poses from different frames in time | jitter that grows with speed | use poses from the same timestamp |
| Row-/column-major mismatch | constant rotation error, missing translation | convert explicitly at boundaries; test non-symmetric T |
| Reflecting only once | `det = −1`, inside-out meshes | conjugate `M T M`; assert `det = +1` |

---

## Quiz

:::quiz Transforms and chains
? You have `camTfemur` and `camTprobe`. Which product gives the probe pose in the femur frame (`femurTprobe`)?
- [ ] `camTfemur · camTprobe`
- [ ] `camTprobe · inverse(camTfemur)`
- [x] `inverse(camTfemur) · camTprobe`
> `femurTprobe = femurTcam · camTprobe`, and `femurTcam = (camTfemur)⁻¹`. The inner "cam" letters cancel.

? What is the inverse of `[R t; 0 1]`?
- [ ] `[R⁻¹ −t; 0 1]`
- [x] `[Rᵀ −Rᵀt; 0 1]`
- [ ] `[Rᵀ t; 0 1]`
> Undo the translation, then the rotation: `p_b = Rᵀ(p_a − t) = Rᵀp_a − Rᵀt`.

? A surface normal is transformed by a rigid `aTb`. What do you apply to it?
- [x] only the rotation R
- [ ] R and then the translation t
- [ ] the inverse transpose of the full 4×4
> Directions have `w = 0`, so translation doesn't apply. For rigid motions the inverse transpose of R is R itself.

? A landmark should be stored in which frame so that it stays valid when the patient's leg moves?
- [ ] the camera frame
- [x] the bone tracker's frame
- [ ] the probe frame
> The bone tracker is rigidly attached to the bone, so coordinates relative to it don't change as the leg moves.

? A column-major 4×4 is read as if it were row-major. What happens to a rigid transform?
- [ ] nothing, because rigid transforms are symmetric
- [x] you get its transpose: the rotation is inverted and the translation ends up in the bottom row
- [ ] only the translation changes sign
> The transpose of a rotation is its inverse, and the translation column moves to the last row, where it has no effect with column vectors.

? To mirror a right-knee plan transform `T` for a left knee using the reflection `M`, which is correct?
- [ ] `M · T`
- [ ] `T · M`
- [x] `M · T · M`
> Conjugation keeps a proper rotation (det +1). A single reflection gives det −1.

? `aTb · bTc · cTa` should equal:
- [ ] `aTa` with a translation equal to the loop length
- [x] the identity (within rounding)
- [ ] `cTb`
> Going around a closed loop returns you to the starting frame. It's a powerful consistency test.
:::

---

## Practice

1. By hand: `camTfemur` = translation `(100, 0, 0)` (no rotation), `camTprobe` = 90° about z plus translation `(120, 30, 0)`, and the tip is at `(0, 0, −100)` in the probe frame. Find the tip in femur coordinates.
2. Extend `TransformGraph` with `isValid` flags on dynamic edges. A lookup through an invalid (occluded) edge should return `std::nullopt`.
3. Write a property test: for 1000 random rigid transforms A, B, C, check `(AB)C = A(BC)`, `(AB)⁻¹ = B⁻¹A⁻¹` and `det(R) = 1`.
4. A colleague's display shows a tool that rotates the wrong way while its translation is ignored. List two hypotheses, and a test that distinguishes them.
5. Mirror a right-side plan pose (30° about z, translation (12, 5, −3)) with `M = diag(−1, 1, 1)`. Compute `M T M`, and verify that it's a proper rigid transform and that it moves the mirrored point to the mirrored image.

:::details Show solution
1. The tip in the camera frame is `R_z(90°)(0, 0, −100) + (120, 30, 0) = (120, 30, −100)`, because a z-rotation leaves `(0, 0, −100)` unchanged. In the femur frame, subtract `(100, 0, 0)`: `(20, 30, −100)`.
4. Hypothesis A: a row/column-major mismatch (you get the transpose, so the rotation is inverted and the translation ends up in the bottom row). Hypothesis B: `aTb` used where `bTa` was needed (the rotation is inverted, but the translation is still applied, just differently). Test: feed a pure translation `(10, 0, 0)` with no rotation. Under A the tool doesn't move at all. Under B it moves by `−10`.
2., 3. and 5.:
```cpp
#include <Eigen/Geometry>
#include <cassert>
#include <cstdio>
#include <optional>
#include <random>

using Eigen::Isometry3d;
using Eigen::Matrix3d;
using Eigen::Quaterniond;
using Eigen::Vector3d;

// 2. Validity-aware composition: any invalid link invalidates the chain.
std::optional<Isometry3d> compose(std::optional<Isometry3d> a, std::optional<Isometry3d> b) {
    if (!a || !b) {
        return std::nullopt;
    }
    return *a * *b;
}

Isometry3d randomPose(std::mt19937& rng) {
    std::uniform_real_distribution<double> u(-100, 100);
    Isometry3d T = Isometry3d::Identity();
    T.linear() = Quaterniond::UnitRandom().toRotationMatrix();
    T.translation() = Vector3d(u(rng), u(rng), u(rng));
    return T;
}

int main() {
    std::mt19937 rng(1);
    // 2.
    std::optional<Isometry3d> camTfemur = std::nullopt;                // occluded this frame
    std::optional<Isometry3d> camTprobe = Isometry3d::Identity();
    auto femurTprobe = compose(camTfemur ? std::optional<Isometry3d>(camTfemur->inverse()) : std::nullopt, camTprobe);
    std::printf("2. occluded femur -> lookup %s\n", femurTprobe ? "valid (BUG)" : "rejected");

    // 3. Property tests.
    for (int i = 0; i < 1000; ++i) {
        Isometry3d A = randomPose(rng), B = randomPose(rng), C = randomPose(rng);
        assert(((A * B) * C).isApprox(A * (B * C), 1e-9));
        assert((A * B).inverse().isApprox(B.inverse() * A.inverse(), 1e-9));
        assert(std::abs(A.linear().determinant() - 1.0) < 1e-9);
    }
    std::printf("3. 1000 random property tests passed\n");

    // 5. Mirroring by conjugation.
    Isometry3d T = Isometry3d::Identity();
    T.linear() = Eigen::AngleAxisd(30 * 3.14159265358979323846 / 180, Vector3d::UnitZ()).toRotationMatrix();
    T.translation() = Vector3d(12, 5, -3);
    Matrix3d M = Vector3d(-1, 1, 1).asDiagonal();
    Isometry3d Tm = Isometry3d::Identity();
    Tm.linear() = M * T.linear() * M;
    Tm.translation() = M * T.translation();
    Vector3d p(7, -2, 4);
    Vector3d mirroredImage = M * (T * p);                // mirror of where T sends p
    Vector3d viaTm = Tm * (M * p);                        // Tm applied to the mirrored point
    std::printf("5. det = %.3f, mirrored mapping consistent: %s\n", Tm.linear().determinant(),
                mirroredImage.isApprox(viaTm) ? "yes" : "no");
    assert(std::abs(Tm.linear().determinant() - 1) < 1e-12);
    return 0;
}
```
:::

---

## Papers & further reading

- **J. J. Craig — *Introduction to Robotics: Mechanics and Control*** (4th ed., Pearson, 2017), chapter 2: spatial descriptions and transformations, with this "leading super/subscript" notation.
- **K. M. Lynch, F. C. Park — *Modern Robotics*** (2017), chapter 3: homogeneous transformations, twists and the matrix exponential.
- **T. Foote — "tf: The transform library,"** *IEEE TePRA* 2013. How ROS manages time-stamped transform trees, with ideas that apply to any tracking system.
- **R. H. Taylor, D. Stoianovici** (2003), the survey cited in Level 0, section on navigation and registration chains.

## External resources

- **Eigen** — `Transform`, `Isometry3d` and `Affine3d` in the Geometry module.
- **GLM** — `glm::translate`, `glm::rotate`, `glm::inverse`, `glm::value_ptr`; the GLM manual's section on matrix layout.
- **ROS 2 `tf2` tutorials** (docs.ros.org): practical transform-tree concepts (frames, static vs dynamic, lookups at a time).
