"use strict";
/* Smoke test: runs the page's whole script against a minimal DOM stub.
   Catches syntax errors and first-paint crashes, simulates the race,
   growth lab, custom input and quiz, and checks rendered numbers against
   the extracted core. It does NOT replace opening the page in a browser. */
const fs = require("fs"), path = require("path"), vm = require("vm");
const html = fs.readFileSync(path.join(__dirname, "..", "index.html"), "utf8");
const script = html.split("<script>")[1].split("</script>")[0];

/* core, for expected numbers */
const C = {};
new Function(html.split("// CORE-START")[1].split("// CORE-END")[0] + `
  this.makeArray=makeArray; this.runAlgorithm=runAlgorithm; this.fmtInt=fmtInt;
  this.lowerBound=lowerBound;
`).call(C);

/* Defaults must match the HTML control values. */
const defaults = {
  "in-shape":"random", "in-n":"40", "in-seed":"42", "in-speed":"5",
  "in-custom":"", "growth-shape":"random", "growth-seed":"42",
  "growth-log":"log", "lb-n":"10"
};
const checkedDefaults = {
  "racer-bubble":true, "racer-selection":false, "racer-insertion":true,
  "racer-shell":false, "racer-merge":true, "racer-quick":true,
  "racer-heap":false, "racer-counting":false
};
const els = {};
function makeEl(id){
  return {
    id, value: defaults[id] !== undefined ? defaults[id] : "",
    checked: !!checkedDefaults[id],
    textContent:"", innerHTML:"", className:"", style:{}, dataset:{},
    hidden:false, disabled:false, listeners:{},
    addEventListener(ev,fn){ (this.listeners[ev] = this.listeners[ev] || []).push(fn); },
    querySelector(){ return makeEl(id+">child"); },
    querySelectorAll(){ return []; },
    scrollIntoView(){}
  };
}
const quizButtons = [];
for(let q=0;q<8;q++) for(let o=0;o<4;o++){
  const b = makeEl("quiz-btn-"+q+"-"+o);
  b.dataset = {q:String(q), o:String(o)};
  quizButtons.push(b);
}
let intervalFn = null, intervalMs = null;
const sandbox = {
  console,
  setInterval(fn, ms){ intervalFn = fn; intervalMs = ms; return 1; },
  clearInterval(){ intervalFn = null; }
};
sandbox.document = {
  getElementById: id => (els[id] = els[id] || makeEl(id)),
  querySelectorAll: sel => sel === "#quiz-box button" ? quizButtons : []
};
sandbox.globalThis = sandbox;
vm.createContext(sandbox);
vm.runInContext(script, sandbox);
/* controls the page only reads inside callbacks */
["in-speed","in-shape","in-seed","in-custom","growth-log","lb-n",
 "racer-insertion","racer-merge","racer-quick"].forEach(id=>sandbox.document.getElementById(id));

let pass=0, fail=0;
function ok(c,n){ if(c) pass++; else { fail++; console.log("FAIL:",n); } }
function has(id,text,n){ ok(els[id] && els[id].innerHTML.includes(text),
  n+" (looking for '"+text+"' in #"+id+")"); }
function fire(id,ev){ (els[id].listeners[ev]||[]).forEach(fn=>fn({target:els[id]})); }

/* first paint: race panels + count table match the core exactly */
const data = C.makeArray("random", 40, 42);
has("race-grid","Bubble sort","bubble racer renders");
has("race-grid","Insertion sort","insertion racer renders");
has("race-grid","Merge sort","merge racer renders");
has("race-grid","Quick sort","quick racer renders");
has("race-grid","class='bar","bars render");
has("shape-note","","shape note element exists");
ok(els["shape-note"].textContent.includes("no pattern"), "shape note text renders");
for(const id of ["bubble","selection","insertion","shell","merge","quick","heap","counting"]){
  const r = C.runAlgorithm(id, data);
  has("count-answer", "<b>"+C.fmtInt(r.total)+"</b>", "count table total matches core: "+id);
}
has("count-answer","Counting sort ★","counting marked winner on random n=40");
has("count-answer","Winner by counted operations is marked","honest winner wording");
has("algo-answer","O(n log n)","algorithm table renders");
has("algo-answer","median of the first, middle and last","quick pivot documented on page");
has("algo-answer","When it loses:","when-it-loses renders");
has("lb-answer","3,628,800","lower bound orders render");
has("lb-answer","at least 22 comparisons","lower bound comparisons render");
has("learn-grid","Count work, not seconds","learn cards render");
has("quiz-score","0 / 8","quiz score renders");
ok(els["quiz-box"].innerHTML.includes("Bubble sort"), "quiz renders");

/* step once: every racer does exactly one counted step */
fire("btn-step","click");
has("race-grid","total operations <b>1</b> of "+C.fmtInt(C.runAlgorithm("bubble",data).total),
    "one step = one operation for bubble");

/* play to the finish at high speed, winner announced by operations */
els["in-speed"].value = "100";
fire("btn-play","click");
ok(intervalFn !== null && intervalMs === 50, "play starts the tick timer");
ok(els["btn-play"].textContent.includes("Pause"), "play button becomes pause");
let ticks = 0;
while(intervalFn && ticks < 500){ const fn = intervalFn; fn(); ticks++; }
ok(ticks < 500, "race finishes in bounded ticks ("+ticks+")");
ok(intervalFn === null, "timer stops at the finish");
has("race-message","Winner by counted operations: Quick sort","quick wins the default race");
has("race-message",C.fmtInt(C.runAlgorithm("quick",data).total)+" total operations",
    "winner total matches core");
has("race-message","Counted work, not seconds","winner message is honest");
has("race-grid","✓ sorted","finished racers marked sorted");
ok(els["btn-play"].textContent.includes("Play"), "play button resets after finish");

/* pause mid-race */
fire("btn-restart","click");
fire("btn-play","click");
ok(intervalFn !== null, "replay starts timer");
fire("btn-play","click");
ok(intervalFn === null, "second play press pauses");

/* shape change rebuilds: sorted data, bubble early exit wins the table */
els["in-shape"].value = "sorted"; fire("in-shape","change");
const sortedBubble = C.runAlgorithm("bubble", C.makeArray("sorted", 40, 42));
has("count-answer","<b>"+C.fmtInt(sortedBubble.total)+"</b>","sorted bubble total renders");
has("count-answer","Bubble sort ★","bubble wins sorted table (39 < counting 40)");
els["in-shape"].value = "random"; fire("in-shape","change");

/* new data button bumps the seed */
fire("btn-newdata","click");
ok(els["in-seed"].value === "43", "new data increments seed");
els["in-seed"].value = "42"; fire("in-seed","change");

/* racer-count validation */
els["racer-insertion"].checked = false;
els["racer-merge"].checked = false;
els["racer-quick"].checked = false;
fire("racer-quick","change");
has("race-message","Choose <b>2 to 4 racers</b>","too few racers explained");
els["racer-insertion"].checked = true;
els["racer-merge"].checked = true;
els["racer-quick"].checked = true;
fire("racer-quick","change");
has("race-grid","Quick sort","race rebuilds after fixing racers");

/* custom numbers: junk rejected, decimals race with counting error shown */
els["in-custom"].value = "3, banana, 5"; fire("btn-custom","click");
has("custom-message","banana","junk token named");
has("custom-message","not a number","junk explained in simple words");
els["in-custom"].value = "2.5, 1.5, 3.5, 0.5"; fire("btn-custom","click");
has("custom-message","Racing your 4 numbers","custom decimals accepted");
has("count-answer","Counting sort needs whole numbers","counting error shown for decimals");
els["in-custom"].value = "9, 3, 7, 3, -2, 8, 5"; fire("btn-custom","click");
has("custom-message","Racing your 7 numbers","custom integers accepted");
const customCounting = C.runAlgorithm("counting", [9,3,7,3,-2,8,5]);
has("count-answer","<b>"+C.fmtInt(customCounting.total)+"</b>","custom counting total matches core");
fire("btn-restart","click");

/* growth lab: table + chart, numbers match core, scale toggle re-renders */
fire("btn-growth","click");
has("growth-answer","Operations vs list size","growth table renders");
has("growth-answer","n=5,000","growth chart reaches n=5000");
has("growth-answer","<svg","growth chart is SVG");
has("growth-answer","<polyline","growth chart lines drawn");
const sel5000 = C.runAlgorithm("selection", C.makeArray("random", 5000, 42));
has("growth-answer",C.fmtInt(sel5000.total),"growth selection n=5000 total matches core");
has("growth-answer","Log scale","log scale explained");
els["growth-log"].value = "linear"; fire("growth-log","change");
has("growth-answer","Linear scale","linear scale toggle re-renders");
els["growth-log"].value = "log";

/* lower bound control */
els["lb-n"].value = "5"; fire("lb-n","change");
has("lb-answer","120 possible orders","lower bound n=5 orders");
has("lb-answer","at least 7 comparisons","lower bound n=5 comparisons");
els["lb-n"].value = "10"; fire("lb-n","change");
has("lb-answer","3,628,800","lower bound back to n=10");

/* quiz answering + double-answer ignored */
const before = els["quiz-score"].innerHTML;
(quizButtons[0].listeners.click||[]).forEach(fn=>fn({target:quizButtons[0]}));
ok(els["quiz-score"].innerHTML !== before, "quiz click updates score");
ok(els["quiz-why-0"].innerHTML.length > 10, "quiz click shows explanation");
const afterFirst = els["quiz-score"].innerHTML;
(quizButtons[1].listeners.click||[]).forEach(fn=>fn({target:quizButtons[1]}));
ok(els["quiz-score"].innerHTML === afterFirst, "quiz double-answer ignored");

console.log(pass+"/"+(pass+fail)+" smoke tests passed");
if(fail) process.exit(1);
