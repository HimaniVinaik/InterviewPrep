# Level 7 · Comprehensions & Iteration Tools

> **Key idea:** a **comprehension** builds a list, dict or set from a loop in a single expression: `[f(x) for x in items if keep(x)]`. Together with built-ins like `sum`, `any`, `all`, `sorted`, `zip`, `enumerate` and a few `itertools` functions, they replace most of the small loops you'd write in other languages, and they read like the problem statement.

**Goals of this level**
- Write list, dict and set comprehensions with conditions and nested loops.
- Use generator expressions to process data lazily without building lists.
- Combine `any`, `all`, `sum`, `min`, `max`, `sorted` with keys and generators.
- Know `map`/`filter`/`lambda`, a handful of `itertools` tools, and when a plain loop is clearer.

## 1. List comprehensions

```python
nums = [3, -1, 4, -1, 5, 9, -2]
squares = [n * n for n in nums]                 # transform
positives = [n for n in nums if n > 0]          # filter
labels = ["pos" if n > 0 else "neg" for n in nums]   # if/else goes BEFORE for
print(squares)
print(positives)
print(labels)
```

The pattern reads left to right as English: "n squared, **for** each n in nums, **if** n > 0". It's equivalent to:

```python
nums = [3, -1, 4]
result = []
for n in nums:
    if n > 0:
        result.append(n * n)
print(result == [n * n for n in nums if n > 0])
```

Note the two different `if`s: a trailing `if` **filters**; an `a if cond else b` at the front **chooses a value** for every item.

## 2. Nested comprehensions

```python
pairs = [(x, y) for x in range(3) for y in range(3) if x != y]   # loops in the same order as nested fors
print(pairs)
matrix = [[1, 2, 3], [4, 5, 6]]
flat = [v for row in matrix for v in row]       # flatten
doubled = [[v * 2 for v in row] for row in matrix]   # keep the shape
grid = [[0] * 4 for _ in range(3)]              # a correct 3x4 grid
print(flat, doubled, grid, sep="\n")
```

If a comprehension needs more than two `for`s or a complicated condition, a regular loop is clearer.

## 3. Dict and set comprehensions

```python
words = ["apple", "Banana", "cherry", "avocado"]
lengths = {w: len(w) for w in words}
initials = {w[0].lower() for w in words}
prices = {"apple": 1.2, "fig": 3.5, "kiwi": 0.8}
cheap = {k: v for k, v in prices.items() if v < 2}
print(lengths, initials, cheap, sep="\n")
```

## 4. Generator expressions: lazy comprehensions

Use parentheses instead of brackets and you get a **generator**: it produces items one at a time, on demand, without building a list.

```python
total = sum(n * n for n in range(1_000_000))     # no million-item list in memory
print(total)
gen = (c.upper() for c in "abc")
print(next(gen), next(gen), list(gen))           # A B ['C']: a generator is used up once
```

When a generator is the only argument of a function call you can drop the extra parentheses: `sum(x for x in ...)`. More on generators in Level 12.

## 5. any, all, sum, min, max with generators

```python
nums = [4, 8, 15, 16, 23, 42]
print(any(n > 40 for n in nums))           # is at least one true? stops early
print(all(n % 2 == 0 for n in nums))       # are all true? stops at the first false
print(sum(1 for n in nums if n % 2))       # count the matches
print(max(nums, key=lambda n: n % 10))     # 8: the item with the largest last digit
words = ["kiwi", "banana", "fig"]
print(min(words, key=len), max(words, default="none"), max([], default="none"))
```

`any([])` is `False` and `all([])` is `True` (nothing fails the test).

## 6. map, filter and lambda

```python
nums = ["3", "1", "2"]
ints = list(map(int, nums))                 # apply a function to each item
evens = list(filter(lambda n: n % 2 == 0, range(10)))
print(ints, evens)
print([int(s) for s in nums] == ints)       # comprehension equivalent
```

`map(int, input().split())` is a common idiom for reading numbers. Otherwise most Python programmers prefer comprehensions to `map`/`filter` with a `lambda`.

A **lambda** is a one-expression anonymous function: `lambda args: expression`. Use it for short keys and callbacks; use `def` for anything with a name or more than one expression.

## 7. itertools essentials

```python
from itertools import accumulate, chain, combinations, count, groupby, islice, permutations, product

print(list(accumulate([3, 1, 4, 1, 5])))              # running sums: prefix sums
print(list(chain([1, 2], (3,), "ab")))                # concatenate iterables
print(list(combinations("ABC", 2)))                   # unordered pairs
print(list(permutations([1, 2, 3], 2)))               # ordered pairs
print(list(product("ab", [0, 1])))                    # Cartesian product (nested loops)
print(list(islice(count(10, 5), 4)))                  # first 4 of an infinite counter
for key, run in groupby("aaabccdd"):                  # consecutive runs
    print(key, len(list(run)), end="; ")
print()
```

`groupby` only groups **consecutive** equal items: sort first if you want all equal items together.

## 8. When not to use a comprehension

- When the loop has **side effects** (printing, appending to something else, writing files): `[print(x) for x in items]` builds a useless list of `None`s. Write a `for` loop.
- When it would need several lines of conditions. Readability wins.
- When you need `break`. Comprehensions always run to the end (use `next(...)` with a generator to find the first match).

```python
nums = [7, 12, 9, 20]
first_even = next((n for n in nums if n % 2 == 0), None)   # first match or None
print(first_even)
```

## Common mistakes

| Mistake | Fix |
|---|---|
| `[x for x in items if x > 0 else 0]` | the if/else form goes first: `[x if x > 0 else 0 for x in items]` |
| Re-using an exhausted generator | generators are single-use; make a list if you need two passes |
| Comprehension used only for side effects | a plain `for` loop |
| `groupby` on unsorted data | sort by the same key first |
| Four-level nested comprehension | write loops or helper functions |

:::quiz Comprehensions
? What does `[x * 2 for x in range(5) if x % 2 == 0]` produce?
- [ ] [0, 2, 4, 6, 8]
- [x] [0, 4, 8]
- [ ] [2, 6]
> Filter to 0, 2, 4, then double each.

? Where does the `if … else` go when choosing a value for every item?
- [x] before the for: [a if c else b for x in xs]
- [ ] after the for: [x for x in xs if c else b]
- [ ] it isn't allowed in comprehensions
> A trailing if filters; a leading if/else is an expression.

? What is the main advantage of `sum(x*x for x in data)` over `sum([x*x for x in data])`?
- [ ] it is a different result
- [ ] it sorts the data first
- [x] it doesn't build an intermediate list in memory
> A generator expression yields items lazily.

? What is `all([])`?
- [ ] False
- [x] True
- [ ] an error
> No element fails the test, so all() of an empty iterable is True.
:::

## Checkpoint

- [ ] I can turn a filter/transform loop into a comprehension and back.
- [ ] I can write dict and set comprehensions, and flatten a nested list.
- [ ] I use generator expressions with `sum`, `any`, `all`, `next`.
- [ ] I know `accumulate`, `combinations`, `product` and `groupby`.

## Exercises

1. From `range(1, 51)`, build the list of numbers divisible by 3 or 5 but not both.
2. **Word index:** for `"to be or not to be"` build `{word: [positions]}` with a dict comprehension over the unique words.
3. **Pythagorean triples** with all sides ≤ 20 (a < b < c), as a comprehension.
4. **Prefix sums:** given `nums = [2, 4, 1, 5]` and queries `[(0, 1), (1, 3)]` (inclusive ranges), answer each query in O(1) after building prefix sums with `accumulate`.
5. Rewrite as a single expression: find whether any word in a list is a palindrome longer than 3 letters.

:::details Show solution
```python
from itertools import accumulate

print([n for n in range(1, 51) if (n % 3 == 0) != (n % 5 == 0)])

words = "to be or not to be".split()
index = {w: [i for i, x in enumerate(words) if x == w] for w in dict.fromkeys(words)}
print(index)    # {'to': [0, 4], 'be': [1, 5], 'or': [2], 'not': [3]}

triples = [(a, b, c) for a in range(1, 21) for b in range(a + 1, 21)
           for c in range(b + 1, 21) if a * a + b * b == c * c]
print(triples)

nums = [2, 4, 1, 5]
prefix = [0, *accumulate(nums)]          # prefix[i] = sum of nums[:i]
for lo, hi in [(0, 1), (1, 3)]:
    print(prefix[hi + 1] - prefix[lo])  # 6 10

words = ["level", "kayak", "abc", "noon"]
print(any(len(w) > 3 and w == w[::-1] for w in words))   # True
```
`(n % 3 == 0) != (n % 5 == 0)` is an exclusive-or on booleans. The word-index solution is O(n²); a `defaultdict(list)` loop does it in O(n), which is better for long texts.
:::

## External resources

- **Python Tutorial §5.1.3, List Comprehensions**: [docs.python.org/3/tutorial/datastructures.html#list-comprehensions](https://docs.python.org/3/tutorial/datastructures.html#list-comprehensions).
- **`itertools` docs**, including the "recipes" section: [docs.python.org/3/library/itertools.html](https://docs.python.org/3/library/itertools.html).
- **Trey Hunner, "Comprehensible Comprehensions"** (PyCon talk) and his Python Morsels exercises.
- **Functional Programming HOWTO**: [docs.python.org/3/howto/functional.html](https://docs.python.org/3/howto/functional.html).
