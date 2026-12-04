# Level 2 · Matrices & Linear Systems

> **Key idea:** A matrix is a **linear map**: it takes a vector and returns a new one by stretching, rotating, shearing or projecting it. Multiplying matrices composes maps. Solving `A x = b` asks which input produces this output. Robotics code solves small linear systems constantly, in calibration, least squares and deformation. Knowing when a system has a unique, stable answer (determinant, rank, conditioning) separates code that works on the bench from code that works in the operating room.

**What you'll learn**
- Matrix shapes, multiplication as composition, identity, transpose, symmetric and orthogonal matrices.
- The determinant as signed volume scaling, and what `det = 0` means.
- Inverses, and why you should **solve** rather than **invert**.
- Gaussian elimination with partial pivoting, and the LU, QR and Cholesky factorisations.
- Rank, null space, and over- and under-determined systems.
- The condition number: how much input noise is amplified in the answer.

**Where this shows up:** the stacked pivot-calibration system (Level 7), the normal equations of least squares (Level 3), the RBF saddle-point system (Level 13), and rotation matrices (Level 5) — orthogonal matrices with `det = +1`.

---

## 1. Matrices as linear maps

An `m × n` matrix `A` maps vectors in `ℝⁿ` to vectors in `ℝᵐ`. **Its columns are the images of the basis vectors**: `A e₁` is column 1, and so on. That one fact explains most of linear algebra.

```text
A = [ 2  0 ]   maps e₁=(1,0) → (2,0)   (x stretched ×2)
    [ 0  3 ]        e₂=(0,1) → (0,3)   (y stretched ×3)

S = [ 1  1 ]   shear: e₂ → (1,1), e₁ unchanged
    [ 0  1 ]
```

### Multiplication

`(AB)ᵢⱼ = Σₖ Aᵢₖ Bₖⱼ` (row i of A · column j of B). Shapes must match: `(m×n)(n×p) = m×p`.

- `ABx = A(Bx)`: **apply B first, then A** (right to left).
- **Not commutative:** `AB ≠ BA` in general. "Rotate then translate" ≠ "translate then rotate".
- Associative: `(AB)C = A(BC)`. Use this to pick the cheaper evaluation order.

**Hand example:**

```text
[1 2] [5 6]   [1·5+2·7  1·6+2·8]   [19 22]
[3 4] [7 8] = [3·5+4·7  3·6+4·8] = [43 50]
```

### Special matrices

| Matrix | Property | Example in robotics |
|---|---|---|
| Identity `I` | `IA = AI = A` | "no transform" |
| Diagonal | scales each axis | unit conversion, per-axis weights |
| Symmetric | `A = Aᵀ` | covariance matrices, `AᵀA` |
| Orthogonal | `QᵀQ = I`, so `Q⁻¹ = Qᵀ` | rotation matrices (with `det = +1`) |
| Positive definite | `xᵀAx > 0` for all `x ≠ 0` | normal-equation matrices, kernel matrices |

**Transpose rules:** `(AB)ᵀ = BᵀAᵀ`, `(Aᵀ)ᵀ = A`, and `xᵀy = x·y`.

---

## 2. The determinant

For 2×2: `det [a b; c d] = ad − bc`. For 3×3 it equals the triple product of the columns: `det [c₁ c₂ c₃] = c₁ · (c₂ × c₃)`.

**Meaning:** `|det A|` is the factor by which `A` scales areas (2D) or volumes (3D). The **sign** says whether orientation is preserved (+) or mirrored (−).

| `det A` | Meaning |
|---|---|
| > 0 | invertible, orientation preserved (a rotation has exactly +1) |
| < 0 | invertible, mirrored (a reflection, e.g. left vs right knee) |
| = 0 | singular: squashes space into a lower dimension, so it has no inverse |

**Hand example:** `det [2 1; 1 3] = 6 − 1 = 5`. A unit square maps to a parallelogram of area 5.

Rules: `det(AB) = det A · det B`, `det(Aᵀ) = det A`, `det(A⁻¹) = 1/det A`.

> **Pitfall:** A tiny determinant does **not** mean "nearly singular". `0.001·I` (3×3) has `det = 10⁻⁹` but is perfectly conditioned. Use the condition number (§5) to judge numerical trouble.

---

## 3. Inverses, and why you shouldn't compute them

`A⁻¹` satisfies `A A⁻¹ = A⁻¹ A = I`, and exists exactly when `det A ≠ 0`. For 2×2:

```text
[a b]⁻¹ = 1/(ad − bc) · [ d  −b]
[c d]                   [−c   a]
```

To solve `A x = b`, **don't** compute `A⁻¹ b`. A factorisation-based solve is:
- **faster**: about `n³/3` flops for LU versus about `n³` for the inverse;
- **more accurate**: one fewer matrix product's worth of rounding;
- **reusable**: factor once, then solve cheaply for many right-hand sides.

The exceptions are where an inverse has a closed form: rotations (`Rᵀ`) and rigid transforms (Level 6).

---

## 4. Solving linear systems

### Gaussian elimination by hand

Solve:

```text
 2x +  y −  z =   8
−3x −  y + 2z = −11
−2x +  y + 2z =  −3
```

1. **Pivot** on the largest entry in column 1, −3: swap rows 1 and 2. This is *partial pivoting*.
2. Eliminate `x` from the other rows: `R₂ ← R₂ + (2/3)R₁` and `R₃ ← R₃ − (2/3)R₁`.
3. Pivot and eliminate on column 2, then back-substitute.

The answer is `x = 2, y = 3, z = −1`. Check it: `2·2 + 3 − (−1) = 8` ✓.

Recording the elimination multipliers gives the factorisation **`PA = LU`**: `L` is unit lower-triangular, `U` is upper-triangular, and `P` is the row permutation. Solving then takes two cheap triangular solves.

### Which factorisation?

| Factorisation | Requires | Cost | Use for | Eigen |
|---|---|---|---|---|
| LU (partial pivot) | square, invertible | n³/3·2 | general square systems | `partialPivLu()` |
| LU (full pivot) | any square | more | rank detection | `fullPivLu()` |
| Cholesky `A = LLᵀ` | symmetric positive definite | n³/3 | normal equations, kernel systems | `llt()`, `ldlt()` |
| QR `A = QR` | any shape | ~2mn² | least squares, better conditioned | `colPivHouseholderQr()` |
| SVD `A = UΣVᵀ` | any shape | most | rank-deficient or ill-conditioned problems | `jacobiSvd()`, `bdcSvd()` |

---

## 5. Rank, null space and conditioning

**Rank** = the number of linearly independent columns, which is the dimension of the output space actually reached.

- A square `n×n` matrix with rank `n` is invertible.
- **Null space:** the vectors with `A x = 0`. If it contains anything besides `0`, solutions (when they exist) are not unique.
- **Overdetermined** (more equations than unknowns, `m > n`): usually no exact solution, so solve in the least-squares sense (Level 3).
- **Underdetermined** (`m < n`): infinitely many solutions. Pick one with an extra criterion, such as minimum norm (SVD) or regularisation.

### Condition number

`κ(A) = σ_max / σ_min`, the ratio of the largest and smallest singular values (Level 4). It bounds how much relative error in `b` (or `A`) can grow in `x`:

```text
‖δx‖/‖x‖  ≲  κ(A) · ‖δb‖/‖b‖
```

| κ | Interpretation |
|---|---|
| ~1 | perfect: orthogonal matrices have κ = 1 |
| 10³ | you lose about 3 significant digits |
| 10¹⁶ | numerically singular in double precision |

**Geometric intuition:** solving a pivot calibration where all poses rotate about nearly the same axis gives nearly parallel rows, a large κ, and an answer that jumps around with millimetre-level noise. Level 7 turns this into a quality check.

```cpp
#include <Eigen/Dense>
#include <cmath>
#include <cstdio>

using Eigen::Matrix3d;
using Eigen::MatrixXd;
using Eigen::Vector3d;
using Eigen::VectorXd;

double conditionNumber(const MatrixXd& A) {
    Eigen::JacobiSVD<MatrixXd> svd(A);
    const auto& s = svd.singularValues();
    return s(0) / s(s.size() - 1);
}

int main() {
    // The worked elimination example.
    Matrix3d A;
    A << 2, 1, -1,
        -3, -1, 2,
        -2, 1, 2;
    Vector3d b(8, -11, -3);

    Vector3d xLu = A.partialPivLu().solve(b);
    Vector3d xQr = A.colPivHouseholderQr().solve(b);
    std::printf("LU: (%.3f, %.3f, %.3f)  QR: (%.3f, %.3f, %.3f)\n",
                xLu(0), xLu(1), xLu(2), xQr(0), xQr(1), xQr(2));
    std::printf("det A = %.3f, residual |Ax-b| = %.2e, cond = %.2f\n",
                A.determinant(), (A * xLu - b).norm(), conditionNumber(A));

    // Symmetric positive definite: use Cholesky (LLT).
    Matrix3d S;
    S << 4, 1, 0,
         1, 3, 1,
         0, 1, 2;
    Eigen::LLT<Matrix3d> llt(S);
    std::printf("Cholesky ok: %s, x = %s\n", llt.info() == Eigen::Success ? "yes" : "no",
                (llt.solve(Vector3d(1, 2, 3)) - S.inverse() * Vector3d(1, 2, 3)).norm() < 1e-12 ? "matches inverse" : "mismatch");

    // Rank: the third column = column 1 + column 2, so rank 2.
    Matrix3d R;
    R << 1, 2, 3,
         4, 5, 9,
         7, 8, 15;
    Eigen::FullPivLU<Matrix3d> lu(R);
    Eigen::Vector3d k = lu.kernel();          // evaluate first: kernel() returns a lazy expression
    k /= k(0);                                // scale so the first entry is 1 for readability
    std::printf("rank = %ld, null space basis = (%.3f, %.3f, %.3f), R*k = %.1e\n",
                static_cast<long>(lu.rank()), k(0), k(1), k(2), (R * k).norm());

    // Conditioning: a nearly singular 2x2 amplifies a tiny change in b.
    Eigen::Matrix2d N;
    N << 1.0, 1.0,
         1.0, 1.0001;
    Eigen::Vector2d b1(2.0, 2.0001), b2(2.0, 2.0002);    // b changes by 0.0001
    Eigen::Vector2d x1 = N.partialPivLu().solve(b1), x2 = N.partialPivLu().solve(b2);
    std::printf("cond = %.0f; x1 = (%.3f, %.3f), x2 = (%.3f, %.3f)\n",
                conditionNumber(N), x1(0), x1(1), x2(0), x2(1));
    return 0;
}
```

The last line prints `cond ≈ 40002`. A change of `10⁻⁴` in `b` moves `x` from `(1, 1)` to `(0, 2)`: a change of 1 in each unknown.

---

## 6. Implementing Gaussian elimination

Writing it once yourself makes pivoting and singularity concrete:

```cpp
#include <cmath>
#include <cstdio>
#include <stdexcept>
#include <utility>
#include <vector>

using Mat = std::vector<std::vector<double>>;
using Vec = std::vector<double>;

// Solve A x = b by Gaussian elimination with partial pivoting.
Vec solve(Mat A, Vec b) {
    const std::size_t n = A.size();
    for (std::size_t col = 0; col < n; ++col) {
        // 1. Partial pivoting: bring the largest |entry| of this column to the diagonal.
        std::size_t pivot = col;
        for (std::size_t r = col + 1; r < n; ++r) {
            if (std::abs(A[r][col]) > std::abs(A[pivot][col])) {
                pivot = r;
            }
        }
        if (std::abs(A[pivot][col]) < 1e-12) {
            throw std::runtime_error("matrix is singular (or nearly so)");
        }
        std::swap(A[col], A[pivot]);
        std::swap(b[col], b[pivot]);
        // 2. Eliminate the entries below the pivot.
        for (std::size_t r = col + 1; r < n; ++r) {
            double m = A[r][col] / A[col][col];
            for (std::size_t c = col; c < n; ++c) {
                A[r][c] -= m * A[col][c];
            }
            b[r] -= m * b[col];
        }
    }
    // 3. Back substitution on the upper-triangular system.
    Vec x(n);
    for (std::size_t i = n; i-- > 0;) {
        double s = b[i];
        for (std::size_t c = i + 1; c < n; ++c) {
            s -= A[i][c] * x[c];
        }
        x[i] = s / A[i][i];
    }
    return x;
}

int main() {
    Mat A = {{2, 1, -1}, {-3, -1, 2}, {-2, 1, 2}};
    Vec x = solve(A, {8, -11, -3});
    std::printf("x = (%.3f, %.3f, %.3f)\n", x[0], x[1], x[2]);

    try {
        solve({{1, 2}, {2, 4}}, {1, 2});            // rank 1: rows are multiples
    } catch (const std::exception& e) {
        std::printf("singular system rejected: %s\n", e.what());
    }

    // Without pivoting, a tiny leading entry ruins the answer; with it, we're fine.
    Vec y = solve({{1e-20, 1}, {1, 1}}, {1, 2});
    std::printf("tiny-pivot system: x = (%.6f, %.6f)  (true answer is about (1, 1))\n", y[0], y[1]);
    return 0;
}
```

---

## 7. Common mistakes

| Mistake | Consequence | Fix |
|---|---|---|
| `x = A.inverse() * b` | slower and less accurate | `A.partialPivLu().solve(b)` or `ldlt()` |
| Trusting `det` to detect near-singularity | false alarms or missed problems | condition number, or `rank()` with a threshold |
| Multiplying in the wrong order | wrong transform | write the shapes and frames out; right-to-left application |
| Using Cholesky on a non-SPD matrix | failure, or garbage silently | check `info()`; use LDLT or LU |
| Ignoring a large residual | silent wrong answer | always compute `‖Ax − b‖` |
| Indexing or `auto`-capturing an Eigen expression like `lu.kernel()` or `a + b` | reads freed temporaries (AddressSanitizer reported exactly this while this lesson was being tested) | assign to a concrete type first: `Eigen::Vector3d k = lu.kernel();` |

---

## Quiz

:::quiz Matrices and linear systems
? For matrices `A` (3×4) and `B` (4×2), what is the shape of `AB`?
- [ ] 4×4
- [ ] 2×3
- [x] 3×2
- [ ] undefined
> The inner dimensions (4 and 4) match, and the outer ones give the result shape: 3×2.

? `A x` is computed after `B x`, as `A(Bx)`. Which single matrix does the same thing?
- [x] `AB`
- [ ] `BA`
- [ ] `A + B`
> `ABx = A(Bx)`: the rightmost matrix acts first.

? A 3×3 matrix has determinant −1. What can you conclude?
- [ ] It is singular
- [ ] It is a rotation
- [x] It is invertible and reverses orientation (contains a reflection)
> A non-zero determinant means invertible, and the negative sign means a mirror. A rotation has det +1.

? Why is `A.inverse() * b` discouraged?
- [ ] It gives a different answer from a solve
- [x] It is slower and less accurate than solving with a factorisation
- [ ] Inverses don't exist for 3×3 matrices
> Mathematically it's the same answer, but forming the inverse costs more and adds rounding error. Factor-and-solve is the standard practice.

? A matrix's columns are `(1,4,7)`, `(2,5,8)` and `(3,9,15)`. What is its rank?
- [ ] 3
- [x] 2
- [ ] 1
> Column 3 equals column 1 plus column 2, so only two columns are independent.

? What does a condition number of about 10⁸ mean in double precision?
- [ ] The answer is exact
- [ ] The matrix is singular
- [x] Up to about 8 significant digits can be lost to input noise and rounding
> Doubles carry about 16 digits; a condition number of 10⁸ can amplify relative errors by that factor.

? Which factorisation is the natural choice for a symmetric positive definite system such as normal equations?
- [ ] Full-pivot LU
- [x] Cholesky (LLᵀ or LDLᵀ)
- [ ] None, invert it instead
> Cholesky is about twice as fast as LU and numerically stable for SPD matrices.
:::

---

## Practice

1. Multiply `[1 0 2; 0 1 −1]` (2×3) by `[3; 1; 2]` by hand.
2. Compute `det [1 2 3; 0 1 4; 5 6 0]` by cofactor expansion, then check it in Eigen.
3. Solve `x + y = 3, x − y = 1` by elimination, and write the 2×2 inverse formula answer as a check.
4. Build a 3×3 system whose rows describe nearly parallel planes (e.g. tilt one row by 0.001). Compute the condition number, perturb `b` by 0.01, and report how far `x` moves.
5. Extend `solve()` from §6 to return the residual norm, and test it on a random 6×6 system against Eigen.

:::details Show solution
1. `[1·3 + 0·1 + 2·2; 0·3 + 1·1 − 1·2] = [7; −1]`.
2. `det = 1(1·0 − 4·6) − 2(0·0 − 4·5) + 3(0·6 − 1·5) = −24 + 40 − 15 = 1`.
3. `x = 2, y = 1`. Inverse: `det = −2`, so `A⁻¹ = (1/−2)[−1 −1; −1 1] = [0.5 0.5; 0.5 −0.5]`, and `A⁻¹(3, 1) = (2, 1)` ✓.
4. and 5.:
```cpp
#include <Eigen/Dense>
#include <cassert>
#include <cstdio>

int main() {
    // 2. determinant
    Eigen::Matrix3d D;
    D << 1, 2, 3,
         0, 1, 4,
         5, 6, 0;
    std::printf("2. det = %.1f\n", D.determinant());
    assert(std::abs(D.determinant() - 1.0) < 1e-12);

    // 4. nearly parallel planes
    Eigen::Matrix3d A;
    A << 1, 1, 1,
         1, 1.001, 1,
         0, 0, 1;
    Eigen::Vector3d b(3, 3.001, 1), db(0, 0.01, 0);
    Eigen::JacobiSVD<Eigen::Matrix3d> svd(A);
    double cond = svd.singularValues()(0) / svd.singularValues()(2);
    Eigen::Vector3d x = A.partialPivLu().solve(b);
    Eigen::Vector3d x2 = A.partialPivLu().solve(b + db);
    std::printf("4. cond = %.0f, |dx| = %.2f for |db| = 0.01\n", cond, (x2 - x).norm());

    // 5. random 6x6 system: our residual vs Eigen's (Eigen used as the reference here)
    Eigen::MatrixXd M = Eigen::MatrixXd::Random(6, 6) + 6 * Eigen::MatrixXd::Identity(6, 6);
    Eigen::VectorXd r = Eigen::VectorXd::Random(6);
    Eigen::VectorXd sol = M.partialPivLu().solve(r);
    std::printf("5. residual = %.2e\n", (M * sol - r).norm());
    assert((M * sol - r).norm() < 1e-10);
    return 0;
}
```
   In exercise 4, the condition number is in the thousands and a 0.01 change in `b` moves `x` by about 14. Nearly parallel constraints make a solution very sensitive.
:::

---

## Papers & further reading

- **G. H. Golub, C. F. Van Loan — *Matrix Computations*** (4th ed., Johns Hopkins, 2013): the reference for LU, QR, Cholesky and conditioning.
- **L. N. Trefethen, D. Bau — *Numerical Linear Algebra*** (SIAM, 1997): lectures 12–23 on conditioning, stability and Gaussian elimination. Short and readable.
- **N. J. Higham — *Accuracy and Stability of Numerical Algorithms*** (2nd ed., SIAM, 2002), chapter 9: why partial pivoting works in practice.

## External resources

- **MIT OpenCourseWare 18.06 — *Linear Algebra*** (Gilbert Strang): lectures 1–10 (elimination, LU, inverses, rank, null space).
- **3Blue1Brown — *Essence of Linear Algebra*,** chapters 3 ("Linear transformations"), 4 ("Matrix multiplication as composition"), 6 ("The determinant") and 7 ("Inverse matrices, column space and null space").
- **Eigen — "Linear algebra and decompositions"** tutorial, including the table comparing decompositions by speed, accuracy and requirements.
