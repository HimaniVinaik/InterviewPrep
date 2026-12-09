# Running State & Kadane's Algorithm

> **Key idea:** Many one-pass array problems keep a small **state** that summarises "the best thing ending at the current index" or "the best seen so far". That state is updated in O(1) per element. Kadane's maximum-subarray algorithm is the classic example: the best subarray ending at i either extends the best one ending at i − 1, or starts fresh at i.

## Kadane's recurrence

```text
bestEndingHere(i) = max(a[i], bestEndingHere(i−1) + a[i])
answer            = max over i of bestEndingHere(i)
```

Why it works: a subarray ending at i is either `[i]` alone or "some subarray ending at i − 1" plus `a[i]`. Of the latter, the best one uses the best subarray ending at i − 1. If that running sum is negative, it only hurts, so start over.

This is a tiny **dynamic programming** solution where only the previous state is kept.

## Variations

| Problem | State to carry |
|---|---|
| maximum subarray sum | best sum ending here; global best |
| maximum product subarray | **both** max and min product ending here (a negative times the minimum can become the maximum) |
| best time to buy and sell once | minimum price so far; best profit = price − min so far |
| longest run with a property | length of the current run; reset when the property breaks |
| circular maximum subarray | max(normal Kadane, total − minimum subarray), unless all values are negative |

```cpp
#include <algorithm>
#include <climits>
#include <cstdio>
#include <vector>
using namespace std;

int main() {
    vector<int> a = {-2, 1, -3, 4, -1, 2, 1, -5, 4};
    int cur = a[0], best = a[0], start = 0, bestL = 0, bestR = 0;
    for (int i = 1; i < (int)a.size(); ++i) {
        if (cur + a[i] < a[i]) { cur = a[i]; start = i; }   // start fresh at i
        else cur += a[i];                                    // extend
        if (cur > best) { best = cur; bestL = start; bestR = i; }
    }
    printf("max subarray sum %d at [%d..%d]\n", best, bestL, bestR);

    // Max product: carry both extremes.
    vector<int> b = {2, 3, -2, 4, -1};
    int hi = b[0], lo = b[0], bestP = b[0];
    for (int i = 1; i < (int)b.size(); ++i) {
        int x = b[i];
        if (x < 0) swap(hi, lo);                // multiplying by a negative swaps max and min
        hi = max(x, hi * x);
        lo = min(x, lo * x);
        bestP = max(bestP, hi);
    }
    printf("max product subarray: %d\n", bestP);

    // One transaction stock profit: track the cheapest price so far.
    vector<int> prices = {7, 1, 5, 3, 6, 4};
    int minPrice = INT_MAX, profit = 0;
    for (int p : prices) {
        minPrice = min(minPrice, p);
        profit = max(profit, p - minPrice);
    }
    printf("best single trade profit: %d\n", profit);
    return 0;
}
```

## How to design your own running state

1. Ask: "if I knew the answer for the prefix `a[0..i−1]`, what **extra** facts would let me compute the answer for `a[0..i]`?"
2. Those facts are the state. Keep it as small as possible: one or two numbers is typical.
3. Initialise from the first element (or from neutral values), and make sure all-negative or empty inputs work.

## Common mistakes

| Mistake | Fix |
|---|---|
| Initialising `best = 0` | an all-negative array then returns 0. Start from `a[0]` |
| Product: tracking only the maximum | also track the minimum |
| Updating `lo` with the already-updated `hi` | swap first, or use temporaries |
| Stock: selling before buying | update the minimum price *before* computing the profit for the same day (profit 0 is then fine) |

:::quiz Running state
? Kadane: the running sum ending at i − 1 is −3, and `a[i] = 5`. The best sum ending at i is…
- [ ] 2
- [x] 5
- [ ] −3
> max(5, −3 + 5) = 5: starting fresh is better.

? Why must maximum product subarray track the minimum product too?
- [ ] to handle zeros
- [x] a very negative product times a negative number becomes a large positive one
- [ ] because products can overflow
> The minimum ending here is a future maximum waiting for a negative factor.

? With `best = 0` initially, what does Kadane return for `[-3, -1, -2]`?
- [ ] −1
- [x] 0, which is wrong (the answer is −1)
- [ ] −6
> Initialise from the first element.
:::

## Learn more

- J. Bentley, *Programming Pearls*, column 8 "Algorithm Design Techniques" (the origin story of Kadane's algorithm).
- [Wikipedia: Maximum subarray problem](https://en.wikipedia.org/wiki/Maximum_subarray_problem).
