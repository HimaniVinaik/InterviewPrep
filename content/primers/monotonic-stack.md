# Monotonic Stacks

> **Key idea:** A monotonic stack keeps its elements in sorted order (increasing or decreasing). When a new element would break the order, you pop. At the moment of popping, the new element is exactly the **next greater (or smaller) element** of the popped one. Every element is pushed and popped once, so the whole scan is O(n), compared with O(n²) for "look ahead from every index".

## The next-greater-element pattern

Store **indices** (so you can compute distances), keeping the values at those indices decreasing:

```text
for i in 0..n-1:
    while stack not empty and a[stack.top] < a[i]:
        j = stack.pop()
        nextGreater[j] = i          // a[i] is the first value to the right of j that beats a[j]
    stack.push(i)
// indices still on the stack have no greater element to their right
```

Variations:

| Want | Stack keeps | Pop while |
|---|---|---|
| next greater to the right | decreasing values | `a[top] < a[i]` |
| next smaller to the right | increasing values | `a[top] > a[i]` |
| previous greater to the left | (scan left to right) after popping, the top is the previous greater | |
| ties | decide `<` vs `<=` from whether equal values should stop the search | |

## The histogram family

For each bar, the largest rectangle that uses it as the **shortest** bar extends from the previous smaller bar to the next smaller bar. An increasing stack finds both in one pass. When a bar is popped, the new bar is its right boundary and the element below it on the stack is its left boundary. Adding a 0-height sentinel at the end flushes the stack.

## Car fleets, temperatures and friends

- *Daily temperatures:* the next warmer day = the next greater element; the answer is the index difference.
- *Car fleet:* sort by position. A car that would catch the car ahead merges with it, and a stack of arrival times keeps only the fleets that stay separate.
- *Stock span:* the previous greater element.

```cpp
#include <algorithm>
#include <cstdio>
#include <vector>
using namespace std;

int main() {
    // Days until a warmer temperature (0 if none).
    vector<int> t = {73, 74, 75, 71, 69, 72, 76, 73};
    int n = (int)t.size();
    vector<int> wait(n, 0), st;
    for (int i = 0; i < n; ++i) {
        while (!st.empty() && t[st.back()] < t[i]) {
            wait[st.back()] = i - st.back();
            st.pop_back();
        }
        st.push_back(i);
    }
    printf("wait: ");
    for (int w : wait) printf("%d ", w);
    printf("\n");

    // Largest rectangle in a histogram with an increasing stack and a 0 sentinel.
    vector<int> h = {2, 1, 5, 6, 2, 3};
    h.push_back(0);
    vector<int> inc;
    long long best = 0;
    for (int i = 0; i < (int)h.size(); ++i) {
        while (!inc.empty() && h[inc.back()] >= h[i]) {
            int height = h[inc.back()];
            inc.pop_back();
            int left = inc.empty() ? -1 : inc.back();   // previous smaller bar
            best = max(best, (long long)height * (i - left - 1));
        }
        inc.push_back(i);
    }
    printf("largest rectangle: %lld\n", best);
    return 0;
}
```

## Why O(n)?

Each index is pushed exactly once and popped at most once. The `while` loop's total iterations over the whole run are therefore at most n, even though it sits inside a `for`.

## Common mistakes

| Mistake | Fix |
|---|---|
| storing values instead of indices | indices give distances and widths; values are `a[idx]` |
| wrong direction of the inequality | write down "pop while the top is *worse* than the new element" for your problem |
| forgetting the elements left on the stack at the end | they have no next greater/smaller (or use a sentinel) |
| histogram width off by one | width = `i − left − 1`, where `left` is the new top after popping (or −1) |
| ties double-counted or missed | choose `<` vs `<=` deliberately |

:::quiz Monotonic stacks
? In the next-greater-element scan, when index j is popped because of index i, what is i?
- [ ] the largest value in the array
- [ ] the previous greater element of j
- [x] the first index to the right of j with a larger value
> Everything between j and i was smaller, or it would have popped j earlier.

? Why is the monotonic stack scan O(n)?
- [x] each index is pushed once and popped at most once
- [ ] the stack never exceeds size log n
- [ ] the inner loop runs at most once per iteration
> Amortised analysis over the whole run.

? Largest rectangle: when bar k is popped at index i, the rectangle's left boundary is…
- [ ] index 0
- [ ] k − 1
- [x] the index now on top of the stack (the previous smaller bar), or −1 if empty
> Bars between that index and i are all at least as tall as bar k.
:::

## Learn more

- [LeetCode discussion: monotonic stack patterns](https://leetcode.com/discuss/study-guide/2347639/A-comprehensive-guide-and-template-for-monotonic-stack-based-problems).
- [CP-Algorithms: minimum stack / queue](https://cp-algorithms.com/data_structures/stack_queue_modification.html).
