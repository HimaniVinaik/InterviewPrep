# Level 1 · Values, Variables & Types

> **Key idea:** every value in Python is an **object** with a **type** (int, float, str, bool, None, …). A variable is just a **name** that refers to an object. Names don't have types; the objects do. That's why the same name can refer to a number now and a string later.

**Goals of this level**
- Use the core types: `int`, `float`, `str`, `bool`, `None`.
- Do arithmetic, including `//`, `%`, `**`, and know where floats surprise you.
- Convert between types, read input with `input()`, and format output with f-strings.
- Understand names, assignment and the difference between `==` and `is`.

## 1. Numbers

```python
print(7 + 2, 7 - 2, 7 * 2)   # 9 5 14
print(7 / 2)                 # 3.5  true division: always a float
print(7 // 2, -7 // 2)       # 3 -4 floor division rounds DOWN (towards -infinity)
print(7 % 2, -7 % 2)         # 1 1  remainder has the sign of the divisor
print(2 ** 10, 2 ** 0.5)     # 1024 1.4142135623730951
print(10 ** 30)              # ints never overflow
print(1_000_000 + 1)         # underscores make big numbers readable
```

| Operator | Meaning | Example |
|---|---|---|
| `/` | true division | `7 / 2 == 3.5` |
| `//` | floor division | `7 // 2 == 3`, `-7 // 2 == -4` |
| `%` | modulo | `7 % 3 == 1` |
| `**` | power | `3 ** 2 == 9` |
| `abs`, `round`, `min`, `max` | built-ins | `round(2.675, 2) == 2.67` (!) |

**C++ programmers:** `-7 // 2` is −4 in Python but `-7 / 2` is −3 in C++. Python floors; C++ truncates.

### Floats are approximations

```python
print(0.1 + 0.2)             # 0.30000000000000004
print(0.1 + 0.2 == 0.3)      # False
import math
print(math.isclose(0.1 + 0.2, 0.3))   # True: compare floats with a tolerance
print(round(3.14159, 2), int(3.99), math.floor(-2.5), math.ceil(2.1))
```

Floats are binary fractions, so most decimals (like 0.1) can't be stored exactly. Never compare floats with `==`; use `math.isclose`. For money, use integers (cents) or the `decimal` module.

## 2. Variables and assignment

```python
count = 3            # create the name count, refer it to the int 3
count = count + 1    # rebind it to 4
count += 1           # shorthand: now 5
x, y = 10, 20        # multiple assignment
x, y = y, x          # swap without a temporary
a = b = 0            # both names refer to 0
print(count, x, y, a, b)
```

Rules for names: letters, digits and `_`, not starting with a digit, case-sensitive. Style (PEP 8): `snake_case` for variables and functions, `UPPER_CASE` for constants, `PascalCase` for classes.

**Names refer to objects.** Assignment never copies an object; it makes another name refer to the same object. With numbers and strings this never matters because they can't change (they're **immutable**). With lists it matters a lot (Level 5).

## 3. Types and conversions

```python
print(type(42), type(4.2), type("42"), type(True), type(None))
print(int("42") + 1)          # 43
print(float("3.5") * 2)       # 7.0
print(str(42) + "!")          # 42!
print(int(3.99), int(-3.99))  # 3 -3  int() truncates towards zero
print(bool(0), bool(""), bool("0"), bool([]), bool(-1))   # False False True False True
```

**Truthiness:** in an `if`, these count as false: `False`, `None`, `0`, `0.0`, `""`, and empty containers (`[]`, `{}`, `set()`). Everything else is true, including the string `"0"`.

`int("3.5")` is a `ValueError`. Convert in two steps: `int(float("3.5"))`.

## 4. Booleans and None

```python
is_adult = 20 >= 18
print(is_adult, not is_adult)
print(True and False, True or False)
print(3 < 5 < 10)            # comparisons chain: 3 < 5 and 5 < 10
result = None                # "no value yet"
print(result is None)        # use `is` to test for None
```

`and` / `or` **short-circuit** and return one of their operands: `name = user_input or "guest"` uses `"guest"` when `user_input` is empty.

## 5. Input and output

```python
# no-test (waits for keyboard input)
name = input("What's your name? ")       # always returns a str
age = int(input("How old are you? "))    # convert it yourself
print(f"Hi {name}, next year you'll be {age + 1}.")
```

### f-strings: formatting output

```python
price = 1234.5678
item = "laptop"
print(f"{item} costs ${price:.2f}")       # 2 decimal places
print(f"{price:,.2f}")                    # thousands separator: 1,234.57
print(f"[{item:>10}] [{item:<10}] [{item:^10}]")   # right, left, centre in width 10
print(f"{42:05d} {255:x} {255:b} {0.25:.0%}")      # zero-pad, hex, binary, percent
print(f"{price = }")                      # debugging: prints the expression too
```

Output:

```text
laptop costs $1234.57
1,234.57
[    laptop] [laptop    ] [  laptop  ]
00042 ff 11111111 25%
price = 1234.5678
```

`print` options: `print(a, b, sep=", ")` changes the separator, and `print("x", end="")` stops the newline.

## 6. `==` versus `is`

- `==` compares **values**: are these equal?
- `is` compares **identity**: are these the *same object*?

Use `is` only for `None` (and `True`/`False` singletons in rare cases). For everything else use `==`.

```python
a = [1, 2]
b = [1, 2]
c = a
print(a == b, a is b, a is c)   # True False True
```

## Common mistakes

| Mistake | Fix |
|---|---|
| `input()` result used as a number | convert: `int(input())` |
| `"Total: " + 5` | `f"Total: {5}"` or `str(5)` |
| `0.1 + 0.2 == 0.3` | `math.isclose(...)` |
| `if x == None` | `if x is None` |
| Using `l`, `O` or `I` as names | they look like 1 and 0; use descriptive names |
| Shadowing built-ins: `list = [1, 2]`, `str = "x"` | the built-in stops working in that scope; choose another name |

:::quiz Values and types
? What is `-7 // 2` in Python?
- [ ] -3
- [x] -4
- [ ] -3.5
> Floor division rounds towards negative infinity.

? Which value is truthy?
- [x] "0" (a string containing zero)
- [ ] 0
- [ ] "" (empty string)
> Only empty strings are falsy; "0" has one character.

? `x = input()` and the user types 5. What is `type(x)`?
- [x] str
- [ ] int
- [ ] float
> input() always returns a string; convert it with int() or float().

? What does `f"{3.14159:.2f}"` produce?
- [ ] 3.14159
- [ ] 3.1
- [x] 3.14
> .2f means fixed-point with 2 digits after the decimal point.
:::

## Checkpoint

- [ ] I know the five basic types and how to check a value's type.
- [ ] I can explain `/` vs `//` and why `0.1 + 0.2 != 0.3`.
- [ ] I can read numbers from `input()` and print formatted results with f-strings.
- [ ] I know when to use `is` (only for `None`) and when to use `==`.

## Exercises

1. **Temperature converter:** given `celsius = 37.5`, print the Fahrenheit value (F = C × 9/5 + 32) with one decimal place.
2. **Seconds to clock:** given `total = 7384` seconds, print it as `2:03:04` (hours, minutes, seconds, with 2-digit minutes and seconds). Use `//` and `%`.
3. **Receipt line:** print a 30-character line with the item name left-aligned and the price right-aligned with 2 decimals, e.g. `Coffee                    4.50`.
4. Predict, then check: `bool("False")`, `int(True) + int(True)`, `"5" * 3`, `5 * 3.0`, `10 / 5`.

:::details Show solution
1.
```python
celsius = 37.5
print(f"{celsius * 9 / 5 + 32:.1f}")   # 99.5
```
2.
```python
total = 7384
h = total // 3600
m = total % 3600 // 60
s = total % 60
print(f"{h}:{m:02d}:{s:02d}")          # 2:03:04
```
Alternatively `m, s = divmod(total, 60)` then `h, m = divmod(m, 60)`.
3.
```python
item, price = "Coffee", 4.5
print(f"{item:<20}{price:>10.2f}")
```
4. `True` (non-empty string), `2` (True is 1), `"555"`, `15.0` (int × float is float), `2.0` (`/` always gives a float).
:::

## External resources

- **Python Tutorial §3, An Informal Introduction**: [docs.python.org/3/tutorial/introduction.html](https://docs.python.org/3/tutorial/introduction.html).
- **Format Specification Mini-Language** (all the `:...` codes for f-strings): [docs.python.org/3/library/string.html#formatspec](https://docs.python.org/3/library/string.html#formatspec).
- **"Floating Point Arithmetic: Issues and Limitations"**: [docs.python.org/3/tutorial/floatingpoint.html](https://docs.python.org/3/tutorial/floatingpoint.html).
- **Ned Batchelder, "Facts and myths about Python names and values"** (PyCon talk and article): the best explanation of how names work.
