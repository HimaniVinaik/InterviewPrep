# Interval Problems

> **Key idea:** Interval problems become simple once the intervals are **sorted**: by start for merging and inserting, by **end** for choosing the most non-overlapping intervals. For "how many overlap at once?" questions, use a **sweep line** over start/end events or a min-heap of end times.

## Overlap test

Two closed intervals `[a, b]` and `[c, d]` overlap iff `a <= d && c <= b`. Check whether touching endpoints (b == c) count as overlapping in your problem: meetings `[1,2]` and `[2,3]` usually don't conflict.

## The patterns

| Question | Technique |
|---|---|
| merge overlapping intervals | sort by start; extend the last merged interval while the next one starts ≤ its end |
| insert a new interval into a sorted list | three phases: before, overlapping (merge), after |
| remove the fewest to make the rest non-overlapping | sort by **end**; greedily keep each interval that starts after the last kept end |
| can one person attend all meetings? | sort by start; check neighbours |
| minimum meeting rooms | min-heap of end times, or two sorted arrays (starts, ends) with two pointers |
| for each query point, the smallest interval containing it | sort the queries and intervals, then a min-heap by size |

## Why sort by end for "keep the most"?

Choosing the interval that **finishes first** leaves the most room for the rest. Exchange argument: an optimal solution can always swap its first interval for the earliest-ending one without creating overlaps.

## Sweep line

Turn each interval into two events: (start, +1) and (end, −1). Sort them, processing end events **before** start events at the same time when touching doesn't count. The running sum is the number of active intervals, and its maximum is the number of rooms needed.

```cpp
#include <algorithm>
#include <cstdio>
#include <functional>
#include <queue>
#include <vector>
using namespace std;

int main() {
    // Merge overlapping intervals.
    vector<vector<int>> iv = {{1, 3}, {8, 10}, {2, 6}, {15, 18}};
    sort(iv.begin(), iv.end());
    vector<vector<int>> merged;
    for (auto& x : iv) {
        if (merged.empty() || x[0] > merged.back()[1]) merged.push_back(x);
        else merged.back()[1] = max(merged.back()[1], x[1]);
    }
    printf("merged:");
    for (auto& m : merged) printf(" [%d,%d]", m[0], m[1]);
    printf("\n");

    // Fewest removals to make the rest non-overlapping: sort by end, keep greedily.
    vector<vector<int>> v = {{1, 2}, {2, 3}, {3, 4}, {1, 3}};
    sort(v.begin(), v.end(), [](const vector<int>& a, const vector<int>& b) { return a[1] < b[1]; });
    int kept = 0, lastEnd = -1000000;
    for (auto& x : v) if (x[0] >= lastEnd) { ++kept; lastEnd = x[1]; }   // touching is allowed
    printf("removals needed: %d\n", (int)v.size() - kept);

    // Meeting rooms: min-heap of end times.
    vector<vector<int>> meetings = {{0, 30}, {5, 10}, {15, 20}, {10, 15}};
    sort(meetings.begin(), meetings.end());
    priority_queue<int, vector<int>, greater<int>> ends;
    size_t rooms = 0;
    for (auto& m : meetings) {
        if (!ends.empty() && ends.top() <= m[0]) ends.pop();   // reuse the room that frees first
        ends.push(m[1]);
        rooms = max(rooms, ends.size());
    }
    printf("rooms needed: %zu\n", rooms);
    return 0;
}
```

## Common mistakes

| Mistake | Fix |
|---|---|
| not sorting first | almost every interval algorithm starts with a sort |
| merging with `merged.back()[1] = x[1]` | use `max`: a long interval can contain later ones |
| sorting by start for "maximum non-overlapping" | sort by **end** |
| touching endpoints treated inconsistently | decide `<` vs `<=` from the problem statement |
| sweep line tie-breaking wrong | at equal times, process ends before starts (if touching is OK) |

:::quiz Intervals
? To keep the maximum number of non-overlapping intervals, sort by…
- [ ] start time
- [ ] length
- [x] end time
> The earliest finish leaves the most room for the rest.

? Merging [1, 10] with [2, 3]: what's the merged end?
- [ ] 3
- [ ] 13
- [x] 10
> Take the max of the ends; the later interval may be inside the earlier one.

? Minimum meeting rooms with a min-heap: what does the heap hold?
- [ ] start times of all meetings
- [x] end times of meetings currently using a room
- [ ] meeting lengths
> If the earliest end is ≤ the next start, that room can be reused.
:::

## Learn more

- [Wikipedia: Interval scheduling](https://en.wikipedia.org/wiki/Interval_scheduling).
- [LeetCode discussion: interval problems](https://leetcode.com/discuss/study-guide/2166045/line-sweep-algorithms).
