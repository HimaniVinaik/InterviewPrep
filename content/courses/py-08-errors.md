# Level 8 · Errors & Exceptions

> **Key idea:** when something goes wrong, Python **raises an exception** that travels up the call stack until some code **catches** it with `try/except`, or the program stops with a traceback. Good programs catch **specific** exceptions where they can do something useful (retry, use a default, show a clear message) and let the rest propagate. "Easier to ask forgiveness than permission" (EAFP) is the Pythonic style.

**Goals of this level**
- Catch exceptions with `try` / `except` / `else` / `finally`.
- Raise exceptions with clear messages, and define your own exception classes.
- Know the common built-in exceptions and the exception hierarchy.
- Choose between EAFP and "look before you leap", and avoid bare `except:`.

## 1. try / except

```python
def parse_age(text):
    try:
        age = int(text)
    except ValueError:
        print(f"{text!r} is not a whole number")
        return None
    return age

print(parse_age("42"), parse_age("forty"))
```

The code in `try` runs; if a `ValueError` happens, Python jumps to the matching `except` block. Other exception types are **not** caught and keep travelling up.

## 2. Several handlers, else and finally

```python
def safe_divide(a, b):
    try:
        result = a / b
    except ZeroDivisionError:
        print("cannot divide by zero")
        return None
    except TypeError as e:                 # `as e` gives you the exception object
        print("bad types:", e)
        return None
    else:                                  # runs only if no exception happened
        print("ok")
        return result
    finally:                               # ALWAYS runs: success, error or return
        print("done")

print(safe_divide(10, 4))
print(safe_divide(1, 0))
print(safe_divide("a", 2))
```

- Catch several types in one handler: `except (KeyError, IndexError):`.
- Put only the code that can fail in `try`; the follow-on work goes in `else`, so you don't accidentally catch its errors too.
- `finally` is for cleanup (closing files, releasing locks). A `with` block (Level 9) usually does that more neatly.

## 3. The exception hierarchy

All normal exceptions inherit from `Exception`. Catching a parent catches its children too:

```text
BaseException
 ├── KeyboardInterrupt, SystemExit      (don't catch these by accident)
 └── Exception
      ├── ArithmeticError → ZeroDivisionError, OverflowError
      ├── LookupError     → IndexError, KeyError
      ├── ValueError, TypeError, AttributeError, NameError
      ├── OSError         → FileNotFoundError, PermissionError, TimeoutError
      ├── RuntimeError    → RecursionError, NotImplementedError
      └── StopIteration, AssertionError, ImportError → ModuleNotFoundError …
```

```python
data = {"a": [1, 2]}
for key, idx in [("a", 5), ("b", 0)]:
    try:
        print(data[key][idx])
    except LookupError as e:               # catches both IndexError and KeyError
        print(type(e).__name__, e)
```

**Never write a bare `except:`** (or `except Exception:` with `pass`) around large blocks. It hides typos (`NameError`) and makes even Ctrl+C hard to use. If you must catch everything at the top level of a program, log the error and the traceback.

## 4. Raising exceptions

```python
def withdraw(balance, amount):
    if amount <= 0:
        raise ValueError(f"amount must be positive, got {amount}")
    if amount > balance:
        raise ValueError(f"insufficient funds: balance {balance}, requested {amount}")
    return balance - amount

for amt in (30, -5, 500):
    try:
        print(withdraw(100, amt))
    except ValueError as e:
        print("error:", e)
```

Raise early with a message that says what was wrong and what the value was. Use the most fitting built-in type: `ValueError` (bad value), `TypeError` (wrong type), `KeyError`/`IndexError` (missing item), `NotImplementedError` (a subclass must override this).

Inside an `except` block, a bare `raise` re-raises the current exception (after logging, for example). `raise NewError(...) from e` wraps it while keeping the original as the cause.

## 5. Custom exceptions

```python
class InventoryError(Exception):
    """Base class for inventory problems."""

class OutOfStock(InventoryError):
    def __init__(self, item, requested, available):
        super().__init__(f"{item}: requested {requested}, only {available} left")
        self.item = item
        self.available = available

stock = {"widget": 3}

def take(item, n):
    have = stock.get(item, 0)
    if n > have:
        raise OutOfStock(item, n, have)
    stock[item] = have - n

try:
    take("widget", 2)
    take("widget", 5)
except OutOfStock as e:
    print("sorry:", e, "| available:", e.available)
except InventoryError:
    print("some other inventory problem")
```

A small hierarchy (one base class for your module, specific subclasses) lets callers catch broadly or narrowly.

## 6. EAFP vs LBYL

- **LBYL**, "look before you leap": check first. `if key in d: value = d[key]`
- **EAFP**, "easier to ask forgiveness than permission": try it and handle failure.

```python
import os
config = {"port": "8080"}

# LBYL
port = int(config["port"]) if "port" in config and config["port"].isdigit() else 80

# EAFP: clearer when there are several ways to fail
try:
    port = int(config["port"])
except (KeyError, ValueError):
    port = 80
print(port)

# For files EAFP is also safer: the file can disappear between the check and the open
try:
    with open("does-not-exist.txt") as f:
        text = f.read()
except FileNotFoundError:
    text = ""
print(repr(text), os.path.exists("does-not-exist.txt"))
```

Both are fine; EAFP is idiomatic when failure is rare or checks would be complicated.

## 7. assert: catching your own bugs

```python
def mean(values):
    assert len(values) > 0, "mean() of empty list"
    return sum(values) / len(values)

print(mean([1, 2, 3]))
try:
    mean([])
except AssertionError as e:
    print("bug:", e)
```

`assert` documents assumptions and catches programming errors. It is **not** for validating user input: assertions are skipped when Python runs with `-O`.

## Common mistakes

| Mistake | Fix |
|---|---|
| Bare `except:` / `except Exception: pass` | catch the specific exceptions you expect |
| A huge `try` block | wrap only the line(s) that can fail; use `else` for the rest |
| Catching an error and silently continuing | at least log it, or re-raise |
| `raise "error"` | raise an exception object: `raise ValueError("...")` |
| Using `assert` to validate input | `if bad: raise ValueError(...)` |
| Vague messages ("invalid input") | include the offending value and what was expected |

:::quiz Exceptions
? When does the `else` block of a try statement run?
- [x] when the try block raised no exception
- [ ] when an exception was caught
- [ ] always, like finally
> else runs only on success; finally runs in every case.

? `except LookupError:` will catch which of these?
- [ ] ValueError
- [x] both KeyError and IndexError
- [ ] ZeroDivisionError
> KeyError and IndexError both inherit from LookupError.

? Why is a bare `except:` a bad idea?
- [ ] it is a syntax error
- [ ] it only catches KeyboardInterrupt
- [x] it hides unexpected bugs, like typos, and even Ctrl+C
> Catch only the exceptions you know how to handle.

? Which exception type fits `int("abc")`?
- [ ] TypeError
- [x] ValueError
- [ ] KeyError
> The type (str) is acceptable but the value can't be converted.
:::

## Checkpoint

- [ ] I can write try/except/else/finally and catch specific exceptions.
- [ ] I can raise exceptions with helpful messages and define custom ones.
- [ ] I know the main built-in exceptions and that catching a parent catches its children.
- [ ] I can explain EAFP and why bare `except:` is dangerous.

## Exercises

1. **Robust average:** `average(strings)` converts each string to float, skips (and counts) the ones that fail, and returns `(mean, skipped)`. `["1", "x", "3", ""]` → `(2.0, 2)`.
2. **Safe lookup chain:** `deep_get(d, "a.b.c", default=None)` walks nested dicts and returns the default if any key is missing or a value isn't a dict.
3. **Validation:** write `make_user(name, age)` that raises `TypeError` if `name` isn't a str and `ValueError` if `age` is outside 0–150, with clear messages. Test both.
4. **Retry:** `retry(func, attempts=3)` calls `func()` and retries on `ConnectionError`, re-raising the last error if all attempts fail. Test with a function that fails twice and then succeeds.

:::details Show solution
```python
def average(strings):
    total, count, skipped = 0.0, 0, 0
    for s in strings:
        try:
            total += float(s)
            count += 1
        except ValueError:
            skipped += 1
    return (total / count if count else None), skipped

print(average(["1", "x", "3", ""]))        # (2.0, 2)

def deep_get(d, path, default=None):
    cur = d
    for key in path.split("."):
        try:
            cur = cur[key]
        except (KeyError, TypeError):
            return default
    return cur

cfg = {"a": {"b": {"c": 42}}, "x": 5}
print(deep_get(cfg, "a.b.c"), deep_get(cfg, "a.z"), deep_get(cfg, "x.y", "none"))

def make_user(name, age):
    if not isinstance(name, str):
        raise TypeError(f"name must be a str, got {type(name).__name__}")
    if not 0 <= age <= 150:
        raise ValueError(f"age must be between 0 and 150, got {age}")
    return {"name": name, "age": age}

for args in [("Ana", 30), (42, 30), ("Ben", 200)]:
    try:
        print(make_user(*args))
    except (TypeError, ValueError) as e:
        print(type(e).__name__, "-", e)

def retry(func, attempts=3):
    for i in range(attempts):
        try:
            return func()
        except ConnectionError as e:
            print(f"attempt {i + 1} failed: {e}")
            if i == attempts - 1:
                raise

calls = {"n": 0}
def flaky():
    calls["n"] += 1
    if calls["n"] < 3:
        raise ConnectionError("timeout")
    return "connected"

print(retry(flaky))
```
:::

## External resources

- **Python Tutorial §8, Errors and Exceptions**: [docs.python.org/3/tutorial/errors.html](https://docs.python.org/3/tutorial/errors.html).
- **Built-in Exceptions** (with the full hierarchy): [docs.python.org/3/library/exceptions.html](https://docs.python.org/3/library/exceptions.html).
- **Real Python: "Python Exceptions: An Introduction"**.
- **Glossary: EAFP and LBYL**: [docs.python.org/3/glossary.html#term-EAFP](https://docs.python.org/3/glossary.html#term-EAFP).
