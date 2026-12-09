## implement-trie-prefix-tree
- concepts: trie, class-design
- warmup:

**What this problem tests:** building the trie data structure itself.

**Knowledge to have first**
- A node has 26 child pointers and an `isEnd` flag.
- insert / search / startsWith all walk the word character by character.
- `search` checks `isEnd`; `startsWith` doesn't.

**C++ you'll use:** `struct Node { Node* child[26] = {}; bool isEnd = false; };` or `unique_ptr`.

**Ask yourself before coding**
- How would you free the memory? (A destructor that deletes children recursively, or `unique_ptr`.)

## design-add-and-search-words-data-structure
- concepts: trie, backtracking, recursion
- warmup: tries/implement-trie-prefix-tree

**What this problem tests:** handling a `.` wildcard with DFS through the trie.

**Knowledge to have first**
- A normal trie insert.
- A recursive search with the index into the word: a `.` tries every non-null child.
- Worst-case cost grows with the number of dots.

**C++ you'll use:** `bool dfs(const string& w, int i, Node* n)`.

**Ask yourself before coding**
- Why would a hash set of words make `.` searches slow?

## word-search-ii
- concepts: trie, backtracking, graphs
- warmup: backtracking/word-search

**What this problem tests:** combining a trie with grid backtracking, so all words are searched in one pass.

**Knowledge to have first**
- Grid DFS with temporary marking (`board[r][c] = '#'`, then restore).
- Walk the trie node alongside the DFS; stop as soon as the child is missing.
- Store the word at its end node, and clear it once found to avoid duplicates.

**C++ you'll use:** a trie with `string* word` or `string word` per node, a recursive DFS.

**Ask yourself before coding**
- How does pruning trie nodes after their words are found speed things up?
