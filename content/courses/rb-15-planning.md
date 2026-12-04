# Level 15 · Alignment, Implant Planning & Gap Balancing

> **Key idea:** Once the bones are registered, planning places each implant as a **rigid transform** relative to the bone's anatomical frame. That placement fixes the resection planes, which fix how much bone is removed and how the limb will be aligned. It also fixes the **gaps** between the components, which decide whether the knee will be stable and balanced through its range of motion. These goals conflict (perfect alignment vs balanced gaps vs minimal bone removal), so planning is a **constrained, weighted optimisation** that the surgeon steers. This level gives you the geometry and the optimisation in a deliberately simplified, generic form.

> **Note:** This lesson teaches geometry and optimisation concepts with **toy models**. Real implant planning depends on implant-specific geometry, validated clinical targets and surgeon judgement. Nothing here is clinical guidance.

**What you'll learn**
- Lower-limb alignment: mechanical axes, HKA, LDFA, MPTA, joint-line obliquity, and the **CPAK** classification.
- Alignment philosophies (mechanical, kinematic, restricted/functional) as different *targets* for the same maths.
- Implants as transforms: pose parameters, sizes, and how a cut plane moves from implant to bone coordinates.
- Resection depth and cut angles from planes and reference points.
- Gap metrics (medial/lateral, extension/flexion) and gap balance.
- Weighted planning objectives with constraints, and how the weights change the plan.

---

## 1. Lower-limb alignment in the coronal plane

| Quantity | Definition | Typical value* |
|---|---|---|
| Femoral mechanical axis | hip centre → femoral knee centre (Level 7/8) | — |
| Tibial mechanical axis | tibial knee centre → ankle centre (midpoint of the malleoli) | — |
| **mHKA** (hip–knee–ankle) | angle between the two mechanical axes; 180° = straight | about 1–2° varus on average |
| **mLDFA** | lateral angle between the femoral mechanical axis and the distal femoral joint line | about 85–90° |
| **MPTA** | medial angle between the tibial mechanical axis and the proximal tibial joint line | about 85–90° |
| **JLCA** | angle between the femoral and tibial joint lines | about 0–2° |

*Population ranges vary between studies and ethnic groups; quoted only for intuition.

Approximately: `mHKA deviation ≈ (MPTA − mLDFA) + JLCA`. In the coronal plane, the limb's overall varus or valgus comes from the femur's distal joint line, the tibia's proximal joint line, and the soft-tissue opening between them.

### The CPAK classification

**CPAK — Coronal Plane Alignment of the Knee** (MacDessi et al., 2021) classifies knees into **9 phenotypes** using two numbers computed from the bony joint lines:

```text
aHKA (arithmetic HKA) = MPTA − mLDFA        < −2°: varus   −2…+2°: neutral   > +2°: valgus
JLO  (joint-line obliquity) = MPTA + mLDFA  < 177°: apex distal   177…183°: neutral   > 183°: apex proximal
```

|  | aHKA varus | aHKA neutral | aHKA valgus |
|---|---|---|---|
| **JLO apex distal** | I | II | III |
| **JLO neutral** | IV | V | VI |
| **JLO apex proximal** | VII | VIII | IX |

Because it ignores the soft-tissue term (JLCA), aHKA estimates the **constitutional** (pre-arthritic) alignment. Planning philosophies use it to decide how much of a patient's natural alignment to restore.

> **Terminology note:** Some internal or product documents use "CPAK" with other expansions. Your source notes flagged one such use as needing verification. In the peer-reviewed literature, CPAK is the coronal-plane classification above. Always check which definition a document means.

### Alignment philosophies, as targets for the optimiser

| Philosophy | Target |
|---|---|
| Mechanical alignment | cuts perpendicular to each mechanical axis, so mHKA ≈ 180° and a neutral JLO |
| Kinematic alignment | restore the patient's own (pre-arthritic) joint lines, whatever the alignment |
| Restricted / functional alignment | restore the patient's own alignment, but only within safe bounds (e.g. ±3° from neutral), adjusting to balance the gaps |

Mathematically these are the **same** optimisation with different targets, bounds and weights (§5).

```cpp
#include <cmath>
#include <cstdio>
#include <string>

constexpr double kPi = 3.14159265358979323846;

struct V2 {
    double x, y;                                  // coronal plane: x = lateral (+), y = proximal (+), mm
};
V2 operator-(V2 a, V2 b) { return {a.x - b.x, a.y - b.y}; }
double dot(V2 a, V2 b) { return a.x * b.x + a.y * b.y; }
double cross(V2 a, V2 b) { return a.x * b.y - a.y * b.x; }
double angleDeg(V2 a, V2 b) { return std::atan2(std::abs(cross(a, b)), dot(a, b)) * 180 / kPi; }

struct Landmarks {
    V2 hip, kneeF, medCondyle, latCondyle;        // femur
    V2 kneeT, medPlateau, latPlateau, ankle;      // tibia
};

std::string cpak(double aHKA, double jlo) {
    int col = aHKA < -2 ? 0 : (aHKA <= 2 ? 1 : 2);
    int row = jlo < 177 ? 0 : (jlo <= 183 ? 1 : 2);
    const char* names[] = {"I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX"};
    return names[row * 3 + col];
}

void report(const char* name, const Landmarks& L) {
    double ldfa = angleDeg(L.hip - L.kneeF, L.latCondyle - L.medCondyle);     // lateral angle, above the joint line
    double mpta = angleDeg(L.ankle - L.kneeT, L.medPlateau - L.latPlateau);   // medial angle, below the joint line
    double hkaInner = angleDeg(L.hip - L.kneeF, L.ankle - L.kneeT);           // 180 = straight
    // Varus if the knee lies lateral to the hip-ankle line (for this right-leg, x-lateral convention).
    double side = cross(L.ankle - L.hip, L.kneeF - L.hip);
    double dev = (180.0 - hkaInner) * (side > 0 ? -1 : 1);                    // knee lateral of the line = varus (negative)
    double aHKA = mpta - ldfa, jlo = mpta + ldfa;
    std::printf("%-8s mLDFA %.1f  MPTA %.1f  mHKA dev %+.1f  aHKA %+.1f  JLO %.1f  -> CPAK %s\n",
                name, ldfa, mpta, dev, aHKA, jlo, cpak(aHKA, jlo).c_str());
}

// Build a consistent right-leg limb from chosen joint-line angles, with parallel joint lines (JLCA = 0).
Landmarks makeLimb(double ldfaDeg, double mptaDeg) {
    auto rot = [](V2 v, double deg) {
        double c = std::cos(deg * kPi / 180), s = std::sin(deg * kPi / 180);
        return V2{c * v.x - s * v.y, s * v.x + c * v.y};
    };
    V2 kneeF{0, 0}, hip{0, 430};                                       // femoral mechanical axis vertical
    V2 L = rot(V2{0, 1}, -ldfaDeg);                                    // joint line at angle LDFA from the axis, towards lateral (+x)
    V2 kneeT{0, -4};
    V2 medDir{-L.x, -L.y};
    V2 w = rot(medDir, mptaDeg);                                       // tibial axis at angle MPTA from the medial joint line...
    if (w.y > 0) {
        w = rot(medDir, -mptaDeg);                                     // ...on the distal side
    }
    return {hip, kneeF, {-22 * L.x, -22 * L.y}, {22 * L.x, 22 * L.y},
            kneeT, {kneeT.x - 22 * L.x, kneeT.y - 22 * L.y}, {kneeT.x + 22 * L.x, kneeT.y + 22 * L.y},
            {kneeT.x + 394 * w.x, kneeT.y + 394 * w.y}};
}

int main() {
    report("neutral", makeLimb(90, 90));
    report("varus", makeLimb(89, 85));                                  // constitutional varus from the tibia
    report("valgus", makeLimb(86, 89));
    report("apex-dist", makeLimb(84, 87));
    return 0;
}
```

---

## 2. Implants as transforms

Each component has its own CAD frame. Planning chooses `anatTimplant`, the implant's pose in the bone's anatomical frame (Level 8). Write it as small, clinically meaningful parameters, composed in a fixed, documented order:

```text
anatTimplant = Translate(ML, AP, PD) · Rz(rotation) · Rx(flexion) · Ry(varus/valgus) · sizeOffset(size)
```

- **Size** is discrete (from an implant catalogue: AP and ML dimensions, thickness, mesh). Planning loops over the plausible sizes and optimises the continuous pose for each.
- Clinicians edit the parameters ("1° more valgus", "2 mm proximal"), and the code recomposes the transform. Never let users edit matrices directly.
- Store parameters **and** the resulting transform, with frame names and units (§6).

### Cut planes

Each component defines resection planes in its own frame (normal `nᵢ`, a point `pᵢ`). Transforming a plane is the same as transforming its normal (as a direction) and its point:

```text
n_anat = R nᵢ,      p_anat = R pᵢ + t
resection depth at a bone reference point B = n_anat · (B − p_anat)   (positive = bone removed above the plane)
```

Cut angles relative to an anatomical axis follow from dot products. The coronal angle between the distal-cut normal and the mechanical axis is the cut's varus/valgus. The sagittal angle between the tibial cut and the tibia's perpendicular is the posterior slope.

```cpp
#include <Eigen/Dense>
#include <Eigen/Geometry>
#include <cmath>
#include <cstdio>

using Eigen::AngleAxisd;
using Eigen::Isometry3d;
using Eigen::Vector3d;

constexpr double kDeg = 3.14159265358979323846 / 180.0;

// Femoral component pose in the femur anatomical frame (x lateral, y anterior, z proximal = mechanical axis).
Isometry3d femoralPose(double varusDeg, double flexionDeg, double rotationDeg, const Vector3d& t) {
    Isometry3d T = Isometry3d::Identity();
    T.linear() = (AngleAxisd(rotationDeg * kDeg, Vector3d::UnitZ()) * AngleAxisd(flexionDeg * kDeg, Vector3d::UnitX()) *
                  AngleAxisd(varusDeg * kDeg, Vector3d::UnitY())).toRotationMatrix();
    T.translation() = t;
    return T;
}

int main() {
    // The distal cut plane in implant coordinates: z = 0, normal +z (bone above the plane is removed).
    Vector3d nImp(0, 0, 1), pImp(0, 0, 0);
    // Distal condyle reference points (most distal medial and lateral points), anatomical frame, mm.
    Vector3d medDistal(-22, 5, -1.0), latDistal(22, 5, 1.0);

    for (double varus : {0.0, 2.0}) {
        // Place the cut 9 mm above the more prominent (lower) distal condyle, along the mechanical axis.
        Isometry3d T = femoralPose(varus, 3.0, 0.0, Vector3d(0, 0, -1.0 + 9.0));
        Vector3d n = T.linear() * nImp, p = T * pImp;
        double depthMed = n.dot(p - medDistal) * -1.0, depthLat = n.dot(p - latDistal) * -1.0;
        // Coronal angle of the cut normal relative to the mechanical axis (project onto the x-z plane).
        double coronal = std::atan2(n.x(), n.z()) / kDeg;
        double sagittal = std::atan2(-n.y(), n.z()) / kDeg;
        std::printf("varus param %.0f deg: resection medial %.2f mm, lateral %.2f mm; cut tilt coronal %+.2f deg, sagittal %+.2f deg\n",
                    varus, -depthMed, -depthLat, coronal, sagittal);
    }
    return 0;
}
```

A 2° coronal tilt of the cut changes the resection on two condyles 44 mm apart by about `44 · tan 2° ≈ 1.5` mm of difference. Small angles create millimetre-scale gap differences, which is why angles and gaps must be optimised together.

---

## 3. Gaps

After resection and trial implants, the **gap** is the space between the femoral component and the tibial insert when the ligaments are tensioned. It is measured along the joint's long axis, at the medial and lateral compartments, in **extension** (~0°) and **flexion** (~90°).

| Goal | Expressed as |
|---|---|
| Balanced in extension | `gap_med(0°) ≈ gap_lat(0°)` |
| Balanced in flexion | `gap_med(90°) ≈ gap_lat(90°)` |
| Equal extension and flexion | `gap(0°) ≈ gap(90°)` ("rectangular, equal gaps") |
| Appropriate laxity | gaps close to a target (e.g. about 0–2 mm under load), neither tight nor loose |

**Measurement.** With both bones tracked, a tensioning or distraction device spreads the joint with a known force. At each pose, the relative transform femur→tibia (Level 8) gives the distance between the planned component surfaces at medial and lateral points. Recording this through the range of motion predicts the post-operative gaps for any candidate plan.

**Toy model** (coronal, extension only). The pre-resection distracted gap is `g_m, g_l` (medial, lateral). Bone removed by the femoral and tibial cuts adds space. The components take it away:

```text
gap_m = g_m + r_f(−w) + r_t(−w) − (t_f + t_t)
gap_l = g_l + r_f(+w) + r_t(+w) − (t_f + t_t)
r_f(x) = d_f + x·tan θ_f      (femoral resection; θ_f = coronal tilt of the femoral cut)
r_t(x) = d_t − x·tan θ_t      (tibial resection; θ_t = coronal tilt of the tibial cut)
```

(Opposite signs, because the two cuts face each other. w = half the distance between the compartments.)

---

## 4. Planning as weighted, constrained optimisation

Decision variables `x` (component angles, positions, sizes) feed a weighted objective with hard bounds:

```text
J(x) = w_gap · J_gap(x) + w_align · J_align(x) + w_bone · J_bone(x)
   J_gap   = (gap_m − target)² + (gap_l − target)² + (gap_m − gap_l)²        (+ the same in flexion)
   J_align = (limb deviation − target)² + (joint-line obliquity − target)²
   J_bone  = (resection − nominal)² on each side                                (don't over- or under-resect)
subject to   |θ| ≤ bounds (e.g. ±3° from the target), resection depths within [min, max], size ∈ catalogue
```

- **The weights encode the philosophy.** A large `w_align` with a neutral target behaves like mechanical alignment. A large `w_gap` with relaxed bounds behaves like functional or gap-balancing alignment.
- **Hard bounds** are safety rules, not preferences: never "trade" them off in the weighted sum.
- Low-dimensional, bounded problems like this one can be solved by **grid search** (exhaustive and explainable), by projected gradient methods, or by Nelder–Mead on a bounded parameterisation (Level 12).
- Show the surgeon **the trade-off**: what you gain in balance for each degree away from neutral. That's more useful than a single "optimal" answer.

```cpp
#include <cmath>
#include <cstdio>
#include <initializer_list>

constexpr double kDeg = 3.14159265358979323846 / 180.0;

struct Plan {
    double thetaF, thetaT, dF, dT;                 // femoral/tibial coronal cut tilts (deg), resection depths (mm)
};

struct Knee {
    double gMed, gLat;                             // pre-resection distracted gaps (mm)
    double halfWidth;                              // compartment half-separation (mm)
    double tF, tT;                                 // component thicknesses (mm)
};

void gaps(const Knee& k, const Plan& p, double& gm, double& gl) {
    auto rf = [&](double x) { return p.dF + x * std::tan(p.thetaF * kDeg); };
    auto rt = [&](double x) { return p.dT - x * std::tan(p.thetaT * kDeg); };
    gm = k.gMed + rf(-k.halfWidth) + rt(-k.halfWidth) - (k.tF + k.tT);
    gl = k.gLat + rf(+k.halfWidth) + rt(+k.halfWidth) - (k.tF + k.tT);
}

Plan optimise(const Knee& k, double wGap, double wAlign, double wBone, double bound) {
    const double target = 1.0;                     // desired gap under load (mm)
    Plan best{0, 0, 0, 0};
    double bestJ = 1e300;
    for (double tf = -bound; tf <= bound + 1e-9; tf += 0.25) {
        for (double tt = -bound; tt <= bound + 1e-9; tt += 0.25) {
            for (double df = 6; df <= 12 + 1e-9; df += 0.25) {          // hard bounds on resection depth
                for (double dt = 6; dt <= 12 + 1e-9; dt += 0.25) {
                    Plan p{tf, tt, df, dt};
                    double gm, gl;
                    gaps(k, p, gm, gl);
                    double jGap = std::pow(gm - target, 2) + std::pow(gl - target, 2) + std::pow(gm - gl, 2);
                    double limb = tf + tt;                               // toy: limb deviation from neutral (deg)
                    double jlo = tt - tf;                                // toy: joint-line obliquity (deg)
                    double jAlign = limb * limb + jlo * jlo;             // mechanical ideal: both zero
                    double jBone = std::pow(df - 9, 2) + std::pow(dt - 9, 2);
                    double J = wGap * jGap + wAlign * jAlign + wBone * jBone;
                    if (J < bestJ) {
                        bestJ = J;
                        best = p;
                    }
                }
            }
        }
    }
    return best;
}

int main() {
    // A knee with a tight medial side under distraction (varus-type soft tissues).
    Knee k{2.0, 5.0, 22.0, 9.0, 10.0};
    struct Cfg { const char* name; double wGap, wAlign, wBone, bound; };
    for (Cfg c : {Cfg{"alignment-first (bounds 0 deg)", 1, 10, 0.1, 0.0}, Cfg{"alignment-first (bounds 3 deg)", 1, 10, 0.1, 3.0},
                  Cfg{"balance-first   (bounds 3 deg)", 10, 1, 0.1, 3.0}}) {
        Plan p = optimise(k, c.wGap, c.wAlign, c.wBone, c.bound);
        double gm, gl;
        gaps(k, p, gm, gl);
        std::printf("%s: tilts F %+.2f T %+.2f deg (limb %+.2f, JLO %+.2f), depths F %.2f T %.2f mm -> gaps med %.2f lat %.2f mm\n",
                    c.name, p.thetaF, p.thetaT, p.thetaF + p.thetaT, p.thetaT - p.thetaF, p.dF, p.dT, gm, gl);
    }
    return 0;
}
```

Result of this exact program, for a knee that is 3 mm tighter medially:

| Preset | Femoral / tibial tilt | Limb | Joint-line obliquity | Gaps medial / lateral |
|---|---|---|---|---|
| Alignment-first, cuts forced square (bounds 0°) | 0° / 0° | 0° | 0° | −0.50 / 2.50 mm |
| Alignment-first, bounds ±3° | −0.25° / +0.25° | 0° | 0.5° | −0.31 / 2.31 mm |
| Balance-first, bounds ±3° | −1.75° / +1.75° | 0° | 3.5° | 0.84 / 1.16 mm |

The insight hides in the toy geometry. Tilting the two cuts in **opposite** directions leaves the limb straight but makes the **joint line oblique**, and that is what changes the medial–lateral balance. A mechanical, square-cut plan keeps everything neutral but leaves a 3 mm imbalance, which in practice is addressed by soft-tissue release (not modelled here). A balance-first plan restores balance by accepting joint-line obliquity, the essence of the kinematic and functional philosophies. Same knee, different weights, different plans, each with an explicit cost. That is the conversation planning software has to support. (The first version of this toy had no obliquity term, so it found the opposite-tilt "free lunch" with no visible cost. An objective that omits a real consequence will happily exploit it.)

---

## 5. Plan persistence and safety

- Store the **parameters**, the derived transforms, the implant identifiers and sizes, the frames, units, software version and timestamp: everything needed to reproduce the plan exactly.
- **Version** plans: every edit creates a new revision. The cutting stage uses exactly the accepted revision (identified by a hash).
- Re-validate on load: transforms must be proper rigid (`det = +1`), depths and angles within bounds, and implants present in the catalogue.
- If the plan changes during cutting, the cutting volume must be **rebuilt** before cutting resumes (Level 16).

---

## 6. Common mistakes

| Mistake | Effect | Fix |
|---|---|---|
| Mixing up the medial/lateral conventions for left and right legs | varus reported as valgus | define angles from landmarks in a side-independent way; test both sides |
| Composing pose parameters in an undocumented order | edits behave unpredictably | one fixed, documented order; round-trip tests |
| Transforming a plane's normal like a point | normal gains the translation | normals are directions: rotate only |
| Putting safety limits inside the weighted sum | they can be "traded" | hard constraints / bounds |
| Optimising angles and depths separately | balanced in one, unbalanced in the other | optimise jointly; show trade-offs |
| Storing only the final matrix | the plan can't be explained or edited | store the parameters and the transform |

---

## Quiz

:::quiz Planning
? A knee has MPTA = 85° and mLDFA = 89°. What are aHKA and JLO?
- [ ] aHKA +4°, JLO 176°
- [ ] aHKA −4°, JLO 180°
- [x] aHKA −4° (varus), JLO 174° (apex distal)
- [ ] aHKA +4°, JLO 174°
> aHKA = MPTA − mLDFA = −4°, and JLO = MPTA + mLDFA = 174° (< 177°, apex distal).

? Which CPAK phenotype is that knee?
- [x] I (varus, apex distal)
- [ ] V
- [ ] IX
- [ ] II
> Varus column, apex-distal row: Type I.

? In the peer-reviewed literature, CPAK stands for:
- [ ] Cruciate-Preserving Arthroplasty Kinematics
- [x] Coronal Plane Alignment of the Knee
- [ ] Combined Posterior Axis Kinematics
> MacDessi et al., Bone & Joint Journal, 2021.

? A cut plane `(nᵢ, pᵢ)` in implant coordinates is moved into bone coordinates by `(R, t)`. How do the normal and the point transform?
- [ ] both as `R x + t`
- [x] normal `R nᵢ`, point `R pᵢ + t`
- [ ] normal `Rᵀ nᵢ`, point `pᵢ + t`
> A normal is a direction (no translation); a point gets both.

? What is a "balanced" extension gap?
- [ ] the femoral component is larger than the tibial one
- [x] the medial and lateral gaps are approximately equal under the applied tension
- [ ] zero gap everywhere
> Balance means comparable medial and lateral spaces (plus appropriate laxity, and similar flexion gaps).

? Why must alignment limits be hard constraints rather than terms in the weighted objective?
- [ ] it makes the optimiser faster
- [x] safety limits must never be traded off against other goals, however large the gain elsewhere
- [ ] weighted sums can't contain angles
> A weighted term can always be outweighed. Bounds can't.

? Two planning presets give different plans for the same knee. What is the most likely reason?
- [ ] a bug, since there is only one correct plan
- [x] different weights and bounds encode different alignment philosophies
- [ ] different random seeds
> The objective's weights and bounds express the surgeon's chosen philosophy.
:::

---

## Practice

1. **By hand.** Classify these knees with CPAK: (a) MPTA 87, mLDFA 87; (b) MPTA 90, mLDFA 85; (c) MPTA 84, mLDFA 91.
2. Extend the alignment report so that it works for a **left** leg (x still lateral, so the medial side is +x). Verify that mirrored landmarks give identical angles.
3. In the gap toy model, add a **flexion** gap with its own pre-resection gaps and a femoral rotation parameter that changes the posterior resections, and optimise extension and flexion together.
4. Replace the grid search with Nelder–Mead on a bounded parameterisation (`θ = bound · tanh(u)`), and compare runtime and result.

:::details Show solution
1. (a) aHKA 0, JLO 174 → **II** (neutral, apex distal). (b) aHKA +5, JLO 175 → **III** (valgus, apex distal). (c) aHKA −7, JLO 175 → **I** (varus, apex distal).
2. Keep the convention "x points lateral" for both legs, so a left leg's landmark coordinates are the mirror image of a right leg's. The angle formulas use only anatomical *roles* (lateral condyle, medial plateau) and unsigned `atan2(|cross|, dot)` angles, so mLDFA, MPTA, JLO and the HKA magnitude are unchanged under mirroring. Only the **varus/valgus sign** comes from a signed cross product, and that sign flips under mirroring. Multiply it by −1 for a left leg (or compute it in a side-normalised frame). Then test that mirrored landmarks report identical numbers for both sides.
3. Add `gFlexMed, gFlexLat` and a rotation parameter φ that adds `x·tan φ` to the posterior femoral resection. Extend `J_gap` with the flexion terms plus `(gap_ext − gap_flex)²`, and loop over φ ∈ [−3°, 3°]. The optimiser now trades femoral rotation against coronal tilts to balance both gaps at once.
4. Map the bounded variables through `θ = b · tanh(u)` and the depths through `d = 9 + 3 tanh(v)`, then run Nelder–Mead (Level 12) on the unbounded (u, v). Expect a comparable plan from a few hundred to a few thousand evaluations, instead of the 25⁴ = 390,625 grid points. Check that it matches the grid result within the grid's 0.25 resolution. Grid search remains attractive for tiny problems because it is exhaustive and easy to explain. Nelder–Mead scales to more variables (it may need restarts).
:::

---

## Papers & further reading

- **S. J. MacDessi, W. Griffiths-Jones, I. A. Harris, J. Bellemans, D. B. Chen — "Coronal Plane Alignment of the Knee (CPAK) classification,"** *The Bone & Joint Journal* 103-B(2):329–337, 2021.
- **D. Paley — *Principles of Deformity Correction*** (Springer, 2002): definitions of the mechanical and anatomical axes and joint-line angles (mLDFA, MPTA, JLCA).
- **J. Bellemans, W. Colyn, H. Vandenneucker, J. Victor — "The Chitranjan Ranawat award: is neutral mechanical alignment normal for all patients? The concept of constitutional varus,"** *Clinical Orthopaedics and Related Research* 470(1):45–53, 2012.
- **S. M. Howell, M. L. Hull et al.** — papers on calipered kinematic alignment (e.g. *Clinical Orthopaedics and Related Research*, 2013–2020), an introduction to the kinematic philosophy.
- **J. Nocedal, S. Wright — *Numerical Optimization***, chapters on constrained optimisation and penalty methods.

## External resources

- **Orthobullets** (orthobullets.com) — "Total knee arthroplasty" topics on alignment and gap balancing: accessible clinical background.
- **AO Surgery Reference** (surgeryreference.aofoundation.org): normal lower-limb alignment parameters.
