#!/usr/bin/env python3
"""Preview image for ADIN Sorting Race Lab.
Every number is computed by running the page's own CORE in node and dumping
JSON — the screenshot cannot drift from the code the tests check."""
import json
import subprocess

from PIL import Image, ImageDraw, ImageFont

NODE_DUMP = r"""
const fs = require("fs");
const html = fs.readFileSync("index.html", "utf8");
const C = {};
new Function(html.split("// CORE-START")[1].split("// CORE-END")[0] + `
  this.ALGORITHMS=ALGORITHMS; this.makeArray=makeArray;
  this.runAlgorithm=runAlgorithm; this.growthTable=growthTable;
  this.lowerBound=lowerBound; this.prepareRace=prepareRace;
`).call(C);
const data = C.makeArray("random", 40, 42);
const counts = C.ALGORITHMS.map(a => {
  const r = C.runAlgorithm(a.id, data);
  return {id:a.id, name:a.name, color:a.color, comparisons:r.comparisons,
          swaps:r.swaps, writes:r.writes, total:r.total};
});
const growth5000 = C.growthTable("random", 42, [5000])[0];
console.log(JSON.stringify({
  data, counts,
  winners: C.prepareRace(data, ["bubble","insertion","merge","quick"]).winners,
  growth5000: {bubble: growth5000.results.bubble.total,
               merge: growth5000.results.merge.total,
               counting: growth5000.results.counting.total,
               nLogN: growth5000.nLogN, n2: growth5000.n2},
  lowerBound10: C.lowerBound(10)
}));
"""
out = subprocess.run(["node", "-e", NODE_DUMP], capture_output=True, text=True, check=True)
D = json.loads(out.stdout)
counts = {c["id"]: c for c in D["counts"]}

# sanity: the numbers the README and tests also claim
assert len(D["data"]) == 40 and sorted(D["data"]) != D["data"]
assert counts["counting"]["total"] == 40 and counts["counting"]["comparisons"] == 0
assert counts["selection"]["comparisons"] == 40 * 39 // 2
assert D["winners"] == ["quick"], D["winners"]
assert D["lowerBound10"] == {"n": 10, "orders": 3628800, "minComparisons": 22}
assert D["growth5000"]["bubble"] > 50 * D["growth5000"]["merge"]

W, H = 1200, 760
BG = (11, 13, 16); CARD = (20, 23, 28); CARD2 = (15, 18, 22); LINE = (42, 47, 55)
INK = (238, 241, 245); MUTED = (167, 176, 188)
TEAL = (63, 208, 201); AMBER = (245, 184, 76); GREEN = (76, 195, 138)


def hexrgb(h):
    return tuple(int(h[i:i + 2], 16) for i in (1, 3, 5))


def font(size, bold=False, mono=False):
    name = ("DejaVuSansMono-Bold.ttf" if bold else "DejaVuSansMono.ttf") if mono else \
           ("DejaVuSans-Bold.ttf" if bold else "DejaVuSans.ttf")
    return ImageFont.truetype(f"/usr/share/fonts/truetype/dejavu/{name}", size)


img = Image.new("RGB", (W, H), BG)
d = ImageDraw.Draw(img)


def text(x, y, s, f, fill, max_w=None):
    if max_w is not None:
        assert d.textlength(s, font=f) <= max_w, f"text too wide: {s!r}"
    d.text((x, y), s, font=f, fill=fill)


def card(x, y, w, h, title):
    d.rounded_rectangle([x, y, x + w, y + h], 16, fill=CARD, outline=LINE, width=2)
    text(x + 24, y + 16, title, font(16, True), TEAL, w - 48)


text(48, 28, "ADIN Sorting Race Lab", font(38, True), INK, 1104)
text(48, 80, "Same data, counted work: comparisons + swaps + writes. Winner by operations, not seconds.",
     font(19), MUTED, 1104)

# Left: four racers on the identical seed-42 list
card(48, 122, 640, 428, "THE RACE — RANDOM, n = 40, SEED 42, SAME LIST FOR ALL")
racers = ["bubble", "insertion", "merge", "quick"]
data = D["data"]
lo, hi = min(data), max(data)
for idx, rid in enumerate(racers):
    c = counts[rid]
    px = 72 + (idx % 2) * 316
    py = 168 + (idx // 2) * 192
    d.rounded_rectangle([px, py, px + 292, py + 176], 12, fill=CARD2, outline=LINE, width=1)
    colour = hexrgb(c["color"])
    d.rounded_rectangle([px + 16, py + 14, px + 30, py + 28], 4, fill=colour)
    text(px + 38, py + 12, c["name"], font(17, True), INK, 180)
    if rid in D["winners"]:
        text(px + 218, py + 12, "WINNER", font(14, True), GREEN, 70)
    text(px + 16, py + 38,
         f"{c['comparisons']} cmp · {c['swaps']} swap · {c['writes']} write",
         font(14, mono=True), MUTED, 262)
    text(px + 16, py + 60, f"total {c['total']:,} operations", font(16, True, mono=True), colour, 262)
    bx, by, bw, bh = px + 16, py + 86, 260, 76
    step = bw / len(data)
    for i, v in enumerate(data):
        h = 5 + (bh - 5) * (v - lo) / (hi - lo)
        d.rectangle([bx + i * step, by + bh - h, bx + (i + 1) * step - 1, by + bh], fill=colour)

# Right: all eight methods, exact counts
card(712, 122, 440, 428, "ALL 8 METHODS, SAME DATA")
text(736, 164, "Method", font(15, True), MUTED)
text(952, 164, "cmp", font(15, True), MUTED)
text(1012, 164, "swap", font(15, True), MUTED)
text(1072, 164, "total", font(15, True), MUTED)
y = 196
for c in D["counts"]:
    d.rounded_rectangle([736, y + 4, 748, y + 16], 3, fill=hexrgb(c["color"]))
    text(756, y, c["name"].replace(" sort", ""), font(17, True), INK, 190)
    text(952, y, f"{c['comparisons']:,}", font(16, mono=True), MUTED, 56)
    text(1012, y, f"{c['swaps']:,}", font(16, mono=True), MUTED, 56)
    star = " ★" if c["id"] == "counting" else ""
    text(1072, y, f"{c['total']:,}{star}", font(16, True, mono=True),
         GREEN if star else INK, 76)
    y += 38
text(736, y + 6, "★ counting wins on operations — it pays", font(15), AMBER, 392)
text(736, y + 30, "with memory, whole numbers only.", font(15), AMBER, 392)

# Bottom: growth + lower bound, real computed values
card(48, 566, 1104, 146, "GROWTH LAB + THE FLOOR NO COMPARISON SORT CAN BREAK")
g = D["growth5000"]
lines = [
    (f"At n = 5,000 (random, seed 42): bubble {g['bubble']:,} operations vs merge "
     f"{g['merge']:,} vs counting {g['counting']:,}.", INK),
    (f"Reference rulers: n·log2(n) = {g['nLogN']:,} · n² = {g['n2']:,}. "
     f"Double n and n² work grows about 4 times.", MUTED),
    ("n = 10 has 3,628,800 possible orders → at least 22 comparisons for any "
     "comparison sort. Counting never compares.", TEAL),
]
y = 606
for s, colour in lines:
    text(72, y, s, font(18), colour, 1056)
    y += 34

img.save("screenshot.png")
print("screenshot.png written", img.size)
print("seed42 n40 totals:", {c["id"]: c["total"] for c in D["counts"]})
print("growth n=5000:", g)
