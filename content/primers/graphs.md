# Graphs: Representation & DFS

> **Key idea:** A graph is nodes plus edges. Many problems are graphs in disguise: grids (cells are nodes, adjacent cells are edges), word ladders, course prerequisites, account merging. First **build the adjacency list**, then traverse with DFS or BFS while tracking `visited`. Counting **connected components** is "start a traversal from every unvisited node".

## Spotting the graph

| Problem says | Nodes | Edges |
|---|---|---|
| grid of land / water | cells | 4-neighbours of the same type |
| prerequisites `[a, b]` | courses | b → a (directed) |
| emails belong to the same account | emails | emails listed together |
| words differ by one letter | words | one-letter changes |
| equations `a / b = 2` | variables | weighted edges a → b (2) and b → a (½) |

## Representations

| | Memory | Check edge (u, v) | Iterate neighbours |
|---|---|---|---|
| adjacency list `vector<vector<int>>` | O(V + E) | O(deg u) | O(deg u), the usual choice |
| adjacency matrix | O(V²) | O(1) | O(V); only for small dense graphs |
| edge list | O(E) | O(E) | for Kruskal / Bellman-Ford |
| implicit (grid) | none | bounds check | compute the 4 neighbours |

Undirected edges are added **both ways**. Node labels that aren't 0..n−1 (strings) need an `unordered_map` to adjacency lists or to integer ids.

## DFS

Recursive DFS is short: mark the node, then recurse into unvisited neighbours. On a large grid (say 1000×1000) the recursion depth can overflow the stack, so mention an iterative version with an explicit stack (or BFS).

Three-state DFS (unvisited / **on the current path** / done) detects cycles in **directed** graphs: meeting an "on the path" node means a back edge, i.e. a cycle. In an undirected graph, a visited neighbour that isn't your parent means a cycle.

## Cloning a graph

DFS or BFS with a hash map `original → copy`. Create the copy when first seen, and connect the copies' edges as you go. The map doubles as the visited set.

```cpp
#include <cstdio>
#include <functional>
#include <vector>
using namespace std;

int main() {
    // Connected components in an undirected graph given as an edge list.
    int n = 6;
    vector<pair<int, int>> edges = {{0, 1}, {1, 2}, {3, 4}};
    vector<vector<int>> adj(n);
    for (auto [u, v] : edges) { adj[u].push_back(v); adj[v].push_back(u); }   // both directions
    vector<bool> seen(n, false);
    function<void(int)> dfs = [&](int u) {
        seen[u] = true;
        for (int v : adj[u]) if (!seen[v]) dfs(v);
    };
    int components = 0;
    for (int u = 0; u < n; ++u) if (!seen[u]) { dfs(u); ++components; }
    printf("components: %d\n", components);          // {0,1,2}, {3,4}, {5}

    // Number of islands with an iterative DFS that marks the grid in place.
    vector<vector<char>> g = {
        {'1', '1', '0', '0'},
        {'1', '0', '0', '1'},
        {'0', '0', '1', '1'},
    };
    int R = (int)g.size(), C = (int)g[0].size(), islands = 0;
    for (int r = 0; r < R; ++r)
        for (int c = 0; c < C; ++c) {
            if (g[r][c] != '1') continue;
            ++islands;
            vector<pair<int, int>> st = {{r, c}};
            g[r][c] = '0';
            while (!st.empty()) {
                auto [cr, cc] = st.back(); st.pop_back();
                const int dr[] = {-1, 1, 0, 0}, dc[] = {0, 0, -1, 1};
                for (int d = 0; d < 4; ++d) {
                    int nr = cr + dr[d], nc = cc + dc[d];
                    if (nr >= 0 && nr < R && nc >= 0 && nc < C && g[nr][nc] == '1') {
                        g[nr][nc] = '0';
                        st.push_back({nr, nc});
                    }
                }
            }
        }
    printf("islands: %d\n", islands);

    // Directed cycle detection with three colours: 0 = new, 1 = on path, 2 = done.
    vector<vector<int>> dg = {{1}, {2}, {0}, {}};      // 0 -> 1 -> 2 -> 0 is a cycle
    vector<int> colour(4, 0);
    function<bool(int)> hasCycle = [&](int u) {
        colour[u] = 1;
        for (int v : dg[u]) {
            if (colour[v] == 1) return true;            // back edge
            if (colour[v] == 0 && hasCycle(v)) return true;
        }
        colour[u] = 2;
        return false;
    };
    bool cyc = false;
    for (int u = 0; u < 4 && !cyc; ++u) if (colour[u] == 0) cyc = hasCycle(u);
    printf("directed cycle: %s\n", cyc ? "yes" : "no");
    return 0;
}
```

## Complexity

DFS and BFS are O(V + E). For an R×C grid that's O(R·C).

## Common mistakes

| Mistake | Fix |
|---|---|
| adding an undirected edge one way only | push both directions |
| forgetting isolated nodes | loop over all nodes 0..n−1, not just those in edges |
| using a two-state visited for directed cycle detection | three states (on-path vs finished) |
| deep recursion on big grids | iterative stack or BFS |
| re-visiting because visited is set too late | mark before or when pushing |

:::quiz Graphs and DFS
? How do you count connected components?
- [x] start a DFS/BFS from each unvisited node and count how many times you start one
- [ ] count the edges and subtract from n
- [ ] count nodes with degree 0
> Each new start discovers exactly one component.

? In a directed graph, DFS reaches a node that is currently on the recursion path. This means…
- [x] there is a cycle
- [ ] the node is a leaf
- [ ] the graph is disconnected
> That's a back edge to an ancestor.

? Which representation suits a sparse graph with 10⁵ nodes?
- [ ] adjacency matrix
- [x] adjacency list
- [ ] it doesn't matter
> A 10⁵ × 10⁵ matrix needs 10¹⁰ cells.
:::

## Learn more

- [CP-Algorithms: Depth-first search](https://cp-algorithms.com/graph/depth-first-search.html).
- [Visualgo: DFS/BFS](https://visualgo.net/en/dfsbfs).
