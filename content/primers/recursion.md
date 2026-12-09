# Recursion & the Call Stack

> **Key idea:** A recursive function solves a problem by solving **smaller copies of the same problem** and combining the results. To write one, you need a **base case** (the smallest input you can answer directly) and a **recursive step** that makes the input smaller. Then you trust that the recursive call works. Trees, backtracking, divide and conquer, and memoised DP all build on this.

## The three questions

1. **What does my function return** for an input, stated in words? For example, "the height of the subtree rooted at `node`".
2. **Base case:** when is the answer obvious? An empty node, an empty string, n = 0.
3. **Recursive step:** assuming the function works on smaller inputs, how do I combine their answers? For example, `1 + max(height(left), height(right))`.

The "leap of faith": you don't trace every call in your head. You check that the base case is right and that each step combines correct smaller answers correctly. That's an induction proof.

## What the computer does

Every call pushes a **stack frame** holding its parameters, locals and return address. Returning pops it. Two consequences:
- **Space** = maximum depth × frame size. Recursing n times deep uses O(n) stack.
- **Stack overflow**: default stacks are a few MB, so depth around 10⁵ or more can crash. Then use an explicit stack or iterate.

## The recursion tree

Draw the calls as a tree to estimate cost: total work = number of calls × work per call.
- `fib(n) = fib(n-1) + fib(n-2)` branches twice per level → ~2ⁿ calls. Many are repeated.
- **Memoisation** caches each answer the first time, so each distinct input is computed once → O(n).

```cpp
#include <cstdio>
#include <string>
#include <vector>
using namespace std;

long long calls = 0;

long long fibNaive(int n) {
    ++calls;
    if (n < 2) return n;                       // base cases: fib(0)=0, fib(1)=1
    return fibNaive(n - 1) + fibNaive(n - 2);  // trust the smaller calls
}

long long fibMemo(int n, vector<long long>& memo) {
    ++calls;
    if (n < 2) return n;
    if (memo[n] != -1) return memo[n];         // already computed
    return memo[n] = fibMemo(n - 1, memo) + fibMemo(n - 2, memo);
}

// Recursion on a structure: sum of digits, depth = number of digits.
int digitSum(int x) { return x < 10 ? x : x % 10 + digitSum(x / 10); }

// Building results top-down: all binary strings of length n (2^n leaves).
void binaryStrings(int n, string& cur, vector<string>& out) {
    if ((int)cur.size() == n) { out.push_back(cur); return; }
    for (char c : {'0', '1'}) {
        cur.push_back(c);                      // choose
        binaryStrings(n, cur, out);            // explore
        cur.pop_back();                        // un-choose
    }
}

int main() {
    calls = 0;
    long long f = fibNaive(25);                // evaluate first: argument order in printf is unspecified
    printf("fib(25) naive = %lld with %lld calls\n", f, calls);
    vector<long long> memo(26, -1);
    calls = 0;
    f = fibMemo(25, memo);
    printf("fib(25) memo  = %lld with %lld calls\n", f, calls);
    printf("digitSum(98765) = %d\n", digitSum(98765));
    string cur;
    vector<string> out;
    binaryStrings(3, cur, out);
    printf("binary strings of length 3: %zu (first %s, last %s)\n", out.size(), out.front().c_str(), out.back().c_str());
    return 0;
}
```

## Passing state down vs returning values up

| Style | Example | Use when |
|---|---|---|
| return a value up | `height(node)` | the answer for a node depends on its children's answers |
| pass a parameter down | `dfs(node, maxSoFar)` | the answer depends on the path from the root |
| both | "diameter": return the height, update a global best | you need a per-node answer **and** a global answer |

Pass large containers **by reference**, and undo changes after the call (backtracking) instead of copying at every level.

## Common mistakes

| Mistake | Effect | Fix |
|---|---|---|
| Missing or wrong base case | infinite recursion, stack overflow | handle the smallest inputs first |
| Input not getting smaller | infinite recursion | every call must move towards the base case |
| Passing vectors by value | O(n) copy per call | pass by reference |
| Recomputing overlapping subproblems | exponential time | memoise |
| Very deep recursion on big inputs | crash | iterative version with an explicit stack |

:::quiz Recursion
? Naive recursive Fibonacci makes about how many calls for fib(n)?
- [ ] n
- [ ] n²
- [x] exponentially many (~1.6ⁿ)
> Each call branches twice and subproblems repeat. Memoisation cuts it to O(n).

? A recursive function on a linked list of 10⁶ nodes crashes. Most likely cause?
- [x] stack overflow from 10⁶ nested calls
- [ ] the heap ran out of memory
- [ ] integer overflow
> Each call uses a stack frame. Iterate instead.

? `height(node)` returns `1 + max(height(left), height(right))`. What should `height(nullptr)` return?
- [x] 0
- [ ] 1
- [ ] -1 always
> An empty tree has height 0 under this definition, so a leaf gets 1. (Some definitions count edges and use -1. Be consistent.)
:::

## Learn more

- *Grokking Algorithms*, chapter 3 "Recursion".
- [Visualgo: recursion trees](https://visualgo.net/en/recursion).
- MIT 6.006 lectures on divide and conquer.
