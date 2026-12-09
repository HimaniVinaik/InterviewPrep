## memcpy-memmove
- concepts: c-memory
- warmup: c-embedded/strlen-strcpy-strcmp

**What this problem tests:** byte-level copying, and handling **overlapping** buffers correctly.

**Knowledge to have first**
- Casting `void*` to `unsigned char*` before doing arithmetic.
- memcpy assumes no overlap; memmove copies backwards when `dst` lies inside `[src, src + n)`.
- Returning `dst`, as the standard functions do.

**C++ you'll use:** `unsigned char*`, `size_t`, pointer comparison.

**Ask yourself before coding**
- Draw `src` and `dst` overlapping in both directions. Which one breaks a forward copy?

## strlen-strcpy-strcmp
- concepts: c-memory, arrays-strings
- warmup:

**What this problem tests:** null-terminated strings and pointer walking.

**Knowledge to have first**
- A C string ends at `'\0'`; `strlen` counts the bytes before it.
- `strcpy` copies the terminator too; the destination must have room for it.
- `strcmp` compares bytes as `unsigned char` and returns the difference at the first mismatch.

**C++ you'll use:** `const char*`, `while (*s)`.

**Ask yourself before coding**
- What's the classic one-line `strcpy` loop, and why is it unsafe?

## string-to-integer-atoi
- concepts: string-parsing, c-memory
- warmup: bit-manipulation/reverse-integer

**What this problem tests:** careful parsing with every edge case: spaces, sign, digits, and overflow.

**Knowledge to have first**
- Skip leading spaces, read an optional `+`/`-`, then read digits until a non-digit.
- Check for overflow **before** `result * 10 + digit`, and clamp to `INT_MAX`/`INT_MIN`.
- Stop at the first invalid character without failing.

**C++ you'll use:** `<climits>`, character comparisons `'0' <= c && c <= '9'`.

**Ask yourself before coding**
- What do `"+-12"`, `"   "` and `"-91283472332"` return?

## bit-macros-registers
- concepts: embedded-c, bits
- warmup: bit-manipulation/number-of-1-bits

**What this problem tests:** safe macros for setting, clearing, toggling and testing bits and fields in registers.

**Knowledge to have first**
- `reg |= (1u << n)`, `reg &= ~(1u << n)`, `reg ^= (1u << n)`, `(reg >> n) & 1u`.
- Parenthesise every macro argument and the whole expression.
- `volatile` for memory-mapped registers; unsigned fixed-width types (`uint32_t`).

**C++ you'll use:** `#define`, `<cstdint>`.

**Ask yourself before coding**
- What does `BIT(n) 1 << n` do when called as `BIT(a + 1)`?

## design-circular-queue
- concepts: queue-deque, class-design, embedded-c
- warmup: classics/implement-queue-using-stacks

**What this problem tests:** a fixed-size ring buffer with clear full/empty rules.

**Knowledge to have first**
- `head`, a `count`, and capacity k; the tail is `(head + count) % k`.
- Full when `count == k`, empty when `count == 0` (or leave one slot unused).
- Return false/−1 instead of overwriting or reading garbage.

**C++ you'll use:** `vector<int>` of size k, `%`.

**Ask yourself before coding**
- How would a power-of-two capacity let you replace `%` with `&`?

## endianness
- concepts: embedded-c, bits
- warmup: c-embedded/bit-macros-registers

**What this problem tests:** byte order in memory, and converting portably.

**Knowledge to have first**
- Little-endian stores the least significant byte first.
- Detect it by inspecting the first byte of `uint32_t x = 1` through an `unsigned char*`.
- Swap with shifts and masks; build values from bytes with shifts (never by casting a pointer).

**C++ you'll use:** `uint32_t`, `uint8_t`, `<<`, `>>`, `&`.

**Ask yourself before coding**
- Why is reading `*(uint32_t*)buf` from a packet buffer risky? (Alignment and aliasing.)

## reverse-words-in-a-string
- concepts: string-parsing, two-pointers
- warmup: classics/reverse-string

**What this problem tests:** an in-place string transformation: reverse the whole string, then each word, then compact the spaces.

**Knowledge to have first**
- Reversing a range with two pointers.
- Removing extra spaces with a read/write pointer.
- The simple approach (split into words, join in reverse order) for comparison.

**C++ you'll use:** `std::reverse(s.begin() + i, s.begin() + j)`, `string::resize`.

**Ask yourself before coding**
- Can you do it with O(1) extra space? (In C, yes; C++ `string` is mutable too.)

## aligned-malloc
- concepts: c-memory, bits
- warmup: c-embedded/memcpy-memmove

**What this problem tests:** pointer arithmetic for alignment, and storing bookkeeping data before the returned block.

**Knowledge to have first**
- Align up: `(addr + A − 1) & ~(A − 1)` for power-of-two A.
- Over-allocate by `A − 1 + sizeof(void*)` bytes.
- Store the original `malloc` pointer at `((void**)aligned)[−1]` so `aligned_free` can recover it.

**C++ you'll use:** `uintptr_t`, `malloc`, `free`.

**Ask yourself before coding**
- Why must A be a power of two for the mask trick?

## debounce-button
- concepts: embedded-c
- warmup: c-embedded/bit-macros-registers

**What this problem tests:** filtering a noisy digital input with a small state machine.

**Knowledge to have first**
- Contact bounce lasts a few milliseconds.
- Accept a new state only after N consecutive identical samples (or T ms of stability).
- Sampling from a periodic timer tick, and reporting edges (press/release events).

**C++ you'll use:** `uint8_t` counters, a struct with state.

**Ask yourself before coding**
- What sample period and N would you choose for a 10 ms bounce?

## memory-pool
- concepts: c-memory, linked-list, embedded-c
- warmup: c-embedded/aligned-malloc

**What this problem tests:** O(1) fixed-size allocation with a free list stored inside the free blocks.

**Knowledge to have first**
- A static array of N blocks, each at least `sizeof(void*)` bytes and suitably aligned.
- A free list: alloc pops the head; free pushes the block back.
- Optional safety: check that a freed pointer lies inside the pool and on a block boundary.

**C++ you'll use:** `union Block { Block* next; unsigned char data[SIZE]; };`.

**Ask yourself before coding**
- Why does a pool avoid fragmentation, and what does it give up?
