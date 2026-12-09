# Binary Search Trees

> **Key idea:** In a BST, every node's left subtree holds only **smaller** keys and its right subtree only **larger** keys. That ordering lets you discard half the tree at each step (search, insert and LCA in O(h)), and an **inorder traversal yields the keys in sorted order**. Most BST problems either walk down using the ordering or exploit the sorted inorder sequence.

## The invariant is about whole subtrees

It isn't enough that `left->val < node->val < right->val`. **Every** node in the left subtree must be smaller than the node. So validating a BST passes an allowed **range** down:

```text
valid(node, lo, hi):
    if node is null: return true
    if not (lo < node.val < hi): return false
    return valid(node.left, lo, node.val) and valid(node.right, node.val, hi)
```

Use `long long` bounds (or pointers to nodes) so that `INT_MIN` / `INT_MAX` values don't break the check.

## Walking down

| Task | Walk |
|---|---|
| search / insert | go left if smaller, right if larger |
| lowest common ancestor of p and q | if both are smaller, go left; if both larger, go right; otherwise this node is the split point (the LCA) |
| floor / ceiling of x | remember the best candidate while walking |

All O(h): O(log n) when balanced, O(n) when degenerate. `std::set` / `std::map` are self-balancing BSTs that guarantee O(log n).

## Using inorder

- **k-th smallest:** inorder traversal, stop at the k-th visited node (an iterative version with an explicit stack stops early).
- **Validate:** inorder must be strictly increasing (just remember the previous value).
- **Recover swapped nodes:** find where the inorder sequence decreases.

```cpp
#include <climits>
#include <cstdio>
#include <vector>
using namespace std;

struct TreeNode {
    int val;
    TreeNode *left, *right;
    TreeNode(int x, TreeNode* l = nullptr, TreeNode* r = nullptr) : val(x), left(l), right(r) {}
};

bool valid(TreeNode* n, long long lo, long long hi) {
    if (!n) return true;
    if (n->val <= lo || n->val >= hi) return false;
    return valid(n->left, lo, n->val) && valid(n->right, n->val, hi);
}

TreeNode* lca(TreeNode* root, int p, int q) {
    while (root) {
        if (p < root->val && q < root->val) root = root->left;
        else if (p > root->val && q > root->val) root = root->right;
        else return root;                               // p and q split here (or one of them is here)
    }
    return nullptr;
}

int kthSmallest(TreeNode* root, int k) {
    vector<TreeNode*> st;
    TreeNode* cur = root;
    while (cur || !st.empty()) {
        while (cur) { st.push_back(cur); cur = cur->left; }   // go as far left as possible
        cur = st.back(); st.pop_back();
        if (--k == 0) return cur->val;                        // visited in sorted order
        cur = cur->right;
    }
    return -1;
}

int main() {
    /*
               6
             /   \
            2     8
           / \   / \
          0   4 7   9
    */
    TreeNode n0(0), n4(4), n7(7), n9(9), n2(2, &n0, &n4), n8(8, &n7, &n9), root(6, &n2, &n8);
    printf("valid: %d\n", valid(&root, LLONG_MIN, LLONG_MAX));
    printf("lca(0, 4) = %d, lca(4, 7) = %d\n", lca(&root, 0, 4)->val, lca(&root, 4, 7)->val);
    printf("3rd smallest: %d\n", kthSmallest(&root, 3));

    // The classic trap: 5 is in 6's RIGHT subtree but smaller than 6.
    TreeNode bad5(5), bad8(8, &bad5), bad(6, nullptr, &bad8);
    printf("tree with 5 under 8 under 6 (right side) valid: %d\n", valid(&bad, LLONG_MIN, LLONG_MAX));
    return 0;
}
```

## Common mistakes

| Mistake | Fix |
|---|---|
| validating only parent vs child | pass the (lo, hi) range down |
| `int` bounds with `INT_MIN`/`INT_MAX` node values | `long long` bounds, or nullable pointers |
| assuming O(log n) for any BST | it's O(h); only balanced trees guarantee log n |
| duplicates: unclear which side they go | state the convention (LeetCode BSTs usually have distinct keys) |
| a full inorder into a vector when you can stop early | iterative inorder with a counter |

:::quiz Binary search trees
? Why isn't checking `left->val < node->val < right->val` at every node enough to validate a BST?
- [ ] it misses null children
- [ ] it's correct but too slow
- [x] a deeper node can violate an ancestor's bound (e.g. a small value deep in the right subtree)
> The constraint applies to the whole subtree, so pass bounds down.

? LCA in a BST: p = 3, q = 9, current node 6. What's next?
- [ ] go left
- [x] return 6, because p and q are on different sides
- [ ] go right
> The first node that splits them is the LCA.

? What's the time to find the k-th smallest with an iterative inorder traversal?
- [ ] O(n log n)
- [ ] O(k log n)
- [x] O(h + k)
> Descend to the minimum (h), then visit k nodes.
:::

## Learn more

- [Visualgo: BST and AVL trees](https://visualgo.net/en/bst).
- [Wikipedia: Binary search tree](https://en.wikipedia.org/wiki/Binary_search_tree).
