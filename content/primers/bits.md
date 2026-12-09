# Bit Manipulation

> **Key idea:** Integers are stored as bits, and C++ lets you work on all of them at once with `& | ^ ~ << >>`. That gives O(1) tricks such as testing whether a number is a power of two, finding the lone non-duplicate with XOR, or treating an `int` as a set of up to 32 flags. It's essential for embedded work: registers are just bit fields.

## Binary and two's complement

- Bit i has value 2ⁱ. `13 = 0b1101 = 8 + 4 + 1`.
- Negative numbers use **two's complement**: `-x == ~x + 1`. So `-1` is all ones, and the top bit marks negative.
- Use **unsigned** types for bit work. Right-shifting a negative signed value is implementation-defined (usually arithmetic), and shifting into the sign bit is undefined before C++20.

## Operators and idioms

| Goal | Expression |
|---|---|
| test bit i | `(x >> i) & 1` |
| set bit i | `x \| (1u << i)` |
| clear bit i | `x & ~(1u << i)` |
| toggle bit i | `x ^ (1u << i)` |
| lowest set bit | `x & -x` (or `x & (~x + 1)`) |
| clear lowest set bit | `x & (x - 1)` |
| power of two? | `x > 0 && (x & (x - 1)) == 0` |
| count set bits | `__builtin_popcount(x)` / `std::popcount` (C++20) |

## XOR, the star of interviews

- `a ^ a = 0`, `a ^ 0 = a`, and XOR is commutative and associative.
- So XOR-ing a list where every value appears twice except one leaves exactly that one value.
- XOR is **addition without carry**: `a ^ b` adds bit by bit, and `(a & b) << 1` gives the carries. Repeating until there are no carries left adds two numbers without `+`.

```cpp
#include <bitset>
#include <cstdint>
#include <cstdio>
#include <vector>
using namespace std;

int popcountKernighan(uint32_t x) {
    int c = 0;
    while (x) { x &= x - 1; ++c; }            // each step clears the lowest set bit
    return c;
}

int main() {
    uint32_t x = 0b10110100;
    printf("x = %s (%u)\n", bitset<8>(x).to_string().c_str(), x);
    printf("bit 2 is %u, bit 3 is %u\n", (x >> 2) & 1u, (x >> 3) & 1u);
    printf("set bit 0 -> %u, clear bit 7 -> %u\n", x | 1u, x & ~(1u << 7));
    printf("lowest set bit = %u, popcount = %d\n", x & (~x + 1), popcountKernighan(x));
    printf("64 power of two? %d   96 power of two? %d\n", (64 & 63) == 0, (96 & 95) == 0);

    vector<int> v = {4, 1, 2, 1, 2};          // every value twice except one
    int lone = 0;
    for (int a : v) lone ^= a;
    printf("lone value = %d\n", lone);

    // Add without +: XOR gives the sum without carries, AND<<1 gives the carries.
    uint32_t a = 23, b = 19;
    while (b) {
        uint32_t carry = (a & b) << 1;
        a ^= b;
        b = carry;
    }
    printf("23 + 19 = %u\n", a);

    // A bitmask as a set: subsets of {0,1,2}.
    int n = 3, count = 0;
    for (int mask = 0; mask < (1 << n); ++mask) count += (mask >> 1) & 1;   // subsets containing element 1
    printf("subsets of 3 elements: %d, containing element 1: %d\n", 1 << n, count);
    return 0;
}
```

## Masks as sets

An `int` can represent a subset of up to 31 elements: bit i means "element i is in". Union is `|`, intersection is `&`, and looping `mask` from `0` to `2ⁿ − 1` enumerates every subset. This is common in DP over subsets and in sudoku-style "which digits are used" checks.

## Common mistakes

| Mistake | Fix |
|---|---|
| `1 << 31` with signed int | `1u << 31` (unsigned) |
| `x & 1 == 0` | precedence: `==` binds tighter. Write `(x & 1) == 0` |
| shifting by ≥ the width of the type | undefined; keep shifts < 32 for 32-bit values |
| using `int` for 32-bit patterns like reversing bits | `uint32_t` |
| `x & (x - 1)` on 0 meaning "power of two" | also require `x > 0` |

:::quiz Bits
? What does `x & (x - 1)` do?
- [ ] sets the lowest bit
- [ ] keeps only the lowest set bit
- [x] clears the lowest set bit
> Subtracting 1 flips the lowest set bit and every zero below it.

? XOR of all values in `[5, 3, 5]` is…
- [x] 3
- [ ] 5
- [ ] 0
> The pair of 5s cancels out.

? Why is `if (x & 1 == 0)` a bug?
- [ ] `&` is not defined for int
- [ ] it tests the sign bit
- [x] `==` has higher precedence, so it computes `x & (1 == 0)`, which is always 0
> Always parenthesise bit operations in comparisons.
:::

## Learn more

- Sean Anderson, [Bit Twiddling Hacks](https://graphics.stanford.edu/~seander/bithacks.html).
- H. S. Warren, *Hacker's Delight*.
- [cppreference: `<bit>`](https://en.cppreference.com/w/cpp/header/bit) (popcount, countl_zero, has_single_bit).
