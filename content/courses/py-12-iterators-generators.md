# Level 12 · Iterators & Generators

> **Key idea:** a `for` loop works on anything that is **iterable**: it asks for an **iterator** and calls `next()` on it until `StopIteration`. A **generator** function, one that uses `yield`, is the easy way to write your own iterators. It produces values **lazily**, one at a time, pausing between them, so you can process huge files or infinite sequences in constant memory and chain processing steps into pipelines.

**Goals of this level**
- Explain the iterator protocol (`iter`, `next`, `StopIteration`) and the difference between an iterable and an iterator.
- Write generator functions with `yield` and `yield from`.
- Build lazy data pipelines from generators and generator expressions.
- Write a class-based iterator, and know when laziness helps and when it surprises you.

## 1. The iterator protocol

```python
nums = [10, 20, 30]          # an ITERABLE: can produce an iterator
it = iter(nums)              # an ITERATOR: remembers its position
print(next(it), next(it), next(it))
try:
    next(it)
except StopIteration:
    print("exhausted")
print(next(it, "default"))   # next with a default never raises
```

A `for x in nums:` loop is really:

```python
nums = [10, 20, 30]
it = iter(nums)
while True:
    try:
        x = next(it)
    except StopIteration:
        break
    print(x)
```

- Lists, tuples, strings, dicts, sets, files and ranges are **iterables**: each `iter()` call gives a fresh iterator.
- An **iterator** is single-use: once exhausted, it stays empty. Many built-ins return iterators: `zip`, `map`, `filter`, `enumerate`, `reversed`, file objects, generators.

```python
pairs = zip("ab", [1, 2])
print(list(pairs), list(pairs))     # [('a', 1), ('b', 2)] []  <- second time is empty
```

## 2. Generator functions

Any function containing `yield` is a **generator function**. Calling it doesn't run the body; it returns a generator. Each `next()` runs until the next `yield`, hands out that value, and **pauses** there with all local variables intact.

```python
def countdown(n):
    print("starting")
    while n > 0:
        yield n
        n -= 1
    print("finished")

gen = countdown(3)
print(type(gen).__name__)
print(next(gen))        # prints "starting", then 3
print(list(gen))        # [2, 1], and "finished" is printed along the way
```

```python
def fibonacci():
    a, b = 0, 1
    while True:              # infinite, and that's fine: values are made on demand
        yield a
        a, b = b, a + b

from itertools import islice
print(list(islice(fibonacci(), 10)))
for f in fibonacci():
    if f > 100:
        break
    last = f
print(last)
```

## 3. yield from and recursive generators

`yield from iterable` yields every item of another iterable, which is handy for delegating and for recursion:

```python
def flatten(nested):
    for item in nested:
        if isinstance(item, list):
            yield from flatten(item)     # delegate to the recursive call
        else:
            yield item

print(list(flatten([1, [2, [3, 4]], [], 5])))

def walk_tree(node, depth=0):
    yield depth, node["name"]
    for child in node.get("children", []):
        yield from walk_tree(child, depth + 1)

tree = {"name": "root", "children": [{"name": "a", "children": [{"name": "a1"}]}, {"name": "b"}]}
for depth, name in walk_tree(tree):
    print("  " * depth + name)
```

## 4. Lazy pipelines

Chain small generators like Unix pipes. Each stage pulls one item at a time from the previous one, so memory use stays tiny however big the input is.

```python
log_lines = [
    "2026-01-01 INFO boot",
    "2026-01-01 ERROR disk 91%",
    "",
    "2026-01-02 ERROR disk 97%",
    "2026-01-02 INFO ok",
]

def non_empty(lines):
    for line in lines:
        if line.strip():
            yield line

def parse(lines):
    for line in lines:
        day, level, *msg = line.split()
        yield {"day": day, "level": level, "msg": " ".join(msg)}

def errors(records):
    return (r for r in records if r["level"] == "ERROR")   # a generator expression works too

pipeline = errors(parse(non_empty(log_lines)))
for rec in pipeline:
    print(rec["day"], rec["msg"])
```

With a real file you'd pass the file object (`with open(path) as f: errors(parse(non_empty(f)))`) and only one line would be in memory at a time.

## 5. Class-based iterators

Implement `__iter__` (returning the iterator) and `__next__` (returning the next value or raising `StopIteration`):

```python
class Countdown:
    def __init__(self, start):
        self.current = start
    def __iter__(self):
        return self
    def __next__(self):
        if self.current <= 0:
            raise StopIteration
        self.current -= 1
        return self.current + 1

print(list(Countdown(3)))

class Range2D:
    """Reusable iterable: each for loop gets a fresh generator."""
    def __init__(self, rows, cols):
        self.rows, self.cols = rows, cols
    def __iter__(self):                 # making __iter__ a generator is the easy way
        for r in range(self.rows):
            for c in range(self.cols):
                yield r, c

cells = Range2D(2, 2)
print(list(cells), len(list(cells)))   # reusable because __iter__ starts over
```

Writing `__iter__` as a generator is almost always simpler than a hand-written `__next__`.

## 6. Generators that receive values (a glimpse)

Generators can also receive values with `gen.send(value)`. That's the foundation `async`/`await` was originally built on. You rarely need it directly:

```python
def running_average():
    total, count, avg = 0.0, 0, None
    while True:
        value = yield avg
        total += value
        count += 1
        avg = total / count

avg = running_average()
next(avg)                    # prime it: run to the first yield
print(avg.send(10), avg.send(20), avg.send(60))   # 10.0 15.0 30.0
```

## 7. When laziness bites

```python
squares = (x * x for x in range(5))
print(sum(squares), sum(squares))     # 30 0: the generator was used up by the first sum

data = (x for x in [3, 1, 2])
# print(len(data))                    # TypeError: generators have no len
# print(data[0])                      # TypeError: no indexing
items = list(data)                    # materialise when you need len, indexing or two passes
print(len(items), items[0])
```

Use a generator when you go through the data **once**, the data is large or infinite, or you want to stop early. Use a list when you need several passes, `len`, indexing or sorting.

## Common mistakes

| Mistake | Fix |
|---|---|
| Iterating a generator, `zip` or `map` twice | it's single-use; make a list or recreate it |
| `len(gen)` or `gen[0]` | `list(gen)` first, or `next(gen)` for the first item |
| Calling a generator function and expecting it to run | it runs only when iterated |
| `return value` in a generator expecting it to be yielded | `return` ends the generator; use `yield` |
| Building a giant list just to sum or filter it | a generator expression |

:::quiz Iterators and generators
? What happens when you call a function that contains `yield`?
- [ ] its body runs to the end immediately
- [x] it returns a generator object; the body runs as you iterate
- [ ] it raises StopIteration
> Execution starts on the first next() and pauses at each yield.

? `z = zip([1, 2], "ab")`; then `list(z)` twice. What is the second result?
- [ ] the same pairs again
- [ ] an error
- [x] an empty list
> zip returns an iterator, which is exhausted after one pass.

? What does `yield from other` do?
- [x] yields every item produced by other, in order
- [ ] returns other as a single value
- [ ] imports another generator module
> It delegates to another iterable or generator.

? When is a list better than a generator?
- [ ] when the data is infinite
- [x] when you need len(), indexing, or several passes over the data
- [ ] when you want to stop early
> Generators are single-pass and have no length or indexing.
:::

## Checkpoint

- [ ] I can explain iterable vs iterator and what a `for` loop does underneath.
- [ ] I can write generator functions, including infinite ones and `yield from` recursion.
- [ ] I can build a lazy multi-stage pipeline.
- [ ] I know generators are single-use and when to materialise a list.

## Exercises

1. **`chunked(iterable, n)`:** yield lists of size `n` (the last may be shorter). `chunked(range(7), 3)` → `[0,1,2] [3,4,5] [6]`. It must work on any iterable, including generators.
2. **`primes()`:** an infinite prime generator; print the first 15.
3. **`window(seq, k)`:** yield each sliding window of size `k` as a tuple, using a `deque(maxlen=k)`.
4. **Pipeline:** from the numbers 1…1,000,000 (lazily), keep multiples of 7, square them, and sum the first 1000 results, without building any list.
5. **`Cycle` class:** an iterable class that repeats a list forever; take the first 7 items with `islice`.

:::details Show solution
```python
from collections import deque
from itertools import islice

def chunked(iterable, n):
    it = iter(iterable)
    while True:
        chunk = list(islice(it, n))
        if not chunk:
            return
        yield chunk

print(list(chunked(range(7), 3)), list(chunked((x for x in "abcde"), 2)))

def primes():
    found = []
    n = 2
    while True:
        if all(n % p for p in found if p * p <= n):
            found.append(n)
            yield n
        n += 1

print(list(islice(primes(), 15)))

def window(seq, k):
    buf = deque(maxlen=k)
    for x in seq:
        buf.append(x)
        if len(buf) == k:
            yield tuple(buf)

print(list(window([1, 2, 3, 4, 5], 3)))

multiples = (n for n in range(1, 1_000_001) if n % 7 == 0)
squares = (n * n for n in multiples)
print(sum(islice(squares, 1000)))

class Cycle:
    def __init__(self, items):
        self.items = list(items)
    def __iter__(self):
        while self.items:
            yield from self.items

print(list(islice(Cycle("abc"), 7)))
```
`chunked` calls `iter()` once and then slices from the same iterator, which is why it works for generators too. (Python 3.12 adds `itertools.batched`, which does the same thing.)
:::

## External resources

- **Python Tutorial §9.8–9.10, Iterators, Generators and Generator Expressions**: [docs.python.org/3/tutorial/classes.html#iterators](https://docs.python.org/3/tutorial/classes.html#iterators).
- **David Beazley, "Generator Tricks for Systems Programmers"**: [dabeaz.com/generators](https://www.dabeaz.com/generators/), the classic on generator pipelines.
- **Ned Batchelder, "Loop Like a Native"** (PyCon talk).
- **Functional Programming HOWTO, Iterators and Generators sections**: [docs.python.org/3/howto/functional.html](https://docs.python.org/3/howto/functional.html).
