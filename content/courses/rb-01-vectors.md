# Level 1 · Points, Vectors & 3D Geometry

> **Key idea:** A **point** is a location. A **vector** is a displacement, a direction with a length. Almost every navigation computation is a handful of vector operations: subtract two points to get an axis, normalise it to get a direction, take a dot product to measure an angle or project onto an axis, take a cross product to get a perpendicular direction. Master these and you can already compute bone axes, distances to planes and angles between instruments.

**What you'll learn**
- The difference between points and vectors, and why units matter.
- Vector arithmetic, magnitude, normalisation, and the Euclidean, Manhattan and Chebyshev distances.
- Degrees vs radians, sine and cosine, and robust angle computation.
- Dot product, projection and rejection; cross product, normals and areas.
- Lines and planes: point-to-line and point-to-plane distance, projection onto a plane, line–plane intersection.
- Doing all of this in GLM and Eigen, with guards against degenerate input.

**Where this shows up:** bone axes from two landmarks; the angle between an implant axis and a mechanical axis; how far a tool tip is from a planned cut plane; a surface normal from three probed points.

---

## 1. Points, vectors and units

- A **point** `P = (x, y, z)` is a position *in some coordinate frame*. On its own, the triple is meaningless: `(10, 20, 30)` in the camera frame and `(10, 20, 30)` in the femur frame are different places.
- A **vector** `v = (vx, vy, vz)` is a displacement. It has a direction and a length, but no fixed position.

| Operation | Result | Makes sense? |
|---|---|---|
| point − point | vector (the arrow from the second to the first) | ✅ |
| point + vector | point | ✅ |
| vector + vector | vector | ✅ |
| scalar × vector | vector | ✅ |
| point + point | — | ❌ (except in weighted averages whose weights sum to 1, like centroids) |

**Units.** Navigation software almost always uses **millimetres**. Mixing units is a classic bug: a probe offset stored in metres (0.04) added to positions in millimetres puts the tip 39.96 mm away from where it should be. Keep one unit per quantity everywhere, and write it in names and comments (`tipOffset_mm`).

### Arithmetic

For `a = (a₁, a₂, a₃)` and `b = (b₁, b₂, b₃)`:

```text
a + b = (a₁ + b₁, a₂ + b₂, a₃ + b₃)
a − b = (a₁ − b₁, a₂ − b₂, a₃ − b₃)
s · a = (s a₁, s a₂, s a₃)
```

---

## 2. Magnitude, normalisation and distances

**Magnitude (length, Euclidean norm):** `‖v‖ = √(vx² + vy² + vz²)`.

**Normalisation:** `v̂ = v / ‖v‖`, a **unit vector** (length 1) in the same direction. It is undefined for the zero vector, so always guard it.

**Worked example (the syllabus's first lesson).** Knee centre `K = (10, 20, 30)` mm and hip centre `H = (10, 20, 430)` mm.

```text
H − K = (0, 0, 400)
‖H − K‖ = √(0 + 0 + 400²) = 400 mm
direction = (0, 0, 400) / 400 = (0, 0, 1)
```

The unit vector from the knee to the hip is the bone's **proximal–distal axis**.

### Three distances

| Name | Formula | Use |
|---|---|---|
| Euclidean (L2) | `√(Σ dᵢ²)` | true geometric distance |
| Manhattan (L1) | `Σ |dᵢ|` | cheap error metric, robust summaries; always ≥ Euclidean |
| Chebyshev (L∞) | `max |dᵢ|` | "worst axis" tolerance checks |

For `d = (3, −4, 12)`: L2 = 13, L1 = 19, L∞ = 12. They always satisfy `L∞ ≤ L2 ≤ L1`.

```cpp
#include <cmath>
#include <cstdio>
#include <glm/glm.hpp>
#include <optional>

// Normalise with a guard: a near-zero vector has no meaningful direction.
std::optional<glm::dvec3> safeNormalize(const glm::dvec3& v, double eps = 1e-9) {
    double len = glm::length(v);
    if (len < eps) {
        return std::nullopt;
    }
    return v / len;
}

double manhattan(const glm::dvec3& d) {
    return std::abs(d.x) + std::abs(d.y) + std::abs(d.z);
}

double chebyshev(const glm::dvec3& d) {
    return std::fmax(std::abs(d.x), std::fmax(std::abs(d.y), std::abs(d.z)));
}

int main() {
    glm::dvec3 knee(10.0, 20.0, 30.0);      // mm
    glm::dvec3 hip(10.0, 20.0, 430.0);      // mm
    glm::dvec3 axis = hip - knee;           // point - point = vector

    auto dir = safeNormalize(axis);
    std::printf("axis length = %.1f mm, direction = (%.1f, %.1f, %.1f)\n",
                glm::length(axis), dir->x, dir->y, dir->z);

    auto bad = safeNormalize(knee - knee);
    std::printf("normalising the zero vector: %s\n", bad ? "returned a value" : "rejected");

    glm::dvec3 d(3.0, -4.0, 12.0);
    std::printf("L2 = %.0f, L1 = %.0f, Linf = %.0f\n", glm::length(d), manhattan(d), chebyshev(d));
    return 0;
}
```

> **Pitfall:** `glm::normalize` of a zero vector divides by zero and returns NaNs that silently spread through every later computation. A single NaN in a transform makes the whole display disappear. Check the length first.

---

## 3. Angles: degrees, radians, sine and cosine

- Radians are the natural unit: an arc of length `s` on a circle of radius `r` subtends `θ = s / r`. A full turn is `2π` rad = 360°.
- `deg = rad · 180/π` and `rad = deg · π/180`. Do your maths in radians and convert only for display.
- On the unit circle, the point at angle θ is `(cos θ, sin θ)`. A 2D rotation by θ maps `(x, y)` to `(x cos θ − y sin θ, x sin θ + y cos θ)`. Level 5 builds on this.

| θ | 0° | 30° | 45° | 60° | 90° |
|---|---|---|---|---|---|
| sin θ | 0 | 1/2 | √2/2 | √3/2 | 1 |
| cos θ | 1 | √3/2 | √2/2 | 1/2 | 0 |

**Small-angle intuition:** at a lever arm of 150 mm, an angular error of 1° moves the end by `150 · (π/180) ≈ 2.6` mm. Angular errors at a calibrated point become position errors far from it, which is why axes must be accurate.

---

## 4. The dot product

**Algebraic:** `a · b = a₁b₁ + a₂b₂ + a₃b₃`. **Geometric:** `a · b = ‖a‖ ‖b‖ cos θ`.

| Sign of `a · b` | Angle |
|---|---|
| > 0 | acute (< 90°) |
| = 0 | perpendicular (orthogonal) |
| < 0 | obtuse (> 90°) |

### Projection and rejection

The component of `v` along a direction `u`:

```text
scalar projection   s = v · û                 (signed length along u)
vector projection   proj_u(v) = (v · û) û = (v·u / u·u) u
rejection           v⊥ = v − proj_u(v)        (the part perpendicular to u)
```

**Worked example.** `v = (3, 4, 0)` and `u = (1, 0, 0)`: `proj = (3, 0, 0)`, `rejection = (0, 4, 0)`. Check: `proj + rejection = v`, and `proj · rejection = 0`.

### Robust angle between vectors

`θ = acos(a·b / (‖a‖‖b‖))` loses precision for angles near 0° and 180°, and crashes with NaN when rounding pushes the ratio slightly past ±1. The robust formula uses both the cross and dot products:

```text
θ = atan2(‖a × b‖, a · b)       // well-conditioned for every angle, no clamping needed
```

---

## 5. The cross product

```text
a × b = (a₂b₃ − a₃b₂,  a₃b₁ − a₁b₃,  a₁b₂ − a₂b₁)
```

- The result is **perpendicular to both** `a` and `b`, with direction given by the **right-hand rule** (`x̂ × ŷ = ẑ`).
- `‖a × b‖ = ‖a‖ ‖b‖ sin θ`, which is the area of the parallelogram spanned by `a` and `b`. A triangle's area is half that.
- It is anti-commutative: `b × a = −(a × b)`. And `a × a = 0`, so parallel vectors give zero.
- **Triple product** `a · (b × c)` is the signed volume of the parallelepiped. It is zero exactly when the three vectors are coplanar.

**Surface normal from three points** `P₀, P₁, P₂`: `n = (P₁ − P₀) × (P₂ − P₀)`, then normalise. The vertex order decides which way the normal points, which is why meshes keep a consistent winding.

---

## 6. Lines and planes

### Lines

A line through point `P` with unit direction `d̂`: `L(s) = P + s d̂`.

**Distance from point `X` to the line:** `‖(X − P) − ((X − P)·d̂) d̂‖`, the length of the rejection. Equivalently `‖(X − P) × d̂‖`.

**Closest point on the line:** `P + ((X − P)·d̂) d̂`.

### Planes

A plane with unit normal `n̂` through point `P₀`: all `X` with `n̂ · (X − P₀) = 0`. Writing `d = −n̂ · P₀`, the plane is `n̂ · X + d = 0`.

| Quantity | Formula |
|---|---|
| Signed distance from X | `s = n̂ · (X − P₀)` (positive on the side the normal points to) |
| Projection of X onto the plane | `X − s n̂` |
| Line `P + t d` meets the plane at | `t = n̂·(P₀ − P) / (n̂·d)`; no hit if `n̂·d ≈ 0` (parallel) |
| Angle between two planes | angle between their normals |
| Distance between parallel planes `n̂·X + d₁ = 0` and `n̂·X + d₂ = 0` | `|d₁ − d₂|` |

**Worked example.** A planned cut plane passes through `P₀ = (0, 0, 10)` with normal `n̂ = (0, 0, 1)`. A cutter tip at `X = (5, 3, 12.5)` is `s = 2.5` mm above the plane. Its projection onto the plane is `(5, 3, 10)`.

```cpp
#include <Eigen/Dense>
#include <algorithm>
#include <cmath>
#include <cstdio>

using Eigen::Vector3d;

constexpr double kPi = 3.14159265358979323846;

double angleBetween(const Vector3d& a, const Vector3d& b) {
    return std::atan2(a.cross(b).norm(), a.dot(b));         // radians, robust everywhere
}

double distancePointToLine(const Vector3d& x, const Vector3d& p, const Vector3d& dirUnit) {
    Vector3d v = x - p;
    return (v - v.dot(dirUnit) * dirUnit).norm();          // length of the rejection
}

double signedDistanceToPlane(const Vector3d& x, const Vector3d& p0, const Vector3d& nUnit) {
    return nUnit.dot(x - p0);
}

// Returns false if the line is (nearly) parallel to the plane.
bool intersectLinePlane(const Vector3d& p, const Vector3d& d, const Vector3d& p0, const Vector3d& n, Vector3d& hit) {
    double denom = n.dot(d);
    if (std::abs(denom) < 1e-12) {
        return false;
    }
    double t = n.dot(p0 - p) / denom;
    hit = p + t * d;
    return true;
}

int main() {
    // Dot product, projection and rejection.
    Vector3d v(3, 4, 0), u(1, 0, 0);
    Vector3d proj = v.dot(u) / u.dot(u) * u;
    Vector3d rej = v - proj;
    std::printf("proj = (%.0f, %.0f, %.0f), rejection = (%.0f, %.0f, %.0f), proj.rej = %.0f\n",
                proj.x(), proj.y(), proj.z(), rej.x(), rej.y(), rej.z(), proj.dot(rej));

    // Angles: 90 degrees, and a nearly-parallel pair where acos would struggle.
    std::printf("angle(x, y) = %.1f deg\n", angleBetween(Vector3d::UnitX(), Vector3d::UnitY()) * 180 / kPi);
    Vector3d a(1, 0, 0), b(1, 1e-9, 0);
    double viaAcos = std::acos(std::clamp(a.normalized().dot(b.normalized()), -1.0, 1.0));
    std::printf("tiny angle: atan2 gives %.3e rad, acos gives %.3e rad\n", angleBetween(a, b), viaAcos);

    // Cross product: a triangle's normal and area.
    Vector3d P0(0, 0, 0), P1(4, 0, 0), P2(0, 3, 0);
    Vector3d n = (P1 - P0).cross(P2 - P0);
    std::printf("triangle normal = (%.0f, %.0f, %.0f), area = %.1f\n", n.x(), n.y(), n.z(), 0.5 * n.norm());

    // Point-to-line distance: 50 mm off a vertical axis.
    double dl = distancePointToLine(Vector3d(30, 40, 77), Vector3d(0, 0, 0), Vector3d::UnitZ());
    std::printf("distance to axis = %.1f mm\n", dl);

    // Cutter tip vs planned cut plane.
    Vector3d planeP(0, 0, 10), planeN(0, 0, 1), tip(5, 3, 12.5);
    double s = signedDistanceToPlane(tip, planeP, planeN);
    Vector3d onPlane = tip - s * planeN;
    std::printf("tip is %.1f mm above the plane; projection = (%.1f, %.1f, %.1f)\n",
                s, onPlane.x(), onPlane.y(), onPlane.z());

    Vector3d hit;
    if (intersectLinePlane(Vector3d(1, 1, 0), Vector3d(0, 0, 1), planeP, planeN, hit)) {
        std::printf("line meets plane at (%.0f, %.0f, %.0f)\n", hit.x(), hit.y(), hit.z());
    }
    return 0;
}
```

The program prints `atan2 gives 1.000e-09 rad, acos gives 0.000e+00 rad`. In double precision, `acos` returns **exactly zero** for an angle of one nanoradian: `cos θ = 1 − θ²/2`, and `θ²/2 = 5·10⁻¹⁹` is far below rounding error. `atan2` keeps full precision.

---

## 7. Orthogonality and building a frame from two vectors

Two vectors are **orthogonal** when their dot product is 0. A set of mutually orthogonal unit vectors is **orthonormal**. Three of them, ordered right-handed, form a coordinate frame, and Level 5 turns them into a rotation matrix.

**Gram–Schmidt** builds an orthonormal frame from two non-parallel vectors, a "primary" direction `a` and a "secondary hint" `b`:

```text
x̂ = a / ‖a‖
ŷ = (b − (b·x̂) x̂) / ‖b − (b·x̂) x̂‖      // remove the x-component of b, then normalise
ẑ = x̂ × ŷ                              // right-handed third axis
```

This is exactly how an anatomical frame is built from a long bone axis plus a secondary landmark direction (Level 8). If `b` is nearly parallel to `a`, the rejection is tiny and the frame is unstable, so reject that input.

---

## 8. Common mistakes

| Mistake | Symptom | Fix |
|---|---|---|
| Normalising a zero or tiny vector | NaN poses, vanishing graphics | check the length against an epsilon |
| Degrees passed to `sin`/`cos` | angles wildly wrong | radians in code; convert at the UI |
| `acos` of a value slightly > 1 | NaN | `atan2(‖a×b‖, a·b)`, or clamp |
| Cross product order swapped | normal flipped, frame left-handed | fix the order; test `x × y = z` |
| Adding two points | meaningless result | subtract (vector) or average (centroid) |
| Mixed units | offsets of exactly ×1000 | one unit everywhere, named in variables |

---

## Quiz

:::quiz Vectors and geometry
? Knee centre `(10, 20, 30)` mm and hip centre `(10, 20, 430)` mm. What is the unit vector from knee to hip?
- [ ] (0, 0, 400)
- [ ] (10, 20, 400)
- [x] (0, 0, 1)
- [ ] (0.025, 0.05, 1)
> Subtract: `(0, 0, 400)`. The length is 400, and dividing by it gives `(0, 0, 1)`.

? For the difference vector `d = (3, −4, 12)`, which ordering is correct?
- [x] L∞ = 12 ≤ L2 = 13 ≤ L1 = 19
- [ ] L1 = 13 ≤ L2 = 19
- [ ] L2 = 19 ≤ L1 = 13
> `L2 = √(9 + 16 + 144) = 13`, `L1 = 3 + 4 + 12 = 19`, `L∞ = 12`. For any vector, `L∞ ≤ L2 ≤ L1`.

? Two unit vectors have dot product −0.5. What angle is between them?
- [ ] 60°
- [ ] 30°
- [ ] 150°
- [x] 120°
> `cos θ = −0.5`, so `θ = 120°`. A negative dot product always means an obtuse angle.

? What is the rejection of `v = (2, 5, 1)` from `u = (0, 1, 0)`?
- [ ] (0, 5, 0)
- [x] (2, 0, 1)
- [ ] (2, 5, 1)
> The projection onto `u` is `(0, 5, 0)`; subtracting it leaves `(2, 0, 1)`, which is perpendicular to `u`.

? Which formula gives an accurate angle between two nearly parallel vectors?
- [ ] `acos(â · b̂)`
- [x] `atan2(‖a × b‖, a · b)`
- [ ] `asin(‖a × b‖)` for any vectors
> Near 0° the cosine is flat (≈ 1), so `acos` loses all precision. `atan2` of the sine-like and cosine-like parts is well-conditioned at every angle. `asin` is poor near 90° and needs unit vectors.

? Points `(0,0,0)`, `(4,0,0)` and `(0,3,0)` form a triangle. What are its area and unit normal (in that vertex order)?
- [ ] area 12, normal (0, 0, 1)
- [ ] area 6, normal (0, 0, −1)
- [x] area 6, normal (0, 0, 1)
> `(4,0,0) × (0,3,0) = (0, 0, 12)`. The area is half the norm, 6, and the counter-clockwise order gives `+z`.

? A plane has unit normal `(0, 0, 1)` and passes through `(0, 0, 10)`. What is the signed distance of `(5, 3, 7)`?
- [ ] +3 mm
- [x] −3 mm
- [ ] 7 mm
> `n · (X − P₀) = (0,0,1)·(5, 3, −3) = −3`. The point is 3 mm on the side opposite to the normal.

? Why is `a × b = 0` a warning sign when building a frame from directions `a` and `b`?
- [ ] It means the vectors are perpendicular
- [x] It means they are parallel, so the second axis is undefined
- [ ] It means one of them has length 1
> A zero cross product means `a` and `b` are parallel (or one is zero). Gram–Schmidt then divides by a near-zero length, so reject the input.
:::

---

## Practice

1. **Bone axis.** Given femur landmarks hip `H = (12, −4, 402)` and knee `K = (2, 6, 8)` mm, compute the axis length and unit direction by hand (to 3 decimals), then verify in code.
2. **Distance to an axis.** How far is the point `X = (40, 10, 200)` from the line through `K` along the axis from exercise 1?
3. **Plane from three points.** Probed points `A = (0, 0, 5)`, `B = (10, 0, 5)` and `C = (0, 10, 6)` define a plane. Compute its unit normal and the signed distance of `X = (3, 3, 8)`.
4. **Line–plane intersection.** A drill starts at `(0, 0, 50)` with direction `(1, 0, −1)`. Where does it meet the plane `z = 0`?
5. **Gram–Schmidt.** Write `orthonormalFrame(a, b)` returning `x̂, ŷ, ẑ`. Test that the three vectors are unit length, mutually orthogonal and right-handed, and that near-parallel input is rejected.

:::details Show solution
1. `H − K = (10, −10, 394)`. The length is `√(100 + 100 + 155236) = √155436 ≈ 394.254` mm, and the direction is `≈ (0.025, −0.025, 0.999)`.
2.–5. All checked in this program:
```cpp
#include <Eigen/Dense>
#include <cassert>
#include <cmath>
#include <cstdio>
#include <optional>

using Eigen::Vector3d;

struct Frame {
    Vector3d x, y, z;
};

std::optional<Frame> orthonormalFrame(const Vector3d& a, const Vector3d& b, double minSin = 1e-3) {
    if (a.norm() < 1e-12 || b.norm() < 1e-12) {
        return std::nullopt;
    }
    Vector3d x = a.normalized();
    Vector3d r = b - b.dot(x) * x;                    // remove the x component
    if (r.norm() < minSin * b.norm()) {
        return std::nullopt;                          // a and b (nearly) parallel
    }
    Vector3d y = r.normalized();
    return Frame{x, y, x.cross(y)};
}

int main() {
    // 1. Bone axis.
    Vector3d H(12, -4, 402), K(2, 6, 8);
    Vector3d axis = H - K;
    Vector3d dir = axis.normalized();
    std::printf("1. length %.3f mm, dir (%.3f, %.3f, %.3f)\n", axis.norm(), dir.x(), dir.y(), dir.z());

    // 2. Distance from X to the axis line through K.
    Vector3d X(40, 10, 200);
    Vector3d v = X - K;
    double dist = (v - v.dot(dir) * dir).norm();
    std::printf("2. distance to axis %.3f mm\n", dist);
    assert(std::abs(dist - v.cross(dir).norm()) < 1e-9);   // same as |v x d|

    // 3. Plane from three points.
    Vector3d A(0, 0, 5), B(10, 0, 5), C(0, 10, 6);
    Vector3d n = (B - A).cross(C - A).normalized();
    double s = n.dot(Vector3d(3, 3, 8) - A);
    std::printf("3. normal (%.4f, %.4f, %.4f), signed distance %.4f mm\n", n.x(), n.y(), n.z(), s);

    // 4. Drill meets z = 0.
    Vector3d p(0, 0, 50), d(1, 0, -1), n0(0, 0, 1);
    double t = n0.dot(Vector3d::Zero() - p) / n0.dot(d);
    Vector3d hit = p + t * d;
    std::printf("4. hit (%.0f, %.0f, %.0f)\n", hit.x(), hit.y(), hit.z());
    assert(hit.isApprox(Vector3d(50, 0, 0)));

    // 5. Gram-Schmidt frame.
    auto f = orthonormalFrame(Vector3d(0, 0, 2), Vector3d(1, 0.2, 0.3));
    assert(f);
    assert(std::abs(f->x.norm() - 1) < 1e-12 && std::abs(f->y.norm() - 1) < 1e-12);
    assert(std::abs(f->x.dot(f->y)) < 1e-12 && std::abs(f->y.dot(f->z)) < 1e-12);
    assert(f->x.cross(f->y).isApprox(f->z));              // right-handed
    assert(!orthonormalFrame(Vector3d(1, 0, 0), Vector3d(2, 1e-6, 0)));
    std::printf("5. frame ok; near-parallel input rejected\n");
    return 0;
}
```
   Exercise 2: the point is about `34.289` mm from the axis. For exercise 3, the normal is `(0, −0.0995, 0.9950)` and `X` is about `2.687` mm above the plane.
:::

---

## Papers & further reading

- **G. Strang — *Introduction to Linear Algebra*** (Wellesley-Cambridge), chapter 1: vectors, lengths and dot products.
- **C. Ericson — *Real-Time Collision Detection*** (Morgan Kaufmann, 2005), chapters 3 and 5: robust geometric primitives (closest points, planes, intersections) with production-quality code.
- **D. Goldberg — "What every computer scientist should know about floating-point arithmetic,"** *ACM Computing Surveys* 23(1), 1991. Why `acos` near 1 and tiny lengths are dangerous.

## External resources

- **3Blue1Brown — *Essence of Linear Algebra*,** chapters 1 ("Vectors"), 9 ("Dot products and duality") and 10 ("Cross products").
- **GLM manual** (github.com/g-truc/glm): `glm::dot`, `glm::cross`, `glm::length`, `glm::normalize`, `glm::distance`.
- **Eigen — "Matrix and vector arithmetic"** tutorial: `dot()`, `cross()`, `norm()`, `normalized()`.
