# Level 0 · Course Map, Setup & How to Study

> **Key idea:** A navigated surgical robot is, mathematically, a machine that keeps answering one question many hundreds of times a second: *where is this point, expressed in that coordinate frame?* Cameras track rigid bodies, calibration turns marker poses into meaningful points and axes, registration lines a 3D bone model up with the patient, planning places implants and cut volumes, and a cutting loop compares the tool tip against that plan. Every step is linear algebra, geometry and optimisation. Around the math sits software that must be fast, concurrent and safe. This course teaches both, from vectors to a working capstone.

**What you'll be able to do by the end**
- Read and write vector, matrix, rotation and transform expressions fluently, and reason about coordinate frames without sign or order mistakes.
- Implement pivot calibration, sphere fitting, rotation-axis fitting, anatomical frames, paired-point registration, ICP, statistical shape fitting, RBF deformation and voxel material removal, all on synthetic data in C++.
- Explain why each algorithm works, how it fails, and how to test it.
- Recognise the architecture of a real-time robotic application: thread roles, publish/subscribe middleware, reactive dependency graphs, state machines and the classic design patterns.

---

## 1. The big picture: what the software computes

Here is a generic optical-navigation setup, such as those used in orthopaedic surgery. The details differ between systems, but the maths is the same.

```text
                     camera (tracking "world" frame)
                    /        |          \          \
            bone tracker  bone tracker  probe      cutting tool
            (femur)       (tibia)       tracker    tracker
               |             |             |            |
         calibration    calibration    probe tip    tool tip / cutter
         (joint centre,  (landmarks,   offset       offset
          axes)          axes)
               \             /
          registration: bone model <-> tracker frame
                      |
                 implant plan (poses, cut planes, volumes)
                      |
        cutting loop: tool tip in plan frame -> remove voxels, limit speed
```

| Stage | Question it answers | Levels |
|---|---|---|
| Tracking | Where is each rigid marker array right now? | 5–6 |
| Tool calibration | Where is the probe tip or cutter centre relative to its markers? | 7 |
| Anatomical calibration | Where is the hip centre? What are the bone's axes? | 7–8 |
| Registration | How does the 3D bone model line up with the patient? | 9–14 |
| Planning | Where should implants and cuts go, and what gaps result? | 15 |
| Cutting | Has the cutter removed this voxel? Should it slow down? | 16 |
| Software | Which thread computes what, and how does data reach the screen safely? | 17–20 |

> **Note:** All exercises in this course use **synthetic data** and are **educational only**. They are not validated for clinical use. Real medical devices follow regulated design controls (e.g. IEC 62304 for software and ISO 14971 for risk management) far beyond this course.

---

## 2. Course map

| Part | Levels | Theme |
|---|---|---|
| I — Core math | 0–4 | vectors, matrices, least squares, eigenvalues/SVD/PCA |
| II — Rigid motion & calibration | 5–8 | rotations, transforms, pivot and sphere calibration, axes and frames |
| III — Registration & shape | 9–14 | Kabsch/Horn, ICP, global registration and GICP, shape models, RBF deformation, full pipelines |
| IV — Planning & cutting | 15–16 | alignment and gap planning, voxels and cutting simulation |
| V — Software architecture | 17–21 | threads, pub/sub middleware, reactive graphs and state machines, design patterns, capstone |

### A 10-week schedule

The course is designed for **10 weeks × 5 sessions × 30–60 minutes** (about 25–50 hours). Advanced registration and deformation may need extra practice.

| Week | Math track | Architecture track |
|---|---|---|
| 1 | Level 1 — vectors and geometry | Level 17 §1–3 — layers, MVC/MVVM, startup |
| 2 | Levels 2–4 — matrices, least squares, SVD | Level 17 §4–7 — threads, queues, lifecycles |
| 3 | Levels 5–6 — rotations and transforms | Level 18 — pub/sub, QoS, RPC, snapshots |
| 4 | Levels 7–8 — calibration and anatomical frames | Level 19 §1–3 — MVVM data loop, reactive graph |
| 5 | Levels 9 and 12 — rigid registration and shape models | Level 19 — sync/async computers, change versions |
| 6 | Levels 10–11 — ICP, global registration, GICP | Level 19 §6 — workflow state machines |
| 7 | Level 13 — RBF deformation | Level 20 §1 — creational and behavioural patterns |
| 8 | Level 14 — registration pipelines | Level 20 §2 — structural patterns, dependency injection |
| 9 | Level 15 — planning and gaps | Level 20 §3 — concurrency patterns |
| 10 | Level 16 — voxels and cutting; review | Level 21 — capstone |

**Weekly rhythm.** Day 1: concepts and notation. Day 2: diagrams and hand calculations. Day 3: implement in C++. Day 4: read the "Papers" section. Day 5: quiz, debugging exercise and review.

**Progress checks.** In weeks 2, 4, 6 and 8, explain the week's algorithm **without notes** and test it on synthetic inputs. Week 10 is the capstone.

---

## 3. How to study each topic

For every topic, work through the same loop:

1. **Plain-English idea.** Say what the algorithm does in two sentences.
2. **Diagram.** Draw the frames, points and arrows.
3. **Hand calculation.** Do a tiny example with round numbers.
4. **Code.** Implement it in C++ and print intermediate values.
5. **Test.** Build synthetic data with a *known answer*, add noise, and check that you recover it.
6. **Quiz and practice.** Every level ends with both.

Keep a **notebook** with four running lists:
- **Equations**, each with its variables defined.
- **Frame conventions**: which way `aTb` maps, units, handedness.
- **Assumptions**: rigidity, noise level, minimum number of points.
- **Tests** you wrote, and what each one proves.

> **Tip:** The most valuable habit in this field is the **round-trip test**. Transform a point into a frame and back, register a cloud you moved yourself, calibrate a tool you simulated. If you can't recover a known answer from perfect data, the bug is in your code, not in the noise.

---

## 4. Setting up your tools

### 4.1 C++ with Eigen and GLM

- **Eigen** is the standard C++ linear-algebra library: vectors, matrices, decompositions (LU, QR, Cholesky, SVD, eigen-solvers). It is header-only.
- **GLM** is a header-only math library modelled on GLSL: `glm::vec3`, `glm::mat4`, quaternions, `glm::length`, `glm::normalize`. It is popular in graphics and navigation code. GLM matrices are **column-major** (Level 6 explains why that matters).

```bash
sudo apt install g++ libeigen3-dev libglm-dev        # Ubuntu / Debian
```

```bash
brew install eigen glm                               # macOS (Homebrew)
```

```bash
g++ -std=c++20 -O2 -Wall -Wextra -I/usr/include/eigen3 lesson.cpp -o lesson && ./lesson
```

Check your setup with this program. Every C++ example in this course is compiled and run before publication.

```cpp
#include <Eigen/Dense>
#include <cstdio>
#include <glm/glm.hpp>

int main() {
    // GLM: the course's first worked example (Level 1, §2).
    glm::dvec3 knee(10.0, 20.0, 30.0);   // millimetres
    glm::dvec3 hip(10.0, 20.0, 430.0);
    glm::dvec3 axis = hip - knee;
    std::printf("GLM:   |hip - knee| = %.1f mm\n", glm::length(axis));

    // Eigen: the same computation.
    Eigen::Vector3d k(10, 20, 30), h(10, 20, 430);
    Eigen::Vector3d d = (h - k).normalized();
    std::printf("Eigen: direction = (%.1f, %.1f, %.1f)\n", d.x(), d.y(), d.z());

    // A first linear system: solve A x = b.
    Eigen::Matrix2d A;
    A << 2, 1,
         1, 3;
    Eigen::Vector2d b(3, 5);
    Eigen::Vector2d x = A.colPivHouseholderQr().solve(b);
    std::printf("Eigen: x = (%.2f, %.2f)\n", x(0), x(1));
    return 0;
}
```

### 4.2 Optional: Python and NumPy for checking

NumPy is perfect for checking a C++ result in three lines:

```python
import numpy as np

knee = np.array([10.0, 20.0, 30.0])
hip = np.array([10.0, 20.0, 430.0])
axis = hip - knee
print("length:", np.linalg.norm(axis), "direction:", axis / np.linalg.norm(axis))
A = np.array([[2.0, 1.0], [1.0, 3.0]])
print("solve:", np.linalg.solve(A, [3.0, 5.0]))
```

### 4.3 Conventions used throughout the course

| Convention | Choice |
|---|---|
| Units | millimetres for lengths, radians in code (degrees only for display) |
| Vectors | column vectors; `R * p` rotates `p` |
| Transform names | `aTb` maps coordinates **from frame b to frame a**: `p_a = aTb * p_b` |
| Composition | `aTc = aTb * bTc`, so the inner letters cancel |
| Handedness | right-handed frames; `x × y = z` |
| Rotations | proper rotations only: `RᵀR = I`, `det R = +1` |

---

## 5. A preview: one line of maths per level

| Level | The equation you'll be able to explain |
|---|---|
| 1 | `proj_u(v) = (v·u / u·u) u` |
| 2 | `A x = b` has a unique solution if and only if `det A ≠ 0` |
| 3 | `x* = argmin ‖A x − b‖²` solves `AᵀA x = Aᵀb` |
| 4 | `A = U Σ Vᵀ` |
| 5 | `R(n, θ) = I + sin θ [n]× + (1 − cos θ)[n]×²` |
| 6 | `aTc = aTb · bTc` and `(aTb)⁻¹ = bTa` |
| 7 | `R_k p_tip + t_k = p_pivot` for every pose `k` |
| 8 | `Δx = −(JᵀJ + λI)⁻¹ Jᵀ r` |
| 9 | `R = V diag(1, 1, det(VUᵀ)) Uᵀ` |
| 10 | `min Σ ‖R p_i + t − closest(q, R p_i + t)‖²` |
| 11 | `min_{R,t} Σ d(R p_i + t)²` over a bounded search space |
| 12 | `x(b) = x̄ + Φ b` |
| 13 | `[K + λI  P; Pᵀ 0][w; a] = [f; 0]` |
| 15 | `J = w_gap J_gap + w_align J_align + w_bone J_bone` |
| 16 | `v_cmd = v_max · clamp((d − d_safe)/(d_full − d_safe), 0, 1)` |

---

## Quiz

:::quiz Level 0 check
? In this course, what does the transform name `femurTtip` map?
- [ ] Coordinates from the femur frame into the tip frame
- [x] Coordinates from the tip frame into the femur frame
- [ ] Nothing — it is just a label for the tip position
> `aTb` maps from **b** to **a**: `p_femur = femurTtip · p_tip`. Reading right to left ("tip to femur") avoids most composition mistakes.

? Why does the course insist on synthetic data with a known answer?
- [ ] Real data is too large to process
- [x] So every algorithm can be tested by checking it recovers the ground truth
- [ ] Synthetic data has no noise, so algorithms always converge
> You generate the true transform or tool tip yourself, add noise, and measure the error. That is the only way to know your implementation is right.

? Which library in this course is column-major and modelled on the GLSL shading language?
- [ ] Eigen
- [x] GLM
- [ ] NumPy
> GLM mirrors GLSL types (`vec3`, `mat4`) and stores matrices column by column. Eigen is also column-major *by default*, but it is not GLSL-based.

? Which pipeline stage answers "how does the 3D bone model line up with the patient's bone"?
- [ ] Tool calibration
- [ ] Planning
- [x] Registration
> Registration finds the rigid (and sometimes non-rigid) transform between model space and the tracked bone frame.

? What is a round-trip test?
- [x] Map a value through an operation and its inverse and check you get the original back
- [ ] Running the program twice and comparing timings
- [ ] Sending data to another thread and back
> For example, `bTa · aTb · p == p` within tolerance. It catches order, inverse and layout bugs immediately.
:::

---

## Practice

1. Install Eigen and GLM, then compile and run the setup program in §4.1.
2. Start your notebook. Write down the six conventions from §4.3 in your own words, with a one-line example for each.
3. Draw the tracking diagram from §1 from memory. Label each arrow with a transform name in `aTb` form (e.g. `cameraTfemur`).
4. Using NumPy or C++, compute the length and unit direction of `hip − knee` for knee `(10, 20, 30)` and hip `(10, 20, 430)` mm. Then do it by hand.

:::details Show solution
3. One consistent labelling: `cameraTfemurTracker`, `cameraTtibiaTracker`, `cameraTprobe`, `cameraTtool` from the camera; `probeTtip` and `toolTcutter` for the fixed offsets; `femurTrackerTanatomic` for the bone axes from calibration; `anatomicTmodel` from registration; `modelTimplant` from planning. Any naming is fine as long as every arrow reads "from right frame to left frame".

4. `hip − knee = (0, 0, 400)`. Length `√(0² + 0² + 400²) = 400` mm. Unit direction `(0, 0, 400) / 400 = (0, 0, 1)`. In code, reject the zero vector before normalising (Level 1 shows how).
:::

---

## Papers & further reading

- **R. H. Taylor, D. Stoianovici — "Medical robotics in computer-integrated surgery,"** *IEEE Transactions on Robotics and Automation* 19(5), 2003. The classic survey of the field.
- **T. M. Peters, K. Cleary (eds.) — *Image-Guided Interventions: Technology and Applications*,** Springer, 2008. Tracking, registration and validation in one book.
- **K. M. Lynch, F. C. Park — *Modern Robotics: Mechanics, Planning, and Control*,** Cambridge, 2017. A free PDF and video lectures are available from Northwestern University.

## External resources

- **3Blue1Brown — *Essence of Linear Algebra*** (video series): visual intuition for Levels 1–5.
- **Eigen documentation** (eigen.tuxfamily.org): the "Getting started", "Dense matrix and array manipulation" and "Linear algebra and decompositions" pages.
- **GLM** (github.com/g-truc/glm): the manual and API reference for vectors, matrices and quaternions.
- **NumPy** (numpy.org): the `numpy.linalg` reference, for checking results.
