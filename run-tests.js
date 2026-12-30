"use strict";
/* Extracts the pure CORE from index.html and tests it against known values:
   hand-computed operation counts, sorting correctness on every shape,
   stability with tagged duplicates, growth ratios, quiz recomputation. */
const fs = require("fs"), path = require("path");
const html = fs.readFileSync(path.join(__dirname, "..", "index.html"), "utf8");
const core = html.split("// CORE-START")[1].split("// CORE-END")[0];
const C = {};
new Function(core + `
  this.mulberry32=mulberry32; this.SHAPES=SHAPES; this.shapeById=shapeById;
  this.makeArray=makeArray; this.ALGORITHMS=ALGORITHMS; this.algoById=algoById;
  this.runAlgorithm=runAlgorithm; this.prepareRace=prepareRace;
  this.growthTable=growthTable; this.GROWTH_SIZES=GROWTH_SIZES;
  this.parseCustom=parseCustom; this.factorial=factorial; this.lowerBound=lowerBound;
  this.mergeWorstComparisons=mergeWorstComparisons; this.fmtInt=fmtInt;
  this.LEARN_CARDS=LEARN_CARDS; this.makeQuiz=makeQuiz;
  this.MAX_RACE_N=MAX_RACE_N; this.MAX_CUSTOM=MAX_CUSTOM;
  this.COUNTING_RANGE_LIMIT=COUNTING_RANGE_LIMIT;
`).call(C);

let pass = 0, fail = 0;
function ok(cond, name){ if(cond){pass++;} else {fail++; console.log("FAIL:", name);} }
function eq(a,b,name){ ok(a===b, name+" got "+JSON.stringify(a)+" want "+JSON.stringify(b)); }
function arrEq(a,b,name){ eq(JSON.stringify(a), JSON.stringify(b), name); }
function near(a,b,tol,name){ ok(typeof a==="number" && Math.abs(a-b)<=tol, name+" got "+a+" want "+b); }
const IDS = C.ALGORITHMS.map(a=>a.id);
const SHAPE_IDS = C.SHAPES.map(s=>s.id);
function reference(a){ return a.slice().sort((x,y)=>x-y); }
function isPermutation(a,b){
  if(a.length!==b.length) return false;
  const m = new Map();
  a.forEach(v=>m.set(v,(m.get(v)||0)+1));
  for(const v of b){ if(!m.get(v)) return false; m.set(v,m.get(v)-1); }
  return true;
}

/* metadata completeness */
eq(IDS.length, 8, "8 algorithms");
arrEq(IDS, ["bubble","selection","insertion","shell","merge","quick","heap","counting"], "algorithm ids");
eq(SHAPE_IDS.length, 7, "7 shapes");
for(const a of C.ALGORITHMS){
  ok(a.best.includes("O(") && a.average.includes("O(") || a.average.includes("O(n"), a.id+" big-O present");
  ok(a.memory.length>2 && typeof a.stable==="boolean", a.id+" memory+stable present");
  ok(a.how.length>60 && a.wins.length>20 && a.loses.length>20, a.id+" how/wins/loses real text");
  ok(/^#[0-9a-f]{6}$/i.test(a.color), a.id+" colour");
}
eq(C.algoById("merge").stable, true, "merge marked stable");
eq(C.algoById("insertion").stable, true, "insertion marked stable");
eq(C.algoById("bubble").stable, true, "bubble marked stable");
eq(C.algoById("counting").stable, true, "counting marked stable");
eq(C.algoById("selection").stable, false, "selection marked unstable");
eq(C.algoById("quick").stable, false, "quick marked unstable");
eq(C.algoById("heap").stable, false, "heap marked unstable");
eq(C.algoById("shell").stable, false, "shell marked unstable");
eq(C.algoById("nope"), null, "unknown algorithm null");
eq(C.shapeById("nope"), null, "unknown shape null");
eq(C.makeArray("nope", 5, 1), null, "unknown shape makes null");

/* correctness + permutation + input untouched, every shape/seed/size */
const SIZES = [0,1,2,3,5,8,13,40,101];
for(const shape of SHAPE_IDS)
  for(const seed of [1,42,777])
    for(const n of SIZES){
      const data = C.makeArray(shape, n, seed);
      eq(data.length, n, shape+" length n="+n);
      for(const id of IDS){
        const before = data.slice();
        const r = C.runAlgorithm(id, data);
        eq(r.ok, true, id+" ok "+shape+" n="+n+" seed="+seed+(r.error?" err="+r.error:""));
        arrEq(r.sorted, reference(data), id+" sorts "+shape+" n="+n+" seed="+seed);
        ok(isPermutation(data, r.sorted), id+" permutation "+shape+" n="+n);
        arrEq(data, before, id+" does not mutate input "+shape+" n="+n);
        eq(r.total, r.comparisons+r.swaps+r.writes, id+" total is sum "+shape+" n="+n);
        ok(r.comparisons>=0 && r.swaps>=0 && r.writes>=0, id+" counts non-negative");
      }
    }

/* awkward explicit arrays: duplicates, negatives, decimals, all equal */
const AWKWARD = [
  [], [7], [2,1], [1,1], [3,3,3,3], [0,-1,5,-7,0,5],
  [2.5,-0.5,2.5,10.25,-0.5], [100,-100,0,50,-50],
  [9,8,7,6,5,4,3,2,1,0,-1], [1,3,2,3,1,3,2]
];
for(const data of AWKWARD)
  for(const id of IDS){
    const r = C.runAlgorithm(id, data);
    const countingRejects = id==="counting" && data.some(v=>Math.floor(v)!==v);
    if(countingRejects){
      eq(r.ok, false, "counting rejects decimals "+JSON.stringify(data));
      ok(r.error.includes("whole numbers"), "counting decimal error explains");
    } else {
      eq(r.ok, true, id+" ok awkward "+JSON.stringify(data));
      arrEq(r.sorted, reference(data), id+" sorts awkward "+JSON.stringify(data));
    }
  }

/* counting sort: negatives via offset, range limit, writes = n, 0 comparisons */
const neg = C.runAlgorithm("counting", [3,-2,0,-2,7]);
arrEq(neg.sorted, [-2,-2,0,3,7], "counting handles negatives by offset");
eq(neg.comparisons, 0, "counting comparisons honestly 0");
eq(neg.swaps, 0, "counting swaps 0");
eq(neg.writes, 5, "counting writes = n");
const wide = C.runAlgorithm("counting", [0, C.COUNTING_RANGE_LIMIT]);
eq(wide.ok, false, "counting rejects range over limit");
ok(wide.error.includes("one counter per possible value"), "counting range error explains why");
const atLimit = C.runAlgorithm("counting", [0, C.COUNTING_RANGE_LIMIT-1, 5]);
eq(atLimit.ok, true, "counting accepts range exactly at limit");
arrEq(atLimit.sorted, [0,5,C.COUNTING_RANGE_LIMIT-1], "counting at-limit sorts");
for(const n of [1,2,10,57,200]){
  const r = C.runAlgorithm("counting", C.makeArray("random", n, 9));
  eq(r.writes, n, "counting writes=n for n="+n);
  eq(r.comparisons, 0, "counting comparisons=0 for n="+n);
}

/* hand-computed exact counts */
let r = C.runAlgorithm("bubble", [5,4,3,2,1]);
eq(r.comparisons, 10, "bubble reversed n=5 comparisons 10");
eq(r.swaps, 10, "bubble reversed n=5 swaps 10");
eq(r.writes, 0, "bubble writes 0");
r = C.runAlgorithm("bubble", [1,2,3,4,5,6]);
eq(r.comparisons, 5, "bubble sorted early exit n-1 comparisons");
eq(r.swaps, 0, "bubble sorted 0 swaps");
r = C.runAlgorithm("bubble", [2,1,3,4,5]);
eq(r.comparisons, 7, "bubble one swap then clean pass: 4+3 comparisons");
eq(r.swaps, 1, "bubble one swap");
for(const n of [2,5,10,33,60])
  for(const shape of SHAPE_IDS){
    const rr = C.runAlgorithm("selection", C.makeArray(shape, n, 42));
    eq(rr.comparisons, n*(n-1)/2, "selection comparisons n(n-1)/2 "+shape+" n="+n);
    ok(rr.swaps <= n-1, "selection swaps at most n-1 "+shape+" n="+n);
    eq(rr.writes, 0, "selection writes 0");
  }
r = C.runAlgorithm("insertion", [1,2,3,4,5]);
eq(r.comparisons, 4, "insertion sorted n-1 comparisons");
eq(r.writes, 0, "insertion sorted 0 writes (no shifts, key stays)");
r = C.runAlgorithm("insertion", [5,4,3,2,1]);
eq(r.comparisons, 10, "insertion reversed n=5 comparisons 10");
eq(r.writes, 14, "insertion reversed writes = 10 shifts + 4 key placements");
eq(r.swaps, 0, "insertion swaps 0 (shifts are writes)");
r = C.runAlgorithm("insertion", [2,1,3]);
eq(r.comparisons, 2, "insertion [2,1,3] comparisons: 1 shift-check + 1 fit-check");
eq(r.writes, 2, "insertion [2,1,3] writes: 1 shift + 1 placement");
/* inversions identity: bubble swaps = insertion shifts */
for(const seed of [3,42,99]){
  const data = C.makeArray("random", 60, seed);
  let inv = 0;
  for(let i=0;i<data.length;i++) for(let j=i+1;j<data.length;j++) if(data[i]>data[j]) inv++;
  eq(C.runAlgorithm("bubble", data).swaps, inv, "bubble swaps = inversion count seed="+seed);
}
/* merge: known worst-case comparison bound, writes for power of two */
eq(C.mergeWorstComparisons(8), 17, "merge worst comparisons n=8 is 17");
eq(C.mergeWorstComparisons(10), 25, "merge worst comparisons n=10 is 25");
eq(C.mergeWorstComparisons(1), 0, "merge worst n=1 is 0");
for(const n of [2,3,5,8,10,16,31,64,100])
  for(const shape of SHAPE_IDS)
    for(const seed of [1,42]){
      const rr = C.runAlgorithm("merge", C.makeArray(shape, n, seed));
      ok(rr.comparisons <= C.mergeWorstComparisons(n),
         "merge comparisons within worst bound "+shape+" n="+n+" got "+rr.comparisons);
      eq(rr.swaps, 0, "merge swaps 0");
    }
r = C.runAlgorithm("merge", [8,7,6,5,4,3,2,1]);
eq(r.writes, 48, "merge n=8 writes = 2 per element per level x 3 levels = 48");
ok(r.comparisons <= 17, "merge reversed n=8 comparisons <= 17, got "+r.comparisons);
/* quick: median-of-three saves sorted/reversed from quadratic */
for(const shape of ["sorted","reversed"]){
  const rr = C.runAlgorithm("quick", C.makeArray(shape, 200, 1));
  ok(rr.comparisons < 200*12, "quick "+shape+" n=200 near n log n, got "+rr.comparisons);
  ok(rr.comparisons > 200, "quick "+shape+" still does real work");
}
const qEqual = C.runAlgorithm("quick", new Array(60).fill(7));
arrEq(qEqual.sorted, new Array(60).fill(7), "quick all-equal sorts");
ok(qEqual.comparisons > 60*60/4, "quick all-equal degenerates toward n^2 (documented), got "+qEqual.comparisons);
/* heap: all-equal repairs stop at once */
r = C.runAlgorithm("heap", new Array(50).fill(3));
ok(r.comparisons < 4*50, "heap all-equal near-linear, got "+r.comparisons);
eq(r.writes, 0, "heap writes 0");
/* shell beats insertion on reversed medium data, still correct */
const rev200 = C.makeArray("reversed", 200, 1);
ok(C.runAlgorithm("shell", rev200).total < C.runAlgorithm("insertion", rev200).total,
   "shell total < insertion total on reversed n=200");

/* stability with tagged duplicates */
function tagged(vals){ return vals.map((v,i)=>({v:v, tag:i})); }
const dupData = tagged([2,1,2,3,1,2,1,3,2,1]);
for(const id of ["bubble","insertion","merge","counting"]){
  const rr = C.runAlgorithm(id, dupData);
  eq(rr.ok, true, id+" tagged ok");
  let stable = true, sortedOk = true;
  for(let i=1;i<rr.sorted.length;i++){
    if(rr.sorted[i-1].v > rr.sorted[i].v) sortedOk = false;
    if(rr.sorted[i-1].v === rr.sorted[i].v && rr.sorted[i-1].tag > rr.sorted[i].tag) stable = false;
  }
  ok(sortedOk, id+" tagged sorted by value");
  ok(stable, id+" stable: equal tags keep order");
}
/* concrete verified instability counterexample for selection: [2a,2b,1] */
r = C.runAlgorithm("selection", tagged([2,2,1]));
arrEq(r.sorted.map(x=>x.tag), [2,1,0], "selection counterexample reorders equals (2b before 2a)");

/* seeded RNG + shape properties */
arrEq(C.makeArray("random", 50, 42), C.makeArray("random", 50, 42), "same seed same array");
ok(JSON.stringify(C.makeArray("random",50,42)) !== JSON.stringify(C.makeArray("random",50,43)),
   "different seed different array");
const rngA = C.mulberry32(7), rngB = C.mulberry32(7);
for(let i=0;i<20;i++) eq(rngA(), rngB(), "mulberry32 reproducible draw "+i);
const rngC = C.mulberry32(123);
for(let i=0;i<100;i++){ const v = rngC(); ok(v>=0 && v<1, "rng in [0,1)"); }
arrEq(C.makeArray("reversed", 6, 1), [6,5,4,3,2,1], "reversed exact");
arrEq(C.makeArray("sorted", 6, 1), [1,2,3,4,5,6], "sorted exact");
arrEq(C.makeArray("sawtooth", 12, 1), [10,20,30,40,50,60,70,80,90,100,10,20], "sawtooth exact");
for(const n of [10,40,120]){
  const rev = C.makeArray("reversed", n, 5);
  let strict = true;
  for(let i=1;i<n;i++) if(!(rev[i] < rev[i-1])) strict = false;
  ok(strict, "reversed strictly descending n="+n);
  const few = C.makeArray("few-unique", n, 5);
  ok(new Set(few).size <= 5, "few-unique distinct <= 5 n="+n);
  const nearArr = C.makeArray("nearly-sorted", n, 5);
  const k = Math.max(1, Math.round(n/10));
  let inPlace = 0, inv = 0;
  nearArr.forEach((v,i)=>{ if(v===i+1) inPlace++; });
  for(let i=0;i<n;i++) for(let j=i+1;j<n;j++) if(nearArr[i]>nearArr[j]) inv++;
  ok(inPlace >= n - 2*k, "nearly sorted mostly in place n="+n+" inPlace="+inPlace);
  ok(inv <= k, "nearly sorted inversions <= swaps n="+n+" inv="+inv);
  const pipe = C.makeArray("organ-pipe", n, 5);
  const peak = Math.max.apply(null, pipe);
  ok(pipe[0] < peak && pipe[n-1] < peak, "organ pipe ends below peak n="+n);
  let upThenDown = true, seenPeak = false;
  for(let i=1;i<n;i++){
    if(pipe[i] < pipe[i-1]) seenPeak = true;
    if(seenPeak && pipe[i] > pipe[i-1]) upThenDown = false;
  }
  ok(upThenDown, "organ pipe rises then falls n="+n);
  const rand = C.makeArray("random", n, 5);
  ok(rand.every(v=>v>=1 && v<=100 && Math.floor(v)===v), "random values whole 1..100 n="+n);
}

/* recorded steps replay to the sorted array; counts in steps match totals */
for(const id of IDS){
  const data = C.makeArray("random", 40, 42);
  const rr = C.runAlgorithm(id, data, {recordSteps:true});
  ok(rr.steps.length > 0, id+" records steps");
  eq(rr.stepsTruncated, false, id+" steps not truncated at n=40");
  const replay = data.slice();
  for(const ev of rr.steps){
    if(ev.kind==="swap"){ const t=replay[ev.i]; replay[ev.i]=replay[ev.j]; replay[ev.j]=t; }
    else if(ev.kind==="write"){ replay[ev.i] = ev.value; }
  }
  arrEq(replay, reference(data), id+" step replay reaches sorted array");
  const last = rr.steps[rr.steps.length-1];
  eq(last.kind, "done", id+" last step is done");
  eq(last.comparisons, rr.comparisons, id+" final step comparisons = total");
  eq(last.swaps, rr.swaps, id+" final step swaps = total");
  eq(last.writes, rr.writes, id+" final step writes = total");
  let mono = true;
  for(let i=1;i<rr.steps.length;i++)
    if(rr.steps[i].comparisons+rr.steps[i].swaps+rr.steps[i].writes <
       rr.steps[i-1].comparisons+rr.steps[i-1].swaps+rr.steps[i-1].writes) mono = false;
  ok(mono, id+" step counts never go backwards");
}
/* worst race size still fits the step cap */
for(const id of IDS){
  const rr = C.runAlgorithm(id, C.makeArray("reversed", C.MAX_RACE_N, 1), {recordSteps:true});
  eq(rr.stepsTruncated, false, id+" reversed n=120 steps within cap ("+rr.steps.length+")");
}

/* prepareRace: identical data, winner by total, counting error excluded */
const raceData = C.makeArray("random", 40, 42);
const race = C.prepareRace(raceData, ["bubble","merge","quick","counting"]);
arrEq(race.input, raceData, "race keeps the shared input");
eq(race.racers.length, 4, "race has 4 racers");
for(const racer of race.racers)
  arrEq(racer.sorted, reference(raceData), "racer "+racer.id+" sorted the same data");
arrEq(race.winners, ["counting"], "counting wins random n=40 on operations");
eq(race.bestTotal, 40, "counting total = n = 40");
const sortedRace = C.prepareRace(C.makeArray("sorted", 60, 1), ["bubble","counting","selection"]);
arrEq(sortedRace.winners, ["bubble"], "bubble early-exit beats counting on sorted n=60 (59 < 60)");
eq(sortedRace.bestTotal, 59, "bubble sorted total 59");
const decRace = C.prepareRace([2.5,1.5,3.5], ["bubble","counting"]);
arrEq(decRace.winners, ["bubble"], "counting excluded on decimals, bubble wins");
eq(decRace.racers[1].ok, false, "counting racer carries its error");

/* growth: shapes of growth, reference rulers, exact selection column */
const growth = C.growthTable("random", 42, [100, 1000]);
eq(growth.length, 2, "growth rows");
eq(growth[0].n2, 10000, "growth n^2 ruler n=100");
eq(growth[0].nLogN, 664, "growth n log2 n ruler n=100");
eq(growth[1].results.selection.comparisons, 1000*999/2, "growth selection comparisons exact");
const bubbleRatio = growth[1].results.bubble.total / growth[0].results.bubble.total;
ok(bubbleRatio > 60 && bubbleRatio < 160,
   "bubble x10 size grows ~x100 (quadratic), ratio="+bubbleRatio.toFixed(1));
const mergeRatio = growth[1].results.merge.total / growth[0].results.merge.total;
ok(mergeRatio > 8 && mergeRatio < 25,
   "merge x10 size grows ~x15 (n log n), ratio="+mergeRatio.toFixed(1));
const countingRatio = growth[1].results.counting.total / growth[0].results.counting.total;
eq(countingRatio, 10, "counting x10 size grows exactly x10 (writes=n)");
ok(growth[1].results.bubble.total > 20 * growth[1].results.merge.total,
   "at n=1000 bubble does >20x merge operations");
arrEq(C.GROWTH_SIZES, [10,50,100,500,1000,5000], "growth sizes as promised");
const fullGrowth = C.growthTable("random", 42);
eq(fullGrowth.length, 6, "full growth table 6 rows");
for(const row of fullGrowth)
  for(const id of IDS)
    eq(row.results[id].ok, true, "growth "+id+" runs at n="+row.n);
ok(fullGrowth[5].results.selection.comparisons > 12000000,
   "selection at n=5000 over 12M comparisons, got "+fullGrowth[5].results.selection.comparisons);

/* custom parser */
let p = C.parseCustom("9, 3, 7, 3, -2, 8, 5");
eq(p.ok, true, "parser accepts commas");
arrEq(p.values, [9,3,7,3,-2,8,5], "parser values exact");
arrEq(C.parseCustom("1 2  3\n4;5").values, [1,2,3,4,5], "parser spaces/newlines/semicolons");
arrEq(C.parseCustom("2.5, -0.5, .25, 1e2").values, [2.5,-0.5,0.25,100], "parser decimals/exponent");
eq(C.parseCustom("").ok, false, "parser rejects empty");
eq(C.parseCustom("   ").ok, false, "parser rejects blanks");
p = C.parseCustom("3, banana, 5");
eq(p.ok, false, "parser rejects junk");
ok(p.error.includes("banana") && p.error.includes("not a number"), "parser names the junk token");
eq(C.parseCustom("5").ok, false, "parser rejects single number");
eq(C.parseCustom("1,2,").ok, true, "parser tolerates trailing comma");
const tooMany = Array.from({length:C.MAX_CUSTOM+1},(_,i)=>i).join(",");
p = C.parseCustom(tooMany);
eq(p.ok, false, "parser caps length");
ok(p.error.includes(String(C.MAX_CUSTOM)), "parser cap error states the cap");
eq(C.parseCustom(Array.from({length:C.MAX_CUSTOM},(_,i)=>i).join(" ")).ok, true,
   "parser accepts exactly the cap");
eq(C.parseCustom("1, 99999999999").ok, false, "parser rejects huge numbers");
eq(C.parseCustom("1, NaN").ok, false, "parser rejects NaN text");
eq(C.parseCustom("1, Infinity").ok, false, "parser rejects Infinity text");
eq(C.parseCustom(null).ok, false, "parser rejects null");

/* lower bound */
eq(C.factorial(10), 3628800, "10! exact");
eq(C.factorial(5), 120, "5! exact");
let lb = C.lowerBound(10);
eq(lb.orders, 3628800, "lower bound orders n=10");
eq(lb.minComparisons, 22, "lower bound comparisons n=10 is 22");
ok(Math.pow(2,21) < 3628800 && 3628800 <= Math.pow(2,22), "2^21 < 10! <= 2^22");
eq(C.lowerBound(5).minComparisons, 7, "lower bound n=5 is 7 (2^6=64<120<=128)");
eq(C.lowerBound(1).minComparisons, 0, "lower bound n=1 is 0");
for(let n=2;n<=15;n++){
  const b = C.lowerBound(n);
  ok(Math.pow(2, b.minComparisons-1) < b.orders && b.orders <= Math.pow(2, b.minComparisons),
     "lower bound tight for n="+n);
}
/* merge lives near the floor; bubble on reversed is far above it */
ok(C.runAlgorithm("merge", C.makeArray("random", 64, 42)).comparisons < 64*6,
   "merge comparisons near n log n floor at n=64");

/* formatting + learn cards */
eq(C.fmtInt(3628800), "3,628,800", "fmtInt commas");
eq(C.fmtInt(40), "40", "fmtInt small");
eq(C.fmtInt(null), "—", "fmtInt unknown dash");
eq(C.LEARN_CARDS.length, 8, "8 learn cards");
C.LEARN_CARDS.forEach((c,i)=>ok(c[0].length>3 && c[1].length>60, "learn card "+i+" real text"));

/* quiz: structure + answers recomputed independently, many seeds */
const stableNames = C.ALGORITHMS.filter(a=>a.stable).map(a=>a.name);
for(let seed=0; seed<60; seed++){
  const qs = C.makeQuiz(seed*7919+13);
  eq(qs.length, 8, "quiz 8 questions seed "+seed);
  qs.forEach((q,qi)=>{
    eq(q.options.length, 4, "quiz 4 options seed "+seed+" q"+qi);
    eq(new Set(q.options).size, 4, "quiz options unique seed "+seed+" q"+qi);
    ok(q.answer>=0 && q.answer<4, "quiz answer in range seed "+seed+" q"+qi);
    ok(q.why.length>20, "quiz explanation seed "+seed+" q"+qi);
    const d = q.data, correct = q.options[q.answer];
    if(q.kind==="bubble-reversed"){
      eq(correct, C.fmtInt(d.n*(d.n-1)/2), "quiz bubble formula seed "+seed);
      const rev = Array.from({length:d.n},(_,i)=>d.n-i);
      eq(C.runAlgorithm("bubble", rev).comparisons, d.n*(d.n-1)/2,
         "quiz bubble matches instrumented run seed "+seed);
    }
    if(q.kind==="selection")
      eq(correct, C.fmtInt(d.n*(d.n-1)/2), "quiz selection formula seed "+seed);
    if(q.kind==="insertion-sorted"){
      eq(correct, C.fmtInt(d.n-1), "quiz insertion formula seed "+seed);
      eq(C.runAlgorithm("insertion", C.makeArray("sorted", d.n, 1)).comparisons, d.n-1,
         "quiz insertion matches run seed "+seed);
    }
    if(q.kind==="stable")
      ok(stableNames.includes(correct), "quiz stable answer really stable seed "+seed);
    if(q.kind==="counting-condition")
      eq(correct, "Whole numbers in a small range", "quiz counting condition seed "+seed);
    if(q.kind==="growth-double")
      eq(correct, "About 4 times", "quiz doubling seed "+seed);
    if(q.kind==="lower-bound"){
      eq(correct, C.fmtInt(C.lowerBound(d.n).minComparisons), "quiz lower bound seed "+seed);
      ok(q.q.includes(C.fmtInt(C.factorial(d.n))), "quiz lower bound states orders seed "+seed);
    }
    if(q.kind==="race-reversed-32"){
      const rev = C.makeArray("reversed", 32, 1);
      eq(d.bubbleTotal, C.runAlgorithm("bubble", rev).total, "quiz bubble total seed "+seed);
      eq(d.mergeTotal, C.runAlgorithm("merge", rev).total, "quiz merge total seed "+seed);
      ok(d.mergeTotal < d.bubbleTotal, "quiz merge really wins seed "+seed);
      eq(correct, "Merge sort — "+C.fmtInt(d.mergeTotal)+" operations", "quiz race answer seed "+seed);
    }
  });
}
const quizTexts = new Set();
for(let seed=0; seed<20; seed++) quizTexts.add(C.makeQuiz(seed).map(q=>q.q).join("|"));
ok(quizTexts.size > 10, "quiz varies across seeds ("+quizTexts.size+"/20 distinct)");
arrEq(C.makeQuiz(42).map(q=>q.q), C.makeQuiz(42).map(q=>q.q), "quiz seedable: same seed same questions");

/* page hygiene: offline, honest labels */
ok(!/https?:\/\//.test(html), "no external URLs in index.html");
ok(html.includes("Built by ADIN — adin-company.netlify.app"), "ADIN footer present");
ok(html.includes("counted operations"), "page says winner by counted operations");
ok(html.includes("not seconds"), "page says not seconds");
ok(html.includes("median-of-three"), "page documents quick pivot rule");
ok(html.includes("20,000"), "page states counting range limit");
ok(html.includes("n = 120"), "page states race cap");

console.log(pass+"/"+(pass+fail)+" tests passed");
if(fail) process.exit(1);
