## number-of-islands
- concepts: graphs, bfs, matrices
- warmup:

**What this problem tests:** counting connected components on a grid.

**Knowledge to have first**
- A grid as an implicit graph (4 neighbours, with bounds checks).
- Start a DFS/BFS from each unvisited land cell and count the starts.
- Marking visited by overwriting `'1'` with `'0'` (or using a separate `visited` array).

**C++ you'll use:** `vector<vector<char>>&`, direction arrays `dr[]`, `dc[]`.

**Ask yourself before coding**
- Could deep recursion overflow on a 300×300 grid of land? (Use BFS or an explicit stack if you're unsure.)

## clone-graph
- concepts: graphs, hashing, bfs
- warmup: linked-list/copy-list-with-random-pointer

**What this problem tests:** deep-copying a graph that may contain cycles.

**Knowledge to have first**
- A map from original node to copy, which also serves as the visited set.
- Create the copy when you first see a node, then connect neighbours.
- Either DFS or BFS works.

**C++ you'll use:** `unordered_map<Node*, Node*>`, `queue<Node*>`.

**Ask yourself before coding**
- What happens on a cycle without the map? (Infinite recursion.)

## max-area-of-island
- concepts: graphs, matrices
- warmup: graphs/number-of-islands

**What this problem tests:** making a DFS **return** something (the component size).

**Knowledge to have first**
- `area(r, c) = 1 + area of the 4 neighbours`, or 0 for water, out-of-bounds or visited cells.
- The number-of-islands traversal (the warm-up).

**C++ you'll use:** a recursive `int dfs(r, c)`, `std::max`.

**Ask yourself before coding**
- Where must you mark a cell visited so it isn't counted twice?

## pacific-atlantic-water-flow
- concepts: graphs, bfs, matrices
- warmup: graphs/number-of-islands

**What this problem tests:** reversing the direction of the search: start from the oceans and climb uphill.

**Knowledge to have first**
- Multi-source search from all border cells of each ocean.
- The reversed edge rule: move to a neighbour whose height is **≥** the current one.
- Intersect the two reachable sets.

**C++ you'll use:** two `vector<vector<bool>>` arrays, BFS or DFS.

**Ask yourself before coding**
- Why is searching from every cell towards the oceans much slower?

## surrounded-regions
- concepts: graphs, matrices
- warmup: graphs/number-of-islands

**What this problem tests:** marking what is **safe** (connected to the border) instead of what must change.

**Knowledge to have first**
- DFS/BFS from every `'O'` on the border, marking those cells temporarily (e.g. `'S'`).
- A final pass: remaining `'O'` → `'X'`, and `'S'` → `'O'`.

**C++ you'll use:** `vector<vector<char>>&`, border loops.

**Ask yourself before coding**
- Why are border-first passes simpler than checking each region for a border cell?

## rotting-oranges
- concepts: bfs, queue-deque, matrices
- warmup: graphs/number-of-islands

**What this problem tests:** multi-source BFS where each level is one minute.

**Knowledge to have first**
- Push **all** rotten oranges at time 0.
- Process level by level and count fresh oranges as they rot.
- If any fresh oranges remain at the end, the answer is −1.

**C++ you'll use:** `queue<pair<int,int>>`, a `fresh` counter.

**Ask yourself before coding**
- What's the answer when there are no fresh oranges at the start? (0.)

## walls-and-gates
- concepts: bfs, matrices
- warmup: graphs/rotting-oranges

**What this problem tests:** multi-source BFS for "distance to the nearest source".

**Knowledge to have first**
- Push all gates (0) first; each empty room's first visit gives its shortest distance.
- Only visit cells that are still `INF` (unvisited empty rooms).

**C++ you'll use:** `queue<pair<int,int>>`, `INT_MAX` as the empty marker.

**Ask yourself before coding**
- Why does one BFS from all gates beat one BFS per gate?

## course-schedule
- concepts: topo-sort, graphs
- warmup: graphs/number-of-islands

**What this problem tests:** cycle detection in a directed graph.

**Knowledge to have first**
- Building an adjacency list from prerequisite pairs (`b → a` for `[a, b]`).
- Kahn's algorithm: if fewer than n nodes are processed, there's a cycle.
- Or DFS with three colours (unvisited / on the path / done).

**C++ you'll use:** `vector<vector<int>> adj`, `vector<int> indeg`, `queue<int>`.

**Ask yourself before coding**
- Which edge direction do you use, and does it matter for this yes/no question?

## course-schedule-ii
- concepts: topo-sort, graphs
- warmup: graphs/course-schedule

**What this problem tests:** outputting the topological order itself.

**Knowledge to have first**
- Kahn's algorithm: the pop order **is** a valid order.
- Return an empty array if there's a cycle.
- Edge direction now matters: prerequisites must come first.

**C++ you'll use:** the same structures as Course Schedule, plus `vector<int> order`.

**Ask yourself before coding**
- Can there be several valid answers? (Yes; any one is accepted.)

## graph-valid-tree
- concepts: union-find, graphs
- warmup: graphs/number-of-connected-components-in-an-undirected-graph

**What this problem tests:** the definition of a tree: connected and acyclic, which means exactly n − 1 edges and connected.

**Knowledge to have first**
- Quick reject: if `edges.size() != n − 1`, it isn't a tree.
- Union-find: a union of two already-connected nodes means a cycle.
- Or DFS from node 0 and check that all n nodes are reached.

**C++ you'll use:** a small DSU struct.

**Ask yourself before coding**
- With exactly n − 1 edges, why is "connected" enough?

## number-of-connected-components-in-an-undirected-graph
- concepts: union-find, graphs
- warmup: graphs/number-of-islands

**What this problem tests:** counting components from an edge list.

**Knowledge to have first**
- Union-find: start with n components and decrement on each successful merge.
- Or build an adjacency list and count DFS starts.
- Isolated nodes still count.

**C++ you'll use:** `vector<int> parent`, `iota`, `find` with path compression.

**Ask yourself before coding**
- Which approach is easier if edges arrive one at a time with queries in between? (Union-find.)

## redundant-connection
- concepts: union-find
- warmup: graphs/graph-valid-tree

**What this problem tests:** finding the edge that first closes a cycle.

**Knowledge to have first**
- Process edges in order; the first `unite` that fails (same root) is the answer.
- Nodes are 1-indexed: size the DSU `n + 1`.

**C++ you'll use:** a DSU with `bool unite(a, b)`.

**Ask yourself before coding**
- Why does returning the **first** failing edge satisfy "return the last edge in the input that could be removed"?

## word-ladder
- concepts: bfs, hashing, graphs
- warmup: graphs/rotting-oranges

**What this problem tests:** BFS shortest path on an implicit graph of words.

**Knowledge to have first**
- Neighbours: change each position to each of 'a'..'z' and keep words in the dictionary.
- Erase words from the set when visited, so each is used once.
- BFS levels give the number of words in the sequence.

**C++ you'll use:** `unordered_set<string>`, `queue<string>`.

**Ask yourself before coding**
- What's the neighbour generation cost per word? (L × 26 candidates, each hashed in O(L).)
