## subsets
- concepts: backtracking, recursion, bits
- warmup:

**What this problem tests:** the basic include/exclude decision tree that generates all 2ⁿ subsets.

**Knowledge to have first**
- The backtracking template: choose, recurse, undo (`push_back` / `pop_back`).
- Two equivalent shapes: a binary choice per element, or "pick the next element from `start`".
- The bitmask alternative: each integer from 0 to 2ⁿ − 1 is a subset.

**C++ you'll use:** `vector<int>& path`, `vector<vector<int>>& out`, `1 << n`.

**Ask yourself before coding**
- Why is O(n · 2ⁿ) unavoidable? (That's the size of the output.)

## combination-sum
- concepts: backtracking, sorting
- warmup: backtracking/subsets

**What this problem tests:** combinations with **unlimited reuse**, and pruning by the remaining target.

**Knowledge to have first**
- Passing `i` (not `i + 1`) to the recursive call allows reuse.
- Starting each level from `start` avoids permutations of the same combination.
- Sorting lets you `break` as soon as a candidate exceeds the remaining target.

**C++ you'll use:** `std::sort`, a recursive helper with `(start, remain)`.

**Ask yourself before coding**
- What's the base case for success, and what's the one for failure?

## permutations
- concepts: backtracking, recursion
- warmup: backtracking/subsets

**What this problem tests:** ordered arrangements: any unused element can go next.

**Knowledge to have first**
- A `used[]` array (or swapping elements into position).
- A path is complete when its length equals n.
- There are n! results, so output dominates the cost.

**C++ you'll use:** `vector<bool> used`, or `std::swap` in place; `std::next_permutation` for checking.

**Ask yourself before coding**
- How does the swap version avoid the `used` array?

## subsets-ii
- concepts: backtracking, sorting
- warmup: backtracking/subsets

**What this problem tests:** removing duplicate results caused by duplicate inputs, without using a set.

**Knowledge to have first**
- Sort first, so equal values are adjacent.
- Skip `a[i]` when `i > start && a[i] == a[i − 1]`: the same value at the same level would start an identical branch.

**C++ you'll use:** `std::sort`, the `start`-index subsets template.

**Ask yourself before coding**
- Why `i > start` and not `i > 0`?

## combination-sum-ii
- concepts: backtracking, sorting
- warmup: backtracking/subsets-ii

**What this problem tests:** combinations **without** reuse, plus duplicate skipping.

**Knowledge to have first**
- Recurse with `i + 1` (each element used at most once).
- The same-level duplicate skip from subsets II.
- Pruning with `break` once a candidate exceeds the remaining target (the input is sorted).

**C++ you'll use:** `std::sort`, `path` by reference.

**Ask yourself before coding**
- Compare this line by line with combination sum: which two details differ?

## word-search
- concepts: backtracking, graphs, matrices
- warmup: backtracking/subsets

**What this problem tests:** DFS backtracking on a grid with "visited" marks that are **undone**.

**Knowledge to have first**
- A 4-direction neighbour loop with bounds checks.
- Mark a cell (`board[r][c] = '#'`) before recursing and restore it afterwards.
- Stop early as soon as the next character doesn't match.

**C++ you'll use:** `vector<vector<char>>&`, a recursive `dfs(r, c, i)`.

**Ask yourself before coding**
- Why must visited marks be undone here, unlike in "number of islands"?

## palindrome-partitioning
- concepts: backtracking, interval-dp
- warmup: backtracking/subsets

**What this problem tests:** choosing cut positions, where each piece must be a palindrome.

**Knowledge to have first**
- Backtracking over the end position of the next piece.
- A palindrome check with two pointers, or a precomputed `pal[l][r]` table (interval DP).
- `s.substr(start, len)` for the piece.

**C++ you'll use:** `vector<vector<bool>> pal`, `vector<string>& path`.

**Ask yourself before coding**
- How does precomputing `pal` change the cost of each check?

## letter-combinations-of-a-phone-number
- concepts: backtracking, recursion
- warmup: backtracking/subsets

**What this problem tests:** a Cartesian product, built one digit at a time.

**Knowledge to have first**
- A mapping from digits to letters (array of strings indexed by `d − '0'`).
- Recursion depth = the number of digits; branching = 3 or 4.
- Return an empty list for empty input.

**C++ you'll use:** `const char* keys[10]`, `string& path`.

**Ask yourself before coding**
- Can you do it iteratively by extending a list of partial strings?

## n-queens
- concepts: backtracking
- warmup: backtracking/permutations

**What this problem tests:** row-by-row placement with O(1) conflict checks.

**Knowledge to have first**
- One queen per row, so recurse on the row.
- Sets for used columns, diagonals (`r − c`) and anti-diagonals (`r + c`).
- Building the board strings only when a solution is complete.

**C++ you'll use:** `vector<bool>` of sizes n, 2n − 1, 2n − 1; `vector<string> board(n, string(n, '.'))`.

**Ask yourself before coding**
- What offset makes `r − c` a valid array index? (`+ n − 1`.)
