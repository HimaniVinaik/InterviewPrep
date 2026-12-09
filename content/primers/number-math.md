# Integer Math & Overflow

> **Key idea:** Many "easy" problems are really about **number representation**: extracting digits with `% 10` and `/ 10`, staying inside the range of `int`, handling negative numbers in division, and using a little number theory (gcd, primes, fast powers). Most bugs here are silent wrong answers from overflow, so learn to check before you multiply.

## Ranges you must know

| Type | Range | Approx. |
|---|---|---|
| `int` (32-bit) | −2 147 483 648 … 2 147 483 647 | ±2.1 × 10⁹ |
| `long long` (64-bit) | ±9.2 × 10¹⁸ | |
| `unsigned int` | 0 … 4 294 967 295 | |

**Signed overflow is undefined behaviour** in C++: the compiler may assume it never happens. Unsigned arithmetic wraps around (modulo 2ⁿ). `INT_MIN` has no positive counterpart, so `-INT_MIN` and `abs(INT_MIN)` overflow.

## Checking before you overflow

To build a number digit by digit (`x = x * 10 + d`), check **before** multiplying:

```text
if (x > INT_MAX / 10 || (x == INT_MAX / 10 && d > INT_MAX % 10)) → overflow
```

Or compute in `long long` and compare with `INT_MAX`. That's fine when the intermediate fits in 64 bits.

## Division and modulo

- C++ integer division **truncates toward zero**: `-7 / 2 == -3`, and `-7 % 2 == -1` (the remainder takes the sign of the dividend).
- For a non-negative modulo: `((a % m) + m) % m`.
- Digits of `x`: the last is `x % 10`, then drop it with `x /= 10`. The number of digits is about log₁₀ x.

## Small number theory

| Tool | Idea | Cost |
|---|---|---|
| `gcd(a, b)` | Euclid: `gcd(a, b) = gcd(b, a % b)` (`std::gcd` in `<numeric>`) | O(log min) |
| primality test | try divisors up to √n | O(√n) |
| Sieve of Eratosthenes | cross out multiples of each prime, starting at p² | O(n log log n) |
| fast power | xⁿ = (x^(n/2))², times x if n is odd | O(log n) |
| modular arithmetic | take `% m` after each multiply to keep numbers small | |

```cpp
#include <climits>
#include <cstdio>
#include <numeric>
#include <vector>
using namespace std;

// Reverse the digits of x; return 0 if the result doesn't fit in int.
int reverseDigits(int x) {
    int r = 0;
    while (x != 0) {
        int d = x % 10;                       // negative for negative x: -123 % 10 == -3
        x /= 10;
        if (r > INT_MAX / 10 || (r == INT_MAX / 10 && d > 7)) return 0;
        if (r < INT_MIN / 10 || (r == INT_MIN / 10 && d < -8)) return 0;
        r = r * 10 + d;
    }
    return r;
}

double fastPow(double x, long long n) {        // long long: -INT_MIN fits
    if (n < 0) { x = 1 / x; n = -n; }
    double result = 1;
    while (n > 0) {
        if (n & 1) result *= x;               // odd exponent: take one factor
        x *= x;                               // square the base
        n >>= 1;                              // halve the exponent
    }
    return result;
}

int main() {
    printf("reverse(-123) = %d, reverse(1534236469) = %d\n", reverseDigits(-123), reverseDigits(1534236469));
    printf("-7 / 2 = %d, -7 %% 2 = %d, non-negative mod = %d\n", -7 / 2, -7 % 2, ((-7 % 2) + 2) % 2);
    printf("gcd(84, 36) = %d\n", std::gcd(84, 36));
    printf("2^10 = %.0f, 2^-2 = %.2f\n", fastPow(2, 10), fastPow(2, -2));

    int n = 50;                                // sieve: primes below n
    vector<bool> composite(n, false);
    int primes = 0;
    for (int p = 2; p < n; ++p) {
        if (composite[p]) continue;
        ++primes;
        for (long long m = (long long)p * p; m < n; m += p) composite[m] = true;
    }
    printf("primes below %d: %d\n", n, primes);
    return 0;
}
```

## Common mistakes

| Mistake | Fix |
|---|---|
| `int mid = (lo + hi) / 2` overflowing | `lo + (hi - lo) / 2` |
| `abs(INT_MIN)` or negating it | widen to `long long` first |
| `a * b` of two ints overflowing before being assigned to `long long` | `(long long)a * b` |
| sieve inner loop `p * p` overflowing | compute in `long long` |
| comparing floating-point results with `==` | compare against a small epsilon, or stay in integers |

:::quiz Integer math
? What is `-7 % 3` in C++?
- [ ] 2
- [x] -1
- [ ] 1
> The remainder takes the sign of the dividend, because division truncates toward zero.

? Why does `x = x * 10 + d` need a check before the multiplication?
- [x] signed overflow is undefined behaviour, so you must detect it before it happens
- [ ] multiplication is slow
- [ ] d could be negative
> Compare x with INT_MAX / 10 first, or compute in a wider type.

? How many multiplications does fast exponentiation need for x¹⁰⁰⁰?
- [x] about 2 × log₂ 1000 ≈ 20
- [ ] about 1000
- [ ] about 500
> Each step halves the exponent.
:::

## Learn more

- [cppreference: arithmetic operators](https://en.cppreference.com/w/cpp/language/operator_arithmetic) (overflow, division rules).
- *Concrete Mathematics* (Graham, Knuth, Patashnik), chapter 4 "Number Theory".
- [CP-Algorithms: Sieve of Eratosthenes](https://cp-algorithms.com/algebra/sieve-of-eratosthenes.html), [binary exponentiation](https://cp-algorithms.com/algebra/binary-exp.html).
