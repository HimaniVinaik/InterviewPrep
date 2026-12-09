# Designing Data-Structure Classes

> **Key idea:** "Design X" problems (LRU cache, min stack, time-based store, Twitter feed, median finder) give you an **API with required complexities**. The job is to choose member containers so that **every** operation meets its bound, and to keep them consistent: each method must preserve the class **invariants**. Usually no single container works, and you **combine two**: one for fast lookup and one for order.

## A method for any design problem

1. **List the operations and their required costs** (e.g. `get` O(1), `put` O(1)).
2. **For each operation, ask what it needs:** lookup by key? The oldest or newest item? The minimum? Sorted order? Something by time?
3. **Pick a container for each need**: hash map → lookup; linked list / deque → order of use; heap → min/max; ordered map → sorted keys or "latest ≤ t".
4. **Link them**: store iterators or keys from one container in the other, so an update in one can find its partner in O(1).
5. **Write the invariants** as comments ("every key in the map points to its node in the list"), and check that each method keeps them.
6. **Edge cases**: capacity 0, updating an existing key, empty structure queries.

## Common combinations

| Design | Containers | Why |
|---|---|---|
| LRU cache | `unordered_map<key, list::iterator>` + `list<pair<key,value>>` | map finds the node; the list keeps recency order with O(1) move-to-front (`splice`) |
| min stack | stack of (value, minSoFar) | the minimum is restored on pop |
| queue from stacks | two stacks | amortised O(1) |
| median of a stream | max-heap (lower half) + min-heap (upper half) | the tops are the middle elements |
| time-based key-value | `unordered_map<key, vector<(time, value)>>` | times arrive increasing → binary search |
| social feed | map user → tweets (time-ordered), map user → followees, heap to merge the latest k | a k-way merge of recent tweets |

## Worked example: an LRU cache

```cpp
#include <cstdio>
#include <list>
#include <unordered_map>
#include <utility>
using namespace std;

class LRUCache {
public:
    explicit LRUCache(int capacity) : cap_(capacity) {}

    int get(int key) {
        auto it = pos_.find(key);
        if (it == pos_.end()) return -1;
        order_.splice(order_.begin(), order_, it->second);   // move to the front: O(1), iterator stays valid
        return it->second->second;
    }

    void put(int key, int value) {
        if (cap_ <= 0) return;
        auto it = pos_.find(key);
        if (it != pos_.end()) {                              // update + mark as most recent
            it->second->second = value;
            order_.splice(order_.begin(), order_, it->second);
            return;
        }
        if ((int)order_.size() == cap_) {                    // evict the least recently used (back)
            pos_.erase(order_.back().first);
            order_.pop_back();
        }
        order_.emplace_front(key, value);
        pos_[key] = order_.begin();
    }

private:
    // Invariant: pos_ has exactly the keys in order_, and pos_[k] points at k's node. Front = most recent.
    int cap_;
    list<pair<int, int>> order_;
    unordered_map<int, list<pair<int, int>>::iterator> pos_;
};

int main() {
    LRUCache c(2);
    c.put(1, 1);
    c.put(2, 2);
    printf("get(1) = %d\n", c.get(1));     // 1; key 2 is now least recent
    c.put(3, 3);                           // evicts 2
    printf("get(2) = %d\n", c.get(2));     // -1
    c.put(4, 4);                           // evicts 1
    printf("get(1) = %d, get(3) = %d, get(4) = %d\n", c.get(1), c.get(3), c.get(4));
    return 0;
}
```

`std::list` iterators stay valid when **other** nodes are inserted or erased, and `splice` moves a node without invalidating it. That's why the map can safely store list iterators. Storing `vector` indices instead breaks as soon as you erase from the middle.

## Common mistakes

| Mistake | Fix |
|---|---|
| updating one container but not the other | write the invariant and check every method against it |
| evicting before checking whether the key already exists | handle "update existing" first |
| storing iterators into a `vector` that later reallocates | a `list`, or indices that never move |
| O(n) search inside a method that must be O(1) | add the missing index structure |
| reading `front()` or `top()` of an empty container | handle the empty state explicitly |

:::quiz Designing classes
? LRU cache: why a doubly linked list rather than a vector for the recency order?
- [ ] vectors can't store pairs
- [ ] lists use less memory
- [x] moving any element to the front and removing the back are O(1) in a list, and iterators stay valid
> In a vector, moving an element from the middle is O(n).

? What does the hash map in an LRU cache store as its value?
- [x] an iterator to the key's node in the list
- [ ] the value only
- [ ] the key's position as an integer index
> That lets get/put find and move the node in O(1).

? A median-of-stream class uses two heaps. Which invariant must every insert restore?
- [ ] both heaps hold the same number of elements at all times
- [x] all of the lower heap ≤ all of the upper heap, and their sizes differ by at most one
- [ ] the heaps are sorted arrays
> Then the median is one top, or the average of the two tops.
:::

## Learn more

- [cppreference: std::list::splice](https://en.cppreference.com/w/cpp/container/list/splice).
- *Elements of Programming Interviews*, "Design problems".
