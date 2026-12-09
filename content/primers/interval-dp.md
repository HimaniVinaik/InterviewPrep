# Interval DP

> **Key idea:** Interval DP solves a problem on a range `[l, r]` by combining answers on **smaller ranges inside it**. The state is `dp[l][r]`. Fill the table by **increasing length**, so every sub-range is ready when you need it. It shows up in palindrome problems and in "which element do I handle **last**?" problems like burst balloons.

## Two common transition shapes

1. **Shrink from the ends:** `dp[l][r]` depends on `dp[l+1][r−1]`, `dp[l+1][r]` and `dp[l][r−1]`. Examples: longest palindromic subsequence, "is s[l..r] a palindrome".
2. **Split at k:** `dp[l][r] = best over k in [l, r] of combine(dp[l][k−1], dp[k+1][r], cost(l, k, r))`. Examples: burst balloons (k = the **last** balloon burst in the range), matrix-chain multiplication, minimum cost to cut a stick.

## Why "last" instead of "first"?

In burst balloons, bursting a balloon changes its neighbours, so the subproblems after a *first* choice aren't independent. If k is the **last** balloon burst in (l, r), then at that moment its neighbours are exactly the boundaries `l − 1` and `r + 1`, and the left and right parts are independent. Choosing the *last* action is the standard trick when an action changes its surroundings.

## Palindromes

| Problem | State | Transition |
|---|---|---|
| is s[l..r] a palindrome? | bool | `s[l] == s[r] && (r − l < 2 || pal[l+1][r−1])` |
| longest palindromic substring | the same table, or expand around centres (O(1) space) | |
| count palindromic substrings | count true cells, or expand around each of 2n − 1 centres | |
| longest palindromic **subsequence** | length | equal ends: `dp[l+1][r−1] + 2`; else `max(dp[l+1][r], dp[l][r−1])` |

Expanding around centres is O(n²) time with O(1) space and is usually easier to write in an interview than the table.

```cpp
#include <algorithm>
#include <cstdio>
#include <string>
#include <vector>
using namespace std;

int main() {
    // Longest palindromic subsequence, filled by increasing length.
    string s = "bbbab";
    int n = (int)s.size();
    vector<vector<int>> dp(n, vector<int>(n, 0));
    for (int i = 0; i < n; ++i) dp[i][i] = 1;
    for (int len = 2; len <= n; ++len)
        for (int l = 0; l + len - 1 < n; ++l) {
            int r = l + len - 1;
            dp[l][r] = s[l] == s[r] ? (len == 2 ? 2 : dp[l + 1][r - 1] + 2)
                                    : max(dp[l + 1][r], dp[l][r - 1]);
        }
    printf("LPS(\"%s\") = %d\n", s.c_str(), dp[0][n - 1]);

    // Count palindromic substrings by expanding around 2n - 1 centres.
    string t = "aaa";
    int count = 0;
    for (int c = 0; c < 2 * (int)t.size() - 1; ++c) {
        int l = c / 2, r = l + c % 2;                 // odd centre (l == r) or even centre (r == l + 1)
        while (l >= 0 && r < (int)t.size() && t[l] == t[r]) { ++count; --l; ++r; }
    }
    printf("palindromic substrings of \"aaa\": %d\n", count);

    // Burst balloons: pad with 1s; k is the LAST balloon burst in the open interval (l, r).
    vector<int> nums = {3, 1, 5, 8};
    vector<int> b = {1};
    b.insert(b.end(), nums.begin(), nums.end());
    b.push_back(1);
    int m = (int)b.size();
    vector<vector<int>> best(m, vector<int>(m, 0));
    for (int len = 2; len < m; ++len)                 // distance between the boundaries l and r
        for (int l = 0; l + len < m; ++l) {
            int r = l + len;
            for (int k = l + 1; k < r; ++k)
                best[l][r] = max(best[l][r], best[l][k] + b[l] * b[k] * b[r] + best[k][r]);
        }
    printf("burst balloons max coins: %d\n", best[0][m - 1]);
    return 0;
}
```

## Complexity

States O(n²). With an O(n) split loop, the total is O(n³) (fine for n ≤ ~300–500). The "shrink from ends" form is O(n²).

## Common mistakes

| Mistake | Fix |
|---|---|
| filling by `l` from 0 upwards | sub-ranges aren't ready; loop by **length** (or `l` descending) |
| choosing the *first* action when it changes neighbours | choose the **last** action in the range |
| forgetting the padding in burst balloons | add 1 at both ends |
| off-by-one between closed `[l, r]` and open `(l, r)` intervals | write down which one you use |
| O(n³) when n is 10⁵ | interval DP won't fit; look for a greedy or O(n log n) idea |

:::quiz Interval DP
? Why is interval DP filled in order of increasing length?
- [ ] it uses less memory
- [x] dp[l][r] depends on strictly shorter ranges inside it
- [ ] longer ranges are always larger
> Every dependency must be computed first.

? Burst balloons: why let k be the last balloon burst in the range?
- [x] when k goes last, its neighbours are the fixed boundaries, so the two sides are independent
- [ ] it gives the most coins
- [ ] the first balloon is always the smallest
> Choosing first would change the neighbours of balloons in both halves.

? How many centres does "expand around centre" use for a string of length n?
- [ ] n
- [x] 2n − 1
- [ ] n²
> n single characters plus n − 1 gaps between them.
:::

## Learn more

- [LeetCode discussion: DP patterns (merging intervals)](https://leetcode.com/discuss/study-guide/458695/Dynamic-Programming-Patterns).
- [Wikipedia: Matrix chain multiplication](https://en.wikipedia.org/wiki/Matrix_chain_multiplication).
