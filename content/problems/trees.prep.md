## invert-binary-tree
- concepts: binary-trees, recursion
- warmup:

**What this problem tests:** the simplest tree recursion: do something at the node and recurse into both children.

**Knowledge to have first**
- The base case `if (!root) return nullptr;`.
- Swapping children with `std::swap(root->left, root->right)`.
- That BFS with a queue works equally well.

**C++ you'll use:** `TreeNode*`, `std::swap`.

**Ask yourself before coding**
- Does the order (swap first vs recurse first) matter?

## maximum-depth-of-binary-tree
- concepts: binary-trees, recursion, bfs
- warmup: trees/invert-binary-tree

**What this problem tests:** a bottom-up return value: depth = 1 + the larger of the children's depths.

**Knowledge to have first**
- Postorder thinking: compute the children's answers first, then combine them.
- Counting nodes vs edges (this problem counts nodes).
- The BFS alternative: count the levels.

**C++ you'll use:** `std::max`, recursion.

**Ask yourself before coding**
- What's the depth of an empty tree? (0.)

## diameter-of-binary-tree
- concepts: binary-trees, recursion
- warmup: trees/maximum-depth-of-binary-tree

**What this problem tests:** the "return one thing, record another" pattern.

**Knowledge to have first**
- Return the height (for the parent) and update a global `best` with `leftHeight + rightHeight`.
- Diameter is counted in **edges** here.
- The longest path may not pass through the root.

**C++ you'll use:** a reference parameter or member variable for `best`.

**Ask yourself before coding**
- Why would calling a separate `height()` from every node make it O(n²)?

## balanced-binary-tree
- concepts: binary-trees, recursion
- warmup: trees/maximum-depth-of-binary-tree

**What this problem tests:** combining a check and a computation in one postorder pass.

**Knowledge to have first**
- Return the height, or −1 as a sentinel meaning "unbalanced"; pass −1 straight up.
- Balanced means |left − right| ≤ 1 at **every** node, not just the root.

**C++ you'll use:** `std::abs`, early returns.

**Ask yourself before coding**
- What's the cost of the naive version that calls `height()` at every node? (O(n²) on a skewed tree.)

## same-tree
- concepts: binary-trees, recursion
- warmup: trees/invert-binary-tree

**What this problem tests:** recursing on **two** trees in lockstep.

**Knowledge to have first**
- Base cases: both null → true; exactly one null → false.
- Compare values, then recurse left-left and right-right.

**C++ you'll use:** short-circuit `&&`.

**Ask yourself before coding**
- Can you write it as a single return expression after the base cases?

## subtree-of-another-tree
- concepts: binary-trees, recursion, hashing
- warmup: trees/same-tree

**What this problem tests:** reusing a helper (`sameTree`) from every node of the bigger tree.

**Knowledge to have first**
- The same-tree check (the warm-up).
- The cost O(m·n) and when it's acceptable.
- A faster idea: serialise both trees with null markers and search for one string inside the other, or hash subtrees.

**C++ you'll use:** two recursive functions.

**Ask yourself before coding**
- Why do serialisations need null markers and value separators? (Otherwise "2" matches inside "12".)

## lowest-common-ancestor-of-a-binary-search-tree
- concepts: bst
- warmup: trees/maximum-depth-of-binary-tree

**What this problem tests:** using BST ordering to walk straight to the split point, with no searching.

**Knowledge to have first**
- If both values are smaller, go left; if both are larger, go right; otherwise you're at the LCA.
- A node counts as its own ancestor.
- The iterative loop uses O(1) space.

**C++ you'll use:** a `while (root)` loop.

**Ask yourself before coding**
- How would you do it in a general binary tree with no ordering? (Postorder: return the node if p or q was found in both subtrees.)

## binary-tree-level-order-traversal
- concepts: bfs, queue-deque, binary-trees
- warmup: trees/maximum-depth-of-binary-tree

**What this problem tests:** BFS level by level.

**Knowledge to have first**
- Record `q.size()` at the start of each level, then pop exactly that many nodes.
- Push non-null children only.
- The DFS alternative: pass the depth and append to `res[depth]`.

**C++ you'll use:** `queue<TreeNode*>`, `vector<vector<int>>`.

**Ask yourself before coding**
- What do you return for an empty tree?

## binary-tree-right-side-view
- concepts: bfs, binary-trees
- warmup: trees/binary-tree-level-order-traversal

**What this problem tests:** picking the last node of each BFS level.

**Knowledge to have first**
- Level-order traversal (the warm-up).
- DFS alternative: visit the right child first and record the first node seen at each new depth.

**C++ you'll use:** `queue<TreeNode*>`, or recursion with `depth == res.size()`.

**Ask yourself before coding**
- Why isn't "follow right pointers from the root" correct?

## count-good-nodes-in-binary-tree
- concepts: binary-trees, recursion
- warmup: trees/maximum-depth-of-binary-tree

**What this problem tests:** passing information **down** (the maximum on the path) while counting **up**.

**Knowledge to have first**
- Top-down parameters vs bottom-up return values.
- A node is good if `val >= maxSoFar`.
- The root is always good.

**C++ you'll use:** `int dfs(TreeNode*, int maxSoFar)`.

**Ask yourself before coding**
- What initial `maxSoFar` do you pass? (`root->val`, or `INT_MIN`.)

## validate-binary-search-tree
- concepts: bst, recursion
- warmup: trees/count-good-nodes-in-binary-tree

**What this problem tests:** knowing that the BST rule covers whole subtrees, not just parent and child.

**Knowledge to have first**
- Pass the allowed range `(lo, hi)` down the tree.
- Use `long long` bounds (or nullable pointers) so `INT_MIN`/`INT_MAX` values work.
- Alternative: an inorder traversal must be strictly increasing.

**C++ you'll use:** `LLONG_MIN`, `LLONG_MAX`.

**Ask yourself before coding**
- Find a tree that passes the parent/child check but isn't a BST.

## kth-smallest-element-in-a-bst
- concepts: bst, stack
- warmup: trees/validate-binary-search-tree

**What this problem tests:** that inorder traversal of a BST yields values in sorted order, and stopping early.

**Knowledge to have first**
- Iterative inorder traversal with an explicit stack: push the left chain, pop, visit, then go right.
- Count down k and return as soon as it hits 0.

**C++ you'll use:** `vector<TreeNode*>` as a stack.

**Ask yourself before coding**
- With frequent inserts and queries, what would you add to each node? (Subtree sizes.)

## construct-binary-tree-from-preorder-and-inorder-traversal
- concepts: binary-trees, recursion, hashing
- warmup: trees/maximum-depth-of-binary-tree

**What this problem tests:** knowing what each traversal tells you about the tree's structure.

**Knowledge to have first**
- `preorder[0]` is the root; its position in inorder splits the left and right subtrees.
- The left subtree size tells you where the preorder sections are split.
- A hash map value → inorder index makes each lookup O(1) (overall O(n) instead of O(n²)).

**C++ you'll use:** `unordered_map<int,int>`, index ranges instead of copied vectors.

**Ask yourself before coding**
- Why do the values have to be unique?

## binary-tree-maximum-path-sum
- concepts: binary-trees, recursion, kadane
- warmup: trees/diameter-of-binary-tree

**What this problem tests:** the diameter pattern with values, including negative ones.

**Knowledge to have first**
- Return the best **one-sided** downward path: `val + max(0, max(leftGain, rightGain))`.
- Update the global answer with the **two-sided** path: `val + max(0, leftGain) + max(0, rightGain)`.
- Initialise the answer to `INT_MIN` (all values might be negative).

**C++ you'll use:** a reference `best`, `std::max`.

**Ask yourself before coding**
- Why may a path use both children at its top node, but only one child when it continues upwards?

## serialize-and-deserialize-binary-tree
- concepts: binary-trees, recursion, string-parsing
- warmup: trees/construct-binary-tree-from-preorder-and-inorder-traversal

**What this problem tests:** designing a string format that round-trips any tree, including null children.

**Knowledge to have first**
- Preorder with a null marker (e.g. `#`) fully determines the tree.
- Separators between tokens (`,`), so multi-digit and negative numbers parse cleanly.
- Deserialise recursively from a stream or token index.

**C++ you'll use:** `std::ostringstream` / `std::istringstream`, `std::stoi`.

**Ask yourself before coding**
- Could you use BFS (level order) with null markers instead? What changes?
