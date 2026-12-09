# 2-D Dynamic Programming

> **Key idea:** When the state needs **two** indices, the DP table is a grid: `dp[i][j]`. There are two big families. **Grid paths** (`dp[r][c]` from the cell above and the cell to the left) and **two-sequence** problems (`dp[i][j]` = the answer for prefix i of string A and prefix j of string B: LCS, edit distance, interleaving). The transition looks at neighbouring cells, and usually only the previous row is needed, so the space drops to O(n).

## Two-string DP: the standard setup

Use sizes `(m+1) × (n+1)`, where row 0 and column 0 mean "empty prefix". Then `dp[i][j]` concerns `A[0..i−1]` and `B[0..j−1]`, and the current characters are `A[i−1]` and `B[j−1]`.

| Problem | If `A[i−1] == B[j−1]` | Otherwise | Base |
|---|---|---|---|
| LCS length | `dp[i−1][j−1] + 1` | `max(dp[i−1][j], dp[i][j−1])` | 0s |
| edit distance | `dp[i−1][j−1]` | `1 + min(replace dp[i−1][j−1], delete dp[i−1][j], insert dp[i][j−1])` | `dp[i][0] = i`, `dp[0][j] = j` |
| distinct subsequences (count B in A) | `dp[i−1][j−1] + dp[i−1][j]` | `dp[i−1][j]` | `dp[i][0] = 1` |

## Grid DP

`dp[r][c] = grid[r][c] + min(dp[r−1][c], dp[r][c−1])` (minimum path sum), or the **sum** for counting paths. Initialise the first row and column separately (only one way in), or pad with a border.

## Space optimisation

If row i only reads rows i and i−1, keep two rows, or **one** row updated in place. With one row you must watch the diagonal `dp[i−1][j−1]`: save it in a variable before it's overwritten.

## Interval and "state machine" DP

Two other 2-D shapes appear often:
- **Interval DP** `dp[l][r]` over subarrays, filled by increasing length (see Interval DP).
- **State machines**: `dp[i][state]` with a few states (holding / not holding a stock / cooldown). Each day, transition between states.

```cpp
#include <algorithm>
#include <cstdio>
#include <string>
#include <vector>
using namespace std;

int editDistance(const string& a, const string& b) {
    int m = (int)a.size(), n = (int)b.size();
    vector<vector<int>> dp(m + 1, vector<int>(n + 1));
    for (int i = 0; i <= m; ++i) dp[i][0] = i;          // delete everything
    for (int j = 0; j <= n; ++j) dp[0][j] = j;          // insert everything
    for (int i = 1; i <= m; ++i)
        for (int j = 1; j <= n; ++j)
            dp[i][j] = a[i - 1] == b[j - 1]
                ? dp[i - 1][j - 1]
                : 1 + min({dp[i - 1][j - 1], dp[i - 1][j], dp[i][j - 1]});
    return dp[m][n];
}

int lcsOneRow(const string& a, const string& b) {
    vector<int> dp(b.size() + 1, 0);
    for (size_t i = 1; i <= a.size(); ++i) {
        int diag = 0;                                    // dp[i-1][j-1]
        for (size_t j = 1; j <= b.size(); ++j) {
            int above = dp[j];                           // dp[i-1][j], about to be overwritten
            dp[j] = a[i - 1] == b[j - 1] ? diag + 1 : max(dp[j], dp[j - 1]);
            diag = above;
        }
    }
    return dp[b.size()];
}

int main() {
    printf("edit(horse, ros) = %d\n", editDistance("horse", "ros"));
    printf("edit(intention, execution) = %d\n", editDistance("intention", "execution"));
    printf("LCS(abcde, ace) = %d\n", lcsOneRow("abcde", "ace"));

    // Unique paths in a 3 x 7 grid with one row.
    int R = 3, C = 7;
    vector<long long> row(C, 1);
    for (int r = 1; r < R; ++r)
        for (int c = 1; c < C; ++c) row[c] += row[c - 1];   // above (old row[c]) + left
    printf("unique paths 3x7: %lld\n", row[C - 1]);

    // Stock with cooldown: three states per day.
    vector<int> prices = {1, 2, 3, 0, 2};
    int hold = -prices[0], sold = 0, rest = 0;
    for (size_t d = 1; d < prices.size(); ++d) {
        int h = max(hold, rest - prices[d]);    // keep holding, or buy after resting
        int s = hold + prices[d];               // sell today
        int r = max(rest, sold);                // rest (cooldown after a sale)
        hold = h; sold = s; rest = r;
    }
    printf("stock with cooldown: %d\n", max(sold, rest));
    return 0;
}
```

## Common mistakes

| Mistake | Fix |
|---|---|
| mixing up `dp` indices and string indices | `dp` is 1-based over prefixes; characters are `a[i−1]` |
| missing base row / column | write them first (`dp[i][0]`, `dp[0][j]`) |
| one-row optimisation overwriting the diagonal | save `diag` before updating |
| filling in the wrong order | each cell's dependencies must be computed first |
| stock problems: updating states with already-updated values | compute all new states from the old ones, then assign |

:::quiz 2-D DP
? In LCS with an (m+1) × (n+1) table, which characters does dp[i][j] compare?
- [ ] a[i] and b[j]
- [x] a[i − 1] and b[j − 1]
- [ ] a[i + 1] and b[j + 1]
> Row/column 0 represent empty prefixes.

? Edit distance: when the characters differ, the three options correspond to…
- [ ] three kinds of match
- [x] replace (diagonal), delete (above), insert (left)
- [ ] copying, swapping and reversing
> Each costs 1 plus the smaller subproblem.

? Why does the one-row LCS keep a `diag` variable?
- [x] dp[i−1][j−1] gets overwritten before it's needed for dp[i][j]
- [ ] to count matches
- [ ] for the final answer
> Save the old value before writing the new one.
:::

## Learn more

- [Wikipedia: Levenshtein distance](https://en.wikipedia.org/wiki/Levenshtein_distance).
- [LeetCode discussion: DP patterns](https://leetcode.com/discuss/study-guide/458695/Dynamic-Programming-Patterns).
