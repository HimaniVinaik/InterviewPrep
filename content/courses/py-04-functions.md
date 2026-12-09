# Level 4 · Functions

> **Key idea:** a function packages a piece of logic under a name, with **inputs** (parameters) and an **output** (the return value). Good functions are small, do one thing, and are named for what they do. Python's flexible parameters (defaults, keywords, `*args`, `**kwargs`) make functions easy to call, and one famous trap (mutable defaults) makes them easy to get wrong.

**Goals of this level**
- Define and call functions, return one or several values, and write docstrings.
- Use default, keyword, keyword-only, `*args` and `**kwargs` parameters.
- Understand scope (local vs global, the LEGB rule) and how arguments are passed.
- Avoid the mutable-default-argument trap, and write a simple recursive function.

## 1. Defining and calling

```python
def area(width, height):
    """Return the area of a width x height rectangle."""   # docstring: shown by help(area)
    return width * height

print(area(3, 4))                 # positional arguments
print(area(height=4, width=3))    # keyword arguments: order doesn't matter
print(area.__doc__)

def greet(name):
    print(f"Hello, {name}!")      # no return statement

result = greet("Ada")
print(result)                     # None: functions without return give back None
```

A function stops at the first `return` it reaches. You can `return` from inside a loop to exit early.

## 2. Returning several values

```python
def min_max(numbers):
    return min(numbers), max(numbers)     # really returns one tuple

lo, hi = min_max([4, 9, 1, 7])            # tuple unpacking
print(lo, hi)
q, r = divmod(17, 5)                      # built-ins do it too
print(q, r)
```

## 3. Parameters in depth

```python
def power(base, exp=2):                   # default value
    return base ** exp

print(power(5), power(5, 3), power(exp=0, base=9))

def make_line(*words, sep=" "):           # *words collects extra positional args into a tuple
    return sep.join(words)                # sep is keyword-only (it comes after *)

print(make_line("a", "b", "c"))
print(make_line("a", "b", sep="-"))

def build_profile(name, **details):       # **details collects extra keyword args into a dict
    return {"name": name, **details}

print(build_profile("Ada", role="engineer", year=1843))

def total(*nums):
    return sum(nums)

values = [1, 2, 3]
print(total(*values))                     # * unpacks a list into positional args
options = {"sep": "+"}
print(make_line("x", "y", **options))     # ** unpacks a dict into keyword args
```

Order of parameters: `def f(pos, /, normal, *args, kw_only, **kwargs)`. You'll mostly write the simple forms. `/` (positional-only) and a bare `*` (forcing keyword-only) appear in library code, e.g. `def connect(host, *, timeout=10)`.

## 4. The mutable default trap

Default values are evaluated **once**, when the function is defined, not on each call:

```python
def add_item_bad(item, basket=[]):        # one shared list for every call!
    basket.append(item)
    return basket

print(add_item_bad("apple"))   # ['apple']
print(add_item_bad("pear"))    # ['apple', 'pear']  <- surprise

def add_item(item, basket=None):          # the correct idiom
    if basket is None:
        basket = []
    basket.append(item)
    return basket

print(add_item("apple"), add_item("pear"))
```

Rule: never use a list, dict or set as a default. Use `None` and create the object inside.

## 5. Scope: where names live

A name assigned inside a function is **local** to it. Lookup follows **LEGB**: Local → Enclosing function → Global (module) → Built-in.

```python
counter = 0                  # global

def bump_wrong():
    # counter += 1           # UnboundLocalError: the assignment makes counter local
    return counter + 1       # reading a global is fine

def bump():
    global counter           # explicitly rebind the global (use sparingly)
    counter += 1

bump(); bump()
print(counter, bump_wrong())
```

Prefer passing values in and returning results out over modifying globals: such functions are easier to test and reuse.

## 6. How arguments are passed

Python passes **references to objects** ("call by sharing"). If the function **mutates** a mutable argument, the caller sees it. If it **rebinds** the parameter name, the caller doesn't.

```python
def mutate(lst):
    lst.append(99)           # changes the caller's list

def rebind(lst):
    lst = [0]                # only changes the local name

data = [1, 2]
mutate(data)
rebind(data)
print(data)                  # [1, 2, 99]
```

## 7. Recursion

A function can call itself. It needs a **base case** that stops the recursion:

```python
def factorial(n):
    if n <= 1:               # base case
        return 1
    return n * factorial(n - 1)

def count_down(n):
    if n == 0:
        print("liftoff")
        return
    print(n, end=" ")
    count_down(n - 1)

print(factorial(10))
count_down(3)
```

Python limits recursion depth to about 1000 calls by default (`sys.getrecursionlimit()`), so deep recursion on big inputs should be rewritten as a loop.

## 8. Functions are values

Functions are objects: you can store them in variables, put them in lists and pass them to other functions.

```python
def shout(s):
    return s.upper() + "!"

def whisper(s):
    return s.lower() + "..."

for style in (shout, whisper):
    print(style("Hello"))

words = ["banana", "Apple", "cherry"]
print(sorted(words, key=str.lower))     # pass a function as the sort key
print(sorted(words, key=len))
print(sorted(words, key=lambda w: w[-1]))   # lambda: a tiny anonymous function
```

More on this in Level 13 (closures and decorators).

## 9. Type hints (a preview)

```python
def average(values: list[float]) -> float:
    """Arithmetic mean of a non-empty list."""
    return sum(values) / len(values)

print(average([2.0, 4.0, 9.0]))
```

Hints document intent and let tools like VS Code and mypy catch mistakes. Python itself doesn't enforce them at runtime (Level 14).

## Common mistakes

| Mistake | Fix |
|---|---|
| Forgetting `return` (the function returns `None`) | return the value; don't just `print` it |
| `def f(items=[])` | `def f(items=None)` and create the list inside |
| Calling without parentheses: `x = get_value` | `x = get_value()` |
| Modifying a global without `global` → `UnboundLocalError` | return the new value instead |
| Recursion with no base case | write the stopping condition first |
| A 60-line function that does five things | split it into small, well-named functions |

:::quiz Functions
? What does a function return if it has no return statement?
- [x] None
- [ ] 0
- [ ] an empty string
> Every function returns something; the default is None.

? `def f(x, items=[])`: why is this dangerous?
- [ ] lists can't be parameters
- [ ] it's a syntax error
- [x] the same list object is shared by every call that uses the default
> Defaults are evaluated once, at definition time.

? Inside a function, `lst.append(1)` where lst is a list argument. Does the caller's list change?
- [x] yes, because the function received a reference to the same list
- [ ] no, because Python copies arguments
- [ ] only if the function returns lst
> Mutation is visible to the caller; rebinding the name is not.

? In `def f(*args, **kwargs)`, what is `kwargs`?
- [ ] a tuple of extra positional arguments
- [x] a dict of extra keyword arguments
- [ ] a list of all arguments
> *args collects positionals into a tuple; **kwargs collects keywords into a dict.
:::

## Checkpoint

- [ ] I can write functions with defaults and keyword arguments, and return several values.
- [ ] I can explain and avoid the mutable default trap.
- [ ] I understand local vs global scope and why mutation is visible to callers.
- [ ] I can write a recursive function with a correct base case.

## Exercises

1. **`clamp(x, lo=0, hi=1)`:** return `x` limited to `[lo, hi]`. Test with keyword arguments.
2. **`stats(*nums)`:** return `(count, mean, minimum, maximum)`; return `None` when called with no numbers.
3. **`describe(name, **info)`:** print the name, then each key/value pair on its own line, sorted by key.
4. **Recursive `power(b, e)`** using `b^e = (b^(e//2))^2` (times `b` if `e` is odd). How many calls does `power(2, 1000)` make?
5. **`apply_n(f, x, n)`:** apply function `f` to `x` n times. `apply_n(lambda v: v * 2, 1, 10)` → 1024.

:::details Show solution
```python
def clamp(x, lo=0, hi=1):
    return max(lo, min(x, hi))

print(clamp(1.7), clamp(-3, lo=-1), clamp(50, hi=10, lo=5))   # 1 -1 10

def stats(*nums):
    if not nums:
        return None
    return len(nums), sum(nums) / len(nums), min(nums), max(nums)

print(stats(3, 1, 4, 1, 5), stats())

def describe(name, **info):
    print(name)
    for key in sorted(info):
        print(f"  {key}: {info[key]}")

describe("Ada", year=1815, field="mathematics", country="UK")

calls = 0
def power(b, e):
    global calls
    calls += 1
    if e == 0:
        return 1
    half = power(b, e // 2)
    return half * half * (b if e % 2 else 1)

print(power(2, 1000) == 2 ** 1000, calls)   # True 11 (about log2(1000) + 1 calls)

def apply_n(f, x, n):
    for _ in range(n):
        x = f(x)
    return x

print(apply_n(lambda v: v * 2, 1, 10))      # 1024
```
:::

## External resources

- **Python Tutorial §4.7–4.9, Defining Functions**: [docs.python.org/3/tutorial/controlflow.html#defining-functions](https://docs.python.org/3/tutorial/controlflow.html#defining-functions).
- **Python FAQ: "Why are default values shared between objects?"**: [docs.python.org/3/faq/programming.html](https://docs.python.org/3/faq/programming.html#why-are-default-values-shared-between-objects).
- **Real Python: "Defining Your Own Python Function"**.
- **Automate the Boring Stuff**, chapter 3 "Functions".
