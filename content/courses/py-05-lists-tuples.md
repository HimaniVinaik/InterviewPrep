# Level 5 · Lists & Tuples

> **Key idea:** a **list** is an ordered, **mutable** sequence: Python's workhorse array that grows at the end in O(1). A **tuple** is an ordered, **immutable** sequence, used for fixed groups of values like coordinates or a function's several return values. Knowing which operations are cheap (append, pop from the end, index) and which are expensive (insert or pop at the front, `in`) matters for interviews.

**Goals of this level**
- Create, index, slice and modify lists; use the main list methods.
- Sort with `sort()` / `sorted()`, including custom keys and reverse order.
- Understand aliasing vs copying (shallow and deep), and the 2-D list trap.
- Use tuples, unpacking (including `*rest`), and know the time complexity of list operations.

## 1. Creating and indexing lists

```python
nums = [3, 1, 4, 1, 5]
mixed = [1, "two", 3.0, [4, 5]]      # any types, even nested lists
empty = []
print(nums[0], nums[-1], nums[1:3], len(nums))
nums[0] = 10                         # lists are mutable
print(nums)
print(list("abc"), list(range(5)))   # build from any iterable
print([0] * 4, [1, 2] + [3])         # repeat and concatenate
print(5 in nums, nums.index(4), nums.count(1))
```

Slicing works exactly as for strings and **returns a new list**. You can also assign to a slice:

```python
a = [0, 1, 2, 3, 4, 5]
a[1:3] = ["x", "y", "z"]    # replace 2 items with 3
print(a)
del a[0]                    # delete by index
del a[-2:]                  # delete a slice
print(a)
```

## 2. Adding and removing

```python
stack = []
stack.append(1)              # add to the end: O(1)
stack.append(2)
stack.extend([3, 4])         # add several
stack.insert(0, 0)           # insert at index: O(n), shifts everything
print(stack)
print(stack.pop())           # remove and return the last: O(1)
print(stack.pop(0))          # remove the first: O(n)
stack.remove(2)              # remove the first occurrence of a VALUE (ValueError if absent)
print(stack)
stack.clear()
print(stack)
```

`append(x)` adds **one** item even if `x` is a list (`[1].append([2, 3])` → `[1, [2, 3]]`); `extend` adds each item.

A list is a perfect **stack** (append/pop at the end). For a **queue** use `collections.deque`, whose `popleft()` is O(1) (Level 11).

## 3. Sorting

```python
scores = [70, 95, 82, 95, 60]
print(sorted(scores))                 # new sorted list; original unchanged
scores.sort(reverse=True)             # sorts in place, returns None
print(scores)

words = ["pear", "Fig", "apple", "kiwi"]
print(sorted(words))                  # uppercase sorts before lowercase
print(sorted(words, key=str.lower))   # case-insensitive
print(sorted(words, key=len))         # by length; ties keep original order (stable)
people = [("Ana", 31), ("Ben", 25), ("Cy", 31)]
print(sorted(people, key=lambda p: (-p[1], p[0])))   # age desc, then name asc
```

- `sort()` mutates and returns `None`, so `x = x.sort()` sets `x` to `None`. `sorted()` returns a new list and works on any iterable.
- Python's sort (Timsort) is **stable** and O(n log n).
- A **tuple key** sorts by several fields; negate numbers to reverse one field.
- Also handy: `reversed(lst)`, `lst.reverse()`, `min(lst, key=...)`, `max(lst, key=...)`, `sum(lst)`.

## 4. Aliasing and copying

Assignment doesn't copy; it gives the **same list** another name:

```python
a = [1, 2, 3]
b = a                 # alias
b.append(4)
print(a)              # [1, 2, 3, 4]: a changed too

c = a.copy()          # or a[:] or list(a): a shallow copy
c.append(5)
print(a, c)

import copy
grid = [[1, 2], [3, 4]]
shallow = grid.copy()
deep = copy.deepcopy(grid)
grid[0][0] = 99
print(shallow[0][0], deep[0][0])   # 99 1: shallow copies share the inner lists
```

### The 2-D list trap

```python
bad = [[0] * 3] * 3          # three references to ONE inner list
bad[0][0] = 1
print(bad)                   # [[1, 0, 0], [1, 0, 0], [1, 0, 0]]

good = [[0] * 3 for _ in range(3)]   # a new inner list per row
good[0][0] = 1
print(good)
```

Always build grids with a comprehension (Level 7).

## 5. Tuples

```python
point = (3, 4)
single = (5,)                # the comma makes the tuple, not the parentheses
also = 1, 2, 3               # parentheses optional
print(point[0], len(also), type(single))
# point[0] = 9               # TypeError: tuples are immutable
x, y = point                 # unpacking
print(x, y)
```

Use a tuple when:
- the group has a fixed size and meaning (an (x, y) point, an RGB colour, a database row);
- you need a **hashable** value, e.g. a dictionary key or set element (`visited.add((row, col))`). Lists can't be keys;
- a function returns several values.

A **named tuple** gives fields names (and data classes in Level 10 go further):

```python
from collections import namedtuple
Point = namedtuple("Point", ["x", "y"])
p = Point(3, 4)
print(p.x, p.y, p)
```

## 6. Unpacking

```python
first, *middle, last = [1, 2, 3, 4, 5]
print(first, middle, last)           # 1 [2, 3, 4] 5
head, *tail = "abc"
print(head, tail)
for name, (lat, lon) in [("Oslo", (59.9, 10.7)), ("Lima", (-12.0, -77.0))]:
    print(f"{name}: {lat}, {lon}")
a, b = 1, 2
a, b = b, a + b                      # Fibonacci step, both sides evaluated first
print(a, b)
```

## 7. Complexity cheat sheet

| Operation | List cost |
|---|---|
| `lst[i]`, `lst[i] = x`, `len(lst)` | O(1) |
| `append`, `pop()` (end) | O(1) amortised |
| `insert(0, x)`, `pop(0)`, `remove(x)`, `del lst[i]` | O(n) |
| `x in lst`, `index`, `count` | O(n) |
| slice `lst[a:b]` | O(b − a) |
| `sort`, `sorted` | O(n log n) |

The classic interview slip is `x in big_list` inside a loop (O(n²) total). Convert to a `set` first for O(1) lookups (Level 6).

## Common mistakes

| Mistake | Fix |
|---|---|
| `lst = lst.sort()` | `lst.sort()` or `lst = sorted(lst)` |
| `b = a` expecting a copy | `b = a.copy()` (or `copy.deepcopy` for nested data) |
| `[[0] * m] * n` grid | `[[0] * m for _ in range(n)]` |
| `(5)` expecting a tuple | `(5,)` |
| Removing items while iterating | build a new list: `[x for x in lst if keep(x)]` |
| `pop(0)` in a loop (BFS queue) | `collections.deque` and `popleft()` |

:::quiz Lists and tuples
? What does `x = [3, 1, 2].sort()` leave in x?
- [ ] [1, 2, 3]
- [x] None
- [ ] [3, 1, 2]
> list.sort() sorts in place and returns None; use sorted() for a new list.

? After `a = [1, 2]; b = a; b.append(3)`, what is a?
- [x] [1, 2, 3]
- [ ] [1, 2]
- [ ] an error
> b is another name for the same list.

? Which of these can be used as a dictionary key?
- [ ] [1, 2]
- [ ] {1, 2}
- [x] (1, 2)
> Tuples of hashable values are hashable; lists and sets are not.

? What is the cost of `lst.pop(0)` on a list of n items?
- [ ] O(1)
- [ ] O(log n)
- [x] O(n)
> Every remaining item shifts left. Use deque.popleft() for O(1).
:::

## Checkpoint

- [ ] I can add, remove, slice and sort lists, including with a key function.
- [ ] I know the difference between an alias, a shallow copy and a deep copy.
- [ ] I build 2-D grids correctly.
- [ ] I can unpack tuples (with `*rest`) and say when to use a tuple instead of a list.

## Exercises

1. **Second largest:** return the second-largest *distinct* value of a list, or `None` if there isn't one. `[5, 1, 5, 3]` → `3`.
2. **Rotate:** rotate a list right by `k` steps using slicing. `[1, 2, 3, 4, 5], k=2` → `[4, 5, 1, 2, 3]`.
3. **Sort records:** sort `[("Ana", "B", 88), ("Ben", "A", 92), ("Cy", "A", 75)]` by class ascending, then score descending.
4. **Transpose** a 3×2 matrix `[[1, 2], [3, 4], [5, 6]]` into 2×3, without NumPy.
5. **Remove duplicates while keeping order:** `[3, 1, 3, 2, 1]` → `[3, 1, 2]`.

:::details Show solution
```python
def second_largest(nums):
    distinct = sorted(set(nums), reverse=True)
    return distinct[1] if len(distinct) >= 2 else None

print(second_largest([5, 1, 5, 3]), second_largest([7, 7]))   # 3 None

def rotate(lst, k):
    if not lst:
        return lst
    k %= len(lst)
    return lst[-k:] + lst[:-k]

print(rotate([1, 2, 3, 4, 5], 2), rotate([1, 2, 3], 7))

records = [("Ana", "B", 88), ("Ben", "A", 92), ("Cy", "A", 75)]
print(sorted(records, key=lambda r: (r[1], -r[2])))

m = [[1, 2], [3, 4], [5, 6]]
print([list(col) for col in zip(*m)])     # [[1, 3, 5], [2, 4, 6]]

def dedupe(lst):
    seen, out = set(), []
    for x in lst:
        if x not in seen:
            seen.add(x)
            out.append(x)
    return out

print(dedupe([3, 1, 3, 2, 1]), list(dict.fromkeys([3, 1, 3, 2, 1])))
```
`zip(*m)` unpacks the rows as separate arguments, so zip pairs up the columns. `dict.fromkeys` keeps first-seen order because dictionaries preserve insertion order.
:::

## External resources

- **Python Tutorial §5.1–5.3, Data Structures**: [docs.python.org/3/tutorial/datastructures.html](https://docs.python.org/3/tutorial/datastructures.html).
- **Sorting HOWTO**: [docs.python.org/3/howto/sorting.html](https://docs.python.org/3/howto/sorting.html).
- **TimeComplexity** (official wiki): [wiki.python.org/moin/TimeComplexity](https://wiki.python.org/moin/TimeComplexity).
- **Python Tutor**: [pythontutor.com](https://pythontutor.com) visualises names and lists step by step; great for aliasing.
