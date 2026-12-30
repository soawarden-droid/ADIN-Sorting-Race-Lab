# ADIN Sorting Race Lab

**Why is one sorting method faster — and when does the “fast” one lose?**

Sorting animations are pretty, but they hide the real question. This page races
eight sorting methods on the **exact same data** and counts the real work:
every comparison, every swap, every write. The winner is the method that does
the least counted work — not a stopwatch trick, and the page says so honestly.

![ADIN Sorting Race Lab preview](screenshot.png)

## How to use

Open `index.html` in any browser. No account, no internet, no install.

1. **The race** — pick a data shape (random, nearly sorted, reversed, already
   sorted, few unique values, sawtooth, organ pipe), a size (up to n = 120,
   because every step is recorded for the animation) and a seed. The same seed
   always makes the same list, so any race can be repeated exactly. Choose 2–4
   racers from bubble, selection, insertion, shell, merge, quick, heap and
   counting sort; each gets an identical copy. Play, pause, step once, restart,
   change speed. Live counters show comparisons, swaps, writes and total
   operations per racer. A table below counts all eight methods on the same
   data. You can also type your own numbers (spaces or commas, decimals and
   negatives welcome, up to 120 numbers) and race those.
2. **Growth lab** — counts operations (no animation) for n = 10, 50, 100, 500,
   1,000 and 5,000 for all eight methods on one shape, in a table and a
   hand-drawn SVG chart (log or linear scale), next to the reference rulers
   n·log₂(n) and n². At n = 5,000 the slow methods do over twelve million
   comparisons; counting that takes a moment, which is itself the lesson.
3. **The eight methods, honestly compared** — best/average/worst Big-O, extra
   memory, stable yes/no, how each works in simple words, when it wins and
   when it loses. Every claim matches the exact code on the page: bubble has
   early exit, quick uses a median-of-three pivot with Lomuto partitioning,
   shell uses halving gaps, merge writes into a helper array and back (2
   writes per element per level), counting sort handles negatives with an
   offset and accepts a value range of at most 20,000.
4. **Why n·log₂(n) is a floor** — n values can start in n! orders and each
   comparison can at best halve the possibilities, so any comparison sort
   needs at least log₂(n!) comparisons (n = 10 → 3,628,800 orders → at least
   22 comparisons). Counting sort does not break the floor: it never compares,
   it uses values as addresses and pays with memory.
5. **Learn cards + 8-question quiz** — every quiz answer is computed by the
   same counting code as the race (bubble/selection/insertion formulas,
   stability, the counting-sort condition, n² doubling, the lower bound, and
   a real counted race on reversed n = 32).

Counting rules, the same everywhere: a **comparison** is one check of two
values; a **swap** exchanges two positions (self-swaps never happen); a
**write** overwrites a position without a swap (insertion/shell shifts plus
putting the key back only if it moved, merge placements into the helper array
and back, counting-sort placements — exactly n). Total operations =
comparisons + swaps + writes.

Example, random data, n = 40, seed 42 (the screenshot): bubble 1,211 ·
selection 819 · insertion 964 · shell 453 · merge 600 · quick 334 · heap 490 ·
counting 40 total operations. Counting wins on operations — and pays with
memory, whole numbers in a small range only. On already sorted n = 60, bubble
(59 operations, early exit) beats counting (60).

## Tests — proven, not claimed

```
node tests/run-tests.js    # 13055/13055
node tests/smoke.js        # 61/61 DOM-stub first-paint + interactions
python3 make-screenshot.py # preview numbers dumped from the page's own core via node, with asserts
```

Known-answer anchors checked: bubble on reversed n = 5 makes 10 comparisons
and 10 swaps; bubble on sorted data stops after n−1 comparisons (early exit);
selection always makes exactly n(n−1)/2 comparisons on every shape; insertion
on sorted data makes n−1 comparisons and 0 writes, on reversed n = 5 makes 10
comparisons and 14 writes (10 shifts + 4 key placements); merge comparisons
stay within the known worst-case bound n·ceil(log₂ n) − 2^ceil(log₂ n) + 1
(17 at n = 8) and merge writes at n = 8 are exactly 48; counting sort makes 0
comparisons and exactly n writes, handles negatives by offset, and rejects
decimals and ranges over 20,000 with a plain-words error. Every algorithm is
checked for correct sorted output, permutation, and not mutating its input
across all 7 shapes, several seeds, sizes 0–101, duplicates, negatives and
decimals. Stability is proven with tagged duplicates for bubble, insertion,
merge and counting, with a concrete verified counterexample for selection.
Recorded animation steps are replayed and must land on the sorted array with
matching final counts, including at the n = 120 race cap. Growth ratios are
checked (bubble ≈ ×100 for ×10 size, merge ≈ ×15, counting exactly ×10), the
custom-input parser is tested on valid/junk/over-cap input, and quiz answers
are recomputed independently over 60 seeds. The smoke test drives the real
page script: step, play to the finish (winner announced by operations),
pause, shape change, racer-count validation, custom numbers, growth lab with
scale toggle, lower-bound control and quiz answering — with rendered numbers
checked against the core.

## Honest limits

- **Counts are operations on this data, not seconds.** Real speed also
  depends on cache, language, compiler and the exact data; a method with more
  operations can sometimes win in real time. The animation slows every racer
  down for your eyes — it is a teaching tool, not a benchmark.
- Quick sort here (median-of-three, Lomuto) still degrades toward O(n²) on
  data with very many equal values; the tests measure that rather than hiding
  it. Shell sort's average depends on the gap sequence; halving gaps are used
  and stated.
- Counting sort accepts whole numbers only, value range at most 20,000,
  because it builds one counter per possible value. The race is capped at
  n = 120 because every step is recorded; bigger sizes are counted, not
  animated, in the growth lab.
- For real programs, use your language's built-in sort — it is heavily
  optimised. This page is for learning how sorting work grows.

## License

MIT — see `LICENSE`.

Built by ADIN — adin-company.netlify.app
