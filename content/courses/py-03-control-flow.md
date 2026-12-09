# Level 3 · Conditions & Loops

> **Key idea:** programs become interesting when they **decide** (`if`) and **repeat** (`for`, `while`). Python's `for` loop iterates over the *items* of any collection directly, with no index bookkeeping, and helpers like `range`, `enumerate` and `zip` cover the cases where you do need numbers or pairs.

**Goals of this level**
- Write `if` / `elif` / `else` chains and use comparison and logical operators.
- Loop with `for` over ranges and collections, and with `while` until a condition changes.
- Control loops with `break`, `continue`, and the loop `else` clause.
- Use `enumerate` and `zip`, and know the `match` statement exists.

## 1. if / elif / else

```python
def grade(score):
    if score >= 90:
        return "A"
    elif score >= 80:          # only checked if the first test failed
        return "B"
    elif score >= 70:
        return "C"
    else:
        return "F"

for s in (95, 85, 72, 40):
    print(s, grade(s))
```

- Comparisons: `==  !=  <  <=  >  >=`, and they chain: `0 <= x < 10`.
- Logic: `and`, `or`, `not` (words, not `&& || !`).
- Membership: `x in collection`, `x not in collection`.
- **Conditional expression** (ternary): `label = "even" if n % 2 == 0 else "odd"`.

```python
age, member = 17, True
if age >= 18 or member:
    print("allowed")
if not (0 <= age < 120):
    print("suspicious age")
status = "adult" if age >= 18 else "minor"
print(status)
```

## 2. for loops and range

```python
for i in range(5):            # 0 1 2 3 4
    print(i, end=" ")
print()
for i in range(2, 11, 3):     # start 2, stop before 11, step 3: 2 5 8
    print(i, end=" ")
print()
for i in range(5, 0, -1):     # countdown 5 4 3 2 1
    print(i, end=" ")
print()
for fruit in ["apple", "kiwi", "fig"]:   # loop over items directly
    print(fruit.upper())
```

`range(stop)`, `range(start, stop)`, `range(start, stop, step)`: the stop is **excluded**, just like slices. A `range` doesn't build a list; it produces numbers on demand, so `range(10**9)` costs no memory.

**Don't write C-style index loops** when you only need the items: `for x in items:` beats `for i in range(len(items)): x = items[i]`.

## 3. enumerate and zip

```python
colors = ["red", "green", "blue"]
for i, c in enumerate(colors):            # index + item
    print(i, c)
for i, c in enumerate(colors, start=1):   # count from 1
    print(f"{i}. {c}")

names = ["Ana", "Ben", "Cy"]
scores = [88, 92, 79]
for name, score in zip(names, scores):    # walk two lists in parallel
    print(f"{name}: {score}")
```

`zip` stops at the shortest input. Use `zip(a, b, strict=True)` (Python 3.10+) to get an error if the lengths differ.

## 4. while loops

Use `while` when you don't know in advance how many iterations you need:

```python
n = 27
steps = 0
while n != 1:                 # the Collatz sequence
    n = n // 2 if n % 2 == 0 else 3 * n + 1
    steps += 1
print("steps:", steps)        # 111

balance, years = 1000.0, 0
while balance < 2000:
    balance *= 1.07
    years += 1
print(f"doubles after {years} years: {balance:.2f}")
```

Make sure something in the body moves the condition towards false, or the loop never ends (press **Ctrl+C** to stop a runaway program).

## 5. break, continue and loop-else

```python
for n in [3, 8, -1, 5]:
    if n < 0:
        print("negative found, stopping")
        break                 # leave the loop now
    if n % 2 == 0:
        continue              # skip the rest of this iteration
    print("odd:", n)

def is_prime(n):
    if n < 2:
        return False
    for d in range(2, int(n ** 0.5) + 1):
        if n % d == 0:
            break
    else:                     # runs only if the loop did NOT break
        return True
    return False

print([n for n in range(20) if is_prime(n)])
```

The `for … else` reads as "for … if no break". It's handy for searches, but many people find it surprising. A flag variable or an early `return` is often clearer.

A common pattern for input validation:

```python
# no-test (reads from the keyboard)
while True:
    text = input("Enter a number 1-10: ")
    if text.isdigit() and 1 <= int(text) <= 10:
        break
    print("Try again.")
print("Thanks!")
```

## 6. Nested loops

```python
for row in range(1, 4):
    line = ""
    for col in range(1, 4):
        line += f"{row * col:4}"
    print(line)
```

`break` only exits the **innermost** loop. To stop everything, put the loops in a function and `return`.

## 7. match (structural pattern matching, 3.10+)

`match` compares a value against patterns. It's more than a switch: it can unpack sequences and objects.

```python
def describe(command):
    match command.split():
        case ["go", direction]:
            return f"moving {direction}"
        case ["pick", "up", item]:
            return f"picked up {item}"
        case ["quit" | "exit"]:
            return "bye"
        case _:
            return "unknown command"

for c in ["go north", "pick up lamp", "exit", "dance"]:
    print(describe(c))
```

For simple value checks an `if/elif` chain or a dictionary is still the norm.

## Common mistakes

| Mistake | Fix |
|---|---|
| `if x = 5:` | comparison is `==` |
| `if x == 1 or 2:` (always true) | `if x == 1 or x == 2:` or `if x in (1, 2):` |
| Modifying a list while looping over it | loop over a copy (`for x in items[:]`) or build a new list |
| `range(1, 10)` expected to include 10 | the stop is excluded: `range(1, 11)` |
| Infinite `while` loop | make sure the body changes the condition |
| `for i in range(len(a)):` just to read `a[i]` | `for x in a:` or `enumerate(a)` |

:::quiz Conditions and loops
? What does `list(range(2, 10, 3))` produce?
- [x] [2, 5, 8]
- [ ] [2, 5, 8, 11]
- [ ] [3, 6, 9]
> Start at 2, step by 3, stop before 10.

? `if x == 1 or 2:` behaves like…
- [ ] x is 1 or x is 2
- [x] always true, because the non-empty value 2 is truthy
- [ ] a syntax error
> It parses as (x == 1) or (2). Write `x in (1, 2)`.

? When does the `else` of a `for` loop run?
- [ ] when the loop body raises an error
- [ ] on every iteration
- [x] when the loop finishes without hitting break
> Think "for … if no break".

? What does `zip([1, 2, 3], "ab")` yield?
- [x] (1, 'a'), (2, 'b')
- [ ] (1, 'a'), (2, 'b'), (3, None)
- [ ] an error, because the lengths differ
> zip stops at the shortest input (unless strict=True).
:::

## Checkpoint

- [ ] I can write if/elif/else chains and chained comparisons.
- [ ] I use `for x in items`, `enumerate` and `zip` instead of manual indices.
- [ ] I know when a `while` loop is the right choice and how to avoid infinite loops.
- [ ] I can use `break` and `continue`, and explain loop-else.

## Exercises

1. **FizzBuzz:** print 1 to 20; multiples of 3 print "Fizz", of 5 "Buzz", of both "FizzBuzz".
2. **Sum of digits:** with a `while` loop, sum the digits of 98765 (answer 35) without converting to a string.
3. **Guessing game logic:** given `secret = 37` and `guesses = [50, 25, 37, 40]`, print "too high"/"too low" for each guess and stop with "correct after N guesses" when found.
4. **Triangle:** for `n = 4` print a right-aligned triangle of `*` (row i has i stars, padded to width n).
5. **First repeated word** in `"it was the best of times it was the worst"` (answer `it`), using a `set` to remember words seen so far.

:::details Show solution
```python
for i in range(1, 21):
    if i % 15 == 0:
        print("FizzBuzz")
    elif i % 3 == 0:
        print("Fizz")
    elif i % 5 == 0:
        print("Buzz")
    else:
        print(i)

n, total = 98765, 0
while n > 0:
    total += n % 10
    n //= 10
print(total)                       # 35

secret, guesses = 37, [50, 25, 37, 40]
for count, g in enumerate(guesses, start=1):
    if g > secret:
        print(g, "too high")
    elif g < secret:
        print(g, "too low")
    else:
        print(f"correct after {count} guesses")
        break

n = 4
for i in range(1, n + 1):
    print(("*" * i).rjust(n))

seen = set()
for w in "it was the best of times it was the worst".split():
    if w in seen:
        print("first repeat:", w)
        break
    seen.add(w)
```
FizzBuzz checks 15 first: with the 3 check first, 15 would print "Fizz".
:::

## External resources

- **Python Tutorial §4.1–4.6, More Control Flow Tools**: [docs.python.org/3/tutorial/controlflow.html](https://docs.python.org/3/tutorial/controlflow.html).
- **PEP 636, Structural Pattern Matching: Tutorial**: [peps.python.org/pep-0636](https://peps.python.org/pep-0636/).
- **Automate the Boring Stuff**, chapter 2 "Flow Control".
- **Practice:** the *Basic* and *Loops* sets on [exercism.org/tracks/python](https://exercism.org/tracks/python) or [codingbat.com/python](https://codingbat.com/python).
