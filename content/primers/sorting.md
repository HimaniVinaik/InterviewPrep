# Sorting & Comparators

> **Key idea:** Sorting costs O(n log n) and buys structure. Equal items become neighbours, the smallest and largest sit at the ends, and binary search, two pointers and greedy sweeps become possible. Many "hard" problems turn easy once you sort by the right key.

## What sorting gives you

- **Duplicates are adjacent**: check `a[i] == a[i-1]`.
- **Order lets you discard candidates**: two pointers from both ends (Two Sum II, 3Sum).
- **Binary search** becomes available: `lower_bound`, `upper_bound`.
- **Greedy sweeps**: process intervals by start or end time, events by time.
- **Canonical forms**: sorted letters identify anagrams.

## std::sort and comparators

`std::sort` is an introsort: O(n log n) worst case, not stable. `std::stable_sort` keeps the original order of equal elements, and costs O(n log n) with extra memory.

A comparator `comp(a, b)` answers **"should a come before b?"**. It must be a *strict weak ordering*: `comp(a, a)` is false, and it's consistent. Never use `<=`.

```cpp
#include <algorithm>
#include <cstdio>
#include <string>
#include <vector>
using namespace std;

int main() {
    // Sort intervals by start; ties by end.
    vector<vector<int>> iv = {{3, 5}, {1, 4}, {1, 2}, {6, 7}};
    sort(iv.begin(), iv.end(), [](const vector<int>& a, const vector<int>& b) {
        return a[0] != b[0] ? a[0] < b[0] : a[1] < b[1];
    });
    for (auto& v : iv) printf("[%d,%d] ", v[0], v[1]);
    printf("\n");

    // Sort indices by value (keeps the original positions).
    vector<int> val = {40, 10, 30, 20};
    vector<int> idx = {0, 1, 2, 3};
    sort(idx.begin(), idx.end(), [&](int i, int j) { return val[i] < val[j]; });
    printf("indices by value: ");
    for (int i : idx) printf("%d ", i);
    printf("\n");

    // Descending by frequency, then ascending by value: compare tuples.
    vector<pair<int, int>> freqVal = {{2, 7}, {3, 1}, {2, 4}};
    sort(freqVal.begin(), freqVal.end(), [](auto& a, auto& b) {
        if (a.first != b.first) return a.first > b.first;
        return a.second < b.second;
    });
    for (auto& [f, v] : freqVal) printf("(f=%d v=%d) ", f, v);
    printf("\n");

    // Counting sort for small key ranges: O(n + k).
    vector<int> colors = {2, 0, 2, 1, 1, 0};
    int count[3] = {};
    for (int c : colors) count[c]++;
    int w = 0;
    for (int c = 0; c < 3; ++c)
        while (count[c]--) colors[w++] = c;
    printf("counting sort: ");
    for (int c : colors) printf("%d ", c);
    printf("\n");

    // Canonical key: sorted letters.
    string s = "listen";
    sort(s.begin(), s.end());
    printf("sorted letters: %s\n", s.c_str());
    return 0;
}
```

## Beyond comparison sorting

| Method | When | Cost |
|---|---|---|
| counting sort | keys are small integers (0..k) | O(n + k) |
| bucket sort | values (or frequencies) map to a bounded range | O(n + buckets) |
| `nth_element` | you only need the k-th element / top-k unordered | O(n) average |
| `partial_sort` | the k smallest, sorted | O(n log k) |

## When *not* to sort

- The answer needs **original indices**: sort indices or pairs `(value, index)` instead.
- O(n) is required and a hash map works.
- The order of arrival matters (streaming, sliding windows).

## Common mistakes

| Mistake | Fix |
|---|---|
| comparator with `<=` | strict `<` |
| sorting by value and then returning positions from the sorted array | carry the index along |
| comparator taking `vector<int>` by value | `const vector<int>&`: copies inside sort are slow |
| assuming `std::sort` is stable | `stable_sort` when equal keys must keep their order |
| comparing `a - b` as an int for ordering | can overflow; compare directly |

:::quiz Sorting
? A comparator `comp(a, b)` should return true when…
- [ ] a and b are equal
- [ ] b should come before a
- [x] a should come before b
> And it must return false for equal elements.

? You need the original index of each element after sorting by value. What do you sort?
- [x] indices (or (value, index) pairs) using the values as keys
- [ ] the values, then search for each one
- [ ] nothing; indices are preserved
> Searching back for positions breaks with duplicates and costs extra time.

? Which sorts values from a range 0..2 in O(n)?
- [x] counting sort
- [ ] std::sort
- [ ] binary search
> With only 3 possible keys, count them and rewrite the array.
:::

## Learn more

- [cppreference: std::sort](https://en.cppreference.com/w/cpp/algorithm/sort) and [Compare requirements](https://en.cppreference.com/w/cpp/named_req/Compare).
- Visualgo: [sorting visualisations](https://visualgo.net/en/sorting).
