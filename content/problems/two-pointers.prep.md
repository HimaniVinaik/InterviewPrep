## valid-palindrome
- concepts: two-pointers, arrays-strings
- warmup: classics/reverse-string

**What this problem tests:** walking inwards from both ends while skipping characters that don't count.

**Knowledge to have first**
- The two-pointer loop `while (l < r)`, and moving each side independently.
- `<cctype>`: `isalnum` and `tolower` (cast the argument to `unsigned char`).
- Why comparing in place (O(1) space) beats building a cleaned copy (O(n) space).

**C++ you'll use:** `std::isalnum`, `std::tolower`, indices into a `const string&`.

**Ask yourself before coding**
- After skipping non-alphanumerics, can `l` pass `r`? Guard each inner skip loop with `l < r`.

## two-sum-ii-input-array-is-sorted
- concepts: two-pointers, binary-search
- warmup: arrays-hashing/two-sum

**What this problem tests:** using sorted order to throw away one candidate per step, giving O(n) time and O(1) space.

**Knowledge to have first**
- Opposite-end pointers: if the sum is too small, move the left pointer right; if too big, move the right pointer left.
- Why this never skips the answer: when the sum is too small, the left value can't pair with anything at or to the left of `r`.
- The answer is **1-indexed**.

**C++ you'll use:** `vector<int>`, two indices, `long long` for the sum if values are large.

**Ask yourself before coding**
- How does this compare with the hash map version of two sum? (Same time, but O(1) space, and it needs sorted input.)

## 3sum
- concepts: two-pointers, sorting
- warmup: two-pointers/two-sum-ii-input-array-is-sorted

**What this problem tests:** reducing 3-sum to "fix one number, then two-sum on the rest", while skipping duplicates.

**Knowledge to have first**
- Sorting first: O(n log n) is free compared with the O(n²) total.
- The two-sum-on-a-sorted-array sweep (the warm-up).
- Skipping duplicates: skip equal values of the fixed element, and after recording a triple, skip equal values on both pointers.

**C++ you'll use:** `std::sort`, `vector<vector<int>>`, `while (l < r && a[l] == a[l-1]) ++l;`.

**Ask yourself before coding**
- Can you stop early when the fixed element is > 0?
- Why does a set of triples work, but is slower and clumsier than skipping duplicates?

## container-with-most-water
- concepts: two-pointers, greedy
- warmup: two-pointers/two-sum-ii-input-array-is-sorted

**What this problem tests:** proving that moving the **shorter** wall inwards can never lose the best answer.

**Knowledge to have first**
- Area = `min(h[l], h[r]) * (r - l)`.
- The exchange argument: the shorter wall can't form a bigger container with any wall closer in, since the width shrinks and the height is capped by that shorter wall.
- An O(n²) brute force to check your reasoning.

**C++ you'll use:** two indices, `std::min`, `std::max`, `long long` if heights × widths are large.

**Ask yourself before coding**
- If both walls are equal, which do you move? (Either; explain why.)

## trapping-rain-water
- concepts: two-pointers, prefix-sums, monotonic-stack
- warmup: two-pointers/container-with-most-water

**What this problem tests:** seeing that water above bar i is `min(maxLeft, maxRight) − h[i]`, then computing it without extra arrays.

**Knowledge to have first**
- Prefix maximum and suffix maximum arrays (an O(n) space version that's easy to get right).
- The two-pointer upgrade: whichever side has the smaller running max is the limiting side, so that side's water is already known.
- An alternative: a monotonic stack that fills "valleys" layer by layer.

**C++ you'll use:** `vector<int> leftMax, rightMax`, or two pointers with `lmax`/`rmax`.

**Ask yourself before coding**
- Why is it safe to settle the left bar when `lmax < rmax`, even though you don't know the true right maximum?

## move-zeroes
- concepts: two-pointers, arrays-strings
- warmup: classics/remove-duplicates-from-sorted-array

**What this problem tests:** the read/write pointer pattern: compact the wanted elements to the front, keeping their order.

**Knowledge to have first**
- A "write" index that only advances when you keep an element.
- Either fill the tail with zeros afterwards, or `swap` as you go (fewer writes).
- Stable vs unstable rearrangement.

**C++ you'll use:** `std::swap`, an index `w`; for comparison, `std::stable_partition`.

**Ask yourself before coding**
- How many writes does each approach do when the array has almost no zeros?
