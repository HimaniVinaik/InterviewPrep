# Backtracking

> **Key idea:** Backtracking builds candidate solutions **one choice at a time**. Make a choice, recurse, then **undo** it and try the next. It explores a tree of decisions. Every "generate all subsets / permutations / combinations / placements" problem is a backtracking problem. The craft is in **pruning**: abandoning a branch as soon as it can't lead to a valid answer.

## The template

```text
backtrack(state):
    if state is a complete solution: record a copy; return
    for each choice available from this state:
        if choice is invalid: continue        // prune
        apply choice                          // e.g. path.push_back(x)
        backtrack(next state)
        undo choice                           // path.pop_back()
```

## The three classic shapes

| Problem | Choice at each level | Avoid reuse via | Count |
|---|---|---|---|
| **subsets** | include / skip element i (or: pick the next element from `start` onwards) | index `start` | 2ⁿ |
| **combinations** (choose k, target sum) | next element from `start`; pass `i` (reuse allowed) or `i + 1` (no reuse) | `start` | C(n, k) |
| **permutations** | any unused element | `used[]` array | n! |

## Duplicates in the input

Sort first. Then, at the same recursion level, skip an element equal to the previous one: `if (i > start && a[i] == a[i−1]) continue;`. This removes duplicate subsets or combinations without needing a set of results. For permutations: `if (i > 0 && a[i] == a[i−1] && !used[i−1]) continue;`.

## Board and grid backtracking

*N-Queens*, *Sudoku*, *word search*: choose a cell value, check constraints quickly (sets of used columns and diagonals: `r − c` and `r + c` identify the diagonals), recurse, undo. In word search, mark the cell visited by overwriting it temporarily (`board[r][c] = '#'`), then restore it.

```cpp
#include <algorithm>
#include <cstdio>
#include <vector>
using namespace std;

void subsetsDedup(const vector<int>& a, int start, vector<int>& path, vector<vector<int>>& out) {
    out.push_back(path);                                // every node of the tree is a subset
    for (int i = start; i < (int)a.size(); ++i) {
        if (i > start && a[i] == a[i - 1]) continue;    // same value at the same level: skip
        path.push_back(a[i]);
        subsetsDedup(a, i + 1, path, out);
        path.pop_back();                                // undo
    }
}

void combSum(const vector<int>& c, int start, int remain, vector<int>& path, int& count) {
    if (remain == 0) { ++count; return; }
    for (int i = start; i < (int)c.size() && c[i] <= remain; ++i) {   // sorted: prune when too big
        path.push_back(c[i]);
        combSum(c, i, remain - c[i], path, count);      // i, not i + 1: reuse allowed
        path.pop_back();
    }
}

int nQueens(int n, int r, vector<bool>& col, vector<bool>& d1, vector<bool>& d2) {
    if (r == n) return 1;
    int total = 0;
    for (int c = 0; c < n; ++c) {
        if (col[c] || d1[r - c + n - 1] || d2[r + c]) continue;
        col[c] = d1[r - c + n - 1] = d2[r + c] = true;
        total += nQueens(n, r + 1, col, d1, d2);
        col[c] = d1[r - c + n - 1] = d2[r + c] = false;
    }
    return total;
}

int main() {
    vector<int> a = {1, 2, 2};
    vector<int> path;
    vector<vector<int>> subs;
    subsetsDedup(a, 0, path, subs);
    printf("unique subsets of {1,2,2}: %zu ->", subs.size());
    for (auto& s : subs) {
        printf(" [");
        for (size_t i = 0; i < s.size(); ++i) printf(i ? ",%d" : "%d", s[i]);
        printf("]");
    }
    printf("\n");

    vector<int> cand = {2, 3, 6, 7};
    int ways = 0;
    combSum(cand, 0, 7, path, ways);
    printf("combination sum to 7: %d ways\n", ways);

    for (int n : {4, 6, 8}) {
        vector<bool> col(n), d1(2 * n - 1), d2(2 * n - 1);
        printf("%d-queens solutions: %d\n", n, nQueens(n, 0, col, d1, d2));
    }
    return 0;
}
```

## Complexity

Exponential by nature: O(2ⁿ · n) for subsets (copying each result costs n), O(n! · n) for permutations. Say this up front; interviewers mainly check that your pruning and undo are correct.

## Common mistakes

| Mistake | Fix |
|---|---|
| forgetting to undo the choice | every `push_back` / mark has a matching `pop_back` / unmark |
| storing a reference to `path` instead of a copy | `out.push_back(path)` copies; good |
| duplicates in the output | sort + skip equal siblings (`i > start`) |
| `i + 1` vs `i` for reuse | pass `i` when an element may be reused |
| checking constraints only at the end | prune as early as possible |

:::quiz Backtracking
? Input {1, 2, 2}: how do you avoid generating the subset [1, 2] twice?
- [x] sort, then skip a[i] when i > start and a[i] == a[i − 1]
- [ ] store results in a set
- [ ] skip all duplicates in the input
> Equal values at the same level would start identical branches.

? Combination sum where each candidate may be used many times. What start index do you pass to the recursive call?
- [ ] i + 1
- [x] i
- [ ] 0
> Staying at i allows reuse, and never going back below i avoids duplicate orderings.

? N-Queens: which values identify the two diagonals through (r, c)?
- [x] r − c and r + c
- [ ] r · c and r / c
- [ ] r and c
> Cells on the same diagonal share r − c; on the same anti-diagonal they share r + c.
:::

## Learn more

- [LeetCode explore: recursion II / backtracking](https://leetcode.com/explore/learn/card/recursion-ii/).
- [Wikipedia: Eight queens puzzle](https://en.wikipedia.org/wiki/Eight_queens_puzzle).
