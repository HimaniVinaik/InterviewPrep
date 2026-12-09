# Binary Search

> **Key idea:** If a yes/no question flips **exactly once** over an ordered range (no, no, no, yes, yes), you can find the flip point in O(log n) by halving the range. That covers finding a value in a sorted array, and also "binary search on the answer": the smallest speed, capacity or time that works.

## Think in predicates, not "find x"

Define `ok(m)` that is false then true over the range (monotone). Binary search finds the **first m with ok(m) true**. Finding an exact value is just `ok(m) = a[m] >= x`, then checking whether `a[result] == x`.

## A template that doesn't get off-by-one wrong

Half-open range `[lo, hi)`, invariant: "the answer is in [lo, hi]". Here `hi` can mean "not found".

```text
lo = 0, hi = n                   // answer is in [lo, hi]
while lo < hi:
    mid = lo + (hi - lo) / 2     // never overflows; mid < hi
    if ok(mid): hi = mid         // mid might be the answer
    else:       lo = mid + 1     // mid is definitely not
return lo                        // first index with ok true, or n if none
```

The loop always shrinks the range (`mid < hi` and `mid + 1 > lo`), so it terminates, and it ends with `lo == hi` = the answer.

## Binary search on the answer

When the problem asks for "the minimum X such that something is possible":
1. Find the range of possible X: `lo` = smallest conceivable, `hi` = something that surely works.
2. Write `feasible(X)` (often a greedy O(n) check).
3. Check monotonicity: if X works, every larger X works too.
4. Binary search for the first feasible X → O(n log(range)).

Examples: eating speed, ship capacity, splitting an array into k parts, minimum days.

## Rotated and 2-D variants

- **Rotated sorted array:** one half around `mid` is always sorted. Compare with `a[hi]` (or `a[lo]`) to see which half, then decide whether the target lies in it.
- **2-D matrix sorted row by row:** treat it as one array of length rows × cols, with index i ↔ `(i / cols, i % cols)`.
- **Two sorted arrays (median):** binary search on how many elements to take from the smaller array.

```cpp
#include <cstdio>
#include <vector>
using namespace std;

// First index with a[i] >= x (same as std::lower_bound).
int firstAtLeast(const vector<int>& a, int x) {
    int lo = 0, hi = (int)a.size();
    while (lo < hi) {
        int mid = lo + (hi - lo) / 2;
        if (a[mid] >= x) hi = mid;
        else lo = mid + 1;
    }
    return lo;
}

// Binary search on the answer: the smallest capacity that ships all packages (in order) within d days.
bool canShip(const vector<int>& w, int cap, int days) {
    int used = 1, load = 0;
    for (int x : w) {
        if (x > cap) return false;
        if (load + x > cap) { ++used; load = 0; }
        load += x;
    }
    return used <= days;
}
int minCapacity(const vector<int>& w, int days) {
    int lo = 1, hi = 0;
    for (int x : w) hi += x;                  // capacity = total always works
    while (lo < hi) {
        int mid = lo + (hi - lo) / 2;
        if (canShip(w, mid, days)) hi = mid;
        else lo = mid + 1;
    }
    return lo;
}

// Minimum of a rotated sorted array (distinct values).
int rotatedMin(const vector<int>& a) {
    int lo = 0, hi = (int)a.size() - 1;
    while (lo < hi) {
        int mid = lo + (hi - lo) / 2;
        if (a[mid] > a[hi]) lo = mid + 1;     // the drop is to the right of mid
        else hi = mid;                        // mid..hi is sorted: the minimum is at mid or left
    }
    return a[lo];
}

int main() {
    vector<int> a = {1, 3, 3, 5, 8, 13};
    printf("first >= 3 at %d, first >= 4 at %d, first >= 99 at %d\n", firstAtLeast(a, 3), firstAtLeast(a, 4), firstAtLeast(a, 99));
    printf("min capacity for 5 days: %d\n", minCapacity({1, 2, 3, 4, 5, 6, 7, 8, 9, 10}, 5));
    printf("rotated min of [4,5,6,7,0,1,2]: %d\n", rotatedMin({4, 5, 6, 7, 0, 1, 2}));
    return 0;
}
```

## Common mistakes

| Mistake | Effect | Fix |
|---|---|---|
| `mid = (lo + hi) / 2` with large values | overflow | `lo + (hi − lo) / 2` |
| `lo = mid` with `mid` rounded down | infinite loop when hi = lo + 1 | use `lo = mid + 1` (or round mid up) |
| Mixing closed `[lo, hi]` and half-open conventions | off-by-one | pick one template and keep its invariant |
| Non-monotone predicate | wrong answer | prove "once true, always true" first |
| Wrong search range on the answer | missing the true answer | make sure `hi` is definitely feasible |

:::quiz Binary search
? Why use `mid = lo + (hi - lo) / 2`?
- [x] `lo + hi` can overflow int
- [ ] it's faster
- [ ] it rounds up
> Same value, no overflow.

? For "minimum eating speed", what makes binary search on the answer valid?
- [ ] the piles are sorted
- [ ] speeds are integers
- [x] if speed s lets you finish in time, every faster speed does too
> A monotone feasibility predicate is all you need.

? In `while (lo < hi)`, the update `lo = mid` (with mid rounded down) can…
- [ ] skip the answer
- [x] loop forever when hi = lo + 1
- [ ] overflow
> mid equals lo then, so the range never shrinks.
:::

## Learn more

- [Topcoder: Binary Search tutorial](https://www.topcoder.com/thrive/articles/Binary%20Search) (the predicate view).
- J. Bentley, *Programming Pearls*, column 4: writing correct programs.
- [cppreference: lower_bound / upper_bound / partition_point](https://en.cppreference.com/w/cpp/algorithm/partition_point).
