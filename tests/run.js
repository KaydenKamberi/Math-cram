/* Math Cram tests. Run with: node tests/run.js
   Checks every generator at 500 seeds, the worked examples, the answer parser,
   the calculator, scheduling and progress codes. */
'use strict';
var path = require('path');
var MK = require(path.join(__dirname, '../js/mathkit.js'));
var LG = require(path.join(__dirname, '../js/logic.js'));
var TP = require(path.join(__dirname, '../js/topics.js'));
var G = require(path.join(__dirname, '../js/generators.js'));

var SEEDS = Number(process.env.SEEDS || 500);
var only = process.argv[2] || null;
var failures = 0, checks = 0;
var failByTopic = {};

function fail(where, msg) {
  failures++;
  var t = where.split(' ')[0];
  failByTopic[t] = (failByTopic[t] || 0) + 1;
  if (failByTopic[t] <= 5) console.log('FAIL ' + where + ': ' + msg);
}
function ok(cond, where, msg) { checks++; if (!cond) fail(where, msg); }
function near(a, b, tol) { return Math.abs(a - b) <= (tol == null ? 1e-6 : tol) * Math.max(1, Math.abs(b)); }

// ---------- helpers shared by the checks ----------

function display(ans, fmt) {
  if (fmt === 'money') return MK.fmtNum(ans, 'money');
  if (fmt && typeof fmt === 'object') return MK.fmtNum(ans, fmt);
  return MK.fmtNum(ans, fmt || undefined);
}

var BAD_TEXT = [/NaN/, /undefined/, /\+ -/, /\+ −/, /- -/, /− −/, /- −/, /− -/, /\+ \+/, /(^|[\s(=+−])1x(?![²³⁰-⁹])/, /(^|[\s(=+−])0x/, /Infinity/, /null/, /\[object/];
function cleanText(txt, where) {
  if (txt == null) return;
  var s = MK.plain(String(txt));
  BAD_TEXT.forEach(function (re) { ok(!re.test(s), where, 'bad text ' + re + ' in "' + s + '"'); });
}

var SAMPLES2 = [-3.11, -1.73, -0.57, 0.61, 1.27, 2.39, 3.83, 4.41];
function sameFn(f, g, samples) {
  for (var i = 0; i < samples.length; i++) {
    var a = f(samples[i]), b = g(samples[i]);
    if (!isFinite(a) && !isFinite(b)) continue;
    if (!isFinite(a) || !isFinite(b)) return false;
    if (Math.abs(a - b) > 1e-7 * Math.max(1, Math.abs(a))) return false;
  }
  return true;
}
function norm(s) { return String(s).replace(/\s+/g, '').replace(/−/g, '-'); }

// Check one answer box (a step or a final box).
function checkBox(b, where) {
  if (typeof b.answer === 'number') {
    ok(isFinite(b.answer), where, 'answer not finite: ' + b.answer);
    var shown = display(b.answer, b.fmt);
    var r = MK.checkNumber(shown, b.answer, b.check || {});
    ok(r.status === 'right', where, 'checker rejects shown answer "' + shown + '" for ' + b.answer + ' (' + r.status + ')');
    var r2 = MK.checkNumber(String(b.answer), b.answer, b.check || {});
    ok(r2.status === 'right', where, 'checker rejects raw answer ' + b.answer);
    ok(!b.choices, where, 'number step has choices');
  } else if (Array.isArray(b.answer)) {
    ok(b.answer.length >= 1, where, 'empty number set');
    b.answer.forEach(function (x) { ok(typeof x === 'number' && isFinite(x), where, 'set value not finite'); });
    var rs = MK.checkSet(b.answer.map(function (x) { return display(x, b.fmt); }), b.answer, b.check || {});
    ok(rs.status === 'right', where, 'checker rejects set ' + JSON.stringify(b.answer));
    var rev = b.answer.slice().reverse();
    ok(MK.checkSet(rev.map(function (x) { return display(x, b.fmt); }), b.answer, b.check || {}).status === 'right', where, 'set order matters');
  } else if (typeof b.answer === 'string') {
    ok(Array.isArray(b.choices), where, 'choice step without choices');
    if (!Array.isArray(b.choices)) return;
    ok(b.choices.length >= 2 && b.choices.length <= 4, where, 'choices count ' + b.choices.length);
    var count = b.choices.filter(function (c) { return c === b.answer; }).length;
    ok(count === 1, where, 'answer appears ' + count + ' times: ' + b.answer + ' in ' + JSON.stringify(b.choices));
    var normed = b.choices.map(norm);
    ok(new Set(normed).size === normed.length, where, 'duplicate choices ' + JSON.stringify(b.choices));
    var nums = b.choices.map(function (c) { return MK.parseNumber(c); });
    for (var i = 0; i < nums.length; i++) for (var j = i + 1; j < nums.length; j++) {
      if (nums[i].ok && nums[j].ok) ok(Math.abs(nums[i].value - nums[j].value) > 1e-9, where, 'equal numeric choices ' + b.choices[i] + ' / ' + b.choices[j]);
    }
    if (b.fns) {
      var ci = b.choices.indexOf(b.answer);
      b.fns.forEach(function (f, k) {
        if (k === ci || !f || !b.fns[ci]) return;
        ok(!sameFn(f, b.fns[ci], SAMPLES2.concat(b.samples || [])), where, 'choice "' + b.choices[k] + '" equals the answer "' + b.answer + '"');
      });
    }
    b.choices.forEach(function (c) { cleanText(c, where + ' choice'); });
  } else {
    fail(where, 'unknown answer type ' + typeof b.answer);
  }
}

function checkProblem(p, where) {
  ok(typeof p.question === 'string' && p.question.length > 5, where, 'no question');
  cleanText(p.question, where + ' question');
  ok(Array.isArray(p.steps) && p.steps.length >= 1, where, 'no steps');
  ok(Array.isArray(p.final) && p.final.length >= 1 && p.final.length <= 4, where, 'final boxes: ' + (p.final && p.final.length));
  p.steps.forEach(function (s, i) {
    var w = where + ' step ' + (i + 1);
    ok(s.do && s.why && s.ask, w, 'missing do/why/ask');
    cleanText(s.do, w + ' do'); cleanText(s.why, w + ' why'); cleanText(s.ask, w + ' ask'); cleanText(s.hint, w + ' hint');
    checkBox(s, w);
  });
  p.final.forEach(function (f, i) {
    var w = where + ' final ' + (i + 1);
    ok(!!f.ask, w, 'final without ask');
    cleanText(f.ask, w + ' ask');
    checkBox(f, w);
  });
}

function stepBy(p, re) {
  for (var i = 0; i < p.steps.length; i++) if (re.test(p.steps[i].ask)) return p.steps[i];
  return null;
}
function fnOf(box) { return box.fns[box.choices.indexOf(box.answer)]; }
function peval(p, x) { var s = 0; for (var i = p.length - 1; i >= 0; i--) s = s * x + p[i]; return s; }
function polyMul(a, b) { var r = []; for (var i = 0; i < a.length; i++) for (var j = 0; j < b.length; j++) r[i + j] = (r[i + j] || 0) + a[i] * b[j]; return r; }
function pairsEval(pairs, x) { return pairs.reduce(function (s, t) { return s + t[0] * Math.pow(x, t[1]); }, 0); }

// ---------- second-method checks, one per topic ----------

var VERIFY = {};

VERIFY['2.7'] = function (p, w) {
  var d = p.data;
  if (p.variant === 'standard') {
    var f = fnOf(p.final[0]);
    d.zeros.forEach(function (z) { ok(Math.abs(f(z)) < 1e-9, w, 'standard form not 0 at zero ' + z); });
    ok(near(f(1000) / 1e9, d.a, 0.02), w, 'leading coefficient check');
    return;
  }
  // every claimed zero makes the polynomial 0
  d.roots.forEach(function (r) { ok(Math.abs(peval(d.coeffs, r)) < 1e-6, w, 'f(' + r + ') != 0'); });
  // remainder answer equals f(r1) by direct evaluation
  var remStep = stepBy(p, /remainder/);
  ok(remStep && remStep.answer === peval(d.coeffs, d.r1), w, 'remainder disagrees with f(r1)');
  // (x - r1) * quotient multiplies back to the polynomial
  var back = polyMul([-d.r1, 1], d.quot);
  ok(back.every(function (c, i) { return Math.abs(c - d.coeffs[i]) < 1e-9; }), w, 'quotient does not multiply back');
  // the chosen factors times (x - r1) give the polynomial at sample points
  var ff = fnOf(p.final[0]);
  [-2.5, 0.7, 3.3].forEach(function (x) { ok(near(ff(x) * (x - d.r1), peval(d.coeffs, x), 1e-9), w, 'factor choice wrong at ' + x); });
};

VERIFY['2.2'] = function (p, w) {
  var d = p.data;
  if (p.variant === 'partner') {
    var s = p.final[0].answer;
    var m = s.replace(/−/g, '-').replace(/\s/g, '').match(/^(-?\d+)([+-])(\d*)i$/);
    ok(!!m, w, 'cannot read partner ' + s);
    if (m) {
      var re = Number(m[1]), im = (m[2] === '-' ? -1 : 1) * (m[3] === '' ? 1 : Number(m[3]));
      ok(re === d.re && im === -d.im, w, 'partner is not the conjugate');
    }
    return;
  }
  if (p.variant === 'mult') {
    [0, 1].forEach(function (i) {
      var r = d.roots[i], pw = d.pows[i];
      // bounce means the sign does not change across the zero
      var f = function (x) { var s = 1; for (var k = 0; k < 3; k++) s *= Math.pow(x - d.roots[k], d.pows[k]); return s; };
      var bounce = Math.sign(f(r - 1e-4)) === Math.sign(f(r + 1e-4));
      ok((p.final[i].answer.indexOf('Bounces') === 0) === bounce, w, 'bounce/cross wrong at ' + r);
      ok(pw >= 1, w, 'power');
    });
    return;
  }
  if (p.variant === 'count') {
    var real = d.mults.reduce(function (a, b) { return a + b; }, 0);
    ok(p.final[0].answer === d.deg - real && (d.deg - real) % 2 === 0, w, 'imaginary count');
    return;
  }
  var h = function (x) { return peval(d.q1, x) * peval(d.q2, x); };
  p.final[0].answer.forEach(function (z) { ok(Math.abs(h(z)) < 1e-9, w, 'real zero ' + z + ' fails'); });
  // complex zeros of the second piece: z = p + qi, z^2 + b z + c = 0
  var pr = d.p, qi = d.q, b = d.q2[1], c = d.q2[0];
  var reP = pr * pr - qi * qi + b * pr + c, imP = 2 * pr * qi + b * qi;
  ok(Math.abs(reP) < 1e-9 && Math.abs(imP) < 1e-9, w, 'complex zero fails');
  var ans = p.final[1].answer.replace(/−/g, '-').replace(/\s/g, '');
  var mm = ans.match(/^(-?\d+)?±(\d*)i$/);
  ok(!!mm && Number(mm[1] || 0) === pr && Number(mm[2] || 1) === qi, w, 'imaginary answer text ' + ans);
  ok(stepBy(p, /b² /).answer === b * b - 4 * c && b * b - 4 * c < 0, w, 'discriminant');
};

VERIFY['2.4'] = function (p, w) {
  var d = p.data;
  if (p.variant === 'graph') {
    var right = (d.n % 2 === 0 ? 'Even' : 'Odd') + ' degree, ' + (d.a > 0 ? 'positive' : 'negative');
    ok(p.final[0].answer.indexOf(right) === 0, w, 'graph classification');
    var gf = p.graph.curves[0].f;
    ok(Math.sign(gf(50)) === Math.sign(d.a), w, 'graph right end');
    return;
  }
  var f = function (x) { return pairsEval(d.terms, x); };
  var R = f(1e4) > 0 ? '∞' : '−∞', L = f(-1e4) > 0 ? '∞' : '−∞';
  if (p.variant === 'main') {
    ok(p.final[0].answer === L, w, 'left limit wrong');
    ok(p.final[1].answer === R, w, 'right limit wrong');
  } else {
    var left = /−∞\.$/.test(p.question);
    ok(p.final[0].answer === (left ? L : R), w, 'limit wrong');
  }
};

VERIFY['2.5'] = function (p, w) {
  var d = p.data;
  var f = function (x) { return pairsEval(d.top, x) / pairsEval(d.bot, x); };
  var big = f(1e6);
  var a = p.final[0].answer;
  if (d.cse === 'top') {
    ok(Math.abs(big) > 1e4, w, 'top-bigger should grow');
    if (p.variant === 'limit') ok(a === (big > 0 ? '∞' : '−∞'), w, 'limit sign');
    else ok(a === 'None', w, 'should be None');
  } else {
    var val = typeof a === 'number' ? a : MK.parseNumber(a).value;
    ok(Math.abs(big - val) < 1e-4, w, 'f(1e6)=' + big + ' but answer ' + val);
  }
};

VERIFY['2.6'] = function (p, w) {
  var d = p.data;
  var f = function (x) { return peval(d.top, x) / peval(d.bot, x); };
  ok(Math.abs(f(1e6) - 1) < 1e-4, w, 'horizontal asymptote');
  var vas = d.cancel ? [d.c] : [d.c, d.d];
  vas.forEach(function (x) { ok(Math.abs(f(x + 1e-7)) > 1e4, w, 'no wall at ' + x); });
  if (d.cancel) {
    var hy = f(d.h + 1e-7);
    var holeY = p.variant === 'main' ? p.final[1].answer : (d.h - d.a) / (d.h - d.c);
    ok(Math.abs(hy - holeY) < 1e-5, w, 'hole height ' + hy + ' vs ' + holeY);
    ok(!isFinite(f(d.h)) || isNaN(f(d.h)), w, 'hole should be undefined');
  }
  if (p.variant === 'main') {
    var yi = p.final[d.cancel ? 3 : 2];
    if (!d.cancel) ok(Math.abs(f(0) - yi.answer) < 1e-12, w, 'y-intercept');
    var xi = d.cancel ? [p.final[3 - 0 - 0].answer] : p.final[1].answer;
    if (d.cancel) {
      ok(Math.abs(f(0) - p.steps[7].answer) < 1e-12, w, 'y-intercept (cancel)');
      ok(peval(d.top, d.a) === 0 && peval(d.bot, d.a) !== 0, w, 'x-intercept');
    } else {
      xi.forEach(function (x) { ok(peval(d.top, x) === 0 && peval(d.bot, x) !== 0, w, 'x-intercept ' + x); });
    }
  } else {
    var g = fnOf(p.final[0]);
    [-7.3, -2.2, 1.7, 6.1].forEach(function (x) { if (isFinite(f(x))) ok(near(g(x), f(x), 1e-9), w, 'graph choice wrong'); });
  }
};

VERIFY['2.1'] = function (p, w) {
  var d = p.data;
  if (p.variant !== 'main') return;
  var f = function (x) { return peval(d.F, x); };
  // count local max/min numerically on a fine grid
  var lo = d.ts[0] - 2, hi = d.ts[d.ts.length - 1] + 2, h = 0.0005;
  var maxes = 0, mins = 0, prev = f(lo + h) - f(lo);
  for (var x = lo + h; x < hi; x += h) {
    var cur = f(x + h) - f(x);
    if (prev > 0 && cur <= 0) maxes++;
    if (prev < 0 && cur >= 0) mins++;
    if (cur !== 0) prev = cur;
  }
  ok(maxes === p.final[0].answer, w, 'max count ' + maxes + ' vs ' + p.final[0].answer);
  ok(mins === p.final[1].answer, w, 'min count ' + mins + ' vs ' + p.final[1].answer);
  ok(maxes + mins <= d.F.length - 2, w, 'too many turning points');
};

VERIFY['2.3'] = function (p, w) {
  var d = p.data;
  if (p.variant === 'value') { ok(p.final[0].answer === (d.kind === 'even' ? d.ya : -d.ya), w, 'f(-a)'); return; }
  if (p.variant === 'power') { ok(Number(p.final[0].answer) % 2 === (d.kind === 'even' ? 0 : 1), w, 'power parity'); return; }
  var f = function (x) { return pairsEval(d.pairs, x); };
  var even = [0.7, 1.3, 2.2].every(function (x) { return near(f(-x), f(x), 1e-9); });
  var odd = [0.7, 1.3, 2.2].every(function (x) { return near(f(-x), -f(x), 1e-9); });
  var kind = even ? 'Even' : odd ? 'Odd' : 'Neither';
  ok(p.final[0].answer === kind, w, 'classification ' + kind + ' vs ' + p.final[0].answer);
};

module.exports = { VERIFY: VERIFY, ok: ok, near: near, fnOf: fnOf, stepBy: stepBy, peval: peval, pairsEval: pairsEval };

// ---------- load the rest of the topic checks ----------
try { require('./verify_more.js')(module.exports); } catch (e) { if (e.code !== 'MODULE_NOT_FOUND') throw e; }

// ---------- run generators ----------

function runGenerators() {
  var ids = G.ids();
  ids.forEach(function (id) {
    if (only && id !== only) return;
    var seen = {};
    var dupes = 0;
    var variantsSeen = {};
    for (var s = 1; s <= SEEDS; s++) {
      var where = id + ' seed ' + s;
      var p;
      try { p = G.make(id, s); } catch (e) { fail(where, 'generator threw: ' + (e && e.stack || e)); continue; }
      variantsSeen[p.variant] = (variantsSeen[p.variant] || 0) + 1;
      if (seen[p.question]) dupes++;
      seen[p.question] = 1;
      checkProblem(p, where + ' [' + p.variant + ']');
      if (VERIFY[id]) {
        try { VERIFY[id](p, where + ' [' + p.variant + ']'); } catch (e) { fail(where, 'verify threw: ' + (e && e.stack || e)); }
      } else fail(id, 'no second-method check');
      // deterministic
      var again = G.make(id, s);
      ok(again.question === p.question, where, 'not deterministic');
    }
    // the main type must be reachable on its own
    for (var m = 1; m <= Math.min(SEEDS, 100); m++) {
      var pm = G.make(id, m, { main: true });
      ok(pm.variant === G.variants(id)[0], id + ' main seed ' + m, 'main option ignored');
      checkProblem(pm, id + ' main seed ' + m);
      if (VERIFY[id]) VERIFY[id](pm, id + ' main seed ' + m);
    }
    G.variants(id).forEach(function (v) { ok(variantsSeen[v] > 0, id, 'variation never produced: ' + v); });
    console.log('  ' + id + ': ' + SEEDS + ' seeds, variations ' + JSON.stringify(variantsSeen) + ', repeats ' + dupes);
  });
  TP.TOPICS.forEach(function (t) { ok(G.has(t.id), t.id, 'no generator'); });
}

// ---------- worked examples ----------

function runExamples() {
  TP.TOPICS.forEach(function (t) {
    [false, true].forEach(function (extra) {
      if (extra && !t.extra) return;
      var p = TP.example(t.id, extra);
      var where = 'example ' + t.id + (extra ? ' extra' : '');
      p.steps.forEach(function (s, i) {
        checkBox(s, where + ' step ' + (i + 1));
        if (s.hl) [].concat(s.hl).forEach(function (h) { ok(p.question.indexOf(h) >= 0, where + ' step ' + (i + 1), 'highlight "' + h + '" not in problem'); });
      });
      p.final.forEach(function (f, i) { checkBox(f, where + ' final ' + (i + 1)); });
      var ex = TP.EXTRAS[t.id] || {};
      var hl = extra ? ex.extraHl : ex.hl;
      if (hl) ok(hl.length === p.steps.length, where, 'highlight list length');
    });
  });
  // recompute the worked answers a second way
  var E = function (id, i) { return TP.example(id).steps[i].answer; };
  var loop = function (P, r, n, times) { var b = P; for (var k = 0; k < times; k++) b *= (1 + r / n); return b; };
  ok(Math.abs(loop(25000, 0.0875, 52, 1300) - E('4.6', 3)) <= 0.01, 'example 4.6', 'weekly');
  ok(Math.abs(loop(25000, 0.0875, 12, 300) - E('4.6', 4)) <= 0.01, 'example 4.6', 'monthly');
  ok(Math.abs(25000 * Math.exp(0.0875 * 25) - E('4.6', 5)) <= 0.01, 'example 4.6', 'continuous');
  ok(Math.abs(loop(30000, -0.2, 1, 3) - E('4.4', 4)) <= 0.01, 'example 4.4', 'car value');
  ok(Math.abs(4 / 3 * Math.PI * 27 - E('1.1', 4)) <= 0.005, 'example 1.1', 'volume');
  var g = function (x) { return 189 * Math.pow(1 / 3, x); };
  ok(near(g(1), 63) && near(g(3), 7), 'example 4.3', 'points');
  var seq = [6]; for (var k = 1; k < 7; k++) seq.push(seq[k - 1] * 2);
  ok(seq[3] === 48 && seq[6] === 384 && E('4.2', 4) === 6, 'example 4.2', 'sequence');
  var ar = [-46]; for (var j = 1; j < 6; j++) ar.push(ar[j - 1] + 8);
  ok(ar[2] === -30 && ar[5] === -6, 'example 4.1', 'sequence');
  ok(near(80 * Math.pow(0.75, 10 / 5), 45), 'example 4.7', 'model');
  ok(near((3 * 1e12 + 5e6 - 1) / (8e12 - 7), 3 / 8, 1e-5), 'example 2.5', 'asymptote');
  var r26 = function (x) { return (x * x - x - 6) / (x * x - 9); };
  ok(near(r26(3 + 1e-7), 5 / 6, 1e-5), 'example 2.6 extra', 'hole');
  ok([1, 6].every(function (z) { return (z * z - 7 * z + 6) === 0; }), 'example 2.2', 'zeros');
  var c = -2; ok(c * c * c + 2 * c * c - 5 * c - 10 === 0, 'example 2.7', 'factor');
}

// ---------- parser and calculator ----------

function runParser() {
  var C = MK.checkNumber;
  var cases = [
    ['1/3', 1 / 3, {}, 'right'], ['.3333', 1 / 3, {}, 'right'], ['0.333', 1 / 3, {}, 'right'], ['-1/4', -0.25, {}, 'right'],
    ['−1/4', -0.25, {}, 'right'], ['-.25', -0.25, {}, 'right'], ['0.33', 1 / 3, {}, 'close'], ['1/4', -0.25, {}, 'wrong'],
    ['$15,360', 15360, { money: true }, 'right'], ['15360.004', 15360, { money: true }, 'right'], ['15400', 15360, { money: true }, 'close'],
    ['222413.32', 222413.3176, { money: true }, 'right'], ['222413.3', 222413.3176, { money: true }, 'close'], ['220000', 222413.3176, { money: true }, 'wrong'],
    ['113.1', 113.0973, { round: 2 }, 'right'], ['113.10', 113.0973, { round: 2 }, 'right'], ['113', 113.0973, { round: 2 }, 'close'],
    ['20%', 20, { percent: true }, 'right'], ['20%', 20, {}, 'unreadable'], ['abc', 3, {}, 'unreadable'], ['', 3, {}, 'unreadable'],
    ['1 1/2', 1.5, {}, 'right'], ['3/0', 1, {}, 'unreadable'], ['  -46 ', -46, {}, 'right'], ['+5', 5, {}, 'right'],
    ['8', 8, {}, 'right'], ['8.0', 8, {}, 'right'], ['0.375', 3 / 8, {}, 'right'], ['3/8', 0.375, {}, 'right'], ['6/16', 0.375, {}, 'right'],
    ['4.0', 4, {}, 'right'], ['1,300', 1300, {}, 'right']
  ];
  cases.forEach(function (c) {
    var r = C(c[0], c[1], c[2]);
    ok(r.status === c[3], 'parser', '"' + c[0] + '" vs ' + c[1] + ' gave ' + r.status + ', wanted ' + c[3]);
  });
  ok(C('5', -5, {}).sign === true, 'parser', 'sign hint');
  ok(C('-50', 50, {}).sign === true, 'parser', 'sign hint 2');
  ok(MK.checkSet(['5', '-2'], [-2, 5]).status === 'right', 'parser', 'set any order');
  ok(MK.checkSet(['2', '-5'], [-2, 5]).sign === true, 'parser', 'set sign');
  ok(MK.checkSet(['2', ''], [-2, 5]).status === 'unreadable', 'parser', 'set blank');
  ok(MK.checkSet(['5', '5'], [-2, 5]).status === 'wrong', 'parser', 'set repeat');

  var calc = function (s, prev) { var r = MK.calc(s, prev); return r.ok ? r.value : 'ERR'; };
  var cc = [
    ['-2^2', -4], ['(-2)^2', 4], ['2^3^2', 512], ['2+3*4', 14], ['(2+3)*4', 20], ['10/4', 2.5], ['2^-1', 0.5],
    ['√16', 4], ['√(9+16)', 5], ['2√9', 6], ['3(4)', 12], ['2π', 2 * Math.PI], ['e^1', Math.E],
    ['25000(1+0.0875/52)^1300', 25000 * Math.pow(1 + 0.0875 / 52, 1300)], ['25000×e^(0.0875×25)', 25000 * Math.exp(0.0875 * 25)],
    ['−5 − −3', -2], ['8÷2×4', 16], ['-3^2+1', -8], ['4/3π3^3', 4 / 3 * Math.PI * 27]
  ];
  cc.forEach(function (c) { var v = calc(c[0]); ok(v !== 'ERR' && near(v, c[1], 1e-9), 'calc', c[0] + ' = ' + v + ', wanted ' + c[1]); });
  ok(calc('ans*2', 21) === 42, 'calc', 'previous answer');
  ['2+', '(3', '3)', '1/0', '√(-4)', '2 3', 'abc', ''].forEach(function (s) { ok(calc(s) === 'ERR', 'calc', '"' + s + '" should be an error'); });

  // formatter
  var f = MK.fmt('x^2 - 3 and 1/3 and x-axis');
  ok(f.indexOf('<sup>2</sup>') >= 0 && f.indexOf('− 3') >= 0 && f.indexOf('class="frac"') >= 0 && f.indexOf('x-axis') >= 0, 'fmt', f);
  ok(MK.fmt('<script>').indexOf('<script>') < 0, 'fmt', 'escapes html');
  ok(MK.fmtNum(-0.25) === '−1/4' || MK.fmtNum(-0.25) === '−0.25', 'fmtNum', MK.fmtNum(-0.25));
  ok(MK.fmtNum(3 / 8) === '3/8', 'fmtNum', MK.fmtNum(3 / 8));
  ok(MK.fmtNum(15360, 'money') === '$15,360.00', 'fmtNum', 'money');
}

// ---------- scheduling and saves ----------

function runLogic() {
  var topics = TP.TOPICS;
  var st = LG.defaultState();
  ok(LG.nextRecommended(st, topics) === '2.7', 'logic', 'first recommendation');
  ok(LG.pickMixins(st, topics, '2.7').length === 0, 'logic', 'no mix-in after first topic');
  ['2.7', '2.2', '2.4'].forEach(function (id, i) { var t = LG.topicState(st, id); t.status = 'complete'; t.lastSeen = 100 + i; });
  ok(LG.nextRecommended(st, topics) === '2.5', 'logic', 'next recommendation');
  LG.topicState(st, '2.4').missWeight = 4;
  var mix = LG.pickMixins(st, topics, '2.5');
  ok(mix[0] === '2.4' && mix[1] === '2.7', 'logic', 'mix-in order ' + mix);
  ok(LG.pickMixins(st, topics, '2.7').indexOf('2.7') < 0, 'logic', 'mix-in excludes current');
  var one = LG.defaultState(); LG.topicState(one, '2.7').status = 'complete';
  ok(JSON.stringify(LG.pickMixins(one, topics, '2.2')) === '["2.7","2.7"]', 'logic', 'one earlier topic');
  LG.soloResult(st, '2.2', false); ok(st.topics['2.2'].missWeight === 2, 'logic', 'miss +2');
  LG.soloResult(st, '2.2', true); ok(st.topics['2.2'].missWeight === 1, 'logic', 'miss -1');
  for (var i = 0; i < 10; i++) LG.soloResult(st, '2.2', false);
  ok(st.topics['2.2'].missWeight === 10, 'logic', 'miss capped at 10');
  for (var j = 0; j < 20; j++) LG.soloResult(st, '2.2', true);
  ok(st.topics['2.2'].missWeight === 0, 'logic', 'miss floor 0');
  LG.stepMissed(st, '2.2', 'main:r2', 'Find b squared', true);
  LG.stepMissed(st, '2.2', 'main:r2', 'Find b squared', false);
  ok(st.topics['2.2'].missWeight === 1 && LG.weakStep(st, '2.2').n === 2, 'logic', 'step misses');
  ok(LG.stepXP(1) === 10 && LG.stepXP(2) === 12 && LG.stepXP(50) === 30, 'logic', 'step xp');
  ok(LG.rankFor(0).name === 'Calculator Dependent' && LG.rankFor(1499).name === 'Number Goblin' && LG.rankFor(12000).name === 'Final Boss of Precalc', 'logic', 'ranks');
  var rand = LG.rng(5);
  var plan = LG.planFinal(topics, rand);
  ok(plan.length === 20, 'logic', 'final has 20');
  var byZone = {};
  plan.forEach(function (id) { var z = TP.byId(id).zone; byZone[z] = (byZone[z] || 0) + 1; });
  ok(byZone.A === 7 && byZone.B === 6 && byZone.C === 4 && byZone.D === 2 && byZone.E === 1, 'logic', 'final zone mix ' + JSON.stringify(byZone));
  var w = LG.pickWeak(st, topics, LG.rng(3), null);
  ok(typeof w === 'string' && TP.byId(w), 'logic', 'weak pick');
  // saves
  st.xp = 1234; st.settings.chill = true;
  var code = LG.exportCode(st);
  var back = LG.importCode(code);
  ok(back.ok && back.state.xp === 1234 && back.state.settings.chill === true && back.state.topics['2.4'].missWeight === 4, 'logic', 'code round trip');
  ok(!LG.importCode('hello').ok, 'logic', 'bad code rejected');
  ok(!LG.importCode(code.slice(0, -3) + 'abc').ok, 'logic', 'tampered code rejected');
  ok(!LG.importCode(code.replace('.', '.x')).ok, 'logic', 'changed code rejected');
  var mem = { d: {}, getItem: function (k) { return this.d[k] || null; }, setItem: function (k, v) { this.d[k] = v; } };
  LG.save(st, mem);
  ok(LG.load(mem).xp === 1234, 'logic', 'save and load');
  var broken = { getItem: function () { throw new Error('blocked'); }, setItem: function () { throw new Error('blocked'); } };
  ok(LG.load(broken).xp === 0 && LG.save(st, broken) === false, 'logic', 'blocked storage');
  mem.d[LG.SAVE_KEY] = '{not json'; ok(LG.load(mem).xp === 0, 'logic', 'corrupt save');
  var n = LG.normalize({ xp: 'lots', topics: { '2.7': { status: 'weird', missWeight: 99 } } });
  ok(n.xp === 0 && n.topics['2.7'].status === 'new' && n.topics['2.7'].missWeight === 10, 'logic', 'normalize');
}

console.log('Math Cram tests (' + SEEDS + ' seeds per topic)');
if (!only) { runParser(); runLogic(); runExamples(); }
runGenerators();
console.log((failures ? 'FAILED: ' + failures : 'ALL PASSED') + ' (' + checks + ' checks)');
if (failures) { console.log('Failures by topic: ' + JSON.stringify(failByTopic)); process.exit(1); }
