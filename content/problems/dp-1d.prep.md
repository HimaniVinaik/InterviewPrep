## climbing-stairs
- concepts: dp-intro, recursion
- warmup: classics/fibonacci-number

**What this problem tests:** the first DP recurrence: the last step was 1 or 2.

**Knowledge to have first**
- `ways(n) = ways(n − 1) + ways(n − 2)`, with `ways(0) = ways(1) = 1`.
- Why plain recursion is exponential and memoisation makes it O(n).
- Rolling two variables for O(1) space.

**C++ you'll use:** two `int` variables, or `vector<int> memo`.

**Ask yourself before coding**
- What if you could climb 1, 2 or 3 steps?

## min-cost-climbing-stairs
- concepts: dp-intro
- warmup: dp-1d/climbing-stairs

**What this problem tests:** the same shape as climbing stairs, with `min` and costs instead of counts.

**Knowledge to have first**
- `dp[i]` = the minimum cost to **reach** step i: `min(dp[i−1] + cost[i−1], dp[i−2] + cost[i−2])`.
- You may start at step 0 or 1 for free; the top is index n.

**C++ you'll use:** `std::min`, two rolling variables.

**Ask yourself before coding**
- Write the state in words first. Is it "cost to reach i" or "cost to leave from i"?

## house-robber
- concepts: dp-intro
- warmup: dp-1d/climbing-stairs

**What this problem tests:** a take/skip decision with an adjacency constraint.

**Knowledge to have first**
- `dp[i] = max(dp[i−1], dp[i−2] + a[i])`: skip house i, or rob it.
- Rolling variables `prev2`, `prev1`.

**C++ you'll use:** `std::max`.

**Ask yourself before coding**
- Why would greedily taking all the even- or odd-indexed houses fail?

## house-robber-ii
- concepts: dp-intro
- warmup: dp-1d/house-robber

**What this problem tests:** breaking a circular constraint into two linear problems.

**Knowledge to have first**
- The first and last houses can't both be robbed: solve `[0, n−2]` and `[1, n−1]` and take the max.
- Handle n = 1 separately.

**C++ you'll use:** a helper `rob(a, lo, hi)`.

**Ask yourself before coding**
- Why do these two ranges cover every valid choice?

## longest-palindromic-substring
- concepts: interval-dp, two-pointers
- warmup: two-pointers/valid-palindrome

**What this problem tests:** expanding around every centre (2n − 1 of them).

**Knowledge to have first**
- Odd-length (centre at a character) and even-length (centre between two) palindromes.
- Expand while the characters match; record the best start and length.
- The `pal[l][r]` DP table as an alternative (O(n²) memory).

**C++ you'll use:** a helper returning the length, `s.substr` once at the end.

**Ask yourself before coding**
- Why is expanding around centres O(n²) time but O(1) space?

## palindromic-substrings
- concepts: interval-dp, two-pointers
- warmup: dp-1d/longest-palindromic-substring

**What this problem tests:** counting instead of maximising: each successful expansion is one palindrome.

**Knowledge to have first**
- The same 2n − 1 centres; count every step of expansion that still matches.

**C++ you'll use:** two pointers per centre.

**Ask yourself before coding**
- How many palindromic substrings does "aaa" have? (6.)

## decode-ways
- concepts: dp-intro, string-parsing
- warmup: dp-1d/climbing-stairs

**What this problem tests:** climbing stairs with validity conditions on each step.

**Knowledge to have first**
- `dp[i]` = the number of ways to decode the first i characters.
- One digit is valid if it's not `'0'`; two digits are valid if they form 10..26.
- `dp[0] = 1` (the empty prefix).

**C++ you'll use:** `s[i−1] - '0'`, two rolling variables.

**Ask yourself before coding**
- What should "06" or "100" return? (0.)

## coin-change
- concepts: knapsack, dp-intro
- warmup: dp-1d/climbing-stairs

**What this problem tests:** unbounded knapsack minimising the number of coins.

**Knowledge to have first**
- `dp[x] = min over coins c ≤ x of dp[x − c] + 1`, with `dp[0] = 0`.
- An "unreachable" sentinel (`amount + 1` or `INT_MAX`, guarded against overflow).
- Why greedy (largest coin first) fails, e.g. for {1, 3, 4}, amount 6.

**C++ you'll use:** `vector<int> dp(amount + 1, amount + 1)`.

**Ask yourself before coding**
- How is this BFS in disguise? (Amounts are nodes; each coin is an edge.)

## maximum-product-subarray
- concepts: kadane, dp-intro
- warmup: greedy/maximum-subarray

**What this problem tests:** Kadane's algorithm, but tracking **both** the max and the min, because a negative number swaps them.

**Knowledge to have first**
- At each x: `newMax = max(x, x·max, x·min)`, `newMin = min(x, x·max, x·min)`.
- Compute both from the **old** values before assigning.
- A zero resets everything.

**C++ you'll use:** `std::max({a, b, c})`, `std::min({…})`.

**Ask yourself before coding**
- Why isn't tracking only the maximum enough?

## word-break
- concepts: dp-intro, hashing, trie
- warmup: dp-1d/decode-ways

**What this problem tests:** prefix DP with a dictionary lookup.

**Knowledge to have first**
- `dp[i]` = can `s[0..i)` be split? True if some `j < i` has `dp[j]` and `s[j..i)` is a word.
- Limit j to within the longest word's length.
- `unordered_set<string>` for lookups, or a trie to walk forwards.

**C++ you'll use:** `vector<bool> dp(n + 1)`, `s.substr(j, i − j)`.

**Ask yourself before coding**
- What's the cost with and without the max-word-length limit?

## longest-increasing-subsequence
- concepts: dp-intro, binary-search
- warmup: dp-1d/climbing-stairs

**What this problem tests:** the "ending at i" state (O(n²)), and the patience-sorting upgrade (O(n log n)).

**Knowledge to have first**
- `dp[i] = 1 + max dp[j]` for `j < i` with `a[j] < a[i]`; the answer is the max over all i.
- The O(n log n) idea: `tails[k]` = the smallest tail of an increasing subsequence of length k + 1; use `lower_bound` to update it.

**C++ you'll use:** `std::lower_bound`, `vector<int> tails`.

**Ask yourself before coding**
- Is `tails` itself a valid subsequence? (No, only its length is meaningful.)

## partition-equal-subset-sum
- concepts: knapsack
- warmup: dp-1d/coin-change

**What this problem tests:** 0/1 subset sum, with the descending capacity loop.

**Knowledge to have first**
- If the total is odd, the answer is false; otherwise, is total/2 reachable?
- `can[c] |= can[c − x]`, looping c **downwards** so each number is used once.
- `bitset` as a fast alternative: `bits |= bits << x`.

**C++ you'll use:** `vector<bool>` or `bitset<10001>`.

**Ask yourself before coding**
- What goes wrong if the inner loop runs upwards?
