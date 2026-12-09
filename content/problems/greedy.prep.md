## maximum-subarray
- concepts: kadane, dp-intro
- warmup: sliding-window/best-time-to-buy-and-sell-stock

**What this problem tests:** Kadane's algorithm: extend the current run or start fresh.

**Knowledge to have first**
- `cur = max(x, cur + x)`; `best = max(best, cur)`.
- The DP view: the best subarray **ending at** i.
- Initialise with the first element, since all values may be negative.

**C++ you'll use:** two `int` (or `long long`) variables.

**Ask yourself before coding**
- How would you also return the subarray's start and end?

## jump-game
- concepts: greedy
- warmup:

**What this problem tests:** tracking the furthest reachable index.

**Knowledge to have first**
- `reach = max(reach, i + a[i])`; if `i > reach`, you're stuck.
- The backward alternative: move a "goal" leftwards whenever it's reachable.

**C++ you'll use:** a single loop with `std::max`.

**Ask yourself before coding**
- Why don't you need to try every jump length?

## jump-game-ii
- concepts: greedy, bfs
- warmup: greedy/jump-game

**What this problem tests:** counting jumps as BFS **levels** over ranges of indices.

**Knowledge to have first**
- `curEnd` = the furthest index reachable with the current number of jumps; `farthest` = the furthest reachable with one more.
- When `i == curEnd`, take a jump: `++jumps`, `curEnd = farthest`.
- Loop only to `n − 2`.

**C++ you'll use:** three integers.

**Ask yourself before coding**
- Why does the loop stop before the last index?

## gas-station
- concepts: greedy, prefix-sums
- warmup: greedy/maximum-subarray

**What this problem tests:** a one-pass greedy proven by a running-sum argument.

**Knowledge to have first**
- If total gas < total cost, there's no answer.
- When the running tank drops below 0 at i, no start in `[start, i]` works, so restart at `i + 1`.

**C++ you'll use:** `total`, `tank`, `start` integers.

**Ask yourself before coding**
- Can you explain why skipping over all of `[start, i]` is safe?

## hand-of-straights
- concepts: greedy, ordered-containers, hashing
- warmup: arrays-hashing/longest-consecutive-sequence

**What this problem tests:** greedily building groups from the **smallest** remaining card.

**Knowledge to have first**
- If n isn't divisible by the group size, the answer is false.
- The smallest card must start a group: use cards `x, x+1, …, x+k−1`, decrementing counts.
- An ordered `map<int,int>` gives the smallest key directly.

**C++ you'll use:** `map<int,int>`, `begin()->first`, `erase` when a count hits 0.

**Ask yourself before coding**
- Why must the smallest card start a group?

## merge-triplets-to-form-target-triplet
- concepts: greedy
- warmup: greedy/jump-game

**What this problem tests:** filtering out unusable items, then checking coverage.

**Knowledge to have first**
- A triplet with any component **greater** than the target can never be used (max only increases).
- Among the usable triplets, check that each target component is matched by some triplet.

**C++ you'll use:** a `bool found[3]` array.

**Ask yourself before coding**
- Why is merging every usable triplet harmless?

## partition-labels
- concepts: greedy, hashing
- warmup: intervals/merge-intervals

**What this problem tests:** extending a partition until it covers the last occurrence of every letter in it.

**Knowledge to have first**
- Precompute `last[c]` for each letter.
- Walk with `end = max(end, last[s[i]])`; when `i == end`, close the partition.
- It's interval merging in disguise.

**C++ you'll use:** `int last[26]`, `vector<int>` of sizes.

**Ask yourself before coding**
- Why does this give the **maximum** number of parts?

## valid-parenthesis-string
- concepts: greedy, stack
- warmup: stack/valid-parentheses

**What this problem tests:** tracking a **range** of possible open counts when `*` can be anything.

**Knowledge to have first**
- `lo` = the minimum possible number of open brackets, `hi` = the maximum.
- `(`: both +1. `)`: both −1. `*`: lo −1, hi +1. Clamp lo at 0; if hi < 0, fail.
- Valid if `lo == 0` at the end.
- An alternative: two stacks of indices (open brackets and stars).

**C++ you'll use:** two integers, `std::max`.

**Ask yourself before coding**
- Why is clamping `lo` at 0 allowed?
