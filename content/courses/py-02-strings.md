# Level 2 · Strings in Depth

> **Key idea:** a string is an **immutable sequence of characters**. You can index it, slice it, loop over it and call dozens of methods on it, but you can never change it in place. Every "modification" builds a **new** string. Most text processing is a mix of slicing, `split`, `join` and a few methods.

**Goals of this level**
- Index and slice strings, including negative indices and steps.
- Use the essential methods: `split`, `join`, `strip`, `replace`, `find`, `startswith`, `upper`/`lower`, `isdigit`…
- Build strings efficiently, and know why `+=` in a loop is slow.
- Work with characters as numbers (`ord`, `chr`) and with multi-line and raw strings.

## 1. Creating strings

```python
single = 'it works'
double = "it's easy"            # use the other quote type to include one
escaped = "line 1\nline 2\ttabbed \"quoted\""
multi = """Triple quotes
span several lines."""
raw = r"C:\new\folder"           # raw string: backslashes are literal (handy for paths and regex)
print(escaped)
print(multi)
print(raw, len(raw))
```

## 2. Indexing and slicing

```python
s = "Python"
#    P  y  t  h  o  n
#    0  1  2  3  4  5
#   -6 -5 -4 -3 -2 -1
print(s[0], s[-1], s[2])       # P n t
print(s[1:4])                  # yth   (start included, stop excluded)
print(s[:2], s[2:])            # Py thon
print(s[-3:])                  # hon   (last three)
print(s[::2])                  # Pto   (every second char)
print(s[::-1])                 # nohtyP (reversed)
print(s[10:20] == "")          # True: slices never raise, indexes do
```

`s[start:stop:step]`: any part can be left out. `s[i]` with `i` out of range raises `IndexError`, but slices just clip.

**Immutable:** `s[0] = "J"` is a `TypeError`. Build a new string instead: `"J" + s[1:]`.

## 3. The essential methods

```python
line = "  Alice, Bob ,Carol  "
print(line.strip())                          # remove surrounding whitespace
names = [n.strip() for n in line.split(",")] # split into a list, tidy each part
print(names)                                 # ['Alice', 'Bob', 'Carol']
print(" & ".join(names))                     # Alice & Bob & Carol
print("a-b-c".split("-", 1))                 # ['a', 'b-c'] (at most 1 split)
print("hello world".split())                 # split on any whitespace
text = "the cat sat on the mat"
print(text.replace("at", "og"), text.count("the"))
print(text.find("sat"), text.find("dog"))    # 8 -1   (index or -1)
print(text.startswith("the"), text.endswith(".txt"))
print("Hello".upper(), "Hello".lower(), "hello world".title())
print("42".isdigit(), "abc".isalpha(), "a1".isalnum(), "   ".isspace())
print("7".zfill(3), "ab".center(6, "*"))
```

| Need | Method |
|---|---|
| break text into parts | `split(sep)`, `splitlines()` |
| glue parts together | `sep.join(list_of_strings)` |
| trim | `strip()`, `lstrip()`, `rstrip()`, also `strip("chars")` |
| search | `in`, `find` (−1 if missing), `index` (raises), `count` |
| test | `startswith`, `endswith`, `isdigit`, `isalpha`, `isupper` … |
| change | `replace`, `upper`, `lower`, `title`, `capitalize` |
| pad | `ljust`, `rjust`, `center`, `zfill`, or f-string alignment |

Methods **return new strings**. `name.upper()` alone does nothing useful; write `name = name.upper()`.

## 4. Looping over strings

```python
word = "banana"
for ch in word:              # each character
    print(ch, end=" ")
print()
for i, ch in enumerate(word):    # index and character
    if ch == "a":
        print("a at", i)
print("nan" in word, "x" not in word)
```

## 5. Characters are numbers: `ord` and `chr`

```python
print(ord("A"), ord("a"), chr(97), chr(ord("a") + 2))   # 65 97 a c
# Caesar shift of lowercase letters
def shift(text, k):
    out = []
    for ch in text:
        if "a" <= ch <= "z":
            out.append(chr((ord(ch) - ord("a") + k) % 26 + ord("a")))
        else:
            out.append(ch)
    return "".join(out)
print(shift("hello, world", 3))      # khoor, zruog
```

`ord(ch) - ord("a")` maps `'a'..'z'` to `0..25`, the same trick as `c - 'a'` in C++.

## 6. Building strings efficiently

Because strings are immutable, `result += piece` in a loop can copy the whole string every time (O(n²) in the worst case). The idiom is to collect pieces in a **list** and `join` once:

```python
pieces = []
for i in range(5):
    pieces.append(f"item{i}")
print(", ".join(pieces))
print(", ".join(f"item{i}" for i in range(5)))   # same thing in one line (Level 7)
```

`join` only accepts strings: `", ".join(map(str, [1, 2, 3]))` converts numbers first.

## 7. Unicode in one paragraph

Python 3 strings are Unicode: `"café"`, `"日本"`, and emoji all work, and `len` counts code points (`len("é") == 1`). Files and network data arrive as **bytes**; convert with `data.decode("utf-8")` and back with `text.encode("utf-8")`. Always open text files with `encoding="utf-8"` (Level 9).

## Common mistakes

| Mistake | Fix |
|---|---|
| `s.upper()` without assigning | `s = s.upper()` |
| `s[0] = "x"` | build a new string: `"x" + s[1:]` |
| `",".join([1, 2])` | `",".join(map(str, [1, 2]))` |
| `s.find(x)` used as a boolean | it returns −1 (truthy!) when missing; use `x in s` |
| `+=` in a big loop | append to a list, then `"".join(parts)` |
| Forgetting the stop index is excluded | `s[1:4]` has 3 characters |

:::quiz Strings
? What is `"Python"[1:4]`?
- [x] "yth"
- [ ] "Pyt"
- [ ] "ytho"
> Start index 1 is included; stop index 4 is excluded.

? What does `"a,b,,c".split(",")` return?
- [x] ['a', 'b', '', 'c']
- [ ] ['a', 'b', 'c']
- [ ] ['a,b,,c']
> With an explicit separator, empty fields are kept.

? Why is `"".join(parts)` preferred to `s += part` in a loop?
- [ ] join sorts the parts
- [x] strings are immutable, so += can copy the whole string each time; join builds it once
- [ ] += doesn't work on strings
> Collect pieces in a list, then join once.

? `"hello".find("z")` returns…
- [ ] None
- [ ] 0
- [x] -1
> find returns -1 when the substring is missing; index() raises ValueError.
:::

## Checkpoint

- [ ] I can slice with negative indices and steps, and reverse a string with `[::-1]`.
- [ ] I can split a line into fields and join a list back into a string.
- [ ] I remember that string methods return new strings.
- [ ] I can convert characters to numbers and back with `ord` and `chr`.

## Exercises

1. **Palindrome check:** write `is_palindrome(s)` that ignores case, spaces and punctuation. `"A man, a plan, a canal: Panama"` → `True`.
2. **Initials:** `"grace brewster murray hopper"` → `"G.B.M.H."`.
3. **Word lengths:** for `"the quick brown fox"`, print each word with its length, aligned in two columns.
4. **Count vowels** in a sentence (case-insensitive) without using any loop other than inside a `sum(...)`.
5. **Compress:** `"aaabccdddd"` → `"a3b1c2d4"`.

:::details Show solution
```python
def is_palindrome(s):
    clean = "".join(ch.lower() for ch in s if ch.isalnum())
    return clean == clean[::-1]

print(is_palindrome("A man, a plan, a canal: Panama"))   # True

name = "grace brewster murray hopper"
print("".join(w[0].upper() + "." for w in name.split()))   # G.B.M.H.

for w in "the quick brown fox".split():
    print(f"{w:<8}{len(w):>3}")

sentence = "Programming In Python Is Fun"
print(sum(1 for ch in sentence.lower() if ch in "aeiou"))   # 8

def compress(s):
    if not s:
        return ""
    out, run = [], 1
    for prev, cur in zip(s, s[1:]):
        if cur == prev:
            run += 1
        else:
            out.append(f"{prev}{run}")
            run = 1
    out.append(f"{s[-1]}{run}")
    return "".join(out)

print(compress("aaabccdddd"))   # a3b1c2d4
```
`zip(s, s[1:])` walks over neighbouring pairs, a useful idiom. `itertools.groupby` (Level 11) does run-length grouping directly.
:::

## External resources

- **Python docs: String Methods**: [docs.python.org/3/library/stdtypes.html#string-methods](https://docs.python.org/3/library/stdtypes.html#string-methods).
- **Automate the Boring Stuff**, chapter 6 "Manipulating Strings".
- **Real Python: "Strings and Character Data in Python"**.
- **Python Unicode HOWTO**: [docs.python.org/3/howto/unicode.html](https://docs.python.org/3/howto/unicode.html).
