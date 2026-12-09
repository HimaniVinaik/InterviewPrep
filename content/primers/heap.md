# Heaps & Priority Queues

> **Key idea:** A heap gives you the **smallest (or largest) element in O(1)**, with insert and remove-top in O(log n). Reach for one whenever you repeatedly need "the best remaining item": the top k elements, merging k sorted lists, scheduling the next event, Dijkstra, or a running median.

## std::priority_queue

```cpp
// no-test (reference)
priority_queue<int> maxH;                               // largest on top (default)
priority_queue<int, vector<int>, greater<int>> minH;    // smallest on top
priority_queue<pair<int,int>> pq;                       // compares .first, then .second
// custom: auto cmp = [](const T& a, const T& b) { return a.cost > b.cost; };  // ">" → min-heap
// priority_queue<T, vector<T>, decltype(cmp)> pq(cmp);
```

The comparator says "a has **lower** priority than b". So `less` (the default) gives a max-heap, and a `>` comparator gives a min-heap. That's backwards from intuition; memorise it.

`push`, `pop` O(log n); `top` O(1). There's no decrease-key and no arbitrary deletion. Instead, push a new entry and **skip stale ones** when popped (lazy deletion).

## Top-k: keep a heap of size k

To find the k **largest** of n items, keep a **min**-heap of size k. Push each item; if the size exceeds k, pop the smallest. At the end the heap holds the k largest, and its top is the k-th largest. Cost: O(n log k), better than sorting when k ≪ n.

| Want | Heap type | Size |
|---|---|---|
| k largest / k-th largest | min-heap | k |
| k smallest / k closest | max-heap | k |
| merge k sorted lists | min-heap of (value, list id) | k |
| running median | max-heap (low half) + min-heap (high half) | n |

## How it works (for "implement a heap" questions)

A complete binary tree stored in an array: children of `i` are `2i+1` and `2i+2`, the parent is `(i−1)/2`. Push appends and **sifts up**; pop moves the last element to the root and **sifts down**. Building a heap from an array (heapify) is O(n), not O(n log n).

```cpp
#include <cstdio>
#include <functional>
#include <queue>
#include <utility>
#include <vector>
using namespace std;

int main() {
    // k-th largest with a size-k min-heap.
    vector<int> a = {3, 2, 1, 5, 6, 4};
    int k = 2;
    priority_queue<int, vector<int>, greater<int>> top;
    for (int x : a) {
        top.push(x);
        if ((int)top.size() > k) top.pop();      // throw away the smallest
    }
    printf("%d-th largest: %d\n", k, top.top());

    // Merge k sorted lists: always take the smallest current head.
    vector<vector<int>> lists = {{1, 4, 5}, {1, 3, 4}, {2, 6}};
    using Item = pair<int, pair<int, int>>;      // (value, (list, index))
    priority_queue<Item, vector<Item>, greater<Item>> pq;
    for (int i = 0; i < (int)lists.size(); ++i)
        if (!lists[i].empty()) pq.push({lists[i][0], {i, 0}});
    printf("merged:");
    while (!pq.empty()) {
        auto [v, pos] = pq.top(); pq.pop();
        printf(" %d", v);
        auto [li, idx] = pos;
        if (idx + 1 < (int)lists[li].size()) pq.push({lists[li][idx + 1], {li, idx + 1}});
    }
    printf("\n");

    // Running median with two heaps.
    priority_queue<int> lo;                                  // max-heap: lower half
    priority_queue<int, vector<int>, greater<int>> hi;       // min-heap: upper half
    for (int x : {5, 15, 1, 3}) {
        lo.push(x);
        hi.push(lo.top()); lo.pop();                         // keep every lo <= every hi
        if (hi.size() > lo.size()) { lo.push(hi.top()); hi.pop(); }   // lo may hold one extra
        double med = lo.size() > hi.size() ? lo.top() : (lo.top() + hi.top()) / 2.0;
        printf("after %d: median %.1f\n", x, med);
    }
    return 0;
}
```

## Common mistakes

| Mistake | Fix |
|---|---|
| comparator direction backwards | `greater<>` or a `>` lambda → **min**-heap |
| a max-heap of size k for the k largest | min-heap of size k (evict the smallest) |
| `top()` / `pop()` on an empty heap | check `empty()` |
| trying to update a priority in place | push a new entry; skip stale ones when popped |
| sorting everything when k is small | O(n log k) heap, or quickselect for O(n) average |

:::quiz Heaps
? To keep the k largest elements of a stream, use…
- [ ] a max-heap of size k
- [ ] a max-heap of all elements
- [x] a min-heap of size k, popping when it exceeds k
> The min-heap's top is the weakest of the current top k, so it's the one to evict.

? `priority_queue<int, vector<int>, greater<int>>` puts which element on top?
- [ ] the largest
- [x] the smallest
- [ ] the most recently pushed
> greater<> as the comparator makes a min-heap.

? std::priority_queue has no decrease-key. How does Dijkstra cope?
- [ ] it rebuilds the heap each time
- [x] it pushes a new (distance, node) pair and skips stale entries when popped
- [ ] it uses a sorted vector instead
> Lazy deletion: check whether the popped distance is still current.
:::

## Learn more

- [cppreference: std::priority_queue](https://en.cppreference.com/w/cpp/container/priority_queue).
- [Visualgo: binary heap](https://visualgo.net/en/heap).
