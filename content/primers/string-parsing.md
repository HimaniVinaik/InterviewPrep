# String Parsing & Matching

> **Key idea:** Parsing means scanning a string **with an index you control**: skip what's irrelevant, read a number or a token, and decide what comes next. Matching means finding one string inside another. Both reward careful handling of the edges: empty input, a missing token, overflow, and reading past the end.

## Scanning with an index

```text
i = 0
skip spaces:      while i < n and s[i] == ' ': i++
optional sign:    if i < n and (s[i] == '+' or s[i] == '-'): ...
digits:           while i < n and isdigit(s[i]): value = value*10 + (s[i]-'0'); i++
```

Each phase checks `i < n` **before** reading `s[i]`. Writing the phases in order makes rules like "stop at the first non-digit" easy to follow.

## Tokenising

- Split on a delimiter: `std::stringstream` with `getline(ss, token, ',')`, or a manual loop with `find`.
- Words separated by spaces: `stringstream ss(s); while (ss >> word) …` (skips repeated spaces).
- Numbers: `stoi` / `stol` throw on invalid input or overflow. In interviews, parse by hand to show you control the edge cases.

## Encoding strings safely

To put several arbitrary strings into one string, **length-prefix** each: `"5#hello3#a#b"`. The decoder reads digits up to `#`, then exactly that many characters. Delimiter characters inside the data don't matter. Escaping the delimiter is the alternative, but it's harder to get right.

## Substring search

| Method | Cost | Notes |
|---|---|---|
| naive: try every start | O(n·m) | fine for small inputs; `string::find` is usually similar |
| KMP | O(n + m) | precompute the longest proper prefix that is also a suffix (the "failure function") |
| rolling hash (Rabin–Karp) | O(n + m) expected | compare hashes, verify on a match |

```cpp
#include <climits>
#include <cstdio>
#include <sstream>
#include <string>
#include <vector>
using namespace std;

// Read an optionally signed integer starting at s[i]; clamps to the int range.
int parseInt(const string& s, size_t& i) {
    while (i < s.size() && s[i] == ' ') ++i;
    int sign = 1;
    if (i < s.size() && (s[i] == '+' || s[i] == '-')) sign = s[i++] == '-' ? -1 : 1;
    long long v = 0;
    while (i < s.size() && isdigit((unsigned char)s[i])) {
        v = v * 10 + (s[i++] - '0');
        if (v * sign > INT_MAX) return INT_MAX;
        if (v * sign < INT_MIN) return INT_MIN;
    }
    return (int)(v * sign);
}

// KMP: index of the first occurrence of p in s, or -1.
int kmpFind(const string& s, const string& p) {
    if (p.empty()) return 0;
    vector<int> fail(p.size(), 0);             // fail[i] = length of the longest proper border of p[0..i]
    for (size_t i = 1, k = 0; i < p.size(); ++i) {
        while (k > 0 && p[i] != p[k]) k = fail[k - 1];
        if (p[i] == p[k]) ++k;
        fail[i] = (int)k;
    }
    for (size_t i = 0, k = 0; i < s.size(); ++i) {
        while (k > 0 && s[i] != p[k]) k = fail[k - 1];
        if (s[i] == p[k]) ++k;
        if (k == p.size()) return (int)(i - k + 1);
    }
    return -1;
}

string encode(const vector<string>& v) {
    string out;
    for (auto& w : v) out += to_string(w.size()) + "#" + w;
    return out;
}
vector<string> decode(const string& s) {
    vector<string> out;
    size_t i = 0;
    while (i < s.size()) {
        size_t hash = s.find('#', i);
        int len = stoi(s.substr(i, hash - i));
        out.push_back(s.substr(hash + 1, len));
        i = hash + 1 + len;
    }
    return out;
}

int main() {
    size_t i = 0;
    printf("parse \"   -42abc\" -> %d\n", parseInt("   -42abc", i));
    i = 0;
    printf("parse \"99999999999\" -> %d\n", parseInt("99999999999", i));
    printf("kmp: \"abab\" in \"abacababab\" at %d\n", kmpFind("abacababab", "abab"));
    auto back = decode(encode({"a#b", "", "hello"}));
    printf("round trip: %zu strings, first=\"%s\", second empty=%d\n", back.size(), back[0].c_str(), back[1].empty());
    stringstream ss("  the   sky is blue ");
    string w;
    int words = 0;
    while (ss >> w) ++words;
    printf("words: %d\n", words);
    return 0;
}
```

## Common mistakes

| Mistake | Fix |
|---|---|
| reading `s[i]` without checking `i < n` | check the bound in every loop condition |
| `substr(pos, len)` with `pos > size()` | throws; check first |
| `stoi` on huge input | throws `out_of_range`; parse manually or catch |
| a delimiter-only encoding | length-prefix the strings |
| `string::find` result compared with `-1` as an int | compare with `string::npos` |

:::quiz Parsing
? Why does length-prefix encoding work for any string content?
- [x] the decoder reads the length first, so it never needs to look for a delimiter inside the data
- [ ] it escapes special characters
- [ ] it uses a character that can't appear in strings
> The `#` after the number is only ever read in a "length" position.

? What does KMP's failure function store at position i?
- [x] the length of the longest proper prefix of p[0..i] that is also a suffix of it
- [ ] the index of the next mismatch
- [ ] the number of times p[i] occurs
> On a mismatch you fall back to that length instead of restarting.

? `s.find("x")` didn't find anything. It returns…
- [ ] −1 as an int
- [ ] 0
- [x] `string::npos` (the largest size_t)
> Compare with `string::npos`.
:::

## Learn more

- [CP-Algorithms: prefix function (KMP)](https://cp-algorithms.com/string/prefix-function.html).
- [cppreference: std::basic_string::find](https://en.cppreference.com/w/cpp/string/basic_string/find).
