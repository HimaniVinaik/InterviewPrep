# Big-O & Complexity Analysis

> **Key idea:** Big-O describes how the work grows as the input grows, ignoring constant factors. In interviews it does two jobs. It tells you whether an idea is fast enough **before** you code it, and it's how you explain your solution afterwards. The input limits in a problem statement usually tell you which complexity the interviewer expects.

## Counting work

Look at how many times the innermost statement runs, as a function of the input size n.

| Code shape | Work | Name |
|---|---|---|
| fixed number of steps | O(1) | constant |
| halve the range each step | O(log n) | logarithmic |
| one loop over the input | O(n) | linear |
| sort, or n × (halving) | O(n log n) | linearithmic |
| loop inside a loop over the input | O(n²) | quadratic |
| try every subset | O(2ⁿ) | exponential |
| try every ordering | O(n!) | factorial |

Rules of thumb:
- **Sequential** pieces add: O(n) + O(n log n) = O(n log n), so keep the dominant term.
- **Nested** pieces multiply: a loop of n around an O(log n) lookup is O(n log n).
- **Different inputs get different letters**: looping over strings of length m inside a list of n words is O(n·m), not O(n²).

## Reading the target from the constraints

A typical machine does roughly 10⁸ simple operations per second. Use this to estimate what fits:

| n up to | Acceptable complexity |
|---|---|
| 10–12 | O(n!), O(2ⁿ · n) |
| 20–25 | O(2ⁿ) |
| 500 | O(n³) |
| 5 000 | O(n²) |
| 10⁵–10⁶ | O(n log n) or O(n) |
| 10⁹ and more | O(log n) or O(1), e.g. maths or binary search |

So "n ≤ 10⁵" quietly says "don't write a double loop".

## Amortised cost

Some operations are usually cheap but occasionally expensive. `vector::push_back` doubles its capacity when it's full, which copies everything (O(n)). Doubling means the copies over n pushes add up to at most about 2n, so each push is **O(1) amortised**. The same reasoning covers hash-table rehashing, and loops where an inner `while` moves a pointer that never goes backwards (sliding windows, monotonic stacks). There, each element is pushed and popped at most once, so the total is O(n) even though the loops are nested.

## Space complexity

Count the **extra** memory you allocate: containers, recursion depth (each call uses a stack frame), and copies. Interviewers usually exclude the output itself. A recursive DFS on a tree of height h uses O(h) stack. That is O(n) for a degenerate tree shaped like a linked list.

## Seeing it in numbers

```cpp
#include <cstdio>

int main() {
    long long n = 1000, ops;

    ops = 0;
    for (long long i = 0; i < n; ++i) ++ops;                       // O(n)
    printf("single loop:        %lld\n", ops);

    ops = 0;
    for (long long i = 0; i < n; ++i)
        for (long long j = 0; j < n; ++j) ++ops;                   // O(n^2)
    printf("nested loops:       %lld\n", ops);

    ops = 0;
    for (long long i = 0; i < n; ++i)
        for (long long j = i + 1; j < n; ++j) ++ops;               // n(n-1)/2: still O(n^2)
    printf("all pairs i<j:      %lld\n", ops);

    ops = 0;
    for (long long len = n; len > 1; len /= 2) ++ops;              // O(log n)
    printf("halving:            %lld\n", ops);

    // Amortised: the inner pointer j only moves forward, so the total work is O(n), not O(n^2).
    ops = 0;
    long long j = 0;
    for (long long i = 0; i < n; ++i)
        while (j < i) { ++j; ++ops; }
    printf("two-pointer total:  %lld\n", ops);
    return 0;
}
```

The "all pairs" loop does half the work of the full double loop, but it's still O(n²): constants don't change the growth rate.

## Common mistakes

| Mistake | Fix |
|---|---|
| Calling a "nested loop with a moving pointer" O(n²) | ask how many times the inner pointer moves **in total** |
| Forgetting hidden loops: `s.substr`, `string +`, `vector` copies, `erase` from the middle | each is O(length); inside a loop they multiply |
| Ignoring recursion stack space | count the maximum depth |
| Writing O(n + m) as O(n) when m can be larger | keep every independent input size |
| Saying a hash map is O(1) "always" | O(1) **average**; worst case O(n) |

:::quiz Big-O
? A function loops over n numbers and does a binary search over a sorted array of size n in each iteration. What is its complexity?
- [ ] O(n)
- [ ] O(n²)
- [x] O(n log n)
> n iterations × O(log n) per search.

? The constraints say n ≤ 10⁵. Which idea is too slow?
- [ ] sorting, then one pass
- [x] checking every pair of elements
- [ ] one pass with a hash map
> 10¹⁰ pair checks is far beyond the ~10⁸ operations per second budget.

? A loop over i contains `while (j < i) ++j;` where j never decreases. Total work over the whole run?
- [ ] O(n²)
- [x] O(n)
- [ ] O(n log n)
> j moves forward at most n times in total, across all iterations of the outer loop.

? A recursive DFS visits every node of a tree with n nodes and height h. Extra space?
- [x] O(h), which is O(n) in the worst case
- [ ] O(1)
- [ ] O(n log n)
> The call stack holds one frame per level of the current path.
:::

## Learn more

- *Grokking Algorithms* (A. Bhargava), chapter 1: a gentle introduction.
- [Big-O Cheat Sheet](https://www.bigocheatsheet.com/): complexities of common operations.
- CLRS chapter 3, "Growth of Functions"; chapter 17, "Amortized Analysis".
