# Ordered Maps & Sets

> **Key idea:** `std::map`, `std::set` and `std::multiset` keep their keys **sorted** at all times. They're balanced binary search trees (usually red–black). Every insert, erase and lookup is O(log n). The real power is in **ordered queries**: the smallest key, the next key ≥ x, the previous key, and iterating a range. Hash tables can't do any of these.

## When to reach for an ordered container

- "Find the **closest** / next larger / previous smaller value among items inserted so far."
- "Latest value with timestamp ≤ t."
- "Repeatedly take the smallest and remove it, but also delete arbitrary elements" (a heap can't delete arbitrary elements).
- "Keep a sliding window **sorted**" (multiset: insert the new element, erase one copy of the old).
- You need to iterate keys in order at the end.

## The query toolkit

| Call | Returns |
|---|---|
| `s.lower_bound(x)` | first element **≥ x** (or `end()`) |
| `s.upper_bound(x)` | first element **> x** |
| `prev(s.upper_bound(x))` | last element **≤ x** (check it isn't `begin()` first) |
| `*s.begin()`, `*s.rbegin()` | the minimum and maximum |
| `s.erase(s.find(x))` | remove **one** copy from a multiset (`s.erase(x)` removes all copies!) |
| `m[k]` / `m.find(k)` | as for unordered_map |

Use the **member** `s.lower_bound(x)`. The free function `std::lower_bound(s.begin(), s.end(), x)` works on set iterators but is O(n).

```cpp
#include <cstdio>
#include <iterator>
#include <map>
#include <set>
#include <string>
using namespace std;

int main() {
    set<int> s = {10, 20, 30, 40};
    auto it = s.lower_bound(25);
    printf("first >= 25: %d\n", *it);
    auto le = s.upper_bound(25);
    if (le != s.begin()) printf("last <= 25: %d\n", *prev(le));
    printf("min %d, max %d\n", *s.begin(), *s.rbegin());

    // Time-based lookup: value at the latest time <= t.
    map<int, string> history = {{1, "a"}, {4, "b"}, {9, "c"}};
    for (int t : {0, 4, 7, 12}) {
        auto u = history.upper_bound(t);
        printf("t=%d -> %s\n", t, u == history.begin() ? "(none)" : prev(u)->second.c_str());
    }

    // Multiset: erase ONE copy vs all copies.
    multiset<int> ms = {5, 5, 5, 7};
    ms.erase(ms.find(5));
    printf("after erasing one 5: size %zu\n", ms.size());
    ms.erase(5);
    printf("after erasing all 5s: size %zu\n", ms.size());

    // Counting map iterates in key order: handy for "consecutive groups" problems.
    map<int, int> cnt;
    for (int x : {3, 1, 2, 2, 3, 4}) cnt[x]++;
    printf("smallest key %d with count %d\n", cnt.begin()->first, cnt.begin()->second);
    return 0;
}
```

## Ordered vs unordered vs heap

| Need | Best choice |
|---|---|
| exact lookup only | `unordered_map` / `unordered_set` (O(1) average) |
| min or max only, with push/pop | `priority_queue` (smaller constants) |
| min/max **plus** deleting arbitrary items | `multiset` |
| neighbours of a value, or ranges | `set` / `map` |
| sorted output at the end only | collect, then `sort` once |

## Common mistakes

| Mistake | Fix |
|---|---|
| `ms.erase(value)` meaning to remove one copy | `ms.erase(ms.find(value))` |
| `prev(it)` when `it == begin()` | undefined; check first |
| dereferencing `end()` from `lower_bound` | check `it != s.end()` |
| `std::lower_bound` on a set | member `s.lower_bound` (O(log n) instead of O(n)) |
| modifying keys through an iterator | keys are const: erase and reinsert |

:::quiz Ordered containers
? How do you get the largest element ≤ x in `set<int> s`?
- [ ] `*s.lower_bound(x)`
- [x] `*prev(s.upper_bound(x))`, after checking that `upper_bound(x)` isn't `begin()`
- [ ] `*s.upper_bound(x)`
> upper_bound gives the first element > x; the one before it is ≤ x.

? `multiset<int> m = {2, 2, 3}; m.erase(2);` leaves…
- [ ] {2, 3}
- [x] {3}
- [ ] {2, 2, 3}
> erase(value) removes every copy; erase(m.find(2)) removes one.

? Why not just use a priority_queue for a sorted sliding window?
- [ ] priority queues can't hold duplicates
- [ ] they're slower for push
- [x] the element leaving the window must be deleted, and a heap can't delete arbitrary elements efficiently
> A multiset supports erasing any element in O(log n).
:::

## Learn more

- [cppreference: std::set](https://en.cppreference.com/w/cpp/container/set), [std::map::upper_bound](https://en.cppreference.com/w/cpp/container/map/upper_bound).
- [Wikipedia: Red–black tree](https://en.wikipedia.org/wiki/Red%E2%80%93black_tree).
