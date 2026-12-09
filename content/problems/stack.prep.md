## valid-parentheses
- concepts: stack
- warmup:

**What this problem tests:** recognising that the most recent unclosed bracket must be closed first, which is exactly LIFO.

**Knowledge to have first**
- Push openers; on a closer, the stack top must be the matching opener.
- Three ways to fail: a closer with an empty stack, a mismatched type, or leftover openers at the end.
- A map or a ternary from closer to opener.

**C++ you'll use:** `vector<char>` or `stack<char>`, `back()`/`top()`, `pop_back()`, `empty()`.

**Ask yourself before coding**
- What does an odd-length string tell you immediately?

## min-stack
- concepts: stack, class-design
- warmup: stack/valid-parentheses

**What this problem tests:** designing a class where every operation, including `getMin`, is O(1).

**Knowledge to have first**
- Storing extra information per element: the minimum *at that depth*.
- Why one global `min` variable fails after popping the current minimum.
- The class-design habit: write the invariant first.

**C++ you'll use:** `vector<pair<int,int>>` or two stacks; `std::min`.

**Ask yourself before coding**
- Can you save memory by pushing onto the min-stack only when the value is ≤ the current minimum? (Yes, but duplicates must be handled.)

## evaluate-reverse-polish-notation
- concepts: stack, string-parsing
- warmup: stack/valid-parentheses

**What this problem tests:** evaluating postfix expressions: operands wait on a stack until an operator consumes them.

**Knowledge to have first**
- An operator pops **two** values: the first pop is the right operand.
- Telling operators from numbers like `"-3"` (check the length or the exact string).
- Integer division truncates toward zero in C++ (which matches the problem).

**C++ you'll use:** `stack<long long>`, `std::stoll` / `std::stoi`, string comparison.

**Ask yourself before coding**
- What's the stack size at the end of a valid expression?

## generate-parentheses
- concepts: backtracking, recursion
- warmup: stack/valid-parentheses

**What this problem tests:** generating only valid strings by enforcing the rules **while** building, not by filtering afterwards.

**Knowledge to have first**
- Backtracking: choose, recurse, undo.
- The two rules: add `(` if `open < n`; add `)` if `close < open`.
- The output count is the n-th Catalan number, so exponential output is unavoidable.

**C++ you'll use:** `string` passed by reference with `push_back` / `pop_back`, `vector<string>` results.

**Ask yourself before coding**
- Why can't you ever produce an invalid string with these two rules?

## daily-temperatures
- concepts: monotonic-stack, stack
- warmup: stack/valid-parentheses

**What this problem tests:** the next-greater-element pattern in O(n) instead of scanning ahead from every day.

**Knowledge to have first**
- A stack of **indices** with decreasing temperatures.
- When today's temperature beats the top, today is that day's answer: `i − idx`.
- The amortised argument: each index is pushed and popped once.

**C++ you'll use:** `vector<int> st` as a stack of indices, `vector<int> ans(n, 0)`.

**Ask yourself before coding**
- Do equal temperatures count as "warmer"? (No, so pop only on strictly greater.)

## car-fleet
- concepts: monotonic-stack, sorting
- warmup: stack/daily-temperatures

**What this problem tests:** turning a physics story into "sort by position, compare arrival times".

**Knowledge to have first**
- Each car's time to reach the target: `(target − pos) / speed` (use `double`).
- Process cars from closest to the target to farthest. A car that would arrive no later than the fleet ahead of it joins that fleet.
- The stack (or just a "slowest time so far") counts the separate fleets.

**C++ you'll use:** `vector<pair<int,double>>`, `std::sort` with `greater<>`, `double`.

**Ask yourself before coding**
- Why can't a car pass the car ahead of it, and how does that simplify things?

## largest-rectangle-in-histogram
- concepts: monotonic-stack
- warmup: stack/daily-temperatures

**What this problem tests:** finding, for every bar, how far it can extend left and right while it's the shortest bar.

**Knowledge to have first**
- An increasing stack gives both the previous smaller and the next smaller bar.
- When a bar is popped at index i, its width is `i − newTop − 1` (or `i` if the stack is empty).
- A 0-height sentinel at the end flushes the stack.

**C++ you'll use:** `vector<int>` stack of indices, `long long` area.

**Ask yourself before coding**
- How does this help with the "maximal rectangle in a binary matrix" problem? (Each row becomes a histogram.)
