## contains-duplicate
- concepts: big-o, hashing, sorting
- warmup:

**What this problem tests:** whether you can replace "compare every pair" (O(n²)) with a data structure that remembers what you've already seen.

**Knowledge to have first**
- How to count the work done by nested loops, and why O(n²) is too slow for n = 10⁵.
- What a hash set gives you: O(1) average insert and lookup, and what `insert(x).second` returns.
- The trade-off between a hash set (O(n) extra memory) and sorting (O(n log n) time, little extra memory). After sorting, equal values sit next to each other.

**C++ you'll use:** `unordered_set<int>`, `insert`, `count`, `std::sort`.

**Ask yourself before coding**
- Can I stop as soon as I find the first duplicate?
- Does the problem care about memory, or may I modify the input?

## valid-anagram
- concepts: hashing, arrays-strings, sorting
- warmup: arrays-hashing/contains-duplicate

**What this problem tests:** comparing two strings as *multisets* of characters, ignoring order.

**Knowledge to have first**
- Characters are small integers: `c - 'a'` maps `'a'..'z'` to `0..25`, so an `int count[26]` can act as a tiny hash map.
- Counting with a map or array: increment for one string, decrement for the other.
- Sorting both strings is a simpler O(n log n) alternative.
- If lengths differ, the answer is immediately false.

**C++ you'll use:** `std::array<int,26>` or `int cnt[26]{}`, `string::size()`, `std::sort` on a string.

**Ask yourself before coding**
- What changes if the input can contain any Unicode/byte value instead of lowercase letters? (Use `unordered_map<char,int>` or a 256-entry array indexed by `unsigned char`.)

## two-sum
- concepts: hashing, big-o
- warmup: arrays-hashing/contains-duplicate

**What this problem tests:** turning "is there an earlier element equal to `target − x`?" into a single hash-map lookup.

**Knowledge to have first**
- A hash map from **value → index**, so you can return positions, not just values.
- The idea of a *complement*: for each `x`, the partner you need is `target - x`.
- Order of operations: check for the complement **before** inserting the current element, so an element is never paired with itself.

**C++ you'll use:** `unordered_map<int,int>`, `find`, `operator[]`, returning `vector<int>{i, j}`.

**Ask yourself before coding**
- What happens with duplicates like `[3, 3]`, target 6?
- Could `target - x` overflow `int` with extreme values? (With the usual constraints it can't, but say so.)

## group-anagrams
- concepts: hashing, sorting, arrays-strings
- warmup: arrays-hashing/valid-anagram

**What this problem tests:** choosing a **canonical key** so that all items that "belong together" map to the same hash-map entry.

**Knowledge to have first**
- Valid Anagram: two words are anagrams exactly when their sorted letters, or their letter counts, are equal.
- A map from key → `vector<string>` to collect each group.
- Building a key from a 26-count array (e.g. joining the counts with `#`) avoids the O(k log k) sort of each word.

**C++ you'll use:** `unordered_map<string, vector<string>>`, `std::sort` on a copy of the word, `std::move` when moving the groups into the result.

**Ask yourself before coding**
- What is the cost per word for each key choice, and which dominates for long words?

## top-k-frequent-elements
- concepts: hashing, heap, sorting
- warmup: arrays-hashing/valid-anagram

**What this problem tests:** counting, then selecting the k largest counts without fully sorting everything.

**Knowledge to have first**
- Counting occurrences with `unordered_map<int,int>`.
- A **min-heap of size k**: keep the k best seen so far, evicting the smallest. That's O(n log k).
- **Bucket sort** by frequency: frequencies lie in `1..n`, so an array of n+1 buckets gives O(n).
- How `std::priority_queue` orders pairs, and how to flip it into a min-heap with `greater<>`.

**C++ you'll use:** `unordered_map`, `priority_queue<pair<int,int>, vector<pair<int,int>>, greater<>>`, `vector<vector<int>> buckets(n + 1)`.

**Ask yourself before coding**
- Why is a heap of size k better than sorting all distinct values when k is small?

## product-of-array-except-self
- concepts: prefix-sums, arrays-strings
- warmup: classics/rotate-array

**What this problem tests:** combining information from the left and the right of each index without division.

**Knowledge to have first**
- **Prefix products:** `left[i]` = product of everything before i; **suffix products:** `right[i]` = product of everything after i. The answer is `left[i] * right[i]`.
- Why division is banned (and dangerous): a zero in the input breaks it.
- Reusing the output array to hold one of the passes, so extra space is O(1) besides the output.

**C++ you'll use:** two `for` loops (forward and backward) over a `vector<int>`.

**Ask yourself before coding**
- What should the answer be at an index next to one zero? With two zeros in the array?

## valid-sudoku
- concepts: hashing, matrices
- warmup: arrays-hashing/contains-duplicate

**What this problem tests:** detecting duplicates in many overlapping groups (rows, columns, boxes) at once.

**Knowledge to have first**
- 2-D indexing `board[r][c]`, and computing a 3×3 box id: `(r / 3) * 3 + c / 3`.
- One "seen" structure per group, e.g. `bool row[9][9]` indexed by `[r][digit]`, or a set of encoded strings.
- Characters `'1'..'9'` to integers: `ch - '1'` gives 0..8. Skip `'.'` cells.

**C++ you'll use:** fixed-size `bool` arrays or bitmasks (`int` with bits 0–8), integer division.

**Ask yourself before coding**
- Do you need to *solve* the sudoku? (No — only check the filled cells.)

## encode-and-decode-strings
- concepts: string-parsing, arrays-strings
- warmup: classics/longest-common-prefix

**What this problem tests:** designing a serialisation format that works for **any** content, including your delimiter.

**Knowledge to have first**
- Why a plain delimiter (e.g. `,`) fails: the strings may contain it.
- **Length-prefix encoding:** write each string's length, a separator, then the raw characters. The decoder reads the number first, so it knows exactly how many characters follow.
- Parsing integers from a string with an index pointer, and `string::substr(pos, len)`.

**C++ you'll use:** `std::to_string`, `string::find(ch, pos)`, `std::stoi`, `substr`.

**Ask yourself before coding**
- Does your format handle empty strings, and an empty list?

## longest-consecutive-sequence
- concepts: hashing, big-o
- warmup: arrays-hashing/contains-duplicate

**What this problem tests:** achieving O(n) where sorting would give O(n log n), using a set and a "only start at the beginning of a run" rule.

**Knowledge to have first**
- `unordered_set` membership checks in O(1).
- The idea of counting a run only from its **start** (a value `x` with no `x − 1` in the set). That makes the total work O(n), even though there is a loop inside a loop.
- Amortised reasoning: each value is visited by an inner loop at most once overall.

**C++ you'll use:** `unordered_set<int>(nums.begin(), nums.end())`, `count`.

**Ask yourself before coding**
- Why would starting a count from *every* element be O(n²) in the worst case?
- How are duplicates in the input handled?
