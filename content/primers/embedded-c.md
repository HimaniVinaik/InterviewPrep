# Embedded C: Bits, Registers & Real-Time Patterns

> **Key idea:** Embedded code talks to hardware through **memory-mapped registers**: fixed addresses whose bits control peripherals. That needs precise **bit manipulation**, the `volatile` keyword, an understanding of **endianness**, and patterns that work without `malloc` and with **interrupts**: ring buffers, debouncing, and state machines.

## Bit manipulation on registers

| Operation | Code |
|---|---|
| set bit n | `reg |= (1u << n);` |
| clear bit n | `reg &= ~(1u << n);` |
| toggle bit n | `reg ^= (1u << n);` |
| test bit n | `(reg >> n) & 1u` |
| write a field of width w at position p | `reg = (reg & ~(mask << p)) | ((val & mask) << p);` with `mask = (1u << w) − 1` |

Use **unsigned** types (`uint32_t`) and `1u`: shifting a signed 1 into the sign bit is undefined. Wrap macro arguments in parentheses: `#define BIT(n) (1u << (n))`.

## volatile

`volatile` tells the compiler that a value can change outside the program's control (a hardware register, or a variable written by an ISR). Every read and write must actually happen. Without it, the compiler may cache the value and spin forever on `while (!flag)`. `volatile` does **not** make operations atomic. A read-modify-write shared with an interrupt still needs interrupts disabled briefly, or an atomic operation.

## Endianness

How a multi-byte value is laid out in memory: **little-endian** (x86, most ARM) stores the least significant byte first; **big-endian** (network order) stores the most significant byte first.
- Detect it: store `uint32_t x = 1` and look at its first byte.
- Swap 32 bits: `((x >> 24) & 0xFF) | ((x >> 8) & 0xFF00) | ((x << 8) & 0xFF0000) | (x << 24)`.
- Portable parsing: build values from bytes with shifts, never by casting a byte pointer to `uint32_t*`.

## Ring buffers (circular queues)

A fixed array with head and tail indices. With one producer (for example an ISR) and one consumer, each index is written by only one side. If the capacity is a power of two, `index & (N − 1)` replaces `% N`. Distinguish full from empty with a count, or by leaving one slot unused.

## Debouncing a button

Mechanical contacts bounce for a few milliseconds. Sample the pin periodically and accept a new state only after it has been stable for N consecutive samples (or T ms). An integrator/counter or a shift register of samples both work.

```cpp
#include <cstdint>
#include <cstdio>

#define BIT(n) (1u << (n))
#define SET_BIT(r, n) ((r) |= BIT(n))
#define CLR_BIT(r, n) ((r) &= ~BIT(n))
#define GET_FIELD(r, pos, width) (((r) >> (pos)) & ((1u << (width)) - 1u))
#define SET_FIELD(r, pos, width, v) \
    ((r) = ((r) & ~(((1u << (width)) - 1u) << (pos))) | (((v) & ((1u << (width)) - 1u)) << (pos)))

static uint32_t swap32(uint32_t x) {
    return ((x >> 24) & 0xFFu) | ((x >> 8) & 0xFF00u) | ((x << 8) & 0xFF0000u) | (x << 24);
}

// Debouncer: the output changes only after STABLE identical raw samples.
struct Debouncer { uint8_t state = 0, count = 0; };
static const uint8_t STABLE = 3;
static uint8_t debounce(Debouncer& d, uint8_t raw) {
    if (raw == d.state) { d.count = 0; return d.state; }
    if (++d.count >= STABLE) { d.state = raw; d.count = 0; }
    return d.state;
}

int main() {
    volatile uint32_t reg = 0;          // pretend this is a memory-mapped register
    SET_BIT(reg, 3);
    SET_FIELD(reg, 8, 4, 0xA);          // 4-bit field at bit 8
    printf("reg = 0x%08X, field = 0x%X\n", (unsigned)reg, (unsigned)GET_FIELD(reg, 8, 4));
    CLR_BIT(reg, 3);
    printf("after clearing bit 3: 0x%08X\n", (unsigned)reg);

    uint32_t one = 1;
    const unsigned char* first = (const unsigned char*)&one;   // char pointers may alias anything
    printf("this machine is %s-endian\n", *first == 1 ? "little" : "big");
    printf("swap32(0x12345678) = 0x%08X\n", (unsigned)swap32(0x12345678u));

    // Portable big-endian parse from bytes.
    const unsigned char wire[4] = {0x00, 0x00, 0x01, 0x2C};
    uint32_t v = ((uint32_t)wire[0] << 24) | ((uint32_t)wire[1] << 16) | ((uint32_t)wire[2] << 8) | wire[3];
    printf("parsed from network bytes: %u\n", (unsigned)v);

    Debouncer d;
    const uint8_t samples[] = {0, 1, 0, 1, 1, 1, 1, 0, 1, 1};
    printf("debounced:");
    for (uint8_t s : samples) printf(" %u", (unsigned)debounce(d, s));
    printf("\n");
    return 0;
}
```

## Interrupt-safety checklist

- Keep ISRs short: set a flag or push to a ring buffer, and do the work in the main loop.
- Variables shared with an ISR are `volatile`, and multi-byte or read-modify-write accesses are protected (briefly disable interrupts, or use atomics).
- No `malloc`, `printf` or blocking calls inside an ISR.

## Common mistakes

| Mistake | Fix |
|---|---|
| `1 << 31` with a signed 1 | `1u << 31` |
| macro without parentheses: `#define BIT(n) 1 << n` | `(1u << (n))` |
| assuming `volatile` makes `x++` atomic | disable interrupts around it, or use atomics |
| casting `uint8_t*` to `uint32_t*` to read a packet | alignment and endianness problems: assemble with shifts |
| reading a button pin directly | debounce it |
| ring buffer index `% N` with N not a power of two inside an ISR | fine, but slower; prefer powers of two |

:::quiz Embedded C
? What does `volatile` guarantee?
- [ ] that accesses are atomic
- [ ] that the variable lives in fast memory
- [x] every access in the code actually happens; the value isn't cached in a register
> It doesn't provide atomicity or ordering between threads.

? Which expression clears bit 5 of `reg`?
- [ ] reg |= (1u << 5)
- [ ] reg ^= (1u << 5)
- [x] reg &= ~(1u << 5)
> AND with a mask that has every bit set except bit 5.

? On a little-endian machine, how is 0x12345678 stored at increasing addresses?
- [ ] 12 34 56 78
- [ ] 56 78 12 34
- [x] 78 56 34 12
> The least significant byte comes first.
:::

## Learn more

- *Making Embedded Systems* (Elecia White).
- [Barr Group: Embedded C Coding Standard](https://barrgroup.com/embedded-systems/books/embedded-c-coding-standard).
- [Jack Ganssle: A guide to debouncing](http://www.ganssle.com/debouncing.htm).
