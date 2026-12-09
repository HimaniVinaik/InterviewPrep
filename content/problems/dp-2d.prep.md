## unique-paths
- concepts: dp-2d, number-math
- warmup: dp-1d/climbing-stairs

**What this problem tests:** the simplest grid DP: paths into a cell come from above and from the left.

**Knowledge to have first**
- `dp[r][c] = dp[r−1][c] + dp[r][c−1]`; the first row and column are all 1.
- Reducing to one row: `row[c] += row[c−1]`.
- The closed form: C(m+n−2, m−1).

**C++ you'll use:** `vector<int> row(n, 1)`.

**Ask yourself before coding**
- How would obstacles change the recurrence?

## longest-common-subsequence
- concepts: dp-2d
- warmup: dp-2d/unique-paths

**What this problem tests:** the standard two-string table over prefixes.

**Knowledge to have first**
- An `(m+1) × (n+1)` table where row/column 0 are empty prefixes.
- Match: `dp[i−1][j−1] + 1`; otherwise `max(dp[i−1][j], dp[i][j−1])`.
- Subsequence (gaps allowed) vs substring (contiguous).

**C++ you'll use:** `vector<vector<int>>`, `a[i−1]` vs `b[j−1]`.

**Ask yourself before coding**
- How would you reconstruct the actual subsequence? (Walk back from `dp[m][n]`.)

## best-time-to-buy-and-sell-stock-with-cooldown
- concepts: dp-2d, dp-intro
- warmup: sliding-window/best-time-to-buy-and-sell-stock

**What this problem tests:** state-machine DP: holding, just sold, or resting.

**Knowledge to have first**
- Write the transitions: `hold = max(hold, rest − p)`, `sold = hold + p`, `rest = max(rest, sold)`.
- Compute all new states from the **old** ones, then assign.
- The answer is `max(sold, rest)`.

**C++ you'll use:** three integers per day.

**Ask yourself before coding**
- Draw the three states and their arrows before writing code.

## coin-change-ii
- concepts: knapsack
- warmup: dp-1d/coin-change

**What this problem tests:** counting **combinations** (order doesn't matter) with unbounded reuse.

**Knowledge to have first**
- Coins in the outer loop, amounts in the inner (ascending) loop.
- Swapping the loops counts **permutations** instead.
- `dp[0] = 1`.

**C++ you'll use:** `vector<long long>` or `unsigned` (counts can be large).

**Ask yourself before coding**
- With coins {1, 2} and amount 3, how many combinations and how many permutations are there? (2 and 3.)

## target-sum
- concepts: knapsack, backtracking
- warmup: dp-1d/partition-equal-subset-sum

**What this problem tests:** turning +/− assignments into "count subsets with sum P".

**Knowledge to have first**
- P − N = target and P + N = total, so P = (total + target) / 2.
- If total + target is odd or |target| > total, the answer is 0.
- 0/1 counting knapsack with the descending loop.

**C++ you'll use:** `vector<int> cnt(P + 1)`, `std::accumulate`.

**Ask yourself before coding**
- How do zeros in the input affect the count? (Each doubles it; the DP handles this automatically.)

## interleaving-string
- concepts: dp-2d
- warmup: dp-2d/longest-common-subsequence

**What this problem tests:** a 2-D boolean DP where the position in s3 is `i + j`.

**Knowledge to have first**
- `dp[i][j]` = can s3's first `i + j` characters be formed from `s1[0..i)` and `s2[0..j)`?
- Transition: take from s1 if `s1[i−1] == s3[i+j−1]` and `dp[i−1][j]`; similarly for s2.
- Length check first: `|s1| + |s2| == |s3|`.

**C++ you'll use:** `vector<vector<bool>>`, or one row.

**Ask yourself before coding**
- Why does greedily taking from s1 when possible fail?

## longest-increasing-path-in-a-matrix
- concepts: dp-2d, graphs, recursion
- warmup: graphs/max-area-of-island

**What this problem tests:** DFS with memoisation on a DAG (strictly increasing moves can't form cycles).

**Knowledge to have first**
- `best(r, c) = 1 + max best(neighbour)` over strictly greater neighbours.
- Cache results: each cell is computed once, so the total is O(R·C).
- No visited set is needed, because increasing paths can't revisit a cell.

**C++ you'll use:** `vector<vector<int>> memo` initialised to 0.

**Ask yourself before coding**
- Why does the "strictly increasing" rule guarantee there are no cycles?

## distinct-subsequences
- concepts: dp-2d
- warmup: dp-2d/longest-common-subsequence

**What this problem tests:** counting the ways to match t inside s.

**Knowledge to have first**
- `dp[i][j]` = the ways to form `t[0..j)` from `s[0..i)`.
- If the characters match: `dp[i−1][j−1] + dp[i−1][j]` (use s[i−1] or skip it); else `dp[i−1][j]`.
- `dp[i][0] = 1` for all i.

**C++ you'll use:** `unsigned long long` (intermediate counts can overflow `int`).

**Ask yourself before coding**
- Which base case is easy to forget?

## edit-distance
- concepts: dp-2d
- warmup: dp-2d/longest-common-subsequence

**What this problem tests:** the classic three-operation DP.

**Knowledge to have first**
- Base: `dp[i][0] = i`, `dp[0][j] = j`.
- Equal characters: `dp[i−1][j−1]`; otherwise `1 + min(replace, delete, insert)`.
- Which neighbour cell corresponds to which operation.

**C++ you'll use:** `std::min({a, b, c})`.

**Ask yourself before coding**
- Can you reduce it to one row? Which value must you save first?

## burst-balloons
- concepts: interval-dp
- warmup: dp-1d/palindromic-substrings

**What this problem tests:** interval DP where you choose the **last** balloon burst in each range.

**Knowledge to have first**
- Pad the array with 1 at both ends.
- `dp[l][r]` over the open interval (l, r): `max over k of dp[l][k] + b[l]·b[k]·b[r] + dp[k][r]`.
- Fill by increasing interval length.

**C++ you'll use:** `vector<vector<int>>`, three nested loops.

**Ask yourself before coding**
- Why does choosing the *first* balloon make the subproblems dependent on each other?

## regular-expression-matching
- concepts: dp-2d, recursion
- warmup: dp-2d/edit-distance

**What this problem tests:** handling `*` as "zero or more of the previous element" in a 2-D DP.

**Knowledge to have first**
- `dp[i][j]` = does `s[0..i)` match `p[0..j)`?
- If `p[j−1] == '*'`: zero copies → `dp[i][j−2]`, or one more copy if `p[j−2]` matches `s[i−1]` → `dp[i−1][j]`.
- Base row: patterns like `a*b*` can match the empty string.

**C++ you'll use:** `vector<vector<bool>>`, a helper `matches(sc, pc)`.

**Ask yourself before coding**
- Try writing the memoised recursion first. Is it easier to get right?
