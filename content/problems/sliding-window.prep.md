## best-time-to-buy-and-sell-stock
- concepts: sliding-window, kadane, greedy
- warmup:

**What this problem tests:** keeping the best "buy" seen so far, so that each day only needs one comparison.

**Knowledge to have first**
- Track the minimum price so far; today's profit is `price − minSoFar`.
- Why the buy must come before the sell, which the one-pass order handles naturally.
- The same idea as Kadane's algorithm on daily differences.

**C++ you'll use:** `INT_MAX`, `std::min`, `std::max`.

**Ask yourself before coding**
- What's the answer if prices only fall? (0.)

## longest-substring-without-repeating-characters
- concepts: sliding-window, hashing
- warmup: arrays-hashing/contains-duplicate

**What this problem tests:** the variable-size window: grow on the right, and shrink on the left until the window is valid again.

**Knowledge to have first**
- A window `[l, r]` and a count (or last-seen index) for each character.
- When `s[r]` is already in the window, move `l` past its previous occurrence.
- Each pointer only moves forward, so the total is O(n).

**C++ you'll use:** `int last[256]` filled with −1, or `unordered_map<char,int>`; `std::max`.

**Ask yourself before coding**
- With the last-seen version, why do you need `l = max(l, last[c] + 1)` rather than just `last[c] + 1`?

## longest-repeating-character-replacement
- concepts: sliding-window, hashing
- warmup: sliding-window/longest-substring-without-repeating-characters

**What this problem tests:** the window condition "length − count of the most frequent letter ≤ k".

**Knowledge to have first**
- Counts of 26 letters inside the window.
- Shrink while `(r − l + 1) − maxCount > k`.
- The subtle trick: `maxCount` never needs to decrease, because a smaller value could never produce a longer answer.

**C++ you'll use:** `int cnt[26]`, `std::max`.

**Ask yourself before coding**
- Can you explain why the stale `maxCount` doesn't produce a wrong answer?

## permutation-in-string
- concepts: sliding-window, hashing
- warmup: arrays-hashing/valid-anagram

**What this problem tests:** a **fixed-size** window compared against target counts.

**Knowledge to have first**
- Window size = `s1.size()`; slide by adding one character and removing one.
- Compare 26 counts (O(26) per step), or track the number of letters whose counts match (O(1) per step).
- Anagram checking (the warm-up).

**C++ you'll use:** `array<int,26>` (supports `==`), indices.

**Ask yourself before coding**
- What if `s1` is longer than `s2`?

## minimum-window-substring
- concepts: sliding-window, hashing
- warmup: sliding-window/permutation-in-string

**What this problem tests:** the "find the minimum valid window" template: expand until valid, then shrink while still valid.

**Knowledge to have first**
- `need[c]` counts from t, and a counter of how many characters are still missing.
- Expand r; when nothing is missing, record the window and move l to shrink it.
- Store the best start and length, not a substring (copies are slow).

**C++ you'll use:** `int need[128]`, `string::substr` once at the end.

**Ask yourself before coding**
- How do duplicates in t (e.g. "AABC") affect the "missing" counter?

## sliding-window-maximum
- concepts: queue-deque, sliding-window, heap
- warmup: sliding-window/best-time-to-buy-and-sell-stock

**What this problem tests:** the **monotonic deque**: the maximum of every window in O(n) total.

**Knowledge to have first**
- Store indices with decreasing values; pop from the back anything ≤ the new value.
- Pop from the front when that index has left the window (`front <= i − k`).
- The O(n log k) heap alternative with lazy deletion, for comparison.

**C++ you'll use:** `deque<int>`, `push_back`, `pop_back`, `pop_front`, `front`.

**Ask yourself before coding**
- Why is each index pushed and popped at most once?
