# Level 6 · Dictionaries & Sets

> **Key idea:** a **dict** maps keys to values and a **set** stores unique items, both using a **hash table**, so lookup, insert and delete are O(1) on average. Whenever you catch yourself searching a list over and over, a dict or set is usually the fix. Counting, grouping, caching and "have I seen this?" checks are all one-liners with them.

**Goals of this level**
- Create, read, update and loop over dictionaries; use `get`, `setdefault`, `items`, `pop`.
- Count and group with plain dicts, `Counter` and `defaultdict`.
- Use sets for membership and set algebra (union, intersection, difference).
- Know what can be a key (hashable values) and the O(1) vs O(n) difference that matters in interviews.

## 1. Dictionary basics

```python
ages = {"Ana": 31, "Ben": 25}
ages["Cy"] = 40                  # add
ages["Ana"] = 32                 # update
print(ages["Ben"], len(ages), "Cy" in ages)   # `in` checks KEYS
# print(ages["Zed"])             # KeyError
print(ages.get("Zed"), ages.get("Zed", 0))    # None 0: safe lookup with default
del ages["Ben"]
print(ages.pop("Cy"), ages)      # remove and return
print(dict(a=1, b=2), dict([("x", 9), ("y", 8)]))
```

Since Python 3.7, dictionaries **keep insertion order**.

## 2. Looping

```python
stock = {"apple": 5, "pear": 0, "fig": 12}
for name in stock:                    # keys
    print(name, end=" ")
print()
for name, qty in stock.items():       # key/value pairs (the most common form)
    print(f"{name:>6}: {qty}")
print(list(stock.keys()), list(stock.values()))
print(sum(stock.values()), max(stock, key=stock.get))   # total, key with the largest value
for name, qty in sorted(stock.items(), key=lambda kv: kv[1], reverse=True):
    print(name, qty)
```

Don't add or remove keys while looping over a dict (`RuntimeError`). Loop over `list(d)` instead, or build a new dict.

## 3. Counting and grouping

**Counting** with a plain dict:

```python
text = "the cat and the hat and the bat"
counts = {}
for w in text.split():
    counts[w] = counts.get(w, 0) + 1
print(counts)
```

The standard library does this for you:

```python
from collections import Counter, defaultdict
c = Counter("the cat and the hat and the bat".split())
print(c["the"], c["dog"])          # 3 0: missing keys count as 0
print(c.most_common(2))
print(Counter("listen") == Counter("silent"))   # anagram check

groups = defaultdict(list)         # missing keys start as an empty list
for word in ["apple", "avocado", "banana", "blueberry", "cherry"]:
    groups[word[0]].append(word)
print(dict(groups))
```

- `Counter` is a dict subclass for counts: `+`, `-`, `most_common`, `total()`.
- `defaultdict(factory)` calls `factory()` for a missing key: `list`, `int`, `set`.
- `d.setdefault(k, []).append(x)` is the plain-dict equivalent.

## 4. Merging and dict comprehensions

```python
defaults = {"theme": "light", "font": 12}
user = {"font": 14}
settings = defaults | user           # 3.9+: right side wins
print(settings)
merged = {**defaults, **user}        # works on older versions too
print(merged == settings)
squares = {n: n * n for n in range(5)}
inverted = {v: k for k, v in {"a": 1, "b": 2}.items()}
print(squares, inverted)
```

## 5. What can be a key?

Keys must be **hashable**: immutable built-ins like `int`, `str`, `float`, `bool`, `None`, and tuples of hashable values. Lists, dicts and sets are not hashable.

```python
grid_costs = {(0, 0): 1, (0, 1): 5}  # tuple keys for coordinates
print(grid_costs[(0, 1)])
key = tuple(sorted("eat"))           # a canonical key for grouping anagrams
print(key)
```

## 6. Sets

```python
seen = {3, 1, 4}
seen.add(1)                    # duplicates are ignored
seen.add(5)
print(seen, 4 in seen, len(seen))
seen.discard(99)               # no error if missing (remove() would raise)
empty = set()                  # NOT {}: that's an empty dict
print(set("mississippi"))      # unique characters (order not guaranteed)

a = {1, 2, 3, 4}
b = {3, 4, 5}
print(a | b, a & b, a - b, a ^ b)   # union, intersection, difference, symmetric difference
print({1, 2} <= a, a.isdisjoint({9}))   # subset, no overlap
```

`frozenset` is an immutable (hashable) set, usable as a key or as an element of another set.

## 7. Why this matters: O(1) membership

```python
import time
n = 20_000
items = list(range(n))
as_set = set(items)

t = time.perf_counter()
hits = sum(1 for x in range(0, n, 7) if x in items)   # list: O(n) per check
t_list = time.perf_counter() - t

t = time.perf_counter()
hits2 = sum(1 for x in range(0, n, 7) if x in as_set)  # set: O(1) per check
t_set = time.perf_counter() - t
print(hits == hits2, f"set is ~{t_list / t_set:.0f}x faster")
```

The **two-sum** interview problem in one pass shows the pattern: remember what you've seen in a dict.

```python
def two_sum(nums, target):
    index_of = {}                       # value -> index
    for i, x in enumerate(nums):
        if target - x in index_of:
            return index_of[target - x], i
        index_of[x] = i
    return None

print(two_sum([2, 7, 11, 15], 9), two_sum([3, 2, 4], 6))
```

## Common mistakes

| Mistake | Fix |
|---|---|
| `d[key]` on a key that may be missing | `d.get(key, default)` or `defaultdict` |
| `{}` for an empty set | `set()` |
| Lists as keys | use a tuple |
| Changing a dict's size while looping over it | loop over `list(d)` or build a new dict |
| `if x in big_list` inside a loop | convert to a set once, outside the loop |
| Expecting sets to be ordered | they aren't; sort them for display: `sorted(s)` |

:::quiz Dicts and sets
? What does `{}` create?
- [ ] an empty set
- [x] an empty dict
- [ ] a syntax error
> Use set() for an empty set.

? `d = {"a": 1}`. What does `d.get("b", 0)` return?
- [x] 0
- [ ] None
- [ ] KeyError
> get returns the default when the key is missing.

? Average time to check `x in s` for a set s of n items?
- [ ] O(n)
- [ ] O(log n)
- [x] O(1)
> Sets and dicts are hash tables.

? Which expression gives the items in set a but not in set b?
- [ ] a & b
- [ ] a | b
- [x] a - b
> & is intersection, | is union, - is difference, ^ is symmetric difference.
:::

## Checkpoint

- [ ] I can build, update and loop over a dict with `.items()`.
- [ ] I can count with `Counter` and group with `defaultdict(list)`.
- [ ] I can use set operations and know `set()` vs `{}`.
- [ ] I reach for a dict/set when I need fast lookups.

## Exercises

1. **Word frequency:** print the 3 most common words in a paragraph, ignoring case and punctuation (`.,!?`).
2. **Group anagrams:** `["eat", "tea", "tan", "ate", "nat", "bat"]` → `[["eat", "tea", "ate"], ["tan", "nat"], ["bat"]]`.
3. **Common friends:** given `friends = {"ana": {"ben", "cy", "dee"}, "ben": {"ana", "cy", "eve"}}`, print who both Ana and Ben know.
4. **Invert a mapping with duplicates:** `{"a": 1, "b": 2, "c": 1}` → `{1: ["a", "c"], 2: ["b"]}`.
5. **First unique character:** return the index of the first non-repeating character in `"loveleetcode"` (answer 2).

:::details Show solution
```python
from collections import Counter, defaultdict

text = "The quick fox! The lazy dog. The fox, the end?"
clean = text.lower().translate(str.maketrans("", "", ".,!?"))
print(Counter(clean.split()).most_common(3))   # [('the', 4), ('fox', 2), ('quick', 1)]

def group_anagrams(words):
    groups = defaultdict(list)
    for w in words:
        groups["".join(sorted(w))].append(w)
    return list(groups.values())

print(group_anagrams(["eat", "tea", "tan", "ate", "nat", "bat"]))

friends = {"ana": {"ben", "cy", "dee"}, "ben": {"ana", "cy", "eve"}}
print(friends["ana"] & friends["ben"])          # {'cy'}

def invert(d):
    out = defaultdict(list)
    for k, v in d.items():
        out[v].append(k)
    return dict(out)

print(invert({"a": 1, "b": 2, "c": 1}))

def first_unique(s):
    counts = Counter(s)
    for i, ch in enumerate(s):
        if counts[ch] == 1:
            return i
    return -1

print(first_unique("loveleetcode"))             # 2
```
:::

## External resources

- **Python Tutorial §5.4–5.5, Sets and Dictionaries**: [docs.python.org/3/tutorial/datastructures.html#sets](https://docs.python.org/3/tutorial/datastructures.html#sets).
- **`collections` module docs** (Counter, defaultdict, deque, namedtuple): [docs.python.org/3/library/collections.html](https://docs.python.org/3/library/collections.html).
- **Raymond Hettinger, "Modern Python Dictionaries"** (PyCon talk): how dicts became compact and ordered.
- **Practice:** LeetCode *Two Sum*, *Group Anagrams*, *Valid Anagram*, *Contains Duplicate* (all in this site's Hash Map pattern).
