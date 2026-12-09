# Hash Maps & Sets

> **Key idea:** A hash table answers "have I seen this?" and "what is stored under this key?" in **O(1) average time**. It does that by turning the key into an array index with a *hash function*. Most "do it in one pass" solutions replace an inner loop (O(n²)) with one hash-table lookup (O(n)).

## How it works

1. A **hash function** turns the key into a big integer: `h = hash(key)`.
2. That integer is reduced to a **bucket index**: `b = h % bucketCount`.
3. The bucket holds the entries whose keys landed there. Two different keys in the same bucket is a **collision**. `std::unordered_map` chains them in a list, and a lookup compares keys with `==` inside the bucket.
4. When the **load factor** (`size / bucketCount`) gets too high (default 1.0), the table **rehashes**: it allocates more buckets and reinserts everything. One insert then costs O(n), but rehashes are rare enough that inserts stay O(1) **amortised**.

Average O(1) assumes the hash spreads keys evenly. In the worst case (every key in one bucket) operations degrade to O(n). That almost never happens with built-in types, but it's why an interviewer may ask about it.

## Set vs map

| Need | Container | Typical use |
|---|---|---|
| membership only | `unordered_set<T>` | "seen before?", removing duplicates |
| key → value | `unordered_map<K, V>` | counts, first index of a value, grouping |
| ordered keys | `set` / `map` (balanced tree, O(log n)) | need sorted iteration or nearest key |

## The C++ API you need

```cpp
#include <cstdio>
#include <string>
#include <unordered_map>
#include <unordered_set>
#include <vector>
using namespace std;

int main() {
    // Counting: operator[] creates a value-initialised entry (0 for int) if the key is missing.
    unordered_map<char, int> freq;
    for (char c : string("banana")) freq[c]++;
    printf("a=%d n=%d b=%d\n", freq['a'], freq['n'], freq['b']);

    // Lookup WITHOUT inserting: use find() or count(), never operator[].
    if (freq.find('z') == freq.end()) printf("no z (and none was inserted: size=%zu)\n", freq.size());
    int z = freq['z'];                          // operator[] inserts a zero entry
    printf("freq['z'] = %d, size now %zu\n", z, freq.size());

    // Value -> index: remember where we saw each value.
    vector<int> a = {7, 2, 9, 2};
    unordered_map<int, int> firstIndex;
    for (int i = 0; i < (int)a.size(); ++i) firstIndex.emplace(a[i], i);   // emplace keeps the FIRST index
    printf("first index of 2: %d\n", firstIndex[2]);

    // Set: insert() returns {iterator, wasInserted}, so one call both checks and inserts.
    unordered_set<int> seen;
    for (int x : a) {
        if (!seen.insert(x).second) printf("duplicate: %d\n", x);
    }

    // Grouping: key -> vector of items.
    unordered_map<int, vector<string>> byLength;
    for (string w : {"hi", "cat", "yo", "dog"}) byLength[(int)w.size()].push_back(w);
    printf("words of length 3: %zu\n", byLength[3].size());
    return 0;
}
```

## Choosing the key

The key must capture *exactly* what makes two items "the same" for your problem:

| Items are "the same" when… | Key |
|---|---|
| they are equal values | the value itself |
| they are anagrams | the sorted string, or a 26-letter count signature |
| they belong to the same row/column/box | a string like `"r3:7"` or a combined integer `row * 9 + digit` |
| two coordinates match | `x * BIG + y` as a `long long`, or a `pair` with a custom hash |

`unordered_map` has no built-in hash for `pair` or `vector`. Either encode the key as a string or integer, or use `map` (ordered, O(log n)), which only needs `<`.

## Complexity

| Operation | Average | Worst |
|---|---|---|
| insert / erase / find | O(1) | O(n) |
| iterate all entries | O(n) | O(n) |
| memory | O(n) — with noticeable constant overhead per node |

## Common mistakes

| Mistake | Effect | Fix |
|---|---|---|
| `if (m[key])` to test membership | silently inserts the key | `m.count(key)` or `m.find(key) != m.end()` |
| Modifying the map while iterating with a range-for | invalid iterators, crashes | collect changes first, or use the iterator returned by `erase` |
| Expecting `unordered_map` to iterate in order | order is arbitrary | `map`, or sort the keys afterwards |
| Using a `char` count array but indexing with a negative `char` | out-of-bounds | index with `c - 'a'` for lowercase letters, or `(unsigned char)c` |
| Hashing a `vector` or `pair` | compile error | build a string/integer key or use `map` |

For a small, known alphabet (26 lowercase letters), a plain `int count[26]` is faster and simpler than a hash map.

:::quiz Hash maps and sets
? What does `if (m[k] > 0)` do when `k` is not in `unordered_map<int,int> m`?
- [x] inserts `k` with value 0, then compares 0 > 0
- [ ] throws an exception
- [ ] returns false without changing the map
> `operator[]` always creates the entry. Use `count` or `find` to test membership.

? Why is inserting into `unordered_map` O(1) *amortised* rather than O(1) every time?
- [x] occasional rehashes cost O(n), but they're rare enough that the average per insert stays constant
- [ ] because hashing strings is slow
- [ ] because collisions are resolved by sorting
> The table grows geometrically, so the total rehash work over n inserts is O(n).

? You need to group words that are anagrams of each other. Which key works?
- [ ] the word's length
- [ ] the first letter
- [x] the word's letters sorted, e.g. "eat" → "aet"
> All anagrams share the same sorted letters, and non-anagrams never do.

? You need the smallest key greater than x after many inserts. Which container?
- [ ] unordered_map
- [x] map (ordered) with upper_bound
- [ ] unordered_set
> Hash tables have no ordering, so they can't answer "next larger key" efficiently.
:::

## Learn more

- cppreference: [`std::unordered_map`](https://en.cppreference.com/w/cpp/container/unordered_map).
- *Introduction to Algorithms* (CLRS), chapter 11 "Hash Tables".
- Visualgo: [Hash Table visualisation](https://visualgo.net/en/hashtable).
