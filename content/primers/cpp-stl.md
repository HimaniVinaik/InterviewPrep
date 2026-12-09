# The C++ STL Toolbox

> **Key idea:** Almost every interview solution in C++ is built from a handful of standard containers and algorithms. Knowing their exact behaviour lets you spend your time on the idea instead of on syntax: what each call costs, what it returns, and what invalidates what.

## Containers at a glance

| Container | Use it for | Key operations (cost) |
|---|---|---|
| `vector<T>` | the default sequence | `push_back` O(1) amortised, `[i]` O(1), insert/erase in the middle O(n) |
| `string` | text; a vector of `char` | same as vector, plus `substr` O(len), `find` |
| `array<T, N>` | fixed size known at compile time | no allocation; good for `count[26]` |
| `deque<T>` | push/pop at both ends | `push_front`/`push_back`/`pop_*` O(1) |
| `stack<T>`, `queue<T>` | LIFO / FIFO adaptors | `push`, `pop`, `top`/`front` O(1) |
| `priority_queue<T>` | max-heap by default | `push`/`pop` O(log n), `top` O(1) |
| `unordered_map/set` | hashing | average O(1) lookups |
| `map/set/multiset` | ordered keys | O(log n), `lower_bound`, sorted iteration |
| `pair<A,B>`, `tuple` | small bundles | compared lexicographically |

## Algorithms worth knowing by heart

```cpp
#include <algorithm>
#include <cstdio>
#include <numeric>
#include <string>
#include <vector>
using namespace std;

int main() {
    vector<int> v = {5, 1, 4, 1, 3};

    sort(v.begin(), v.end());                                   // 1 1 3 4 5
    sort(v.begin(), v.end(), greater<int>());                   // 5 4 3 1 1
    sort(v.begin(), v.end(), [](int a, int b) { return a < b; });   // custom comparator: "a before b?"

    int total = accumulate(v.begin(), v.end(), 0);              // 14 (use 0LL for long long sums!)
    int mx = *max_element(v.begin(), v.end());                  // 5
    int ones = (int)count(v.begin(), v.end(), 1);               // 2
    reverse(v.begin(), v.end());

    sort(v.begin(), v.end());
    auto it = lower_bound(v.begin(), v.end(), 3);               // first element >= 3
    auto up = upper_bound(v.begin(), v.end(), 3);               // first element > 3
    printf("sum=%d max=%d ones=%d lb_index=%d ub_index=%d\n", total, mx, ones,
           (int)(it - v.begin()), (int)(up - v.begin()));

    v.erase(unique(v.begin(), v.end()), v.end());               // remove adjacent duplicates (sort first)
    printf("unique count=%zu\n", v.size());

    string s = "hello world";
    size_t pos = s.find("world");                               // npos if absent
    printf("found at %zu, substr=%s\n", pos, s.substr(pos, 3).c_str());

    vector<vector<int>> grid(3, vector<int>(4, 0));             // 3 rows x 4 columns of zeros
    grid[2][3] = 7;
    printf("rows=%zu cols=%zu last=%d\n", grid.size(), grid[0].size(), grid[2][3]);

    // Pairs sort by first, then second.
    vector<pair<int, char>> ps = {{2, 'b'}, {1, 'z'}, {2, 'a'}};
    sort(ps.begin(), ps.end());
    printf("first pair: (%d,%c)\n", ps[0].first, ps[0].second);
    return 0;
}
```

## References, copies and `auto`

- `for (auto x : v)` **copies** each element. Use `for (auto& x : v)` to modify, and `for (const auto& x : v)` to read large elements cheaply.
- Pass big inputs as `const vector<int>&`. Passing by value copies the whole thing.
- `auto` deduces the type, but `auto x = v[0];` is a copy, not a reference.

## Lambdas

`[capture](params) { body }`. `[&]` captures surrounding variables by reference, and `[=]` by copy. They are mostly used as comparators and small helpers:

```cpp
// no-test (fragment)
auto inBounds = [&](int r, int c) { return r >= 0 && r < rows && c >= 0 && c < cols; };
```

Recursive lambdas need `std::function` (or C++23 "deducing this"). A plain member function is often simpler.

## Iterator invalidation (the classic crash)

| You did | These are invalid afterwards |
|---|---|
| `vector::push_back` that reallocated | **all** iterators, pointers and references into it |
| `vector::erase(it)` | `it` and everything after it (use the returned iterator) |
| `unordered_map` insert that rehashed | iterators (references to elements stay valid) |
| `map::erase(it)` | only `it` |

## Common mistakes

| Mistake | Fix |
|---|---|
| `accumulate(v.begin(), v.end(), 0)` on large values | the init value sets the type: use `0LL` |
| `v.size() - 1` when v is empty | `size()` is unsigned, so this wraps to a huge number. Cast with `(int)v.size()` |
| comparator returning `a <= b` | must be a strict weak ordering: use `<`. `<=` can crash `sort` |
| `s += a + b` with string temporaries in a loop | build with `push_back` / `+=` on one string |
| using `endl` in tight output loops | `'\n'` (endl also flushes) |

:::quiz STL toolbox
? What does `lower_bound(v.begin(), v.end(), x)` return on a sorted vector?
- [ ] the last element less than x
- [x] an iterator to the first element ≥ x (or end)
- [ ] the index of x, or -1
> `upper_bound` gives the first element > x.

? Why can `sort(v.begin(), v.end(), [](int a, int b){ return a <= b; })` misbehave?
- [ ] lambdas can't be comparators
- [ ] it sorts in descending order
- [x] the comparator must be a strict ordering; `<=` returns true for equal elements and breaks sort's assumptions
> Equal elements must compare false both ways.

? `vector<int> v; v.size() - 1` evaluates to…
- [x] a huge unsigned number
- [ ] -1
- [ ] a compile error
> `size()` returns `size_t`, which is unsigned. Subtraction wraps around.
:::

## Learn more

- [cppreference: Algorithms library](https://en.cppreference.com/w/cpp/algorithm).
- [cppreference: Containers library](https://en.cppreference.com/w/cpp/container) (see the iterator-invalidation table).
- S. Meyers, *Effective STL*.
