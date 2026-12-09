# Level 0 · Course Map, Setup & Your First Program

> **Key idea:** Python is a language you can **talk to**. Type an expression, get an answer, immediately. This course uses that: every level has small programs to run, practice exercises with solutions, and a quiz. By the end you'll write real programs (files, classes, tests) and solve interview problems in idiomatic Python.

**Goals of this level**
- Know what the course covers and how to study it.
- Install Python 3 and run code three ways: the interactive shell (REPL), a script file, and an editor.
- Write, run and modify your first program.
- Read an error message (a *traceback*) without panicking.

## 1. The course map

| Part | Levels | You'll be able to… |
|---|---|---|
| **I — Basics** | 0 Setup · 1 Values & variables · 2 Strings · 3 Conditions & loops · 4 Functions | write small programs that compute, decide and repeat |
| **II — Data structures** | 5 Lists & tuples · 6 Dicts & sets · 7 Comprehensions & iteration | organise data and process collections in one line |
| **III — Real programs** | 8 Errors · 9 Files & modules · 10 Classes · 11 The standard library | build multi-file programs that read/write data and recover from errors |
| **IV — Intermediate** | 12 Iterators & generators · 13 Decorators & context managers · 14 Type hints, testing & debugging · 15 Pythonic code & interviews · 16 Capstone projects | write clean, tested, idiomatic Python and use it in coding interviews |

**How to study each level** (about 2–4 hours per level):
1. Read a section, then **type the examples yourself**. Don't copy and paste; typing builds memory.
2. Change something and predict the output before you run it.
3. Do the **"Try it"** tasks inside the level, then the **Exercises** at the end. Only open a solution after a real attempt.
4. Take the **quiz**, and tick the **checkpoint** list. Mark the level as completed at the bottom of the page.

If you already program in C++, the Learn guide [Python for C++ Developers](#/learn/python) is a fast summary. This course goes slower and deeper.

## 2. Installing Python

You need **Python 3.10 or newer** (this course uses features like `match` and `int | None` type hints).

| System | How |
|---|---|
| **Windows** | Install from [python.org/downloads](https://www.python.org/downloads/). On the first screen tick **"Add python.exe to PATH"**. Then use `py` or `python` in a terminal. |
| **macOS** | Install from python.org, or with Homebrew: `brew install python`. Use `python3`. |
| **Linux** | Usually installed. Check with `python3 --version`; otherwise `sudo apt install python3 python3-venv` (Debian/Ubuntu). |
| **iPhone / iPad** | Apps like *Pythonista* or *Juno*, or an online interpreter. |
| **No install** | Online: [python.org/shell](https://www.python.org/shell/), [Replit](https://replit.com), [Google Colab](https://colab.research.google.com) (notebooks). |

Check it works in a terminal:

```sh
python3 --version      # Windows: py --version
```

**An editor:** [VS Code](https://code.visualstudio.com) with the *Python* extension is a good free choice (run a file with ▶, debugger, linting). PyCharm Community is another.

## 3. Three ways to run Python

**1. The REPL** (Read–Eval–Print Loop). Type `python3` in a terminal. The `>>>` prompt evaluates each line and prints the result. Exit with `exit()` or Ctrl+D (Ctrl+Z then Enter on Windows).

```text
>>> 2 + 3 * 4
14
>>> "ha" * 3
'hahaha'
>>> len("hello")
5
```

The REPL is your calculator and experiment lab: whenever you wonder "what does this do?", try it there.

**2. A script.** Save code in a file ending in `.py` and run it:

```sh
python3 hello.py
```

**3. In an editor or notebook.** VS Code runs the current file; Jupyter/Colab notebooks run code in cells and keep variables between them (popular for data science).

In a script, values are **not** printed automatically. Use `print()`.

## 4. Your first program

```python
# hello.py: everything after # on a line is a comment
name = "Ada"
year = 2026
print("Hello,", name)
print(f"In {year}, {name} is learning Python.")
print("2 to the power 10 is", 2 ** 10)
```

Output:

```text
Hello, Ada
In 2026, Ada is learning Python.
2 to the power 10 is 1024
```

Things to notice:
- No semicolons, no `main()` needed, no type declarations: the file runs top to bottom.
- `print` takes any number of values and puts a space between them.
- `f"..."` is an **f-string**: expressions inside `{}` are evaluated and inserted (Level 1).

**Try it:** change the name and year, and add a line that prints how many letters are in the name with `len(name)`.

## 5. Indentation is syntax

Python uses **indentation** (4 spaces by convention) instead of `{ }` to group code into blocks:

```python
temperature = 31
if temperature > 30:
    print("It's hot")        # inside the if
    print("Drink water")     # still inside
print("Done")                # back outside: always runs
```

Mixing tabs and spaces, or indenting by accident, causes an `IndentationError`. Configure your editor to insert 4 spaces when you press Tab (VS Code does by default for Python).

## 6. Reading errors (tracebacks)

Errors are information, not failure. Python prints a **traceback**: read it from the **bottom up**.

```text
Traceback (most recent call last):
  File "hello.py", line 3, in <module>
    print("Total: " + 5)
          ~~~~~~~~~~^~~
TypeError: can only concatenate str (not "int") to str
```

- The **last line** says *what* went wrong: the error type (`TypeError`) and a message.
- The lines above say *where*: file, line number, and the code.
- Fix here: `print("Total: " + str(5))` or, better, `print(f"Total: {5}")`.

| Error | Usually means |
|---|---|
| `SyntaxError` | a typo the parser can't understand: missing `:`, unclosed bracket or quote |
| `IndentationError` | inconsistent indentation |
| `NameError` | a variable or function name that doesn't exist (often a typo) |
| `TypeError` | an operation on the wrong kind of value (`"a" + 1`) |
| `ValueError` | the right type but a bad value (`int("abc")`) |
| `IndexError` / `KeyError` | a list index or dictionary key that isn't there |

## 7. Getting help

```python
help(len)               # documentation for a function (q to quit in a terminal)
print(dir("text"))      # every attribute and method of a string
print(type(3.5))        # <class 'float'>
```

The official docs at [docs.python.org](https://docs.python.org/3/) are excellent: the *Tutorial* and the *Library Reference* are the two you'll use most.

## Common mistakes

| Mistake | Fix |
|---|---|
| Typing `python3 hello.py` *inside* the `>>>` REPL | run it in the terminal; the REPL only takes Python code |
| `print "hi"` (Python 2 syntax) | `print("hi")` |
| Missing `:` after `if`, `for`, `def` | every block header ends in a colon |
| Naming your file `random.py` or `math.py` | it hides the standard module with the same name; pick another name |
| Ignoring the last line of a traceback | read the bottom line first |

:::quiz Getting started
? What does Python use to mark which lines belong inside an `if`?
- [x] indentation
- [ ] curly braces { }
- [ ] the keyword end
> Blocks are defined by consistent indentation, conventionally 4 spaces.

? In a script file (not the REPL), how do you display a value?
- [ ] just write the expression on its own line
- [ ] echo value
- [x] print(value)
> Only the REPL prints expression results automatically.

? A traceback ends with `NameError: name 'totl' is not defined`. The most likely cause?
- [x] a typo in a variable name
- [ ] a missing import of the math module
- [ ] the program ran out of memory
> NameError means Python has never seen that name.

? Where should you start reading a traceback?
- [x] the last line, which names the error
- [ ] the first line
- [ ] the middle
> The bottom line has the error type and message; the lines above show where.
:::

## Checkpoint

- [ ] I can open the REPL, evaluate expressions and exit.
- [ ] I can save and run a `.py` file.
- [ ] I can explain what indentation does in Python.
- [ ] I can read a traceback and find the error type and line number.

## Exercises

1. Write `about_me.py` that prints your name, your favourite food, and the number of characters in your favourite food (use `len`).
2. In the REPL, compute: 7 divided by 2, 7 integer-divided by 2 (`//`), the remainder of 7 divided by 2 (`%`), and 2 to the power 100. What do you notice about the size of the last number?
3. Make each of these errors on purpose and read the traceback: a `SyntaxError` (remove a closing quote), a `NameError`, and a `TypeError`.

:::details Show solution
1.
```python
name = "Ada"
food = "lasagne"
print("My name is", name)
print("My favourite food is", food)
print("That word has", len(food), "letters")
```
2. `7 / 2` is `3.5` (true division always gives a float), `7 // 2` is `3`, `7 % 2` is `1`, and `2 ** 100` is `1267650600228229401496703205376`. Python integers have **no fixed size**: they grow as big as memory allows, unlike C++'s `int`.
3. For example `print("hi)` → `SyntaxError: unterminated string literal`; `print(nmae)` → `NameError: name 'nmae' is not defined`; `"3" + 4` → `TypeError: can only concatenate str (not "int") to str`.
:::

## External resources

- **The official Python Tutorial**, sections 1–3: [docs.python.org/3/tutorial](https://docs.python.org/3/tutorial/).
- **Automate the Boring Stuff with Python** (Al Sweigart), free online, chapters 0–1: friendly and practical.
- **Python for Everybody** (Dr. Chuck Severance): free book and videos at [py4e.com](https://www.py4e.com).
- **VS Code: Getting started with Python**: [code.visualstudio.com/docs/python/python-tutorial](https://code.visualstudio.com/docs/python/python-tutorial).
