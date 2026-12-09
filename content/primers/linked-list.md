# Linked Lists

> **Key idea:** A linked list is a chain of nodes, each holding a value and a pointer to the next node. You can't index into it. Its strength is O(1) insertion and removal **once you have a pointer to the right place**. Linked-list problems test careful pointer surgery: save `next` before you overwrite it, use a dummy head to avoid special cases, and use fast/slow pointers to find positions in one pass.

## The node

```cpp
// no-test (the definition LeetCode provides)
struct ListNode {
    int val;
    ListNode* next;
    ListNode(int x = 0, ListNode* n = nullptr) : val(x), next(n) {}
};
```

## Core techniques

| Technique | What for |
|---|---|
| **dummy (sentinel) head** | the head may change (deleting the first node, merging, partitioning). Build from `dummy`, return `dummy.next` |
| **reverse in place** | three pointers: `prev`, `cur`, `next`. Save `next = cur->next`, point `cur->next = prev`, advance |
| **fast/slow pointers** | fast moves 2, slow moves 1: slow ends at the middle; if they meet, there's a cycle |
| **gap of n** | move one pointer n steps ahead, then both together: the trailing one stops n nodes before the end |
| **merge two sorted lists** | a tail pointer that always takes the smaller head |
| **hash map node → node** | copying lists with extra pointers (random pointers) |

## Floyd's cycle detection, and finding the entrance

If fast and slow meet inside a cycle, reset one pointer to the head and move both one step at a time. They meet at the cycle's **entrance**. (If the distance from the head to the entrance is a and they met b steps into the cycle of length c, then a ≡ c − b (mod c).) The same trick finds a duplicate in an array whose values point to indices.

```cpp
#include <cstdio>
#include <vector>
using namespace std;

struct ListNode {
    int val;
    ListNode* next;
    ListNode(int x = 0, ListNode* n = nullptr) : val(x), next(n) {}
};

ListNode* build(const vector<int>& v, vector<ListNode>& pool) {
    pool.clear();
    pool.reserve(v.size());                        // no reallocation: node addresses stay valid
    for (int x : v) pool.emplace_back(x);
    for (size_t i = 0; i + 1 < pool.size(); ++i) pool[i].next = &pool[i + 1];
    return pool.empty() ? nullptr : &pool[0];
}
void print(const char* label, ListNode* h) {
    printf("%s:", label);
    for (; h; h = h->next) printf(" %d", h->val);
    printf("\n");
}

ListNode* reverseList(ListNode* head) {
    ListNode* prev = nullptr;
    while (head) {
        ListNode* next = head->next;               // save before overwriting
        head->next = prev;
        prev = head;
        head = next;
    }
    return prev;
}

ListNode* middle(ListNode* head) {
    ListNode *slow = head, *fast = head;
    while (fast && fast->next) { slow = slow->next; fast = fast->next->next; }
    return slow;                                   // second middle for even lengths
}

ListNode* removeNthFromEnd(ListNode* head, int n) {
    ListNode dummy(0, head);
    ListNode *lead = &dummy, *trail = &dummy;
    for (int i = 0; i <= n; ++i) lead = lead->next;    // gap of n + 1
    while (lead) { lead = lead->next; trail = trail->next; }
    trail->next = trail->next->next;               // trail is just before the node to remove
    return dummy.next;
}

int main() {
    vector<ListNode> pool;
    ListNode* h = build({1, 2, 3, 4, 5}, pool);
    printf("middle: %d\n", middle(h)->val);
    h = removeNthFromEnd(h, 2);
    print("without 2nd from end", h);
    h = reverseList(h);
    print("reversed", h);

    // Cycle detection and entrance.
    vector<ListNode> cyc;
    ListNode* c = build({3, 2, 0, -4}, cyc);
    cyc[3].next = &cyc[1];                         // tail points back to node with value 2
    ListNode *slow = c, *fast = c;
    do { slow = slow->next; fast = fast->next->next; } while (slow != fast);
    slow = c;
    while (slow != fast) { slow = slow->next; fast = fast->next; }
    printf("cycle entrance value: %d\n", slow->val);
    return 0;
}
```

## Common mistakes

| Mistake | Fix |
|---|---|
| losing the rest of the list by overwriting `next` first | save `next` in a temporary |
| `fast->next->next` when `fast->next` is null | loop condition `fast && fast->next` |
| special-casing deletion of the head | dummy node |
| returning `head` after the head changed | return `dummy.next` / the new head |
| leaking or double-freeing nodes in C/C++ | in interviews, say who owns the nodes; use `delete` consistently |

:::quiz Linked lists
? Reversing a list in place: what must you do before setting `cur->next = prev`?
- [ ] save `prev->next`
- [x] save `cur->next`, otherwise you lose the rest of the list
- [ ] count the nodes
> The old next pointer is the only path to the remaining nodes.

? Why use a dummy head node when removing elements?
- [ ] it makes the list faster
- [x] removing the real head becomes the same as removing any other node
- [ ] to mark the end of the list
> No special case, and you return `dummy.next`.

? Fast moves 2 and slow moves 1. If there's no cycle, where is slow when fast reaches the end?
- [x] at the middle
- [ ] at the head
- [ ] one node before the end
> Slow has covered half the distance.
:::

## Learn more

- [Visualgo: linked lists](https://visualgo.net/en/list).
- [Wikipedia: Cycle detection (Floyd)](https://en.wikipedia.org/wiki/Cycle_detection#Floyd's_tortoise_and_hare).
