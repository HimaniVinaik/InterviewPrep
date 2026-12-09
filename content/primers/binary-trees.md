# Binary Trees & Tree Recursion

> **Key idea:** Almost every binary-tree problem is solved by a recursive function that answers the question **for a subtree**, combining its left and right children's answers. Decide what the function returns for one node (height? sum? "is valid"?), handle `nullptr`, and trust the recursion. When the answer you need is *different* from what you return upward (for example the diameter, or the maximum path sum), keep it in an outer variable.

## The node

```cpp
// no-test (the definition LeetCode provides)
struct TreeNode {
    int val;
    TreeNode *left, *right;
    TreeNode(int x) : val(x), left(nullptr), right(nullptr) {}
};
```

## Traversals

| Order | Visit | Typical use |
|---|---|---|
| preorder | node, left, right | copying or serialising a tree; passing information **down** (depth, path sum so far) |
| inorder | left, node, right | a BST in sorted order |
| postorder | left, right, node | combining children's answers **up** (height, size, balanced?) |
| level order | by depth, with a queue | per-level questions (see BFS) |

## Two directions of information

- **Top-down** (a parameter): "the depth so far", "the maximum on the path from the root", "the allowed range". Pass it into the recursive call.
- **Bottom-up** (the return value): "the height of this subtree", "the sum of this subtree". Compute it from the children's returns.

Many problems need both, e.g. *count good nodes* passes the maximum down and returns a count up.

## The "global answer" pattern

For the **diameter**, the path through a node is `height(left) + height(right)`, but the function must return the **height** so that its parent can use it. So: return the height, and update `best` as a side effect. Maximum path sum works the same way (return the best *one-sided* path, clamped at 0; update the best *two-sided* sum).

```cpp
#include <algorithm>
#include <cstdio>
using namespace std;

struct TreeNode {
    int val;
    TreeNode *left, *right;
    TreeNode(int x, TreeNode* l = nullptr, TreeNode* r = nullptr) : val(x), left(l), right(r) {}
};

int height(TreeNode* n, int& diameter) {               // bottom-up, with a global answer
    if (!n) return 0;
    int l = height(n->left, diameter), r = height(n->right, diameter);
    diameter = max(diameter, l + r);                   // edges on the longest path through n
    return 1 + max(l, r);
}

int goodNodes(TreeNode* n, int maxSoFar) {             // top-down parameter, bottom-up count
    if (!n) return 0;
    int good = n->val >= maxSoFar ? 1 : 0;
    int m = max(maxSoFar, n->val);
    return good + goodNodes(n->left, m) + goodNodes(n->right, m);
}

TreeNode* invert(TreeNode* n) {
    if (!n) return nullptr;
    swap(n->left, n->right);
    invert(n->left);
    invert(n->right);
    return n;
}

void inorder(TreeNode* n) {
    if (!n) return;
    inorder(n->left);
    printf("%d ", n->val);
    inorder(n->right);
}

int main() {
    /*
               3
              / \
             1   4
            /   / \
           3   1   5
    */
    TreeNode a(3), b(1), c(5), d(1, &a), e(4, &b, &c), root(3, &d, &e);
    int diameter = 0;
    int h = height(&root, diameter);
    printf("height %d, diameter %d edges\n", h, diameter);
    printf("good nodes: %d\n", goodNodes(&root, root.val));
    printf("inorder: "); inorder(&root); printf("\n");
    invert(&root);
    printf("inverted inorder: "); inorder(&root); printf("\n");
    return 0;
}
```

## Building a tree from traversals

Preorder's first element is the root. Find it in the inorder list (use a hash map from value to index, so this is O(1)): everything to its left is the left subtree, and that count tells you how many preorder elements belong to the left subtree.

## Complexity

Visiting each node once is O(n) time. The recursion depth is the tree's height h: O(log n) if balanced, O(n) for a degenerate "linked list" tree. Mention this when asked about space.

## Common mistakes

| Mistake | Fix |
|---|---|
| no `nullptr` base case | handle the empty subtree first |
| returning the global answer instead of the value the parent needs | return the height; update `best` separately |
| counting nodes vs edges in a diameter or depth | decide and be consistent (LeetCode diameter = edges) |
| leaf check `!n` instead of `!n->left && !n->right` | path-sum problems need **leaves** |
| forgetting negative values in path sums | clamp a child's contribution with `max(0, …)` |

:::quiz Binary trees
? For the diameter, why does the recursive function return the height rather than the diameter?
- [ ] the diameter can't be computed recursively
- [x] a parent needs the child's height to extend paths; the diameter is tracked separately
- [ ] heights are cheaper to store
> Return what the parent needs, and record the global answer as a side effect.

? Which traversal visits a BST's values in sorted order?
- [x] inorder
- [ ] preorder
- [ ] postorder
> Left subtree (smaller), node, right subtree (larger).

? What's the recursion's extra space on a degenerate (linked-list-shaped) tree with n nodes?
- [ ] O(1)
- [ ] O(log n)
- [x] O(n)
> The call stack depth equals the height.

? Max path sum: what should a node return to its parent?
- [ ] the sum of both children plus itself
- [ ] the global maximum so far
- [x] its value plus the better of its children's one-sided sums (each clamped at 0)
> A path that goes up to the parent can use only one branch.
:::

## Learn more

- [Visualgo: binary search trees](https://visualgo.net/en/bst) (animated traversals).
- [LeetCode explore: binary tree](https://leetcode.com/explore/learn/card/data-structure-tree/).
