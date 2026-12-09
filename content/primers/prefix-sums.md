# Prefix Sums & Products

> **Key idea:** Precompute running totals once, in O(n). After that, any range total is a **difference of two prefixes** in O(1): `sum(a[i..j]) = P[j+1] − P[i]`. The same "accumulate from the left (and from the right)" idea gives products, counts, maxima and 2-D sums.

## The definition (use the extra leading zero)

`P[0] = 0`, `P[k] = a[0] + … + a[k−1]`. The array has length n + 1, which removes every special case for ranges that start at 0.

```text
a = [3, 1, 4, 1, 5]
P = [0, 3, 4, 8, 9, 14]
sum(a[1..3]) = P[4] − P[1] = 9 − 3 = 6   (1 + 4 + 1)
```

## Left and right passes

Some answers at index i depend on **everything to the left and everything to the right**:
- product of all elements except `a[i]` = (product left of i) × (product right of i).
- water above a bar = min(max to the left, max to the right) − height.
- candy / rating distributions: one pass from each side.

Compute `left[]` in a forward loop and `right[]` in a backward loop, or keep one of them as a running variable to save memory.

## Prefix sums + hash map: counting subarrays

"How many subarrays sum to k?" A subarray `(i, j]` sums to k exactly when `P[j] − P[i] = k`, i.e. `P[i] = P[j] − k`. Scan j, and count how many earlier prefixes equal `P[j] − k` with a hash map. That's O(n), and it works with negative numbers, where sliding windows fail.

```cpp
#include <cstdio>
#include <unordered_map>
#include <vector>
using namespace std;

int main() {
    vector<int> a = {3, 1, 4, 1, 5};
    int n = (int)a.size();
    vector<long long> P(n + 1, 0);
    for (int i = 0; i < n; ++i) P[i + 1] = P[i] + a[i];
    printf("sum a[1..3] = %lld\n", P[4] - P[1]);

    // Product of all others, without division: left pass into the output, right pass as a variable.
    vector<int> out(n, 1);
    for (int i = 1; i < n; ++i) out[i] = out[i - 1] * a[i - 1];     // out[i] = product of a[0..i-1]
    int right = 1;
    for (int i = n - 1; i >= 0; --i) { out[i] *= right; right *= a[i]; }
    printf("products except self: ");
    for (int x : out) printf("%d ", x);
    printf("\n");

    // Count subarrays with sum k (negatives allowed).
    vector<int> b = {1, -1, 2, 1, -2, 3};
    int k = 2, count = 0;
    long long run = 0;
    unordered_map<long long, int> seen{{0, 1}};                    // the empty prefix
    for (int x : b) {
        run += x;
        auto it = seen.find(run - k);
        if (it != seen.end()) count += it->second;
        seen[run]++;
    }
    printf("subarrays summing to %d: %d\n", k, count);

    // 2-D prefix sums: rectangle sum queries in O(1).
    vector<vector<int>> g = {{1, 2, 3}, {4, 5, 6}, {7, 8, 9}};
    vector<vector<int>> S(4, vector<int>(4, 0));
    for (int r = 0; r < 3; ++r)
        for (int c = 0; c < 3; ++c)
            S[r + 1][c + 1] = g[r][c] + S[r][c + 1] + S[r + 1][c] - S[r][c];
    int r1 = 1, c1 = 1, r2 = 2, c2 = 2;                               // the bottom-right 2x2 block
    printf("rectangle sum = %d\n", S[r2 + 1][c2 + 1] - S[r1][c2 + 1] - S[r2 + 1][c1] + S[r1][c1]);
    return 0;
}
```

## Common mistakes

| Mistake | Fix |
|---|---|
| Off-by-one between `P[j]` and `P[j+1]` | use the length-(n+1) convention and write the formula once |
| Overflow in long prefix sums | `long long` |
| Forgetting `seen[0] = 1` when counting subarrays | the empty prefix lets subarrays start at index 0 |
| Using division for "product except self" | zeros break it; use left/right products |
| Recomputing range sums with a loop per query | precompute once |

:::quiz Prefix sums
? With `P[0] = 0` and `P[k] = a[0] + … + a[k−1]`, the sum of `a[2..5]` is…
- [ ] P[5] − P[2]
- [x] P[6] − P[2]
- [ ] P[6] − P[1]
> The prefix up to index 5 inclusive is P[6], minus everything before index 2, which is P[2].

? Why seed the hash map with `{0: 1}` when counting subarrays that sum to k?
- [ ] to avoid division by zero
- [ ] because k could be 0
- [x] so a subarray starting at index 0 (whose prefix difference uses the empty prefix) is counted
> Without it, the subarrays that begin at the start are missed.

? Product of array except self, with one zero in the input: which elements of the output are non-zero?
- [x] only the one at the zero's index
- [ ] all of them
- [ ] none of them
> Every other product includes the zero.
:::

## Learn more

- [CP-Algorithms: prefix sums](https://cp-algorithms.com/data_structures/prefix_sums.html) (and the 2-D version).
- *Programming Pearls* (J. Bentley), column 8: the maximum subarray problem.
