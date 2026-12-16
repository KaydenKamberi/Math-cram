/* generators.js — one random problem maker per topic.
   Every answer is computed from numbers chosen first ("build backwards").
   No DOM code. Browser: window.Generators. Node: module.exports. */
(function (root) {
  'use strict';

  var MK = root.MathKit || (typeof require === 'function' ? require('./mathkit.js') : null);
  var LG = root.Logic || (typeof require === 'function' ? require('./logic.js') : null);
  var M = '−';

  // ---------- small helpers ----------

  function retry() { throw { retry: true }; }

  function Rand(rand) {
    var R = {
      f: rand,
      int: function (a, b) { return a + Math.floor(rand() * (b - a + 1)); },
      nz: function (a, b) { for (var i = 0; i < 100; i++) { var x = R.int(a, b); if (x !== 0) return x; } return 1; },
      pick: function (arr) { return arr[Math.floor(rand() * arr.length)]; },
      chance: function (p) { return rand() < p; },
      sign: function () { return rand() < 0.5 ? -1 : 1; },
      shuffle: function (arr) {
        var a = arr.slice();
        for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(rand() * (i + 1)); var t = a[i]; a[i] = a[j]; a[j] = t; }
        return a;
      },
      distinct: function (n, a, b, ok) {
        var out = [], guard = 0;
        while (out.length < n) {
          if (++guard > 1000) retry();
          var x = R.int(a, b);
          if (out.indexOf(x) < 0 && (!ok || ok(x, out))) out.push(x);
        }
        return out;
      }
    };
    return R;
  }

  function N(x, mode) { return MK.fmtNum(x, mode); }
  function NF(x) { return MK.fmtNum(x, 'frac'); }
  function NP(x) { return x < 0 ? '(' + N(x) + ')' : N(x); }
  function NPF(x) { return x < 0 ? '(' + NF(x) + ')' : NF(x); }
  function money(x) { return MK.fmtNum(x, 'money'); }
  function tidy(x) { return MK.tidy(x); }

  var SUPS = { '0': '⁰', '1': '¹', '2': '²', '3': '³', '4': '⁴', '5': '⁵', '6': '⁶', '7': '⁷', '8': '⁸', '9': '⁹',
    '+': '⁺', '-': '⁻', '−': '⁻', 'n': 'ⁿ', 'x': 'ˣ', 't': 'ᵗ', '(': '⁽', ')': '⁾', ' ': '' };
  function sup(s) { return String(s).split('').map(function (c) { return SUPS[c] != null ? SUPS[c] : c; }).join(''); }
  var SUBS = { '0': '₀', '1': '₁', '2': '₂', '3': '₃', '4': '₄', '5': '₅', '6': '₆', '7': '₇', '8': '₈', '9': '₉', 'n': 'ₙ' };
  function sub(s) { return String(s).split('').map(function (c) { return SUBS[c] || c; }).join(''); }

  // Polynomials are arrays, lowest power first: [c0, c1, c2, ...]
  function pmul(a, b) {
    var r = [];
    for (var i = 0; i < a.length; i++) for (var j = 0; j < b.length; j++) r[i + j] = (r[i + j] || 0) + a[i] * b[j];
    return r;
  }
  function pfromRoots(roots, lead) {
    var p = [lead == null ? 1 : lead];
    roots.forEach(function (r) { p = pmul(p, [-r, 1]); });
    return p;
  }
  function peval(p, x) { var s = 0; for (var i = p.length - 1; i >= 0; i--) s = s * x + p[i]; return s; }
  function pairsOf(p) { var out = []; for (var i = p.length - 1; i >= 0; i--) out.push([p[i], i]); return out; }

  function termBody(c, pw, v) {
    var a = Math.abs(c);
    if (pw === 0) return N(a);
    var cs = a === 1 ? '' : N(a);
    return cs + v + (pw === 1 ? '' : sup(pw));
  }
  // pairs: [[coef, power], ...] in display order
  function poly(pairs, v) {
    v = v || 'x';
    var s = '';
    pairs.forEach(function (t) {
      var c = t[0];
      if (!c) return;
      var body = termBody(c, t[1], v);
      if (!s) s = (c < 0 ? M : '') + body;
      else s += (c < 0 ? ' − ' : ' + ') + body;
    });
    return s || '0';
  }
  function pstr(p, v) { return poly(pairsOf(p), v); }
  function polyFn(pairs) { return function (x) { var s = 0; pairs.forEach(function (t) { s += t[0] * Math.pow(x, t[1]); }); return s; }; }

  function fac(r, v) {
    v = v || 'x';
    if (r === 0) return v;
    return r > 0 ? '(' + v + ' − ' + NF(r) + ')' : '(' + v + ' + ' + NF(-r) + ')';
  }
  function facBare(r, v) { var f = fac(r, v); return f.charAt(0) === '(' ? f.slice(1, -1) : f; }
  // "a + b" with the sign cleaned up
  function plus(a, b) { return N(a) + (b < 0 ? ' − ' + N(-b) : ' + ' + N(b)); }
  function plusF(a, b) { return NF(a) + (b < 0 ? ' − ' + NF(-b) : ' + ' + NF(b)); }
  // " + k" or " − k" tail (empty for 0)
  function tail(k) { return k === 0 ? '' : (k < 0 ? ' − ' + NF(-k) : ' + ' + NF(k)); }
  // a*x + b as text
  function lin(m, b, v) { return poly([[m, 1], [b, 0]], v); }
  // coefficient in front of a bracket or function: 1 -> "", -1 -> "−", 2 -> "2"
  function coef(a) { return a === 1 ? '' : a === -1 ? M : NF(a); }
  function list(arr) {
    if (arr.length <= 1) return arr.join('');
    return arr.slice(0, -1).join(', ') + ' and ' + arr[arr.length - 1];
  }
  function gcd(a, b) { return MK.gcd(a, b); }
  function cap(s) { return s.charAt(0).toUpperCase() + s.slice(1); }

  // ---------- choices ----------

  var SAMPLES = [-2.37, -1.13, -0.41, 0.29, 0.83, 1.61, 2.77, 3.53];
  function sameFn(f, g, samples) {
    for (var i = 0; i < samples.length; i++) {
      var a = f(samples[i]), b = g(samples[i]);
      if (!isFinite(a) && !isFinite(b)) continue;
      if (!isFinite(a) || !isFinite(b)) return false;
      if (Math.abs(a - b) > 1e-7 * Math.max(1, Math.abs(a))) return false;
    }
    return true;
  }
  function normText(s) { return String(s).replace(/\s+/g, '').replace(/−/g, '-'); }

  /* Build a choice. correct and each wrong are a string or [string, fn].
     Wrong options equal to the answer (same text, same number, or same function) are dropped. */
  function C(correct, wrongs, samples) {
    samples = samples || SAMPLES;
    var c = Array.isArray(correct) ? correct : [correct, null];
    var items = [c];
    wrongs.forEach(function (w) {
      var e = Array.isArray(w) ? w : [w, null];
      if (e[0] == null) return;
      var dup = items.some(function (x) {
        if (normText(x[0]) === normText(e[0])) return true;
        var pa = MK.parseNumber(x[0]), pb = MK.parseNumber(e[0]);
        if (pa.ok && pb.ok && Math.abs(pa.value - pb.value) < 1e-9) return true;
        return !!(x[1] && e[1] && sameFn(x[1], e[1], samples));
      });
      if (!dup) items.push(e);
    });
    items = items.slice(0, 4);
    if (items.length < 2) retry();
    var res = { kind: 'choice', answer: c[0], choices: items.map(function (x) { return x[0]; }) };
    if (items.some(function (x) { return x[1]; })) { res.fns = items.map(function (x) { return x[1]; }); res.samples = samples; }
    return res;
  }
  var YN = function (yes) { return C(yes ? 'Yes' : 'No', [yes ? 'No' : 'Yes']); };

  // A step. ans is a number, an array (number set) or a choice from C().
  function S(doT, why, ask, ans, o) {
    o = o || {};
    var st = { do: doT, why: why, ask: ask, hint: o.hint || null, ref: o.ref != null ? o.ref : null,
      check: o.check || null, fmt: o.fmt || null };
    if (ans && ans.kind === 'choice') {
      st.answer = ans.answer; st.choices = ans.choices;
      if (ans.fns) { st.fns = ans.fns; st.samples = ans.samples; }
    } else { st.answer = ans; st.choices = null; }
    return st;
  }
  // A final (solo) box, usually copied from a step.
  function FS(step, ask) {
    var f = { ask: ask || step.ask, answer: step.answer, choices: step.choices, check: step.check, fmt: step.fmt };
    if (step.fns) { f.fns = step.fns; f.samples = step.samples; }
    return f;
  }

  function pickVariant(R, o, list) {
    if (o.variant && list.some(function (v) { return v[0] === o.variant; })) return o.variant;
    if (o.main) return list[0][0];
    var total = list.reduce(function (s, v) { return s + v[1]; }, 0);
    var r = R.f() * total;
    for (var i = 0; i < list.length; i++) { r -= list[i][1]; if (r < 0) return list[i][0]; }
    return list[0][0];
  }

  // A friendly step size for graph grids.
  function niceStep(range, target) {
    var raw = range / (target || 8);
    var p = Math.pow(10, Math.floor(Math.log(raw) / Math.LN10));
    var m = raw / p;
    return (m <= 1 ? 1 : m <= 2 ? 2 : m <= 5 ? 5 : 10) * p;
  }

  var GENS = {};
  var VARIANTS = {};

  // =====================================================================
  // ZONE A: POLYNOMIALS AND RATIONALS
  // =====================================================================

  // ---------- 2.7 Factoring and synthetic division ----------
  VARIANTS['2.7'] = [['main', 4], ['missing', 1.5], ['standard', 1.5]];
  GENS['2.7'] = function (R, o) {
    var v = pickVariant(R, o, VARIANTS['2.7']);
    if (v === 'standard') return gen27standard(R);
    var r1, p = null, r2 = null, r3 = null, kind;
    if (v === 'missing') {
      r1 = R.nz(-6, 6); r2 = R.nz(-6, 6); r3 = -(r1 + r2);
      if (r3 === 0 || Math.abs(r3) > 6 || r1 === r2 || r1 === r3 || r2 === r3) retry();
      kind = 'int';
    } else if (R.chance(0.5)) {
      kind = 'irr'; r1 = R.nz(-6, 6); p = R.pick([2, 3, 5, 6, 7, 10, 11]);
    } else {
      kind = 'int';
      var z = R.distinct(3, -6, 6, function (x) { return x !== 0; });
      r1 = z[0]; r2 = z[1]; r3 = z[2];
    }
    var cf = kind === 'irr' ? pmul([-r1, 1], [-p, 0, 1]) : pfromRoots([r1, r2, r3]);
    var c = [cf[3], cf[2], cf[1], cf[0]]; // high to low
    if (v === 'main' && (c[1] === 0 || c[2] === 0 || c[3] === 0)) retry();
    var q1 = c[1] + 1 * r1, q2 = c[2] + q1 * r1, rem = c[3] + q2 * r1;
    if (rem !== 0) retry();
    var poly3 = pstr(cf);
    var quot = [q2, q1, 1];
    var quotS = pstr(quot);
    var steps = [];
    steps.push(S('Find the number that makes the factor you know, ' + facBare(r1) + ', equal 0.',
      'That number goes in the box on the left. ' + (r1 < 0 ? 'The sign flips: ' + facBare(r1) + ' = 0 means x = ' + N(r1) + '.' : facBare(r1) + ' = 0 means x = ' + N(r1) + '.'),
      'What number goes in the box?', r1, { ref: 0, hint: 'Set ' + facBare(r1) + ' equal to 0 and solve for x. Watch the sign.' }));
    if (v === 'missing') {
      steps.push(S('Write the numbers in front of each power. There is no x² term in ' + poly3 + '.',
        'A missing power still needs a spot, so it gets a 0. Otherwise the columns slide out of place.',
        'What number goes in the x² spot?', 0, { hint: 'If a power is missing, its number is 0.' }));
    }
    steps.push(S('Write the numbers in front of each power: ' + c.map(function (x) { return N(x); }).join(', ') + '. Bring the first one straight down.',
      'These numbers hold all the information. You can ignore the x’s for now.',
      'What number comes down first?', 1, { ref: 1, hint: 'The first number never changes. It drops straight down.' }));
    steps.push(S('Multiply by the box number, then add to the next number: 1 × ' + N(r1) + ' = ' + N(r1) + ', then ' + N(c[1]) + ' + ' + NP(r1) + '.',
      'The whole method is one pattern: multiply, add, repeat.',
      'What do you get?', q1, { ref: 2, hint: 'Add ' + N(c[1]) + ' and ' + NP(r1) + '. Watch the signs.' }));
    steps.push(S('Do it again: ' + N(q1) + ' × ' + N(r1) + ' = ' + N(q1 * r1) + ', then ' + N(c[2]) + ' + ' + NP(q1 * r1) + '.',
      'Same pattern, next column.',
      'What do you get?', q2, { ref: 3, hint: 'Add ' + N(c[2]) + ' and ' + NP(q1 * r1) + '.' }));
    steps.push(S('Last time: ' + N(q2) + ' × ' + N(r1) + ' = ' + N(q2 * r1) + ', then ' + N(c[3]) + ' + ' + NP(q2 * r1) + '.',
      'The last number is the remainder, which means what is left over. For a true factor it must be 0.',
      'What is the remainder?', 0, { ref: 4, hint: 'Add the last two numbers. For a real factor this comes out to 0.' }));
    var qf = function (x) { return peval(quot, x); };
    steps.push(S('Turn 1, ' + N(q1) + ', ' + N(q2) + ' back into a polynomial. Start one power lower than before.',
      'We divided a cubic by an x, so the answer starts with x².' + (q1 === 0 ? ' The 0 means there is no x term.' : ''),
      'What polynomial is left?', C([quotS, qf], [
        [poly([[1, 3], [q1, 2], [q2, 1]]), polyFn([[1, 3], [q1, 2], [q2, 1]])],
        [poly([[1, 2], [-q1, 1], [-q2, 0]]), polyFn([[1, 2], [-q1, 1], [-q2, 0]])],
        [poly([[1, 1], [q2, 0]]), polyFn([[1, 1], [q2, 0]])],
        [poly([[1, 2], [q2, 1]]), polyFn([[1, 2], [q2, 1]])]
      ]), { ref: 5, hint: 'The numbers 1, ' + N(q1) + ', ' + N(q2) + ' go with x², x and the plain number.' }));
    var right, wrongs, doT, why;
    if (kind === 'irr') {
      var sp = Math.sqrt(p);
      right = ['(x − √' + p + ')(x + √' + p + ')', function (x) { return (x - sp) * (x + sp); }];
      wrongs = [['(x − ' + p + ')(x + ' + p + ')', function (x) { return (x - p) * (x + p); }],
        ['(x − √' + p + ')(x − √' + p + ')', function (x) { return (x - sp) * (x - sp); }],
        ['(x − ' + p + ')(x + 1)', function (x) { return (x - p) * (x + 1); }]];
      doT = 'Break up ' + quotS + '. Solve x² = ' + p + ', which gives x = √' + p + ' and x = ' + M + '√' + p + '.';
      why = 'Each zero makes a factor with its sign flipped.';
    } else {
      var a = Math.min(r2, r3), b = Math.max(r2, r3);
      right = [fac(a) + fac(b), function (x) { return (x - a) * (x - b); }];
      wrongs = [[fac(-a) + fac(-b), function (x) { return (x + a) * (x + b); }],
        [fac(a) + fac(-b), function (x) { return (x - a) * (x + b); }],
        [fac(-a) + fac(b), function (x) { return (x + a) * (x - b); }],
        [fac(a) + fac(r1), function (x) { return (x - a) * (x - r1); }]];
      doT = 'Break up ' + quotS + '. Find two numbers that multiply to ' + N(q2) + ' and add to ' + N(q1) + '.';
      why = 'Those two numbers go straight into the factors. Each factor’s zero has the opposite sign.';
    }
    steps.push(S(doT, why, 'What are the other two factors?', C(right, wrongs), { ref: 6, hint: kind === 'irr' ? 'Find the x values that make ' + quotS + ' = 0, then flip each sign into a factor.' : 'Find two numbers that multiply to ' + N(q2) + ' and add to ' + N(q1) + '.' }));
    var last = steps[steps.length - 1];
    return {
      variant: v,
      question: facBare(r1) + ' is a factor of ' + poly3 + '. Find the other two factors.',
      steps: steps,
      final: [FS(last)],
      solGraph: graphPoly(function (x) { return peval(cf, x); }, kind === 'irr' ? [r1, Math.sqrt(p), -Math.sqrt(p)] : [r1, r2, r3]),
      data: { coeffs: cf, r1: r1, quot: quot, roots: kind === 'irr' ? [r1, Math.sqrt(p), -Math.sqrt(p)] : [r1, r2, r3], factorFn: right[1] }
    };
  };

  function graphPoly(f, roots) {
    var lo = Math.min.apply(null, roots) - 1.5, hi = Math.max.apply(null, roots) + 1.5;
    var ys = [];
    for (var x = lo; x <= hi; x += (hi - lo) / 60) ys.push(f(x));
    var ymin = Math.min.apply(null, ys), ymax = Math.max.apply(null, ys);
    var span = Math.max(4, ymax - ymin);
    var pad = span * 0.1;
    return { x: [Math.floor(lo), Math.ceil(hi)], y: [Math.floor(ymin - pad), Math.ceil(ymax + pad)],
      curves: [{ f: f }], points: roots.map(function (r) { return { x: r, y: 0 }; }) };
  }

  function gen27standard(R) {
    var z = R.distinct(3, -5, 5, function (x) { return x !== 0; });
    var a = R.pick([1, -1, 2, -2, 3]);
    var r1 = z[0], r2 = z[1], r3 = z[2];
    var q = pfromRoots([r1, r2]);
    var cub = pfromRoots([r1, r2, r3]);
    var full = cub.map(function (x) { return a * x; });
    var f = function (p) { return function (x) { return peval(p, x); }; };
    var steps = [];
    steps.push(S('Turn each zero into a factor. Flip the sign: a zero of 3 gives (x − 3).',
      'A zero is where the factor equals 0. x − 3 is 0 when x = 3.',
      'Which factor comes from the zero ' + N(r1) + '?', C(fac(r1), [fac(-r1), '(x × ' + NP(r1) + ')']),
      { hint: 'Ask: what makes this factor 0? It should be x = ' + N(r1) + '.' }));
    steps.push(S('Multiply the first two factors: ' + fac(r1) + fac(r2) + '.',
      'Multiply each part of the first by each part of the second, then combine the x terms.',
      'What do you get?', C([pstr(q), f(q)], [
        [pstr(pfromRoots([-r1, -r2])), f(pfromRoots([-r1, -r2]))],
        [pstr([q[0], -q[1], 1]), f([q[0], -q[1], 1])],
        [pstr([-q[0], q[1], 1]), f([-q[0], q[1], 1])]]),
      { hint: 'The x term comes from adding ' + poly([[-r1, 1]]) + ' and ' + poly([[-r2, 1]]) + '. The plain number is ' + NP(-r1) + ' × ' + NP(-r2) + '.' }));
    var wrongCub = function (p) { return [pstr(p), f(p)]; };
    steps.push(S('Multiply that by the last factor, ' + fac(r3) + '.',
      'Multiply every term by x, then every term by ' + N(-r3) + ', and combine like powers.',
      'What do you get?', C(wrongCub(cub), [wrongCub(pfromRoots([-r1, -r2, -r3])), wrongCub(pmul(q, [r3, 1])), wrongCub([cub[0], -cub[1], cub[2], 1])]),
      { hint: 'Line up the x³, x², x and plain-number terms before you add.' }));
    steps.push(S('Multiply every term by the leading coefficient, ' + N(a) + '.',
      'The leading coefficient stretches the whole thing. Every term gets multiplied, not only the first.',
      'Which is the standard form?', C(wrongCub(full), [wrongCub(cub.slice(0, 3).concat([a])),
        wrongCub(pfromRoots([-r1, -r2, -r3], a)), wrongCub([-full[0], full[1], -full[2], full[3]]), wrongCub(cub)]),
      { hint: 'Multiply all four numbers by ' + N(a) + '.' }));
    return {
      variant: 'standard',
      question: 'A cubic has zeros ' + list([N(r1), N(r2), N(r3)]) + ', and its leading coefficient is ' + N(a) + '. Choose its standard form.',
      steps: steps,
      final: [FS(steps[3])],
      data: { zeros: z, a: a, full: full }
    };
  }

  // ---------- 2.2 Zeros, real and imaginary ----------
  function cplx(re, im) { // re ± im i, im > 0
    var ims = im === 1 ? 'i' : N(im) + 'i';
    return re === 0 ? '±' + ims : N(re) + ' ± ' + ims;
  }
  function cplx1(re, im) { // re + im i, one number
    var ims = Math.abs(im) === 1 ? 'i' : N(Math.abs(im)) + 'i';
    if (re === 0) return (im < 0 ? M : '') + ims;
    return N(re) + (im < 0 ? ' − ' : ' + ') + ims;
  }
  VARIANTS['2.2'] = [['main', 4], ['partner', 1], ['mult', 1.5], ['count', 1]];
  GENS['2.2'] = function (R, o) {
    var v = pickVariant(R, o, VARIANTS['2.2']);
    if (v === 'partner') {
      var pr = R.nz(-6, 6), qi = R.int(1, 6) * R.sign();
      var given = cplx1(pr, qi);
      var s1 = S('Imaginary zeros always come in pairs called conjugates. A conjugate keeps the first number and flips the sign in front of the i part.',
        'When the coefficients are real numbers, the i parts have to cancel out. Only a matching pair does that.',
        'What changes between ' + given + ' and its partner?', C('The sign in front of the i part', ['The sign of the first number', 'Both signs flip', 'Nothing changes']),
        { hint: 'The real part stays. Only one sign flips.' });
      var s2 = S('Flip the sign in front of the i part of ' + given + '.', 'The first number, ' + N(pr) + ', stays the same.',
        'What is the partner zero?', C(cplx1(pr, -qi), [cplx1(-pr, qi), cplx1(-pr, -qi), cplx1(pr, qi)]),
        { hint: 'Keep ' + N(pr) + '. Change only the sign before the i.' });
      return { variant: v, question: 'A polynomial with real coefficients has a zero at ' + given + '. What other zero must it have?',
        steps: [s1, s2], final: [FS(s2, 'What other zero must it have?')], data: { re: pr, im: qi } };
    }
    if (v === 'mult') {
      var roots = R.distinct(3, -6, 6, function (x) { return x !== 0; });
      var pows = [R.pick([2, 4]), R.pick([1, 3]), R.int(1, 3)];
      var idx = R.shuffle([0, 1, 2]);
      var factors = idx.map(function (i) { return fac(roots[i]) + (pows[i] > 1 ? sup(pows[i]) : ''); });
      var fstr = 'f(x) = ' + factors.join('');
      var steps = [];
      var finals = [];
      [0, 1].forEach(function (i) {
        var r = roots[i], pw = pows[i], even = pw % 2 === 0;
        var fs = fac(r) + (pw > 1 ? sup(pw) : '');
        steps.push(S('Find the factor that gives the zero x = ' + N(r) + '. It is ' + fs + '.', 'The power on a factor is its multiplicity: how many times it repeats. No power showing means 1.',
          'What is the power on ' + fac(r) + '?', pw, { hint: 'Look at the small number on the top right of ' + fac(r) + '. No number means 1.' }));
        steps.push(S('Decide if ' + pw + ' is even or odd.', 'Even powers make the graph bounce. Odd powers make it cross.',
          'At x = ' + N(r) + ', what does the graph do?', C(even ? 'Bounces off the x-axis' : 'Crosses the x-axis', [even ? 'Crosses the x-axis' : 'Bounces off the x-axis']),
          { hint: 'Even power: bounce. Odd power: cross.' }));
        finals.push(FS(steps[steps.length - 1]));
      });
      var g = function (x) { var s = 1; for (var i = 0; i < 3; i++) s *= Math.pow(x - roots[i], pows[i]); return s; };
      var lo = Math.min.apply(null, roots) - 1, hi = Math.max.apply(null, roots) + 1, mx = 0;
      for (var x = lo; x <= hi; x += 0.05) mx = Math.max(mx, Math.abs(g(x)));
      var sc = mx ? 8 / mx : 1;
      return { variant: v, question: 'For ' + fstr + ', does the graph bounce or cross at x = ' + N(roots[0]) + ' and at x = ' + N(roots[1]) + '?',
        steps: steps, final: finals,
        solGraph: { x: [Math.floor(lo), Math.ceil(hi)], y: [-10, 10], noYLabels: true, curves: [{ f: function (x) { return g(x) * sc; } }],
          points: roots.map(function (r) { return { x: r, y: 0 }; }), note: 'The height is squashed to fit. Look at what happens at each zero.' },
        data: { roots: roots, pows: pows } };
    }
    if (v === 'count') {
      var nz = R.int(1, 3);
      var rz = R.distinct(nz, -7, 7);
      var mults = rz.map(function () { return R.int(1, 3); });
      var m = mults.reduce(function (a, b) { return a + b; }, 0);
      var deg = m + 2 * R.int(1, 2);
      var desc = rz.map(function (r, i) { return N(r) + ' (multiplicity ' + mults[i] + ')'; });
      var s1 = S('Count the real zeros, counting each one as many times as its multiplicity: ' + mults.join(' + ') + '.',
        'Multiplicity 2 means the zero is counted twice.', 'How many real zeros, counted with multiplicity?', m,
        { hint: 'Add up the multiplicities.' });
      var s2 = S('The degree says how many zeros there are in all. Subtract: ' + deg + ' − ' + m + '.',
        'Whatever is not real must be imaginary. They come in pairs, so the answer is even.', 'How many imaginary zeros?', deg - m,
        { hint: 'Degree minus real zeros.' });
      return { variant: v, question: 'A polynomial of degree ' + deg + ' has these real zeros: ' + list(desc) + '. How many imaginary zeros does it have?',
        steps: [s1, s2], final: [FS(s2)], data: { deg: deg, mults: mults } };
    }
    // main
    var u, w;
    var uw = R.distinct(2, -7, 7, function (x) { return x !== 0; }); u = uw[0]; w = uw[1];
    var B = -(u + w), Cc = u * w;
    var p = R.nz(-5, 5), q = R.int(1, 5);
    var b2 = -2 * p, c2 = p * p + q * q;
    var q1s = pstr([Cc, B, 1]), q2s = pstr([c2, b2, 1]);
    var disc = b2 * b2 - 4 * c2;
    var steps2 = [];
    steps2.push(S('Look at the first piece, ' + q1s + '. Find two numbers that multiply to ' + N(Cc) + ' and add to ' + N(B) + '.',
      'If either piece is 0, the whole thing is 0. So do one piece at a time.', 'Which two numbers?', [-u, -w],
      { ref: 0, hint: 'List pairs that multiply to ' + N(Cc) + ', then pick the pair that adds to ' + N(B) + '.' }));
    steps2.push(S('That gives ' + fac(u) + fac(w) + '. Set each one equal to 0.', 'The zero always has the opposite sign from the number in the factor.',
      'What are the two zeros?', [u, w], { ref: 1, hint: 'Solve ' + facBare(u) + ' = 0 and ' + facBare(w) + ' = 0.' }));
    steps2.push(S('Now the second piece, ' + q2s + '. Find b² − 4ac: ' + NP(b2) + '² − 4(1)(' + c2 + ') = ' + (b2 * b2) + ' − ' + (4 * c2) + '.',
      'This number is under the square root. It tells you what kind of zeros you have.', 'What is b² − 4ac?', disc,
      { ref: 2, hint: 'Square b first, then subtract 4 times a times c.' }));
    steps2.push(S('Check the sign of that number.', 'You cannot take the square root of a negative using real numbers, so i shows up.',
      'What kind of zeros does this piece have?', C('Two imaginary zeros', ['Two real zeros', 'One real zero']), { ref: 3, hint: 'Negative under the square root means imaginary.' }));
    steps2.push(S('Finish the formula: (' + N(-b2) + ' ± √' + N(disc) + ') / 2 = (' + cplx(-b2, 2 * q) + ') / 2. Divide both parts by 2.',
      '√' + N(disc) + ' is ' + (2 * q === 1 ? '' : 2 * q) + 'i, because √' + (4 * q * q) + ' = ' + (2 * q) + ' and √' + M + '1 = i.',
      'What are the zeros?', C(cplx(p, q), [cplx(p, 2 * q), cplx(-p, q), cplx(2 * p, q), cplx(p, q * q)]),
      { ref: 4, hint: 'Divide the first number by 2 and the i number by 2.' }));
    steps2.push(S('Count the real ones: ' + N(Math.min(u, w)) + ' and ' + N(Math.max(u, w)) + '.', 'These are the spots where the graph crosses the x-axis.',
      'How many real zeros?', 2, { ref: 5, hint: 'Count the zeros without an i.' }));
    steps2.push(S('Count the imaginary ones: ' + cplx1(p, q) + ' and ' + cplx1(p, -q) + '.', 'They always come in pairs. And 2 + 2 = 4 matches the degree, so nothing is missing.',
      'How many imaginary zeros?', 2, { ref: 6, hint: 'Count the zeros with an i.' }));
    var hf = function (x) { return peval([Cc, B, 1], x) * peval([c2, b2, 1], x); };
    return {
      variant: 'main',
      question: 'How many real and imaginary zeros does h(x) = (' + q1s + ')(' + q2s + ') have? Find them.',
      steps: steps2,
      final: [FS(steps2[1], 'What are the real zeros?'), FS(steps2[4], 'What are the imaginary zeros?')],
      solGraph: graphPoly(hf, [u, w]),
      data: { q1: [Cc, B, 1], q2: [c2, b2, 1], real: [u, w], p: p, q: q }
    };
  };

  // ---------- 2.4 End behavior ----------
  VARIANTS['2.4'] = [['main', 4], ['graph', 1.5], ['limit', 1]];
  GENS['2.4'] = function (R, o) {
    var v = pickVariant(R, o, VARIANTS['2.4']);
    var n = R.int(2, 6), a = R.nz(-5, 5);
    var even = n % 2 === 0;
    var rightUp = a > 0;
    var leftUp = even ? rightUp : !rightUp;
    var UD = function (up) { return up ? 'Up' : 'Down'; };
    var inf = function (up) { return up ? '∞' : M + '∞'; };
    if (v === 'graph') {
      var roots = R.distinct(n, -3, 3);
      var f0 = function (x) { var s = a > 0 ? 1 : -1; roots.forEach(function (r) { s *= (x - r); }); return s; };
      var mx = 0;
      for (var x = -3.2; x <= 3.2; x += 0.05) mx = Math.max(mx, Math.abs(f0(x)));
      var sc = 9 / mx;
      var g = { x: [-4, 4], y: [-12, 12], yStep: 4, noYLabels: true, curves: [{ f: function (x) { return f0(x) * sc; } }] };
      var combos = ['Even degree, positive leading coefficient', 'Even degree, negative leading coefficient', 'Odd degree, positive leading coefficient', 'Odd degree, negative leading coefficient'];
      var right = (even ? 'Even' : 'Odd') + ' degree, ' + (a > 0 ? 'positive' : 'negative') + ' leading coefficient';
      var st = [];
      st.push(S('Look at both ends of the graph.', 'Even degree: both arms go the same way. Odd degree: opposite ways.',
        'Do the ends go the same way or opposite ways?', C(even ? 'The same way' : 'Opposite ways', [even ? 'Opposite ways' : 'The same way']), { ref: 1, hint: 'Is the far left arm pointing the same way as the far right arm?' }));
      st.push(S('Turn that into even or odd.', 'Same way works like x². Opposite ways works like x³.',
        'So the degree is:', C(even ? 'Even' : 'Odd', [even ? 'Odd' : 'Even']), { ref: 1, hint: 'Same way = even. Opposite = odd.' }));
      st.push(S('Look at the right end.', 'The right end shows the sign of the leading coefficient.',
        'Where does the right end go?', C(UD(rightUp), [UD(!rightUp)]), { ref: 3, hint: 'Follow the curve off the right side of the picture.' }));
      st.push(S('Turn that into a sign.', 'Right end up means positive. Right end down means negative.',
        'So the leading coefficient is:', C(a > 0 ? 'Positive' : 'Negative', [a > 0 ? 'Negative' : 'Positive']), { ref: 3, hint: 'Up on the right = positive.' }));
      st.push(S('Put the two facts together.', 'Degree from the ends, sign from the right end.', 'Which describes this polynomial?',
        C(right, combos.filter(function (c) { return c !== right; })), { hint: 'Combine your last two answers.' }));
      return { variant: v, question: 'Use the graph. Is the degree of this polynomial even or odd, and is its leading coefficient positive or negative?',
        graph: g, steps: st, final: [FS(st[4])], data: { n: n, a: a } };
    }
    var powers = [];
    for (var i = 0; i < n; i++) powers.push(i);
    var others = R.shuffle(powers).slice(0, 2);
    var terms = [[a, n]].concat(others.map(function (pw) { return [R.nz(-9, 9), pw]; }));
    var shown = R.shuffle(terms);
    if (shown[0][1] === n && R.chance(0.7)) shown = shown.slice(1).concat([shown[0]]);
    var fs = 'f(x) = ' + poly(shown);
    var steps = [];
    steps.push(S('Find the biggest power.', 'That is the degree. The terms may be out of order, so look at all of them.', 'What is the degree?', n,
      { ref: 0, hint: 'Check every term. Which x has the biggest little number on top?' }));
    var ld = 'x' + sup(n);
    steps.push(S('Find the number in front of ' + ld + '.', 'This is the leading coefficient. Its sign controls the right side.', 'What is the leading coefficient?', a,
      { ref: 2, hint: 'Take the number attached to ' + ld + ', including its sign.' }));
    var stepsMain = [];
    if (v === 'main') {
      stepsMain.push(steps[0]);
      stepsMain.push(S('Is ' + n + ' even or odd?', 'Even works like x²: both arms go the same way. Odd works like x³: opposite ways.',
        'What do the two ends do?', C(even ? 'They go the same way' : 'They go opposite ways', [even ? 'They go opposite ways' : 'They go the same way']), { ref: 1, hint: 'Even degree: ends match. Odd degree: ends are opposite.' }));
      stepsMain.push(steps[1]);
      stepsMain.push(S('The leading coefficient is ' + (a > 0 ? 'positive' : 'negative') + ', so find the right end.', 'Positive means the right side goes up. Negative means it goes down.',
        'Where does the right end go?', C(UD(rightUp), [UD(!rightUp)]), { ref: 3, hint: 'Positive leading coefficient: right end up.' }));
      stepsMain.push(S('The ends ' + (even ? 'match' : 'are opposite') + ', so find the left end.', even ? 'Even degree, so the left end copies the right.' : 'The right goes ' + UD(rightUp).toLowerCase() + ', so the left must do the other thing.',
        'Where does the left end go?', C(UD(leftUp), [UD(!leftUp)]), { ref: 4, hint: 'Use your right-end answer and whether the ends match.' }));
      stepsMain.push(S('Write the right side as a limit. x → ∞ means going far right.', 'Limit is a fancy way to ask: where is it headed?',
        'As x → ∞, f(x) → ?', C(inf(rightUp), [inf(!rightUp), '0', N(a)]), { ref: 5, hint: 'Going up forever is ∞. Going down forever is ' + M + '∞.' }));
      return { variant: v, question: 'Describe both ends of ' + fs + '.', steps: stepsMain,
        final: [FS(S('', '', '', C(inf(leftUp), [inf(!leftUp), '0'])), 'As x → ' + M + '∞, f(x) → ?'),
          FS(S('', '', '', C(inf(rightUp), [inf(!rightUp), '0'])), 'As x → ∞, f(x) → ?')],
        data: { terms: terms } };
    }
    // limit variant: one side
    var left = R.chance(0.5);
    var up = left ? leftUp : rightUp;
    var st2 = [steps[0], steps[1]];
    st2.push(S('Find where the right end goes first.', a > 0 ? 'Positive leading coefficient: the right end goes up.' : 'Negative leading coefficient: the right end goes down.',
      'Where does the right end go?', C(UD(rightUp), [UD(!rightUp)]), { ref: 3, hint: 'Positive: up. Negative: down.' }));
    if (left) st2.push(S('Now the left end. The degree is ' + (even ? 'even, so the ends match.' : 'odd, so the ends are opposite.'), 'x → ' + M + '∞ means going far left.',
      'Where does the left end go?', C(UD(leftUp), [UD(!leftUp)]), { ref: 4, hint: 'Even: same as right. Odd: opposite of right.' }));
    st2.push(S('Write it as a limit.', 'Up forever is ∞. Down forever is ' + M + '∞.',
      'As x → ' + (left ? M : '') + '∞, f(x) → ?', C(inf(up), [inf(!up), '0', N(a)]), { ref: 5, hint: 'Turn your up or down answer into ∞ or ' + M + '∞.' }));
    return { variant: v, question: 'For ' + fs + ', find the limit as x → ' + (left ? M : '') + '∞.', steps: st2,
      final: [FS(st2[st2.length - 1])], data: { terms: terms } };
  };

  // ---------- 2.5 Horizontal asymptotes ----------
  VARIANTS['2.5'] = [['main', 3], ['limit', 1]];
  function randPoly(R, deg, lead) {
    var pairs = [[lead, deg]];
    var pool = [];
    for (var i = 0; i < deg; i++) pool.push(i);
    var k = Math.min(pool.length, R.int(1, 2));
    R.shuffle(pool).slice(0, k).forEach(function (pw) { pairs.push([R.nz(-9, 9), pw]); });
    pairs.sort(function (x, y) { return y[1] - x[1]; });
    if (R.chance(1 / 3) && pairs.length > 1) pairs = pairs.slice(1).concat([pairs[0]]);
    return pairs;
  }
  GENS['2.5'] = function (R, o) {
    var v = pickVariant(R, o, VARIANTS['2.5']);
    var cse = R.pick(['same', 'bottom', 'top']);
    var m, n;
    if (cse === 'same') { m = n = R.int(1, 3); }
    else if (cse === 'bottom') { n = R.int(2, 3); m = R.int(1, n - 1); }
    else { m = R.int(2, 3); n = R.int(1, m - 1); }
    var a = R.nz(-9, 9), b = R.nz(-9, 9);
    if (cse === 'same' && a === b) retry();
    var top = randPoly(R, m, a), bot = randPoly(R, n, b);
    var ts = poly(top), bs = poly(bot);
    var ratio = a / b;
    var steps = [];
    steps.push(S('Find the biggest power on top.', 'Far out, only the biggest power matters.', 'Top degree?', m, { ref: 0, hint: 'Look at every term on top. The terms may be out of order.' }));
    steps.push(S('Find the biggest power on the bottom.', 'Now you can compare the two racers.', 'Bottom degree?', n, { ref: 1, hint: 'Look at every term on the bottom.' }));
    steps.push(S('Compare them: ' + m + ' and ' + n + '.', cse === 'same' ? 'A tie means neither side wins, so the graph settles at a fraction.' : cse === 'bottom' ? 'The bottom grows faster, so the fraction gets tiny.' : 'The top grows faster, so the fraction never settles down.',
      'Which case is this?', C(cse === 'same' ? 'Same degree' : cse === 'bottom' ? 'Bottom is bigger' : 'Top is bigger', ['Same degree', 'Bottom is bigger', 'Top is bigger']), { ref: 2, hint: 'Which degree is larger, top or bottom?' }));
    var lastStep;
    var lx = 'x' + (m > 1 ? sup(m) : '');
    if (v === 'limit') {
      var ans = cse === 'same' ? NF(ratio) : cse === 'bottom' ? '0' : (ratio > 0 ? '∞' : M + '∞');
      lastStep = S(cse === 'same' ? 'In a tie, divide the leading numbers: ' + N(a) + ' on top, ' + N(b) + ' on the bottom.' : cse === 'bottom' ? 'The bottom wins the race, so the fraction shrinks toward 0.' : 'The top wins the race, so the fraction grows without end. Check the sign of ' + N(a) + ' ÷ ' + N(b) + ' to see which way.',
        cse === 'same' ? 'When x is huge, the smaller terms barely matter.' : cse === 'bottom' ? 'A huge bottom makes a tiny fraction, like 1/1000000.' : 'Positive means it heads up to ∞. Negative means down to ' + M + '∞.',
        'As x → ∞, f(x) → ?', C(ans, [NF(ratio), '0', '∞', M + '∞', N(a)]), { ref: 3, hint: 'Use the case you found. Tie: divide leading numbers. Bottom bigger: 0. Top bigger: it runs off.' });
    } else if (cse === 'top') {
      lastStep = S('The top grows faster, so the fraction keeps growing and never settles.', 'A horizontal asymptote needs the graph to settle at one height. This one never does.',
        'What is the horizontal asymptote?', C('None', ['y = 0', 'y = ' + NF(ratio), 'y = ' + N(a)]), { ref: 3, hint: 'When the top degree is bigger, there is no flat line to settle on.' });
    } else if (cse === 'bottom') {
      lastStep = S('The bottom grows faster, so the fraction shrinks toward 0.', 'A huge bottom makes a tiny fraction, like 1/1000000.',
        'The asymptote is y = ?', 0, { ref: 3, hint: 'Bottom bigger always gives the same answer.' });
    } else {
      lastStep = S('In a tie, divide the leading numbers: ' + N(a) + ' on top, ' + N(b) + ' on the bottom.', 'When x is huge, the smaller terms barely matter. The ' + lx + '’s cancel and leave ' + N(a) + '/' + N(b) + (MK.isInt(ratio) || gcd(a, b) !== 1 ? ' = ' + NF(ratio) : '') + '.',
        'The asymptote is y = ?', ratio, { ref: 3, fmt: 'frac', hint: 'Use the numbers next to the biggest powers, not the first numbers you see.' });
    }
    steps.push(lastStep);
    var tf = polyFn(top), bf = polyFn(bot);
    var f = function (x) { return tf(x) / bf(x); };
    var g = { x: [-10, 10], y: cse === 'top' ? [-12, 12] : [Math.floor(cse === 'same' ? ratio - 4 : -4), Math.ceil(cse === 'same' ? ratio + 4 : 4)],
      curves: [{ f: f, den: bf }], hlines: cse === 'top' ? [] : [{ y: cse === 'same' ? ratio : 0, label: 'y = ' + (cse === 'same' ? NF(ratio) : '0') }] };
    return {
      variant: v,
      question: v === 'limit' ? 'Find the limit of f(x) = (' + ts + ') / (' + bs + ') as x → ∞.' : 'Find the horizontal asymptote of (' + ts + ') / (' + bs + ').',
      steps: steps, final: [FS(lastStep)], solGraph: g,
      data: { top: top, bot: bot, cse: cse }
    };
  };

  // ---------- 2.6 Vertical asymptotes and holes ----------
  VARIANTS['2.6'] = [['main', 4], ['graph', 1]];
  GENS['2.6'] = function (R, o) {
    var v = pickVariant(R, o, VARIANTS['2.6']);
    var cancel = R.chance(0.6);
    var a, b, c, d, h = null;
    if (cancel) {
      var z = R.distinct(3, -8, 8); a = z[0]; h = z[1]; c = z[2];
      if (h === 0 || c === 0) retry();
      b = h; d = h;
    } else {
      var zz = R.distinct(4, -8, 8); a = zz[0]; b = zz[1]; c = zz[2]; d = zz[3];
      if (c === 0 || d === 0) retry();
    }
    var top = pfromRoots([a, b]), bot = pfromRoots([c, d]);
    var ts = pstr(top), bs = pstr(bot);
    var f = function (x) { return peval(top, x) / peval(bot, x); };
    var reduced = cancel ? function (x) { return (x - a) / (x - c); } : f;
    var steps = [];
    steps.push(S('Factor the top. Find two numbers that multiply to ' + N(top[0]) + ' and add to ' + N(top[1]) + '.', 'Everything you need is hiding in the factors.',
      'Which two numbers?', [-a, -b], { ref: 0, hint: 'List pairs that multiply to ' + N(top[0]) + '. Pick the pair that adds to ' + N(top[1]) + '.' }));
    steps.push(S('Factor the bottom. Find two numbers that multiply to ' + N(bot[0]) + ' and add to ' + N(bot[1]) + '.', bot[0] < 0 ? 'Multiplying to a negative means one is positive and one is negative.' : 'Check the signs: they must add to ' + N(bot[1]) + '.',
      'Which two numbers?', [-c, -d], { ref: 1, hint: 'List pairs that multiply to ' + N(bot[0]) + '. Pick the pair that adds to ' + N(bot[1]) + '.' }));
    var tf = fac(Math.min(a, b)) + fac(Math.max(a, b)), bfS = fac(Math.min(c, d)) + fac(Math.max(c, d));
    var yTop = a * b, yBot = c * d;
    var yint = yTop / yBot;
    var finals;
    if (cancel) {
      steps.push(S('Now you have ' + tf + ' over ' + bfS + '. Look for an exact match.', 'A factor on both the top and bottom cancels.',
        'Does anything cancel?', C('Yes, ' + fac(h) + ' cancels', ['No, so there are no holes', 'Yes, ' + fac(a) + ' cancels', 'Yes, everything cancels']), { ref: 2, hint: 'Look for the very same factor, signs and all, on top and bottom.' }));
      steps.push(S(fac(h) + ' is on the top and bottom, so it cancels.', 'A factor that cancels leaves a hole.', 'The hole is at x = ?', h, { hint: 'Set the cancelled factor equal to 0.' }));
      steps.push(S('Put ' + N(h) + ' into what is left, ' + fac(a) + ' / ' + fac(c) + ': ' + N(h - a) + ' / ' + N(h - c) + '.', 'This tells you how high up the hole is.',
        'The hole is at y = ?', (h - a) / (h - c), { fmt: 'frac', hint: 'Use only what is left after cancelling, and put in x = ' + N(h) + '.' }));
      steps.push(S('The bottom still has ' + fac(c) + '. Set it equal to 0.', 'It did not cancel, so it is a wall.', 'Vertical asymptote at x = ?', c, { ref: 3, hint: 'Solve ' + facBare(c) + ' = 0.' }));
      steps.push(S('The top still has ' + fac(a) + '. Set it equal to 0.', 'A fraction is 0 only when its top is 0. The hole’s x does not count, because there is a gap there.',
        'x-intercept at x = ?', a, { ref: 4, hint: 'Solve ' + facBare(a) + ' = 0.' }));
      steps.push(S('Put 0 in for every x in the original: ' + N(yTop) + ' / ' + N(yBot) + '.', 'The y-axis is where x = 0.', 'What is the y-intercept?', yint, { ref: 5, fmt: 'frac', hint: 'Only the plain numbers survive when x = 0.' }));
      steps.push(S('Compare degrees: 2 and 2 is a tie, so divide 1 by 1.', 'This is the trick from topic 2.5.', 'The horizontal asymptote is y = ?', 1, { ref: 6, hint: 'Same degree: divide the leading numbers.' }));
      finals = [FS(steps[3], 'Hole at x = ?'), FS(steps[4], 'Hole at y = ?'), FS(steps[5]), FS(steps[6])];
    } else {
      steps.push(S('Now you have ' + tf + ' over ' + bfS + '. Look for an exact match.', 'Factors that look alike but have different signs do not cancel.',
        'Does anything cancel?', C('No, so there are no holes', ['Yes, ' + fac(a) + ' cancels', 'Yes, everything cancels']), { ref: 2, hint: 'Is the very same factor on top and bottom?' }));
      steps.push(S('Set each factor on the bottom equal to 0: ' + facBare(c) + ' = 0 and ' + facBare(d) + ' = 0.', 'These make the bottom 0, so the graph has walls there.',
        'Vertical asymptotes at which x values?', [c, d], { ref: 3, hint: 'Each bottom factor gives a wall where it equals 0.' }));
      steps.push(S('Set each factor on top equal to 0: ' + facBare(a) + ' = 0 and ' + facBare(b) + ' = 0.', 'A fraction is 0 only when its top is 0. Those are the x-intercepts.',
        'x-intercepts at which x values?', [a, b], { ref: 4, hint: 'Each top factor gives an x-intercept.' }));
      steps.push(S('Put 0 in for every x in the original: ' + N(yTop) + ' / ' + N(yBot) + '.', 'The y-axis is where x = 0.', 'What is the y-intercept?', yint, { ref: 5, fmt: 'frac', hint: 'Only the plain numbers survive when x = 0.' }));
      steps.push(S('Compare degrees: 2 and 2 is a tie, so divide 1 by 1.', 'This is the trick from topic 2.5.', 'The horizontal asymptote is y = ?', 1, { ref: 6, hint: 'Same degree: divide the leading numbers.' }));
      finals = [FS(steps[3]), FS(steps[4]), FS(steps[5]), FS(steps[6])];
    }
    var xs = [a, b, c, d];
    var lo = Math.min.apply(null, xs) - 3, hi = Math.max.apply(null, xs) + 3;
    var g = { x: [lo, hi], y: [-8, 8], xStep: 1, yStep: 2, curves: [{ f: reduced, den: function (x) { return x - c; } }],
      vlines: (cancel ? [c] : [c, d]).map(function (x) { return { x: x }; }), hlines: [{ y: 1 }],
      points: cancel ? [{ x: h, y: (h - a) / (h - c), open: true }] : [] };
    if (!cancel) g.curves[0].den = function (x) { return peval(bot, x); };
    if (v === 'graph') {
      var name = 'f(x) = ' + tf + ' / ' + bfS;
      var mk = function (tr, br) { return [fac(Math.min(tr[0], tr[1])) + fac(Math.max(tr[0], tr[1])) + ' / ' + fac(Math.min(br[0], br[1])) + fac(Math.max(br[0], br[1])),
        function (x) { return (x - tr[0]) * (x - tr[1]) / ((x - br[0]) * (x - br[1])); }]; };
      var right = mk([a, b], [c, d]);
      var wrongs = [mk([c, d], [a, b]), mk([-a, -b], [-c, -d]), cancel ? mk([a, c], [h, h + (h > 0 ? -1 : 1) * 0 + 100]) : mk([a, c], [b, d])];
      if (cancel) wrongs[2] = mk([c, h], [a, h]);
      var gs = [];
      gs.push(S('Find the dashed up-and-down lines. They are the walls.', 'Walls come from bottom factors that do not cancel.',
        cancel ? 'Vertical asymptote at x = ?' : 'Vertical asymptotes at which x values?', cancel ? c : [c, d], { ref: 3, hint: 'Read where each dashed vertical line crosses the x-axis.' }));
      gs.push(S('Look for an open circle on the curve.', 'An open circle is a hole: a factor that cancelled.', 'Is there a hole?',
        C(cancel ? 'Yes, at x = ' + N(h) : 'No hole', [cancel ? 'No hole' : 'Yes, at x = ' + N(a), 'Yes, at x = ' + N(c)]), { ref: 2, hint: 'Look for a tiny empty circle on the curve.' }));
      gs.push(S('Find where the curve crosses the x-axis.', 'Those come from top factors that do not cancel.', cancel ? 'x-intercept at x = ?' : 'x-intercepts at which x values?', cancel ? a : [a, b],
        { ref: 4, hint: 'Read where the curve touches the x-axis. Ignore the hole.' }));
      gs.push(S('Pick the function with those walls, that hole and those intercepts.', 'Top factors give intercepts and holes. Bottom factors give walls and holes.',
        'Which function matches the graph?', C(right, wrongs), { hint: 'Each wall at x = c needs (x − c) on the bottom.' }));
      return { variant: v, question: 'Which function matches this graph?', graph: g, steps: gs, final: [FS(gs[3]), FS(gs[0])],
        data: { top: top, bot: bot, a: a, b: b, c: c, d: d, h: h, cancel: cancel, name: name } };
    }
    return {
      variant: v,
      question: 'For f(x) = (' + ts + ') / (' + bs + '), find the intercepts, asymptotes and holes.',
      steps: steps, final: finals, solGraph: g,
      data: { top: top, bot: bot, a: a, b: b, c: c, d: d, h: h, cancel: cancel }
    };
  };

  // ---------- 2.1 Hills, valleys and inflection points ----------
  VARIANTS['2.1'] = [['main', 4], ['bound', 1], ['reverse', 1]];
  GENS['2.1'] = function (R, o) {
    var v = pickVariant(R, o, VARIANTS['2.1']);
    if (v === 'bound') {
      var n = R.int(3, 8);
      var s1 = S('Subtract 1 from the degree: ' + n + ' − 1.', 'This is the most turning points it could have. It might have fewer.', 'At most how many turning points?', n - 1,
        { ref: 1, hint: 'Turning points: degree minus 1.' });
      var s2 = S('Subtract 2 from the degree: ' + n + ' − 2.', 'This is the most times it can switch between a smile and a frown.', 'At most how many inflection points?', n - 2,
        { ref: 4, hint: 'Inflection points: degree minus 2.' });
      return { variant: v, question: 'A polynomial has degree ' + n + '. At most how many turning points and inflection points can it have?',
        steps: [s1, s2], final: [FS(s1), FS(s2)], data: { n: n } };
    }
    if (v === 'reverse') {
      var useInf = R.chance(0.5), k = R.int(1, 5);
      var s = S('Go backwards: ' + (useInf ? 'inflection points are at most degree − 2, so add 2: ' + k + ' + 2.' : 'turning points are at most degree − 1, so add 1: ' + k + ' + 1.'),
        'It is the same rule in reverse.', 'What is the smallest degree it could have?', k + (useInf ? 2 : 1), { ref: 5, hint: useInf ? 'Inflection points + 2.' : 'Turning points + 1.' });
      return { variant: v, question: 'A polynomial’s graph has ' + k + ' ' + (useInf ? 'inflection point' : 'turning point') + (k === 1 ? '' : 's') + '. What is the smallest degree it could have?',
        steps: [s], final: [FS(s)], data: { k: k, useInf: useInf } };
    }
    var kT = R.pick([2, 2, 3, 3, 3]);
    var extra = R.chance(0.25);
    var ts = R.distinct(kT, -3, 3).sort(function (x, y) { return x - y; });
    if (kT === 3 && ts[2] - ts[0] < 3) retry();
    if (kT === 2 && ts[1] - ts[0] < 2) retry();
    var sg = R.sign();
    var dp = [sg];
    ts.forEach(function (t) { dp = pmul(dp, [-t, 1]); });
    if (extra) dp = pmul(dp, [R.int(1, 3), 0, 1]);
    // integrate
    var F = [0];
    var L = 1;
    for (var i = 0; i < dp.length; i++) L = L * (i + 1) / gcd(L, i + 1);
    for (var j = 0; j < dp.length; j++) F[j + 1] = dp[j] * L / (j + 1);
    var gg = 0;
    F.forEach(function (x) { if (x) gg = gcd(gg, Math.abs(x)); });
    F = F.map(function (x) { return x / gg; });
    F[0] = R.int(-5, 5);
    if (!F.every(function (x) { return MK.isInt(x); })) retry();
    var deg = F.length - 1;
    var fn = function (x) { return peval(F, x); };
    // classify turning points from the sign of f' just right of each one
    var maxes = 0, mins = 0;
    ts.forEach(function (t, idx) {
      var after = sg * Math.pow(-1, ts.length - 1 - idx);
      if (after > 0) mins++; else maxes++;
    });
    var yv = ts.map(fn);
    var lo = Math.min.apply(null, yv), hi = Math.max.apply(null, yv);
    var pad = Math.max(1, (hi - lo) * 0.6);
    var yr = [Math.floor(lo - pad), Math.ceil(hi + pad)];
    var span = yr[1] - yr[0];
    for (var q = 0; q + 1 < yv.length; q++) if (Math.abs(yv[q + 1] - yv[q]) < 0.15 * span) retry();
    var gr = { x: [ts[0] - 1.5, ts[ts.length - 1] + 1.5], y: yr, xStep: 1, yStep: niceStep(span, 8), curves: [{ f: fn }] };
    var revInf = R.chance(0.5), kk = R.int(1, 4);
    var steps = [];
    steps.push(S('Find the degree.', 'The degree limits how wiggly the graph can be.', 'What is the degree?', deg, { ref: 0, hint: 'Find the biggest power of x.' }));
    steps.push(S('Subtract 1: ' + deg + ' − 1.', 'This is the most turning points it could have. It might have fewer.', 'At most how many turning points?', deg - 1, { ref: 1, hint: 'Degree minus 1.' }));
    steps.push(S('Look at the graph and count the hilltops.', 'A hilltop is higher than everything right next to it.', 'How many relative maximums?', maxes, { ref: 2, hint: 'Count the bumps that point up, like the top of a hill.' }));
    steps.push(S('Count the valley bottoms.', 'Hills and valleys take turns as you go left to right.', 'How many relative minimums?', mins, { ref: 3, hint: 'Count the dips, like the bottom of a bowl.' }));
    steps.push(S('Now inflection points. Subtract 2 from the degree: ' + deg + ' − 2.', 'This is the most times it can switch between a smile and a frown.', 'At most how many inflection points?', deg - 2, { ref: 4, hint: 'Degree minus 2.' }));
    steps.push(S('Go backwards: a different graph has ' + kk + ' ' + (revInf ? 'inflection point' : 'turning point') + (kk === 1 ? '' : 's') + '. Add ' + (revInf ? 2 : 1) + '.',
      'It is the same rule in reverse: ' + kk + ' + ' + (revInf ? 2 : 1) + '.', 'What is the smallest degree it could have?', kk + (revInf ? 2 : 1), { ref: 5, hint: revInf ? 'Inflection points + 2.' : 'Turning points + 1.' }));
    return {
      variant: 'main',
      question: 'How many relative maximums and minimums does g(x) = ' + pstr(F) + ' have? Use the graph.',
      graph: gr, steps: steps, final: [FS(steps[2]), FS(steps[3])],
      data: { F: F, maxes: maxes, mins: mins, ts: ts }
    };
  };

  // ---------- 2.3 Even and odd functions ----------
  VARIANTS['2.3'] = [['main', 4], ['value', 1], ['power', 1], ['graph', 1]];
  function evenOddPoly(R, kind) {
    var pairs;
    if (kind === 'even') {
      pairs = R.shuffle([6, 4, 2]).slice(0, R.int(1, 2)).map(function (p) { return [R.nz(-9, 9), p]; });
      pairs.push([R.int(-9, 9), 0]);
    } else if (kind === 'odd') {
      pairs = R.shuffle([7, 5, 3, 1]).slice(0, R.int(2, 3)).map(function (p) { return [R.nz(-9, 9), p]; });
    } else if (R.chance(0.5)) { // odd powers plus a constant: the trick
      pairs = R.shuffle([5, 3, 1]).slice(0, 2).map(function (p) { return [R.nz(-9, 9), p]; });
      pairs.push([R.nz(-9, 9), 0]);
    } else {
      pairs = [[R.nz(-9, 9), R.pick([6, 4, 2])], [R.nz(-9, 9), R.pick([5, 3, 1])]];
      if (R.chance(0.5)) pairs.push([R.int(-9, 9), 0]);
    }
    pairs = pairs.filter(function (t) { return t[0] !== 0; });
    pairs.sort(function (a, b) { return b[1] - a[1]; });
    return pairs;
  }
  GENS['2.3'] = function (R, o) {
    var v = pickVariant(R, o, VARIANTS['2.3']);
    var kind = R.pick(['even', 'odd', 'neither']);
    var KIND = { even: 'Even', odd: 'Odd', neither: 'Neither' };
    if (v === 'value') {
      kind = R.pick(['even', 'odd']);
      var xa = R.int(1, 9), ya = R.nz(-20, 20);
      var s1 = S('Remember what ' + kind + ' means.', kind === 'even' ? 'Even is a mirror: the left side matches the right side.' : 'Odd is a half spin: the output flips sign too.',
        'What does it mean for f to be ' + kind + '?', C(kind === 'even' ? 'f(' + M + 'x) = f(x)' : 'f(' + M + 'x) = ' + M + 'f(x)', [kind === 'even' ? 'f(' + M + 'x) = ' + M + 'f(x)' : 'f(' + M + 'x) = f(x)', 'f(' + M + 'x) = 0']),
        { ref: 0, hint: 'Even: same output. Odd: opposite output.' });
      var ansV = kind === 'even' ? ya : -ya;
      var s2 = S('Use the rule with x = ' + xa + '.', kind === 'even' ? 'A mirror gives the same height on both sides.' : 'A half spin flips the sign of the output.',
        'What is f(' + M + xa + ')?', ansV, { hint: kind === 'even' ? 'Even: f(' + M + xa + ') is the same as f(' + xa + ').' : 'Odd: change the sign of f(' + xa + ').' });
      return { variant: v, question: 'f is ' + kind + ' and f(' + xa + ') = ' + N(ya) + '. Find f(' + M + xa + ').', steps: [s1, s2], final: [FS(s2)], data: { kind: kind, ya: ya } };
    }
    if (v === 'power') {
      kind = R.pick(['even', 'odd']);
      var cA = R.nz(-9, 9), cB = R.nz(-9, 9);
      var other = kind === 'even' ? R.pick([2, 4]) : R.pick([1, 3]);
      var cst = kind === 'even' ? R.nz(-9, 9) : 0;
      var expr = poly([[cA, 'n'], [cB, other], [cst, 0]].map(function (t) { return t; }).filter(function (t) { return t[0]; }).map(function (t) { return t[1] === 'n' ? [t[0], 99] : t; })).replace('x' + sup(99), 'xⁿ');
      var goodN = kind === 'even' ? R.pick([2, 4, 6, 8]) : R.pick([3, 5, 7, 9]);
      var bad = kind === 'even' ? R.shuffle([3, 5, 7, 9]).slice(0, 2) : R.shuffle([2, 4, 6, 8]).slice(0, 2);
      var s1p = S('Remember what makes a polynomial ' + kind + '.', kind === 'even' ? 'A negative to an even power turns positive, so plugging in ' + M + 'x changes nothing.' : 'A negative to an odd power stays negative, so every term flips sign.',
        'What must be true about the powers?', C(kind === 'even' ? 'They are all even' : 'They are all odd', [kind === 'even' ? 'They are all odd' : 'They are all even', 'They add up to an even number']),
        { ref: 0, hint: kind === 'even' ? 'Even function: every power even. A plain number counts as power 0.' : 'Odd function: every power odd, and no plain number.' });
      var s2p = S('Pick n.', 'It has to match the other powers.', 'Which one works for n?', C(String(goodN), bad.map(String)), { ref: 1, hint: 'Pick the ' + kind + ' number.' });
      return { variant: v, question: 'Choose n so that f(x) = ' + expr + ' is ' + kind + '.', steps: [s1p, s2p], final: [FS(s2p)], data: { kind: kind, good: goodN } };
    }
    if (v === 'graph') {
      var gp;
      if (kind === 'even') gp = [[R.pick([1, -1]) * 0.25, 4], [R.pick([-2, -1, 1]), 2], [R.int(-2, 2), 0]];
      else if (kind === 'odd') gp = [[R.pick([1, -1]) * 0.5, 3], [R.pick([-3, -2, 2]), 1]];
      else gp = [[R.pick([1, -1]) * 0.5, 3], [R.pick([-3, -2, 2]), 1], [R.pick([-3, -2, 2, 3]), 0]];
      var gf = polyFn(gp);
      var mxv = 0; for (var xx = -3; xx <= 3; xx += 0.1) mxv = Math.max(mxv, Math.abs(gf(xx)));
      var gr = { x: [-3, 3], y: [-Math.ceil(mxv + 1), Math.ceil(mxv + 1)], xStep: 1, curves: [{ f: gf }] };
      var mirror = kind === 'even', spin = kind === 'odd';
      var sg1 = S('Imagine folding the picture along the y-axis.', 'If the left side lands right on the right side, it is a mirror image.', 'Does the left side match the right side?', YN(mirror), { hint: 'Compare a point on the left with the point the same distance on the right.' });
      var sg2 = S('Imagine spinning the picture halfway around the center (0, 0).', 'If it looks the same upside down, it has spin symmetry.', 'Does it look the same after a half spin?', YN(spin), { hint: 'A point (a, b) should match a point (' + M + 'a, ' + M + 'b).' });
      var sg3 = S('Put it together.', 'Mirror means even. Half spin means odd. Neither means neither.', 'So the function is:', C(KIND[kind], ['Even', 'Odd', 'Neither']), { ref: 4, hint: 'Use your last two answers.' });
      return { variant: v, question: 'Use the graph. Is this function even, odd or neither?', graph: gr, steps: [sg1, sg2, sg3], final: [FS(sg3)], data: { kind: kind, pairs: gp } };
    }
    var pairs = evenOddPoly(R, kind);
    var powers = pairs.map(function (t) { return t[1]; });
    var hasEven = powers.some(function (p) { return p % 2 === 0; }), hasOdd = powers.some(function (p) { return p % 2 === 1; });
    var realKind = hasEven && hasOdd ? 'neither' : hasEven ? 'even' : 'odd';
    var fstr = poly(pairs);
    var neg = pairs.map(function (t) { return [t[1] % 2 ? -t[0] : t[0], t[1]]; });
    var flipAll = pairs.map(function (t) { return [-t[0], t[1]]; });
    var flipFirst = pairs.map(function (t, i) { return [i === 0 ? -t[0] : t[0], t[1]]; });
    var flipEven = pairs.map(function (t) { return [t[1] % 2 ? t[0] : -t[0], t[1]]; });
    var steps = [];
    steps.push(S('Write down every power. A plain number counts as power 0.', 'Only the powers decide even or odd. The numbers in front don’t matter.',
      'What powers do you see?', powers.slice(), { hint: 'Look at the little number on each x. x alone is power 1. A plain number is power 0.' }));
    steps.push(S('Sort them into even and odd. 0 counts as even.', 'All even powers make an even function. All odd powers make an odd function.',
      'What kind of powers are they?', C(realKind === 'even' ? 'All even' : realKind === 'odd' ? 'All odd' : 'A mix of even and odd', ['All even', 'All odd', 'A mix of even and odd']),
      { ref: 0, hint: '0 is even. 1 is odd.' }));
    steps.push(S('Test it: put in ' + M + 'x. Even powers lose the minus sign. Odd powers keep it.', '(' + M + 'x)² = x², but (' + M + 'x)³ = ' + M + 'x³.',
      'What is f(' + M + 'x)?', C([poly(neg), polyFn(neg)], [[poly(pairs), polyFn(pairs)], [poly(flipAll), polyFn(flipAll)], [poly(flipFirst), polyFn(flipFirst)], [poly(flipEven), polyFn(flipEven)]]),
      { ref: 4, hint: 'Flip the sign only on the terms with odd powers.' }));
    steps.push(S('Compare f(' + M + 'x) with f(x) and with ' + M + 'f(x).', 'Same as f(x): even. Every sign flipped: odd. Anything else: neither.',
      'So f is:', C(KIND[realKind], ['Even', 'Odd', 'Neither']), { ref: 4, hint: 'Did nothing change, did every sign change, or only some?' }));
    return { variant: 'main', question: 'Is f(x) = ' + fstr + ' even, odd or neither?', steps: steps, final: [FS(steps[3])], data: { pairs: pairs, kind: realKind } };
  };

  // @@ZONES_END

  // ---------- public API ----------

  /* Make a problem for a topic. Same (id, seed, opts) always gives the same problem.
     opts: {main:true} forces the worked-example type, {variant:'name'} forces a variation. */
  function make(id, seed, opts) {
    var gen = GENS[id];
    if (!gen) return null;
    opts = opts || {};
    for (var attempt = 0; attempt < 60; attempt++) {
      var rand = LG.rng((seed >>> 0) + attempt * 7919 + 1);
      try {
        var p = gen(Rand(rand), opts);
        p.topic = id;
        p.seed = seed;
        p.opts = opts;
        p.calc = !!p.calc;
        p.graph = p.graph || null;
        p.solGraph = p.solGraph || null;
        p.steps.forEach(function (s, i) { s.key = (p.variant || 'main') + ':' + (s.ref != null ? 'r' + s.ref : 's' + i); });
        return p;
      } catch (e) {
        if (e && e.retry) continue;
        throw e;
      }
    }
    throw new Error('Generator ' + id + ' could not build a problem for seed ' + seed);
  }

  function has(id) { return !!GENS[id]; }
  function variants(id) { return (VARIANTS[id] || [['main', 1]]).map(function (v) { return v[0]; }); }

  var Generators = { make: make, has: has, variants: variants, ids: function () { return Object.keys(GENS); } };
  if (typeof module !== 'undefined' && module.exports) module.exports = Generators;
  else root.Generators = Generators;
})(this);
