## single-number
- concepts: bits, hashing
- warmup:

**What this problem tests:** XOR's cancellation property: `x ^ x = 0` and `x ^ 0 = x`.

**Knowledge to have first**
- XOR is commutative and associative, so pairs cancel in any order.
- The hash-set alternative (O(n) space) and why XOR is O(1) space.

**C++ you'll use:** `^=` in a loop, or `std::accumulate` with `bit_xor<>()`.

**Ask yourself before coding**
- What if every other number appeared **three** times? (Count each bit modulo 3.)

## number-of-1-bits
- concepts: bits
- warmup: bit-manipulation/single-number

**What this problem tests:** counting set bits.

**Knowledge to have first**
- `n & (n − 1)` clears the lowest set bit, so it loops once per 1 bit.
- Or shift and test the low bit 32 times.
- `std::popcount` (C++20) / `__builtin_popcount`.

**C++ you'll use:** `uint32_t`, `&`, `>>`.

**Ask yourself before coding**
- Why use an **unsigned** type when shifting?

## counting-bits
- concepts: bits, dp-intro
- warmup: bit-manipulation/number-of-1-bits

**What this problem tests:** a DP over integers using bit relationships.

**Knowledge to have first**
- `bits[i] = bits[i >> 1] + (i & 1)`, or `bits[i] = bits[i & (i − 1)] + 1`.
- Each value is computed from a smaller, already-computed one.

**C++ you'll use:** `vector<int> res(n + 1)`.

**Ask yourself before coding**
- Can you explain each recurrence in one sentence?

## reverse-bits
- concepts: bits
- warmup: bit-manipulation/number-of-1-bits

**What this problem tests:** building a result bit by bit while shifting in the other direction.

**Knowledge to have first**
- Loop 32 times: `res = (res << 1) | (n & 1); n >>= 1;`.
- Use `uint32_t` throughout.
- The divide-and-conquer swap with masks (0x55555555, 0x33333333, …) for an O(1) answer.

**C++ you'll use:** `uint32_t`, shifts, `|`.

**Ask yourself before coding**
- Why must the loop run exactly 32 times, even when n becomes 0 early?

## missing-number
- concepts: bits, number-math
- warmup: bit-manipulation/single-number

**What this problem tests:** finding the one missing value without extra memory.

**Knowledge to have first**
- Sum formula: `n(n+1)/2 − sum(nums)` (watch for overflow).
- XOR all indices 0..n with all values; pairs cancel and the missing value remains.

**C++ you'll use:** `long long` for the sum, or `^`.

**Ask yourself before coding**
- Which version can't overflow?

## sum-of-two-integers
- concepts: bits
- warmup: bit-manipulation/single-number

**What this problem tests:** addition built from bit operations: XOR is the sum without carry, AND shifted left is the carry.

**Knowledge to have first**
- Loop: `carry = (a & b) << 1; a = a ^ b; b = carry;` until b is 0.
- Shifting negative values left is a problem in C++ before C++20: cast to `unsigned` for the carry.

**C++ you'll use:** `unsigned` casts, `^`, `&`, `<<`.

**Ask yourself before coding**
- Why does the loop terminate? (The carry moves left each time and eventually falls off the top.)

## reverse-integer
- concepts: number-math
- warmup: classics/palindrome-number

**What this problem tests:** digit extraction and **overflow checking before** it happens.

**Knowledge to have first**
- `digit = x % 10; x /= 10;`: in C++, `%` of a negative number is negative, which works here.
- Before `res = res * 10 + digit`, check `res > INT_MAX / 10 || res < INT_MIN / 10` (plus the last-digit case).
- The rule: no 64-bit integers allowed.

**C++ you'll use:** `INT_MAX`, `INT_MIN` from `<climits>`.

**Ask yourself before coding**
- Why is checking against `INT_MAX / 10` enough for 32-bit inputs?

## power-of-two
- concepts: bits
- warmup: bit-manipulation/number-of-1-bits

**What this problem tests:** a power of two has exactly one set bit.

**Knowledge to have first**
- `n > 0 && (n & (n − 1)) == 0`.
- Why `n > 0` is necessary (0 and negative numbers).

**C++ you'll use:** `&`, or `std::has_single_bit` (C++20).

**Ask yourself before coding**
- How would you check for a power of four? (Also check that the bit is in an even position: `n & 0x55555555`.)
