# Topological Sort

> **Key idea:** A topological order lists the nodes of a **directed acyclic graph** so that every edge points forward: each task comes after all its prerequisites. It exists **if and only if** the graph has no cycle. Kahn's algorithm builds it by repeatedly taking nodes with **in-degree 0** (nothing left blocking them). If it can't place all nodes, there's a cycle.

## When to use it

- "Can you finish all courses given prerequisites?" (is it acyclic?)
- "Give an order to take the courses / build the packages / run the tasks."
- "Derive the alphabet of an alien language from sorted words" (compare adjacent words: the first differing letters give an edge).
- DP on a DAG (longest path, number of paths) processed in topological order.

## Kahn's algorithm (BFS)

1. Build the adjacency list and `indeg[v]` for each node.
2. Push every node with `indeg == 0` into a queue.
3. Pop u and append it to the order. For each edge u → v, decrement `indeg[v]`; if it hits 0, push v.
4. If the order has fewer than n nodes, the rest are stuck in (or behind) a **cycle**.

## DFS alternative

Run DFS; append a node to a list when it **finishes** (postorder). The reversed list is a topological order. Cycle detection needs the three-state colouring (see Graphs).

## Edge direction

For prerequisites `[a, b]` meaning "b before a", the edge is **b → a**. Getting this backwards produces a reversed order, so say the direction aloud.

```cpp
#include <algorithm>
#include <cstdio>
#include <queue>
#include <string>
#include <vector>
using namespace std;

vector<int> topoOrder(int n, const vector<pair<int, int>>& prereq) {   // (course, needs)
    vector<vector<int>> adj(n);
    vector<int> indeg(n, 0);
    for (auto [course, need] : prereq) { adj[need].push_back(course); ++indeg[course]; }
    queue<int> q;
    for (int v = 0; v < n; ++v) if (indeg[v] == 0) q.push(v);
    vector<int> order;
    while (!q.empty()) {
        int u = q.front(); q.pop();
        order.push_back(u);
        for (int v : adj[u]) if (--indeg[v] == 0) q.push(v);
    }
    if ((int)order.size() < n) order.clear();        // cycle: impossible
    return order;
}

int main() {
    auto ord = topoOrder(4, {{1, 0}, {2, 0}, {3, 1}, {3, 2}});
    printf("order:");
    for (int v : ord) printf(" %d", v);
    printf("\n");
    printf("with a cycle, order size: %zu\n", topoOrder(2, {{0, 1}, {1, 0}}).size());

    // Alien dictionary: letters from the first difference of adjacent words.
    vector<string> words = {"wrt", "wrf", "er", "ett", "rftt"};
    for (size_t i = 0; i + 1 < words.size(); ++i) {
        const string &a = words[i], &b = words[i + 1];
        for (size_t k = 0; k < min(a.size(), b.size()); ++k)
            if (a[k] != b[k]) { printf("%c before %c\n", a[k], b[k]); break; }
    }
    return 0;
}
```

## Complexity

O(V + E) time and space.

## Common mistakes

| Mistake | Fix |
|---|---|
| reversing edge direction | prerequisite → dependent; say it out loud |
| not detecting cycles | compare the order's size with n |
| forgetting nodes with no edges | they have in-degree 0 and must be in the queue |
| alien dictionary: prefix case ("abc" before "ab") | that input is invalid; return "" |
| counting duplicate edges twice in `indeg` | fine as long as both the edges and `indeg` count duplicates consistently |

:::quiz Topological sort
? Kahn's algorithm finishes with fewer than n nodes in the order. What does that mean?
- [x] the graph has a cycle
- [ ] the graph is disconnected
- [ ] some nodes have no edges
> Nodes in a cycle never reach in-degree 0.

? Prerequisite pair [a, b] means "take b before a". Which edge do you add?
- [x] b → a
- [ ] a → b
- [ ] both directions
> Edges point from what must come first.

? In the DFS approach, when is a node added to the list?
- [ ] when it's first visited
- [ ] when its in-degree becomes 0
- [x] when it finishes (after all its descendants), and the list is reversed at the end
> Reversed postorder is a topological order.
:::

## Learn more

- [CP-Algorithms: Topological sorting](https://cp-algorithms.com/graph/topological-sort.html).
- [Wikipedia: Topological sorting](https://en.wikipedia.org/wiki/Topological_sorting).
