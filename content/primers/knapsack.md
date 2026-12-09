# Knapsack-Style DP

> **Key idea:** Knapsack problems pick items under a capacity (a target sum, a budget) to maximise value, count ways, or check feasibility. The state is **capacity**: `dp[c]` = the best (or the number of ways, or whether it's possible) using items so far with total c. The crucial detail is the **loop order**, which decides whether an item can be used **once** (0/1 knapsack) or **many times** (unbounded).

## Recognising it

- "Can the array be split into two equal-sum halves?" → is sum/2 reachable? (0/1, boolean)
- "Assign + or − to reach a target" → becomes a subset sum: (sum + target) / 2.
- "Number of ways to make an amount with coins" → unbounded, counting.
- "Fewest coins" → unbounded, minimum.
- "Choose items with weight and value under W" → 0/1, maximum.

## The loop order rule (1-D table)

| Variant | Loops | Why |
|---|---|---|
| **0/1** (each item once) | items outer, capacity **descending** | `dp[c − w]` still holds the previous item's row, so the item isn't reused |
| **unbounded** (reuse allowed) | items outer, capacity **ascending** | `dp[c − w]` may already include this item, which is allowed |
| counting **combinations** (order irrelevant) | **items outer**, capacity inner | each multiset counted once |
| counting **permutations** (order matters) | **capacity outer**, items inner | sequences 1+2 and 2+1 both counted |

```cpp
#include <algorithm>
#include <cstdio>
#include <cstdlib>
#include <numeric>
#include <vector>
using namespace std;

int main() {
    // Partition equal subset sum: 0/1 boolean knapsack, capacity descending.
    vector<int> nums = {1, 5, 11, 5};
    int total = accumulate(nums.begin(), nums.end(), 0);
    bool ok = false;
    if (total % 2 == 0) {
        int half = total / 2;
        vector<bool> can(half + 1, false);
        can[0] = true;
        for (int x : nums)
            for (int c = half; c >= x; --c)          // descending: x used at most once
                can[c] = can[c] || can[c - x];
        ok = can[half];
    }
    printf("can partition {1,5,11,5}: %s\n", ok ? "yes" : "no");

    // Coin change II (combinations): items outer, capacity ascending.
    vector<int> coins = {1, 2, 5};
    int amount = 5;
    vector<long long> comb(amount + 1, 0);
    comb[0] = 1;
    for (int c : coins)
        for (int x = c; x <= amount; ++x) comb[x] += comb[x - c];
    printf("combinations making 5: %lld\n", comb[amount]);

    // Same coins, but order matters (permutations): capacity outer.
    vector<long long> perm(amount + 1, 0);
    perm[0] = 1;
    for (int x = 1; x <= amount; ++x)
        for (int c : coins) if (c <= x) perm[x] += perm[x - c];
    printf("ordered sequences making 5: %lld\n", perm[amount]);

    // Target sum: count +/- assignments reaching target -> subsets summing to (total + target) / 2.
    vector<int> a = {1, 1, 1, 1, 1};
    int target = 3, s = accumulate(a.begin(), a.end(), 0);
    long long ways = 0;
    if ((s + target) % 2 == 0 && abs(target) <= s) {
        int P = (s + target) / 2;
        vector<long long> cnt(P + 1, 0);
        cnt[0] = 1;
        for (int x : a)
            for (int c = P; c >= x; --c) cnt[c] += cnt[c - x];
        ways = cnt[P];
    }
    printf("target sum ways: %lld\n", ways);
    return 0;
}
```

## Why target sum becomes subset sum

Let P be the sum of numbers given `+`, and N the sum given `−`. Then P − N = target and P + N = total, so **P = (total + target) / 2**. Count the subsets with sum P. If total + target is odd, or |target| > total, the answer is 0.

## Complexity

O(n · C) time, O(C) space, where C is the capacity. This is "pseudo-polynomial": fine when C ≤ ~10⁴–10⁵.

## Common mistakes

| Mistake | Fix |
|---|---|
| ascending loop in 0/1 knapsack | items get reused; loop capacity **downwards** |
| swapping loop nesting when counting | combinations: items outer; permutations: capacity outer |
| odd total in partition | answer is immediately false |
| `int` overflow when counting ways | `long long` (or the modulus the problem gives) |
| negative index `dp[c − w]` | start the inner loop at `c = w` |

:::quiz Knapsack
? In 1-D 0/1 knapsack, why loop capacity from high to low?
- [ ] it's faster
- [x] so dp[c − w] still reflects the state before this item, preventing reuse
- [ ] to find the maximum first
> Ascending order would let the same item be added repeatedly.

? Counting coin combinations where {1,2} and {2,1} are the same. Loop order?
- [ ] amounts outer, coins inner
- [x] coins outer, amounts inner
- [ ] either order gives the same result
> Processing one coin type at a time fixes an order inside each combination.

? Target sum: total = 5, target = 3. Count subsets with which sum?
- [ ] 3
- [x] 4
- [ ] 2
> P = (total + target) / 2 = (5 + 3) / 2 = 4.
:::

## Learn more

- [Wikipedia: Knapsack problem](https://en.wikipedia.org/wiki/Knapsack_problem).
- [CP-Algorithms: Knapsack](https://cp-algorithms.com/dynamic_programming/knapsack.html).
