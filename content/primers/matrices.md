# 2-D Grids & Matrices

> **Key idea:** A grid is an array of rows. Fluent grid code comes from a few habits: write `grid[r][c]` with rows first, keep a **direction table** for neighbours, wrap bounds checks in one helper, and know the index arithmetic for transposes, rotations, layers and flattening.

## Representation

- `vector<vector<int>> g(rows, vector<int>(cols, 0))`; `rows = g.size()`, `cols = g[0].size()` (check that `rows > 0`).
- Flattened index: `i = r * cols + c`; back: `r = i / cols`, `c = i % cols`. This is useful for union-find, visited arrays, and binary search over a sorted matrix.

## Neighbours

```cpp
// no-test (fragment)
const int dr[4] = {-1, 1, 0, 0}, dc[4] = {0, 0, -1, 1};   // up, down, left, right
for (int k = 0; k < 4; ++k) {
    int nr = r + dr[k], nc = c + dc[k];
    if (nr < 0 || nr >= rows || nc < 0 || nc >= cols) continue;
    // visit (nr, nc)
}
```

Use 8 directions for "touching diagonally". Mark visited cells **when you push them** (BFS) or on entry (DFS), never later.

## Transformations

| Operation | Mapping (n × n) |
|---|---|
| transpose | `(r, c) → (c, r)`: swap `g[r][c]` with `g[c][r]` for `c > r` |
| rotate 90° clockwise | transpose, then reverse each row |
| rotate 90° counter-clockwise | transpose, then reverse each column (or reverse rows first) |
| layer k of a spiral | top row k, right column n−1−k, bottom row, left column |

## Marking in place

To avoid an O(rows × cols) copy (Set Matrix Zeroes, Game of Life):
- use the **first row and column** as flag storage, plus one variable for whether the first row/column itself must be cleared;
- or encode two states in one cell (e.g. old value in bit 0, new value in bit 1).

```cpp
#include <algorithm>
#include <cstdio>
#include <vector>
using namespace std;

void print(const vector<vector<int>>& g) {
    for (auto& row : g) {
        for (int x : row) printf("%3d", x);
        printf("\n");
    }
}

int main() {
    vector<vector<int>> g = {{1, 2, 3}, {4, 5, 6}, {7, 8, 9}};
    int n = (int)g.size();
    for (int r = 0; r < n; ++r)                    // transpose
        for (int c = r + 1; c < n; ++c) swap(g[r][c], g[c][r]);
    for (auto& row : g) reverse(row.begin(), row.end());   // then mirror: rotation by 90 degrees clockwise
    printf("rotated:\n");
    print(g);

    // Spiral order with four shrinking boundaries.
    vector<vector<int>> m = {{1, 2, 3, 4}, {5, 6, 7, 8}, {9, 10, 11, 12}};
    int top = 0, bottom = (int)m.size() - 1, left = 0, right = (int)m[0].size() - 1;
    printf("spiral:");
    while (top <= bottom && left <= right) {
        for (int c = left; c <= right; ++c) printf(" %d", m[top][c]);
        ++top;
        for (int r = top; r <= bottom; ++r) printf(" %d", m[r][right]);
        --right;
        if (top <= bottom) { for (int c = right; c >= left; --c) printf(" %d", m[bottom][c]); --bottom; }
        if (left <= right) { for (int r = bottom; r >= top; --r) printf(" %d", m[r][left]); ++left; }
    }
    printf("\n");

    // Flattened indexing over a 3x4 grid.
    int cols = 4, i = 7;
    printf("flat index %d -> (row %d, col %d) -> value %d\n", i, i / cols, i % cols, m[i / cols][i % cols]);
    return 0;
}
```

## Common mistakes

| Mistake | Fix |
|---|---|
| Swapping `g[r][c]` with `g[c][r]` for **all** r, c when transposing | only `c > r`, or you swap twice and undo it |
| `g[x][y]` with x as the column | stick to `[row][col]` everywhere |
| Spiral walking a row or column twice when one row/column is left | re-check `top <= bottom` / `left <= right` before the last two edges |
| Marking flags in row 0 before deciding whether row 0 itself must be cleared | save that fact in a separate variable first |
| Assuming the grid is square | rows and cols differ in most problems |

:::quiz Grids
? How do you rotate an n×n matrix 90° clockwise in place?
- [x] transpose, then reverse each row
- [ ] reverse each row, then transpose twice
- [ ] swap g[r][c] with g[n−1−r][c]
> The transpose turns rows into columns, and reversing the rows fixes the direction.

? In a 5-column grid, flat index 13 is…
- [x] row 2, col 3
- [ ] row 3, col 2
- [ ] row 2, col 2
> 13 / 5 = 2 and 13 % 5 = 3.

? When should a BFS on a grid mark a cell visited?
- [x] when it is pushed onto the queue
- [ ] when it is popped
- [ ] after all four neighbours are checked
> Marking on push prevents the same cell from being queued many times.
:::

## Learn more

- [LeetCode Explore: 2-D arrays](https://leetcode.com/explore/learn/card/array-and-string/202/introduction-to-2d-array/).
- [Wikipedia: In-place matrix transposition](https://en.wikipedia.org/wiki/In-place_matrix_transposition).
