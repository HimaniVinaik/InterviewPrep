# Stacks

> **Key idea:** A stack is last-in, first-out (LIFO): you only touch the top. Use it whenever the **most recent unfinished thing** must be resolved first. Examples: matching brackets, evaluating expressions, undo history, nested structures, and simulating recursion iteratively.

## Operations (all O(1))

`push(x)`, `pop()`, `top()`, `empty()`, `size()`. In C++, `std::stack<T>` is an adaptor over `deque` by default. A `vector` with `push_back` / `pop_back` / `back()` works just as well and lets you inspect the whole stack.

`pop()` returns **void** in C++: read `top()` first. Calling `top()` or `pop()` on an empty stack is undefined behaviour, so check `empty()`.

## Recognising stack problems

| Signal | Example |
|---|---|
| things open and must close in reverse order | parentheses, tags, nested lists |
| "the last thing that hasn't been matched yet" | asteroid collisions, removing adjacent duplicates |
| postfix / reverse Polish notation | push operands; an operator pops two and pushes the result |
| need the previous/next greater element | a **monotonic** stack (separate primer) |
| iterative DFS | replace the call stack with an explicit one |

## Two stacks in one structure

- **Min stack:** a second stack stores the minimum at each depth, so `getMin()` is O(1). Push `min(x, currentMin)` alongside each value.
- **Queue from two stacks:** push onto `in`. To pop, if `out` is empty, move everything from `in` to `out` (reversing the order). Each element is moved at most once → amortised O(1).

```cpp
#include <cstdio>
#include <stack>
#include <string>
#include <vector>
using namespace std;

bool balanced(const string& s) {
    vector<char> st;
    for (char c : s) {
        if (c == '(' || c == '[' || c == '{') { st.push_back(c); continue; }
        char want = c == ')' ? '(' : c == ']' ? '[' : '{';
        if (st.empty() || st.back() != want) return false;   // closing with nothing open, or the wrong type
        st.pop_back();
    }
    return st.empty();                                      // anything left open?
}

long long evalRPN(const vector<string>& tokens) {
    stack<long long> st;
    for (const string& t : tokens) {
        if (t == "+" || t == "-" || t == "*" || t == "/") {
            long long b = st.top(); st.pop();                // the right operand is on top
            long long a = st.top(); st.pop();
            st.push(t == "+" ? a + b : t == "-" ? a - b : t == "*" ? a * b : a / b);
        } else {
            st.push(stoll(t));
        }
    }
    return st.top();
}

struct MinStack {
    vector<pair<int, int>> st;                              // (value, minimum at this depth)
    void push(int x) { st.push_back({x, st.empty() ? x : min(x, st.back().second)}); }
    void pop() { st.pop_back(); }
    int top() const { return st.back().first; }
    int getMin() const { return st.back().second; }
};

int main() {
    printf("\"{[()]}\" balanced: %d, \"([)]\" balanced: %d\n", balanced("{[()]}"), balanced("([)]"));
    printf("RPN 2 1 + 3 * = %lld\n", evalRPN({"2", "1", "+", "3", "*"}));
    printf("RPN 4 13 5 / + = %lld\n", evalRPN({"4", "13", "5", "/", "+"}));
    MinStack ms;
    ms.push(5); ms.push(2); ms.push(7);
    printf("min %d", ms.getMin());
    ms.pop(); ms.pop();
    printf(", after two pops min %d\n", ms.getMin());
    return 0;
}
```

## Common mistakes

| Mistake | Fix |
|---|---|
| `x = st.pop()` | `pop()` returns void; read `top()` first |
| `top()` on an empty stack | check `empty()` (a closing bracket with nothing open) |
| Popping operands in the wrong order for `-` and `/` | the first pop is the **right** operand |
| Forgetting to check that the stack is empty at the end | unmatched openers mean "not balanced" |
| Integer overflow in expression evaluation | `long long` |

:::quiz Stacks
? Evaluating RPN `["6", "2", "/"]`: which value is the divisor?
- [ ] 6
- [x] 2, the first value popped
- [ ] whichever is larger
> The top of the stack is the right-hand operand.

? Why is popping from a queue built with two stacks amortised O(1)?
- [x] each element is moved from the input stack to the output stack at most once
- [ ] the stacks are always small
- [ ] std::stack pops in O(1) anyway
> A transfer is expensive, but it pays for all the cheap pops that follow.

? Min stack: what do you store with each pushed value?
- [x] the minimum of the stack at that depth
- [ ] its index
- [ ] the maximum so far
> Popping then restores the previous minimum automatically.
:::

## Learn more

- [cppreference: std::stack](https://en.cppreference.com/w/cpp/container/stack).
- [Wikipedia: Shunting-yard algorithm](https://en.wikipedia.org/wiki/Shunting_yard_algorithm) (infix to postfix with stacks).
