## binary-search
- concepts: binary-search, big-o
- warmup:

**What this problem tests:** writing binary search without off-by-one errors or infinite loops.

**Knowledge to have first**
- One loop shape you trust: `lo = 0, hi = n − 1, while (lo <= hi)`, with `mid = lo + (hi − lo) / 2`.
- Each branch must shrink the range (`lo = mid + 1` or `hi = mid − 1`).
- Why it's O(log n), and why the array must be sorted.

**C++ you'll use:** indices, `std::lower_bound` (to check your answer).

**Ask yourself before coding**
- What do `lo` and `hi` mean when the loop exits without finding the target? (`lo` is the insertion point.)

## search-a-2d-matrix
- concepts: binary-search, matrices
- warmup: binary-search/binary-search

**What this problem tests:** seeing a row-major sorted matrix as one sorted array of `m·n` elements.

**Knowledge to have first**
- Index mapping: element k is at `(k / n, k % n)`.
- Binary search over `[0, m·n − 1]`.
- The alternative: search for the row first, then within it.

**C++ you'll use:** `vector<vector<int>>`, integer `/` and `%`.

**Ask yourself before coding**
- Would this still work if only each row and each column were sorted (but rows didn't continue each other)? (No: that's the staircase search from the top-right corner.)

## koko-eating-bananas
- concepts: binary-search, number-math
- warmup: binary-search/binary-search

**What this problem tests:** **binary search on the answer**: search over speeds, not over the array.

**Knowledge to have first**
- Monotonic predicate: if speed k finishes in time, every faster speed does too.
- Find the smallest k where `canFinish(k)` is true, over the range [1, max pile].
- Ceiling division without floating point: `(p + k − 1) / k`.

**C++ you'll use:** `long long` hours total, `*max_element`.

**Ask yourself before coding**
- What's the cost? (O(n log maxPile).)

## find-minimum-in-rotated-sorted-array
- concepts: binary-search
- warmup: binary-search/binary-search

**What this problem tests:** binary search when the array is sorted "in two pieces".

**Knowledge to have first**
- Compare `a[mid]` with `a[hi]`: if it's larger, the minimum is to the right of mid; otherwise it's at mid or to the left.
- The loop `while (lo < hi)` with `hi = mid` (not `mid − 1`) keeps the candidate.
- Why comparing with `a[lo]` is trickier (an unrotated array breaks it).

**C++ you'll use:** indices only.

**Ask yourself before coding**
- What would duplicates break? (With `a[mid] == a[hi]` you can only shrink `hi` by one.)

## search-in-rotated-sorted-array
- concepts: binary-search
- warmup: binary-search/find-minimum-in-rotated-sorted-array

**What this problem tests:** deciding at each step which half is **sorted**, and whether the target lies inside it.

**Knowledge to have first**
- One half of `[lo, mid]` / `[mid, hi]` is always sorted.
- Range check: is `a[lo] <= target < a[mid]`?
- Alternatively: find the rotation point first (the warm-up), then binary search the correct part.

**C++ you'll use:** indices, careful `<` vs `<=`.

**Ask yourself before coding**
- Test with arrays of length 1 and 2. They break most off-by-one mistakes.

## time-based-key-value-store
- concepts: binary-search, hashing, ordered-containers, class-design
- warmup: binary-search/binary-search

**What this problem tests:** "latest value with timestamp ≤ t", which is an upper-bound search.

**Knowledge to have first**
- Timestamps for each key arrive increasing, so a vector per key stays sorted for free.
- `upper_bound(t)` then step back one gives "last ≤ t"; check it's not `begin()`.
- A `map<int,string>` per key does the same with `prev(m.upper_bound(t))`.

**C++ you'll use:** `unordered_map<string, vector<pair<int,string>>>`, `std::upper_bound` with a comparator, or `std::map`.

**Ask yourself before coding**
- What do you return when every stored time is > t? (`""`.)

## median-of-two-sorted-arrays
- concepts: binary-search
- warmup: binary-search/binary-search

**What this problem tests:** binary searching a **partition** so the left halves of both arrays together hold exactly half the elements, all ≤ the right halves.

**Knowledge to have first**
- Search on the shorter array: take i elements from A, and `half − i` from B.
- Valid partition: `A[i−1] <= B[j]` and `B[j−1] <= A[i]`, using ±∞ at the edges.
- Odd vs even total length when computing the median.

**C++ you'll use:** `INT_MIN`/`INT_MAX` sentinels (or `long long`), `std::max`/`std::min`, `double` result.

**Ask yourself before coding**
- Why search the shorter array? (j stays in range and the cost is O(log min(m, n)).)
