# Level 14 · Type Hints, Testing & Debugging

> **Key idea:** professional Python is **checked**, **tested** and **debuggable**. Type hints document what functions expect and let tools (mypy, your editor) catch mistakes before running. Automated tests with **pytest** prove the code works and keep it working as you change it. When something breaks, a debugger (`breakpoint()`) and `logging` find the cause faster than scattered `print`s.

**Goals of this level**
- Annotate functions and variables with type hints, including `Optional`, unions, generics, `Callable` and `TypedDict`/`Protocol` basics, and run mypy.
- Write and run pytest tests: plain asserts, fixtures, parametrisation, `pytest.raises`.
- Use doctests for small examples.
- Debug with `breakpoint()`/pdb and the editor debugger, and replace prints with `logging`.

## 1. Type hints

```python
from typing import Callable, Iterable, Optional

def mean(values: list[float]) -> float:
    return sum(values) / len(values)

def find_user(users: dict[int, str], user_id: int) -> Optional[str]:   # str or None
    return users.get(user_id)

def first_word(text: str | None) -> str:          # 3.10+ union syntax
    if text is None:                               # narrowing: after this check, text is str
        return ""
    return text.split()[0] if text.split() else ""

def apply_all(funcs: Iterable[Callable[[int], int]], x: int) -> list[int]:
    return [f(x) for f in funcs]

count: int = 0
names: list[str] = []
point: tuple[float, float] = (1.0, 2.5)
print(mean([1, 2, 3]), find_user({1: "ana"}, 2), first_word("hi there"),
      apply_all([abs, lambda v: v * 2], -3))
```

Hints are **not enforced at runtime**: `mean("abc")` still runs (and fails inside). Their value comes from tools:

```sh
python3 -m pip install mypy
mypy my_module.py     # error: Argument 1 to "mean" has incompatible type "str"; expected "list[float]"
```

| Hint | Meaning |
|---|---|
| `int`, `str`, `list[int]`, `dict[str, float]`, `set[str]`, `tuple[int, str]`, `tuple[int, ...]` | built-in types (lowercase generics since 3.9) |
| `X \| None` or `Optional[X]` | may be None |
| `X \| Y` | either type |
| `Iterable[T]`, `Sequence[T]`, `Mapping[K, V]` | accept any iterable / sequence / mapping (more flexible parameters) |
| `Callable[[int, str], bool]` | a function taking (int, str) and returning bool |
| `Any` | opt out of checking |

### Structured types

```python
from dataclasses import dataclass
from typing import Protocol, TypedDict

class Movie(TypedDict):                 # a dict with known keys (e.g. parsed JSON)
    title: str
    year: int

class HasArea(Protocol):                # "anything with an area() method" (duck typing, checked)
    def area(self) -> float: ...

@dataclass
class Square:
    side: float
    def area(self) -> float:
        return self.side ** 2

def total_area(shapes: list[HasArea]) -> float:
    return sum(s.area() for s in shapes)

m: Movie = {"title": "Up", "year": 2009}
print(m["title"], total_area([Square(2), Square(3)]))
```

Annotate function signatures first; local variables are usually inferred.

## 2. Testing with pytest

Put code in a module and tests in files named `test_*.py`. Tests are plain functions starting with `test_` that use plain `assert`:

```python
# no-test (two files; run with: pytest -q)
# textutils.py
def slugify(title: str) -> str:
    words = "".join(c if c.isalnum() else " " for c in title.lower()).split()
    return "-".join(words)

# test_textutils.py
import pytest
from textutils import slugify

def test_basic():
    assert slugify("Hello World") == "hello-world"

def test_punctuation_and_spaces():
    assert slugify("  C++ & Python: Tips!  ") == "c-python-tips"

@pytest.mark.parametrize("title, expected", [
    ("", ""),
    ("A", "a"),
    ("Already-slugged", "already-slugged"),
])
def test_edge_cases(title, expected):
    assert slugify(title) == expected

def test_rejects_none():
    with pytest.raises(AttributeError):
        slugify(None)
```

```sh
python3 -m pip install pytest
pytest -q                  # find and run all tests
pytest -q -k punctuation   # only tests whose name matches
pytest -x --lf             # stop at first failure / rerun last failures
```

When an assert fails, pytest shows both sides of the comparison, so you rarely need custom messages.

### Fixtures: shared setup

```python
# no-test (pytest file)
import pytest

@pytest.fixture
def inventory():
    return {"apple": 3, "pear": 0}       # a fresh one for every test that asks

def test_in_stock(inventory):            # pytest passes the fixture by parameter name
    assert inventory["apple"] > 0

def test_writes_file(tmp_path):          # built-in fixture: a temporary directory
    p = tmp_path / "out.txt"
    p.write_text("hi")
    assert p.read_text() == "hi"
```

**What to test:** normal cases, edge cases (empty, one item, duplicates, negatives, huge), and error cases. Write a failing test for each bug before fixing it.

Here's the same idea runnable without pytest installed, using plain asserts, which is what pytest runs underneath:

```python
def slugify(title: str) -> str:
    words = "".join(c if c.isalnum() else " " for c in title.lower()).split()
    return "-".join(words)

cases = [("Hello World", "hello-world"), ("  C++ & Python: Tips!  ", "c-python-tips"), ("", "")]
for title, expected in cases:
    assert slugify(title) == expected, (title, slugify(title))
print("all", len(cases), "cases pass")
```

## 3. doctest: examples that are tests

```python
def clamp(x, lo, hi):
    """Limit x to the range [lo, hi].

    >>> clamp(5, 0, 10)
    5
    >>> clamp(-3, 0, 10)
    0
    >>> clamp(42, 0, 10)
    10
    """
    return max(lo, min(x, hi))

import doctest
print(doctest.testmod())        # TestResults(failed=0, attempted=3)
```

Doctests keep documentation examples honest. Use pytest for anything bigger.

## 4. Debugging

**`breakpoint()`** pauses the program and opens the **pdb** debugger at that line:

```python
# no-test (interactive)
def total_price(items):
    total = 0
    for name, price, qty in items:
        breakpoint()            # execution stops here each iteration
        total += price * qty
    return total
```

| pdb command | Does |
|---|---|
| `p expr` / `pp expr` | print (pretty-print) a value |
| `n` | next line (step over) |
| `s` | step into a call |
| `c` | continue to the next breakpoint |
| `l` / `ll` | list code around the current line / the whole function |
| `w` | where: the call stack |
| `q` | quit |

`python3 -m pdb script.py` starts a script under the debugger, and pytest's `--pdb` opens it at a failing test. Editors (VS Code, PyCharm) give the same thing visually: click in the gutter for a breakpoint and press F5.

**A debugging routine:** reproduce the bug with the smallest input → read the traceback bottom-up → form a hypothesis → check it (debugger or a quick `print(f"{x=}")`) → fix → add a test.

## 5. logging instead of print

```python
import logging

logging.basicConfig(level=logging.INFO, format="%(levelname)s %(name)s: %(message)s",
                    force=True)
log = logging.getLogger("orders")

def process(order_id, qty):
    log.debug("details for %s", order_id)          # hidden at INFO level
    if qty <= 0:
        log.warning("order %s has bad qty %d", order_id, qty)
        return False
    log.info("processed order %s", order_id)
    return True

process("A1", 2)
process("B7", 0)
```

Logs go to stderr, so this prints:

```text
INFO orders: processed order A1
WARNING orders: order B7 has bad qty 0
```

Levels from quiet to loud: `DEBUG < INFO < WARNING < ERROR < CRITICAL`. Change the level in one place instead of deleting prints, send logs to a file, and use `log.exception("...")` inside an `except` block to record the traceback.

## 6. Code quality tools

- **ruff**: a very fast linter and formatter (catches unused imports, bugs, style issues).
- **black**: an opinionated formatter (ruff can format the same way).
- **mypy** or **pyright**: type checkers.
- **pytest-cov**: shows which lines your tests run.

A typical project runs all of these in CI on every commit.

## Common mistakes

| Mistake | Fix |
|---|---|
| Expecting type hints to stop bad calls at runtime | run mypy/pyright; validate input explicitly if needed |
| Tests that only check the happy path | add empty, boundary and error cases |
| Test files not named `test_*.py` / functions not `test_*` | pytest won't find them |
| Tests depending on each other's state | use fixtures; each test sets up its own data |
| `print` debugging left in code | `logging` at DEBUG level, or a debugger |
| `log.info(f"...{x}")` in hot paths | `log.info("... %s", x)` formats only if the message is emitted |

:::quiz Typing, testing and debugging
? What happens at runtime if you pass a str to `def f(x: int)`?
- [ ] Python raises a TypeError before calling f
- [x] nothing special: hints aren't enforced; a checker like mypy would flag it
- [ ] the str is converted to int
> Type hints are for tools and readers, not runtime checks.

? How does pytest discover tests by default?
- [ ] every function in every file
- [x] functions named test_* in files named test_*.py (or *_test.py)
- [ ] only functions decorated with @test
> Follow the naming convention and pytest finds them automatically.

? Which checks that code raises an exception in pytest?
- [x] with pytest.raises(ValueError): ...
- [ ] assert raises ValueError
- [ ] try: ... except: pass
> pytest.raises fails the test if the expected exception is NOT raised.

? What does `breakpoint()` do?
- [ ] stops the program permanently
- [ ] logs a warning
- [x] pauses execution and opens the debugger at that line
> From pdb you can inspect variables and step through code.
:::

## Checkpoint

- [ ] I can add type hints to function signatures and run mypy.
- [ ] I can write pytest tests with parametrize, fixtures and `pytest.raises`.
- [ ] I can step through code with `breakpoint()` or an editor debugger.
- [ ] I use `logging` with levels instead of print statements.

## Exercises

1. Add full type hints to this function, including the return type: `def word_lengths(words): return {w: len(w) for w in words}`.
2. Write `is_valid_password(pw)` (≥ 8 chars, a digit, an uppercase letter) and a set of plain-`assert` tests covering at least 5 cases, including edge cases.
3. Write a doctest for a `median(values)` function with odd, even and single-element examples, and run it.
4. Find the bug with a debugger or `print(f"{...=}")`: `def avg_positive(nums): return sum(n for n in nums if n > 0) / len(nums)`.

:::details Show solution
```python
from collections.abc import Iterable

def word_lengths(words: Iterable[str]) -> dict[str, int]:
    return {w: len(w) for w in words}

print(word_lengths(["hi", "hello"]))

def is_valid_password(pw: str) -> bool:
    return (len(pw) >= 8
            and any(c.isdigit() for c in pw)
            and any(c.isupper() for c in pw))

assert is_valid_password("Secret123")
assert not is_valid_password("Sh0rt")           # too short
assert not is_valid_password("nouppercase1")    # no uppercase
assert not is_valid_password("NoDigitsHere")    # no digit
assert not is_valid_password("")                # empty
assert is_valid_password("Exactly8")            # boundary: exactly 8 characters
print("password tests pass")

def median(values):
    """Return the median.

    >>> median([3, 1, 2])
    2
    >>> median([4, 1, 3, 2])
    2.5
    >>> median([7])
    7
    """
    s = sorted(values)
    mid = len(s) // 2
    return s[mid] if len(s) % 2 else (s[mid - 1] + s[mid]) / 2

import doctest
print(doctest.testmod())

def avg_positive(nums):
    positives = [n for n in nums if n > 0]
    return sum(positives) / len(positives) if positives else 0.0

print(avg_positive([4, -2, 6]))    # 5.0 (the buggy version gave 8/3 = 2.67)
```
The bug: it divided by the count of **all** numbers, not only the positive ones, and it crashed on an empty list.
:::

## External resources

- **mypy cheat sheet**: [mypy.readthedocs.io/en/stable/cheat_sheet_py3.html](https://mypy.readthedocs.io/en/stable/cheat_sheet_py3.html).
- **pytest "Get Started"**: [docs.pytest.org](https://docs.pytest.org/en/stable/getting-started.html).
- **Brian Okken, "Python Testing with pytest"** (book) and the *Test & Code* podcast.
- **Logging HOWTO**: [docs.python.org/3/howto/logging.html](https://docs.python.org/3/howto/logging.html).
- **`pdb` docs**: [docs.python.org/3/library/pdb.html](https://docs.python.org/3/library/pdb.html).
