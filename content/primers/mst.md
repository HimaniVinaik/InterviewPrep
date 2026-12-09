# Minimum Spanning Trees

> **Key idea:** A minimum spanning tree connects **all** nodes of a weighted undirected graph using V − 1 edges with the smallest possible total weight. Two greedy algorithms find it. **Kruskal:** sort the edges, take each one that doesn't create a cycle (checked with union-find). **Prim:** grow a tree from any node, always adding the cheapest edge that reaches a new node (with a min-heap).

## When it appears

"Connect all points / cities / houses at minimum cost", where any pair can be connected and the cost is a distance. (Minimum cost to connect points is the classic.) Note the difference from shortest paths: an MST minimises the **total** wiring, not the distance from a source.

## Kruskal

1. Sort all edges by weight.
2. For each edge (u, v, w): if `unite(u, v)` succeeds (different components), add w to the total.
3. Stop after V − 1 edges.

O(E log E) for the sort. Best when edges are given as a list.

## Prim

1. Start with any node; push its edges into a min-heap.
2. Pop the cheapest edge. If it leads to a node already in the tree, skip it; otherwise add the node and push its edges.

O(E log V) with a heap. For a **complete** graph of n points (E ≈ n²/2), the simple **O(n²) array version** (no heap: keep `minDist[v]` to the tree, pick the smallest each step) is often the fastest and simplest.

## Why greedy works (cut property)

For any split of the nodes into two groups, the cheapest edge crossing the split belongs to some MST. Both algorithms only ever add such an edge.

```cpp
#include <algorithm>
#include <climits>
#include <cstdio>
#include <cstdlib>
#include <numeric>
#include <tuple>
#include <vector>
using namespace std;

int findRoot(vector<int>& p, int x) { while (p[x] != x) x = p[x] = p[p[x]]; return x; }

int main() {
    // Minimum cost to connect points using Manhattan distance.
    vector<pair<int, int>> pts = {{0, 0}, {2, 2}, {3, 10}, {5, 2}, {7, 0}};
    int n = (int)pts.size();
    auto cost = [&](int i, int j) { return abs(pts[i].first - pts[j].first) + abs(pts[i].second - pts[j].second); };

    // Kruskal: sort all edges, then union-find.
    vector<tuple<int, int, int>> edges;
    for (int i = 0; i < n; ++i)
        for (int j = i + 1; j < n; ++j) edges.push_back({cost(i, j), i, j});
    sort(edges.begin(), edges.end());
    vector<int> parent(n);
    iota(parent.begin(), parent.end(), 0);
    int total = 0, used = 0;
    for (auto [w, u, v] : edges) {
        int a = findRoot(parent, u), b = findRoot(parent, v);
        if (a == b) continue;                 // would make a cycle
        parent[a] = b;
        total += w;
        if (++used == n - 1) break;
    }
    printf("Kruskal total: %d\n", total);

    // Prim, O(n^2) array version: good for complete graphs.
    vector<int> best(n, INT_MAX);
    vector<bool> inTree(n, false);
    best[0] = 0;
    int primTotal = 0;
    for (int step = 0; step < n; ++step) {
        int u = -1;
        for (int v = 0; v < n; ++v)
            if (!inTree[v] && (u == -1 || best[v] < best[u])) u = v;
        inTree[u] = true;
        primTotal += best[u];
        for (int v = 0; v < n; ++v)
            if (!inTree[v]) best[v] = min(best[v], cost(u, v));
    }
    printf("Prim total: %d\n", primTotal);
    return 0;
}
```

## Common mistakes

| Mistake | Fix |
|---|---|
| using Dijkstra for "connect everything cheaply" | that's an MST, not a shortest path tree |
| Kruskal without a cycle check | union-find on each edge |
| building all O(n²) edges and a heap for dense input | the O(n²) array Prim |
| a disconnected graph | an MST doesn't exist; check that V − 1 edges were used |
| directed graphs | MST is defined for undirected graphs |

:::quiz Minimum spanning trees
? In Kruskal's algorithm, what decides whether to take the next cheapest edge?
- [ ] whether it's shorter than the previous edge
- [ ] whether it touches the start node
- [x] whether its endpoints are already in the same component (union-find)
> Taking an edge inside one component would create a cycle.

? How many edges does an MST of a connected graph with V nodes have?
- [x] V − 1
- [ ] V
- [ ] E − V
> Any spanning tree has V − 1 edges.

? For n points where every pair is connected (a complete graph), which MST version is simplest and fast?
- [ ] Kruskal with all n² edges sorted
- [x] O(n²) Prim with a min-distance array
- [ ] Bellman-Ford
> No heap and no edge list; n² work is unavoidable anyway.
:::

## Learn more

- [CP-Algorithms: MST with Kruskal](https://cp-algorithms.com/graph/mst_kruskal_with_dsu.html), [Prim](https://cp-algorithms.com/graph/mst_prim.html).
- [Visualgo: MST](https://visualgo.net/en/mst).
