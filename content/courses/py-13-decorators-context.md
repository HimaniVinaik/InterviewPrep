# Level 13 · Closures, Decorators & Context Managers

> **Key idea:** functions in Python are objects, so a function can **create and return** another function. An inner function that remembers variables from its enclosing function is a **closure**. A **decorator** is a function that takes a function and returns an improved version (timing, logging, caching, access checks) applied with `@name`. A **context manager** (`with`) wraps a block with guaranteed setup and cleanup. You've used all three already (`@cache`, `@property`, `with open`); now you'll write your own.

**Goals of this level**
- Write closures and use `nonlocal` to update enclosed state.
- Write decorators, with and without arguments, using `functools.wraps`.
- Write context managers as classes (`__enter__`/`__exit__`) and with `@contextmanager`.
- Recognise where these patterns appear in real libraries.

## 1. Closures

```python
def make_multiplier(factor):
    def multiply(x):
        return x * factor        # `factor` is remembered from the enclosing call
    return multiply

double = make_multiplier(2)
triple = make_multiplier(3)
print(double(5), triple(5), [f(10) for f in (double, triple)])

def make_counter():
    count = 0
    def increment():
        nonlocal count           # rebind the enclosing variable, not create a local
        count += 1
        return count
    return increment

c1, c2 = make_counter(), make_counter()
print(c1(), c1(), c1(), c2())    # 1 2 3 1: each closure has its own count
```

Without `nonlocal`, `count += 1` would raise `UnboundLocalError` (the same rule as `global` in Level 4).

### The late-binding gotcha

```python
funcs = [lambda: i for i in range(3)]
print([f() for f in funcs])            # [2, 2, 2]: each lambda looks up i when CALLED
funcs = [lambda i=i: i for i in range(3)]
print([f() for f in funcs])            # [0, 1, 2]: default argument captures the value now
```

## 2. Your first decorator

```python
import functools
import time

def timed(func):
    @functools.wraps(func)                 # keep func's name and docstring
    def wrapper(*args, **kwargs):          # accept any arguments
        start = time.perf_counter()
        result = func(*args, **kwargs)     # call the original
        elapsed = time.perf_counter() - start
        print(f"{func.__name__} took {elapsed * 1000:.1f} ms")
        return result
    return wrapper

@timed                                     # same as: slow_sum = timed(slow_sum)
def slow_sum(n):
    """Add the numbers below n."""
    return sum(range(n))

print(slow_sum(1_000_000))
print(slow_sum.__name__, slow_sum.__doc__)
```

The anatomy of nearly every decorator:
1. An outer function receives `func`.
2. An inner `wrapper(*args, **kwargs)` does something before and/or after calling `func(*args, **kwargs)`, and **returns its result**.
3. The outer function returns `wrapper`.
4. `@functools.wraps(func)` copies the name and docstring so debugging and `help()` still work.

## 3. Useful decorators

```python
import functools

def log_calls(func):
    @functools.wraps(func)
    def wrapper(*args, **kwargs):
        parts = [repr(a) for a in args] + [f"{k}={v!r}" for k, v in kwargs.items()]
        result = func(*args, **kwargs)
        print(f"{func.__name__}({', '.join(parts)}) -> {result!r}")
        return result
    return wrapper

def memoize(func):
    cache = {}
    @functools.wraps(func)
    def wrapper(*args):
        if args not in cache:
            cache[args] = func(*args)
        return cache[args]
    return wrapper

@log_calls
def greet(name, punctuation="!"):
    return f"Hello, {name}{punctuation}"

@memoize
def paths(r, c):
    return 1 if r == 0 or c == 0 else paths(r - 1, c) + paths(r, c - 1)

greet("Ana")
greet("Ben", punctuation="?")
print(paths(14, 14))
```

`memoize` is a simplified `functools.cache`: a closure holding a dict.

## 4. Decorators with arguments

A decorator that takes arguments needs one more layer: a function that **returns a decorator**.

```python
import functools

def retry(times=3, exceptions=(Exception,)):
    def decorator(func):
        @functools.wraps(func)
        def wrapper(*args, **kwargs):
            for attempt in range(1, times + 1):
                try:
                    return func(*args, **kwargs)
                except exceptions as e:
                    print(f"attempt {attempt} failed: {e}")
                    if attempt == times:
                        raise
        return wrapper
    return decorator

attempts = {"n": 0}

@retry(times=4, exceptions=(ConnectionError,))     # retry(...) runs first, returning the decorator
def fetch():
    attempts["n"] += 1
    if attempts["n"] < 3:
        raise ConnectionError("network down")
    return "data"

print(fetch())
```

Decorators stack: with `@a` above `@b` above `def f`, you get `f = a(b(f))`; the decorator nearest the function is applied first.

## 5. Context managers with a class

`with EXPR as x:` calls `EXPR.__enter__()` (its return value becomes `x`), runs the block, then **always** calls `__exit__`, even if the block raised.

```python
import time

class Timer:
    def __init__(self, label):
        self.label = label
    def __enter__(self):
        self.start = time.perf_counter()
        return self
    def __exit__(self, exc_type, exc, tb):
        self.elapsed = time.perf_counter() - self.start
        status = "failed" if exc_type else "ok"
        print(f"[{self.label}] {status} in {self.elapsed * 1000:.1f} ms")
        return False                      # False: don't swallow exceptions

with Timer("sum") as t:
    total = sum(range(500_000))
print(total, t.elapsed > 0)

try:
    with Timer("boom"):
        1 / 0
except ZeroDivisionError:
    print("the error still propagated")
```

If `__exit__` returns `True`, the exception is suppressed, which is rarely what you want.

## 6. Context managers with @contextmanager

`contextlib.contextmanager` turns a generator into a context manager: code before `yield` is setup, the yielded value is the `as` target, and code after `yield` is cleanup (put it in `finally` so it runs on errors too).

```python
from contextlib import contextmanager, suppress
import os

@contextmanager
def working_directory(path):
    old = os.getcwd()
    os.chdir(path)
    try:
        yield path
    finally:
        os.chdir(old)                    # always restore

@contextmanager
def tag(name):
    print(f"<{name}>")
    try:
        yield
    finally:
        print(f"</{name}>")

before = os.getcwd()
with working_directory("/"):
    print("inside:", os.getcwd())
print("restored:", os.getcwd() == before)

with tag("ul"):
    with tag("li"):
        print("item")

with suppress(FileNotFoundError):        # a ready-made context manager: ignore one error type
    os.remove("no-such-file.tmp")
print("carried on")
```

Context managers are everywhere: files, locks (`with lock:`), database transactions, `tempfile.TemporaryDirectory()`, `unittest.mock.patch`, and decimal precision contexts. Several can share one `with`: `with open(a) as f, open(b, "w") as g:`.

## 7. Where you'll meet these

| Pattern | Real examples |
|---|---|
| decorators | `@property`, `@staticmethod`, `@dataclass`, `@functools.cache`, `@pytest.fixture`, `@app.route("/")` in Flask, `@torch.no_grad()` |
| context managers | `open`, `threading.Lock`, `tempfile.TemporaryDirectory`, `pytest.raises`, `torch.no_grad()` |
| closures | callbacks, factories, decorators themselves |

## Common mistakes

| Mistake | Fix |
|---|---|
| The wrapper forgets to `return func(...)` | the decorated function silently returns `None` |
| Forgetting `@functools.wraps` | names and docstrings become `wrapper` |
| `def wrapper():` with no `*args, **kwargs` | accept and forward all arguments |
| `@retry` without parentheses when it expects arguments | `@retry()` (or support both forms) |
| Cleanup after `yield` not in `finally` | wrap the `yield` in `try/finally` |
| Closures in a loop capturing the loop variable | bind it with a default argument |

:::quiz Decorators and context managers
? What is `@timed` above `def f(): ...` equivalent to?
- [ ] f = timed
- [x] f = timed(f)
- [ ] timed = f(timed)
> The decorator receives the function and its return value replaces it.

? Why use `functools.wraps(func)` inside a decorator?
- [ ] it makes the wrapper faster
- [x] it keeps the original function's name and docstring on the wrapper
- [ ] it's required for the decorator to work at all
> Without it, f.__name__ becomes 'wrapper', which hurts debugging and docs.

? In a class-based context manager, when does `__exit__` run?
- [ ] only if the block succeeds
- [ ] only if the block raises
- [x] always, when the with block ends for any reason
> That guarantee is the point of context managers.

? What does `nonlocal count` inside an inner function do?
- [x] lets the inner function rebind count from the enclosing function
- [ ] makes count a global variable
- [ ] copies count into a new local variable
> nonlocal targets the nearest enclosing function scope.
:::

## Checkpoint

- [ ] I can write a closure that keeps state with `nonlocal`.
- [ ] I can write a decorator with `functools.wraps` that forwards arguments and return values.
- [ ] I can write a decorator that takes arguments (three layers).
- [ ] I can write context managers both as a class and with `@contextmanager`.

## Exercises

1. **`call_limit(n)`:** a decorator factory that lets a function be called at most `n` times, then raises `RuntimeError`.
2. **`validate_positive`:** a decorator that raises `ValueError` if any positional numeric argument is negative.
3. **`temp_attr(obj, name, value)`:** a `@contextmanager` that sets an attribute for the duration of the block and restores the old value (or deletes it if there was none) afterwards.
4. **`Indenter`:** a class context manager so that nested `with ind:` blocks print with increasing indentation via `ind.print(text)`.

:::details Show solution
```python
import functools
from contextlib import contextmanager

def call_limit(n):
    def decorator(func):
        calls = 0
        @functools.wraps(func)
        def wrapper(*args, **kwargs):
            nonlocal calls
            if calls >= n:
                raise RuntimeError(f"{func.__name__} called more than {n} times")
            calls += 1
            return func(*args, **kwargs)
        return wrapper
    return decorator

@call_limit(2)
def ping():
    return "pong"

print(ping(), ping())
try:
    ping()
except RuntimeError as e:
    print(e)

def validate_positive(func):
    @functools.wraps(func)
    def wrapper(*args, **kwargs):
        for a in args:
            if isinstance(a, (int, float)) and a < 0:
                raise ValueError(f"{func.__name__}: negative argument {a}")
        return func(*args, **kwargs)
    return wrapper

@validate_positive
def area(w, h):
    return w * h

print(area(3, 4))
try:
    area(3, -1)
except ValueError as e:
    print(e)

_missing = object()

@contextmanager
def temp_attr(obj, name, value):
    old = getattr(obj, name, _missing)
    setattr(obj, name, value)
    try:
        yield obj
    finally:
        if old is _missing:
            delattr(obj, name)
        else:
            setattr(obj, name, old)

class Config:
    debug = False

cfg = Config()
with temp_attr(cfg, "debug", True):
    print("inside:", cfg.debug)
print("after:", cfg.debug, hasattr(cfg, "debug"))

class Indenter:
    def __init__(self):
        self.level = -1
    def __enter__(self):
        self.level += 1
        return self
    def __exit__(self, *exc):
        self.level -= 1
        return False
    def print(self, text):
        print("    " * self.level + text)

ind = Indenter()
with ind:
    ind.print("hi")
    with ind:
        ind.print("hello")
        with ind:
            ind.print("bonjour")
    ind.print("hey")
```
`_missing = object()` is a **sentinel**: a unique value that can't be confused with a real attribute value like `None`.
:::

## External resources

- **Real Python: "Primer on Python Decorators"**: long, thorough and example-driven.
- **`contextlib` docs**: [docs.python.org/3/library/contextlib.html](https://docs.python.org/3/library/contextlib.html).
- **PEP 318 (decorators)** and **PEP 343 (the with statement)**: the original design rationale.
- **Fluent Python**, chapters 9 (decorators and closures) and 18 (with statements).
