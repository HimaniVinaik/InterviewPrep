# Level 16 · Voxels, Distance Fields & Cutting Simulation

> **Key idea:** During cutting, the software keeps a 3D **voxel grid** of the bone that should be removed, the bone that must be kept, and what has already been cut. On every tracking tick it maps the cutter into the grid's frame (Level 6), marks the voxels the cutter has swept through, and asks two safety questions. *Is the cutter inside the planned volume?* *How close is it to bone that must stay?* The answers drive the display (what's left to cut) and the **tool speed or exposure**: slowing or stopping the cutter as it approaches the boundary. Everything must run in a fixed time budget, hundreds of times per second.

**What you'll learn**
- Voxel grids: world ↔ index mapping, memory layout and cost, dense vs sparse storage.
- Voxelising the plan: inside/outside tests, "remove" vs "protect" labels.
- Material removal with a spherical cutter: per-tick spheres vs **swept capsules** (and why the difference matters).
- Incremental updates within a bounding box, and checking volumes against the analytic answer.
- **Distance transforms** (the exact separable algorithm) for "distance to protected bone".
- Wall-thickness estimates and **speed-control laws** with hysteresis, as interchangeable strategies.
- Real-time budgets, and how to validate a cutting simulator.

**Where this shows up:** handheld or robot-guided bone cutting, where the software continuously limits the cutter to the planned resection volume.

> **Note:** This is an educational, offline simulation. Real cutting control is a safety-critical function with independent hardware and software safeguards, verified to medical-device standards.

---

## 1. Voxel grids

A grid has an **origin** (the world position of voxel (0,0,0)'s corner), a **spacing** h (e.g. 0.25–0.5 mm) and dimensions `(nx, ny, nz)`. Voxel `(i, j, k)` has its centre at:

```text
centre(i, j, k) = origin + h · (i + ½, j + ½, k + ½)
index of world point x: i = floor((x − origin_x) / h), …   (check bounds!)
linear index: idx = (k · ny + j) · nx + i                   (x varies fastest)
```

**Memory.** A 60 × 60 × 60 mm region at 0.25 mm spacing is 240³ ≈ 13.8 M voxels: 13.8 MB at one byte per voxel, or 1.7 MB at one bit per state. **Dense** arrays are fastest for random access. **Sparse** structures (octrees, hashed blocks, OpenVDB-style trees) save memory when the interesting region is a thin shell.

**Frame.** The grid lives in a "workpiece" frame attached to the bone (through the bone tracker, Level 6). Each tick, the cutter centre is transformed into it: `ʷᵒʳᵏp_cutter = workTcam · camTtool · toolTcutter · 0`.

## 2. Voxelising the plan

Each voxel gets a label:

| Label | Meaning |
|---|---|
| `REMOVE` | planned resection: bone the cutter should take |
| `PROTECT` | bone that must remain (the boundary of the cut volume and beyond) |
| `EMPTY` | no bone (air or soft tissue, or already removed) |

Inside/outside tests for a closed triangle mesh use **ray parity** (count the crossings of a ray from the voxel centre: odd means inside) or the **winding number** (robust to small mesh defects). For simple planned shapes (slabs between cut planes, boxes, implant envelopes), evaluate the analytic inequality directly, e.g. "below plane 1 and above plane 2".

## 3. Removing material

**Per-tick sphere.** For a spherical cutter (burr) of radius r centred at c, remove every voxel whose centre lies within r: `‖centre − c‖ ≤ r`. Only visit the voxels in the sphere's bounding box.

**The problem.** The tracking rate is finite. A cutter moving at 50 mm/s with 100 Hz updates moves 0.5 mm between ticks. Spheres placed at each tick leave **ridges** between them. That's a simulation error: the real burr cut there.

**Swept capsule.** Between the previous centre `a` and the current centre `b`, the burr sweeps a capsule (a cylinder with hemispherical caps). Remove voxels whose distance to the **segment** ab is ≤ r:

```text
t* = clamp( (v − a)·(b − a) / ‖b − a‖², 0, 1 )
dist(v, segment) = ‖v − (a + t* (b − a))‖
```

**Exact volume check.** A capsule's volume is `π r² L + (4/3) π r³`. Removing a straight capsule from a full grid must give this (within voxelisation error, which shrinks as h → 0).

## 4. Distance to the protected region

Speed control needs `d(x)`: the distance from the cutter to the nearest `PROTECT` voxel. Computing it by search every tick is too slow, so precompute a **distance transform** over the grid.

**Exact Euclidean distance transform** (Felzenszwalb & Huttenlocher). The squared distance in 3D separates into three 1D passes. In each pass, for every row, compute the **lower envelope of parabolas** `f(q) + (p − q)²` in O(n). The total cost is linear in the number of voxels.

Update it when the plan changes, not every tick. For the moving cutter, look up `d` at the cutter centre (trilinear, Level 11) and subtract the cutter radius: `clearance = d(c) − r`.

## 5. Wall thickness and speed control

**Thickness ahead of the cutter.** March along the cutter's axis (or along its velocity direction) from the cutter surface, step h, until leaving bone or reaching `PROTECT`. The distance travelled estimates the remaining wall. When that is thin, a slip could breach it.

**Speed law.** A smooth ramp between a safe distance `d_safe` (stop) and a full-speed distance `d_full`:

```text
v_cmd = v_max · clamp( (d − d_safe) / (d_full − d_safe), 0, 1 )
```

- Use the **minimum** of clearance and thickness (whichever is more restrictive).
- **Hysteresis.** Once stopped, require `d > d_safe + δ` before restarting, so the cutter doesn't chatter on and off at the boundary.
- **Outside the plan** (the cutter centre in a `PROTECT` voxel, or outside the grid): speed 0, regardless of distance.
- **Strategies.** "Conservative" (large `d_safe`, slow ramp), "aggressive" (small margins), "thickness-based" (ray-marched wall) and "projective" (weights the distance by how much the cutter moves towards the surface, `n · v`) are interchangeable policies behind one interface: the **Strategy pattern** (Level 20).

## 6. Real-time constraints

| Constraint | Practice |
|---|---|
| Fixed tick budget (e.g. < 1 ms of a 2 ms period) | bound the work to the capsule's bounding box; no allocation in the loop |
| Determinism | preallocate grids and buffers; avoid locks on the hot path (Level 17) |
| Display | publish a *snapshot* (changed blocks) to the renderer; don't let the UI read the live grid |
| Plan change mid-cut | rebuild labels and distance fields, then resume |

```cpp
#include <algorithm>
#include <chrono>
#include <cmath>
#include <cstdint>
#include <cstdio>
#include <vector>

constexpr double kPi = 3.14159265358979323846;

struct V3 {
    double x, y, z;
};
V3 operator+(V3 a, V3 b) { return {a.x + b.x, a.y + b.y, a.z + b.z}; }
V3 operator-(V3 a, V3 b) { return {a.x - b.x, a.y - b.y, a.z - b.z}; }
V3 operator*(double s, V3 a) { return {s * a.x, s * a.y, s * a.z}; }
double dot(V3 a, V3 b) { return a.x * b.x + a.y * b.y + a.z * b.z; }
double norm(V3 a) { return std::sqrt(dot(a, a)); }

enum Label : std::uint8_t { EMPTY = 0, REMOVE = 1, PROTECT = 2 };

class VoxelGrid {
public:
    VoxelGrid(V3 origin, double h, int nx, int ny, int nz)
        : origin_(origin), h_(h), nx_(nx), ny_(ny), nz_(nz), label_(static_cast<std::size_t>(nx) * ny * nz, EMPTY) {}
    V3 centre(int i, int j, int k) const { return origin_ + h_ * V3{i + 0.5, j + 0.5, k + 0.5}; }
    std::size_t idx(int i, int j, int k) const { return (static_cast<std::size_t>(k) * ny_ + j) * nx_ + i; }
    Label& at(int i, int j, int k) { return label_[idx(i, j, k)]; }
    Label at(int i, int j, int k) const { return label_[idx(i, j, k)]; }
    int nx() const { return nx_; }
    int ny() const { return ny_; }
    int nz() const { return nz_; }
    double h() const { return h_; }

    // Label from an analytic rule: f(centre) returns the label.
    template <class F>
    void fill(F f) {
        for (int k = 0; k < nz_; ++k) {
            for (int j = 0; j < ny_; ++j) {
                for (int i = 0; i < nx_; ++i) {
                    at(i, j, k) = f(centre(i, j, k));
                }
            }
        }
    }

    struct CutStats {
        int removed = 0, overcut = 0;
    };
    // Remove REMOVE voxels inside the capsule (segment a-b, radius r); count PROTECT voxels the cutter touched.
    CutStats sweep(V3 a, V3 b, double r) {
        CutStats s;
        V3 lo{std::min(a.x, b.x) - r, std::min(a.y, b.y) - r, std::min(a.z, b.z) - r};
        V3 hi{std::max(a.x, b.x) + r, std::max(a.y, b.y) + r, std::max(a.z, b.z) + r};
        auto clampIdx = [&](double v, double o, int n) { return std::clamp(static_cast<int>(std::floor((v - o) / h_)), 0, n - 1); };
        int i0 = clampIdx(lo.x, origin_.x, nx_), i1 = clampIdx(hi.x, origin_.x, nx_);
        int j0 = clampIdx(lo.y, origin_.y, ny_), j1 = clampIdx(hi.y, origin_.y, ny_);
        int k0 = clampIdx(lo.z, origin_.z, nz_), k1 = clampIdx(hi.z, origin_.z, nz_);
        V3 ab = b - a;
        double len2 = dot(ab, ab);
        for (int k = k0; k <= k1; ++k) {
            for (int j = j0; j <= j1; ++j) {
                for (int i = i0; i <= i1; ++i) {
                    V3 v = centre(i, j, k);
                    double t = len2 > 0 ? std::clamp(dot(v - a, ab) / len2, 0.0, 1.0) : 0.0;
                    if (norm(v - (a + t * ab)) <= r) {
                        Label& L = at(i, j, k);
                        if (L == REMOVE) {
                            L = EMPTY;
                            ++s.removed;
                        } else if (L == PROTECT) {
                            ++s.overcut;                 // a real system must prevent this (speed control)
                        }
                    }
                }
            }
        }
        return s;
    }

private:
    V3 origin_;
    double h_;
    int nx_, ny_, nz_;
    std::vector<Label> label_;
};

int main() {
    const double h = 0.25, r = 2.0;                    // 0.25 mm voxels, 2 mm radius burr
    // 1. Volume check: sweep a straight capsule through a solid REMOVE block.
    VoxelGrid g({0, 0, 0}, h, 120, 80, 80);            // 30 x 20 x 20 mm
    g.fill([](V3) { return REMOVE; });
    V3 a{5, 10.07, 9.96}, b{25, 10.07, 9.96};          // axis deliberately not on a voxel boundary
    auto st = g.sweep(a, b, r);
    double voxelVol = st.removed * h * h * h;
    double exact = kPi * r * r * norm(b - a) + 4.0 / 3.0 * kPi * r * r * r;
    std::printf("capsule: removed %.2f mm^3 vs exact %.2f mm^3 (%.2f%% error)\n", voxelVol, exact, 100 * (voxelVol - exact) / exact);

    // 2. Ridges: the same 20 mm path sampled as discrete spheres every 1.5 mm vs as swept capsules.
    VoxelGrid spheres({0, 0, 0}, h, 120, 80, 80), capsules({0, 0, 0}, h, 120, 80, 80);
    spheres.fill([](V3) { return REMOVE; });
    capsules.fill([](V3) { return REMOVE; });
    int nSph = 0, nCap = 0;
    V3 prev = a;
    for (double x = 5; x <= 25 + 1e-9; x += 1.5) {
        V3 c{x, 10.07, 9.96};
        nSph += spheres.sweep(c, c, r).removed;
        nCap += capsules.sweep(prev, c, r).removed;
        prev = c;
    }
    std::printf("1.5 mm tick spacing: spheres removed %.1f mm^3, capsules %.1f mm^3 (missed %.1f%% between ticks)\n",
                nSph * h * h * h, nCap * h * h * h, 100.0 * (nCap - nSph) / nCap);

    // 3. A plan: remove a 6 mm slab above a protected region (z < 8 mm is protected bone).
    VoxelGrid plan({0, 0, 0}, h, 120, 80, 80);
    plan.fill([](V3 p) { return p.z < 8 ? PROTECT : (p.z < 14 ? REMOVE : EMPTY); });
    auto t0 = std::chrono::steady_clock::now();
    int ticks = 0, over = 0;
    V3 last{4, 4, 12};
    for (double y = 4; y <= 16; y += 1.0) {                       // raster the slab at z = 12 (2 mm clear of z = 8 + r)
        for (double x = 4; x <= 26; x += 0.5) {
            V3 c{x, y, 12.0};
            over += plan.sweep(last, c, r).overcut;
            last = c;
            ++ticks;
        }
    }
    double us = std::chrono::duration<double, std::micro>(std::chrono::steady_clock::now() - t0).count() / ticks;
    std::printf("raster at safe depth: %d ticks, %.1f us per tick, protected voxels touched: %d\n", ticks, us, over);
    plan.sweep({15, 10, 12}, {15, 10, 9.0}, r);                    // plunge 1 mm too deep (cutter bottom at z = 7)
    std::printf("plunge 1 mm too deep: protected voxels touched: %d  <- speed control must prevent this\n",
                plan.sweep({15, 10, 9.0}, {15, 10, 9.0}, r).overcut);
    return 0;
}
```

The 1.5 mm tick spacing shows the ridge problem concretely: sampling only at the ticks misses part of the material that the burr actually cut. Capsules fix it. The plunge test is the safety question in miniature. The simulator must **know** when the cutter touches protected bone, and the speed control has to make sure it never happens.

---

## 7. Distance transform and the speed law in code

```cpp
#include <algorithm>
#include <cmath>
#include <cstdio>
#include <limits>
#include <vector>

// 1D squared Euclidean distance transform (Felzenszwalb & Huttenlocher): lower envelope of parabolas.
void dt1d(const std::vector<double>& f, std::vector<double>& d) {
    const int n = static_cast<int>(f.size());
    std::vector<int> v(n);
    std::vector<double> z(n + 1);
    int k = 0;
    v[0] = 0;
    z[0] = -std::numeric_limits<double>::infinity();
    z[1] = std::numeric_limits<double>::infinity();
    for (int q = 1; q < n; ++q) {
        double s = ((f[q] + q * q) - (f[v[k]] + v[k] * v[k])) / (2.0 * q - 2.0 * v[k]);
        while (s <= z[k]) {
            --k;
            s = ((f[q] + q * q) - (f[v[k]] + v[k] * v[k])) / (2.0 * q - 2.0 * v[k]);
        }
        ++k;
        v[k] = q;
        z[k] = s;
        z[k + 1] = std::numeric_limits<double>::infinity();
    }
    k = 0;
    for (int q = 0; q < n; ++q) {
        while (z[k + 1] < q) {
            ++k;
        }
        d[q] = (q - v[k]) * (q - v[k]) + f[v[k]];
    }
}

// 3D exact EDT: distance (in voxels) from every voxel to the nearest "seed" (protected) voxel.
std::vector<double> edt3d(const std::vector<bool>& seed, int nx, int ny, int nz) {
    const double INF = 1e20;
    std::vector<double> g(seed.size());
    for (std::size_t i = 0; i < seed.size(); ++i) {
        g[i] = seed[i] ? 0 : INF;
    }
    auto pass = [&](int n, auto index, int outerA, int outerB) {
        std::vector<double> f(n), d(n);
        for (int a = 0; a < outerA; ++a) {
            for (int b = 0; b < outerB; ++b) {
                for (int q = 0; q < n; ++q) {
                    f[q] = g[index(q, a, b)];
                }
                dt1d(f, d);
                for (int q = 0; q < n; ++q) {
                    g[index(q, a, b)] = d[q];
                }
            }
        }
    };
    auto id = [&](int i, int j, int k) { return (static_cast<std::size_t>(k) * ny + j) * nx + i; };
    pass(nx, [&](int q, int a, int b) { return id(q, a, b); }, ny, nz);
    pass(ny, [&](int q, int a, int b) { return id(a, q, b); }, nx, nz);
    pass(nz, [&](int q, int a, int b) { return id(a, b, q); }, nx, ny);
    for (auto& x : g) {
        x = std::sqrt(x);
    }
    return g;
}

double speedCommand(double d, double dSafe, double dFull, double vMax) {
    return vMax * std::clamp((d - dSafe) / (dFull - dSafe), 0.0, 1.0);
}

int main() {
    const int nx = 40, ny = 40, nz = 40;
    const double h = 0.5;                                        // mm per voxel
    std::vector<bool> protect(static_cast<std::size_t>(nx) * ny * nz, false);
    for (int k = 0; k < 10; ++k) {                                 // protected bone: z < 5 mm
        for (int j = 0; j < ny; ++j) {
            for (int i = 0; i < nx; ++i) {
                protect[(static_cast<std::size_t>(k) * ny + j) * nx + i] = true;
            }
        }
    }
    protect[(static_cast<std::size_t>(20) * ny + 20) * nx + 20] = true;   // plus one isolated protected voxel
    auto dist = edt3d(protect, nx, ny, nz);
    auto at = [&](int i, int j, int k) { return dist[(static_cast<std::size_t>(k) * ny + j) * nx + i] * h; };
    std::printf("EDT check: voxel (5,5,25) -> %.2f mm (expect %.2f), voxel (20,20,24) -> %.2f mm (expect 2.00)\n",
                at(5, 5, 25), (25 - 9) * h, at(20, 20, 24));

    // Cutter moving down towards the protected region and back up; burr radius 2 mm.
    const double r = 2.0, dSafe = 0.5, dFull = 3.0, vMax = 60000;   // clearance thresholds (mm), speed (rpm)
    const double restartMargin = 0.75;                              // hysteresis band: restart only above dSafe + 0.75
    bool stopped = false;
    for (int k : {30, 22, 18, 16, 15, 14, 13, 14, 15, 16, 17, 18}) {
        double clearance = at(30, 30, k) - r;
        double law = speedCommand(clearance, dSafe, dFull, vMax);
        double v = (stopped && clearance <= dSafe + restartMargin) ? 0.0 : law;
        stopped = v == 0;
        std::printf("cutter z = %4.2f mm: clearance %5.2f mm -> ramp %6.0f rpm, command %6.0f rpm%s\n", (k + 0.5) * h, clearance,
                    law, v, law != v ? "   (held by hysteresis)" : "");
    }
    return 0;
}
```

Read the output from top to bottom. At the top, the clearance (6.66 mm) is set by the isolated protected voxel, not the slab: the distance field doesn't care which protected region is nearest. On the way down the ramp slows the cutter and stops it at 0.5 mm. On the way back up, at 1.0 mm the ramp alone would restart it at 12 000 rpm, but the hysteresis holds it at 0 until the clearance clearly exceeds the band.

---

## 8. Validating a cutting simulator

| Test | Expected |
|---|---|
| Straight capsule in a solid block | removed volume ≈ `πr²L + (4/3)πr³`; error → 0 as h → 0 |
| Tick spacing sweep (0.1 → 2 mm) | the capsule result doesn't depend on spacing; spheres do |
| Path entirely inside REMOVE | 0 protected voxels touched |
| Path that plunges past the boundary with speed control on | speed reaches 0 before contact; 0 protected voxels touched |
| Distance transform vs brute force on small grids | identical (exact EDT) |
| Worst-case tick time on target hardware | within budget with margin |
| Plan change during cutting | labels and distances rebuilt before cutting resumes |

---

## 9. Common mistakes

| Mistake | Effect | Fix |
|---|---|---|
| Spheres at tick positions only | ridges of uncut-in-simulation material | swept capsules |
| Corner vs centre indexing confusion | half-voxel offsets, biased volumes | define `centre(i) = origin + h(i + ½)` once |
| Visiting the whole grid every tick | misses the real-time budget | bounding-box iteration |
| Recomputing the distance field every tick | too slow | precompute; update on plan changes |
| Speed law without hysteresis | the cutter chatters on/off | stop threshold < restart threshold |
| Stale cutter pose (old timestamp) | cuts placed where the tool *was* | synchronised poses; latency compensation |
| The UI reading the live grid | tearing, races | snapshot / double buffering (Level 18) |

---

## Quiz

:::quiz Voxels and cutting
? A grid has origin (10, 0, 0) mm and spacing 0.5 mm. Where is the centre of voxel (4, 0, 0)?
- [ ] (12.0, 0, 0)
- [x] (12.25, 0.25, 0.25)
- [ ] (14.0, 0, 0)
> `origin + h(i + ½, j + ½, k + ½) = (10 + 0.5·4.5, 0.25, 0.25)`.

? Why sweep a capsule between ticks instead of placing a sphere at each tick?
- [ ] capsules are cheaper to compute
- [x] the cutter moves between ticks, so spheres at sampled positions miss the material between them (ridges)
- [ ] spheres can't be voxelised
> The burr cut the whole path. The swept volume is the capsule.

? What is the volume of a capsule with radius 2 mm and segment length 10 mm?
- [x] about 159 mm³
- [ ] about 126 mm³
- [ ] about 33.5 mm³
> `π·4·10 + (4/3)π·8 = 125.7 + 33.5 ≈ 159.2` mm³.

? What does the distance transform provide for speed control?
- [ ] the volume left to cut
- [x] the distance from any voxel to the nearest protected voxel, precomputed so a lookup is cheap
- [ ] the cutter's velocity
> Then each tick needs only a lookup (and the cutter radius subtracted).

? The speed law is `v = v_max · clamp((d − 0.5)/(3 − 0.5), 0, 1)`. What speed at d = 1.75 mm?
- [ ] 0
- [ ] v_max
- [x] v_max / 2
> `(1.75 − 0.5)/2.5 = 0.5`.

? Why add hysteresis to the stop/start logic?
- [ ] to save power
- [x] so the cutter doesn't rapidly toggle on and off when hovering near the threshold
- [ ] to make the cut faster
> Stopping at d_safe but restarting only above d_safe + δ prevents chattering.

? Why must the display read a snapshot rather than the live voxel grid?
- [x] the grid is being modified by the real-time thread; reading it concurrently would race and tear
- [ ] snapshots are always more accurate
- [ ] voxels can't be rendered directly
> The real-time loop owns the grid and publishes consistent snapshots (Levels 17–18).
:::

---

## Practice

1. Compute by hand the memory for a 50 × 70 × 40 mm grid at 0.3 mm spacing, at 1 byte per voxel and at 2 bits per voxel.
2. Measure the capsule volume error (r = 2 mm, L = 10 mm) at h = 1, 0.5, 0.25 and 0.125 mm, both for one placement and averaged over many placements of the axis relative to the grid. How does the error scale with h?
3. Implement the **thickness** estimate: from the cutter centre, march along a direction until leaving the current bone label (REMOVE or PROTECT) to EMPTY or the grid edge, and report the distance. Use it in the speed law.
4. Verify `edt3d` against brute-force distances on a 12³ grid with 10 random seed voxels.

:::details Show solution
1. Dimensions: 50/0.3 ≈ 167, 70/0.3 ≈ 234, 40/0.3 ≈ 134 → 167 · 234 · 134 ≈ 5.24 M voxels: about 5.2 MB at 1 byte, about 1.3 MB at 2 bits.
2. and 4.:
```cpp
#include <algorithm>
#include <array>
#include <cassert>
#include <cmath>
#include <cstdio>
#include <limits>
#include <random>
#include <vector>

constexpr double kPi = 3.14159265358979323846;

// 2. Capsule volume error vs voxel size (counting voxel centres within r of the segment).
// The axis is shifted by (oy, oz) so we can average over placements relative to the lattice.
double capsuleError(double h, double r, double L, double oy, double oz) {
    int nx = static_cast<int>((L + 4 * r) / h), ny = static_cast<int>(4 * r / h) + 2, nz = ny;
    double ax = 2 * r, cy = 2 * r + oy, cz = 2 * r + oz;
    long count = 0;
    for (int k = 0; k < nz; ++k) {
        for (int j = 0; j < ny; ++j) {
            for (int i = 0; i < nx; ++i) {
                double x = (i + 0.5) * h, y = (j + 0.5) * h, z = (k + 0.5) * h;
                double t = std::clamp((x - ax) / L, 0.0, 1.0);
                double dx = x - (ax + t * L), dy = y - cy, dz = z - cz;
                count += dx * dx + dy * dy + dz * dz <= r * r;
            }
        }
    }
    double exact = kPi * r * r * L + 4.0 / 3.0 * kPi * r * r * r;
    return (count * h * h * h - exact) / exact;
}

// 4. EDT check against brute force (dt1d exactly as in section 7).
void dt1d(const std::vector<double>& f, std::vector<double>& d) {
    const int n = static_cast<int>(f.size());
    std::vector<int> v(n);
    std::vector<double> z(n + 1);
    int k = 0;
    v[0] = 0;
    z[0] = -std::numeric_limits<double>::infinity();
    z[1] = std::numeric_limits<double>::infinity();
    for (int q = 1; q < n; ++q) {
        double s = ((f[q] + q * q) - (f[v[k]] + v[k] * v[k])) / (2.0 * q - 2.0 * v[k]);
        while (s <= z[k]) {
            --k;
            s = ((f[q] + q * q) - (f[v[k]] + v[k] * v[k])) / (2.0 * q - 2.0 * v[k]);
        }
        ++k;
        v[k] = q;
        z[k] = s;
        z[k + 1] = std::numeric_limits<double>::infinity();
    }
    k = 0;
    for (int q = 0; q < n; ++q) {
        while (z[k + 1] < q) {
            ++k;
        }
        d[q] = (q - v[k]) * (q - v[k]) + f[v[k]];
    }
}

int main() {
    for (double h : {1.0, 0.5, 0.25, 0.125}) {
        double aligned = capsuleError(h, 2.0, 10.0, 0, 0), meanAbs = 0;
        for (int t = 0; t < 16; ++t) {
            meanAbs += std::abs(capsuleError(h, 2.0, 10.0, 0.037 * t, 0.061 * t)) / 16;
        }
        std::printf("2. h = %.3f mm: axis on a voxel boundary %+.2f%%, mean |error| over 16 placements %.2f%%\n", h,
                    100 * aligned, 100 * meanAbs);
    }
    const int n = 12;
    std::mt19937 rng(3);
    std::uniform_int_distribution<int> u(0, n - 1);
    std::vector<std::array<int, 3>> seeds;
    std::vector<double> g(n * n * n, 1e20);
    for (int s = 0; s < 10; ++s) {
        std::array<int, 3> p{u(rng), u(rng), u(rng)};
        seeds.push_back(p);
        g[(p[2] * n + p[1]) * n + p[0]] = 0;
    }
    std::vector<double> f(n), d(n);
    for (int axis = 0; axis < 3; ++axis) {
        for (int a = 0; a < n; ++a) {
            for (int b = 0; b < n; ++b) {
                auto id = [&](int q) {
                    int i = axis == 0 ? q : a, j = axis == 1 ? q : (axis == 0 ? a : b), k = axis == 2 ? q : b;
                    return (k * n + j) * n + i;
                };
                for (int q = 0; q < n; ++q) {
                    f[q] = g[id(q)];
                }
                dt1d(f, d);
                for (int q = 0; q < n; ++q) {
                    g[id(q)] = d[q];
                }
            }
        }
    }
    int mismatches = 0;
    for (int k = 0; k < n; ++k) {
        for (int j = 0; j < n; ++j) {
            for (int i = 0; i < n; ++i) {
                double best = 1e300;
                for (const auto& s : seeds) {
                    best = std::min(best, double((i - s[0]) * (i - s[0]) + (j - s[1]) * (j - s[1]) + (k - s[2]) * (k - s[2])));
                }
                mismatches += std::abs(best - g[(k * n + j) * n + i]) > 1e-9;
            }
        }
    }
    std::printf("4. EDT vs brute force mismatches on %d voxels: %d\n", n * n * n, mismatches);
    assert(mismatches == 0);
    return 0;
}
```
   In exercise 2 the error comes only from voxels cut by the surface, so it shrinks as h does, but a **single** placement is noisy: when the axis sits on a voxel boundary, rings of voxel centres line up with the circle and the error stays at a few percent even at h = 0.25 mm. Averaged over placements, the error falls quickly as h halves. Practical lesson: validate volumes over several random offsets, not one hand-picked case.

   3. Step from the cutter surface along the unit direction u in increments of h/2, converting each position to a voxel index. Stop at the first voxel whose label is EMPTY (wall breached = no bone) or at the grid boundary, and return the travelled distance. Feed `min(clearance, thickness)` into `speedCommand`.
:::

---

## Papers & further reading

- **P. F. Felzenszwalb, D. P. Huttenlocher — "Distance transforms of sampled functions,"** *Theory of Computing* 8:415–428, 2012.
- **K. Museth — "VDB: High-resolution sparse volumes with dynamic topology,"** *ACM Transactions on Graphics* 32(3), 2013. Sparse voxel trees (OpenVDB).
- **W. E. Lorensen, H. E. Cline — "Marching cubes: a high resolution 3D surface construction algorithm,"** *SIGGRAPH* 1987. Turning the voxel state back into a surface for display.
- **B. Davies — "A review of robotics in surgery,"** *Proc. IMechE Part H* 214(1), 2000. Includes active-constraint (boundary-limited) cutting concepts.
- **M. Jakopec, F. Rodriguez y Baena, S. J. Harris, P. Gomes, J. Cobb, B. L. Davies — "The hands-on orthopaedic robot 'Acrobot': early clinical trials of total knee replacement surgery,"** *IEEE Trans. Robotics and Automation* 19(5), 2003. Active constraint control in knee surgery.
- **G. Brisson, T. Kanade, A. DiGioia, B. Jaramaz — "Precision freehand sculpting of bone,"** *MICCAI* 2004. The academic origin of tracked handheld sculpting with speed and exposure control.

## External resources

- **OpenVDB** (openvdb.org): sparse volumetric data structures and tools.
- **C. Ericson — *Real-Time Collision Detection*,** chapter 5: point–segment and segment–segment distance.
