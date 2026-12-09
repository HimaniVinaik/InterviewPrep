## reverse-linked-list
- concepts: linked-list, recursion
- warmup:

**What this problem tests:** basic pointer surgery: rewiring every `next` without losing the rest of the list.

**Knowledge to have first**
- The three-pointer loop: save `next`, point `cur->next` at `prev`, then advance both.
- The recursive version: reverse the rest, then make `head->next->next = head` and `head->next = nullptr`.
- Why the iterative version uses O(1) space and the recursive one O(n) stack.

**C++ you'll use:** `ListNode*`, `nullptr`.

**Ask yourself before coding**
- What do you return, and what is `prev` when the loop ends?

## merge-two-sorted-lists
- concepts: linked-list, two-pointers
- warmup: linked-list/reverse-linked-list

**What this problem tests:** the dummy-head technique and the "merge" step of merge sort.

**Knowledge to have first**
- A dummy node plus a `tail` pointer that always attaches the smaller head.
- After the loop, attach whatever is left of the other list (no copying needed).
- Merging two sorted arrays works the same way.

**C++ you'll use:** `ListNode dummy;`, `ListNode* tail = &dummy;`.

**Ask yourself before coding**
- Do you need to create any new nodes? (No: just relink the existing ones.)

## linked-list-cycle
- concepts: linked-list, two-pointers, hashing
- warmup: linked-list/reverse-linked-list

**What this problem tests:** Floyd's fast/slow pointers: detecting a cycle in O(1) memory.

**Knowledge to have first**
- Fast moves two steps and slow moves one; in a cycle, fast catches up with slow.
- The loop guard `fast && fast->next`.
- The O(n)-memory alternative: an `unordered_set<ListNode*>` of visited nodes.

**C++ you'll use:** two `ListNode*` pointers.

**Ask yourself before coding**
- How would you find where the cycle **starts**? (Reset one pointer to the head, then move both one step at a time.)

## reorder-list
- concepts: linked-list, two-pointers
- warmup: linked-list/reverse-linked-list

**What this problem tests:** combining three basic operations: find the middle, reverse the second half, and merge alternately.

**Knowledge to have first**
- Fast/slow pointers to find the middle, then cut the list there (`mid->next = nullptr`).
- In-place reversal (the warm-up).
- Weaving two lists together by saving both `next` pointers first.

**C++ you'll use:** `ListNode*` variables only, with no extra arrays.

**Ask yourself before coding**
- For an even length, which half gets the extra middle node, and does it matter?

## remove-nth-node-from-end-of-list
- concepts: linked-list, two-pointers
- warmup: linked-list/reverse-linked-list

**What this problem tests:** a one-pass solution using two pointers n nodes apart, with a dummy head for the edge case.

**Knowledge to have first**
- Move `lead` n + 1 steps ahead of `trail` (starting from the dummy), then move both until `lead` is null.
- `trail` then sits just **before** the node to delete.
- A dummy head handles deleting the real head.

**C++ you'll use:** `ListNode dummy(0, head);`, return `dummy.next`.

**Ask yourself before coding**
- What happens when n equals the list length?

## copy-list-with-random-pointer
- concepts: linked-list, hashing
- warmup: linked-list/reverse-linked-list

**What this problem tests:** deep-copying a structure whose pointers can go anywhere, using a map from old node to new node.

**Knowledge to have first**
- Pass 1: create a copy of each node in `unordered_map<Node*, Node*>`.
- Pass 2: set `copy->next = map[old->next]` and `copy->random = map[old->random]` (and map nullptr to nullptr).
- The O(1)-space trick: weave the copies between the originals, then split the lists.

**C++ you'll use:** `unordered_map<Node*, Node*>`, `new Node(val)`.

**Ask yourself before coding**
- Why can't you set `random` in the same pass that creates the nodes?

## add-two-numbers
- concepts: linked-list, number-math
- warmup: classics/add-binary

**What this problem tests:** grade-school addition with a carry, digit by digit, on lists stored least significant digit first.

**Knowledge to have first**
- `sum = a + b + carry`, `digit = sum % 10`, `carry = sum / 10`.
- Continue while either list has nodes **or** carry is non-zero.
- A dummy head for building the result.

**C++ you'll use:** `ListNode dummy;`, `new ListNode(digit)`.

**Ask yourself before coding**
- What's the output for 5 + 5? (Two digits: 0 → 1.)

## find-the-duplicate-number
- concepts: linked-list, two-pointers, binary-search
- warmup: linked-list/linked-list-cycle

**What this problem tests:** seeing an array of values 1..n as a linked list `i → nums[i]`, where the duplicate is the cycle's entrance.

**Knowledge to have first**
- Floyd's cycle detection **and** finding the entrance (reset one pointer, move both one step at a time).
- Why a duplicate value means two indices point to the same node.
- The alternative: binary search on the value, counting how many numbers are ≤ mid (O(n log n)).

**C++ you'll use:** integer "pointers": `slow = nums[slow]`, `fast = nums[nums[fast]]`.

**Ask yourself before coding**
- Why can't index 0 be part of the cycle, so that starting there is safe?

## lru-cache
- concepts: class-design, linked-list, hashing
- warmup: stack/min-stack

**What this problem tests:** combining a hash map and a doubly linked list so that both `get` and `put` are O(1).

**Knowledge to have first**
- Map key → list iterator; the list keeps recency order (front = most recent).
- `list::splice` moves a node to the front without invalidating iterators.
- Eviction: remove the back node and erase its key from the map.

**C++ you'll use:** `list<pair<int,int>>`, `unordered_map<int, list<pair<int,int>>::iterator>`, `splice`.

**Ask yourself before coding**
- What must `put` do when the key already exists?

## merge-k-sorted-lists
- concepts: heap, linked-list
- warmup: linked-list/merge-two-sorted-lists

**What this problem tests:** k-way merging with a min-heap of the current heads.

**Knowledge to have first**
- Push every non-null head; pop the smallest, append it, then push its `next`.
- A custom comparator for `ListNode*` (min-heap → `a->val > b->val`).
- The alternative: divide and conquer, merging pairs, also O(N log k).

**C++ you'll use:** `priority_queue<ListNode*, vector<ListNode*>, decltype(cmp)>`.

**Ask yourself before coding**
- Why is merging lists one by one into a running result O(N·k)?

## reverse-nodes-in-k-group
- concepts: linked-list
- warmup: linked-list/reverse-linked-list

**What this problem tests:** reversing a sublist in place and reconnecting it correctly, over and over.

**Knowledge to have first**
- Check that k nodes remain before reversing; leave a short tail alone.
- Keep `groupPrev` (the node before the group) and reconnect: `groupPrev->next = newHead`, and the old head becomes the new tail.
- A dummy head so that the first group isn't a special case.

**C++ you'll use:** `ListNode dummy(0, head);`, several pointer variables.

**Ask yourself before coding**
- Draw one group on paper with every pointer labelled before writing any code.
