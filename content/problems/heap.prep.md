## kth-largest-element-in-a-stream
- concepts: heap, class-design
- warmup:

**What this problem tests:** keeping a running top-k with a size-k min-heap.

**Knowledge to have first**
- A min-heap via `priority_queue<int, vector<int>, greater<int>>`.
- Push, and pop if the size exceeds k; the top is then the k-th largest.
- Initialising from the starting array with the same rule.

**C++ you'll use:** `priority_queue`, `greater<int>`.

**Ask yourself before coding**
- Why a **min**-heap, even though we want large values?

## last-stone-weight
- concepts: heap
- warmup: heap/kth-largest-element-in-a-stream

**What this problem tests:** repeatedly pulling out the two largest elements, which is a max-heap simulation.

**Knowledge to have first**
- `priority_queue<int>` is a max-heap by default.
- Pop two, push the difference if it's non-zero.
- Return 0 if the heap is empty at the end.

**C++ you'll use:** `priority_queue<int>(v.begin(), v.end())`, which heapifies in O(n).

**Ask yourself before coding**
- Why is sorting once and then working on the sorted array not enough?

## k-closest-points-to-origin
- concepts: heap, sorting
- warmup: heap/kth-largest-element-in-a-stream

**What this problem tests:** top-k by a custom key (distance), and the choice between a heap, sorting and quickselect.

**Knowledge to have first**
- Compare **squared** distances: no `sqrt` and no floating point.
- A max-heap of size k by distance, evicting the farthest.
- `std::nth_element` for an O(n) average solution.

**C++ you'll use:** `priority_queue<pair<int,int>>`, `nth_element` with a lambda.

**Ask yourself before coding**
- Can `x*x + y*y` overflow `int` for coordinates up to 10⁴? (No, but think about it.)

## kth-largest-element-in-an-array
- concepts: heap, sorting
- warmup: heap/kth-largest-element-in-a-stream

**What this problem tests:** the classic selection problem: heap O(n log k) vs quickselect O(n) average.

**Knowledge to have first**
- A size-k min-heap (the warm-up).
- Quickselect: partition around a pivot and recurse only into the side containing the answer.
- A random pivot avoids the O(n²) worst case on sorted input.

**C++ you'll use:** `priority_queue`, `std::nth_element`, `std::partition`.

**Ask yourself before coding**
- Which index is the k-th largest in ascending order? (`n − k`.)

## task-scheduler
- concepts: greedy, heap, hashing
- warmup: heap/last-stone-weight

**What this problem tests:** seeing that the most frequent task sets the schedule's length.

**Knowledge to have first**
- Count frequencies of the 26 tasks.
- Formula: `max(n_tasks, (maxFreq − 1) * (cooldown + 1) + countOfMaxFreq)`.
- A simulation with a max-heap plus a cooldown queue also works (slower, but easier to justify).

**C++ you'll use:** `int cnt[26]`, `*max_element`, `std::count`.

**Ask yourself before coding**
- Why does the answer never drop below the number of tasks?

## design-twitter
- concepts: class-design, heap, hashing
- warmup: linked-list/merge-k-sorted-lists

**What this problem tests:** combining maps and a heap: a k-way merge of followees' recent tweets.

**Knowledge to have first**
- A global timestamp counter, so tweets have a total order.
- `unordered_map<int, vector<pair<int,int>>>` for tweets, and `unordered_map<int, unordered_set<int>>` for follows.
- A merge using a heap over each followee's last tweet index, stopping after 10.

**C++ you'll use:** `priority_queue<tuple<int,int,int>>` (time, user, index).

**Ask yourself before coding**
- Can a user follow themselves? Make sure `getNewsFeed` includes their own tweets once.

## find-median-from-data-stream
- concepts: heap, class-design
- warmup: heap/kth-largest-element-in-a-stream

**What this problem tests:** two heaps: a max-heap for the lower half and a min-heap for the upper half.

**Knowledge to have first**
- Invariants: every value in `lo` ≤ every value in `hi`, and `lo.size()` is equal to `hi.size()` or one larger.
- Insert: push to `lo`, move `lo.top()` to `hi`, then rebalance if `hi` is larger.
- The median is `lo.top()` or the average of both tops (use `double`).

**C++ you'll use:** `priority_queue<int>` and `priority_queue<int, vector<int>, greater<int>>`.

**Ask yourself before coding**
- If all numbers are in [0, 100], what simpler structure works? (A counting array.)
