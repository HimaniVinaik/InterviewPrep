# Two Pointers

> **Key idea:** Keep two indices into the data and move them by a rule. Each move permanently rules out some candidates, so you do O(n) total work instead of checking all O(n²) pairs. The rule must be **justified**. Usually sortedness or symmetry tells you which pointer can safely move.

## Two flavours

**1. Converging pointers** (`l = 0`, `r = n − 1`, moving inward)
- Palindrome checks: compare `s[l]` and `s[r]`.
- Pair sums in a **sorted** array: if `a[l] + a[r]` is too small, `a[l]` can't pair with anything (even the largest is too small), so `++l`. If it's too large, `--r`.
- Container/area problems: the shorter side limits the area, so moving the taller side can never help. Move the shorter one.

**2. Same-direction pointers** (a fast reader and a slow writer)
- Remove or compact elements in place: `read` scans everything, and `write` marks the next free position.
- Fast/slow pointers in linked lists: middle node, cycle detection.

## Why it's correct: the elimination argument

For converging pair sums, think of the n×n grid of all pairs (i, j). Each step crosses out a whole row or column of pairs that **cannot** contain the answer. After at most n steps, every pair has been either crossed out or checked. Write this argument down in an interview. It shows you know *why* the algorithm works.

```cpp
#include <algorithm>
#include <cctype>
#include <cstdio>
#include <string>
#include <vector>
using namespace std;

// Converging: does a sorted array contain a pair with this sum?
bool pairSum(const vector<int>& a, int target, int& i, int& j) {
    int l = 0, r = (int)a.size() - 1;
    while (l < r) {
        int s = a[l] + a[r];
        if (s == target) { i = l; j = r; return true; }
        if (s < target) ++l;       // a[l] + (largest) is too small: a[l] is useless
        else --r;                  // a[r] + (smallest) is too big: a[r] is useless
    }
    return false;
}

// Same direction: remove duplicates from a sorted array in place; return the new length.
int dedupe(vector<int>& a) {
    if (a.empty()) return 0;
    int w = 1;                                  // a[0..w) holds the unique values so far
    for (int r = 1; r < (int)a.size(); ++r)
        if (a[r] != a[w - 1]) a[w++] = a[r];
    return w;
}

// Converging with skipping: is s a palindrome ignoring non-letters?
bool palindromeLetters(const string& s) {
    int l = 0, r = (int)s.size() - 1;
    while (l < r) {
        if (!isalpha((unsigned char)s[l])) { ++l; continue; }
        if (!isalpha((unsigned char)s[r])) { --r; continue; }
        if (tolower((unsigned char)s[l]) != tolower((unsigned char)s[r])) return false;
        ++l; --r;
    }
    return true;
}

int main() {
    vector<int> a = {1, 3, 4, 6, 8, 11};
    int i = -1, j = -1;
    bool found = pairSum(a, 10, i, j);
    printf("pair summing to 10: %s (%d + %d)\n", found ? "yes" : "no", a[i], a[j]);
    vector<int> d = {1, 1, 2, 3, 3, 3, 4};
    int n = dedupe(d);
    printf("unique length %d: ", n);
    for (int k = 0; k < n; ++k) printf("%d ", d[k]);
    printf("\n");
    printf("\"Was it a car or a cat I saw?\" palindrome: %d\n", palindromeLetters("Was it a car or a cat I saw?"));
    return 0;
}
```

## Extensions

- **3Sum / kSum:** sort, fix one element, then run converging pointers on the rest → O(n²). Skip equal neighbours to avoid duplicate triplets.
- **Trapping water / "max from both sides":** keep `leftMax` and `rightMax`, and process the side whose max is smaller. That side's answer is already determined.
- **Merging two sorted arrays:** one pointer per array, always take the smaller. Fill from the back when merging in place.

## Common mistakes

| Mistake | Fix |
|---|---|
| Using converging pointers on unsorted data | sort first (if indices aren't needed), or use a hash map |
| `while (l <= r)` when a pair needs two distinct elements | `l < r` |
| Infinite loop: a branch that moves neither pointer | every iteration must move at least one |
| Duplicates in kSum answers | after a match, skip equal values on both sides |
| Skipping loops that run past the other pointer | keep `l < r` inside the inner skips too |

:::quiz Two pointers
? Sorted array, `a[l] + a[r] < target`. Which move is safe?
- [ ] `--r`
- [ ] move both
- [x] `++l`, because `a[l]` can't reach the target even with the largest remaining value
> Moving r only makes the sum smaller.

? Container With Most Water: why move the pointer at the shorter line?
- [ ] it's always on the left
- [x] the area is limited by the shorter line, so keeping it and narrowing the width can never give more area
- [ ] the taller line can't be part of the answer
> Moving the taller line can only shrink the width without raising the limiting height.

? Which problem is a same-direction (read/write) two-pointer problem?
- [x] moving all zeros to the end while keeping order
- [ ] valid palindrome
- [ ] two sum in a sorted array
> The read pointer scans, and the write pointer places the non-zeros.
:::

## Learn more

- [LeetCode Explore: Two Pointers](https://leetcode.com/explore/learn/card/array-and-string/205/array-two-pointer-technique/).
- *Elements of Programming Interviews*, chapter "Arrays".
