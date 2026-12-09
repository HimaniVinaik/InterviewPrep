## network-delay-time
- concepts: shortest-paths, heap, graphs
- warmup: graphs/rotting-oranges

**What this problem tests:** textbook Dijkstra: the answer is the largest shortest-path distance.

**Knowledge to have first**
- An adjacency list of `(neighbour, weight)` pairs.
- A min-heap of `(distance, node)` with the stale-entry check `if (d > dist[u]) continue;`.
- If any node stays unreachable, return −1.

**C++ you'll use:** `priority_queue<pair<int,int>, vector<pair<int,int>>, greater<>>`.

**Ask yourself before coding**
- Nodes are 1-indexed: how big are your arrays?

## min-cost-to-connect-all-points
- concepts: mst, union-find
- warmup: graphs/redundant-connection

**What this problem tests:** recognising a minimum spanning tree on a complete graph.

**Knowledge to have first**
- Manhattan distance `|x1 − x2| + |y1 − y2|` as the edge weight.
- Kruskal (sort all edges + union-find) or Prim.
- For n ≤ 1000, the O(n²) array version of Prim is simplest and fast.

**C++ you'll use:** `vector<int> minDist`, `vector<bool> inTree`, or a DSU.

**Ask yourself before coding**
- How many edges does a complete graph on n points have, and is it OK to sort them?

## swim-in-rising-water
- concepts: shortest-paths, binary-search, union-find
- warmup: advanced-graphs/network-delay-time

**What this problem tests:** minimising the **maximum** cell on a path (a "bottleneck" shortest path).

**Knowledge to have first**
- Dijkstra where a path's cost is `max(cost so far, grid[nr][nc])` instead of a sum.
- Alternatives: binary search on time + BFS, or union-find adding cells in increasing height order.

**C++ you'll use:** a min-heap of `(time, r, c)`, a `visited` grid.

**Ask yourself before coding**
- Why does Dijkstra still work with `max` instead of `+`?

## cheapest-flights-within-k-stops
- concepts: shortest-paths, dp-intro
- warmup: advanced-graphs/network-delay-time

**What this problem tests:** shortest paths with a limit on the number of edges.

**Knowledge to have first**
- Bellman-Ford for `k + 1` rounds, each relaxing from a **copy** of the previous round.
- Why plain Dijkstra can discard a cheaper path that uses more stops.
- k stops = k + 1 edges.

**C++ you'll use:** `vector<int> cost`, a copy per round, `INT_MAX` guards.

**Ask yourself before coding**
- What goes wrong if you update the distances in place within a round?

## reconstruct-itinerary
- concepts: euler-path, graphs, sorting
- warmup: graphs/course-schedule

**What this problem tests:** Hierholzer's algorithm: use every ticket (edge) exactly once.

**Knowledge to have first**
- Adjacency lists sorted so that the smallest destination is taken first.
- Postorder: add an airport when it has no tickets left, then reverse the route.
- Why plain greedy without postorder fails on dead ends.

**C++ you'll use:** `unordered_map<string, vector<string>>` sorted in reverse (pop from the back), recursion.

**Ask yourself before coding**
- Can you find a small input where the greedy route gets stuck?

## alien-dictionary
- concepts: topo-sort, graphs
- warmup: graphs/course-schedule-ii

**What this problem tests:** building ordering constraints from data, then topological sorting.

**Knowledge to have first**
- Compare **adjacent** words; the first differing characters give one edge.
- Invalid input: a word followed by its own prefix (e.g. "abc" before "ab") → return "".
- Kahn's algorithm over all letters that appear; a cycle → "".

**C++ you'll use:** `unordered_map<char, unordered_set<char>>`, `int indeg[26]`, `queue<char>`.

**Ask yourself before coding**
- Why must letters without any edges still appear in the output?
