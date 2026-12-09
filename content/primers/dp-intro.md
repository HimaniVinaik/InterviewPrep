# Dynamic Programming: The Basics

> **Key idea:** DP applies when a problem breaks into **overlapping subproblems** whose answers combine into the full answer (**optimal substructure**). Define a **state** (what `dp[i]` means), a **recurrence** (how `dp[i]` comes from smaller states), **base cases**, and an **order** to compute them. Then each subproblem is solved once instead of exponentially many times.

## The four questions

1. **State:** what does `dp[i]` mean, in words? ("the number of ways to reach step i", "the most money robbing houses 0..i".)
2. **Transition:** what was the *last decision*? List each option and how it reduces to a smaller state.
3. **Base cases:** the smallest states, which you know directly.
4. **Answer:** which state (or the max/min over states) is the answer?

Writing the state in words is the step most people skip, and the one that matters most.

## Top-down vs bottom-up

| | Top-down (memoised recursion) | Bottom-up (tabulation) |
|---|---|---|
| how | write the recursion, cache results | fill a table in dependency order |
| pros | natural; computes only the needed states | no recursion depth; easy to optimise space |
| cons | stack depth; call overhead | must work out the fill order |

A good interview path: say the recursion, add memoisation, then convert it to bottom-up and reduce the space if asked.

## Classic 1-D recurrences

| Problem | State | Recurrence |
|---|---|---|
| climbing stairs | ways to reach step i | `dp[i] = dp[i−1] + dp[i−2]` |
| house robber | best using houses 0..i | `dp[i] = max(dp[i−1], dp[i−2] + a[i])` |
| coin change (min coins) | fewest coins for amount x | `dp[x] = min over coins c of dp[x−c] + 1` |
| decode ways | ways to decode prefix of length i | single digit + valid two digits |
| longest increasing subsequence | LIS **ending at** i | `dp[i] = 1 + max dp[j] for j < i with a[j] < a[i]` |
| word break | can prefix of length i be split? | true if some word w ends at i and `dp[i − |w|]` |

If `dp[i]` only needs the last two values, keep two variables: O(1) space.

```cpp
#include <algorithm>
#include <climits>
#include <cstdio>
#include <vector>
using namespace std;

int main() {
    // House robber with O(1) space: prev2 = dp[i-2], prev1 = dp[i-1].
    vector<int> houses = {2, 7, 9, 3, 1};
    int prev2 = 0, prev1 = 0;
    for (int x : houses) {
        int cur = max(prev1, prev2 + x);    // skip this house, or rob it
        prev2 = prev1;
        prev1 = cur;
    }
    printf("house robber: %d\n", prev1);

    // Coin change: fewest coins for each amount up to 11.
    vector<int> coins = {1, 2, 5};
    int amount = 11;
    vector<int> dp(amount + 1, INT_MAX);
    dp[0] = 0;
    for (int x = 1; x <= amount; ++x)
        for (int c : coins)
            if (c <= x && dp[x - c] != INT_MAX) dp[x] = min(dp[x], dp[x - c] + 1);
    printf("coin change(11): %d\n", dp[amount] == INT_MAX ? -1 : dp[amount]);

    // Top-down: memoised climbing stairs (n = 40 would take hundreds of millions of calls without the memo).
    vector<long long> memo(41, -1);
    auto ways = [&](auto&& self, int n) -> long long {
        if (n <= 1) return 1;
        if (memo[n] != -1) return memo[n];
        return memo[n] = self(self, n - 1) + self(self, n - 2);
    };
    printf("ways to climb 40 stairs: %lld\n", ways(ways, 40));

    // LIS in O(n^2) with "ending at i" states.
    vector<int> a = {10, 9, 2, 5, 3, 7, 101, 18};
    vector<int> lis(a.size(), 1);
    for (size_t i = 0; i < a.size(); ++i)
        for (size_t j = 0; j < i; ++j)
            if (a[j] < a[i]) lis[i] = max(lis[i], lis[j] + 1);
    printf("LIS length: %d\n", *max_element(lis.begin(), lis.end()));
    return 0;
}
```

## "Ending at i" vs "using the first i"

- *"using items 0..i"* (prefix): the answer is `dp[n−1]` (house robber, coin change).
- *"ending exactly at i"*: the answer is the **max over all i** (LIS, maximum subarray). Use this when a solution must be contiguous or must include its last element.

## Common mistakes

| Mistake | Fix |
|---|---|
| vague state | write "dp[i] = …" in a full sentence |
| `INT_MAX + 1` overflow in min-DP | check for "unreachable" before adding |
| returning `dp[n−1]` for an "ending at i" state | take the max over all i |
| wrong fill order | each state must be computed after the states it reads |
| greedy where DP is needed (coin change with {1, 3, 4}, amount 6) | test a counterexample: greedy gives 4+1+1, DP gives 3+3 |

:::quiz DP basics
? What two properties make a problem suitable for DP?
- [ ] sorted input and a small n
- [ ] recursion and a hash map
- [x] overlapping subproblems and optimal substructure
> Overlap makes caching worthwhile; substructure lets sub-answers combine.

? LIS uses dp[i] = "longest increasing subsequence ending at i". What's the final answer?
- [x] the maximum of dp[i] over all i
- [ ] dp[n − 1]
- [ ] dp[0]
> The longest subsequence can end anywhere.

? House robber only reads dp[i − 1] and dp[i − 2]. The space can be reduced to…
- [ ] O(log n)
- [ ] O(n)
- [x] O(1)
> Keep two rolling variables.
:::

## Learn more

- [MIT 6.006: Dynamic programming lectures](https://ocw.mit.edu/courses/6-006-introduction-to-algorithms-spring-2020/).
- [LeetCode discussion: DP patterns](https://leetcode.com/discuss/study-guide/458695/Dynamic-Programming-Patterns).
