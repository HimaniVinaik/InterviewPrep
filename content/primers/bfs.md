# Breadth-First Search

> **Key idea:** BFS explores in **rings**: everything at distance 1, then everything at distance 2, and so on, using a FIFO queue. That gives two superpowers: **level-by-level** processing of trees, and **shortest paths in unweighted graphs and grids** (the first time BFS reaches a node is via a shortest path).

## The template

```text
queue ← [start]; mark start visited; dist[start] = 0
while queue not empty:
    u = pop front
    for each neighbour v of u:
        if v not visited:
            mark v visited        // mark on PUSH, not on pop
            dist[v] = dist[u] + 1
            push v
```

Marking on push matters. If you mark on pop, the same node can be pushed many times by different neighbours, and the queue can blow up.

## Level by level

Read `size()` at the start of each level and pop exactly that many nodes. Use this for tree level order, right side view, and minimum depth (stop at the first leaf).

## Grids

Neighbours are the 4 directions, `dr = {-1, 1, 0, 0}`, `dc = {0, 0, -1, 1}`, with a bounds check. Often you can mark visited **in the grid itself** (overwrite `'1'` with `'0'`, or fresh with rotten).

## Multi-source BFS

Push **all** sources at distance 0 before starting. The BFS then computes each cell's distance to its **nearest** source in one O(cells) pass: rotting oranges, walls and gates, 0/1 matrix distance. Running a BFS from each source separately would multiply the cost.

## BFS vs DFS

| Question | Use |
|---|---|
| shortest path (unweighted), minimum steps | BFS |
| levels / "nearest" | BFS |
| does a path exist? connected components? | either (DFS is often shorter to write) |
| all paths, backtracking | DFS |
| weighted shortest path | Dijkstra (see Shortest Paths) |

```cpp
#include <cstdio>
#include <queue>
#include <string>
#include <utility>
#include <vector>
using namespace std;

int main() {
    // Multi-source BFS: minutes until every fresh orange (1) rots, starting from rotten ones (2).
    vector<vector<int>> g = {{2, 1, 1}, {1, 1, 0}, {0, 1, 1}};
    int R = (int)g.size(), C = (int)g[0].size(), fresh = 0;
    queue<pair<int, int>> q;
    for (int r = 0; r < R; ++r)
        for (int c = 0; c < C; ++c) {
            if (g[r][c] == 2) q.push({r, c});        // every source starts at time 0
            if (g[r][c] == 1) ++fresh;
        }
    int minutes = 0;
    const int dr[] = {-1, 1, 0, 0}, dc[] = {0, 0, -1, 1};
    while (!q.empty() && fresh > 0) {
        int width = (int)q.size();
        for (int i = 0; i < width; ++i) {
            auto [r, c] = q.front(); q.pop();
            for (int d = 0; d < 4; ++d) {
                int nr = r + dr[d], nc = c + dc[d];
                if (nr < 0 || nr >= R || nc < 0 || nc >= C || g[nr][nc] != 1) continue;
                g[nr][nc] = 2;                       // mark when pushing
                --fresh;
                q.push({nr, nc});
            }
        }
        ++minutes;
    }
    printf("minutes: %d (fresh left %d)\n", fresh ? -1 : minutes, fresh);

    // Shortest path length in a maze: '.' open, '#' wall.
    vector<string> maze = {"..#", ".#.", "..."};
    vector<vector<int>> dist(3, vector<int>(3, -1));
    queue<pair<int, int>> q2;
    q2.push({0, 0});
    dist[0][0] = 0;
    while (!q2.empty()) {
        auto [r, c] = q2.front(); q2.pop();
        for (int d = 0; d < 4; ++d) {
            int nr = r + dr[d], nc = c + dc[d];
            if (nr < 0 || nr >= 3 || nc < 0 || nc >= 3 || maze[nr][nc] == '#' || dist[nr][nc] != -1) continue;
            dist[nr][nc] = dist[r][c] + 1;
            q2.push({nr, nc});
        }
    }
    printf("steps from top-left to bottom-right: %d\n", dist[2][2]);
    return 0;
}
```

## Complexity

O(V + E) for graphs, O(R·C) for grids: each node is pushed once and each edge examined once (twice if undirected).

## Common mistakes

| Mistake | Fix |
|---|---|
| marking visited when popping | mark when pushing |
| BFS on a weighted graph for shortest paths | Dijkstra (or 0-1 BFS with a deque for 0/1 weights) |
| running one BFS per source | multi-source: push all sources first |
| using `q.size()` live as the level bound | freeze it at the start of the level |
| off-by-one in the minute/level count | count levels that actually did work |

:::quiz BFS
? Why does BFS find shortest paths in an unweighted graph?
- [ ] it always explores the smallest neighbour first
- [ ] it backtracks when a path gets too long
- [x] it reaches all nodes at distance d before any node at distance d + 1
> The queue processes distances in non-decreasing order.

? Rotting oranges with several rotten oranges at the start. What's the efficient approach?
- [x] put all rotten oranges in the queue at time 0 and run one BFS
- [ ] BFS from each rotten orange separately and take minimums
- [ ] DFS from each fresh orange
> Multi-source BFS: O(cells) total.

? When should a node be marked visited?
- [x] when it's pushed onto the queue
- [ ] when it's popped from the queue
- [ ] after all its neighbours are processed
> Marking on push prevents duplicate entries in the queue.
:::

## Learn more

- [CP-Algorithms: Breadth-first search](https://cp-algorithms.com/graph/breadth-first-search.html).
- [Visualgo: graph traversal](https://visualgo.net/en/dfsbfs).
