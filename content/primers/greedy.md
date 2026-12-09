# Greedy Algorithms

> **Key idea:** A greedy algorithm makes the **locally best choice** at each step and never reconsiders it. When it works, it's usually the simplest and fastest solution (often O(n) or O(n log n) after a sort). The danger is that it often **doesn't** work. So the real skill is (1) finding the right greedy rule and (2) convincing yourself, with an **exchange argument** or by hunting for counterexamples, that it's correct.

## How to tell if greedy can work

1. Propose a rule ("always take the earliest-ending interval", "always extend the reach as far as possible").
2. **Try to break it** with small inputs. Coin change with coins {1, 3, 4} and amount 6: greedy takes 4+1+1 (3 coins), but 3+3 is optimal → use DP.
3. If you can't break it, sketch an **exchange argument**: take any optimal solution that differs from the greedy one at the first point, and show that swapping in the greedy choice doesn't make it worse.

## Common greedy patterns

| Pattern | Rule | Problems |
|---|---|---|
| **reach / frontier** | track the furthest reachable index | jump game, jump game II (BFS by "levels" of reach) |
| **running balance** | reset when the balance goes negative | gas station, maximum subarray (Kadane) |
| **sort, then sweep** | sort by end time / size, take what fits | non-overlapping intervals, meeting rooms, hand of straights |
| **counting** | use the most frequent first | task scheduler, reorganise string |
| **range of possibilities** | track min and max of what's still possible | valid parenthesis string with `*` |
| **two-pass** | satisfy the left constraint, then the right | candy |

## The gas station argument

If the total gas ≥ total cost, a solution exists. Walk once with a running `tank`. Whenever it goes negative at station i, no start from the current start through i can work (each would arrive at i with even less), so the next start candidate is i + 1. One pass, O(n).

```cpp
#include <algorithm>
#include <cstdio>
#include <vector>
using namespace std;

int main() {
    // Jump game II: fewest jumps, counting "levels" of reach.
    vector<int> a = {2, 3, 1, 1, 4};
    int jumps = 0, curEnd = 0, farthest = 0;
    for (int i = 0; i + 1 < (int)a.size(); ++i) {
        farthest = max(farthest, i + a[i]);
        if (i == curEnd) { ++jumps; curEnd = farthest; }   // must jump before leaving this level
    }
    printf("min jumps: %d\n", jumps);

    // Gas station: one pass with a running tank.
    vector<int> gas = {1, 2, 3, 4, 5}, cost = {3, 4, 5, 1, 2};
    int total = 0, tank = 0, start = 0;
    for (int i = 0; i < (int)gas.size(); ++i) {
        total += gas[i] - cost[i];
        tank += gas[i] - cost[i];
        if (tank < 0) { start = i + 1; tank = 0; }          // nothing from start..i works
    }
    printf("gas station start: %d\n", total >= 0 ? start : -1);

    // Candy: two passes.
    vector<int> r = {1, 0, 2};
    vector<int> candy(r.size(), 1);
    for (size_t i = 1; i < r.size(); ++i) if (r[i] > r[i - 1]) candy[i] = candy[i - 1] + 1;
    for (size_t i = r.size() - 1; i-- > 0;) if (r[i] > r[i + 1]) candy[i] = max(candy[i], candy[i + 1] + 1);
    int sum = 0;
    for (int c : candy) sum += c;
    printf("candy total: %d\n", sum);

    // Counterexample check: greedy coin change with {4, 3, 1} for amount 6.
    int amount = 6, greedyCoins = 0;
    for (int c : {4, 3, 1}) while (amount >= c) { amount -= c; ++greedyCoins; }
    printf("greedy coins for 6 with {4,3,1}: %d (optimal is 2: 3+3)\n", greedyCoins);
    return 0;
}
```

## Common mistakes

| Mistake | Fix |
|---|---|
| assuming greedy works without checking | try small counterexamples; fall back to DP |
| sorting by the wrong key (start instead of end) | ask which choice leaves the most room for the future |
| jump game II: jumping at every index | jump only when you reach the end of the current level |
| candy: one pass | constraints come from both sides: two passes |
| forgetting the global feasibility check (gas station) | check total ≥ 0 |

:::quiz Greedy
? How can you gain confidence that a greedy rule is correct?
- [ ] it passes the first example
- [ ] it runs in O(n)
- [x] look for counterexamples on small inputs, and sketch an exchange argument
> Many plausible greedy rules fail on small cases.

? Gas station: the tank goes negative at station i. Where can a valid start be?
- [ ] the current start
- [ ] station i
- [x] only after i (no start from the current start through i works)
> Any start in that range reaches i with no more fuel than you had.

? Coins {1, 3, 4}, amount 6. Greedy (largest first) uses how many coins?
- [ ] 2
- [x] 3
- [ ] 6
> 4 + 1 + 1. The optimum is 3 + 3, so this problem needs DP.
:::

## Learn more

- [Wikipedia: Greedy algorithm](https://en.wikipedia.org/wiki/Greedy_algorithm).
- *Algorithm Design* (Kleinberg & Tardos), chapter 4: greedy algorithms and exchange arguments.
