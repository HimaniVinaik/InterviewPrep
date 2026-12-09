# Level 15 · Pythonic Code & Python for Coding Interviews

> **Key idea:** "Pythonic" code uses the language's own idioms (unpacking, comprehensions, `enumerate`, `zip`, built-ins, the standard library) instead of translating habits from other languages. In coding interviews Python lets you express an algorithm in very few lines, *if* you know which built-ins are O(1), which are O(n), and which standard-library tool matches each pattern. This level is a condensed toolkit that maps the problem patterns on this site to Python.

**Goals of this level**
- Recognise and write idiomatic Python, and know the Zen of Python's main points.
- Know the time complexity of built-in operations and avoid hidden O(n) costs.
- Have a ready template for each common interview pattern in Python.
- Know the interview-specific gotchas: recursion limit, mutable defaults, integer division, copying grids.

## 1. Idioms side by side

```python
names = ["ana", "ben", "cy"]
scores = [88, 92, 79]

# Un-Pythonic                                     # Pythonic
for i in range(len(names)):                       # enumerate / zip
    pass
for i, name in enumerate(names):
    pass
for name, score in zip(names, scores):
    pass

best = max(zip(scores, names))[1]                 # argmax in one line
print(best)

lookup = dict(zip(names, scores))                 # build a dict from two lists
print(lookup)

if not names:                                     # empty check: truthiness, not len(x) == 0
    print("empty")

value = lookup.get("zed", 0)                      # default instead of if/else on `in`
a, b = 1, 2
a, b = b, a                                       # swap
first, *rest = names                              # unpack
print(value, a, b, first, rest)

print(", ".join(n.title() for n in names))        # build strings with join
print(any(s > 90 for s in scores), sum(s >= 80 for s in scores))   # booleans add as 0/1
```

`import this` prints the Zen of Python. The lines most worth remembering: *Readability counts. Simple is better than complex. Flat is better than nested. Errors should never pass silently. There should be one obvious way to do it.*

## 2. Complexity of built-ins

| Operation | Cost | Note |
|---|---|---|
| `list[i]`, `append`, `pop()` | O(1) | |
| `list.insert(0, x)`, `pop(0)`, `x in list`, `list.index`, `remove` | **O(n)** | use deque / set / dict |
| `list[a:b]`, `list.copy()`, `lst + other` | O(k) | slices copy |
| `sorted`, `list.sort` | O(n log n) | stable; `key=` |
| `dict` / `set`: get, set, `in`, delete | O(1) average | keys must be hashable |
| `deque`: append/pop at both ends | O(1) | `deque[i]` in the middle is O(n) |
| `heapq.heappush` / `heappop` | O(log n) | `heapify` is O(n) |
| `bisect` | O(log n) search | `insort` still O(n) to insert |
| `str + str` in a loop | O(n²) total | `"".join(parts)` |
| `s[::-1]`, `s.split()`, `"".join` | O(n) | |
| `min`, `max`, `sum`, `len(list)` | O(n), O(n), O(n), **O(1)** | |

Hidden O(n) traps inside loops: `x in some_list`, `lst.pop(0)`, `s = s + ch`, slicing (`arr[1:]` in recursion copies every time; pass indices instead).

## 3. Interview patterns in Python

### Two pointers and sliding window

```python
def is_palindrome(s: str) -> bool:
    i, j = 0, len(s) - 1
    while i < j:
        if s[i] != s[j]:
            return False
        i, j = i + 1, j - 1
    return True

def longest_unique_substring(s: str) -> int:
    last_seen, start, best = {}, 0, 0
    for i, ch in enumerate(s):
        if last_seen.get(ch, -1) >= start:
            start = last_seen[ch] + 1          # shrink the window past the repeat
        last_seen[ch] = i
        best = max(best, i - start + 1)
    return best

print(is_palindrome("racecar"), longest_unique_substring("abcabcbb"))
```

### Hash map counting and prefix sums

```python
from collections import Counter

def subarray_sum_equals_k(nums, k):
    count, prefix, seen = 0, 0, Counter({0: 1})
    for x in nums:
        prefix += x
        count += seen[prefix - k]           # earlier prefixes that complete a sum of k
        seen[prefix] += 1
    return count

print(subarray_sum_equals_k([1, 1, 1], 2), subarray_sum_equals_k([1, 2, 3, -3, 3], 3))
```

### Binary search (on the answer)

```python
import bisect

def search(nums, target):
    i = bisect.bisect_left(nums, target)
    return i if i < len(nums) and nums[i] == target else -1

def min_speed(piles, hours):                # smallest speed that finishes in time
    lo, hi = 1, max(piles)
    while lo < hi:
        mid = (lo + hi) // 2
        if sum((p + mid - 1) // mid for p in piles) <= hours:   # ceil division
            hi = mid
        else:
            lo = mid + 1
    return lo

print(search([1, 3, 5, 7], 5), min_speed([3, 6, 7, 11], 8))
```

### Stack, monotonic stack

```python
def valid_brackets(s):
    pairs, stack = {")": "(", "]": "[", "}": "{"}, []
    for ch in s:
        if ch in pairs:
            if not stack or stack.pop() != pairs[ch]:
                return False
        else:
            stack.append(ch)
    return not stack

def next_greater(nums):
    res, stack = [-1] * len(nums), []       # stack of indices with decreasing values
    for i, x in enumerate(nums):
        while stack and nums[stack[-1]] < x:
            res[stack.pop()] = x
        stack.append(i)
    return res

print(valid_brackets("([]{})"), valid_brackets("(]"), next_greater([2, 1, 2, 4, 3]))
```

### BFS and DFS on graphs and grids

```python
from collections import defaultdict, deque

def shortest_path(edges, start, goal):
    graph = defaultdict(list)
    for a, b in edges:
        graph[a].append(b)
        graph[b].append(a)
    dist, q = {start: 0}, deque([start])
    while q:
        node = q.popleft()
        if node == goal:
            return dist[node]
        for nxt in graph[node]:
            if nxt not in dist:
                dist[nxt] = dist[node] + 1
                q.append(nxt)
    return -1

def count_islands(grid):
    rows, cols = len(grid), len(grid[0])
    seen = set()
    def dfs(r, c):
        stack = [(r, c)]                    # iterative: no recursion limit worries
        while stack:
            r, c = stack.pop()
            if (r, c) in seen or not (0 <= r < rows and 0 <= c < cols) or grid[r][c] != "1":
                continue
            seen.add((r, c))
            stack.extend([(r + 1, c), (r - 1, c), (r, c + 1), (r, c - 1)])
    islands = 0
    for r in range(rows):
        for c in range(cols):
            if grid[r][c] == "1" and (r, c) not in seen:
                dfs(r, c)
                islands += 1
    return islands

print(shortest_path([(1, 2), (2, 3), (3, 4), (1, 5), (5, 4)], 1, 4))
print(count_islands(["11000", "11000", "00100", "00011"]))
```

### Heaps, intervals and dynamic programming

```python
import heapq
from functools import cache

def k_closest(points, k):
    return heapq.nsmallest(k, points, key=lambda p: p[0] ** 2 + p[1] ** 2)

def merge_intervals(intervals):
    out = []
    for start, end in sorted(intervals):
        if out and start <= out[-1][1]:
            out[-1][1] = max(out[-1][1], end)
        else:
            out.append([start, end])
    return out

def coin_change(coins, amount):
    @cache
    def best(rem):
        if rem == 0:
            return 0
        if rem < 0:
            return float("inf")
        return 1 + min(best(rem - c) for c in coins)
    ans = best(amount)
    return -1 if ans == float("inf") else ans

def lcs(a, b):                               # bottom-up table
    dp = [[0] * (len(b) + 1) for _ in range(len(a) + 1)]
    for i in range(1, len(a) + 1):
        for j in range(1, len(b) + 1):
            dp[i][j] = dp[i-1][j-1] + 1 if a[i-1] == b[j-1] else max(dp[i-1][j], dp[i][j-1])
    return dp[-1][-1]

print(k_closest([(1, 3), (-2, 2), (5, 8), (0, 1)], 2))
print(merge_intervals([[1, 3], [8, 10], [2, 6], [15, 18]]))
print(coin_change([1, 2, 5], 11), coin_change([2], 3), lcs("abcde", "ace"))
```

### Backtracking

```python
def subsets(nums):
    res, cur = [], []
    def go(i):
        if i == len(nums):
            res.append(cur.copy())           # copy! cur keeps changing
            return
        go(i + 1)                            # skip nums[i]
        cur.append(nums[i])                  # take nums[i]
        go(i + 1)
        cur.pop()                            # undo
    go(0)
    return res

def permutations(nums):
    if len(nums) <= 1:
        return [nums[:]]
    return [[x] + p for i, x in enumerate(nums) for p in permutations(nums[:i] + nums[i+1:])]

print(subsets([1, 2, 3]))
print(permutations([1, 2, 3]))
```

## 4. Interview gotchas

```python
import sys
print(sys.getrecursionlimit())          # usually 1000: deep DFS on 10^5 nodes will crash
# sys.setrecursionlimit(10**6)          # possible, but an explicit stack is safer

print(7 // 2, -7 // 2, int(-7 / 2))     # floor vs truncation toward zero
print(float("inf") > 10**18, -float("inf"))   # handy sentinels; math.inf is the same
print(10**20 + 1)                       # no overflow, so no need for long long tricks

grid = [[0] * 3 for _ in range(2)]      # never [[0] * 3] * 2
copy_grid = [row[:] for row in grid]    # copy a 2-D list
print(ord("c") - ord("a"), chr(ord("a") + 25))
print(sorted([("b", 2), ("a", 2), ("c", 1)], key=lambda t: (-t[1], t[0])))
```

| Gotcha | Remember |
|---|---|
| Recursion depth ~1000 | iterative DFS / BFS, or `@cache` with care |
| `-7 // 2 == -4` | use `int(a / b)` to truncate toward zero (as in C++) |
| Mutable default arguments | `def f(memo=None)` |
| `res.append(cur)` in backtracking | append a **copy**: `cur.copy()` or `cur[:]` |
| Strings are immutable | build lists of characters, then `"".join` |
| `heapq` is a min-heap | negate for a max-heap |

## 5. In the interview room

1. **Clarify** inputs, outputs and edge cases (empty input, duplicates, negatives, size limits).
2. **State a brute force** and its complexity, then improve it, naming the pattern ("this is a sliding window").
3. **Write clean Python:** descriptive names, small helper functions, type hints optional but nice.
4. **Test by hand** on a small example and an edge case; then state the final time and space complexity.

Python is accepted almost everywhere for algorithm interviews. If the role is C++-specific (embedded, robotics, HFT), expect to code in C++, but Python is still great for prototyping an idea quickly.

## Common mistakes

| Mistake | Fix |
|---|---|
| `x in list` inside a loop | convert to a set first |
| `arr[1:]` in each recursive call | pass an index |
| Recursion on huge inputs | an explicit stack or BFS |
| Clever one-liners nobody can read | clear code first; it's an interview, not code golf |
| Forgetting to copy the path in backtracking | `res.append(path[:])` |

:::quiz Pythonic code and interviews
? Which operation is O(n) and a common hidden cost in loops?
- [ ] dict lookup
- [x] x in list
- [ ] list.append
> Membership tests on lists scan the whole list; use a set.

? What is the idiomatic way to check whether list `items` is empty?
- [ ] if len(items) == 0:
- [ ] if items == None:
- [x] if not items:
> Empty containers are falsy.

? In backtracking, why append `cur.copy()` instead of `cur`?
- [ ] copy() is faster
- [ ] cur is a tuple
- [x] cur keeps changing, so every stored reference would end up showing the same final list
> Store a snapshot of the current path.

? A DFS recursion over a 100,000-node linked chain in Python will most likely…
- [ ] run fine
- [x] hit the recursion limit (RecursionError)
- [ ] run in O(1) memory
> The default limit is about 1000 frames; use an explicit stack.
:::

## Checkpoint

- [ ] I write `enumerate`, `zip`, unpacking and comprehensions without thinking.
- [ ] I can state the cost of list, dict, set, deque and heap operations.
- [ ] I have a Python template for two pointers, sliding window, BFS/DFS, binary search, heaps, DP and backtracking.
- [ ] I know the recursion limit, floor-division and copying gotchas.

## Exercises

Solve each in idiomatic Python and state the complexity. They map to patterns in this site's problem list.

1. **Top K frequent words** (ties broken alphabetically): `["i","love","leetcode","i","love","coding"]`, k=2 → `["i", "love"]`.
2. **Product of array except self** without division: `[1, 2, 3, 4]` → `[24, 12, 8, 6]`.
3. **Number of provinces:** count connected components in an adjacency matrix with union-find.
4. **Word break:** can `"applepenapple"` be segmented with `["apple", "pen"]`? Use `@cache`.
5. **Kth largest element** in `[3, 2, 3, 1, 2, 4, 5, 5, 6]`, k=4 → 4, in O(n log k).

:::details Show solution
```python
from collections import Counter
from functools import cache
import heapq

def top_k_words(words, k):                   # O(n log n)
    counts = Counter(words)
    return sorted(counts, key=lambda w: (-counts[w], w))[:k]

print(top_k_words(["i", "love", "leetcode", "i", "love", "coding"], 2))

def product_except_self(nums):               # O(n) time, O(1) extra space besides output
    n = len(nums)
    out = [1] * n
    left = 1
    for i in range(n):
        out[i] = left
        left *= nums[i]
    right = 1
    for i in range(n - 1, -1, -1):
        out[i] *= right
        right *= nums[i]
    return out

print(product_except_self([1, 2, 3, 4]))

def provinces(adj):                          # O(n^2 * alpha(n))
    parent = list(range(len(adj)))
    def find(x):
        while parent[x] != x:
            parent[x] = parent[parent[x]]    # path halving
            x = parent[x]
        return x
    for i in range(len(adj)):
        for j in range(i + 1, len(adj)):
            if adj[i][j]:
                parent[find(i)] = find(j)
    return len({find(i) for i in range(len(adj))})

print(provinces([[1, 1, 0], [1, 1, 0], [0, 0, 1]]))   # 2

def word_break(s, words):                    # O(n^2) states/transitions with slicing
    vocab = set(words)
    @cache
    def ok(i):
        if i == len(s):
            return True
        return any(s[i:j] in vocab and ok(j) for j in range(i + 1, len(s) + 1))
    return ok(0)

print(word_break("applepenapple", ["apple", "pen"]), word_break("catsandog", ["cats", "dog", "sand", "and", "cat"]))

def kth_largest(nums, k):                    # O(n log k)
    heap = nums[:k]
    heapq.heapify(heap)
    for x in nums[k:]:
        if x > heap[0]:
            heapq.heapreplace(heap, x)
    return heap[0]

print(kth_largest([3, 2, 3, 1, 2, 4, 5, 5, 6], 4))
```
:::

## External resources

- **This site's Problems section**: every pattern has worked solutions (in C++); re-solve them in Python with the templates above, using the Code editor's scratchpad or a local Python.
- **"Python Cookbook"** (Beazley & Jones): idiomatic recipes for data structures and algorithms.
- **Raymond Hettinger, "Transforming Code into Beautiful, Idiomatic Python"** (PyCon talk).
- **NeetCode / LeetCode Python solutions**: compare your solutions with idiomatic ones after solving.
- **PEP 8, the Style Guide for Python Code**: [peps.python.org/pep-0008](https://peps.python.org/pep-0008/).
