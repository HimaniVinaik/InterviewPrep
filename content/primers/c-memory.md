# C Memory, Pointers & Strings

> **Key idea:** In C, you manage memory **by hand**: pointers are addresses, strings are `char` arrays ending in `'\0'`, and nothing checks bounds for you. Interview questions that ask you to implement `memcpy`, `strlen`, `atoi` or an aligned allocator test whether you know exactly which bytes you may touch, what happens on **overlap**, and where **undefined behaviour** hides.

## Pointer basics

| Expression | Meaning |
|---|---|
| `int *p = &x;` | p holds x's address |
| `*p` | the value at that address |
| `p + 1` | the address **one element** further (`sizeof(int)` bytes) |
| `p[i]` | exactly `*(p + i)` |
| `const char *s` | the chars can't be modified through s (s itself can move) |
| `char *const s` | s can't move (the chars can change) |
| `void *` | a generic address; cast it to a typed pointer before doing arithmetic |
| `uintptr_t` | an integer big enough to hold a pointer (for alignment maths) |

## Strings

- A C string is bytes ending with `'\0'`. `strlen` counts the bytes **before** it, so a buffer needs `strlen + 1` bytes.
- `strcpy` doesn't check the size; `strncpy` may leave the result **unterminated**. Know both behaviours.
- `strcmp` returns `<0`, `0` or `>0`; compare characters as `unsigned char`.
- Parsing numbers (`atoi`): skip spaces, read an optional sign, accumulate digits, and **check for overflow before** multiplying by 10.

## memcpy vs memmove

`memcpy` assumes the source and destination **don't overlap**. `memmove` handles overlap: if `dst` is after `src` inside the same buffer, copy **backwards** so you don't overwrite bytes before reading them.

## Alignment

A type with alignment A must live at an address that's a multiple of A. To align an address up: `(addr + A − 1) & ~(A − 1)` (for A a power of two). *Aligned malloc* allocates `size + A − 1 + sizeof(void*)` bytes, aligns the address up, and stores the original pointer just **before** the aligned block so `aligned_free` can find it.

## Memory pools

A pool pre-allocates N fixed-size blocks and threads a **free list** through the unused blocks themselves (each free block stores a pointer to the next). Allocation pops the head, and freeing pushes the block back: both O(1), with no fragmentation. This is common in embedded and real-time code where `malloc` is banned.

```cpp
#include <cstddef>
#include <cstdint>
#include <cstdio>
#include <cstdlib>

void* my_memmove(void* dst, const void* src, size_t n) {
    unsigned char* d = (unsigned char*)dst;
    const unsigned char* s = (const unsigned char*)src;
    if (d == s || n == 0) return dst;
    if (d < s || d >= s + n) {                 // no harmful overlap: forward copy
        for (size_t i = 0; i < n; ++i) d[i] = s[i];
    } else {                                   // dst inside src's range: copy backwards
        for (size_t i = n; i-- > 0;) d[i] = s[i];
    }
    return dst;
}

int my_atoi(const char* s) {
    while (*s == ' ') ++s;
    int sign = 1;
    if (*s == '+' || *s == '-') { if (*s == '-') sign = -1; ++s; }
    int result = 0;
    while (*s >= '0' && *s <= '9') {
        int digit = *s - '0';
        if (result > (INT32_MAX - digit) / 10)  // would overflow: clamp
            return sign == 1 ? INT32_MAX : INT32_MIN;
        result = result * 10 + digit;
        ++s;
    }
    return sign * result;
}

void* aligned_malloc(size_t size, size_t align) {    // align: a power of two
    void* raw = malloc(size + align - 1 + sizeof(void*));
    if (!raw) return NULL;
    uintptr_t start = (uintptr_t)raw + sizeof(void*);
    uintptr_t aligned = (start + align - 1) & ~(uintptr_t)(align - 1);
    ((void**)aligned)[-1] = raw;               // remember the original pointer
    return (void*)aligned;
}
void aligned_free(void* p) { if (p) free(((void**)p)[-1]); }

int main() {
    char buf[] = "abcdef";
    my_memmove(buf + 2, buf, 4);               // overlapping shift right
    printf("memmove overlap: %s\n", buf);

    printf("atoi: %d %d %d\n", my_atoi("   -42"), my_atoi("4193 with words"), my_atoi("91283472332"));

    void* p = aligned_malloc(100, 64);
    printf("aligned to 64: %s\n", ((uintptr_t)p % 64 == 0) ? "yes" : "no");
    aligned_free(p);

    // A tiny pool: 4 blocks of 16 bytes, free list threaded through the blocks.
    union Block { Block* next; unsigned char data[16]; };
    static Block pool[4];
    Block* freeList = NULL;
    for (int i = 3; i >= 0; --i) { pool[i].next = freeList; freeList = &pool[i]; }
    Block* a = freeList; freeList = a->next;   // alloc
    Block* b = freeList; freeList = b->next;   // alloc
    printf("pool: a is block %d, b is block %d\n", (int)(a - pool), (int)(b - pool));
    a->next = freeList; freeList = a;          // free a
    Block* c = freeList; freeList = c->next;   // alloc again reuses a
    printf("pool: c reuses block %d\n", (int)(c - pool));
    return 0;
}
```

## Common undefined behaviour

| UB | Example |
|---|---|
| out-of-bounds access | `buf[n]` on an n-byte buffer (off by one with `'\0'`) |
| use after free / double free | keep ownership clear; set pointers to NULL after freeing |
| signed integer overflow | check before you multiply/add |
| uninitialised reads | `int x; return x;` |
| `memcpy` with overlap | use `memmove` |
| strict aliasing | reading a `float` through an `int*`: use `memcpy` instead |
| returning a pointer to a local variable | it dies when the function returns |

:::quiz C memory
? When must you copy backwards in memmove?
- [x] when dst lies inside [src, src + n), so a forward copy would overwrite bytes not yet read
- [ ] always
- [ ] when src lies after dst
> If dst is before src, a forward copy is safe.

? How many bytes does a buffer need to hold the string "hello"?
- [ ] 5
- [x] 6
- [ ] 4
> Five characters plus the terminating '\0'.

? Aligning address `a` up to a 16-byte boundary:
- [ ] a & 15
- [x] (a + 15) & ~15
- [ ] a | 15
> Add A − 1, then clear the low bits.

? In atoi, when should you check for overflow?
- [ ] after the loop finishes
- [x] before computing result * 10 + digit
- [ ] it can't overflow with int
> Signed overflow is undefined, so test first.
:::

## Learn more

- *The C Programming Language* (Kernighan & Ritchie), chapters 5–6.
- [cppreference (C): memmove](https://en.cppreference.com/w/c/string/byte/memmove).
- [SEI CERT C Coding Standard](https://wiki.sei.cmu.edu/confluence/display/c/SEI+CERT+C+Coding+Standard).
