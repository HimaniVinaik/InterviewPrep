# Level 16 · Capstone Projects

> **Key idea:** you learn to program by **building things**. This level gives you three complete projects that combine everything from the course: data structures, functions, classes, files, errors, generators, decorators and tests. Each one has a specification, a step-by-step plan, a reference solution and ideas for extending it. Build your own version first; compare afterwards.

**Goals of this level**
- Turn a written specification into a working, multi-part program.
- Design with functions, classes and data classes, and handle bad input gracefully.
- Persist data to files (JSON/CSV) and test the core logic.
- Have three portfolio-ready programs you can extend.

**How to work through a project**
1. Read the spec and write down the **data** you need to store and the **operations** on it.
2. Build the smallest working version first (one feature, end to end), then add features one at a time.
3. Test each function as you go (plain asserts or pytest).
4. Only then read the reference solution, and note what you'd do differently.

## Project 1 · Expense tracker (files, dataclasses, CSV, aggregation)

**Spec:** a command-line tool that records expenses (`date`, `category`, `amount`, `note`) in a CSV file and reports:
- the total per category, sorted by amount descending;
- the total per month;
- the largest single expense;
- it must reject bad input (negative amounts, malformed dates) with a clear message.

**Plan:** an `Expense` dataclass → `load(path)` / `save(path, expenses)` with the `csv` module → `add_expense(...)` with validation → `report(expenses)` using `defaultdict` → a small menu or `argparse` CLI.

:::details Show reference solution
```python
import csv
from collections import defaultdict
from dataclasses import dataclass, asdict
from datetime import date
from pathlib import Path

@dataclass
class Expense:
    day: date
    category: str
    amount: float
    note: str = ""

FIELDS = ["day", "category", "amount", "note"]

def parse_expense(day: str, category: str, amount: str, note: str = "") -> Expense:
    try:
        d = date.fromisoformat(day)
    except ValueError:
        raise ValueError(f"bad date {day!r}; use YYYY-MM-DD") from None
    try:
        amt = float(amount)
    except ValueError:
        raise ValueError(f"bad amount {amount!r}") from None
    if amt <= 0:
        raise ValueError(f"amount must be positive, got {amt}")
    if not category.strip():
        raise ValueError("category is required")
    return Expense(d, category.strip().lower(), round(amt, 2), note.strip())

def load(path: Path) -> list[Expense]:
    if not path.exists():
        return []
    with path.open(newline="", encoding="utf-8") as f:
        return [parse_expense(r["day"], r["category"], r["amount"], r["note"])
                for r in csv.DictReader(f)]

def save(path: Path, expenses: list[Expense]) -> None:
    with path.open("w", newline="", encoding="utf-8") as f:
        w = csv.DictWriter(f, fieldnames=FIELDS)
        w.writeheader()
        for e in expenses:
            w.writerow({**asdict(e), "day": e.day.isoformat()})

def report(expenses: list[Expense]) -> str:
    if not expenses:
        return "no expenses yet"
    by_cat: defaultdict[str, float] = defaultdict(float)
    by_month: defaultdict[str, float] = defaultdict(float)
    for e in expenses:
        by_cat[e.category] += e.amount
        by_month[e.day.strftime("%Y-%m")] += e.amount
    lines = ["By category:"]
    lines += [f"  {c:<12}{t:>10.2f}" for c, t in sorted(by_cat.items(), key=lambda kv: -kv[1])]
    lines.append("By month:")
    lines += [f"  {m:<12}{t:>10.2f}" for m, t in sorted(by_month.items())]
    big = max(expenses, key=lambda e: e.amount)
    lines.append(f"Largest: {big.amount:.2f} on {big.day} ({big.category}: {big.note})")
    return "\n".join(lines)

# --- demo (a real CLI would use argparse or input()) ---
path = Path("expenses.csv")
path.unlink(missing_ok=True)
expenses = load(path)
entries = [
    ("2026-01-03", "food", "12.50", "lunch"),
    ("2026-01-10", "rent", "950", "January"),
    ("2026-02-02", "food", "48.20", "groceries"),
    ("2026-02-14", "fun", "-5", "oops"),
    ("2026-02-30", "fun", "20", "bad date"),
    ("2026-02-20", "transport", "30", "train pass"),
]
for entry in entries:
    try:
        expenses.append(parse_expense(*entry))
    except ValueError as e:
        print("rejected:", e)
save(path, expenses)
print(report(load(path)))            # reload to prove the file round-trips
```
:::

**Tests to write:** `parse_expense` rejects each kind of bad input; `save` then `load` returns equal data; `report` of an empty list.

**Extensions:** budgets per category with warnings; a `--month 2026-02` filter; a bar chart with matplotlib; storing data in SQLite (`sqlite3` module).

## Project 2 · Text adventure engine (classes, dicts, parsing, match)

**Spec:** a small game loop with rooms connected by exits, items to pick up, an inventory and a locked door that needs a key. Commands: `go <dir>`, `take <item>`, `inventory`, `look`, `quit`. The world is data (a dict), not hard-coded `if`s, so you can add rooms without changing code.

**Plan:** `Room` and `Player` classes → a `WORLD` dict → a `handle(command)` method using `match` → a loop that reads commands. Make the engine testable by passing a list of commands instead of calling `input()` directly.

:::details Show reference solution
```python
from dataclasses import dataclass, field

@dataclass
class Room:
    name: str
    description: str
    exits: dict[str, str] = field(default_factory=dict)      # direction -> room key
    items: list[str] = field(default_factory=list)
    locked_by: str | None = None                             # item needed to enter

WORLD = {
    "hall": Room("Hall", "A dusty entrance hall.", {"north": "library", "east": "vault"}, ["lamp"]),
    "library": Room("Library", "Shelves of old books.", {"south": "hall"}, ["key"]),
    "vault": Room("Vault", "Gold everywhere. You win!", {"west": "hall"}, locked_by="key"),
}

class Game:
    def __init__(self, world: dict[str, Room], start: str):
        self.world = world
        self.here = start
        self.inventory: list[str] = []
        self.over = False

    @property
    def room(self) -> Room:
        return self.world[self.here]

    def look(self) -> str:
        r = self.room
        items = f" You see: {', '.join(r.items)}." if r.items else ""
        return f"{r.name}: {r.description}{items} Exits: {', '.join(r.exits)}."

    def handle(self, command: str) -> str:
        match command.lower().split():
            case ["go", direction]:
                target = self.room.exits.get(direction)
                if target is None:
                    return "You can't go that way."
                need = self.world[target].locked_by
                if need and need not in self.inventory:
                    return f"It's locked. You need the {need}."
                self.here = target
                if target == "vault":
                    self.over = True
                return self.look()
            case ["take", item]:
                if item not in self.room.items:
                    return f"There is no {item} here."
                self.room.items.remove(item)
                self.inventory.append(item)
                return f"Taken: {item}."
            case ["inventory" | "i"]:
                return "You carry: " + (", ".join(self.inventory) or "nothing")
            case ["look" | "l"]:
                return self.look()
            case ["quit"]:
                self.over = True
                return "Bye!"
            case _:
                return "I don't understand that."

def play(commands):
    game = Game(WORLD, "hall")
    print(game.look())
    for cmd in commands:              # a real game: while not game.over: cmd = input("> ")
        print(f"> {cmd}")
        print(game.handle(cmd))
        if game.over:
            break

play(["go east", "take lamp", "go north", "take key", "dance", "inventory", "go south", "go east"])
```
:::

**Tests to write:** going through a locked door without the key fails; taking an item moves it from the room to the inventory; unknown commands don't crash.

**Extensions:** load the world from a JSON file; add `drop`, `use`, NPCs with dialogue; save and load the game state; a `help` command generated from a command table.

## Project 3 · Log analyser (generators, regex, Counter, decorators, CLI)

**Spec:** analyse web-server logs in the format `IP - - [timestamp] "METHOD /path HTTP/1.1" status bytes` and report the request count, error rate, top 3 paths, top IPs, and the busiest hour. It must stream lines (work on files bigger than memory), skip malformed lines while counting them, and time each stage with a decorator.

**Plan:** a compiled regex with named groups → a `parse_lines` generator → `filter`/`Counter` aggregation in a single pass → a `@timed` decorator → a `main(path)` that writes the report.

:::details Show reference solution
```python
import functools
import re
import time
from collections import Counter
from dataclasses import dataclass, field
from pathlib import Path

LINE = re.compile(
    r'(?P<ip>\S+) \S+ \S+ \[(?P<ts>[^\]]+)\] "(?P<method>[A-Z]+) (?P<path>\S+) [^"]*" '
    r"(?P<status>\d{3}) (?P<size>\d+|-)"
)

def timed(func):
    @functools.wraps(func)
    def wrapper(*args, **kwargs):
        t0 = time.perf_counter()
        result = func(*args, **kwargs)
        print(f"[{func.__name__}: {(time.perf_counter() - t0) * 1000:.1f} ms]")
        return result
    return wrapper

@dataclass
class Stats:
    total: int = 0
    errors: int = 0
    malformed: int = 0
    paths: Counter = field(default_factory=Counter)
    ips: Counter = field(default_factory=Counter)
    hours: Counter = field(default_factory=Counter)

def parse_lines(lines, stats):
    for line in lines:
        m = LINE.match(line)
        if not m:
            stats.malformed += 1
            continue
        yield m.groupdict()

@timed
def analyse(path: Path) -> Stats:
    stats = Stats()
    with path.open(encoding="utf-8") as f:            # streams: one line in memory at a time
        for rec in parse_lines(f, stats):
            stats.total += 1
            stats.errors += rec["status"].startswith(("4", "5"))
            stats.paths[rec["path"]] += 1
            stats.ips[rec["ip"]] += 1
            stats.hours[rec["ts"].split(":")[1]] += 1   # 10/Oct/2026:13:55:36 -> "13"
    return stats

def render(s: Stats) -> str:
    if not s.total:
        return f"no valid lines ({s.malformed} malformed)"
    hour, n = s.hours.most_common(1)[0]
    return "\n".join([
        f"requests: {s.total} (malformed lines skipped: {s.malformed})",
        f"error rate: {s.errors / s.total:.1%}",
        "top paths: " + ", ".join(f"{p} ({c})" for p, c in s.paths.most_common(3)),
        "top IPs:   " + ", ".join(f"{ip} ({c})" for ip, c in s.ips.most_common(2)),
        f"busiest hour: {hour}:00 ({n} requests)",
    ])

sample = """\
10.0.0.1 - - [10/Oct/2026:13:55:36 +0000] "GET /index.html HTTP/1.1" 200 2326
10.0.0.2 - - [10/Oct/2026:13:56:01 +0000] "GET /about HTTP/1.1" 200 512
10.0.0.1 - - [10/Oct/2026:14:02:11 +0000] "POST /login HTTP/1.1" 401 64
garbage line
10.0.0.3 - - [10/Oct/2026:14:05:40 +0000] "GET /index.html HTTP/1.1" 200 2326
10.0.0.1 - - [10/Oct/2026:14:07:13 +0000] "GET /missing HTTP/1.1" 404 -
10.0.0.2 - - [10/Oct/2026:14:09:59 +0000] "GET /index.html HTTP/1.1" 500 0
"""
log = Path("access.log")
log.write_text(sample, encoding="utf-8")
print(render(analyse(log)))
```
:::

**Tests to write:** the regex matches a valid line and rejects garbage; the error rate on a hand-made sample; an empty file.

**Extensions:** `argparse` options (`--top N`, `--status 5xx`); reading `.gz` files with `gzip.open`; writing the report as JSON; processing several files in parallel with `concurrent.futures`.

## Where to go next

You now know the core language and the tools of an intermediate Python developer. Pick a direction:

| Direction | Learn next |
|---|---|
| **Data science / ML** | NumPy, pandas, matplotlib, Jupyter, then scikit-learn and PyTorch. This site's [AI & Machine Learning](#/courses/ai) course starts there. |
| **Web back-ends** | HTTP basics, FastAPI or Flask, SQL with SQLite/PostgreSQL, SQLAlchemy |
| **Automation and scripting** | `pathlib`, `subprocess`, `requests`, scheduling, Excel and PDF libraries |
| **Robotics** | NumPy for linear algebra, ROS 2 (`rclpy`), OpenCV. This site's [Robotics Math & Design](#/courses/robotics) course covers the math |
| **Interviews** | Re-solve this site's problem patterns in Python with the Level 15 templates |
| **Deeper Python** | `asyncio`, concurrency (threads/processes), packaging, performance profiling |

:::quiz Putting it together
? In the log analyser, why is `parse_lines` a generator instead of returning a list?
- [x] so huge files are processed one line at a time in constant memory
- [ ] generators are required by the re module
- [ ] lists cannot hold dictionaries
> Streaming keeps memory flat however large the log is.

? Why does the text adventure keep the world in a dict of Room objects rather than in if/elif chains?
- [ ] dicts are faster than if statements for every program
- [x] the world becomes data: rooms can be added (or loaded from JSON) without changing the engine code
- [ ] match statements can't use strings
> Separating data from logic makes the program easy to extend and test.

? `parse_expense` uses `raise ValueError(...) from None`. What does `from None` do?
- [ ] it suppresses the error entirely
- [ ] it converts the error to a warning
- [x] it hides the original low-level exception, so the user sees one clear message
> The chained traceback would show the internal float()/fromisoformat failure too.

? What is the most useful first step when starting a project from a written spec?
- [x] list the data to store and the operations on it, then build the smallest end-to-end version
- [ ] write all the classes before running anything
- [ ] read the reference solution
> Grow a working skeleton one feature at a time.
:::

## Checkpoint

- [ ] I built at least one capstone project on my own before reading the solution.
- [ ] My project uses classes or dataclasses, handles bad input, and saves data to a file.
- [ ] I wrote tests for its core logic.
- [ ] I've picked a next direction and a first resource for it.

## Exercises

1. Extend the expense tracker with a monthly **budget** per category (stored in a JSON file) and print a warning when a category goes over budget.
2. Add a `save` and `load` command to the text adventure that stores the current room and inventory as JSON.
3. Make the log analyser accept several file paths and merge their statistics (hint: `Counter` supports `+=`).

:::details Show solution
```python
import json
from collections import Counter
from pathlib import Path

# 1. Budgets: compare per-category totals against a JSON budget file
budgets = {"food": 50, "rent": 900}
Path("budgets.json").write_text(json.dumps(budgets), encoding="utf-8")
totals = {"food": 60.7, "rent": 950.0, "transport": 30.0}
limits = json.loads(Path("budgets.json").read_text(encoding="utf-8"))
for cat, spent in totals.items():
    if cat in limits and spent > limits[cat]:
        print(f"warning: {cat} over budget by {spent - limits[cat]:.2f}")

# 2. Save/load game state: only the parts that change
state = {"here": "library", "inventory": ["lamp", "key"], "taken": ["lamp", "key"]}
Path("save.json").write_text(json.dumps(state), encoding="utf-8")
restored = json.loads(Path("save.json").read_text(encoding="utf-8"))
print(restored["here"], restored["inventory"])
# In Game: def to_dict(self) and @classmethod def from_dict(cls, world, data), removing
# the taken items from their rooms when loading.

# 3. Merging statistics from several files
a = Counter({"/index.html": 3, "/about": 1})
b = Counter({"/index.html": 2, "/login": 4})
merged = Counter()
for c in (a, b):
    merged += c
print(merged.most_common(2))
```
:::

## External resources

- **Al Sweigart, "The Big Book of Small Python Projects"**: 81 small programs to read and extend (free online).
- **Real Python project tutorials**, and **"Python Projects" on [exercism.org](https://exercism.org/tracks/python)**: mentored exercises.
- **Talk Python To Me** and **Python Bytes**: podcasts to keep up with the ecosystem.
- **"Fluent Python"** (Luciano Ramalho): the next book once you've finished this course.
- **"Effective Python"** (Brett Slatkin): 125 specific ways to write better Python.
