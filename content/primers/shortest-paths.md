# Weighted Shortest Paths

> **Key idea:** When edges have weights, BFS no longer works. **Dijkstra** handles **non-negative** weights: always expand the closest unfinished node, using a min-heap. **Bellman-Ford** handles negative weights and "at most k edges" limits by relaxing every edge in rounds. Choose by weight signs, constraints and graph size.

## Choosing an algorithm

| Situation | Algorithm | Time |
|---|---|---|
| unweighted | BFS | O(V + E) |
| weights 0 or 1 | 0-1 BFS (deque: weight-0 edges go to the front) | O(V + E) |
| non-negative weights | **Dijkstra** with a binary heap | O(E log V) |
| negative weights, or "at most k stops" | **Bellman-Ford** (k + 1 rounds for k stops) | O(k·E) |
| all pairs, small V (≤ ~400) | Floyd–Warshall | O(V³) |
| minimise the **maximum** edge on a path (swim in water, path with minimum effort) | Dijkstra with `max` instead of `+`, binary search + BFS, or union-find | |

## Dijkstra

```text
dist[*] = ∞; dist[src] = 0; heap = {(0, src)}
while heap not empty:
    (d, u) = pop min
    if d > dist[u]: continue            // stale entry (lazy deletion)
    for (v, w) in adj[u]:
        if d + w < dist[v]:
            dist[v] = d + w
            push (dist[v], v)
```

Why non-negative weights? Once u is popped with the smallest d, no later path can be shorter, *unless* a negative edge could reduce it afterwards.

## Bellman-Ford with a stop limit

*Cheapest flights within k stops*: run k + 1 rounds. In each round, relax every edge using a **copy** of the previous round's distances. Without the copy, one round could chain several edges and use more stops than allowed.

```cpp
#include <algorithm>
#include <climits>
#include <cstdio>
#include <functional>
#include <queue>
#include <tuple>
#include <utility>
#include <vector>
using namespace std;

int main() {
    // Network delay time: Dijkstra from the source; answer = time for the farthest node.
    int n = 4;
    vector<tuple<int, int, int>> times = {{2, 1, 1}, {2, 3, 1}, {3, 4, 1}, {1, 4, 5}};
    int src = 2;
    vector<vector<pair<int, int>>> adj(n + 1);
    for (auto [u, v, w] : times) adj[u].push_back({v, w});
    vector<long long> dist(n + 1, LLONG_MAX);
    priority_queue<pair<long long, int>, vector<pair<long long, int>>, greater<>> pq;
    dist[src] = 0;
    pq.push({0, src});
    while (!pq.empty()) {
        auto [d, u] = pq.top(); pq.pop();
        if (d > dist[u]) continue;                     // stale
        for (auto [v, w] : adj[u])
            if (d + w < dist[v]) { dist[v] = d + w; pq.push({dist[v], v}); }
    }
    long long worst = 0;
    for (int v = 1; v <= n; ++v) worst = max(worst, dist[v]);
    printf("network delay from %d: %lld\n", src, worst == LLONG_MAX ? -1 : worst);

    // Cheapest price with at most k stops: Bellman-Ford for k + 1 rounds.
    vector<tuple<int, int, int>> flights = {{0, 1, 100}, {1, 2, 100}, {2, 3, 100}, {0, 2, 500}};
    for (int k : {0, 1, 2}) {
        const long long INF = LLONG_MAX / 4;
        vector<long long> cost(4, INF);
        cost[0] = 0;
        for (int round = 0; round <= k; ++round) {
            vector<long long> next = cost;               // relax from the previous round only
            for (auto [u, v, p] : flights)
                if (cost[u] < INF && cost[u] + p < next[v]) next[v] = cost[u] + p;
            cost = next;
        }
        printf("0 -> 3 with at most %d stops: %lld\n", k, cost[3] >= INF ? -1 : cost[3]);
    }
    return 0;
}
```

## Common mistakes

| Mistake | Fix |
|---|---|
| Dijkstra with negative edges | Bellman-Ford |
| no stale-entry check | `if (d > dist[u]) continue;` (otherwise slower, sometimes wrong for variants) |
| relaxing in place in "k stops" Bellman-Ford | relax from a copy of the previous round |
| `INT_MAX + w` overflow | `long long` and a guarded check, or INF = large/4 |
| a max-heap by accident | `greater<>` for a min-heap |
| 1-indexed nodes in a 0-sized array | size `n + 1` |

:::quiz Shortest paths
? Why does Dijkstra require non-negative edge weights?
- [ ] the heap can't store negative numbers
- [ ] negative weights make cycles infinite
- [x] it finalises a node when popped, assuming no later path can be shorter, which a negative edge could break
> The greedy choice is only safe when weights can't decrease a path's length.

? Cheapest flight with at most k stops: why copy the distances each round?
- [ ] to avoid integer overflow
- [ ] the copy makes it faster
- [x] so one round extends paths by exactly one edge, keeping the stop count honest
> In-place updates could chain several edges within one round.

? Edge weights are only 0 or 1. The most efficient shortest-path method is…
- [x] 0-1 BFS with a deque
- [ ] Floyd–Warshall
- [ ] Bellman-Ford
> O(V + E): weight-0 edges go to the front, weight-1 edges to the back.
:::

## Learn more

- [CP-Algorithms: Dijkstra](https://cp-algorithms.com/graph/dijkstra_sparse.html), [Bellman-Ford](https://cp-algorithms.com/graph/bellman_ford.html), [0-1 BFS](https://cp-algorithms.com/graph/01_bfs.html).
- [Visualgo: SSSP](https://visualgo.net/en/sssp).
