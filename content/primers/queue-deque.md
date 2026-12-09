# Queues & Deques

> **Key idea:** A queue is first-in, first-out (FIFO). It processes things in arrival order: BFS levels, task scheduling, buffering. A **deque** allows O(1) push and pop at *both* ends. Its most famous use is the **monotonic deque**, which gives the maximum or minimum of every sliding window in O(n) total.

## C++ containers

| Type | Operations |
|---|---|
| `queue<T>` | `push`, `pop`, `front`, `back`, `empty`, `size` |
| `deque<T>` | `push_front`, `push_back`, `pop_front`, `pop_back`, `front`, `back`, `[i]` |
| ring buffer (array + head/tail indices) | the embedded way: fixed memory, no allocation |

As with `stack`, `pop()` returns void.

## Queue patterns

- **BFS:** push the start, then repeatedly pop and push unvisited neighbours. To process **level by level**, record `size()` at the start of each level and pop exactly that many.
- **Simulation / scheduling:** rounds of processing (task cooldowns, rotting oranges, hot potato).
- **Queue via two stacks** (see Stacks), and **stack via queues** (rotate after each push).

## The monotonic deque (sliding-window maximum)

Keep indices in the deque with **decreasing values**:
1. Pop from the **back** while the new value is ≥ the back's value. Those elements can never be the maximum again, because the new one is larger and will stay in the window longer.
2. Push the new index at the back.
3. Pop from the **front** if that index has left the window.
4. The front is the maximum of the current window.

Each index enters and leaves once → O(n) for all windows (compared with O(n·k) naively, or O(n log k) with a heap).

```cpp
#include <cstdio>
#include <deque>
#include <queue>
#include <vector>
using namespace std;

int main() {
    // Sliding-window maximum with a monotonic deque of indices.
    vector<int> a = {1, 3, -1, -3, 5, 3, 6, 7};
    int k = 3;
    deque<int> dq;
    printf("window maxima:");
    for (int i = 0; i < (int)a.size(); ++i) {
        while (!dq.empty() && a[dq.back()] <= a[i]) dq.pop_back();   // dominated elements leave
        dq.push_back(i);
        if (dq.front() <= i - k) dq.pop_front();                     // expired from the window
        if (i >= k - 1) printf(" %d", a[dq.front()]);
    }
    printf("\n");

    // Level-by-level processing: count levels of a tiny implicit tree (node x has children 2x and 2x+1, up to 10).
    queue<int> q;
    q.push(1);
    int levels = 0;
    while (!q.empty()) {
        int width = (int)q.size();               // freeze the level size first
        for (int i = 0; i < width; ++i) {
            int x = q.front(); q.pop();
            for (int c : {2 * x, 2 * x + 1}) if (c <= 10) q.push(c);
        }
        ++levels;
    }
    printf("levels: %d\n", levels);

    // Fixed-size ring buffer: head = next read, count = items stored.
    int buf[4], head = 0, count = 0;
    auto push = [&](int x) { if (count == 4) return false; buf[(head + count) % 4] = x; ++count; return true; };
    auto pop = [&](int& x) { if (count == 0) return false; x = buf[head]; head = (head + 1) % 4; --count; return true; };
    for (int x = 1; x <= 5; ++x) printf("push %d: %s\n", x, push(x) ? "ok" : "full");
    int v;
    pop(v);
    printf("popped %d, push 6: %s\n", v, push(6) ? "ok" : "full");
    return 0;
}
```

## Common mistakes

| Mistake | Fix |
|---|---|
| using `q.size()` as the loop bound while pushing inside the loop | save the level size first |
| storing values in the monotonic deque | store indices so you can expire old ones |
| expiring with the wrong comparison | the front leaves when `front <= i − k` |
| ring buffer "full vs empty" ambiguity when head == tail | keep a count, or leave one slot empty |
| marking BFS nodes visited when popped | mark when pushed |

:::quiz Queues and deques
? In the sliding-window-maximum deque, why can you discard smaller elements from the back when a new larger one arrives?
- [x] they're older and smaller, so the new element beats them for every future window they share
- [ ] the deque has a fixed size
- [ ] they have already expired
> A dominated element can never become the maximum again.

? BFS level order: why record `q.size()` before the inner loop?
- [ ] size() is slow
- [x] the loop pushes the next level's nodes, so the size changes while you iterate
- [ ] to count the leaves
> Freezing the count separates one level from the next.

? A ring buffer with head == tail could mean full or empty. A common fix?
- [ ] use a linked list
- [ ] make the buffer size a power of two
- [x] keep a separate element count (or always leave one slot unused)
> Either removes the ambiguity.
:::

## Learn more

- [cppreference: std::deque](https://en.cppreference.com/w/cpp/container/deque).
- [CP-Algorithms: minimum queue](https://cp-algorithms.com/data_structures/stack_queue_modification.html).
