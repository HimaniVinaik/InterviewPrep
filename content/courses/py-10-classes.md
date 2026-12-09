# Level 10 · Classes & Object-Oriented Python

> **Key idea:** a **class** bundles data (attributes) with the functions that work on it (methods). Each **instance** has its own data; `self` is the instance a method is working on. Python keeps OOP light: no `private` keyword, no getters/setters by default, and **special ("dunder") methods** like `__repr__`, `__eq__` and `__len__` let your objects work with built-ins and operators. For plain data containers, `@dataclass` writes the boilerplate for you.

**Goals of this level**
- Define classes with `__init__`, instance attributes and methods; understand `self`.
- Use class attributes, `@property`, `@classmethod` and `@staticmethod`.
- Use inheritance, `super()` and method overriding; prefer composition when it fits.
- Implement dunder methods (`__repr__`, `__str__`, `__eq__`, `__lt__`, `__len__`, `__iter__`…) and use `@dataclass`.

## 1. A first class

```python
class BankAccount:
    """A simple bank account."""

    interest_rate = 0.02                  # class attribute: shared by all instances

    def __init__(self, owner, balance=0.0):   # the initialiser, called by BankAccount(...)
        self.owner = owner                # instance attributes: one per object
        self.balance = balance

    def deposit(self, amount):
        if amount <= 0:
            raise ValueError("deposit must be positive")
        self.balance += amount
        return self.balance

    def add_interest(self):
        self.balance *= 1 + self.interest_rate

a = BankAccount("Ana", 100)
b = BankAccount("Ben")
a.deposit(50)
a.add_interest()
print(a.owner, round(a.balance, 2), b.balance, BankAccount.interest_rate)
```

- `self` is the instance. `a.deposit(50)` is really `BankAccount.deposit(a, 50)`.
- Attributes are created by assigning to `self.something`, normally in `__init__`.
- Names starting with `_` (like `self._cache`) are "internal by convention". Python doesn't enforce privacy.

## 2. Printing objects: `__repr__` and `__str__`

```python
class Point:
    def __init__(self, x, y):
        self.x, self.y = x, y

    def __repr__(self):          # for developers: unambiguous, ideally valid code
        return f"Point({self.x}, {self.y})"

    def __str__(self):           # for users: print() and str() use this
        return f"({self.x}, {self.y})"

p = Point(2, 3)
print(p)          # (2, 3)
print(repr(p))    # Point(2, 3)
print([p])        # containers show the repr: [Point(2, 3)]
```

Always write a `__repr__`: without one you get `<__main__.Point object at 0x7f…>`.

## 3. Properties: computed and validated attributes

```python
class Temperature:
    def __init__(self, celsius):
        self.celsius = celsius            # goes through the setter below

    @property
    def celsius(self):
        return self._celsius

    @celsius.setter
    def celsius(self, value):
        if value < -273.15:
            raise ValueError("below absolute zero")
        self._celsius = value

    @property
    def fahrenheit(self):                 # read-only, computed on access
        return self._celsius * 9 / 5 + 32

t = Temperature(25)
t.celsius = 30
print(t.celsius, t.fahrenheit)
try:
    t.celsius = -300
except ValueError as e:
    print("error:", e)
```

Start with plain attributes. Switch to a `@property` later if you need validation or computation: callers don't have to change, which is why Python code doesn't need Java-style getters and setters.

## 4. classmethod and staticmethod

```python
class Date:
    def __init__(self, year, month, day):
        self.year, self.month, self.day = year, month, day

    @classmethod
    def from_string(cls, text):           # alternative constructor: gets the class
        y, m, d = map(int, text.split("-"))
        return cls(y, m, d)

    @staticmethod
    def is_leap(year):                    # a plain function living in the class
        return year % 4 == 0 and (year % 100 != 0 or year % 400 == 0)

    def __repr__(self):
        return f"Date({self.year}, {self.month}, {self.day})"

print(Date.from_string("2026-03-14"), Date.is_leap(2024), Date.is_leap(1900))
```

## 5. Inheritance and super()

```python
class Shape:
    def __init__(self, name):
        self.name = name

    def area(self):
        raise NotImplementedError("subclasses must implement area()")

    def describe(self):
        return f"{self.name} with area {self.area():.2f}"

class Rectangle(Shape):
    def __init__(self, w, h):
        super().__init__("rectangle")      # run the parent's initialiser
        self.w, self.h = w, h

    def area(self):                        # override
        return self.w * self.h

class Square(Rectangle):
    def __init__(self, side):
        super().__init__(side, side)
        self.name = "square"

class Circle(Shape):
    def __init__(self, r):
        super().__init__("circle")
        self.r = r

    def area(self):
        return 3.141592653589793 * self.r ** 2

for s in [Rectangle(2, 3), Square(2), Circle(1)]:
    print(s.describe())                    # polymorphism: each uses its own area()
print(isinstance(Square(1), Rectangle), issubclass(Circle, Shape))
```

**Composition over inheritance:** use inheritance for a real "is-a" relationship (a Square is a Rectangle). When an object merely *uses* another ("a Car has an Engine"), store it as an attribute instead. Composition keeps classes smaller and easier to change.

The `abc` module can force subclasses to implement methods: `class Shape(ABC)` with `@abstractmethod def area(self)`.

## 6. Dunder methods: making objects feel built-in

```python
class Vector:
    def __init__(self, x, y):
        self.x, self.y = x, y
    def __repr__(self):
        return f"Vector({self.x}, {self.y})"
    def __add__(self, other):              # v + w
        return Vector(self.x + other.x, self.y + other.y)
    def __mul__(self, k):                  # v * 3
        return Vector(self.x * k, self.y * k)
    def __eq__(self, other):               # v == w
        return isinstance(other, Vector) and (self.x, self.y) == (other.x, other.y)
    def __hash__(self):                    # needed to use it in sets/dicts once __eq__ is defined
        return hash((self.x, self.y))
    def __abs__(self):                     # abs(v)
        return (self.x ** 2 + self.y ** 2) ** 0.5

class Playlist:
    def __init__(self, songs):
        self._songs = list(songs)
    def __len__(self):                     # len(p)
        return len(self._songs)
    def __getitem__(self, i):              # p[i], slicing and iteration
        return self._songs[i]
    def __contains__(self, song):          # "x" in p
        return song in self._songs

v = Vector(1, 2) + Vector(3, 4) * 2
print(v, abs(Vector(3, 4)), v == Vector(7, 10), len({Vector(1, 1), Vector(1, 1)}))
p = Playlist(["intro", "verse", "outro"])
print(len(p), p[0], p[-1], "verse" in p, [s.upper() for s in p])
```

| Want | Implement |
|---|---|
| `print(obj)`, `repr(obj)` | `__str__`, `__repr__` |
| `==`, `<` (and so `sorted`) | `__eq__`, `__lt__` (or `functools.total_ordering`) |
| `+`, `-`, `*` | `__add__`, `__sub__`, `__mul__` |
| `len(obj)`, `obj[i]`, `in`, `for` | `__len__`, `__getitem__`, `__contains__`, `__iter__` |
| use as a dict key / in a set | `__hash__` (consistent with `__eq__`) |
| `with obj:` | `__enter__`, `__exit__` (Level 13) |
| call it like a function | `__call__` |

## 7. Data classes

For classes that mainly hold data, `@dataclass` generates `__init__`, `__repr__` and `__eq__` from type-annotated fields:

```python
from dataclasses import dataclass, field

@dataclass(order=True)                     # order=True adds <, <= etc. comparing fields in order
class Task:
    priority: int
    title: str = field(compare=False)
    tags: list[str] = field(default_factory=list, compare=False)   # safe mutable default
    done: bool = field(default=False, compare=False)

tasks = [Task(2, "write docs"), Task(1, "fix bug", ["urgent"]), Task(3, "lunch")]
tasks.sort()
print(tasks[0])
print([t.title for t in tasks], Task(1, "a") == Task(1, "b"))

@dataclass(frozen=True)                    # immutable and hashable
class Coord:
    row: int
    col: int

print({Coord(0, 0), Coord(0, 0), Coord(1, 2)})
```

Reach for `@dataclass` first when you need a record type. Use `frozen=True` for values you want to put in sets or use as dict keys.

## Common mistakes

| Mistake | Fix |
|---|---|
| Forgetting `self` in a method definition or attribute access | `def m(self):` and `self.x` |
| Mutable class attribute used as per-instance data (`items = []` at class level) | create it in `__init__`: `self.items = []` |
| Forgetting `super().__init__(...)` in a subclass | call it so the parent sets up its attributes |
| Getters/setters for everything | plain attributes; `@property` when needed |
| Defining `__eq__` but not `__hash__` | objects become unhashable; define both (or use a frozen dataclass) |
| Deep inheritance trees | prefer composition |

:::quiz Classes
? In `a.deposit(50)`, what is `self` inside `deposit`?
- [ ] the class BankAccount
- [x] the instance a
- [ ] the number 50
> Calling a method on an instance passes that instance as self.

? Which method controls what `print(obj)` shows?
- [ ] __init__
- [ ] __repr__ only
- [x] __str__ (falling back to __repr__)
> print uses str(), which uses __str__ if defined, otherwise __repr__.

? What does `@dataclass` generate automatically?
- [x] __init__, __repr__ and __eq__ from the annotated fields
- [ ] a database table
- [ ] getters and setters for every field
> Options like order=True and frozen=True add comparisons or immutability.

? A class defines `items = []` at class level and methods do `self.items.append(x)`. What happens?
- [ ] each instance gets its own list
- [ ] it raises an error
- [x] all instances share one list
> Mutable per-instance data must be created in __init__.
:::

## Checkpoint

- [ ] I can write a class with `__init__`, methods and a `__repr__`.
- [ ] I can use `@property`, `@classmethod` and `@staticmethod` appropriately.
- [ ] I can subclass with `super()` and override methods, and I know when composition is better.
- [ ] I can make objects work with `len`, `==`, `+`, `sorted` and sets, and I use `@dataclass` for records.

## Exercises

1. **Stack class:** `push`, `pop` (raise `IndexError("pop from empty stack")`), `peek`, `__len__`, `__bool__` and a `__repr__` like `Stack([1, 2, 3])`.
2. **Money:** a frozen dataclass `Money(cents: int, currency: str)` with `__add__` that refuses to add different currencies, and `__str__` printing `"12.50 EUR"`.
3. **Shapes:** add a `Triangle(a, b, c)` subclass of `Shape` using Heron's formula, and sort a list of mixed shapes by area.
4. **Inventory:** a class that stores `Item` dataclasses (name, price, qty), with `total_value()`, `__contains__(name)` and iteration over items sorted by name.

:::details Show solution
```python
from dataclasses import dataclass

class Stack:
    def __init__(self):
        self._items = []
    def push(self, x):
        self._items.append(x)
    def pop(self):
        if not self._items:
            raise IndexError("pop from empty stack")
        return self._items.pop()
    def peek(self):
        return self._items[-1] if self._items else None
    def __len__(self):
        return len(self._items)
    def __bool__(self):
        return bool(self._items)
    def __repr__(self):
        return f"Stack({self._items})"

s = Stack()
for x in (1, 2, 3):
    s.push(x)
print(s, s.pop(), len(s), bool(Stack()))

@dataclass(frozen=True)
class Money:
    cents: int
    currency: str
    def __add__(self, other):
        if self.currency != other.currency:
            raise ValueError(f"cannot add {self.currency} and {other.currency}")
        return Money(self.cents + other.cents, self.currency)
    def __str__(self):
        return f"{self.cents // 100}.{self.cents % 100:02d} {self.currency}"

print(Money(1000, "EUR") + Money(250, "EUR"))

class Shape:
    def area(self):
        raise NotImplementedError
class Triangle(Shape):
    def __init__(self, a, b, c):
        self.a, self.b, self.c = a, b, c
    def area(self):
        s = (self.a + self.b + self.c) / 2
        return (s * (s - self.a) * (s - self.b) * (s - self.c)) ** 0.5
    def __repr__(self):
        return f"Triangle({self.a}, {self.b}, {self.c})"
class Sq(Shape):
    def __init__(self, s):
        self.s = s
    def area(self):
        return self.s ** 2
    def __repr__(self):
        return f"Sq({self.s})"

print(sorted([Sq(3), Triangle(3, 4, 5), Sq(1)], key=lambda sh: sh.area()))

@dataclass
class Item:
    name: str
    price: float
    qty: int

class Inventory:
    def __init__(self):
        self._items = {}
    def add(self, item):
        self._items[item.name] = item
    def total_value(self):
        return sum(i.price * i.qty for i in self._items.values())
    def __contains__(self, name):
        return name in self._items
    def __iter__(self):
        return iter(sorted(self._items.values(), key=lambda i: i.name))

inv = Inventory()
inv.add(Item("pen", 1.5, 10))
inv.add(Item("book", 12.0, 2))
print(inv.total_value(), "pen" in inv, [i.name for i in inv])
```
:::

## External resources

- **Python Tutorial §9, Classes**: [docs.python.org/3/tutorial/classes.html](https://docs.python.org/3/tutorial/classes.html).
- **`dataclasses` docs**: [docs.python.org/3/library/dataclasses.html](https://docs.python.org/3/library/dataclasses.html).
- **Data model reference** (every dunder method): [docs.python.org/3/reference/datamodel.html](https://docs.python.org/3/reference/datamodel.html).
- **Raymond Hettinger, "Python's Class Development Toolkit"** (PyCon talk).
- **Fluent Python** (Luciano Ramalho), chapters 1 and 11: the book for idiomatic, intermediate-to-advanced Python.
