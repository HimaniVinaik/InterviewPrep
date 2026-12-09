# Union-Find (Disjoint Set Union)

> **Key idea:** Union-find tracks a collection of disjoint groups under two operations: `find(x)` (which group is x in?) and `unite(a, b)` (merge their groups). With **path compression** and **union by size/rank**, both are effectively O(1) (inverse Ackermann). Use it when edges **arrive one at a time** and you ask "are these connected?", or "does this edge create a cycle?".

## How it works

Each group is a tree stored in a `parent` array. The root is the group's representative.
- `find(x)`: follow parents to the root. **Path compression** points every node on the way directly at the root, so later finds are instant.
- `unite(a, b)`: find both roots; if they differ, attach the **smaller** tree under the larger (union by size). If they're equal, a and b were already connected, so this edge would close a **cycle**.

## When to use it vs DFS

| Situation | Choice |
|---|---|
| static graph, count components once | DFS/BFS or union-find (both O(V + E)) |
| edges added over time, connectivity queries in between | **union-find** |
| "find the edge that creates a cycle" (redundant connection) | **union-find**: the first `unite` that returns false |
| Kruskal's MST | **union-find** |
| need actual paths or distances | BFS/DFS |
| merge accounts by shared email | union-find over emails (or DFS) |

```cpp
#include <cstdio>
#include <numeric>
#include <utility>
#include <vector>
using namespace std;

struct DSU {
    vector<int> parent, size;
    int components;
    explicit DSU(int n) : parent(n), size(n, 1), components(n) { iota(parent.begin(), parent.end(), 0); }
    int find(int x) {
        while (parent[x] != x) {
            parent[x] = parent[parent[x]];      // path halving: a simple form of compression
            x = parent[x];
        }
        return x;
    }
    bool unite(int a, int b) {
        a = find(a); b = find(b);
        if (a == b) return false;               // already connected: this edge closes a cycle
        if (size[a] < size[b]) swap(a, b);
        parent[b] = a;                          // smaller tree under the larger
        size[a] += size[b];
        --components;
        return true;
    }
};

int main() {
    DSU d(5);
    vector<pair<int, int>> edges = {{0, 1}, {1, 2}, {3, 4}, {0, 2}};
    for (auto [u, v] : edges) {
        bool merged = d.unite(u, v);
        printf("edge %d-%d: %s\n", u, v, merged ? "merged" : "redundant (cycle)");
    }
    printf("components: %d, connected(0,2): %d, connected(2,3): %d\n",
           d.components, d.find(0) == d.find(2), d.find(2) == d.find(3));
    printf("size of 0's group: %d\n", d.size[d.find(0)]);
    return 0;
}
```

## Mapping non-integer items

For strings (emails, equation variables), first assign each a dense integer id with an `unordered_map<string, int>`, then use the DSU on ids.

## Weighted union-find (briefly)

Store with each node its ratio (or offset) to its parent, and multiply along the path during `find`. This answers "a / b = ?" queries (*evaluate division*) without a full graph search.

## Common mistakes

| Mistake | Fix |
|---|---|
| `parent[a] = b` without finding roots | always unite the **roots** |
| no compression and no union by size | trees can degrade to O(n) chains |
| comparing `parent[a] == parent[b]` for connectivity | compare `find(a) == find(b)` |
| forgetting to decrement the component count only on a real merge | decrement only when the roots differ |
| 1-indexed input with a 0-indexed DSU | size it `n + 1` |

:::quiz Union-find
? `unite(a, b)` finds that a and b already have the same root. In a "redundant connection" problem this means…
- [ ] a and b are the same node
- [x] the edge (a, b) would create a cycle
- [ ] the graph is a tree
> They were already connected by another path.

? Why attach the smaller tree under the larger one?
- [ ] it saves memory
- [x] it keeps trees shallow, so find stays fast
- [ ] it's required for correctness
> Correctness doesn't depend on it, but speed does.

? Which test correctly checks whether a and b are connected?
- [ ] parent[a] == parent[b]
- [ ] a == b
- [x] find(a) == find(b)
> Parents may be intermediate nodes; only the roots identify the group.
:::

## Learn more

- [CP-Algorithms: Disjoint Set Union](https://cp-algorithms.com/data_structures/disjoint_set_union.html).
- [Visualgo: Union-Find DS](https://visualgo.net/en/ufds).
