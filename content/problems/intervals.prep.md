## merge-intervals
- concepts: intervals, sorting
- warmup:

**What this problem tests:** the core interval move: sort by start, then extend or start a new interval.

**Knowledge to have first**
- Sorting a `vector<vector<int>>` (lexicographic, so by start first).
- The overlap rule: the next start ≤ the current end.
- Extending with `max` (a later interval may be inside the current one).

**C++ you'll use:** `std::sort`, `merged.back()[1] = max(...)`.

**Ask yourself before coding**
- Do `[1,4]` and `[4,5]` merge? (Yes here: touching counts.)

## insert-interval
- concepts: intervals
- warmup: intervals/merge-intervals

**What this problem tests:** one linear pass over an already sorted list, in three phases.

**Knowledge to have first**
- Phase 1: copy intervals that end before the new one starts.
- Phase 2: merge all overlapping ones into the new interval (`min` start, `max` end).
- Phase 3: copy the rest.

**C++ you'll use:** an index `i` shared by three `while` loops.

**Ask yourself before coding**
- Why is re-sorting and merging (O(n log n)) unnecessary?

## non-overlapping-intervals
- concepts: intervals, greedy, sorting
- warmup: intervals/merge-intervals

**What this problem tests:** the greedy "keep the interval that ends first" rule.

**Knowledge to have first**
- Sort by **end**.
- Keep an interval if it starts at or after the last kept end; otherwise remove it.
- The exchange argument for why the earliest end is safe.

**C++ you'll use:** `std::sort` with a lambda comparing `[1]`.

**Ask yourself before coding**
- Why does sorting by start fail? (One long early interval blocks many short ones.)

## meeting-rooms
- concepts: intervals, sorting
- warmup: intervals/merge-intervals

**What this problem tests:** detecting any overlap after sorting.

**Knowledge to have first**
- After sorting by start, only **adjacent** meetings need checking.
- Touching meetings (`end == next start`) don't conflict.

**C++ you'll use:** `std::sort`, one loop.

**Ask yourself before coding**
- Why is checking adjacent pairs enough?

## meeting-rooms-ii
- concepts: intervals, heap, sorting
- warmup: intervals/meeting-rooms

**What this problem tests:** the maximum number of simultaneously active intervals.

**Knowledge to have first**
- A min-heap of end times: reuse a room if the earliest end ≤ the next start.
- Or a sweep line: sorted starts and sorted ends, with two pointers.
- At equal times, an ending meeting frees its room before a new one starts.

**C++ you'll use:** `priority_queue<int, vector<int>, greater<int>>`, or two sorted vectors.

**Ask yourself before coding**
- Can you explain the sweep-line version as a running counter?

## minimum-interval-to-include-each-query
- concepts: intervals, heap, sorting
- warmup: intervals/meeting-rooms-ii

**What this problem tests:** processing **offline**: sort the queries and the intervals, then sweep with a heap.

**Knowledge to have first**
- Sort the queries but remember their original indices.
- For each query in increasing order, add intervals with start ≤ q to a min-heap keyed by size, and pop those with end < q.
- The heap top is the smallest interval containing q.

**C++ you'll use:** `vector<pair<int,int>>` for (query, index), `priority_queue<pair<int,int>>` with `greater<>`.

**Ask yourself before coding**
- Why is it safe to discard an interval permanently once its end < q?
