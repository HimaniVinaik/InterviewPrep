# Level 9 · Files, Modules & Packages

> **Key idea:** real programs read and write data and are split across several files. `with open(...)` handles files safely, `pathlib` handles paths, and the `csv` and `json` modules handle the two most common data formats. Each `.py` file is a **module** you can `import`, and the `if __name__ == "__main__":` guard lets a file be both an importable library and a runnable script.

**Goals of this level**
- Read and write text files with `with open(...)`, line by line or all at once.
- Use `pathlib.Path` to build paths, list directories and read and write files.
- Read and write CSV and JSON.
- Import modules, structure a small project, use `__name__ == "__main__"`, and manage packages with `venv` and `pip`.

## 1. Reading and writing text files

```python
# Write a file ("w" creates or overwrites; "a" appends)
with open("notes.txt", "w", encoding="utf-8") as f:
    f.write("first line\n")
    f.write("second line\n")
    print("third line", file=f)          # print can write to files too

# Read it all at once
with open("notes.txt", encoding="utf-8") as f:
    text = f.read()
print(repr(text))

# Read line by line (memory-friendly for big files)
with open("notes.txt", encoding="utf-8") as f:
    for number, line in enumerate(f, start=1):
        print(number, line.rstrip("\n"))   # each line keeps its newline

with open("notes.txt", "a", encoding="utf-8") as f:
    f.write("appended\n")
with open("notes.txt", encoding="utf-8") as f:
    print(f.read().splitlines())
```

- `with` closes the file automatically, even if an error happens. Always use it.
- Always pass `encoding="utf-8"` for text: the default differs between operating systems.
- Modes: `"r"` read (default), `"w"` write (truncates!), `"a"` append, `"x"` create (fails if the file exists). Add `"b"` for binary data (images, bytes).

## 2. pathlib: paths as objects

```python
from pathlib import Path

base = Path("demo_project")
data_dir = base / "data"                 # join paths with /
data_dir.mkdir(parents=True, exist_ok=True)
report = data_dir / "report.txt"
report.write_text("hello\nworld\n", encoding="utf-8")   # one-line write
print(report.read_text(encoding="utf-8").split())
print(report.name, report.stem, report.suffix, report.parent)
print(report.exists(), report.is_file(), data_dir.is_dir())
(data_dir / "b.csv").write_text("x\n", encoding="utf-8")
print(sorted(p.name for p in data_dir.iterdir()))
print(sorted(p.name for p in base.rglob("*.txt")))      # recursive search
print(Path.cwd().is_absolute(), Path.home().exists())
```

`pathlib` works the same on Windows, macOS and Linux, so prefer it to joining strings with `"/"`.

## 3. CSV

```python
import csv
from pathlib import Path

rows = [
    {"name": "Ana", "dept": "eng", "salary": 120},
    {"name": "Ben", "dept": "ops", "salary": 95},
    {"name": "Cy", "dept": "eng", "salary": 105},
]
path = Path("staff.csv")
with path.open("w", newline="", encoding="utf-8") as f:     # newline="" avoids blank lines on Windows
    writer = csv.DictWriter(f, fieldnames=["name", "dept", "salary"])
    writer.writeheader()
    writer.writerows(rows)

print(path.read_text(encoding="utf-8"))

totals = {}
with path.open(newline="", encoding="utf-8") as f:
    for row in csv.DictReader(f):                    # each row is a dict of STRINGS
        totals[row["dept"]] = totals.get(row["dept"], 0) + int(row["salary"])
print(totals)
```

Don't parse CSV with `line.split(",")`: real CSV has quoted fields that contain commas. The `csv` module handles that.

## 4. JSON

```python
import json

config = {"name": "robot", "speed": 1.5, "sensors": ["lidar", "imu"], "debug": False}
text = json.dumps(config, indent=2)          # Python -> JSON string
print(text)
back = json.loads(text)                      # JSON string -> Python
print(back == config, back["sensors"][0])

with open("config.json", "w", encoding="utf-8") as f:
    json.dump(config, f, indent=2)           # write to a file
with open("config.json", encoding="utf-8") as f:
    print(json.load(f)["speed"])             # read from a file
```

JSON ↔ Python: object ↔ dict, array ↔ list, string ↔ str, number ↔ int/float, true/false ↔ True/False, null ↔ None. Tuples become lists, and dict keys always become strings.

## 5. Modules and imports

Every `.py` file is a module. Suppose a project has two files:

```python
# no-test (two files shown together)
# geometry.py
import math

PI2 = 2 * math.pi

def circle_area(r):
    return math.pi * r * r

# main.py
import geometry                       # the whole module
from geometry import circle_area      # one name
import geometry as geo                # an alias

print(geometry.circle_area(2), circle_area(2), geo.PI2)
```

Import forms:
- `import math`, then `math.sqrt(2)`: clear about where names come from.
- `from math import sqrt, pi`: shorter for names you use often.
- `import numpy as np`: conventional aliases.
- Avoid `from module import *`: you can't tell where names came from, and it can overwrite your own.

Python finds modules in the current script's folder, the standard library, and installed packages (`sys.path` lists the places).

## 6. `if __name__ == "__main__":`

When a file is **run** directly, its `__name__` is `"__main__"`. When it is **imported**, `__name__` is the module's name. The guard lets a file be both:

```python
def celsius_to_f(c):
    return c * 9 / 5 + 32

def main():
    for c in (0, 37, 100):
        print(c, "->", celsius_to_f(c))

if __name__ == "__main__":     # runs when executed, not when imported
    main()
```

Put the program's top-level work in `main()` and call it from the guard. Other files (and tests) can then `import` your functions without triggering the program.

## 7. Packages, venv and pip

A **package** is a folder of modules (often with an `__init__.py`):

```text
myproject/
├── main.py
├── pyproject.toml          (project metadata, dependencies)
└── shapes/
    ├── __init__.py
    ├── circle.py
    └── square.py           →  from shapes.circle import area
```

Third-party packages come from **PyPI** and are installed with `pip`. Use a **virtual environment** per project so each project has its own package versions:

```sh
python3 -m venv .venv               # create once per project
source .venv/bin/activate           # Windows: .venv\Scripts\activate
python -m pip install requests      # install into this environment
python -m pip freeze > requirements.txt
python -m pip install -r requirements.txt   # recreate elsewhere
deactivate
```

Newer tools like **uv** and **Poetry** combine environments and dependency management, but `venv` + `pip` work everywhere.

## 8. Command-line arguments

```python
# no-test (reads sys.argv)
import sys
print(sys.argv)        # python3 greet.py Ana  ->  ['greet.py', 'Ana']

import argparse
parser = argparse.ArgumentParser(description="Greet someone")
parser.add_argument("name")
parser.add_argument("--times", type=int, default=1)
args = parser.parse_args()
for _ in range(args.times):
    print(f"Hello, {args.name}!")
```

`argparse` produces `--help` output and error messages for free.

## Common mistakes

| Mistake | Fix |
|---|---|
| `f = open(...)` without closing | `with open(...) as f:` |
| Forgetting `encoding="utf-8"` | always pass it for text files |
| Opening with `"w"` to read or add | `"w"` erases the file; use `"r"` or `"a"` |
| `line.split(",")` for CSV | the `csv` module |
| Running module code on import | put it in `main()` behind the `__name__` guard |
| `pip install` into the system Python | use a virtual environment |
| Naming a file `json.py` or `csv.py` | it hides the standard module |

:::quiz Files and modules
? Why use `with open(...) as f:`?
- [ ] it makes reading faster
- [x] the file is closed automatically, even if an error occurs
- [ ] it is the only way to read a file
> with guarantees cleanup.

? What happens when you open an existing file with mode "w"?
- [ ] text is added at the end
- [ ] it raises an error
- [x] its contents are erased first
> "w" truncates; use "a" to append or "x" to refuse existing files.

? What does `json.loads('{"a": [1, 2]}')` return?
- [x] a dict containing a list
- [ ] a string
- [ ] a tuple
> JSON objects become dicts and arrays become lists.

? When is the code under `if __name__ == "__main__":` executed?
- [ ] whenever the module is imported
- [ ] never; it's documentation
- [x] only when the file is run directly
> On import, __name__ is the module name instead.
:::

## Checkpoint

- [ ] I can read a file line by line and write files safely with `with`.
- [ ] I use `pathlib` for paths and directory listings.
- [ ] I can read and write CSV and JSON.
- [ ] I can split code into modules, use the main guard, and set up a virtual environment.

## Exercises

1. **Line stats:** write a file with a few lines, then print the number of lines, words and characters (like `wc`).
2. **CSV to JSON:** convert the `staff.csv` example into a JSON list of objects with `salary` as an integer.
3. **Log filter:** given a log file with lines like `2026-01-05 ERROR disk full`, write only the ERROR lines to `errors.txt` and print how many there were.
4. **Notes app:** `add_note(text)` appends to `notes.json` (a list), creating the file if missing; `list_notes()` returns the list.

:::details Show solution
```python
import csv
import json
from pathlib import Path

p = Path("sample.txt")
p.write_text("the cat sat\non the mat\n\nthe end\n", encoding="utf-8")
text = p.read_text(encoding="utf-8")
print(len(text.splitlines()), len(text.split()), len(text))   # 4 8 32

rows = [{"name": "Ana", "dept": "eng", "salary": "120"}, {"name": "Ben", "dept": "ops", "salary": "95"}]
with open("staff2.csv", "w", newline="", encoding="utf-8") as f:
    w = csv.DictWriter(f, fieldnames=rows[0].keys())
    w.writeheader()
    w.writerows(rows)
with open("staff2.csv", newline="", encoding="utf-8") as f:
    people = [{**r, "salary": int(r["salary"])} for r in csv.DictReader(f)]
Path("staff.json").write_text(json.dumps(people, indent=2), encoding="utf-8")
print(json.loads(Path("staff.json").read_text(encoding="utf-8")))

Path("app.log").write_text(
    "2026-01-05 INFO start\n2026-01-05 ERROR disk full\n2026-01-06 ERROR no network\n",
    encoding="utf-8")
count = 0
with open("app.log", encoding="utf-8") as src, open("errors.txt", "w", encoding="utf-8") as dst:
    for line in src:
        if " ERROR " in line:
            dst.write(line)
            count += 1
print(count, "errors")

NOTES = Path("notes.json")

def list_notes():
    try:
        return json.loads(NOTES.read_text(encoding="utf-8"))
    except FileNotFoundError:
        return []

def add_note(text):
    notes = list_notes()
    notes.append(text)
    NOTES.write_text(json.dumps(notes, indent=2), encoding="utf-8")

NOTES.unlink(missing_ok=True)       # start fresh for this demo
add_note("buy milk")
add_note("call Ana")
print(list_notes())
```
:::

## External resources

- **Python Tutorial §7.2, Reading and Writing Files**, and **§6, Modules**: [docs.python.org/3/tutorial](https://docs.python.org/3/tutorial/).
- **`pathlib` docs**: [docs.python.org/3/library/pathlib.html](https://docs.python.org/3/library/pathlib.html).
- **Python Packaging User Guide**: [packaging.python.org](https://packaging.python.org/en/latest/tutorials/installing-packages/).
- **Automate the Boring Stuff**, chapters 9–10 (files) and 16 (CSV and JSON).
