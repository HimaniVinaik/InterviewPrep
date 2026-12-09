## fizz-buzz
- concepts: number-math, cpp-stl
- warmup:

**What this problem tests:** control flow and the order of checks.

**Knowledge to have first**
- Check divisibility by 15 (or both 3 and 5) **first**.
- `std::to_string` for numbers.

**C++ you'll use:** `vector<string>`, `%`, `to_string`.

**Ask yourself before coding**
- How would you make it easy to add "7 → Bazz"? (Build the string from a list of rules.)

## two-sum
- concepts: hashing, big-o
- warmup: classics/fizz-buzz

**What this problem tests:** replacing a nested loop with a hash-map lookup for the complement.

**Knowledge to have first**
- For each x, look up `target − x` among the values seen so far, then insert x.
- Look up before inserting, so an element isn't paired with itself.

**C++ you'll use:** `unordered_map<int,int>` (value → index).

**Ask yourself before coding**
- What changes if the array is sorted? (Two pointers, O(1) space.)

## reverse-string
- concepts: two-pointers, arrays-strings
- warmup:

**What this problem tests:** in-place swapping from both ends.

**Knowledge to have first**
- `while (l < r) swap(s[l++], s[r--]);`.
- O(1) extra space.

**C++ you'll use:** `std::swap`, or `std::reverse`.

**Ask yourself before coding**
- What about an odd length: does the middle need handling?

## palindrome-number
- concepts: number-math
- warmup: classics/reverse-string

**What this problem tests:** digit manipulation without converting to a string.

**Knowledge to have first**
- Negative numbers and numbers ending in 0 (except 0 itself) aren't palindromes.
- Reverse only **half** the digits: stop when `reversed >= x`, then compare `x == reversed || x == reversed / 10`.

**C++ you'll use:** `%`, `/`.

**Ask yourself before coding**
- Why does reversing only half avoid overflow?

## fibonacci-number
- concepts: recursion, dp-intro
- warmup:

**What this problem tests:** seeing why naive recursion is exponential, and fixing it.

**Knowledge to have first**
- The recursion tree recomputes the same values many times.
- Memoisation or two rolling variables give O(n).
- (Matrix exponentiation gives O(log n), but that's rarely needed.)

**C++ you'll use:** two `int` variables.

**Ask yourself before coding**
- How many calls does naive recursion make for n = 30? (About 2.7 million.)

## roman-to-integer
- concepts: string-parsing, hashing
- warmup: classics/fizz-buzz

**What this problem tests:** the subtractive rule: a smaller value before a larger one is subtracted.

**Knowledge to have first**
- A lookup from character to value (a `switch` or an array).
- If `value(s[i]) < value(s[i+1])`, subtract it; otherwise add it.

**C++ you'll use:** a helper `int val(char)`.

**Ask yourself before coding**
- Can you do it scanning right to left instead?

## longest-common-prefix
- concepts: arrays-strings
- warmup: classics/reverse-string

**What this problem tests:** vertical scanning of characters across strings.

**Knowledge to have first**
- Compare column by column against the first string; stop at the first mismatch or the end of any string.
- Alternative: sort, then compare only the first and last strings.

**C++ you'll use:** `string::substr`, index bounds.

**Ask yourself before coding**
- What if the list contains an empty string?

## remove-duplicates-from-sorted-array
- concepts: two-pointers, arrays-strings
- warmup: classics/reverse-string

**What this problem tests:** the read/write pointer pattern on a sorted array.

**Knowledge to have first**
- Write index w; copy `a[r]` when it differs from `a[w − 1]`.
- Return the new length; elements after it don't matter.

**C++ you'll use:** indices; compare with `std::unique`.

**Ask yourself before coding**
- How would you allow each value at most twice? (Compare with `a[w − 2]`.)

## merge-sorted-array
- concepts: two-pointers, sorting
- warmup: classics/remove-duplicates-from-sorted-array

**What this problem tests:** merging in place by filling from the **back**.

**Knowledge to have first**
- Three pointers: the end of nums1's data, the end of nums2, and the write position at the end.
- Writing from the back never overwrites unread data.
- Only leftover nums2 elements need copying at the end.

**C++ you'll use:** indices `i = m − 1`, `j = n − 1`, `k = m + n − 1`.

**Ask yourself before coding**
- Why would merging from the front need extra space?

## majority-element
- concepts: hashing, sorting
- warmup: classics/two-sum

**What this problem tests:** the Boyer–Moore voting algorithm (O(1) space).

**Knowledge to have first**
- Keep a candidate and a count: matching values increment it, others decrement it; at 0, switch candidate.
- Why it works: the majority outnumbers all the others combined.
- Alternatives: a hash map of counts, or sorting and taking the middle element.

**C++ you'll use:** two integers.

**Ask yourself before coding**
- If a majority isn't guaranteed, what extra pass do you need?

## count-primes
- concepts: number-math
- warmup: classics/fizz-buzz

**What this problem tests:** the Sieve of Eratosthenes.

**Knowledge to have first**
- Mark multiples of each prime p starting at `p*p`.
- Only sieve up to √n.
- Cost: O(n log log n).

**C++ you'll use:** `vector<bool> composite(n)`, `long long` for `p*p` if n is large.

**Ask yourself before coding**
- Why start at `p*p` rather than `2p`?

## rotate-array
- concepts: arrays-strings, two-pointers
- warmup: classics/reverse-string

**What this problem tests:** the three-reversal trick for an in-place rotation.

**Knowledge to have first**
- `k %= n` first.
- Reverse all, reverse the first k, reverse the rest.
- Alternative: an extra array with `out[(i + k) % n] = a[i]`.

**C++ you'll use:** `std::reverse`, or `std::rotate`.

**Ask yourself before coding**
- What happens if you forget `k %= n` and k > n?

## first-unique-character-in-a-string
- concepts: hashing, arrays-strings
- warmup: classics/two-sum

**What this problem tests:** two passes: count first, then find the first character with count 1.

**Knowledge to have first**
- `int cnt[26]` indexed by `c − 'a'`.
- The second pass scans the **string** in order, not the counts.

**C++ you'll use:** an array of counts.

**Ask yourself before coding**
- How would you handle a stream where you can't do a second pass?

## find-the-index-of-the-first-occurrence-in-a-string
- concepts: arrays-strings, hashing
- warmup: classics/longest-common-prefix

**What this problem tests:** substring search: brute force O(n·m), and knowing faster options exist.

**Knowledge to have first**
- Try each start position `i ≤ n − m`, then compare characters.
- KMP (prefix function) or Rabin–Karp (a rolling hash) for O(n + m).
- `string::find` for comparison.

**C++ you'll use:** indices, `s.compare(i, m, t)`.

**Ask yourself before coding**
- What should an empty needle return? (0.)

## pascals-triangle
- concepts: dp-intro, arrays-strings
- warmup: classics/fibonacci-number

**What this problem tests:** building each row from the previous one.

**Knowledge to have first**
- Each row starts and ends with 1; inner values are `prev[j−1] + prev[j]`.
- Building one row in place from right to left.

**C++ you'll use:** `vector<vector<int>>`.

**Ask yourself before coding**
- How would you get only the k-th row in O(k) space?

## sqrtx
- concepts: binary-search, number-math
- warmup: binary-search/binary-search

**What this problem tests:** binary search on the answer, with overflow care.

**Knowledge to have first**
- Find the largest m with `m*m <= x`; compute `m*m` in `long long` (or compare `m <= x / m`).
- Newton's method as an alternative.

**C++ you'll use:** `long long`, the binary search template.

**Ask yourself before coding**
- What are good initial bounds? (0 and x, or x/2 + 1.)

## add-binary
- concepts: string-parsing, number-math
- warmup: classics/reverse-string

**What this problem tests:** addition with a carry, digit by digit, from the right.

**Knowledge to have first**
- Loop while either string has digits or `carry` is non-zero.
- `sum = a + b + carry`, digit `sum % 2`, carry `sum / 2`.
- Build the result backwards, then reverse it.

**C++ you'll use:** `push_back`, `std::reverse`.

**Ask yourself before coding**
- Why not convert to integers? (Strings can be thousands of digits long.)

## implement-queue-using-stacks
- concepts: stack, queue-deque, class-design
- warmup: stack/valid-parentheses

**What this problem tests:** amortised analysis: two stacks give O(1) amortised queue operations.

**Knowledge to have first**
- Push to `in`. To pop or peek, if `out` is empty, move everything from `in` to `out`.
- Each element moves at most once.

**C++ you'll use:** two `stack<int>`.

**Ask yourself before coding**
- Why is moving only when `out` is empty essential?

## sort-colors
- concepts: two-pointers, sorting
- warmup: classics/remove-duplicates-from-sorted-array

**What this problem tests:** the Dutch national flag partition, in one pass.

**Knowledge to have first**
- Three pointers: `lo` (next 0), `mid` (current), `hi` (next 2).
- On a 2, swap with `hi` and **don't** advance `mid`; the swapped-in value hasn't been examined yet.
- The two-pass counting sort as an alternative.

**C++ you'll use:** `std::swap`.

**Ask yourself before coding**
- Why does `mid` advance after swapping a 0, but not after swapping a 2?

## intersection-of-two-arrays-ii
- concepts: hashing, sorting, two-pointers
- warmup: classics/two-sum

**What this problem tests:** multiset intersection: count, then consume.

**Knowledge to have first**
- Count the smaller array in a hash map; for each element of the other, emit it if the count > 0 and decrement.
- If both arrays are sorted: two pointers.

**C++ you'll use:** `unordered_map<int,int>`.

**Ask yourself before coding**
- If one array is on disk and too big for memory, which array goes in the map?
