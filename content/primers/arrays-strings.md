# Arrays & Strings

> **Key idea:** Arrays and strings are contiguous blocks of memory. Index access is O(1), and scanning is cache-friendly and fast. Inserting or deleting in the middle shifts everything after it (O(n)). Good array solutions read and write by **index**, often **in place**, and treat characters as the small integers they are.

## Indexing and bounds

- Valid indices are `0 .. n-1`. Every `a[i ± 1]` needs a bounds check, so decide up front whether your loop runs `i < n` or `i < n - 1`.
- `vector::at(i)` checks bounds and throws; `operator[]` doesn't (out of range is undefined behaviour).
- `(int)a.size()` avoids unsigned surprises when you subtract.

## In-place techniques

| Goal | Technique |
|---|---|
| remove some elements, keep order | a **write pointer**: copy each kept element to `a[w++]`, then `resize(w)` |
| reverse a range | swap from both ends, moving inward |
| rotate by k | reverse the whole array, then reverse the two parts |
| mark cells as "seen" without extra memory | reuse values, e.g. negate `a[x]` or use an unused value |
| move items to their "home" index | cyclic placement: swap `a[i]` into position `a[i]` |

## Characters are numbers

In ASCII, `'a'..'z'` are 97..122, `'A'..'Z'` 65..90, `'0'..'9'` 48..57. So:
- `c - 'a'` → 0..25, an index into `int count[26]`.
- `c - '0'` → the digit value; `char('0' + d)` → back to a character.
- `<cctype>`: `isalnum`, `isdigit`, `isalpha`, `tolower`, `toupper`. Pass `(unsigned char)c`, because a negative `char` is undefined behaviour.

## Building strings efficiently

`s = s + x` in a loop copies the string each time (O(n²) total). Use `s += x` or `s.push_back(c)`, which are amortised O(1). If you build in reverse order, push and then `reverse` once at the end.

```cpp
#include <algorithm>
#include <cctype>
#include <cstdio>
#include <string>
#include <vector>
using namespace std;

int main() {
    // Write pointer: remove all zeros, keeping order, in place.
    vector<int> a = {0, 3, 0, 5, 7, 0};
    int w = 0;
    for (int x : a) if (x != 0) a[w++] = x;
    a.resize(w);
    printf("compacted: ");
    for (int x : a) printf("%d ", x);
    printf("\n");

    // Rotate right by k with three reversals.
    vector<int> r = {1, 2, 3, 4, 5, 6, 7};
    int k = 3 % (int)r.size();
    reverse(r.begin(), r.end());
    reverse(r.begin(), r.begin() + k);
    reverse(r.begin() + k, r.end());
    printf("rotated: ");
    for (int x : r) printf("%d ", x);
    printf("\n");

    // Letter counting with characters as indices.
    int cnt[26] = {};
    for (char c : string("Hello, World")) {
        unsigned char u = (unsigned char)c;
        if (isalpha(u)) cnt[tolower(u) - 'a']++;
    }
    printf("l appears %d times, o appears %d times\n", cnt['l' - 'a'], cnt['o' - 'a']);

    // Digits to number and back.
    string digits = "4096";
    int value = 0;
    for (char c : digits) value = value * 10 + (c - '0');
    string back;
    for (int v = value; v > 0; v /= 10) back.push_back(char('0' + v % 10));
    reverse(back.begin(), back.end());
    printf("value=%d back=%s\n", value, back.c_str());
    return 0;
}
```

## Subarrays, substrings, subsequences

| Term | Meaning | How many |
|---|---|---|
| subarray / substring | contiguous slice `a[i..j]` | O(n²) |
| subsequence | keep order, may skip elements | 2ⁿ |
| subset | any selection, order irrelevant | 2ⁿ |

Reading the problem carefully for this word often decides the technique: contiguous suggests sliding windows or prefix sums, subsequence suggests DP.

## Common mistakes

| Mistake | Fix |
|---|---|
| Off-by-one at the last index (`a[i+1]` with `i = n-1`) | loop to `n - 1`, or check `i + 1 < n` |
| `string s; s[0] = 'x';` on an empty string | `push_back`, or size it first |
| Comparing C strings with `==` | `strcmp`, or use `std::string` |
| Erasing from a vector inside a forward loop | write pointer, or erase-remove idiom |
| Forgetting `k %= n` when rotating | k may be larger than n |

:::quiz Arrays and strings
? What does `'7' - '0'` evaluate to?
- [ ] 55
- [ ] '7'
- [x] 7
> The digit characters are consecutive in ASCII.

? You must remove all occurrences of a value from a vector in O(n) without extra memory. Best approach?
- [ ] call `erase` on each occurrence
- [ ] sort the vector first
- [x] a write pointer that copies kept elements forward, then shrink
> `erase` in a loop shifts the tail each time, which makes it O(n²).

? Which is a subsequence (not a substring) of "abcde"?
- [ ] "bcd"
- [ ] "abc"
- [x] "ace"
> A subsequence keeps the order but may skip characters.
:::

## Learn more

- [cppreference: std::basic_string](https://en.cppreference.com/w/cpp/string/basic_string).
- [ASCII table](https://www.asciitable.com/).
