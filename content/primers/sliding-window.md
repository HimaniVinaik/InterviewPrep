# Sliding Windows

> **Key idea:** For problems about **contiguous** subarrays or substrings, keep a window `[l, r]` and some summary of what's inside (a sum, character counts, distinct items). Extend `r` one step at a time, and shrink from `l` only while the window breaks the rule. Each index enters and leaves the window at most once, so the whole scan is O(n).

## Two kinds of window

| Kind | Shape | Example |
|---|---|---|
| **Fixed size k** | add `a[r]`, remove `a[r − k]` | max sum of k consecutive elements; anagram of p inside s |
| **Variable size** | grow r; shrink l while invalid (or while valid, for "shortest") | longest substring without repeats; minimum window containing all of t |

## The variable-window template

```text
for r in 0..n-1:
    add a[r] to the window summary
    while window is invalid:          // "longest valid" problems
        remove a[l] from the summary; l++
    answer = max(answer, r - l + 1)
```

For "**shortest** window that satisfies X", flip the inner loop: `while window is valid: record r − l + 1; remove a[l]; l++`.

## The summary must update in O(1)

| Window condition | Summary to keep |
|---|---|
| sum ≤ K (non-negative numbers) | running sum |
| no repeated characters | count per character, or last index seen |
| at most k distinct | count map + number of non-zero entries |
| contains all chars of t | `need[c]` counts + how many requirements are still unmet |
| max − min ≤ limit | monotonic deques (see Queues & Deques) |

**Warning:** windows need **monotonicity**. Extending must never make an invalid window valid again by adding more of the same thing. With negative numbers, "sum ≤ K" isn't monotone, so you need prefix sums plus another structure.

```cpp
#include <algorithm>
#include <climits>
#include <cstdio>
#include <string>
#include <vector>
using namespace std;

// Longest substring without repeating characters (variable window).
int longestUnique(const string& s) {
    int count[256] = {}, best = 0, l = 0;
    for (int r = 0; r < (int)s.size(); ++r) {
        unsigned char c = s[r];
        count[c]++;
        while (count[c] > 1) count[(unsigned char)s[l++]]--;   // shrink until valid again
        best = max(best, r - l + 1);
    }
    return best;
}

// Shortest subarray with sum >= target (positive numbers; "shortest" form).
int shortestAtLeast(const vector<int>& a, int target) {
    int l = 0, sum = 0, best = INT_MAX;
    for (int r = 0; r < (int)a.size(); ++r) {
        sum += a[r];
        while (sum >= target) {                 // valid: record, then try to shrink
            best = min(best, r - l + 1);
            sum -= a[l++];
        }
    }
    return best == INT_MAX ? 0 : best;
}

// Fixed window: maximum sum of any k consecutive elements.
int maxSumK(const vector<int>& a, int k) {
    int sum = 0, best = INT_MIN;
    for (int r = 0; r < (int)a.size(); ++r) {
        sum += a[r];
        if (r >= k) sum -= a[r - k];            // drop the element that left the window
        if (r >= k - 1) best = max(best, sum);
    }
    return best;
}

int main() {
    printf("longest unique in \"abcabcbb\": %d\n", longestUnique("abcabcbb"));
    printf("shortest sum>=7 in [2,3,1,2,4,3]: %d\n", shortestAtLeast({2, 3, 1, 2, 4, 3}, 7));
    printf("max sum of 3 in [1,-2,3,10,-4,7,2,-5]: %d\n", maxSumK({1, -2, 3, 10, -4, 7, 2, -5}, 3));
    return 0;
}
```

## Comparing windows of counts

For "is a permutation of p inside s?", keep a fixed window of length |p| with 26 counts. Track how many of the 26 letters currently have matching counts, and update that number in O(1) as one letter enters and one leaves. That avoids comparing all 26 counts at every step.

## Common mistakes

| Mistake | Fix |
|---|---|
| Using `if` instead of `while` to shrink | the window may need several removals |
| Recording the answer at the wrong moment (before shrinking for "longest", after for "shortest") | follow the template for your problem type |
| Window size off by one | the size of `[l, r]` is `r − l + 1` |
| Applying a sum window to arrays with negatives | prefix sums + hash map / monotonic deque |
| Rebuilding the summary from scratch each step | update incrementally: add `a[r]`, remove `a[l]` |

:::quiz Sliding windows
? Why is the variable sliding window O(n) despite the nested `while`?
- [ ] the while loop runs at most once per iteration
- [ ] the window size is bounded by a constant
- [x] l only moves forward, so across the whole run it moves at most n times
> Amortised analysis: total work = n moves of r + at most n moves of l.

? For "shortest subarray with sum ≥ target" (positive numbers), when do you record the answer?
- [ ] after the inner loop finishes
- [x] inside the shrinking loop, while the window is still valid
- [ ] only at the end of the array
> Every valid window is a candidate. Shrinking then looks for a shorter one.

? Why can't a plain "sum ≤ K" window handle negative numbers?
- [ ] negative numbers can't be stored in a window
- [ ] the window would need to be fixed size
- [x] adding an element can decrease the sum, so validity isn't monotone and shrinking decisions can be wrong
> Windows rely on "bigger window, bigger (or equal) measure".
:::

## Learn more

- [LeetCode discussion: sliding window template](https://leetcode.com/problems/minimum-window-substring/solutions/26808/here-is-a-10-line-template-that-can-solve-most-substring-problems/).
- *Algorithms* (Sedgewick & Wayne) on amortised analysis.
