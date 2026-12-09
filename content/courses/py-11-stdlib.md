# Level 11 · The Standard Library Toolbox

> **Key idea:** Python ships "batteries included": a huge standard library you can use without installing anything. A dozen modules cover most everyday and interview needs: `collections` (deque, Counter, defaultdict), `heapq` (priority queues), `bisect` (binary search), `itertools`, `functools` (caching), `math`, `random`, `datetime`, `re` (regular expressions) and `time`. Knowing they exist saves you from writing (and debugging) them yourself.

**Goals of this level**
- Use `deque` for queues, `heapq` for priority queues and top-k, `bisect` for sorted lists.
- Memoise functions with `functools.lru_cache` / `cache`, and use `partial` and `reduce`.
- Work with dates and times using `datetime`, and generate random data with `random`.
- Write basic regular expressions with `re`, and time code with `time` and `timeit`.

## 1. collections.deque: fast queues

```python
from collections import deque

q = deque([1, 2, 3])
q.append(4)            # right end
q.appendleft(0)        # left end: O(1), unlike list.insert(0, x)
print(q.popleft(), q.pop(), q)

recent = deque(maxlen=3)   # keeps only the last 3 items
for x in range(6):
    recent.append(x)
print(list(recent))

# Breadth-first search on a small grid
grid = ["S.#",
        "..#",
        "#.E"]
start, goal = (0, 0), (2, 2)
dist = {start: 0}
queue = deque([start])
while queue:
    r, c = queue.popleft()
    for dr, dc in ((1, 0), (-1, 0), (0, 1), (0, -1)):
        nr, nc = r + dr, c + dc
        if 0 <= nr < 3 and 0 <= nc < 3 and grid[nr][nc] != "#" and (nr, nc) not in dist:
            dist[(nr, nc)] = dist[(r, c)] + 1
            queue.append((nr, nc))
print("steps to E:", dist[goal])
```

## 2. heapq: priority queues

`heapq` turns a plain list into a **min-heap**: the smallest item is always at index 0, push and pop are O(log n).

```python
import heapq

tasks = []
heapq.heappush(tasks, (2, "write report"))    # (priority, item): tuples compare by first field
heapq.heappush(tasks, (1, "fix outage"))
heapq.heappush(tasks, (3, "lunch"))
while tasks:
    prio, name = heapq.heappop(tasks)
    print(prio, name)

nums = [5, 1, 8, 3, 9, 2]
print(heapq.nsmallest(3, nums), heapq.nlargest(2, nums))
heapq.heapify(nums)                    # in place, O(n)
print(nums[0])

# max-heap: push negated values
mx = []
for x in [5, 1, 8]:
    heapq.heappush(mx, -x)
print(-heapq.heappop(mx))

# top-k largest with a size-k min-heap: O(n log k)
def top_k(stream, k):
    heap = []
    for x in stream:
        if len(heap) < k:
            heapq.heappush(heap, x)
        elif x > heap[0]:
            heapq.heapreplace(heap, x)
    return sorted(heap, reverse=True)

print(top_k([4, 1, 7, 3, 8, 5, 9, 2], 3))
```

If two priorities tie, the tuples compare their second fields. Add a counter `(prio, count, item)` when items themselves can't be compared.

## 3. bisect: binary search on sorted lists

```python
import bisect

scores = [10, 20, 20, 30, 50]
print(bisect.bisect_left(scores, 20), bisect.bisect_right(scores, 20))   # 1 3
print(bisect.bisect_left(scores, 25))       # insertion point: 3
bisect.insort(scores, 25)                   # insert keeping it sorted
print(scores)

def grade(score, cutoffs=(60, 70, 80, 90), letters="FDCBA"):
    return letters[bisect.bisect_right(cutoffs, score)]
print([grade(s) for s in (55, 60, 85, 99)])

def contains(sorted_list, x):
    i = bisect.bisect_left(sorted_list, x)
    return i < len(sorted_list) and sorted_list[i] == x
print(contains(scores, 30), contains(scores, 31))
```

`bisect_left` returns the first index where `x` could go (the first `>= x`); `bisect_right` returns the index after any existing `x`s (the first `> x`). Both are O(log n). Since 3.10 they also take a `key=` argument.

## 4. functools: caching and friends

```python
from functools import cache, lru_cache, partial, reduce

@cache                                   # memoise: remember results by argument
def fib(n):
    return n if n < 2 else fib(n - 1) + fib(n - 2)
print(fib(90))                           # instant; without the cache this would take ages

@lru_cache(maxsize=None)
def grid_paths(r, c):                    # top-down dynamic programming
    if r == 0 or c == 0:
        return 1
    return grid_paths(r - 1, c) + grid_paths(r, c - 1)
print(grid_paths(16, 16), grid_paths.cache_info().hits > 0)

square = partial(pow, exp=2)             # fix some arguments
print(square(9))
print(reduce(lambda a, b: a * b, [1, 2, 3, 4, 5]))   # fold a list into one value
```

`@cache` needs hashable arguments (convert lists to tuples). It's the fastest way to turn a recursive solution into memoised dynamic programming in an interview.

## 5. math and random

```python
import math
import random

print(math.sqrt(2), math.hypot(3, 4), math.gcd(12, 18), math.lcm(4, 6))
print(math.floor(-1.5), math.ceil(1.2), math.isqrt(17), math.comb(5, 2), math.factorial(5))
print(math.inf > 10**100, math.pi, math.log2(1024), math.dist((0, 0), (3, 4)))

random.seed(42)                          # reproducible results
print(random.randint(1, 6), random.random() < 1, random.choice("abc"))
deck = list(range(10))
random.shuffle(deck)
print(deck, random.sample(range(100), 3))
```

`random` is for simulations and games. For passwords or tokens use the `secrets` module.

## 6. datetime

```python
from datetime import date, datetime, timedelta

d = date(2026, 3, 14)
print(d.isoformat(), d.weekday(), d + timedelta(days=30))
start = datetime(2026, 3, 14, 9, 30)
end = datetime(2026, 3, 15, 17, 0)
gap = end - start
print(gap, gap.total_seconds() / 3600, "hours")
print(start.strftime("%d %b %Y, %H:%M"))
parsed = datetime.strptime("2026-07-04 18:45", "%Y-%m-%d %H:%M")
print(parsed.year, parsed.hour, parsed > start)
```

`datetime.now()` is the current local time. For time zones use `zoneinfo.ZoneInfo("Europe/London")` and keep stored timestamps in UTC.

## 7. re: regular expressions

```python
import re

text = "Call 555-1234 or 555-9876. Email ana@example.com or ben@test.org."
print(re.findall(r"\d{3}-\d{4}", text))                 # all phone numbers
print(re.findall(r"[\w.]+@[\w.]+\.\w+", text))          # emails (simplified)
m = re.search(r"(\w+)@(\w+)\.com", text)
if m:
    print(m.group(0), m.group(1), m.group(2))
print(re.sub(r"\d", "#", "pin 4821"))                    # replace
print(re.split(r"[,;\s]+", "a, b;c  d"))                 # split on several separators
pattern = re.compile(r"^(?P<level>INFO|ERROR) (?P<msg>.+)$")
for line in ["ERROR disk full", "DEBUG x", "INFO started"]:
    if (m := pattern.match(line)):                       # := assigns inside an expression
        print(m["level"], "->", m["msg"])
```

| Pattern | Matches |
|---|---|
| `\d` `\w` `\s` | digit, word character (letter/digit/_), whitespace |
| `.` | any character except newline |
| `[abc]` `[^abc]` `[a-z]` | one of / none of / a range |
| `*` `+` `?` `{3}` `{2,5}` | 0+, 1+, 0 or 1, exactly 3, 2–5 repetitions |
| `^` `$` | start / end of the string (or line with `re.M`) |
| `( )` `(?P<name> )` | capture group / named group |

Always use raw strings `r"..."` for patterns. Regex is great for finding patterns in text; for simple fixed substrings, `in`, `split` and `startswith` are clearer.

## 8. Timing code

```python
import time
import timeit

t0 = time.perf_counter()
total = sum(range(1_000_000))
print(f"sum took {time.perf_counter() - t0:.4f}s")

print(timeit.timeit("sorted(data)", setup="data = list(range(1000))[::-1]", number=200) > 0)
```

From a terminal: `python3 -m timeit "sum(range(1000))"`.

## Common mistakes

| Mistake | Fix |
|---|---|
| `list.pop(0)` as a queue | `deque.popleft()` |
| Expecting `heapq` to be a max-heap | it's a min-heap; push `-x` for max |
| `heapq` with incomparable items on ties | `(priority, counter, item)` |
| `@cache` on a function taking a list | pass a tuple |
| Regex without a raw string | `r"\d+"`, not `"\d+"` |
| `random` for security tokens | `secrets.token_hex()` |

:::quiz Standard library
? Which gives O(1) removal from the front of a sequence?
- [ ] list.pop(0)
- [x] collections.deque.popleft()
- [ ] heapq.heappop on a list
> deque supports O(1) appends and pops at both ends.

? `heapq.heappop(h)` returns…
- [ ] the largest item
- [x] the smallest item
- [ ] the most recently pushed item
> heapq implements a min-heap.

? For `a = [1, 3, 3, 5]`, what is `bisect.bisect_left(a, 3)`?
- [x] 1
- [ ] 2
- [ ] 3
> bisect_left returns the first index whose value is >= 3.

? What does `@functools.cache` do to a function?
- [ ] runs it in parallel
- [ ] makes it a generator
- [x] remembers results for arguments it has already seen
> It's memoisation, ideal for recursive dynamic programming.
:::

## Checkpoint

- [ ] I use `deque` for BFS queues and `heapq` for priority queues and top-k.
- [ ] I can binary-search a sorted list with `bisect`.
- [ ] I can memoise a recursive function with `@cache`.
- [ ] I can do date arithmetic and simple regex searches.

## Exercises

1. **Sliding window maximum:** using a `deque` of indices, return the max of each window of size 3 in `[1, 3, -1, -3, 5, 3, 6, 7]` → `[3, 3, 5, 5, 6, 7]`.
2. **Merge k sorted lists** with `heapq` (or `heapq.merge`): `[[1, 4, 7], [2, 5], [3, 6, 9]]`.
3. **Climbing stairs:** with `@cache`, count the ways to climb 30 steps taking 1, 2 or 3 at a time.
4. **Age in days:** how many days old is someone born on 2000-02-29 on 2026-12-09?
5. **Extract dates:** find all `YYYY-MM-DD` dates in a text with `re` and return them as `date` objects.

:::details Show solution
```python
from collections import deque
from datetime import date
from functools import cache
import heapq
import re

def window_max(nums, k):
    dq, out = deque(), []          # dq holds indices; their values are decreasing
    for i, x in enumerate(nums):
        while dq and nums[dq[-1]] <= x:
            dq.pop()
        dq.append(i)
        if dq[0] <= i - k:
            dq.popleft()
        if i >= k - 1:
            out.append(nums[dq[0]])
    return out

print(window_max([1, 3, -1, -3, 5, 3, 6, 7], 3))

lists = [[1, 4, 7], [2, 5], [3, 6, 9]]
heap = [(lst[0], i, 0) for i, lst in enumerate(lists) if lst]
heapq.heapify(heap)
merged = []
while heap:
    val, i, j = heapq.heappop(heap)
    merged.append(val)
    if j + 1 < len(lists[i]):
        heapq.heappush(heap, (lists[i][j + 1], i, j + 1))
print(merged, list(heapq.merge(*lists)) == merged)

@cache
def ways(n):
    if n < 0:
        return 0
    if n == 0:
        return 1
    return ways(n - 1) + ways(n - 2) + ways(n - 3)

print(ways(30))

print((date(2026, 12, 9) - date(2000, 2, 29)).days)

text = "Kickoff 2026-01-15, review 2026-02-03, bad 2026-13-40."
found = []
for y, m, d in re.findall(r"\b(\d{4})-(\d{2})-(\d{2})\b", text):
    try:
        found.append(date(int(y), int(m), int(d)))
    except ValueError:
        pass                       # skip impossible dates
print(found)
```
:::

## External resources

- **The Python Standard Library** index: [docs.python.org/3/library](https://docs.python.org/3/library/index.html).
- **Doug Hellmann, "Python 3 Module of the Week"**: [pymotw.com/3](https://pymotw.com/3/), examples for every module.
- **Regular Expression HOWTO**: [docs.python.org/3/howto/regex.html](https://docs.python.org/3/howto/regex.html); try patterns live at [regex101.com](https://regex101.com) (choose the Python flavour).
- **Python Tutorial §10–11, Brief Tour of the Standard Library**.
