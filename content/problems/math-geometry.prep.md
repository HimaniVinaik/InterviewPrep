## rotate-image
- concepts: matrices
- warmup: classics/rotate-array

**What this problem tests:** an in-place 90° rotation as two simple steps.

**Knowledge to have first**
- Transpose (swap `m[i][j]` with `m[j][i]` for `j > i`), then reverse each row.
- Index mapping for a clockwise rotation: `new[j][n−1−i] = old[i][j]`.
- The layer-by-layer four-way swap as an alternative.

**C++ you'll use:** `std::swap`, `std::reverse`.

**Ask yourself before coding**
- What two steps give a counter-clockwise rotation?

## spiral-matrix
- concepts: matrices
- warmup: math-geometry/rotate-image

**What this problem tests:** shrinking boundaries without double-counting rows or columns.

**Knowledge to have first**
- Four boundaries: top, bottom, left, right; walk one side and move that boundary inwards.
- Re-check `top <= bottom` and `left <= right` before the bottom row and left column.

**C++ you'll use:** four integers, `vector<int>` result.

**Ask yourself before coding**
- Test with a single row and a single column: does your code repeat elements?

## set-matrix-zeroes
- concepts: matrices
- warmup: math-geometry/rotate-image

**What this problem tests:** O(1)-space marking by reusing the first row and column as flags.

**Knowledge to have first**
- The simple version: record zero rows and columns in two sets (O(m + n) space).
- The trick: mark `m[i][0]` and `m[0][j]`, with separate flags for whether row 0 and column 0 themselves need zeroing.
- Process the first row and column **last**.

**C++ you'll use:** `bool firstRowZero, firstColZero`.

**Ask yourself before coding**
- Why would zeroing cells immediately while scanning be wrong?

## happy-number
- concepts: number-math, hashing, two-pointers
- warmup: linked-list/linked-list-cycle

**What this problem tests:** cycle detection in a sequence of numbers.

**Knowledge to have first**
- The digit-square-sum function, with `% 10` and `/ 10`.
- Either the sequence reaches 1 or it loops: detect the loop with a set, or with Floyd's fast/slow pointers.

**C++ you'll use:** `unordered_set<int>`, or two integers.

**Ask yourself before coding**
- Why can't the sequence grow forever? (For large n, the next value is much smaller.)

## plus-one
- concepts: number-math, arrays-strings
- warmup: classics/add-binary

**What this problem tests:** carry propagation from the end of a digit array.

**Knowledge to have first**
- Walk from the last digit: if it's < 9, increment and return; otherwise set it to 0 and continue.
- If every digit was 9, insert 1 at the front.

**C++ you'll use:** `vector<int>::insert(begin(), 1)`.

**Ask yourself before coding**
- What's the output for [9, 9]?

## powx-n
- concepts: number-math, recursion, bits
- warmup: classics/fibonacci-number

**What this problem tests:** fast exponentiation by squaring: O(log n) multiplications.

**Knowledge to have first**
- `x^n = (x^(n/2))²`, times x if n is odd; or iterate over the bits of n.
- Negative n: compute `1 / x^|n|`, using `long long` for |n| (|INT_MIN| doesn't fit in `int`).

**C++ you'll use:** `long long e = n;`, a loop with `e & 1` and `e >>= 1`.

**Ask yourself before coding**
- What breaks if you write `n = -n` with `n == INT_MIN`?

## multiply-strings
- concepts: string-parsing, number-math
- warmup: classics/add-binary

**What this problem tests:** grade-school multiplication with a positional result array.

**Knowledge to have first**
- The digit at `i` times the digit at `j` contributes to positions `i + j` and `i + j + 1`.
- A result array of size `m + n`, then carry normalisation.
- Strip leading zeros (but keep a single "0").

**C++ you'll use:** `vector<int> pos(m + n)`, `c − '0'`.

**Ask yourself before coding**
- Why can't you convert the strings to integers?

## detect-squares
- concepts: hashing, class-design
- warmup: arrays-hashing/two-sum

**What this problem tests:** counting geometric shapes by fixing a diagonal and looking up the other corners.

**Knowledge to have first**
- Count points with a hash map (duplicates matter: multiply the counts).
- For a query (x, y), each stored point (px, py) with `|px − x| == |py − y| ≠ 0` is a possible diagonal corner.
- Multiply the counts of the other two corners `(x, py)` and `(px, y)`.

**C++ you'll use:** `map<pair<int,int>,int>` or a 2-D count array (coordinates ≤ 1000).

**Ask yourself before coding**
- Why must you skip zero-area squares?
