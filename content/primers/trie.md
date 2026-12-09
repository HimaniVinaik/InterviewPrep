# Tries (Prefix Trees)

> **Key idea:** A trie stores strings character by character along paths from the root. Each node is "the set of words with this prefix". Insert, search and prefix-check all cost **O(length of the word)**, regardless of how many words are stored. Use one when a problem is about **prefixes**: autocomplete, "does any word start with…", wildcard search, or searching many words in a grid at once.

## The node

```cpp
// no-test (reference)
struct Node {
    Node* child[26] = {};   // fixed array for lowercase a–z: fast, simple
    bool isEnd = false;     // a word ends exactly here
};
// For large or unknown alphabets: unordered_map<char, Node*> child;
```

`isEnd` matters: inserting "apple" creates a path through "app", but "app" isn't a word unless it was inserted itself.

## Operations

| Operation | Walk | Returns |
|---|---|---|
| insert(w) | create missing children along w | mark the last node `isEnd` |
| search(w) | follow w; fail on a missing child | `isEnd` of the last node |
| startsWith(p) | follow p | true if the walk succeeds |
| wildcard `.` | at a `.`, try **every** child (DFS) | |

## Trie + DFS on a grid (word search II)

Instead of searching for each word separately, insert **all** words into a trie and run one DFS from each cell, walking the trie alongside the grid. A path that leaves the trie is abandoned immediately, which is the big saving. When a word is found, record it and clear its `isEnd` so it isn't reported twice. Pruning empty branches speeds it up further.

```cpp
#include <cstdio>
#include <memory>
#include <string>
#include <vector>
using namespace std;

struct Trie {
    struct Node {
        unique_ptr<Node> child[26];
        bool isEnd = false;
    };
    Node root;

    void insert(const string& w) {
        Node* n = &root;
        for (char c : w) {
            auto& next = n->child[c - 'a'];
            if (!next) next = make_unique<Node>();
            n = next.get();
        }
        n->isEnd = true;
    }
    const Node* walk(const string& s) const {
        const Node* n = &root;
        for (char c : s) {
            n = n->child[c - 'a'].get();
            if (!n) return nullptr;
        }
        return n;
    }
    bool search(const string& w) const { const Node* n = walk(w); return n && n->isEnd; }
    bool startsWith(const string& p) const { return walk(p) != nullptr; }

    bool match(const string& w, size_t i, const Node* n) const {      // '.' matches any letter
        if (i == w.size()) return n->isEnd;
        if (w[i] == '.') {
            for (const auto& ch : n->child)
                if (ch && match(w, i + 1, ch.get())) return true;
            return false;
        }
        const Node* next = n->child[w[i] - 'a'].get();
        return next && match(w, i + 1, next);
    }
};

int main() {
    Trie t;
    for (const char* w : {"apple", "app", "bad", "dad", "mad"}) t.insert(w);
    t.insert("apply");
    printf("search apple %d, search appl %d, startsWith appl %d\n",
           t.search("apple"), t.search("appl"), t.startsWith("appl"));
    printf("match .ad %d, match b.. %d, match ..e %d\n",
           t.match(".ad", 0, &t.root), t.match("b..", 0, &t.root), t.match("..e", 0, &t.root));
    return 0;
}
```

(`unique_ptr` frees every node automatically. In an interview, raw `new` is fine if you mention cleanup.)

## Complexity

- Time: O(L) per insert/search for a word of length L.
- Space: up to O(total characters × alphabet size) with fixed arrays.
- A wildcard search can branch at each `.`: O(26^dots × L) worst case.

## Common mistakes

| Mistake | Fix |
|---|---|
| treating any reached node as a word | check `isEnd` for `search`; not for `startsWith` |
| `c - 'a'` on uppercase or other characters | check the input alphabet; use a map if it's large |
| reporting the same word twice in word search II | clear `isEnd` (or use a set) after finding it |
| one DFS per word in word search | one trie, one DFS per cell |
| leaking nodes | `unique_ptr`, or a node pool (vector of nodes with integer indices) |

:::quiz Tries
? After inserting only "apple", what does search("app") return?
- [x] false, because the node for "app" isn't marked as a word end
- [ ] true, because the path exists
- [ ] undefined behaviour
> startsWith("app") is true; search("app") is false.

? What's the cost of searching for a word of length L in a trie holding n words?
- [x] O(L)
- [ ] O(L log n)
- [ ] O(n·L)
> It doesn't depend on n at all.

? Word search II: why build a trie of all the words?
- [x] one DFS explores all words at once and abandons a path as soon as no word has that prefix
- [ ] tries use less memory than strings
- [ ] so the grid can be sorted
> Shared prefixes are explored once, and dead prefixes are pruned immediately.
:::

## Learn more

- [Wikipedia: Trie](https://en.wikipedia.org/wiki/Trie).
- [CP-Algorithms: Aho–Corasick](https://cp-algorithms.com/string/aho_corasick.html) (a trie with failure links, for matching many patterns at once).
