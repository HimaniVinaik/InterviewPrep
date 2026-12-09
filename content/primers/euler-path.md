# Eulerian Paths (Hierholzer's Algorithm)

> **Key idea:** An Eulerian path uses **every edge exactly once**. Unlike Hamiltonian paths (every *node* once, which is NP-hard), it can be found in linear time with **Hierholzer's algorithm**. DFS greedily along unused edges, and add a node to the answer only when it has **no unused edges left** (postorder). Then reverse.

## When does one exist? (directed graph)

- **Eulerian circuit** (start = end): every node has in-degree = out-degree, and all edges are in one connected piece.
- **Eulerian path**: exactly one node has out − in = 1 (the **start**), exactly one has in − out = 1 (the end), and all others are balanced.

For undirected graphs: 0 odd-degree nodes for a circuit, or exactly 2 for a path (start at either).

## Where it appears

- *Reconstruct itinerary:* tickets are edges; use **every ticket once**, starting at "JFK", choosing the **lexicographically smallest** route.
- *Valid arrangement of pairs*, *cracking the safe* (de Bruijn sequences).

## Hierholzer

```text
dfs(u):
    while u has an unused outgoing edge (u → v):
        mark it used (pop it)
        dfs(v)
    append u to route
answer = reverse(route)
```

Why postorder? Greedy DFS can walk into a dead end before using every edge. A node whose edges are exhausted is finished, so it goes at the **end** of the remaining path. Detours found later are spliced in correctly by the reversal.

For the **smallest lexical order**, sort each adjacency list and always take the smallest remaining destination first. A min-heap or a sorted vector popped from the back (stored in reverse) both work.

```cpp
#include <algorithm>
#include <cstdio>
#include <functional>
#include <map>
#include <string>
#include <vector>
using namespace std;

int main() {
    vector<pair<string, string>> tickets = {{"JFK", "SFO"}, {"JFK", "ATL"}, {"SFO", "ATL"},
                                            {"ATL", "JFK"}, {"ATL", "SFO"}};
    map<string, vector<string>> adj;
    for (auto& [from, to] : tickets) adj[from].push_back(to);
    for (auto& [from, dests] : adj) sort(dests.rbegin(), dests.rend());   // smallest at the back

    vector<string> route;
    function<void(const string&)> dfs = [&](const string& u) {
        auto& out = adj[u];
        while (!out.empty()) {
            string v = out.back();       // copy before popping
            out.pop_back();              // use this ticket
            dfs(v);
        }
        route.push_back(u);              // postorder
    };
    dfs("JFK");
    reverse(route.begin(), route.end());
    printf("itinerary:");
    for (auto& s : route) printf(" %s", s.c_str());
    printf("\n");

    // Greedy without postorder fails here: JFK -> KUL is a dead end taken first.
    map<string, vector<string>> adj2 = {{"JFK", {"NRT", "KUL"}}, {"NRT", {"JFK"}}};   // already reversed-sorted
    vector<string> route2;
    function<void(const string&)> dfs2 = [&](const string& u) {
        auto& out = adj2[u];
        while (!out.empty()) { string v = out.back(); out.pop_back(); dfs2(v); }
        route2.push_back(u);
    };
    dfs2("JFK");
    reverse(route2.begin(), route2.end());
    printf("dead-end case:");
    for (auto& s : route2) printf(" %s", s.c_str());
    printf("\n");
    return 0;
}
```

In the second case, the DFS goes to KUL first (alphabetically smallest), gets stuck, and KUL is added first to the route, so it ends up **last** after reversal: JFK NRT JFK KUL.

## Complexity

O(E log E) with sorting; the DFS itself is O(E).

## Common mistakes

| Mistake | Fix |
|---|---|
| appending nodes when first visited (preorder) | append on finish, then reverse |
| greedy smallest-first without postorder | dead ends get placed incorrectly |
| holding a reference to `out.back()` then popping | copy the string first |
| using a visited set on **nodes** | edges are used once; nodes may repeat |
| wrong start node | the node with out − in = 1 (or the given start) |

:::quiz Eulerian paths
? In Hierholzer's algorithm, when is a node added to the route?
- [ ] when the DFS first reaches it
- [x] when it has no unused outgoing edges left, and the route is reversed at the end
- [ ] when its in-degree is zero
> Postorder places dead ends correctly.

? An Eulerian path in a directed graph must start at…
- [ ] the node with the most edges
- [ ] any node
- [x] the node whose out-degree exceeds its in-degree by one (if there is one)
> Balanced degrees everywhere means a circuit can start anywhere.

? Eulerian path vs Hamiltonian path:
- [ ] they're the same thing
- [x] Eulerian uses every edge once (linear time); Hamiltonian visits every node once (NP-hard)
- [ ] both are NP-hard
> Itinerary problems are Eulerian: every ticket is an edge.
:::

## Learn more

- [CP-Algorithms: Euler path](https://cp-algorithms.com/graph/euler_path.html).
- [Wikipedia: Eulerian path](https://en.wikipedia.org/wiki/Eulerian_path).
