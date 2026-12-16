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
    var a = R.pick([-1, 2, -2, 3, -3]);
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
      var cb = function (x) { var y = g(x); return y < 0 ? -Math.pow(-y, 1 / 3) : Math.pow(y, 1 / 3); };
      for (var x = lo; x <= hi; x += 0.05) mx = Math.max(mx, Math.abs(cb(x)));
      var sc = mx ? 8 / mx : 1;
      return { variant: v, question: 'For ' + fstr + ', does the graph bounce or cross at x = ' + N(roots[0]) + ' and at x = ' + N(roots[1]) + '?',
        steps: steps, final: finals,
        solGraph: { x: [Math.floor(lo), Math.ceil(hi)], y: [-10, 10], noYLabels: true, curves: [{ f: function (x) { return cb(x) * sc; } }],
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
      steps.push(S('Put ' + N(h) + ' into what is left, ' + fac(a) + ' / ' + fac(c) + ': ' + NP(h - a) + ' / ' + NP(h - c) + '.', 'This tells you how high up the hole is.',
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
      var mk = function (tr, br) { return ['f(x) = ' + fac(Math.min(tr[0], tr[1])) + fac(Math.max(tr[0], tr[1])) + ' / [' + fac(Math.min(br[0], br[1])) + fac(Math.max(br[0], br[1])) + ']',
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


  // =====================================================================
  // ZONE B: EXPONENTIALS AND SEQUENCES
  // =====================================================================

  function D(x) { return MK.fmtNum(x, 'dec'); }
  function NQ(x) { return MK.isInt(x) && x >= 0 ? N(x) : '(' + NF(x) + ')'; }
  function money0(a) { return '$' + MK.withCommas(String(a)); }
  function pw(b, e) { return Math.pow(b, e); }
  function terminates(x) { return Math.abs(x - Number(x.toFixed(6))) < 1e-12; }
  var NAMES = ['Jay', 'Mia', 'Leo', 'Ana', 'Sam', 'Kai', 'Zoe', 'Max', 'Ivy', 'Omar', 'Nia', 'Ben'];

  // ---------- 4.4 Growth and decay ----------
  var STORIES44 = [
    { kind: 'decay', money: true, f: 'V', r: [10, 30], a: function (R) { return R.int(150, 450) * 100; }, word: 'loses',
      q: function (a, p, t) { return 'A ' + money0(a) + ' car loses ' + p + '% of its value each year. Write the function and find its value after ' + t + ' years.'; },
      ask: 'What is it worth after the years given, in dollars?' },
    { kind: 'decay', money: true, f: 'V', r: [15, 40], a: function (R) { return R.int(6, 15) * 100; }, word: 'loses',
      q: function (a, p, t) { return 'A ' + money0(a) + ' phone loses ' + p + '% of its value each year. Write the function and find its value after ' + t + ' years.'; },
      ask: 'What is it worth, in dollars?' },
    { kind: 'growth', money: true, f: 'A', r: [2, 12], a: function (R) { return R.int(5, 100) * 100; }, word: 'grows',
      q: function (a, p, t) { return 'You put ' + money0(a) + ' in a savings account that grows ' + p + '% each year. Write the function and find the balance after ' + t + ' years.'; },
      ask: 'What is the balance, in dollars?' },
    { kind: 'growth', round: 0, f: 'P', r: [2, 10], a: function (R) { return R.int(20, 200) * 100; }, word: 'grows',
      q: function (a, p, t) { return 'A town of ' + MK.withCommas(String(a)) + ' people grows ' + p + '% each year. Write the function and find the population after ' + t + ' years.'; },
      ask: 'About how many people? Round to the nearest whole number.' },
    { kind: 'growth', round: 0, f: 'F', r: [5, 40], a: function (R) { return R.int(2, 50) * 100; }, word: 'gains', unit: 'months',
      q: function (a, p, t) { return 'A new account has ' + MK.withCommas(String(a)) + ' followers and gains ' + p + '% more each month. Write the function and find the followers after ' + t + ' months.'; },
      ask: 'About how many followers? Round to the nearest whole number.' },
    { kind: 'decay', round: 2, f: 'M', r: [10, 60], a: function (R) { return R.int(2, 10) * 50; }, word: 'removes', unit: 'hours',
      q: function (a, p, t) { return 'A patient takes ' + a + ' mg of medicine. The body removes ' + p + '% of it each hour. Write the function and find how much is left after ' + t + ' hours.'; },
      ask: 'How many mg are left? Round to 2 decimal places.' },
    { kind: 'decay', round: 0, f: 'T', r: [2, 15], a: function (R) { return R.int(10, 90) * 100; }, word: 'loses',
      q: function (a, p, t) { return 'A forest has ' + MK.withCommas(String(a)) + ' trees and loses ' + p + '% of them each year. Write the function and find how many are left after ' + t + ' years.'; },
      ask: 'About how many trees? Round to the nearest whole number.' }
  ];
  VARIANTS['4.4'] = [['main', 4], ['read', 1], ['choose', 1]];
  GENS['4.4'] = function (R, o) {
    var v = pickVariant(R, o, VARIANTS['4.4']);
    if (v === 'read') {
      var grow = R.chance(0.5), p = grow ? R.int(2, 60) : R.int(2, 60);
      var b = tidy((100 + (grow ? p : -p)) / 100);
      var a = R.int(2, 90) * 100;
      var fs = 'f(t) = ' + a + '(' + D(b) + ')ᵗ';
      var s1 = S('Compare b = ' + D(b) + ' with 1.', 'More than 1 means it gets bigger each time. Less than 1 means it shrinks.', 'Is it growth or decay?',
        C(grow ? 'Growth' : 'Decay', [grow ? 'Decay' : 'Growth']), { ref: 1, hint: 'Is ' + D(b) + ' bigger or smaller than 1?' });
      var s2 = S('Find how far b is from 1: ' + (grow ? D(b) + ' − 1' : '1 − ' + D(b)) + '.', 'That gap is the rate: the part gained or lost each time.', 'What is the rate as a decimal?', tidy(p / 100),
        { ref: 2, fmt: 'dec', hint: 'Subtract the smaller number from the bigger one.' });
      var s3 = S('Turn it into a percent: ' + D(p / 100) + ' × 100.', 'Percent means out of 100.', 'What percent does it ' + (grow ? 'grow' : 'decay') + ' each time?', p,
        { ref: 0, check: { percent: true }, hint: 'Move the decimal point two places right.' });
      return { variant: v, question: 'For ' + fs + ', is it growth or decay, and by what percent each time?', steps: [s1, s2, s3], final: [FS(s1), FS(s3)], data: { a: a, b: b, p: p, grow: grow } };
    }
    var st = R.pick(STORIES44);
    var P = R.int(st.r[0], st.r[1]);
    var t = R.int(2, st.unit === 'months' ? 6 : 8);
    var a0 = st.a(R);
    var r = tidy(P / 100);
    var b0 = tidy((100 + (st.kind === 'growth' ? P : -P)) / 100);
    var value = a0 * pw(b0, t);
    var fn = st.f + '(t) = ';
    var mk = function (base) { return [fn + a0 + '(' + D(base) + ')ᵗ', function (x) { return a0 * pw(base, x); }]; };
    var other = tidy((100 + (st.kind === 'growth' ? -P : P)) / 100);
    var steps = [];
    steps.push(S('Turn the percent into a decimal: ' + P + ' ÷ 100.', 'Percent means “out of 100”.', 'What is the rate as a decimal?', r,
      { ref: 0, fmt: 'dec', hint: 'Move the decimal point two places to the left.' }));
    steps.push(S('Is it growing or shrinking?', 'The word “' + st.word + '” tells you.', 'Which one?', C(st.kind === 'growth' ? 'Growth' : 'Decay', [st.kind === 'growth' ? 'Decay' : 'Growth']),
      { ref: 1, hint: 'Look for the word that says what happens each time.' }));
    steps.push(S(st.kind === 'growth' ? 'Find the growth factor: 1 + ' + D(r) + '.' : 'Find what is kept: 1 − ' + D(r) + '.',
      st.kind === 'growth' ? 'The 1 is what you already have. Add the part that is gained.' : 'The 1 is the whole thing. Take away the part that is lost.',
      'What is b?', b0, { ref: 2, fmt: 'dec', hint: st.kind === 'growth' ? 'Growth: b = 1 + rate.' : 'Decay: b = 1 − rate.' }));
    steps.push(S('Put it together: the start times b to the power t.', 'You multiply by ' + D(b0) + ' once per ' + (st.unit === 'months' ? 'month' : st.unit === 'hours' ? 'hour' : 'year') + '.',
      'Which function is right?', C(mk(b0), [mk(r), mk(other), [fn + a0 + ' − ' + D(b0) + 't', function (x) { return a0 - b0 * x; }], [fn + D(b0) + '(' + a0 + ')ᵗ', function (x) { return b0 * pw(a0, x); }]]),
      { ref: 3, hint: 'b is what you multiply by each time: ' + (st.kind === 'growth' ? '1 + rate.' : '1 − rate.') }));
    if (v === 'choose') {
      return { variant: v, question: st.q(a0, P, t).replace(/ and find .*$/, '.'), steps: steps.slice(0, 4), final: [FS(steps[3])], data: { a: a0, b: b0, t: t } };
    }
    var powV = pw(b0, t);
    var chain = t <= 4 ? a0 + ' × ' + Array(t + 1).join(D(b0) + ' × ').slice(0, -3) : a0 + ' × ' + D(b0) + sup(t);
    var check = st.money ? { money: true } : { round: st.round };
    var vf = st.money ? 'money' : { round: st.round, commas: true };
    steps.push(S('Put in t = ' + t + ': ' + chain + '.', terminates(powV) ? 'Do the power first: ' + D(b0) + sup(t) + ' = ' + D(powV) + '. Then multiply by ' + MK.withCommas(String(a0)) + '.' :
      'Do the power first, then multiply by ' + MK.withCommas(String(a0)) + '. Type it all into the calculator and don’t round in the middle.',
      st.ask.replace('after the years given', 'after ' + t + ' years'), value, { ref: 4, check: check, fmt: vf, hint: 'Work out ' + D(b0) + sup(t) + ' first, then multiply by the start amount. Round only at the very end.' }));
    return { variant: v, question: st.q(a0, P, t), calc: true, steps: steps, final: [FS(steps[3]), FS(steps[4])],
      solGraph: { x: [0, t + 2], y: [0, Math.ceil(Math.max(a0, a0 * pw(b0, t + 2)) * 1.15)], xStep: 1, curves: [{ f: function (x) { return a0 * pw(b0, x); }, from: 0 }],
        points: [{ x: 0, y: a0 }, { x: t, y: value }] },
      data: { a: a0, b: b0, t: t, P: P, kind: st.kind, value: value } };
  };

  // ---------- 4.2 Geometric sequences ----------
  VARIANTS['4.2'] = [['main', 4], ['later', 1.5]];
  GENS['4.2'] = function (R, o) {
    var v = pickVariant(R, o, VARIANTS['4.2']);
    var rr = R.pick([[2, 1], [3, 1], [4, 1], [5, 1], [1, 2], [1, 3]]);
    var rn = rr[0], rd = rr[1], r = rn / rd;
    var gap = R.pick([2, 3]);
    var i = R.int(2, 4), j = i + gap;
    var k = v === 'later' ? j + R.int(1, 3) : j;
    var a1;
    if (rd === 1) { a1 = R.int(1, 9) * (gap === 3 && R.chance(0.3) ? -1 : 1); }
    else { a1 = R.int(1, 5) * pw(rd, k - 1) * (gap === 3 && R.chance(0.3) ? -1 : 1); }
    var term = function (n) { return rd === 1 ? a1 * pw(rn, n - 1) : a1 / pw(rd, n - 1); };
    if (Math.abs(term(k)) > 200000 || Math.abs(a1) > 200000) retry();
    var ai = term(i), aj = term(j);
    var ratio = aj / ai;
    var rS = NF(r), rP = rd === 1 ? rS : '(' + rS + ')';
    var root = gap === 2 ? 'square root' : 'cube root';
    var steps = [];
    steps.push(S('Count the jumps from term ' + i + ' to term ' + j + ': ' + j + ' − ' + i + '.', 'Each jump is one multiply by r.', 'How many jumps?', gap,
      { ref: 0, hint: 'Subtract the term numbers.' }));
    steps.push(S('Divide the later term by the earlier one: ' + N(aj) + ' ÷ ' + NP(ai) + '.', 'This shows how much you multiplied by in total.', 'What do you get?', ratio,
      { ref: 1, fmt: 'frac', hint: 'Put a' + sub(j) + ' on top and a' + sub(i) + ' on the bottom. A fraction answer is fine.' }));
    steps.push(S(gap + ' jumps made ' + NF(ratio) + ', so r' + sup(gap) + ' = ' + NF(ratio) + '. Take the ' + root + '.',
      'What number times itself' + (gap === 3 ? ' three times' : '') + ' makes ' + NF(ratio) + '? ' + Array(gap + 1).join(rS + ' × ').slice(0, -3) + ' = ' + NF(ratio) + '.',
      'What is r?', r, { ref: 2, fmt: 'frac', hint: 'Try small numbers. Which number, used ' + gap + ' times, multiplies to ' + NF(ratio) + '?' }));
    steps.push(S('Go back from term ' + i + ' to term 1.', i + ' − 1 = ' + (i - 1) + ' jump' + (i - 1 > 1 ? 's' : '') + ' back.', 'How many jumps back?', i - 1,
      { ref: 3, hint: 'From term ' + i + ' down to term 1.' }));
    var back = pw(r, i - 1);
    steps.push(S('Going back means dividing: ' + N(ai) + ' ÷ ' + rP + sup(i - 1) + ' = ' + N(ai) + ' ÷ ' + NQ(back) + '.',
      'Dividing undoes multiplying.' + (rd > 1 ? ' Dividing by ' + NF(back) + ' is the same as multiplying by ' + N(1 / back) + '.' : ''),
      'What is a₁?', a1, { ref: 4, hint: 'Divide a' + sub(i) + ' by r' + (i - 1 > 1 ? sup(i - 1) : '') + '.' }));
    var form = function (A, B, plusForm) {
      if (plusForm) return 'aₙ = ' + N(A) + ' + ' + B + '(n − 1)';
      return 'aₙ = ' + N(A) + ' · ' + B;
    };
    var right = [form(a1, rP + 'ⁿ⁻¹'), function (n) { return a1 * pw(r, n - 1); }];
    var wrongs = [[form(a1, rP + 'ⁿ'), function (n) { return a1 * pw(r, n); }],
      [rd === 1 && a1 > 0 ? 'aₙ = ' + rS + ' · ' + a1 + 'ⁿ⁻¹' : null, function (n) { return r * pw(a1, n - 1); }],
      [form(a1, rS, true), function (n) { return a1 + r * (n - 1); }],
      [form(ai, rP + 'ⁿ⁻¹'), function (n) { return ai * pw(r, n - 1); }]];
    steps.push(S('Put them in the formula.', 'The power is n − 1 because term 1 has not been multiplied yet.', 'Which formula is right?', C(right, wrongs),
      { ref: 5, hint: 'Start with a₁, multiply by r, and use the power n − 1.' }));
    var q2 = 'A geometric sequence has a' + sub(i) + ' = ' + N(ai) + ' and a' + sub(j) + ' = ' + N(aj) + '.' + (gap === 2 ? ' All terms are positive.' : '');
    if (gap === 2 && (ai < 0 || aj < 0)) retry();
    if (v === 'later') {
      var ak = term(k);
      steps.push(S('Now find a' + sub(k) + ': a₁ · r' + sup(k - 1) + ' = ' + N(a1) + ' · ' + rP + sup(k - 1) + '.', 'Term ' + k + ' has been multiplied by r ' + (k - 1) + ' times.',
        'What is a' + sub(k) + '?', ak, { hint: 'Multiply a₁ by r, ' + (k - 1) + ' times in a row.' }));
      return { variant: v, question: q2 + ' Find a' + sub(k) + '.', steps: steps, final: [FS(steps[6])], data: { a1: a1, r: r, i: i, j: j, k: k, ai: ai, aj: aj } };
    }
    return { variant: v, question: q2 + ' Find r and a₁.', steps: steps, final: [FS(steps[2]), FS(steps[4])], data: { a1: a1, r: r, i: i, j: j, ai: ai, aj: aj } };
  };

  // ---------- 4.3 Linear vs. exponential ----------
  VARIANTS['4.3'] = [['main', 4], ['table', 1.5], ['linear', 1.5]];
  GENS['4.3'] = function (R, o) {
    var v = pickVariant(R, o, VARIANTS['4.3']);
    if (v === 'table') {
      var isLin = R.chance(0.5), ys;
      if (isLin) {
        var m = R.nz(-9, 9), c0 = R.int(-9, 20);
        ys = [0, 1, 2, 3].map(function (x) { return m * x + c0; });
        if (ys.indexOf(0) >= 0) retry();
      } else if (R.chance(0.7)) {
        var bb = R.pick([2, 3]), aa = R.int(1, 9) * R.sign();
        ys = [0, 1, 2, 3].map(function (x) { return aa * pw(bb, x); });
      } else {
        var mm = R.int(1, 4);
        ys = [8 * mm, 4 * mm, 2 * mm, mm];
      }
      var tbl = '[[tbl:x|0|1|2|3;y|' + ys.map(function (y) { return N(y); }).join('|') + ']]';
      var difs = [ys[1] - ys[0], ys[2] - ys[1], ys[3] - ys[2]];
      var rats = [ys[1] / ys[0], ys[2] / ys[1], ys[3] / ys[2]];
      var sameD = difs[0] === difs[1] && difs[1] === difs[2];
      var sameR = Math.abs(rats[0] - rats[1]) < 1e-12 && Math.abs(rats[1] - rats[2]) < 1e-12;
      if (sameD === sameR) retry();
      var st = [];
      st.push(S('Find the change from the first y to the second: ' + N(ys[1]) + ' − ' + NP(ys[0]) + '.', 'Linear means you add the same amount every step.', 'What is the change?', difs[0],
        { hint: 'Second y minus first y.' }));
      st.push(S('Check the other changes: ' + N(ys[2]) + ' − ' + NP(ys[1]) + ' and ' + N(ys[3]) + ' − ' + NP(ys[2]) + '.', 'If they all match, it is linear.', 'Are all the changes the same?', YN(sameD),
        { hint: 'Work out the other two changes and compare.' }));
      st.push(S('Now divide instead: ' + N(ys[1]) + ' ÷ ' + NP(ys[0]) + '.', 'Exponential means you multiply by the same amount every step.', 'What is the ratio?', rats[0],
        { fmt: 'frac', hint: 'Second y divided by first y. A fraction is fine.' }));
      st.push(S('Check the other ratios too.', 'If every ratio matches, it is exponential.', 'Are all the ratios the same?', YN(sameR), { hint: 'Divide each y by the one before it.' }));
      st.push(S('Decide.', 'Same change: linear. Same ratio: exponential.', 'Which is it?', C(sameD ? 'Linear' : 'Exponential', [sameD ? 'Exponential' : 'Linear']), { ref: 4, hint: 'Use your two yes/no answers.' }));
      return { variant: v, question: 'Is this table linear or exponential?\n' + tbl, steps: st, final: [FS(st[4])], data: { ys: ys } };
    }
    if (v === 'linear') {
      var sl = R.nz(-6, 6), ic = R.nz(-9, 9);
      var x1 = R.int(-3, 3), x2 = x1 + R.int(1, 4);
      var y1 = sl * x1 + ic, y2 = sl * x2 + ic;
      var mk = function (m, b) { return ['f(x) = ' + lin(m, b), function (x) { return m * x + b; }]; };
      var stl = [];
      stl.push(S('Subtract the y’s: ' + N(y2) + ' − ' + NP(y1) + '.', 'Linear means adding, so you compare by subtracting.', 'What is the change in y?', y2 - y1, { hint: 'Later y minus earlier y.' }));
      stl.push(S('Subtract the x’s in the same order: ' + N(x2) + ' − ' + NP(x1) + '.', 'Keep the same order on top and bottom.', 'What is the change in x?', x2 - x1, { hint: 'Later x minus earlier x.' }));
      stl.push(S('Divide: ' + N(y2 - y1) + ' ÷ ' + N(x2 - x1) + '.', 'That is the slope m: the amount added for each step in x.', 'What is the slope?', sl, { hint: 'Change in y over change in x.' }));
      stl.push(S('Find b. Put in the point (' + N(x1) + ', ' + N(y1) + '): ' + N(y1) + ' = ' + N(sl) + '(' + N(x1) + ') + b, so b = ' + N(y1) + ' − ' + NP(sl * x1) + '.',
        'b is where the line crosses the y-axis.', 'What is b?', ic, { hint: 'Subtract m times x from y.' }));
      stl.push(S('Put m and b into y = mx + b.', 'Check it with the other point: ' + N(sl) + '(' + N(x2) + ') ' + (ic < 0 ? '− ' + N(-ic) : '+ ' + N(ic)) + ' = ' + N(y2) + '.',
        'Which function is right?', C(mk(sl, ic), [mk(ic, sl), mk(sl, -ic), mk(-sl, ic), mk(sl, y1)]), { hint: 'Slope goes in front of x. b is the number on its own.' }));
      return { variant: v, question: 'Write the linear function through (' + N(x1) + ', ' + N(y1) + ') and (' + N(x2) + ', ' + N(y2) + ').', steps: stl, final: [FS(stl[4])],
        data: { pts: [[x1, y1], [x2, y2]] } };
    }
    var bb2 = R.pick([[2, 1], [3, 1], [4, 1], [1, 2], [1, 3]]);
    var bn = bb2[0], bd = bb2[1], b = bn / bd;
    var gap = R.int(1, 3), xa = R.int(1, 3), xb = xa + gap;
    var a = bd === 1 ? R.int(1, 12) : R.int(1, 4) * pw(bd, xb);
    var yv = function (x) { return bd === 1 ? a * pw(bn, x) : a / pw(bd, x); };
    var ya = yv(xa), yb = yv(xb);
    if (yb > 100000 || ya > 100000 || a > 100000) retry();
    var ratio = yb / ya;
    var bS = NF(b);
    var mkE = function (A, B) { return ['f(x) = ' + N(A) + '(' + NF(B) + ')ˣ', function (x) { return A * pw(B, x); }]; };
    var st2 = [];
    st2.push(S('Find how far apart the x’s are: ' + xb + ' − ' + xa + '.', 'This is how many times you multiplied by b.', 'How many jumps?', gap, { ref: 0, hint: 'Subtract the x values.' }));
    st2.push(S('Divide the y’s, later one on top: ' + N(yb) + ' ÷ ' + N(ya) + '.', 'Exponential means multiplying, so you compare by dividing.', 'What do you get?', ratio,
      { ref: 1, fmt: 'frac', hint: 'Put ' + N(yb) + ' on top. A fraction answer is fine.' }));
    st2.push(S(gap === 1 ? 'One jump made ' + NF(ratio) + ', so b = ' + NF(ratio) + '.' : gap + ' jumps made ' + NF(ratio) + ', so b' + sup(gap) + ' = ' + NF(ratio) + '. Take the ' + (gap === 2 ? 'square' : 'cube') + ' root.',
      gap === 1 ? 'With one jump, the ratio is the base itself.' : Array(gap + 1).join(bS + ' × ').slice(0, -3) + ' = ' + NF(ratio) + '. The base b is always positive.',
      'What is b?', b, { ref: 2, fmt: 'frac', hint: gap === 1 ? 'One jump: b is the ratio.' : 'Which positive number, multiplied ' + gap + ' times, gives ' + NF(ratio) + '?' }));
    var bp = pw(b, xa);
    st2.push(S('Go back ' + xa + ' step' + (xa > 1 ? 's' : '') + ' from x = ' + xa + ' to x = 0: ' + N(ya) + ' ÷ ' + NQ(bp) + (bd > 1 ? ' = ' + N(ya) + ' × ' + N(1 / bp) : '') + '.',
      'a is the value when x = 0.' + (bd > 1 ? ' Dividing by ' + NF(bp) + ' is the same as multiplying by ' + N(1 / bp) + '.' : ''), 'What is a?', a,
      { ref: 3, hint: 'Divide ' + N(ya) + ' by b' + (xa > 1 ? sup(xa) : '') + '.' }));
    st2.push(S('Put a and b into a·bˣ.', 'Check it: ' + N(a) + ' × ' + NQ(bp) + ' = ' + N(ya) + '. It works.', 'Which function is right?',
      C(mkE(a, b), [mkE(ya, b), mkE(a, 1 / b), gap > 1 ? mkE(a, ratio) : mkE(yb, b), mkE(b, a)]), { ref: 4, hint: 'a is the start (x = 0). b is what you multiply by each step.' }));
    var gy = Math.max(a, ya, yb);
    return { variant: 'main', question: 'Write an exponential function through (' + xa + ', ' + N(ya) + ') and (' + xb + ', ' + N(yb) + ').', steps: st2, final: [FS(st2[4])],
      solGraph: { x: [-1, xb + 1], y: [0, Math.ceil(gy * 1.15)], xStep: 1, curves: [{ f: function (x) { return a * pw(b, x); } }],
        points: [{ x: 0, y: a, label: '(0, ' + N(a) + ')' }, { x: xa, y: ya, label: '(' + xa + ', ' + N(ya) + ')' }, { x: xb, y: yb, label: '(' + xb + ', ' + N(yb) + ')' }] },
      data: { a: a, b: b, pts: [[xa, ya], [xb, yb]] } };
  };

  // ---------- 4.5 Graphing exponentials ----------
  VARIANTS['4.5'] = [['main', 4], ['match', 1.5]];
  GENS['4.5'] = function (R, o) {
    var v = pickVariant(R, o, VARIANTS['4.5']);
    var base = R.pick([[2, 1], [3, 1], [4, 1], [1, 2], [1, 3]]);
    var bn = base[0], bd = base[1], b = bn / bd, grows = bn > bd;
    var a = R.pick([1, -1]), h = R.int(-3, 3), k = R.int(-8, 8);
    var bS = bd === 1 ? String(bn) : '(' + bn + '/' + bd + ')';
    var expo = function (hh) { return sup('x' + (hh > 0 ? '−' + hh : hh < 0 ? '+' + (-hh) : '')); };
    var gtxt = function (A, B, H, K) {
      var bs = B[1] === 1 ? String(B[0]) : '(' + B[0] + '/' + B[1] + ')';
      return 'g(x) = ' + (A < 0 ? M : '') + bs + expo(H) + tail(K);
    };
    var gfn = function (A, B, H, K) { return function (x) { return A * pw(B[0] / B[1], x - H) + K; }; };
    var g = gfn(a, base, h, k);
    var gs = gtxt(a, base, h, k);
    var inf = function (up) { return up ? '∞' : M + '∞'; };
    // limits
    var leftLim = grows ? N(k) : inf(a > 0);
    var rightLim = grows ? inf(a > 0) : N(k);
    var e0 = -h;
    var pv = e0 >= 0 ? pw(bn, e0) / pw(bd, e0) : pw(bd, -e0) / pw(bn, -e0);
    var yint = a * pv + k;
    var spec = { x: [h - 5, h + 5], y: [k - 10, k + 10], xStep: 1, yStep: 2, curves: [{ f: g, draw: true, slow: true }], hlines: [{ y: k, label: 'y = ' + N(k) }] };
    if (v === 'match') {
      spec.points = [{ x: h, y: a + k, label: '(' + N(h) + ', ' + N(a + k) + ')' }];
      var right = [gs, g];
      var wrongs = [];
      if (k !== 0) wrongs.push([gtxt(a, base, h, -k), gfn(a, base, h, -k)]);
      if (h !== 0) wrongs.push([gtxt(a, base, -h, k), gfn(a, base, -h, k)]);
      wrongs.push([gtxt(-a, base, h, k), gfn(-a, base, h, k)]);
      wrongs.push([gtxt(a, [bd, bn], h, k), gfn(a, [bd, bn], h, k)]);
      var rises = (a > 0) === grows;
      var st = [];
      st.push(S('Find the dashed flat line. The curve gets close to it but never touches it.', 'That line is the asymptote. It comes from the number added at the end.', 'The asymptote is y = ?', k,
        { ref: 0, hint: 'Read the height of the dashed line.' }));
      st.push(S('Is the curve above or below the dashed line?', 'A plain exponential stays above its asymptote. A minus in front flips it below.', 'What does that tell you?',
        C(a > 0 ? 'Above, so there is no minus in front' : 'Below, so there is a minus in front', [a > 0 ? 'Below, so there is a minus in front' : 'Above, so there is no minus in front']), { ref: 2, hint: 'Look at which side of the dashed line the curve lives on.' }));
      st.push(S('Read the curve left to right.', 'Bases bigger than 1 grow. Bases between 0 and 1 shrink. A minus in front swaps that.', 'Does it rise or fall going right?', C(rises ? 'Rises' : 'Falls', [rises ? 'Falls' : 'Rises']),
        { hint: 'Follow the curve from left to right.' }));
      st.push(S('The marked point is where the power is 0, so x − h = 0 there.', 'Any base to the power 0 is 1, so that point sits 1 away from the asymptote.', 'The marked point is at x = ?', h,
        { hint: 'Read the x value of the marked dot.' }));
      st.push(S('Put it all together.', 'Check the floor or ceiling, the minus sign, the base and the slide.', 'Which function matches the graph?', C(right, wrongs), { hint: 'The number at the end is the asymptote. The x shift is the opposite of the sign inside.' }));
      return { variant: v, question: 'Which function matches this graph?', graph: spec, steps: st, final: [FS(st[4])], data: { a: a, b: b, h: h, k: k } };
    }
    var steps = [];
    steps.push(S(k === 0 ? 'Look for a number added at the end. There isn’t one, so it is 0.' : 'Find the number added at the end.',
      (a > 0 ? bS + ' to any power is always above 0.' : 'With the minus in front, the curve is always below its line. The floor becomes a ceiling.') + ' The number at the end' + (k ? ', ' + N(k) + ',' : '') + ' puts that line at y = ' + N(k) + '.',
      'The asymptote is y = ?', k, { ref: 0, hint: 'It’s the number on its own at the end, sign included.' }));
    steps.push(S('Find the domain, which means which x’s you can use.', 'You can raise a positive base to any power at all.', 'What is the domain?',
      C('All real numbers', ['x > ' + N(k), 'x > 0', 'x > ' + N(h), 'x ≥ ' + N(h)]), { ref: 1, hint: 'Is there any x you are not allowed to put in?' }));
    steps.push(S('Find the range, which means which y’s come out.', a > 0 ? 'The graph stays above the floor and never touches it.' : 'The graph stays below the ceiling and never touches it.',
      'What is the range?', C(a > 0 ? 'y > ' + N(k) : 'y < ' + N(k), ['y > ' + N(k), 'y ≥ ' + N(k), 'y < ' + N(k), 'All real numbers']), { ref: 2, hint: a > 0 ? 'Above the asymptote, but never equal to it.' : 'Below the asymptote, but never equal to it.' }));
    steps.push(S('Go far left, x → ' + M + '∞.', grows ? bS + ' to a huge negative power is almost 0, so only the ' + N(k) + ' is left.' :
      bS + ' to a huge negative power is huge, like ' + bd + ' to a huge positive power.' + (a < 0 ? ' The minus in front sends it down.' : ''),
      'As x → ' + M + '∞, g(x) → ?', C(leftLim, ['∞', M + '∞', N(k), '0']), { ref: 3, hint: 'Picture the graph far to the left. Does it flatten out or run away?' }));
    steps.push(S('Go far right, x → ∞.', grows ? 'Multiplying by ' + bn + ' over and over never stops.' + (a < 0 ? ' The minus sends it down.' : '') : 'Multiplying by ' + bS + ' over and over shrinks it toward 0, so only the ' + N(k) + ' is left.',
      'As x → ∞, g(x) → ?', C(rightLim, ['∞', M + '∞', N(k), '0']), { ref: 4, hint: 'Picture the graph far to the right.' }));
    var powTxt = (a < 0 ? M : '') + bS + sup(N(e0));
    steps.push(S('Put in x = 0: ' + powTxt + tail(k) + '.', 'The y-intercept is always at x = 0.' + (e0 < 0 ? ' A negative power flips the base: ' + bS + sup(N(e0)) + ' = ' + NF(pv) + '.' : e0 === 0 ? ' Anything to the power 0 is 1.' : ''),
      'What is the y-intercept?', yint, { ref: 5, fmt: 'frac', hint: 'Work out the power first, then add the number at the end.' }));
    return { variant: 'main', question: 'For ' + gs + ', find the asymptote, domain, range, both limits and the y-intercept.', steps: steps,
      final: [FS(steps[0]), FS(steps[2]), FS(steps[5])], solGraph: spec, data: { a: a, b: b, h: h, k: k } };
  };

  // ---------- 4.6 Compound interest and e ----------
  var NAME46 = { 1: 'annually', 2: 'twice a year', 4: 'quarterly', 12: 'monthly', 52: 'weekly', 365: 'daily' };
  var NOUN46 = { 1: 'annual', 2: 'twice-a-year', 4: 'quarterly', 12: 'monthly', 52: 'weekly', 365: 'daily' };
  var WHY46 = { 1: 'Once a year.', 2: 'Twice a year.', 4: 'Four quarters in a year.', 12: 'Twelve months in a year.', 52: 'Weeks in a year.', 365: 'Days in a year.' };
  VARIANTS['4.6'] = [['main', 4], ['formula', 1.5], ['compare', 1.5]];
  GENS['4.6'] = function (R, o) {
    var v = pickVariant(R, o, VARIANTS['4.6']);
    var P = R.int(5, 500) * 100, rate = R.int(6, 48) / 4, t = R.int(1, 30);
    var r = tidy(rate / 100);
    var rS = D(r), rateS = D(rate) + '%';
    var Ad = function (n, rr) { return P * pw(1 + (rr == null ? r : rr) / n, n * t); };
    var Ac = function (rr) { return P * Math.exp((rr == null ? r : rr) * t); };
    var Pp = String(P);
    var MONEY = { check: { money: true }, fmt: 'money' };
    var yrs = t + ' year' + (t > 1 ? 's' : '');
    if (v === 'formula') {
      var cont = R.chance(0.5), n = R.pick([2, 4, 12, 52, 365]);
      var A = cont ? Ac() : Ad(n);
      var s1 = S('Look for the signal word: “' + (cont ? 'continuously' : NAME46[n]) + '”.', cont ? '“Continuously” is the signal word for e.' : 'Interest added a set number of times a year uses n.',
        'Which formula fits?', C(cont ? 'A = Pe^(rt)' : 'A = P(1 + r/n)^(nt)', [cont ? 'A = P(1 + r/n)^(nt)' : 'A = Pe^(rt)', 'A = P + Prt']), { ref: 5, hint: 'Continuously means e. A number of times per year means n.' });
      var val = function (x) { return function () { return x; }; };
      var right = cont ? [Pp + 'e^(' + rS + ' × ' + t + ')', val(A)] : [Pp + '(1 + ' + rS + '/' + n + ')^(' + n + ' × ' + t + ')', val(A)];
      var wrongs = cont ? [[Pp + 'e^(' + D(rate) + ' × ' + t + ')', val(P * Math.exp(rate * t))], [Pp + 'e^(' + rS + ')', val(P * Math.exp(r))], [Pp + '(1 + ' + rS + ')^(' + t + ')', val(P * pw(1 + r, t))]] :
        [[Pp + '(1 + ' + D(rate) + '/' + n + ')^(' + n + ' × ' + t + ')', val(P * pw(1 + rate / n, n * t))], [Pp + '(1 + ' + rS + '/' + n + ')^(' + t + ')', val(P * pw(1 + r / n, t))],
          [Pp + 'e^(' + rS + ' × ' + t + ')', val(Ac())]];
      var s2 = S('Put in the numbers: P = ' + Pp + ', r = ' + rS + (cont ? '' : ', n = ' + n) + ', t = ' + t + '.', 'The rate must be a decimal, and the power must be ' + (cont ? 'r times t.' : 'n times t.'),
        'Which one is set up right?', C(right, wrongs), { hint: 'Check three things: r is a decimal, the power uses t, and ' + (cont ? 'e is the base.' : 'n is in two places.') });
      var s3 = S('Type it all at once into the calculator.', 'Don’t round in the middle, or the final answer will be off.', 'What is the total, to the nearest cent?', A,
        { ref: 3, check: MONEY.check, fmt: 'money', hint: 'Use brackets around the power when you type it.' });
      return { variant: v, question: 'You put ' + money0(P) + ' in an account at ' + rateS + ' compounded ' + (cont ? 'continuously' : NAME46[n]) + ' for ' + yrs + '. Set up the formula and find the total.',
        calc: true, steps: [s1, s2, s3], final: [FS(s2), FS(s3)], data: { P: P, r: r, t: t, n: cont ? 0 : n, A: A } };
    }
    if (v === 'compare') {
      var r2 = tidy(R.int(6, 48) / 4 / 100);
      var n1 = R.pick([1, 2, 4, 12]), contB = R.chance(0.5), n2 = R.pick([4, 12, 52, 365]);
      var A1 = Ad(n1), A2 = contB ? Ac(r2) : Ad(n2, r2);
      if (Math.abs(A1 - A2) < 1 || r2 === r) retry();
      var sa = S('Account A: ' + Pp + '(1 + ' + rS + '/' + n1 + ')^(' + n1 + ' × ' + t + ').', 'Compounded ' + NAME46[n1] + ' means n = ' + n1 + '.', 'What is Account A’s total, to the nearest cent?', A1,
        { ref: 3, check: MONEY.check, fmt: 'money', hint: 'Type the whole thing in one go.' });
      var sb = S('Account B: ' + (contB ? Pp + 'e^(' + D(r2) + ' × ' + t + ')' : Pp + '(1 + ' + D(r2) + '/' + n2 + ')^(' + n2 + ' × ' + t + ')') + '.',
        contB ? 'Continuously means use e.' : 'Compounded ' + NAME46[n2] + ' means n = ' + n2 + '.', 'What is Account B’s total, to the nearest cent?', A2,
        { ref: contB ? 5 : 4, check: MONEY.check, fmt: 'money', hint: 'Type the whole thing in one go.' });
      var sc = S('Compare the two totals.', 'A higher rate can beat compounding more often, so you have to check.', 'Which account ends with more money?', C(A1 > A2 ? 'Account A' : 'Account B', [A1 > A2 ? 'Account B' : 'Account A']),
        { ref: 6, hint: 'Which total is bigger?' });
      return { variant: v, question: 'You have ' + money0(P) + ' for ' + yrs + '. Account A pays ' + rateS + ' compounded ' + NAME46[n1] + '. Account B pays ' + D(r2 * 100) + '% compounded ' + (contB ? 'continuously' : NAME46[n2]) + '. Which ends with more?',
        calc: true, steps: [sa, sb, sc], final: [FS(sa), FS(sb), FS(sc)], data: { P: P, t: t, A1: A1, A2: A2, r: r, r2: r2, n1: n1, n2: contB ? 0 : n2 } };
    }
    var ns = R.shuffle([1, 2, 4, 12, 52, 365]).slice(0, 2).sort(function (x, y) { return y - x; });
    var na = ns[0], nb = ns[1];
    var steps = [];
    steps.push(S('Turn ' + rateS + ' into a decimal: ' + D(rate) + ' ÷ 100.', 'Formulas use decimals, not percents.', 'What is r?', r, { ref: 0, fmt: 'dec', hint: 'Move the decimal point two places left.' }));
    steps.push(S('For ' + NOUN46[na] + ' compounding, find n.', 'n is how many times a year interest is added. ' + WHY46[na], 'What is n?', na, { ref: 1, hint: 'How many times a year does “' + NAME46[na] + '” happen?' }));
    steps.push(S('Find the power: n × t = ' + na + ' × ' + t + '.', 'That is how many times interest gets added in all.', 'What is the power?', na * t, { ref: 2, hint: 'Multiply n by the number of years.' }));
    steps.push(S('Type it all at once: ' + Pp + '(1 + ' + rS + '/' + na + ')^(' + (na * t) + ').', 'Don’t round in the middle, or the final answer will be off.',
      'What is the ' + NOUN46[na] + ' total, to the nearest cent?', Ad(na), { ref: 3, check: MONEY.check, fmt: 'money', hint: 'Use brackets: first 1 + r/n, then the power.' }));
    steps.push(S('For ' + NOUN46[nb] + ' compounding, use n = ' + nb + ': ' + Pp + '(1 + ' + rS + '/' + nb + ')^(' + (nb * t) + ').', nb + ' × ' + t + ' = ' + (nb * t) + '.',
      'What is the ' + NOUN46[nb] + ' total, to the nearest cent?', Ad(nb), { ref: 4, check: MONEY.check, fmt: 'money', hint: 'Same formula with the new n.' }));
    steps.push(S('For continuous, use Peʳᵗ: ' + Pp + ' × e^(' + rS + ' × ' + t + ').', '“Continuously” is the signal word for e.',
      'What is the continuous total, to the nearest cent?', Ac(), { ref: 5, check: MONEY.check, fmt: 'money', hint: 'Use the e key: e to the power r times t, then times P.' }));
    steps.push(S('Compare all three.', 'More often means a little more money.', 'Which one pays the most?', C('Continuous', [cap(NAME46[na]), cap(NAME46[nb])]), { ref: 6, hint: 'Look at your three totals.' }));
    return { variant: 'main', question: 'You put in ' + money0(P) + ' at ' + rateS + ' for ' + yrs + '. Find the total compounded ' + NAME46[na] + ', ' + NAME46[nb] + ' and continuously.',
      calc: true, steps: steps, final: [FS(steps[3], 'Compounded ' + NAME46[na] + ', to the nearest cent?'), FS(steps[4], 'Compounded ' + NAME46[nb] + ', to the nearest cent?'), FS(steps[5], 'Compounded continuously, to the nearest cent?')],
      data: { P: P, r: r, t: t, na: na, nb: nb } };
  };

  // ---------- 4.7 Building exponential models ----------
  var STORIES47 = {
    half: [{ s: 'A medicine has a half-life of K hours.', unit: 'hours', thing: 'mg', left: true }, { s: 'An element has a half-life of K days.', unit: 'days', thing: 'g', left: true }],
    double: [{ s: 'A bacteria colony doubles every K hours.', unit: 'hours', thing: 'bacteria' }, { s: 'An investment doubles every K years.', unit: 'years', thing: 'dollars' }],
    triple: [{ s: 'A video’s views triple every K days.', unit: 'days', thing: 'views' }, { s: 'A rumor spreads so the number who know triples every K hours.', unit: 'hours', thing: 'people' }],
    pdecay: [{ s: 'An element decays P% every K days.', unit: 'days', thing: 'g', left: true }, { s: 'A lake loses P% of its fish every K years.', unit: 'years', thing: 'fish', left: true }],
    pgrow: [{ s: 'A town grows P% every K years.', unit: 'years', thing: 'people' }, { s: 'A plant colony grows P% every K weeks.', unit: 'weeks', thing: 'plants' }]
  };
  VARIANTS['4.7'] = [['main', 1]];
  GENS['4.7'] = function (R, o) {
    var kind = R.pick(['half', 'double', 'triple', 'pdecay', 'pdecay', 'pgrow']);
    var p = kind === 'pdecay' ? R.pick([10, 20, 25, 30, 40]) : kind === 'pgrow' ? R.pick([10, 20, 25, 50]) : 0;
    var num, den;
    if (kind === 'half') { num = 1; den = 2; }
    else if (kind === 'double') { num = 2; den = 1; }
    else if (kind === 'triple') { num = 3; den = 1; }
    else { num = kind === 'pdecay' ? 100 - p : 100 + p; den = 100; var g = gcd(num, den); num /= g; den /= g; }
    var b = num / den;
    var k = R.pick([2, 3, 4, 5, 6, 8, 10, 12]);
    var c = R.int(2, 3), T = c * k;
    var m = den === 1 ? R.int(10, 300) : R.int(1, 9);
    var Sv = m * pw(den, c), L = m * pw(num, c);
    if (Sv > 20000 || L > 200000 || Sv < 8) retry();
    var story = R.pick(STORIES47[kind]);
    var st = story.s.replace('K', k).replace('P', p);
    var bText = kind === 'half' ? '1/2' : D(b);
    var later = R.chance(0.5);
    var mult = pw(b, c);
    var fx = function (A, base, ex) { return 'f(t) = ' + N(A, 'plain') + '(' + base + ')^(' + ex + ')'; };
    var right = [fx(Sv, bText, 't/' + k), function (t) { return Sv * pw(b, t / k); }];
    var wrongs = [[fx(Sv, bText, k + 't'), function (t) { return Sv * pw(b, k * t); }],
      later ? [fx(L, bText, 't/' + k), function (t) { return L * pw(b, t / k); }] : [fx(Sv, bText, 't'), function (t) { return Sv * pw(b, t); }]];
    if (kind === 'pdecay' || kind === 'pgrow') wrongs.push([fx(Sv, D(p / 100), 't/' + k), function (t) { return Sv * pw(p / 100, t / k); }]);
    else if (kind === 'half') wrongs.push([fx(Sv, '2', 't/' + k), function (t) { return Sv * pw(2, t / k); }]);
    else wrongs.push([fx(Sv, bText, 't/' + T), function (t) { return Sv * pw(b, t / T); }]);
    var steps = [];
    var bWhy = { half: 'Half-life means it gets cut in half each time. Multiplying by 1/2 does that.', double: 'Doubling means times 2 each time.', triple: 'Tripling means times 3 each time.',
      pdecay: 'Losing ' + p + '% means keeping ' + (100 - p) + '%.', pgrow: 'Growing ' + p + '% means you have 100% + ' + p + '%.' }[kind];
    var bDo = kind === 'pdecay' ? 'Find what is kept: 1 − ' + D(p / 100) + '.' : kind === 'pgrow' ? 'Find the growth factor: 1 + ' + D(p / 100) + '.' : 'Find what it is multiplied by each time.';
    steps.push(S(bDo, bWhy, 'What is b?', b, { ref: 0, fmt: 'dec', hint: kind === 'pdecay' ? '1 minus the rate as a decimal.' : kind === 'pgrow' ? '1 plus the rate as a decimal.' : 'What number do you multiply by once per change?' }));
    steps.push(S('Count the changes in ' + T + ' ' + story.unit + ': ' + T + ' ÷ ' + k + '.', 'Each change takes ' + k + ' ' + story.unit + '.', 'How many changes?', c, { ref: 1, hint: 'Divide the total time by the time for one change.' }));
    steps.push(S('Find the total multiplier: ' + (c === 1 ? D(b) + ' once.' : Array(c + 1).join(D(b) + ' × ').slice(0, -3) + '.'), 'It got multiplied by ' + D(b) + ' ' + (c === 1 ? 'once' : c === 2 ? 'twice' : 'three times') + '.',
      'What is ' + D(b) + (c > 1 ? sup(c) : '') + '?', mult, { ref: 2, fmt: 'dec', hint: 'Multiply ' + D(b) + ' by itself ' + c + ' time' + (c > 1 ? 's' : '') + '.' }));
    var final;
    var thing = story.thing;
    if (later) {
      steps.push(S('Undo it to find the start: ' + N(L) + ' ÷ ' + D(mult) + '.', 'start × ' + D(mult) + ' = ' + N(L) + ', so divide to go back.', 'How much at the start?', Sv,
        { ref: 3, hint: 'The later amount is the start times the multiplier. Divide to go back.' }));
      steps.push(S('Build the function. The power is t ÷ ' + k + '.', 'At t = ' + k + ' the power is 1, which is one change. That’s what you want.', 'Which function is right?', C(right, wrongs),
        { ref: 4, hint: 'Use the START amount, the b you found, and t/' + k + ' as the power.' }));
      final = [FS(steps[4])];
    } else {
      steps.push(S('Multiply the start by it: ' + N(Sv) + ' × ' + D(mult) + '.', 'Each change multiplies by ' + D(b) + ', and there were ' + c + '.', 'How much after ' + T + ' ' + story.unit + '?', L,
        { hint: 'Start amount times the total multiplier.' }));
      steps.push(S('Build the function. The power is t ÷ ' + k + '.', 'At t = ' + k + ' the power is 1, which is one change. That’s what you want.', 'Which function is right?', C(right, wrongs),
        { ref: 4, hint: 'Start amount, then b, then t/' + k + ' as the power.' }));
      final = [FS(steps[4]), FS(steps[3])];
    }
    var q2 = later ? st + ' After ' + T + ' ' + story.unit + ', there ' + (L === 1 ? 'is' : 'are') + ' ' + MK.withCommas(String(L)) + ' ' + thing + (story.left ? ' left' : '') + '. Write the function.' :
      st + ' It starts with ' + MK.withCommas(String(Sv)) + ' ' + thing + '. Write the function and find the amount after ' + T + ' ' + story.unit + '.';
    return { variant: later ? 'main' : 'main', question: q2, steps: steps, final: final, data: { S: Sv, L: L, b: b, k: k, T: T, later: later } };
  };

  // ---------- 4.1 Arithmetic sequences ----------
  VARIANTS['4.1'] = [['main', 4], ['later', 1.5], ['kind', 1.5]];
  GENS['4.1'] = function (R, o) {
    var v = pickVariant(R, o, VARIANTS['4.1']);
    if (v === 'kind') {
      var kind = R.pick(['arith', 'geo', 'neither']), ts;
      if (kind === 'arith') { var a0 = R.nz(-20, 20), dd = R.nz(-9, 9); ts = [0, 1, 2, 3, 4].map(function (n) { return a0 + dd * n; }); }
      else if (kind === 'geo') { var g0 = R.int(1, 5) * R.sign(), rr = R.pick([2, 3, -2]); ts = [0, 1, 2, 3, 4].map(function (n) { return g0 * pw(rr, n); }); }
      else if (R.chance(0.5)) { var cc = R.int(-3, 5); ts = [1, 2, 3, 4, 5].map(function (n) { return n * n + cc; }); }
      else { var s0 = R.int(1, 10); ts = [s0, s0 + 1, s0 + 3, s0 + 6, s0 + 10]; }
      if (ts.indexOf(0) >= 0) retry();
      var dif = ts.slice(1).map(function (x, i) { return x - ts[i]; });
      var rat = ts.slice(1).map(function (x, i) { return x / ts[i]; });
      var sameD = dif.every(function (x) { return x === dif[0]; });
      var sameR = rat.every(function (x) { return Math.abs(x - rat[0]) < 1e-12; });
      var real = sameD ? 'Arithmetic' : sameR ? 'Geometric' : 'Neither';
      if (sameD && sameR) retry();
      var lst = ts.map(function (x) { return N(x); }).join(', ');
      var stk = [];
      stk.push(S('Subtract the first term from the second: ' + N(ts[1]) + ' − ' + NP(ts[0]) + '.', 'Arithmetic means adding the same number each time.', 'What is the difference?', dif[0], { hint: 'Second term minus first term.' }));
      stk.push(S('Check the other gaps between terms next to each other.', 'If every gap is the same, it is arithmetic.', 'Are all the differences the same?', YN(sameD), { hint: 'Subtract each term from the next one.' }));
      stk.push(S('Divide the second term by the first: ' + N(ts[1]) + ' ÷ ' + NP(ts[0]) + '.', 'Geometric means multiplying by the same number each time.', 'What is the ratio?', rat[0], { fmt: 'frac', hint: 'Second term divided by first term. A fraction is fine.' }));
      stk.push(S('Check the other ratios.', 'If every ratio is the same, it is geometric.', 'Are all the ratios the same?', YN(sameR), { hint: 'Divide each term by the one before it.' }));
      stk.push(S('Decide.', 'Same difference: arithmetic. Same ratio: geometric. Neither: neither.', 'What kind of sequence is it?', C(real, ['Arithmetic', 'Geometric', 'Neither']), { hint: 'Use your two yes/no answers.' }));
      return { variant: v, question: 'Is ' + lst + ', … arithmetic, geometric or neither?', steps: stk, final: [FS(stk[4])], data: { ts: ts } };
    }
    var d = R.nz(-12, 12), gap = R.int(2, 7), i = R.int(2, 5), j = i + gap, a1 = R.nz(-50, 50);
    var term = function (n) { return a1 + d * (n - 1); };
    var ai = term(i), aj = term(j);
    var steps = [];
    steps.push(S('Count the jumps from term ' + i + ' to term ' + j + ': ' + j + ' − ' + i + '.', 'Each jump adds d once.', 'How many jumps?', gap, { ref: 0, hint: 'Subtract the term numbers, not the values.' }));
    steps.push(S('Find the total change: ' + N(aj) + ' − ' + NP(ai) + (ai < 0 ? ' = ' + N(aj) + ' + ' + N(-ai) : '') + '.', 'Later minus earlier.' + (ai < 0 ? ' Minus a negative becomes plus.' : ''),
      'What is the total change?', aj - ai, { ref: 1, hint: 'Later term minus earlier term. Watch the signs.' }));
    steps.push(S('Split it evenly: ' + N(aj - ai) + ' ÷ ' + gap + '.', gap + ' equal jumps made ' + N(aj - ai) + '.', 'What is d?', d, { ref: 2, hint: 'Divide the total change by the number of jumps.' }));
    var back = i - 1;
    var chain;
    if (back <= 3) chain = N(ai) + Array(back + 1).join(d > 0 ? ' − ' + N(d) : ' + ' + N(-d));
    else chain = N(ai) + ' − ' + back + ' × ' + NP(d);
    steps.push(S('Go back ' + back + ' jump' + (back > 1 ? 's' : '') + ' from term ' + i + ' to term 1: ' + chain + '.', 'Going back means subtracting d.' + (d < 0 ? ' Subtracting a negative adds.' : ''),
      'What is a₁?', a1, { ref: 3, hint: 'Take d away ' + back + ' time' + (back > 1 ? 's' : '') + ', starting from a' + sub(i) + '.' }));
    var ftxt = function (A, Dd, plain) {
      var ds = Math.abs(Dd) === 1 ? '' : N(Math.abs(Dd));
      return 'aₙ = ' + N(A) + (Dd < 0 ? ' − ' : ' + ') + ds + (plain ? 'n' : '(n − 1)');
    };
    var right = [ftxt(a1, d), function (n) { return a1 + d * (n - 1); }];
    var wrongs = [[ftxt(a1, d, true), function (n) { return a1 + d * n; }], [ftxt(ai, d), function (n) { return ai + d * (n - 1); }],
      [ftxt(d, a1), function (n) { return d + a1 * (n - 1); }]];
    if (v === 'later') {
      var k = j + R.int(3, 20);
      var ak = term(k);
      steps.push(S('Now find a' + sub(k) + ': a₁ + d(' + k + ' − 1) = ' + N(a1) + ' + ' + NP(d) + ' × ' + (k - 1) + '.', 'Term ' + k + ' is ' + (k - 1) + ' jumps after term 1.',
        'What is a' + sub(k) + '?', ak, { hint: 'Multiply d by ' + (k - 1) + ', then add a₁.' }));
      return { variant: v, question: 'An arithmetic sequence has a' + sub(i) + ' = ' + N(ai) + ' and a' + sub(j) + ' = ' + N(aj) + '. Find a' + sub(k) + '.', steps: steps, final: [FS(steps[4])],
        data: { a1: a1, d: d, i: i, j: j, k: k, ai: ai, aj: aj } };
    }
    steps.push(S('Put them in the formula.', 'n − 1 is there because term 1 has no jumps yet.', 'Which formula is right?', C(right, wrongs), { ref: 4, hint: 'Start at a₁, then add d times (n − 1).' }));
    return { variant: 'main', question: 'An arithmetic sequence has a' + sub(i) + ' = ' + N(ai) + ' and a' + sub(j) + ' = ' + N(aj) + '. Find d and the formula.', steps: steps,
      final: [FS(steps[2]), FS(steps[4])], data: { a1: a1, d: d, i: i, j: j, ai: ai, aj: aj } };
  };

  // ---------- 4.8 Regression and residuals ----------
  function residualPlot(R, kind) {
    for (var tries = 0; tries < 200; tries++) {
      var xs = [], ys = [];
      for (var x = 1; x <= 10; x++) {
        var y;
        var u = (x - 5.5) / 4.5;
        if (kind === 'random') y = (R.f() * 2 - 1) * 0.9;
        else if (kind === 'U') y = (u * u - 0.37) * 2.2 + (R.f() - 0.5) * 0.15;
        else if (kind === 'arch') y = -(u * u - 0.37) * 2.2 + (R.f() - 0.5) * 0.15;
        else y = (u * u * u - 0.5 * u) * 2.4 + (R.f() - 0.5) * 0.12;
        xs.push(x); ys.push(Math.round(y * 20) / 20);
      }
      if (kind !== 'random') return { xs: xs, ys: ys };
      var corr = function (f) {
        var fx = xs.map(f), mx = fx.reduce(function (a, b) { return a + b; }, 0) / 10, my = ys.reduce(function (a, b) { return a + b; }, 0) / 10;
        var sxy = 0, sxx = 0, syy = 0;
        for (var i = 0; i < 10; i++) { sxy += (fx[i] - mx) * (ys[i] - my); sxx += (fx[i] - mx) * (fx[i] - mx); syy += (ys[i] - my) * (ys[i] - my); }
        return syy ? sxy / Math.sqrt(sxx * syy) : 1;
      };
      var pos = ys.filter(function (y) { return y > 0.05; }).length, neg = ys.filter(function (y) { return y < -0.05; }).length;
      if (Math.abs(corr(function (x) { return x; })) < 0.3 && Math.abs(corr(function (x) { return (x - 5.5) * (x - 5.5); })) < 0.3 &&
        Math.abs(corr(function (x) { return Math.pow(x - 5.5, 3); })) < 0.3 && pos >= 3 && neg >= 3) return { xs: xs, ys: ys };
    }
    retry();
  }
  var PATTERN = { random: 'Random scatter around 0', U: 'A U shape', arch: 'An upside-down U (an arch)', S: 'An S shape' };
  function plotSpec(pl, xLabel) {
    return { x: [0, 11], y: [-1.5, 1.5], xStep: 1, yStep: 0.5, yLabel: 'residual', xLabel: xLabel, hlines: [{ y: 0, solid: true }],
      points: pl.xs.map(function (x, i) { return { x: x, y: pl.ys[i], small: true }; }) };
  }
  VARIANTS['4.8'] = [['main', 4], ['plot', 1], ['actual', 1]];
  GENS['4.8'] = function (R, o) {
    var v = pickVariant(R, o, VARIANTS['4.8']);
    var who = R.pick(NAMES);
    var stories = [
      function () { var A = R.pick([38, 39, 40]), B = R.pick([1, 2]), x = R.int(1, 8); var pr = A - B * x; var res = R.nz(-5, 5);
        if (pr < 10 || pr + res > 40 || pr + res < 0) retry();
        return { sc: 10, model: 'GPA = ' + (A / 10).toFixed(1) + ' − ' + (B / 10).toFixed(1) + ' × absences', sub: (A / 10).toFixed(1) + ' − ' + (B / 10).toFixed(1) + ' × ' + x + ' = ' + (A / 10).toFixed(1) + ' − ' + D(B * x / 10),
          pred: pr, res: res, x: x, thing: 'GPA', xl: 'absences', q: function (act) { return who + ' has ' + x + ' absences and a ' + act.toFixed(1) + ' GPA.'; } }; },
      function () { var A = R.int(40, 60), B = R.int(3, 9), x = R.int(1, 6); var pr = A + B * x, res = R.nz(-9, 9);
        if (pr + res > 100) retry();
        return { sc: 1, model: 'score = ' + A + ' + ' + B + ' × hours', sub: A + ' + ' + B + ' × ' + x + ' = ' + A + ' + ' + (B * x), pred: pr, res: res, x: x, thing: 'score', xl: 'hours',
          q: function (act) { return who + ' studied ' + x + ' hour' + (x > 1 ? 's' : '') + ' and scored ' + act + '.'; } }; },
      function () { var A = R.int(20, 50), B = R.int(10, 30), x = R.int(1, 8); var pr = A + B * x, res = R.nz(-9, 9);
        return { sc: 10, model: 'height = ' + (A / 10).toFixed(1) + ' + ' + (B / 10).toFixed(1) + ' × weeks', sub: (A / 10).toFixed(1) + ' + ' + (B / 10).toFixed(1) + ' × ' + x + ' = ' + (A / 10).toFixed(1) + ' + ' + D(B * x / 10),
          pred: pr, res: res, x: x, thing: 'height in cm', xl: 'weeks', q: function (act) { return who + '’s plant is ' + D(act) + ' cm tall after ' + x + ' weeks.'; } }; },
      function () { var A = R.int(25, 40), B = R.int(2, 4), x = R.int(1, 6); var pr = A - B * x, res = R.nz(-4, 4);
        return { sc: 1, model: 'price = ' + A + ' − ' + B + ' × age (in thousands of dollars)', sub: A + ' − ' + B + ' × ' + x + ' = ' + A + ' − ' + (B * x), pred: pr, res: res, x: x, thing: 'price, in thousands', xl: 'age',
          q: function (act) { return who + '’s ' + x + '-year-old car sold for ' + act + ' thousand dollars.'; } }; },
      function () { var A = R.pick([80, 100, 120]), t = R.int(1, 4); var pr = A - 5 * t * t, res = R.nz(-6, 6);
        return { sc: 1, model: 'height = ' + A + ' − 5t² (meters, t in seconds)', sub: A + ' − 5 × ' + t + '² = ' + A + ' − ' + (5 * t * t), pred: pr, res: res, x: t, thing: 'height', xl: 'seconds',
          q: function (act) { return 'At t = ' + t + ' seconds, a dropped ball was measured at ' + act + ' meters.'; } }; },
      function () { var Pp = R.int(5, 20) * 10, t = R.int(1, 5); var pr = Pp * pw(2, t), res = R.nz(-40, 40);
        return { sc: 1, model: 'bacteria = ' + Pp + '(2)ᵗ (t in hours)', sub: Pp + ' × 2' + sup(t) + ' = ' + Pp + ' × ' + pw(2, t), pred: pr, res: res, x: t, thing: 'count', xl: 'hours',
          q: function (act) { return 'After ' + t + ' hour' + (t > 1 ? 's' : '') + ', ' + who + ' counted ' + act + ' bacteria.'; } }; }
    ];
    var sty = R.pick(stories)();
    var sc = sty.sc;
    var pred = tidy(sty.pred / sc), res = tidy(sty.res / sc), act = tidy((sty.pred + sty.res) / sc);
    var plotKind = R.chance(0.5) ? 'random' : R.pick(['U', 'arch', 'S']);
    var pl = residualPlot(R, plotKind);
    var good = plotKind === 'random';
    var s1 = S('Use the model: ' + sty.sub + '.', 'This is what the model thinks the ' + sty.thing + ' should be.', 'What is the predicted ' + sty.thing + '?', pred,
      { ref: 0, fmt: 'dec', hint: 'Put the number into the model. Multiply before you add or subtract.' });
    var sPat = S('Look at the residual plot.', 'Random means the misses have no pattern. A shape means the model keeps missing the same way.', 'What pattern do the dots make?',
      C(PATTERN[plotKind], [PATTERN.random, PATTERN.U, PATTERN.arch, PATTERN.S]), { ref: 3, hint: 'Squint at the dots. Do they curve, or are they all over the place?' });
    var sFit = S('Decide if the model fits.', good ? 'Random scatter means the model’s shape is right.' : 'A pattern means the model is the wrong shape for this data.', 'Is the model a good fit?', YN(good),
      { ref: good ? 3 : 4, hint: 'Random = good fit. Pattern = not a good fit.' });
    if (v === 'plot') {
      return { variant: v, question: 'Here is the residual plot for a model of ' + sty.thing + ' vs. ' + sty.xl + '. Is the model a good fit?', graph: plotSpec(pl, sty.xl), steps: [sPat, sFit], final: [FS(sFit)],
        data: { kind: plotKind, ys: pl.ys } };
    }
    if (v === 'actual') {
      var sA = S('residual = actual − predicted, so actual = predicted + residual: ' + D(pred) + ' + ' + NP(res) + '.', 'Add the miss back on to the guess.', 'What was the actual ' + sty.thing + '?', act,
        { fmt: 'dec', hint: 'Predicted plus residual. A negative residual means subtract.' });
      return { variant: v, question: 'A model says ' + sty.model + '. For x = ' + sty.x + ' ' + sty.xl + ', the residual was ' + D(res) + '. What was the actual value?', steps: [s1, sA], final: [FS(sA)],
        data: { pred: pred, res: res, act: act } };
    }
    var s2 = S('Subtract: actual − predicted = ' + D(act) + ' − ' + D(pred) + '.', 'Real life comes first, then the guess.', 'What is the residual?', res,
      { ref: 1, fmt: 'dec', hint: 'Actual minus predicted. A comes before P.' });
    var s3 = S('Look at the sign.', res < 0 ? 'Negative means the real number was lower than the guess.' : 'Positive means the real number was higher than the guess.', 'What did the model do?',
      C(res < 0 ? 'It guessed too high' : 'It guessed too low', [res < 0 ? 'It guessed too low' : 'It guessed too high', 'It was exactly right']), { ref: 2, hint: 'Negative residual: the guess was too high.' });
    return { variant: 'main', question: 'A model says ' + sty.model + '. ' + sty.q(act) + ' Find the residual, then use the residual plot to decide if the model fits.',
      graph: plotSpec(pl, sty.xl), steps: [s1, s2, s3, sPat, sFit], final: [FS(s2), FS(s3), FS(sFit)], data: { pred: pred, res: res, act: act, kind: plotKind, ys: pl.ys } };
  };


  // =====================================================================
  // ZONE C: RATES OF CHANGE
  // =====================================================================

  // value of x² + px + q written out: (−2)² − 3(−2) + 1
  function quadSub(p, q, x) {
    var s = NP(x) + '²';
    if (p) s += (p < 0 ? ' − ' : ' + ') + (Math.abs(p) === 1 ? '' : N(Math.abs(p))) + '(' + N(x) + ')';
    return s + tail(q);
  }
  function tbl(rows) { return '[[tbl:' + rows.map(function (r) { return r.map(function (c) { return typeof c === 'number' ? N(c) : c; }).join('|'); }).join(';') + ']]'; }

  // ---------- 1.4 Average rate of change ----------
  var STORIES14 = [
    { sign: -1, mag: [2, 8], start: [150, 200], tu: 'minute', q: function (S0, E, a, b) { return 'Tea is ' + S0 + '°F at ' + a + ' minutes and ' + E + '°F at ' + b + ' minutes. How fast does it cool, on average?'; },
      units: ['Degrees per minute', 'Minutes per degree', 'Degrees'], mean: function (r) { return ['It cools ' + r + ' degrees each minute, on average', 'It warms ' + r + ' degrees each minute, on average', 'It is ' + r + ' degrees at the end']; } },
    { sign: 1, mag: [40, 65], start: [10, 120], tu: 'hour', q: function (S0, E, a, b) { return 'A car is ' + S0 + ' miles from the city at hour ' + a + ' and ' + E + ' miles from the city at hour ' + b + '. What is its average rate of change?'; },
      units: ['Miles per hour', 'Hours per mile', 'Miles'], mean: function (r) { return ['It gets ' + r + ' miles farther each hour, on average', 'It gets ' + r + ' miles closer each hour, on average', 'It is ' + r + ' miles away at the end']; } },
    { sign: 1, mag: [1, 4], start: [3, 30], tu: 'day', q: function (S0, E, a, b) { return 'A plant is ' + S0 + ' cm tall on day ' + a + ' and ' + E + ' cm tall on day ' + b + '. What is its average rate of change?'; },
      units: ['Centimeters per day', 'Days per centimeter', 'Centimeters'], mean: function (r) { return ['It grows ' + r + ' cm each day, on average', 'It shrinks ' + r + ' cm each day, on average', 'It is ' + r + ' cm tall at the end']; } },
    { sign: 0, mag: [20, 150], start: [300, 2000], tu: 'month', q: function (S0, E, a, b) { return 'A bank balance is $' + S0 + ' in month ' + a + ' and $' + E + ' in month ' + b + '. What is its average rate of change?'; },
      units: ['Dollars per month', 'Months per dollar', 'Dollars'], mean: function (r, up) { return up ? ['It goes up $' + r + ' each month, on average', 'It goes down $' + r + ' each month, on average', 'It is $' + r + ' at the end'] : ['It goes down $' + r + ' each month, on average', 'It goes up $' + r + ' each month, on average', 'It is $' + r + ' at the end']; } },
    { sign: -1, mag: [2, 12], start: [200, 500], tu: 'minute', q: function (S0, E, a, b) { return 'A tank holds ' + S0 + ' gallons at minute ' + a + ' and ' + E + ' gallons at minute ' + b + '. What is its average rate of change?'; },
      units: ['Gallons per minute', 'Minutes per gallon', 'Gallons'], mean: function (r) { return ['It drains ' + r + ' gallons each minute, on average', 'It fills ' + r + ' gallons each minute, on average', 'It holds ' + r + ' gallons at the end']; } }
  ];
  VARIANTS['1.4'] = [['main', 3], ['formula', 1.5], ['table', 1], ['graph', 1]];
  GENS['1.4'] = function (R, o) {
    var v = pickVariant(R, o, VARIANTS['1.4']);
    if (v === 'main') {
      var st = R.pick(STORIES14);
      var sign = st.sign || R.sign();
      var mag = R.int(st.mag[0], st.mag[1]), rate = sign * mag;
      var a = R.int(0, 5), dur = R.int(2, 10), b = a + dur;
      var S0 = R.int(st.start[0], st.start[1]), E = S0 + rate * dur;
      if (E <= 0) retry();
      var steps = [];
      steps.push(S('Subtract the outputs, end minus start: ' + N(E) + ' − ' + N(S0) + '.', 'This is how much it changed.', 'What is the change in the output?', E - S0, { ref: 0, hint: 'End value minus start value. It can be negative.' }));
      steps.push(S('Subtract the inputs in the same order: ' + b + ' − ' + a + '.', 'This is how long it took.', 'What is the change in time?', dur, { ref: 1, hint: 'End time minus start time.' }));
      steps.push(S('Divide: ' + N(E - S0) + ' ÷ ' + dur + '.', 'It spreads the change evenly over each ' + st.tu + '.', 'What is the average rate of change?', rate, { ref: 2, hint: 'Change in output over change in time.' }));
      steps.push(S('Add the units: output unit per input unit.', 'The output was on top and the time was on the bottom.', 'What are the units?', C(st.units[0], st.units.slice(1)), { ref: 3, hint: 'Top unit “per” bottom unit.' }));
      var means = st.mean(mag, rate > 0);
      steps.push(S('Say what it means.', rate < 0 ? 'The negative sign means it is going down.' : 'The positive sign means it is going up.', 'What is happening?', C(means[0], means.slice(1)),
        { ref: 4, hint: 'Use the sign: negative means going down, positive means going up.' }));
      return { variant: v, question: st.q(S0, E, a, b), steps: steps, final: [FS(steps[2]), FS(steps[4])],
        solGraph: { x: [Math.max(0, a - 1), b + 1], y: [Math.min(S0, E) - Math.abs(E - S0) * 0.3 - 1, Math.max(S0, E) + Math.abs(E - S0) * 0.3 + 1], lines: [{ pts: [[a, S0], [b, E]], color: 'c2', dash: true }],
          points: [{ x: a, y: S0, label: '(' + a + ', ' + S0 + ')' }, { x: b, y: E, label: '(' + b + ', ' + E + ')' }], note: 'The dashed secant line’s slope is the average rate of change.' },
        data: { kind: 'word', S0: S0, E: E, a: a, b: b, rate: rate } };
    }
    var p = R.nz(-6, 6), qq = R.int(-9, 9);
    if (v === 'graph') { p = R.pick([-4, -2, 0, 2, 4]); qq = R.int(-6, 2); }
    var f = function (x) { return x * x + p * x + qq; };
    var a2, b2, ptsT = null;
    if (v === 'table') {
      var x0 = R.int(-4, 0), stp = R.pick([1, 2]);
      ptsT = [0, 1, 2, 3, 4].map(function (i) { return x0 + i * stp; });
      var ia = R.int(0, 3), ib = R.int(ia + 1, 4);
      a2 = ptsT[ia]; b2 = ptsT[ib];
    } else if (v === 'graph') {
      var cands = [];
      for (var x = -5; x <= 5; x++) if (Math.abs(f(x)) <= 10) cands.push(x);
      if (cands.length < 3) retry();
      var pick = R.shuffle(cands).slice(0, 2).sort(function (m, n) { return m - n; });
      a2 = pick[0]; b2 = pick[1];
    } else { a2 = R.int(-5, 2); b2 = a2 + R.int(1, 5); }
    var fa = f(a2), fb = f(b2), rt = (fb - fa) / (b2 - a2);
    var fname = 'f(x) = ' + pstr([qq, p, 1]);
    var st2 = [];
    var readA = v === 'formula' ? 'Find f(' + N(b2) + '): ' + quadSub(p, qq, b2) + '.' : v === 'table' ? 'Read f(' + N(b2) + ') from the table.' : 'Read f(' + N(b2) + ') from the graph: go to x = ' + N(b2) + ', then to the curve.';
    st2.push(S(readA, 'This is the output at the end of the interval.', 'What is f(' + N(b2) + ')?', fb, { ref: 0, hint: v === 'formula' ? 'Do the power first, and keep negatives in brackets.' : 'Find ' + N(b2) + ' on the x side and read the matching value.' }));
    st2.push(S(v === 'formula' ? 'Find f(' + N(a2) + '): ' + quadSub(p, qq, a2) + '.' : 'Now read f(' + N(a2) + ').', 'This is the output at the start.', 'What is f(' + N(a2) + ')?', fa, { ref: 0, hint: v === 'formula' ? 'Put ' + NP(a2) + ' in for every x.' : 'Find ' + N(a2) + ' and read its value.' }));
    st2.push(S('Subtract, end minus start: ' + N(fb) + ' − ' + NP(fa) + '.', 'This is how much the output changed.', 'What is the change in f?', fb - fa, { ref: 0, hint: 'Watch for minus a negative.' }));
    st2.push(S('Subtract the inputs in the same order: ' + N(b2) + ' − ' + NP(a2) + '.', 'Keep the same order on top and bottom.', 'What is the change in x?', b2 - a2, { ref: 1, hint: 'End x minus start x.' }));
    st2.push(S('Divide: ' + N(fb - fa) + ' ÷ ' + N(b2 - a2) + '.', 'That is the slope of the secant line between the two points.', 'What is the average rate of change?', rt, { ref: 2, fmt: 'frac', hint: 'Change in f over change in x.' }));
    var gspec = null;
    if (v === 'graph') {
      gspec = { x: [-6, 6], y: [-12, 12], xStep: 1, yStep: 2, curves: [{ f: f }], points: [{ x: a2, y: fa }, { x: b2, y: fb }] };
    }
    var q2 = v === 'formula' ? 'Find the average rate of change of ' + fname + ' from x = ' + N(a2) + ' to x = ' + N(b2) + '.' :
      v === 'table' ? 'Use the table to find the average rate of change of f from x = ' + N(a2) + ' to x = ' + N(b2) + '.\n' + tbl([['x'].concat(ptsT), ['f(x)'].concat(ptsT.map(f))]) :
      'Use the graph of f to find the average rate of change from x = ' + N(a2) + ' to x = ' + N(b2) + '.';
    var sol = { x: [Math.min(-6, a2 - 1), Math.max(6, b2 + 1)], y: [Math.min(-12, Math.min(fa, fb) - 2), Math.max(12, Math.max(fa, fb) + 2)], curves: [{ f: f }],
      lines: [{ pts: [[a2, fa], [b2, fb]], color: 'c2', dash: true }], points: [{ x: a2, y: fa }, { x: b2, y: fb }], note: 'The dashed secant line’s slope is the average rate of change.' };
    return { variant: v, question: q2, graph: gspec, solGraph: sol, steps: st2, final: [FS(st2[4])], data: { kind: 'quad', p: p, q: qq, a: a2, b: b2 } };
  };

  // ---------- 1.5 Linear change ----------
  VARIANTS['1.5'] = [['main', 4], ['check', 1], ['fill', 1]];
  GENS['1.5'] = function (R, o) {
    var v = pickVariant(R, o, VARIANTS['1.5']);
    if (v === 'check' || v === 'fill') {
      var m = R.nz(-9, 9), b = R.int(-10, 10), x0 = R.int(-3, 2), stp = R.pick([1, 2]);
      var xs = [0, 1, 2, 3, 4].map(function (i) { return x0 + i * stp; });
      var ys = xs.map(function (x) { return m * x + b; });
      if (v === 'check') {
        var linear = R.chance(0.5);
        if (!linear) { var at = R.int(2, 4); ys[at] += R.nz(-3, 3); }
        var difs = ys.slice(1).map(function (y, i) { return y - ys[i]; });
        var same = difs.every(function (d) { return d === difs[0]; });
        var s1 = S('Find the first change in y: ' + N(ys[1]) + ' − ' + NP(ys[0]) + '.', 'The x’s go up by ' + stp + ' each time, so the y changes should all match for a line.', 'What is the first change?', difs[0],
          { hint: 'Second y minus first y.' });
        var s2 = S('Work out every other change in y.', 'A line has the same steepness everywhere.', 'Are all the changes the same?', YN(same), { hint: 'Subtract each y from the next one.' });
        var s3 = S('Decide.', 'Same changes for the same x steps means linear.', 'Is the table linear?', C(same ? 'Linear' : 'Not linear', [same ? 'Not linear' : 'Linear']), { hint: 'Use your last answer.' });
        return { variant: v, question: 'Is this table linear?\n' + tbl([['x'].concat(xs), ['y'].concat(ys)]), steps: [s1, s2, s3], final: [FS(s3)], data: { xs: xs, ys: ys } };
      }
      var miss = R.int(2, 3);
      var shown = ys.map(function (y, i) { return i === miss ? '?' : y; });
      var per = ys[1] - ys[0];
      var f1 = S('Find the change in y between the first two columns: ' + N(ys[1]) + ' − ' + NP(ys[0]) + '.', 'On a line, every step of ' + stp + ' in x changes y by the same amount.', 'What is the change per column?', per,
        { ref: 1, hint: 'Second y minus first y.' });
      var f2 = S('Add that change to the value before the gap: ' + N(ys[miss - 1]) + ' + ' + NP(per) + '.', 'The missing value is one more step along the line.', 'What is the missing value?', ys[miss],
        { ref: 3, hint: 'Start from the y just before the ?, then add the change.' });
      return { variant: v, question: 'This table is linear. Find the missing value.\n' + tbl([['x'].concat(xs), ['y'].concat(shown)]), steps: [f1, f2], final: [FS(f2)], data: { xs: xs, ys: ys, miss: miss } };
    }
    var frac = R.chance(0.3);
    var sl = frac ? R.pick([[1, 2], [-1, 2], [3, 2], [-3, 2], [1, 3], [-1, 3], [2, 3], [-2, 3], [3, 4], [-3, 4]]) : [R.nz(-12, 12), 1];
    var mm = sl[0] / sl[1], den = sl[1];
    var x1 = R.int(-3, 3), dx = den === 1 ? R.int(2, 6) : den * R.int(1, 3), x2 = x1 + dx;
    var dy = mm * dx;
    var v0 = R.int(-30, 30);
    var s = den === 1 ? R.int(2, 8) : den * R.int(2, 4);
    var x3 = x1 + s;
    if (x3 === x2) retry();
    var prod = mm * s, f3 = v0 + prod;
    var steps = [];
    steps.push(S('Find how far x moved: ' + N(x2) + ' − ' + NP(x1) + '.', 'The inputs are the numbers inside the parentheses.', 'What is the change in x?', dx, { ref: 0, hint: 'Subtract the inputs: the numbers in f( ).' }));
    steps.push(S('The change in y is given: ' + N(dy) + '. Divide: ' + N(dy) + ' ÷ ' + dx + '.', 'f(' + N(x2) + ') − f(' + N(x1) + ') already is the change in y.', 'What is the rate of change?', mm,
      { ref: 1, fmt: 'frac', hint: 'Change in y over change in x. A fraction is fine.' }));
    steps.push(S('From x = ' + N(x1) + ' to x = ' + N(x3) + ', count the steps: ' + N(x3) + ' − ' + NP(x1) + '.', 'Each step changes y by ' + NF(mm) + '.', 'How many steps?', s, { ref: 2, hint: 'Subtract the two x values.' }));
    steps.push(S('Start at ' + N(v0) + ' and take ' + s + ' steps of ' + NF(mm) + ': ' + N(v0) + ' + ' + s + ' × ' + NPF(mm) + '.', s + ' × ' + NPF(mm) + ' = ' + N(prod) + ', and ' + plus(v0, prod) + ' = ' + N(f3) + '.',
      'What is f(' + N(x3) + ')?', f3, { ref: 3, hint: 'Multiply the steps by the slope, then add to ' + N(v0) + '.' }));
    steps.push(S('Think about the slope itself. Does it ever change?', 'On a line it is ' + NF(mm) + ' everywhere, so the slope’s own rate of change is 0.', 'What is the rate of change of the slope?', 0,
      { ref: 4, hint: 'A line has the same slope everywhere. How much does a number change if it never changes?' }));
    return { variant: v, question: 'f is linear and f(' + N(x2) + ') − f(' + N(x1) + ') = ' + N(dy) + '. Find the rate of change. Then, if f(' + N(x1) + ') = ' + N(v0) + ', find f(' + N(x3) + ').',
      steps: steps, final: [FS(steps[1]), FS(steps[3])], data: { m: mm, x1: x1, x2: x2, x3: x3, v0: v0, dy: dy } };
  };

  // ---------- 1.3 Concavity ----------
  VARIANTS['1.3'] = [['main', 4], ['table', 1], ['combo', 1.5]];
  GENS['1.3'] = function (R, o) {
    var v = pickVariant(R, o, VARIANTS['1.3']);
    if (v === 'table') {
      var qd = R.nz(-3, 3), l = R.int(-6, 6), c0 = R.int(-5, 10);
      var ys = [0, 1, 2, 3, 4].map(function (x) { return qd * x * x + l * x + c0; });
      var d1 = ys[1] - ys[0], d2 = ys[2] - ys[1];
      var up = d2 > d1;
      var s1 = S('Find the first change: ' + N(ys[1]) + ' − ' + NP(ys[0]) + '.', 'With equal x steps, the changes in y show the slope.', 'What is the first change?', d1, { hint: 'Second y minus first y.' });
      var s2 = S('Find the next change: ' + N(ys[2]) + ' − ' + NP(ys[1]) + '.', 'Now you can see if the slope is growing or shrinking.', 'What is the next change?', d2, { hint: 'Third y minus second y.' });
      var s3 = S('Compare the changes. Check the later ones too.', 'Changes getting bigger means the slope is increasing.', 'Are the changes getting bigger or smaller?', C(up ? 'Bigger' : 'Smaller', [up ? 'Smaller' : 'Bigger']),
        { hint: 'Is ' + N(d2) + ' more or less than ' + N(d1) + '?' });
      var s4 = S('Turn that into a shape.', 'Slope increasing is a smile: concave up. Slope decreasing is a frown: concave down.', 'So f is:', C(up ? 'Concave up' : 'Concave down', [up ? 'Concave down' : 'Concave up']),
        { ref: 4, hint: 'Bigger and bigger changes bend up like a smile.' });
      return { variant: v, question: 'Is f concave up or concave down?\n' + tbl([['x', 0, 1, 2, 3, 4], ['f(x)'].concat(ys)]), steps: [s1, s2, s3, s4], final: [FS(s4)], data: { ys: ys } };
    }
    if (v === 'combo') {
      var sg = R.sign(), pp = R.int(-3, 3), qv = R.int(-4, 4), right = R.chance(0.5);
      var g = function (x) { return sg * (x - pp) * (x - pp) + qv; };
      var inc = (sg > 0) === right, cu = sg > 0;
      var lo = right ? pp : pp - 3, hi = right ? pp + 3 : pp;
      var spec = { x: [pp - 4, pp + 4], y: [qv - 10, qv + 10], xStep: 1, yStep: 2, curves: [{ f: g, from: lo, to: hi }] };
      var combo = (inc ? 'Increasing' : 'Decreasing') + ' and concave ' + (cu ? 'up' : 'down');
      var all = ['Increasing and concave up', 'Increasing and concave down', 'Decreasing and concave up', 'Decreasing and concave down'];
      var c1 = S('Read the curve left to right.', 'Going up means increasing. Going down means decreasing.', 'Is it increasing or decreasing?', C(inc ? 'Increasing' : 'Decreasing', [inc ? 'Decreasing' : 'Increasing']),
        { hint: 'Follow it from left to right. Does it climb or fall?' });
      var c2 = S('Picture it as part of a mouth.', 'Bending up like a cup is a smile. Bending down like a hill is a frown.', 'Smile or frown?', C(cu ? 'A smile' : 'A frown', [cu ? 'A frown' : 'A smile']), { ref: 0, hint: 'Which way does it bend?' });
      var c3 = S('Put both together.', 'Up or down is one question. How it bends is a different question.', 'Which describes this part?', C(combo, all.filter(function (x) { return x !== combo; })), { hint: 'Combine your two answers.' });
      return { variant: v, question: 'Use the graph. Describe the part of f that is shown.', graph: spec, steps: [c1, c2, c3], final: [FS(c3)], data: { sg: sg, right: right, pp: pp } };
    }
    var a = R.pick([1, -1]), h = R.int(-2, 2), c = a > 0 ? -R.int(1, 3) : R.int(1, 3), k = R.int(-3, 3);
    var cf = [-a * h * h * h - c * h + k, 3 * a * h * h + c, -3 * a * h, a];
    var fn = function (x) { return peval(cf, x); };
    var askUp = R.chance(0.4);
    var leftFrown = a > 0;
    var downInt = a > 0 ? 'x < ' + N(h) : 'x > ' + N(h), upInt = a > 0 ? 'x > ' + N(h) : 'x < ' + N(h);
    var target = askUp ? upInt : downInt;
    var steps = [];
    steps.push(S('Look at the left part of the graph, before x = ' + N(h) + '.', 'Picture it as part of a mouth.', 'What shape is it?', C(leftFrown ? 'A frown' : 'A smile', [leftFrown ? 'A smile' : 'A frown']),
      { ref: 0, hint: 'Does it bend down like a hilltop, or up like a bowl?' }));
    steps.push(S('Name it.', leftFrown ? 'Frown means down.' : 'Smile means up.', 'On that part, f is:', C(leftFrown ? 'Concave down' : 'Concave up', [leftFrown ? 'Concave up' : 'Concave down']), { ref: 1, hint: 'Frown = concave down. Smile = concave up.' }));
    steps.push(S('Find where the ' + (leftFrown ? 'frown turns into a smile' : 'smile turns into a frown') + '.', 'That switch is the inflection point.', 'The inflection point is at x = ?', h,
      { ref: 2, hint: 'Find where the bending changes direction.' }));
    steps.push(S('Write where it is concave ' + (askUp ? 'up' : 'down') + '.', 'It’s everything on one side of the switch.', 'Which interval?', C(target, [askUp ? downInt : upInt, 'x < ' + N(h - 1), N(h - 1) + ' < x < ' + N(h + 1)]),
      { ref: 3, hint: 'Which side of x = ' + N(h) + ' is the ' + (askUp ? 'smile' : 'frown') + '?' }));
    steps.push(S('On a frown, think about the slope as you go right.', 'The slope goes from steep up, to flat, to down. It keeps getting smaller.', 'Where f is concave down, the rate of change is:',
      C('Decreasing', ['Increasing', 'Staying the same']), { ref: 4, hint: 'Frown: the slope keeps dropping.' }));
    return { variant: 'main', question: 'Use the graph of f(x) = ' + pstr(cf) + '. Where is it concave ' + (askUp ? 'up' : 'down') + ', and where is the inflection point?',
      graph: { x: [h - 3, h + 3], y: [k - 9, k + 9], xStep: 1, yStep: 2, curves: [{ f: fn }] }, steps: steps, final: [FS(steps[2]), FS(steps[3])],
      data: { cf: cf, h: h, askUp: askUp } };
  };

  // ---------- 1.2 Reading graphs ----------
  var STORIES12 = [
    { f: 'd', desc: function (n) { return n + '’s distance from home'; }, unit: 'miles', tu: 'hours', ys: 10, ymax: 120, start: [0, 0], first: 'inc',
      dec: 'Heading home', inc: 'Driving away', flat: 'Sitting still', rate: 'How many miles per hour?' },
    { f: 'w', desc: function () { return 'The water in a tank'; }, unit: 'gallons', tu: 'minutes', ys: 10, ymax: 120, start: [20, 50],
      dec: 'Water is draining out', inc: 'Water is being added', flat: 'Nothing is changing', rate: 'How many gallons per minute?' },
    { f: 'b', desc: function (n) { return n + '’s phone battery'; }, unit: 'percent', tu: 'hours', ys: 10, ymax: 100, start: [40, 100],
      dec: 'The battery is running down', inc: 'The phone is charging', flat: 'The battery level is not changing', rate: 'How many percent per hour?' },
    { f: 's', desc: function (n) { return n + '’s savings'; }, unit: 'dollars', tu: 'weeks', ys: 20, ymax: 240, start: [0, 60],
      dec: 'Spending money', inc: 'Saving money', flat: 'Not saving or spending', rate: 'How many dollars per week?' }
  ];
  VARIANTS['1.2'] = [['main', 1]];
  GENS['1.2'] = function (R, o) {
    var st = R.pick(STORIES12), who = R.pick(NAMES);
    var parts = R.int(3, 5);
    var kinds = ['flat', 'dec'];
    while (kinds.length < parts) kinds.push('inc');
    kinds = R.shuffle(kinds);
    if (st.first === 'inc' && kinds[0] !== 'inc') retry();
    var t = 0, y = R.int(st.start[0] / st.ys, st.start[1] / st.ys) * st.ys;
    var pts = [[0, y]], segs = [], prevU = null;
    for (var i = 0; i < kinds.length; i++) {
      var kd = kinds[i];
      var dur = kd === 'dec' ? R.int(2, 3) : R.int(1, 2);
      var u = kd === 'flat' ? 0 : R.int(1, 3);
      if (kd === 'inc' && i > 0 && kinds[i - 1] === 'inc' && u === prevU) u = u === 3 ? 1 : u + 1;
      var slope = (kd === 'inc' ? 1 : kd === 'dec' ? -1 : 0) * u * st.ys;
      var y2 = y + slope * dur;
      if (y2 < 0 || y2 > st.ymax) retry();
      segs.push({ kind: kd, t0: t, t1: t + dur, y0: y, y1: y2, slope: slope });
      t += dur; y = y2; pts.push([t, y]); prevU = kd === 'inc' ? u : null;
    }
    var dec = segs.filter(function (s) { return s.kind === 'dec'; })[0], flat = segs.filter(function (s) { return s.kind === 'flat'; })[0];
    var inc = segs.filter(function (s) { return s.kind === 'inc'; })[0];
    var iv = function (s) { return s.t0 + ' < t < ' + s.t1; };
    var others = function (s) { return segs.filter(function (x) { return x !== s; }).map(iv); };
    var ymaxSeen = Math.max.apply(null, pts.map(function (p) { return p[1]; }));
    var T = dec.t0 + R.int(1, dec.t1 - dec.t0 - 1);
    var yT = dec.y0 + dec.slope * (T - dec.t0);
    var steps = [];
    steps.push(S('Find the part that goes down.', 'Down means the amount is shrinking.', 'When is ' + st.f + '(t) decreasing?', C(iv(dec), others(dec).concat(['0 < t < ' + ymaxSeen])),
      { ref: 0, hint: 'Answer with the bottom numbers (time), not the side numbers.' }));
    steps.push(S('Say what that means.', 'Going down means there is less and less.', 'What is happening then?', C(st.dec, [st.inc, st.flat]), { ref: 1, hint: 'What makes this amount go down?' }));
    steps.push(S('Find the flat part.', 'Time passes, but the amount stays at ' + flat.y0 + '.', 'When is it not changing?', C(iv(flat), others(flat)), { ref: 2, hint: 'Look for the level piece of the graph.' }));
    steps.push(S('Find the rate in the first rising part: ' + (inc.y1 - inc.y0) + ' ' + st.unit + ' ÷ ' + (inc.t1 - inc.t0) + ' ' + (inc.t1 - inc.t0 === 1 ? st.tu.replace(/s$/, '') : st.tu) + '.', 'On a graph like this, the slope is the rate.', st.rate, inc.slope,
      { ref: 3, hint: 'How much did it rise, divided by how long it took?' }));
    steps.push(S('Find ' + st.f + '(' + T + '). Go to ' + T + ' on the bottom, up to the line, then across.', 'Read the value off the side axis.', 'What is ' + st.f + '(' + T + ')?', yT,
      { ref: 4, hint: 'Find ' + T + ' on the time axis, go to the line, and read across.' }));
    return { variant: 'main', question: st.desc(who) + ', ' + st.f + '(t), in ' + st.unit + ', after t ' + st.tu + '. Use the graph.',
      graph: { x: [0, t], y: [0, Math.ceil((ymaxSeen + st.ys) / st.ys) * st.ys], xStep: 1, yStep: st.ys, xLabel: st.tu, yLabel: st.unit, lines: [{ pts: pts }] },
      steps: steps, final: [FS(steps[0]), FS(steps[4])], data: { pts: pts, T: T } };
  };

  // ---------- 1.1 Function notation ----------
  VARIANTS['1.1'] = [['main', 4], ['table', 1], ['solve', 1], ['story', 1.5]];
  GENS['1.1'] = function (R, o) {
    var v = pickVariant(R, o, VARIANTS['1.1']);
    if (v === 'table') {
      var xs = R.distinct(5, -4, 6).sort(function (a, b) { return a - b; });
      var ys = R.distinct(5, -20, 20);
      var i1 = R.int(0, 4), i2 = R.int(0, 4);
      if (i1 === i2) retry();
      var s1 = S('Find ' + N(xs[i1]) + ' in the x row. Read the number under it.', 'f(' + N(xs[i1]) + ') means the output when the input is ' + N(xs[i1]) + '.', 'What is f(' + N(xs[i1]) + ')?', ys[i1],
        { hint: 'Inputs are in the x row. Outputs are under them.' });
      var s2 = S('Now find ' + N(ys[i2]) + ' in the f(x) row. Read the x above it.', 'This time you know the output and want the input.', 'If f(x) = ' + N(ys[i2]) + ', what is x?', xs[i2],
        { hint: 'Look in the bottom row first this time.' });
      return { variant: v, question: 'Use the table. Find f(' + N(xs[i1]) + '), and find x when f(x) = ' + N(ys[i2]) + '.\n' + tbl([['x'].concat(xs), ['f(x)'].concat(ys)]), steps: [s1, s2], final: [FS(s1), FS(s2)],
        data: { xs: xs, ys: ys, i1: i1, i2: i2 } };
    }
    if (v === 'solve') {
      var m = R.nz(-6, 6), b = R.nz(-12, 12), x = R.int(-9, 9), c = m * x + b;
      var t1 = S('Set it up: ' + lin(m, b) + ' = ' + N(c) + '. Undo the ' + (b < 0 ? '− ' + N(-b) : '+ ' + N(b)) + ' on both sides: ' + N(c) + (b < 0 ? ' + ' + N(-b) : ' − ' + N(b)) + '.',
        'Undo adding by subtracting, and undo subtracting by adding.', 'What does ' + termBody(m, 1, 'x').replace(/^/, m < 0 ? M : '') + ' equal?', c - b, { hint: 'Get the x term alone first.' });
      var t2 = S('Divide both sides by ' + N(m) + ': ' + N(c - b) + ' ÷ ' + NP(m) + '.', 'Dividing undoes multiplying.', 'What is x?', x, { hint: 'Divide by the number in front of x. Watch the sign.' });
      return { variant: v, question: 'f(x) = ' + lin(m, b) + '. Solve f(x) = ' + N(c) + '.', steps: [t1, t2], final: [FS(t2)], data: { m: m, b: b, c: c } };
    }
    if (v === 'story') {
      var kk = R.int(2, 12), sp = R.int(40, 70), pr = R.int(8, 30), fee = R.int(2, 9);
      var stories = [
        { q: 'A(s) = s² gives the area of a square with side length s.', inp: 's', out: 'A', dom: 's > 0', bad: ['All real numbers', 's < 0'], why: 'A side length has to be more than 0.', ev: 'A(' + kk + ')', val: kk * kk, sub: kk + '²' },
        { q: 'D(t) = ' + sp + 't gives the miles a car drives in t hours.', inp: 't', out: 'D', dom: 't ≥ 0', bad: ['All real numbers', 't < 0'], why: 'Time can’t be negative, but it can start at 0.', ev: 'D(' + kk + ')', val: sp * kk, sub: sp + ' × ' + kk },
        { q: 'C(n) = ' + pr + 'n + ' + fee + ' gives the cost in dollars of n concert tickets, with one ' + fee + '-dollar fee.', inp: 'n', out: 'C', dom: 'n = 0, 1, 2, 3, …', bad: ['All real numbers', 'n < 0'], why: 'You can’t buy half a ticket or a negative number of tickets.', ev: 'C(' + kk + ')', val: pr * kk + fee, sub: pr + ' × ' + kk + ' + ' + fee },
        { q: 'A(r) = πr² gives the area of a circle with radius r.', inp: 'r', out: 'A', dom: 'r > 0', bad: ['All real numbers', 'r < 0'], why: 'A radius has to be more than 0.', ev: 'A(' + kk + ')', val: Math.PI * kk * kk, sub: 'π × ' + kk + '²', round: 2 }
      ];
      var sy = R.pick(stories);
      var ss = [];
      ss.push(S('Find the input.', 'It’s the letter inside the parentheses.', 'Which letter is the input?', C(sy.inp, [sy.out, sy.inp === 'r' || sy.out === 'A' && sy.inp === 's' ? 'π' : 'x']), { ref: 0, hint: 'Look inside the ( ).' }));
      ss.push(S('Find the output.', 'It’s what the machine gives you, the name out front.', 'Which letter is the output?', C(sy.out, [sy.inp, 'x']), { ref: 1, hint: 'Look at the letter in front of the ( ).' }));
      ss.push(S('Think about which inputs make sense.', sy.why, 'What is a reasonable domain?', C(sy.dom, sy.bad), { ref: 2, hint: 'Ask: what values could this really be?' }));
      ss.push(S('Find ' + sy.ev + ': ' + sy.sub + '.', 'Powers before multiplying, multiplying before adding.', 'What is ' + sy.ev + (sy.round ? ', rounded to 2 decimals' : '') + '?', sy.val,
        sy.round ? { ref: 4, check: { round: 2 }, fmt: { round: 2 }, hint: 'Use the π key, and round only at the end.' } : { ref: 3, hint: 'Put ' + kk + ' in for the letter.' }));
      return { variant: v, question: sy.q + ' Name the input and output, give a reasonable domain, and find ' + sy.ev + '.', calc: !!sy.round, steps: ss, final: [FS(ss[2]), FS(ss[3])],
        data: { val: sy.val, k: kk, story: sy.ev } };
    }
    var cubic = R.chance(0.35);
    var x0 = R.chance(0.7) ? -R.int(1, cubic ? 4 : 5) : R.int(2, cubic ? 3 : 5);
    var a = R.nz(cubic ? -3 : -4, cubic ? 3 : 4), b2 = R.int(-9, 9), c2 = R.int(-9, 9);
    var pw2 = cubic ? 3 : 2;
    var cf = cubic ? [c2, b2, 0, a] : [c2, b2, a];
    var xp = pw(x0, pw2), t1v = a * xp, t2v = b2 * x0;
    var subTxt = coef(a) + '(' + N(x0) + ')' + sup(pw2) + (b2 ? (b2 < 0 ? ' − ' : ' + ') + (Math.abs(b2) === 1 ? '' : N(Math.abs(b2))) + '(' + N(x0) + ')' : '') + tail(c2);
    var st = [];
    st.push(S('Put (' + N(x0) + ') in for every x: ' + subTxt + '.', 'Powers come first.' + (x0 < 0 ? (pw2 === 2 ? ' A negative times a negative is positive.' : ' Three negatives multiplied stay negative.') : ''),
      'What is (' + N(x0) + ')' + sup(pw2) + '?', xp, { ref: 3, hint: 'Multiply ' + NP(x0) + ' by itself ' + pw2 + ' times. Keep track of the sign.' }));
    if (a !== 1) st.push(S('Multiply: ' + N(a) + ' × ' + NP(xp) + '.', 'The number in front multiplies the power.', 'What is ' + coef(a) + '(' + N(x0) + ')' + sup(pw2) + '?', t1v, { hint: 'Multiply, and watch the sign.' }));
    if (b2) st.push(S('Multiply: ' + N(b2) + ' × ' + NP(x0) + '.', 'This is the x term.', 'What is ' + N(b2) + '(' + N(x0) + ')?', t2v, { hint: 'A negative times a negative is positive.' }));
    var parts = [t1v]; if (b2) parts.push(t2v); if (c2) parts.push(c2);
    var sumTxt = N(parts[0]); for (var i = 1; i < parts.length; i++) sumTxt = sumTxt + (parts[i] < 0 ? ' − ' + N(-parts[i]) : ' + ' + N(parts[i]));
    var total = t1v + t2v + c2;
    st.push(S('Add everything: ' + sumTxt + '.', 'Go left to right.', 'What is f(' + N(x0) + ')?', total, { ref: 4, hint: 'Combine the pieces one at a time.' }));
    return { variant: 'main', question: 'f(x) = ' + pstr(cf) + '. Find f(' + N(x0) + ').', steps: st, final: [FS(st[st.length - 1])], data: { cf: cf, x0: x0 } };
  };


  // =====================================================================
  // ZONE D: FUNCTION FAMILIES
  // =====================================================================

  // A lopsided sample function, so different transformations never look equal.
  function Fs(u) { return u * u * u / 5 + u * u / 3 + u + 2; }

  // ---------- 3.2 Transformations ----------
  VARIANTS['3.2'] = [['main', 4], ['word', 1.5], ['equation', 1], ['graph', 1]];
  GENS['3.2'] = function (R, o) {
    var v = pickVariant(R, o, VARIANTS['3.2']);
    var slide = function (h) { return h > 0 ? 'Right ' + h : 'Left ' + (-h); };
    var shift = function (k) { return k > 0 ? 'Up ' + k : 'Down ' + (-k); };
    if (v === 'word') {
      var n = R.int(2, 6);
      var ex = R.pick([
        { q: 'Pilar’s allowance at age t is a(t). Her sister is ' + n + ' years younger. Write her sister’s allowance.', io: 'in', right: ['a(t − ' + n + ')', function (t) { return Fs(t - n); }],
          wr: [['a(t) − ' + n, function (t) { return Fs(t) - n; }], ['a(t + ' + n + ')', function (t) { return Fs(t + n); }], [n + 'a(t)', function (t) { return n * Fs(t); }]], why: 'When Pilar is t, her sister is t − ' + n + '. Put the sister’s age into the same machine.' },
        { q: 'Pilar’s allowance at age t is a(t). Her brother is ' + n + ' years older. Write her brother’s allowance.', io: 'in', right: ['a(t + ' + n + ')', function (t) { return Fs(t + n); }],
          wr: [['a(t) + ' + n, function (t) { return Fs(t) + n; }], ['a(t − ' + n + ')', function (t) { return Fs(t - n); }], [n + 'a(t)', function (t) { return n * Fs(t); }]], why: 'When Pilar is t, her brother is t + ' + n + '.' },
        { q: 'Pilar’s allowance at age t is a(t). Her dad adds $' + n + ' to it every week. Write her new allowance.', io: 'out', right: ['a(t) + ' + n, function (t) { return Fs(t) + n; }],
          wr: [['a(t + ' + n + ')', function (t) { return Fs(t + n); }], ['a(t) − ' + n, function (t) { return Fs(t) - n; }], [n + 'a(t)', function (t) { return n * Fs(t); }]], why: 'The age is the same. Only the money changes.' },
        { q: 'c(x) is the cost of x tickets. A coupon takes $' + n + ' off the total. Write the new cost.', io: 'out', right: ['c(x) − ' + n, function (t) { return Fs(t) - n; }],
          wr: [['c(x − ' + n + ')', function (t) { return Fs(t - n); }], ['c(x) + ' + n, function (t) { return Fs(t) + n; }], [n + 'c(x)', function (t) { return n * Fs(t); }]], why: 'The number of tickets is the same. Only the total cost changes.' },
        { q: 'c(x) is the cost of x tickets. The prices all double. Write the new cost.', io: 'out', right: ['2c(x)', function (t) { return 2 * Fs(t); }],
          wr: [['c(2x)', function (t) { return Fs(2 * t); }], ['c(x) + 2', function (t) { return Fs(t) + 2; }], ['c(x + 2)', function (t) { return Fs(t + 2); }]], why: 'Every cost is multiplied by 2. That happens to the output.' },
        { q: 'h(t) is a plant’s height after t days. A second plant was planted ' + n + ' days later. Write its height.', io: 'in', right: ['h(t − ' + n + ')', function (t) { return Fs(t - n); }],
          wr: [['h(t) − ' + n, function (t) { return Fs(t) - n; }], ['h(t + ' + n + ')', function (t) { return Fs(t + n); }], ['h(t) + ' + n, function (t) { return Fs(t) + n; }]], why: 'After t days, the second plant has only grown for t − ' + n + ' days.' }
      ]);
      var w1 = S('Decide what changes: the input (inside) or the output (outside).', ex.io === 'in' ? 'The story changes the age or time that goes in.' : 'The story changes the amount that comes out.', 'What changes?',
        C(ex.io === 'in' ? 'The input (inside the brackets)' : 'The output (outside the brackets)', [ex.io === 'in' ? 'The output (outside the brackets)' : 'The input (inside the brackets)']), { ref: 5, hint: 'Is it the age or time that is different, or the money or amount?' });
      var w2 = S('Write it.', ex.why, 'Which one is right?', C(ex.right, ex.wr), { ref: 5, hint: 'Inside changes the input. Outside changes the output.' });
      return { variant: v, question: ex.q, steps: [w1, w2], final: [FS(w2)], data: { right: ex.right[0] } };
    }
    if (v === 'equation') {
      var h = R.nz(-5, 5), k = R.nz(-6, 6), a = R.pick([-1, 2, -2, 3, -3]);
      var gt = function (A, H, K) { return 'g(x) = ' + coef(A) + 'f(' + facBare(H) + ')' + tail(K); };
      var gf = function (A, H, K) { return function (x) { return A * Fs(x - H) + K; }; };
      var aDesc = a === -1 ? 'flip it over the x-axis' : a < 0 ? 'stretch it by ' + (-a) + ' and flip it over the x-axis' : 'stretch it by ' + a;
      var desc = 'Start with f(x). Slide it ' + (h > 0 ? 'right ' + h : 'left ' + (-h)) + ', ' + aDesc + ', then move it ' + (k > 0 ? 'up ' + k : 'down ' + (-k)) + '.';
      var e1 = S('Sliding ' + (h > 0 ? 'right' : 'left') + ' changes the inside. Inside does the opposite of what it looks like.', h > 0 ? 'x − ' + h + ' slides right.' : 'x + ' + (-h) + ' slides left.',
        'What goes inside f?', C(facBare(h), [facBare(-h)]), { ref: 0, hint: 'Right means minus inside. Left means plus inside.' });
      var e2 = S('Moving ' + (k > 0 ? 'up' : 'down') + ' happens outside, at the end.', 'Outside does exactly what it says.', 'What goes at the end?', C(tail(k).trim(), [tail(-k).trim()]), { ref: 2, hint: 'Up is plus. Down is minus.' });
      var e3 = S('The stretch and flip go in front.', 'A minus in front flips it over the x-axis.', 'Which equation matches?', C([gt(a, h, k), gf(a, h, k)], [[gt(a, -h, k), gf(a, -h, k)], [gt(a, h, -k), gf(a, h, -k)], [gt(-a, h, k), gf(-a, h, k)], [gt(a, k, h), gf(a, k, h)]]),
        { ref: 1, hint: 'Check the inside, the end and the front, one at a time.' });
      return { variant: v, question: desc + ' Which equation matches?', steps: [e1, e2, e3], final: [FS(e3)], data: { a: a, h: h, k: k } };
    }
    if (v === 'graph') {
      var par = R.pick(['sq', 'abs']);
      var A2 = R.pick([1, -1, 2, -2]), H2 = R.int(-4, 4), K2 = R.int(-5, 5);
      var P = par === 'sq' ? function (u) { return u * u; } : function (u) { return Math.abs(u); };
      var g = function (x) { return A2 * P(x - H2) + K2; };
      var txt = function (A, H, K) { return 'g(x) = ' + coef(A) + (par === 'sq' ? (H === 0 ? 'x²' : '(' + facBare(H) + ')²') : '|' + facBare(H) + '|') + tail(K); };
      var gfn = function (A, H, K) { return function (x) { return A * P(x - H) + K; }; };
      var spec = { x: [-8, 8], y: [-10, 10], xStep: 1, yStep: 2, curves: [{ f: P, color: 'c4', dash: true, label: par === 'sq' ? 'x²' : '|x|' }, { f: g, draw: true }],
        points: [{ x: H2, y: K2 }, { x: H2 + 1, y: K2 + A2 }] };
      var gs = [];
      gs.push(S('Find the tip of the solid graph.', 'The parent’s tip is at (0, 0). Where it moved tells you the slide.', 'What is the x of the tip?', H2, { ref: 3, hint: 'Read how far left or right the tip is.' }));
      gs.push(S('Read the y of the tip.', 'Up and down moves come from the number at the end.', 'What is the y of the tip?', K2, { ref: 4, hint: 'Read how high or low the tip is.' }));
      gs.push(S('Go 1 to the right of the tip. Count how far the graph goes up or down.', 'For the parent it goes up 1. A stretch makes it more, a flip makes it negative.', 'How far up (or down, as a negative)?', A2,
        { ref: 1, hint: 'Down counts as negative.' }));
      gs.push(S('Put it together.', 'Inside does the opposite: a tip at x = ' + N(H2) + ' means ' + (H2 === 0 ? 'x' : facBare(H2)) + ' inside.', 'Which equation matches?',
        C([txt(A2, H2, K2), gfn(A2, H2, K2)], [[txt(A2, -H2, K2), gfn(A2, -H2, K2)], [txt(A2, H2, -K2), gfn(A2, H2, -K2)], [txt(-A2, H2, K2), gfn(-A2, H2, K2)], [txt(A2, K2, H2), gfn(A2, K2, H2)]]),
        { hint: 'Tip at (h, k) means (x − h) inside and + k at the end.' }));
      return { variant: v, question: 'The dashed graph is the parent. Which equation gives the solid graph?', graph: spec, steps: gs, final: [FS(gs[3])], data: { par: par, a: A2, h: H2, k: K2 } };
    }
    var a3 = R.pick([-3, -2, -1, 2, 3, 1]), b3 = R.chance(0.25) ? -1 : 1, h3 = R.nz(-6, 6), k3 = R.nz(-6, 6);
    if (a3 === 1 && b3 === 1) a3 = R.pick([-2, 2, 3]);
    var x0 = R.nz(-5, 5), y0 = R.nz(-5, 5);
    var inside = b3 < 0 ? M + '(' + facBare(h3) + ')' : facBare(h3);
    var gS = 'g(x) = ' + coef(a3) + 'f(' + inside + ')' + tail(k3);
    var nx = b3 > 0 ? x0 + h3 : -x0 + h3, ny = a3 * y0 + k3;
    var steps = [];
    steps.push(S('Look inside: ' + facBare(h3) + '.', 'Inside does the opposite of what it looks like. ' + (h3 > 0 ? 'Minus ' + h3 + ' moves right.' : 'Plus ' + (-h3) + ' moves left.'), 'Which way does it slide?',
      C(slide(h3), [slide(-h3), shift(-Math.abs(h3)), shift(Math.abs(h3))]), { ref: 0, hint: 'Minus inside slides right. Plus inside slides left.' }));
    if (b3 < 0) steps.push(S('Look at the minus inside, in front of the brackets.', 'A minus on the input swaps left and right.', 'What does it do?', C('Flips it over the y-axis', ['Flips it over the x-axis', 'Slides it left']),
      { hint: 'A minus inside flips sideways.' }));
    if (a3 !== 1) {
      var aDesc3 = a3 === -1 ? 'Flip over the x-axis' : a3 < 0 ? 'Stretch by ' + (-a3) + ' and flip over the x-axis' : 'Stretch by ' + a3;
      steps.push(S('Look at the ' + N(a3) + ' in front.', (Math.abs(a3) > 1 ? 'The ' + Math.abs(a3) + ' makes it ' + Math.abs(a3) + ' times as tall. ' : '') + (a3 < 0 ? 'The minus flips it upside down.' : ''), 'What does ' + N(a3) + ' do?',
        C(aDesc3, ['Move down ' + Math.abs(a3), 'Stretch by ' + Math.abs(a3) + ' and flip over the y-axis', 'Flip over the x-axis', 'Stretch by ' + Math.abs(a3)]), { ref: 1, hint: 'The number in front stretches. A minus in front flips upside down.' }));
    }
    steps.push(S('Look at the ' + tail(k3).trim() + ' at the end.', 'Outside does exactly what it says.', 'Which way does it move?', C(shift(k3), [shift(-k3), slide(k3), slide(-k3)]), { ref: 2, hint: 'Plus at the end moves up. Minus moves down.' }));
    steps.push(S(b3 > 0 ? 'Move the x of (' + N(x0) + ', ' + N(y0) + '): ' + plus(x0, h3) + '.' : 'Move the x of (' + N(x0) + ', ' + N(y0) + '). First flip: ' + N(x0) + ' becomes ' + N(-x0) + '. Then slide: ' + plus(-x0, h3) + '.',
      h3 > 0 ? 'Sliding right adds ' + h3 + ' to x.' : 'Sliding left takes ' + (-h3) + ' away from x.', 'What is the new x?', nx, { ref: 3, hint: 'Only the inside changes affect x.' }));
    steps.push(S(a3 !== 1 ? 'Move the y: ' + N(y0) + ' × ' + NP(a3) + ' = ' + N(a3 * y0) + ', then ' + plus(a3 * y0, k3) + '.' : 'Move the y: ' + plus(y0, k3) + '.', a3 !== 1 ? 'Multiply first, then add.' : 'Only the number at the end changes y.', 'What is the new y?', ny,
      { ref: 4, hint: 'Only the outside changes affect y: multiply by the front number, then add the end number.' }));
    var sample = function (u) { return y0 + (u - x0) * 0.6 + (u - x0) * (u - x0) * 0.1; };
    return { variant: 'main', question: gS + '. Describe each change, then find where the point (' + N(x0) + ', ' + N(y0) + ') on f goes.', steps: steps,
      final: [FS(steps[steps.length - 2]), FS(steps[steps.length - 1])], data: { a: a3, b: b3, h: h3, k: k3, x0: x0, y0: y0, sample: sample } };
  };

  // ---------- 3.3 Piecewise functions ----------
  var STORE33 = [{ store: 'Pizza Palace', item: 'pizza', items: 'pizzas', p: [10, 14], d: [1, 3] }, { store: 'Shirt Shack', item: 'T-shirt', items: 'T-shirts', p: [12, 20], d: [2, 4] },
    { store: 'Cupcake Corner', item: 'cupcake', items: 'cupcakes', p: [3, 5], d: [1, 1] }, { store: 'Ticket Town', item: 'ticket', items: 'tickets', p: [15, 25], d: [2, 5] }];
  var EXTRA33 = [{ q: function (B, L, r) { return 'Parking costs $' + B + ' for up to ' + L + ' hours. After that, it’s $' + r + ' for each extra hour.'; }, u: 'hours' },
    { q: function (B, L, r) { return 'A phone plan costs $' + B + ' for up to ' + L + ' GB of data, then $' + r + ' for each extra GB.'; }, u: 'GB' },
    { q: function (B, L, r) { return 'Shipping costs $' + B + ' for packages up to ' + L + ' pounds, then $' + r + ' for each extra pound.'; }, u: 'pounds' }];
  VARIANTS['3.3'] = [['main', 3], ['formula', 1.5], ['graph', 1], ['story', 1.5]];
  function ruleText(m, b) { return m === 0 ? N(b) : lin(m, b); }
  GENS['3.3'] = function (R, o) {
    var v = pickVariant(R, o, VARIANTS['3.3']);
    if (v === 'story') {
      var ex = R.pick(EXTRA33), B = R.int(3, 40), L = R.int(2, 6), r = R.int(2, 10), e = R.int(2, 5);
      var x2 = L + e, c1 = B, c2 = B + r * e;
      var flat = '$' + B + ' flat', more = '$' + B + ' plus $' + r + ' for each extra';
      var s1 = S('Where does ' + L + ' belong?', '“Up to ' + L + '” includes ' + L + '.', 'Which rule applies to ' + L + ' ' + ex.u + '?', C(flat, [more]), { ref: 0, hint: '“Up to” means that number is included.' });
      var s2 = S('Use only that rule.', 'It’s a flat price, so the amount doesn’t matter.', 'What is the cost for ' + L + ' ' + ex.u + '?', c1, { ref: 1, hint: 'The flat price covers everything up to ' + L + '.' });
      var s3 = S('Where does ' + x2 + ' belong?', x2 + ' is more than ' + L + '.', 'Which rule applies to ' + x2 + ' ' + ex.u + '?', C(more, [flat]), { ref: 2, hint: 'Is ' + x2 + ' past the limit?' });
      var s4 = S('Count the extra: ' + x2 + ' − ' + L + ' = ' + e + '. Then ' + B + ' + ' + r + ' × ' + e + '.', 'You pay the base price, plus the extra part.', 'What is the cost for ' + x2 + ' ' + ex.u + '?', c2,
        { ref: 3, hint: 'Base price plus (extra amount × price per extra).' });
      return { variant: v, question: ex.q(B, L, r) + ' Find the cost for ' + L + ' and for ' + x2 + ' ' + ex.u + '.', steps: [s1, s2, s3, s4], final: [FS(s2, 'Cost for ' + L + ' ' + ex.u + '?'), FS(s4, 'Cost for ' + x2 + ' ' + ex.u + '?')],
        data: { kind: 'story', B: B, L: L, r: r, x: [L, x2], ans: [c1, c2] } };
    }
    if (v === 'formula' || v === 'graph') {
      var three = v === 'formula' && R.chance(0.4);
      var pieces = [];
      var B1 = R.int(-3, 3), B2 = B1 + R.int(2, 4);
      var mkRule = function () { return { m: R.int(-3, 3), b: R.int(-6, 8) }; };
      var n = three ? 3 : 2;
      for (var i = 0; i < n; i++) pieces.push(mkRule());
      var texts = pieces.map(function (p) { return ruleText(p.m, p.b); });
      if (new Set(texts).size !== texts.length) retry();
      var leftIncl = R.chance(0.5), rightIncl = R.chance(0.5);
      var conds, inPiece;
      if (!three) {
        conds = leftIncl ? ['x ≤ ' + N(B1), 'x > ' + N(B1)] : ['x < ' + N(B1), 'x ≥ ' + N(B1)];
        inPiece = function (x) { return (leftIncl ? x <= B1 : x < B1) ? 0 : 1; };
      } else {
        conds = [leftIncl ? 'x ≤ ' + N(B1) : 'x < ' + N(B1), (leftIncl ? N(B1) + ' < x' : N(B1) + ' ≤ x') + (rightIncl ? ' < ' + N(B2) : ' ≤ ' + N(B2)), rightIncl ? 'x ≥ ' + N(B2) : 'x > ' + N(B2)];
        inPiece = function (x) { if (leftIncl ? x <= B1 : x < B1) return 0; if (rightIncl ? x < B2 : x <= B2) return 1; return 2; };
      }
      var ev = function (x) { var p = pieces[inPiece(x)]; return p.m * x + p.b; };
      var bnd = three ? R.pick([B1, B2]) : B1;
      var other = three ? R.pick([B1 - R.int(1, 3), B2 + R.int(1, 3), B1 + 1]) : (R.chance(0.5) ? B1 - R.int(1, 3) : B1 + R.int(1, 3));
      if (other === bnd) retry();
      var inputs = R.shuffle([bnd, other]);
      var body = pieces.map(function (p, i2) { return texts[i2] + '|' + conds[i2]; }).join('|');
      var evText = function (x) { var p = pieces[inPiece(x)]; return p.m === 0 ? 'It is a plain number, so f(' + N(x) + ') = ' + N(p.b) + '.' : 'Put it in: ' + coef(p.m) + '(' + N(x) + ')' + tail(p.b) + '.'; };
      if (v === 'graph') {
        // two pieces drawn with dots at the boundary
        var yl = pieces[0].m * B1 + pieces[0].b, yr = pieces[1].m * B1 + pieces[1].b;
        if (yl === yr) retry();
        var lo = B1 - 4, hi = B1 + 4;
        var ys = [pieces[0].m * lo + pieces[0].b, yl, yr, pieces[1].m * hi + pieces[1].b];
        var ymin = Math.min.apply(null, ys) - 2, ymax = Math.max.apply(null, ys) + 2;
        var spec = { x: [lo, hi], y: [ymin, ymax], xStep: 1, yStep: niceStep(ymax - ymin, 8) < 1 ? 1 : niceStep(ymax - ymin, 8),
          lines: [{ pts: [[lo, ys[0]], [B1, yl]] }, { pts: [[B1, yr], [hi, ys[3]]] }],
          points: [{ x: B1, y: yl, open: !leftIncl }, { x: B1, y: yr, open: leftIncl }] };
        if (spec.yStep > 1 && (yl % spec.yStep || yr % spec.yStep)) spec.yStep = 1;
        var oth = other;
        var gy = ev(oth);
        if (gy < ymin || gy > ymax) retry();
        var gs1 = S('At x = ' + N(B1) + ' there are two dots. The filled dot is the one that counts.', 'An open dot means that point is not included.', 'What is f(' + N(B1) + ')?', ev(B1),
          { ref: 4, hint: 'Read the height of the filled (solid) dot.' });
        var gs2 = S('Now x = ' + N(oth) + '. Find ' + N(oth) + ' on the bottom, go to the graph, then across.', 'Only one piece is above or below x = ' + N(oth) + '.', 'What is f(' + N(oth) + ')?', gy,
          { hint: 'Go straight up or down from ' + N(oth) + ' to the line, then read across.' });
        return { variant: v, question: 'Use the graph. Find f(' + N(B1) + ') and f(' + N(oth) + ').', graph: spec, steps: [gs1, gs2], final: [FS(gs1), FS(gs2)],
          data: { kind: 'pw', pieces: pieces, B1: B1, B2: B2, leftIncl: leftIncl, rightIncl: rightIncl, three: false, x: [B1, oth], ans: [ev(B1), gy] } };
      }
      var steps = [];
      inputs.forEach(function (x) {
        steps.push(S('Find the piece where x = ' + N(x) + ' belongs. Check the inequalities, especially ≤ and <.', 'A line under the sign means that number is included.', 'Which rule does x = ' + N(x) + ' use?',
          C(texts[inPiece(x)], texts.filter(function (t, i3) { return i3 !== inPiece(x); })), { ref: x === bnd ? 0 : 2, hint: 'Test ' + N(x) + ' in each condition. Only one is true.' }));
        steps.push(S(evText(x), 'Use only that one rule.', 'What is f(' + N(x) + ')?', ev(x), { ref: x === bnd ? 1 : 3, hint: 'Put ' + N(x) + ' into the rule you picked.' }));
      });
      return { variant: v, question: 'f(x) = [[pw:' + body + ']] Find f(' + N(inputs[0]) + ') and f(' + N(inputs[1]) + ').', steps: steps, final: [FS(steps[1]), FS(steps[3])],
        data: { kind: 'pw', pieces: pieces, B1: B1, B2: B2, leftIncl: leftIncl, rightIncl: rightIncl, three: three, x: inputs, ans: [ev(inputs[0]), ev(inputs[1])] } };
    }
    var st = R.pick(STORE33);
    var p1 = R.int(st.p[0], st.p[1]), p2 = p1 - R.int(st.d[0], st.d[1]), Nn = R.int(3, 12);
    var cN = p1 * Nn, cN1 = p2 * (Nn + 1), diff = cN1 - cN;
    var steps2 = [];
    steps2.push(S('Where does ' + Nn + ' belong?', '“' + Nn + ' or fewer” includes ' + Nn + '.', 'Which price applies to ' + Nn + ' ' + st.items + '?', C('$' + p1 + ' each', ['$' + p2 + ' each']), { ref: 0, hint: '“Or fewer” includes the number itself.' }));
    steps2.push(S('Find C(' + Nn + '): ' + p1 + ' × ' + Nn + '.', 'Use only the $' + p1 + ' rule.', 'What is C(' + Nn + ')?', cN, { ref: 1, hint: 'Price times how many.' }));
    steps2.push(S('Where does ' + (Nn + 1) + ' belong?', '“' + (Nn + 1) + ' or more” includes ' + (Nn + 1) + '.', 'Which price applies to ' + (Nn + 1) + ' ' + st.items + '?', C('$' + p2 + ' each', ['$' + p1 + ' each']), { ref: 2, hint: 'Is ' + (Nn + 1) + ' in the “or more” group?' }));
    steps2.push(S('Find C(' + (Nn + 1) + '): ' + p2 + ' × ' + (Nn + 1) + '.', 'All ' + (Nn + 1) + ' ' + st.items + ' get the lower price.', 'What is C(' + (Nn + 1) + ')?', cN1, { ref: 3, hint: 'Every one of them gets the new price.' }));
    steps2.push(S('Subtract: ' + cN1 + ' − ' + cN + '.', 'This is how much the ' + (Nn + 1) + 'th ' + st.item + ' changes your total.', 'What is C(' + (Nn + 1) + ') − C(' + Nn + ')?', diff, { ref: 4, hint: 'Second total minus first total. It can be negative.' }));
    var pts = [];
    for (var nn = Math.max(1, Nn - 2); nn <= Nn + 3; nn++) pts.push({ x: nn, y: nn <= Nn ? p1 * nn : p2 * nn });
    var ymx = Math.max.apply(null, pts.map(function (p) { return p.y; })), ymn = Math.min.apply(null, pts.map(function (p) { return p.y; }));
    return { variant: 'main', question: st.store + ' charges $' + p1 + ' per ' + st.item + ' for ' + Nn + ' or fewer. For ' + (Nn + 1) + ' or more, every ' + st.item + ' is $' + p2 + '. Find C(' + (Nn + 1) + ') − C(' + Nn + ').',
      steps: steps2, final: [FS(steps2[1]), FS(steps2[4])],
      solGraph: { x: [pts[0].x - 1, pts[pts.length - 1].x + 1], y: [Math.floor(ymn * 0.85), Math.ceil(ymx * 1.08)], xStep: 1, xLabel: st.items, yLabel: '$', points: pts.map(function (p) { return { x: p.x, y: p.y, label: '$' + p.y }; }) },
      data: { kind: 'price', p1: p1, p2: p2, N: Nn } };
  };

  // ---------- 3.1 Parent functions ----------
  var PAR = {
    abs: { t: '|x|', sym: 'Absolute value bars', shape: 'A V shape', f: function (u) { return Math.abs(u); } },
    sq: { t: 'x²', sym: 'A square (power 2)', shape: 'A U shape', f: function (u) { return u * u; } },
    cube: { t: 'x³', sym: 'A cube (power 3)', shape: 'A curvy S shape', f: function (u) { return u * u * u; } },
    sqrt: { t: '√x', sym: 'A square root sign', shape: 'Half of a sideways U that starts at a point', f: function (u) { return u < 0 ? NaN : Math.sqrt(u); } },
    recip: { t: '1/x', sym: 'x on the bottom of a fraction', shape: 'Two separate curves', f: function (u) { return 1 / u; } },
    lin: { t: 'x', sym: 'Only x to the first power', shape: 'A straight line', f: function (u) { return u; } }
  };
  var PKEYS = ['abs', 'sq', 'cube', 'sqrt', 'recip', 'lin'];
  function parentChoice(R, key, a) {
    var wr = PKEYS.filter(function (k) { return k !== key; }).map(function (k) { return PAR[k].t; });
    wr = R.shuffle(wr).slice(0, 2);
    if (a < 0 && key !== 'lin' && key !== 'recip') wr.unshift(M + PAR[key].t);
    else wr.push(R.pick(PKEYS.filter(function (k) { return k !== key && wr.indexOf(PAR[k].t) < 0; }).map(function (k) { return PAR[k].t; })));
    return C(PAR[key].t, wr);
  }
  function transText(key, a, inside, k) {
    if (key === 'abs') return coef(a) + '|' + inside + '|' + tail(k);
    if (key === 'sq') return coef(a) + '(' + inside + ')²' + tail(k);
    if (key === 'cube') return coef(a) + '(' + inside + ')³' + tail(k);
    if (key === 'sqrt') return coef(a) + '√(' + inside + ')' + tail(k);
    return N(a) + '/(' + inside + ')' + tail(k);
  }
  VARIANTS['3.1'] = [['main', 4], ['graph', 1.5], ['domain', 1]];
  GENS['3.1'] = function (R, o) {
    var v = pickVariant(R, o, VARIANTS['3.1']);
    if (v === 'graph') {
      var key = R.pick(PKEYS), a = R.pick([1, -1]), h = R.int(-3, 3), k = R.int(-3, 3);
      var f = function (x) { return a * PAR[key].f(x - h) + k; };
      var spec = { x: [h - 5, h + 5], y: [k - 6, k + 6], xStep: 1, yStep: 1, curves: [{ f: f, den: key === 'recip' ? function (x) { return x - h; } : null }] };
      if (key === 'recip') spec.vlines = [{ x: h }];
      var s1 = S('Look at the overall shape. Ignore where it sits.', 'Slides and flips move a graph but never change its basic shape.', 'What shape is it?', C(PAR[key].shape, PKEYS.filter(function (x) { return x !== key; }).map(function (x) { return PAR[x].shape; })),
        { hint: 'Picture the graph without the grid. What does it look like?' });
      var s2 = S('Match the shape to its parent.', 'Each parent has its own shape: V for |x|, U for x², S for x³, half a sideways U for √x, two pieces for 1/x, a line for x.', 'What is the parent function?', parentChoice(R, key, 1),
        { ref: 1, hint: 'Use the shape you picked.' });
      return { variant: v, question: 'What is the parent function of this graph?', graph: spec, steps: [s1, s2], final: [FS(s2)], data: { key: key } };
    }
    if (v === 'domain') {
      var key2 = R.pick(['sqrt', 'recip']), c = R.nz(-8, 8), a2 = R.nz(-3, 3), k2 = R.int(-5, 5);
      var inside2 = facBare(c);
      var gS = 'g(x) = ' + transText(key2, a2, inside2, k2);
      var d1 = S('Set the inside equal to 0: ' + inside2 + ' = 0.', key2 === 'sqrt' ? 'The inside of a square root can’t be negative.' : 'The bottom of a fraction can’t be 0.', 'What x makes the inside 0?', c,
        { ref: 3, hint: 'Solve ' + inside2 + ' = 0.' });
      var good = key2 === 'sqrt' ? 'x ≥ ' + N(c) : 'x ≠ ' + N(c);
      var d2 = S(key2 === 'sqrt' ? 'The inside must be 0 or more.' : 'Every x works except that one.', key2 === 'sqrt' ? 'At x = ' + N(c) + ' the inside is 0, which is allowed.' : 'At x = ' + N(c) + ' you would divide by 0.', 'What is the domain?',
        C(good, key2 === 'sqrt' ? ['x > ' + N(c), 'x ≤ ' + N(c), 'x ≥ ' + N(-c), 'All real numbers'] : ['x ≠ ' + N(-c), 'x > ' + N(c), 'All real numbers']), { hint: key2 === 'sqrt' ? 'Square root: inside ≥ 0.' : 'Fraction: bottom ≠ 0.' });
      return { variant: v, question: 'What is the domain of ' + gS + '?', steps: [d1, d2], final: [FS(d2)], data: { key: key2, c: c, a: a2, k: k2 } };
    }
    var key3 = R.pick(PKEYS);
    var a3 = R.nz(-3, 3), m = R.int(1, 7), n = R.int(-9, 9), k3 = R.int(-5, 5);
    var inside = lin(m, -n);
    var keyX = n / m;
    var hs = key3 === 'lin' ? 'h(x) = ' + lin(a3 * m, k3) : 'h(x) = ' + transText(key3, a3, inside, k3);
    var steps = [];
    steps.push(S('Look for the special symbol or power.', 'Each parent has its own symbol: bars, a square, a cube, a root, a fraction, or plain x.', 'What is the main symbol?',
      C(PAR[key3].sym, R.shuffle(PKEYS.filter(function (x) { return x !== key3; })).slice(0, 3).map(function (x) { return PAR[x].sym; })), { ref: 0, hint: 'Ignore the numbers. What is wrapped around the x?' }));
    steps.push(S('Take away the extra numbers and signs.', 'Those only flip, stretch and slide it. The family stays the same.', 'What is the parent?', parentChoice(R, key3, a3), { ref: 1, hint: 'The parent is the plain shape with no extra numbers.' }));
    var setInside = 'Set the inside equal to 0: ' + inside + ' = 0' + (m > 1 ? ', so ' + m + 'x = ' + N(n) : '') + '.';
    var divWhy = m > 1 ? 'Divide both sides by ' + m + '.' : 'Solve for x.';
    if (key3 === 'abs' || key3 === 'sq') {
      var shapeW = key3 === 'abs' ? 'V' : 'U';
      steps.push(S('Look at the sign in front.', '|x| is a V and x² is a U. A minus in front flips it over.', 'Which way does the ' + shapeW + ' open?', C(a3 > 0 ? 'Up' : 'Down', [a3 > 0 ? 'Down' : 'Up']), { ref: 2, hint: 'Minus in front: opens down.' }));
      steps.push(S('The tip is where the inside is 0. ' + setInside, divWhy, 'The tip is at x = ?', keyX, { ref: 3, fmt: 'frac', hint: 'Make the inside equal 0 and solve.' }));
    } else if (key3 === 'cube') {
      steps.push(S('Look at the sign in front.', 'x³ rises from left to right. A minus in front flips it.', 'Going left to right, does it rise or fall?', C(a3 > 0 ? 'Rises' : 'Falls', [a3 > 0 ? 'Falls' : 'Rises']), { ref: 2, hint: 'Minus in front: it falls.' }));
      steps.push(S('The center point is where the inside is 0. ' + setInside, divWhy, 'The center is at x = ?', keyX, { ref: 3, fmt: 'frac', hint: 'Make the inside equal 0 and solve.' }));
    } else if (key3 === 'sqrt') {
      steps.push(S('A square root needs the inside to be 0 or more. ' + setInside, divWhy, 'Where does the graph start? x = ?', keyX, { ref: 3, fmt: 'frac', hint: 'Make the inside equal 0 and solve.' }));
      steps.push(S('Write the domain.', 'The inside can be 0 or bigger, so x can be ' + NF(keyX) + ' or bigger.', 'What is the domain?', C('x ≥ ' + NF(keyX), ['x > ' + NF(keyX), 'x ≤ ' + NF(keyX), 'All real numbers']),
        { hint: 'Square root: inside ≥ 0.' }));
    } else if (key3 === 'recip') {
      steps.push(S('You can’t divide by 0. ' + setInside, divWhy, 'Vertical asymptote at x = ?', keyX, { ref: 3, fmt: 'frac', hint: 'Find the x that makes the bottom 0.' }));
      steps.push(S('Write the domain.', 'Every x works except the one that makes the bottom 0.', 'What is the domain?', C('x ≠ ' + NF(keyX), ['x > ' + NF(keyX), 'All real numbers', 'x ≠ ' + NF(-keyX)]),
        { hint: 'Fraction: the bottom can’t be 0.' }));
    } else {
      steps.push(S('Find the slope: the number in front of x.', 'A line is the parent x, stretched and slid.', 'What is the slope?', a3 * m, { hint: 'The number attached to x, sign included.' }));
      steps.push(S('Look at the sign of the slope.', 'Positive slope rises. Negative slope falls.', 'Going left to right, does the line rise or fall?', C(a3 * m > 0 ? 'Rises' : 'Falls', [a3 * m > 0 ? 'Falls' : 'Rises']), { ref: 2, hint: 'Positive: rises.' }));
    }
    var fn = key3 === 'lin' ? function (x) { return a3 * m * x + k3; } : function (x) { return a3 * PAR[key3].f(m * x - n) + k3; };
    var spec3 = { x: [Math.floor(keyX) - 4, Math.floor(keyX) + 5], y: [k3 - 8, k3 + 8], xStep: 1, yStep: 2, curves: [{ f: fn, den: key3 === 'recip' ? function (x) { return m * x - n; } : null }] };
    var QX = { abs: 'Which way does it open, and where is its tip?', sq: 'Which way does it open, and where is its vertex?', cube: 'Where is its center point?',
      sqrt: 'What is its domain?', recip: 'What is its domain?', lin: 'Does it rise or fall?' };
    return { variant: 'main', question: 'What is the parent function of ' + hs + '? ' + QX[key3], steps: steps,
      final: key3 === 'abs' || key3 === 'sq' ? [FS(steps[1]), FS(steps[3]), FS(steps[2])] : [FS(steps[1]), FS(steps[3])], solGraph: spec3,
      data: { key: key3, a: a3, m: m, n: n, k: k3 } };
  };

  // ---------- 3.4 Choosing a model ----------
  var MINI34 = [
    ['A school gains 50 students a year for 5 years, then stays flat.', 'Piecewise'], ['Parking is $2 an hour for the first 3 hours, then a flat $10 for the day.', 'Piecewise'],
    ['A plant grows exactly 2 cm every week.', 'Linear'], ['A pool fills with 30 gallons every minute.', 'Linear'],
    ['A video’s views double every day.', 'Exponential'], ['A savings account grows 5% every year.', 'Exponential']
  ];
  VARIANTS['3.4'] = [['main', 3], ['table', 1.5], ['story', 1.5], ['graph', 1]];
  GENS['3.4'] = function (R, o) {
    var v = pickVariant(R, o, VARIANTS['3.4']);
    var TYPES = ['Linear', 'Quadratic', 'Exponential', 'Piecewise'];
    if (v === 'table') {
      var type = R.pick(['Linear', 'Quadratic', 'Exponential']), ys;
      if (type === 'Linear') { var m = R.nz(-8, 8), c = R.int(-5, 20); ys = [0, 1, 2, 3, 4].map(function (x) { return m * x + c; }); }
      else if (type === 'Quadratic') { var qd = R.nz(-3, 3), l = R.int(-5, 5), c2 = R.int(-5, 10); ys = [0, 1, 2, 3, 4].map(function (x) { return qd * x * x + l * x + c2; }); }
      else if (R.chance(0.7)) { var bb = R.pick([2, 3]), aa = R.int(1, 5); ys = [0, 1, 2, 3, 4].map(function (x) { return aa * pw(bb, x); }); }
      else { var mm = R.int(1, 3); ys = [16 * mm, 8 * mm, 4 * mm, 2 * mm, mm]; }
      var d1 = ys.slice(1).map(function (y, i) { return y - ys[i]; });
      var d2 = d1.slice(1).map(function (y, i) { return y - d1[i]; });
      var same = function (a) { return a.every(function (x) { return Math.abs(x - a[0]) < 1e-12; }); };
      var rat = ys.slice(1).map(function (y, i) { return ys[i] ? y / ys[i] : NaN; });
      var lin1 = same(d1), quad1 = !lin1 && same(d2), exp1 = !lin1 && !quad1 && rat.every(isFinite) && same(rat);
      var real = lin1 ? 'Linear' : quad1 ? 'Quadratic' : exp1 ? 'Exponential' : null;
      if (real !== type) retry();
      var st = [];
      st.push(S('Find the first differences: subtract each y from the next one.', 'Equal first differences mean linear.', 'What is ' + N(ys[1]) + ' − ' + NP(ys[0]) + '?', d1[0], { hint: 'Second y minus first y.' }));
      st.push(S('Check all the first differences: ' + d1.map(function (x) { return N(x); }).join(', ') + '.', 'If they all match, it is linear.', 'Are the first differences all the same?', YN(lin1), { hint: 'Compare the list.' }));
      if (!lin1) {
        st.push(S('Find the second differences: the differences of those differences.', 'Equal second differences mean quadratic.', 'Are the second differences all the same?', YN(quad1), { hint: 'Subtract each first difference from the next.' }));
        if (!quad1) st.push(S('Now divide each y by the one before it.', 'Equal ratios mean exponential.', 'Are the ratios all the same?', YN(exp1), { hint: 'Second y ÷ first y, third ÷ second, and so on.' }));
      }
      st.push(S('Decide.', 'Equal first differences: linear. Equal second differences: quadratic. Equal ratios: exponential.', 'Which model fits the table?', C(type, ['Linear', 'Quadratic', 'Exponential']),
        { ref: 0, hint: 'Use your yes/no answers.' }));
      return { variant: v, question: 'Which model fits this table: linear, quadratic or exponential?\n' + tbl([['x', 0, 1, 2, 3, 4], ['y'].concat(ys)]), steps: st, final: [FS(st[st.length - 1])], data: { ys: ys, type: type } };
    }
    if (v === 'story') {
      var s0 = R.int(5, 20), rr = R.int(2, 6), Dd = R.int(5, 20), T = R.int(2, 6), start = R.int(2, 9) * 100;
      var bank = [
        { q: 'A tank starts with ' + s0 + ' gallons and gains ' + rr + ' gallons each minute until it is full at ' + (s0 + rr * Dd) + ' gallons. t is the time in minutes.', type: 'Linear', dom: '0 ≤ t ≤ ' + Dd,
          bad: ['All real numbers', 't ≥ 0', '0 ≤ t ≤ ' + (s0 + rr * Dd)], why: 'It starts at t = 0 and is full after (' + (s0 + rr * Dd) + ' − ' + s0 + ') ÷ ' + rr + ' = ' + Dd + ' minutes.' },
        { q: 'A video has ' + start + ' views, and its views triple every day. t is the time in days.', type: 'Exponential', dom: 't ≥ 0', bad: ['All real numbers', 't ≤ 0', '0 ≤ t ≤ 3'], why: 'Time starts at 0 when the video is posted.' },
        { q: 'A ball is thrown up. Its height is h(t) = −16t² + ' + (16 * T) + 't feet after t seconds.', type: 'Quadratic', dom: '0 ≤ t ≤ ' + T, bad: ['All real numbers', 't ≥ 0', '0 ≤ t ≤ ' + (16 * T)],
          why: 'It lands when −16t(t − ' + T + ') = 0, at t = ' + T + '.' },
        { q: 'A school has ' + start + ' students. It gains 50 students a year for 5 years, then stays the same. t is the time in years.', type: 'Piecewise', dom: 't ≥ 0', bad: ['0 ≤ t ≤ 5', 'All real numbers', 't ≤ 5'],
          why: 'The story keeps going after year 5. It just stays flat.' }
      ];
      var b = R.pick(bank);
      var s1 = S('Picture what happens over time.', 'Steady steps: linear. Up then down: quadratic. Multiplying: exponential. Rule changes: piecewise.', 'Which model fits best?', C(b.type, TYPES.filter(function (x) { return x !== b.type; })),
        { ref: 0, hint: 'Does it add, multiply, go up and down, or change rules?' });
      var s2 = S('Pick a domain that makes sense in the story.', b.why, 'What is the domain?', C(b.dom, b.bad), { ref: 2, hint: 'Think about when the story starts and when it ends.' });
      return { variant: v, question: b.q + ' Which model fits, and what domain makes sense?', steps: [s1, s2], final: [FS(s1), FS(s2)], data: { type: b.type } };
    }
    if (v === 'graph') {
      var gt = R.pick(TYPES), f;
      var spec = { x: [0, 8], y: [0, 20], xStep: 1, yStep: 2 };
      if (gt === 'Linear') { var sl = R.int(1, 2), b0 = R.int(1, 4); f = function (x) { return b0 + sl * x; }; spec.curves = [{ f: f }]; }
      else if (gt === 'Quadratic') { var top = R.int(12, 18), mid = 4; f = function (x) { return top - top / 16 * (x - mid) * (x - mid); }; spec.curves = [{ f: f, from: 0, to: 8 }]; }
      else if (gt === 'Exponential') { var a0 = R.pick([1, 1.5, 2]); f = function (x) { return a0 * Math.pow(1.4, x); }; spec.curves = [{ f: f, from: 0 }]; }
      else { var br = R.int(3, 5), rate = R.int(2, 3); spec.lines = [{ pts: [[0, 2], [br, 2 + rate * br], [8, 2 + rate * br]] }]; }
      var SH = { Linear: 'A straight line', Quadratic: 'An arch that goes up, then down', Exponential: 'A curve that rises faster and faster', Piecewise: 'Two different pieces joined together' };
      var g1 = S('Describe the shape.', 'Each model has its own shape.', 'What does the graph look like?', C(SH[gt], TYPES.filter(function (x) { return x !== gt; }).map(function (x) { return SH[x]; })), { hint: 'Look at the whole graph from left to right.' });
      var g2 = S('Match the shape to a model.', 'Line: linear. Arch: quadratic. Faster and faster: exponential. Pieces: piecewise.', 'Which model is it?', C(gt, TYPES.filter(function (x) { return x !== gt; })), { ref: 0, hint: 'Use the shape you picked.' });
      return { variant: v, question: 'Which kind of model does this graph show?', graph: spec, steps: [g1, g2], final: [FS(g2)], data: { type: gt } };
    }
    var T2 = R.int(2, 6), vv = 16 * T2;
    var minis = R.shuffle(MINI34);
    var m1 = minis[0], m2 = minis.filter(function (x) { return x[1] !== m1[1]; })[0];
    var steps = [];
    steps.push(S('Picture what the ball does.', 'It goes up, stops, then comes down, in one smooth arch.', 'Which type of function?', C('Quadratic', ['Linear', 'Piecewise', 'Exponential']), { ref: 0, hint: 'The t² is a clue.' }));
    steps.push(S('Find when it’s on the ground: −16t² + ' + vv + 't = 0. Factor: −16t(t − ' + T2 + ') = 0.', 'Height 0 means ground. Set each factor to 0.', 'Which two times?', [0, T2],
      { ref: 1, hint: 'Set −16t = 0 and t − ' + T2 + ' = 0.' }));
    steps.push(S('Pick a domain that makes sense.', 'Before 0 it wasn’t thrown yet. After ' + T2 + ' it has already landed.', 'What is the domain?', C('0 ≤ t ≤ ' + T2, ['All real numbers', 't ≥ 0', '0 ≤ t ≤ ' + vv]),
      { ref: 2, hint: 'From the throw to the landing.' }));
    steps.push(S('Another one: ' + m1[0], m1[1] === 'Piecewise' ? 'The rule changes partway through.' : m1[1] === 'Linear' ? 'It adds the same amount each time.' : 'It multiplies by the same amount each time.', 'Which model fits best?',
      C(m1[1], TYPES.filter(function (x) { return x !== m1[1]; })), { ref: 3, hint: 'Adding the same amount, multiplying, or changing rules?' }));
    steps.push(S('Another one: ' + m2[0], m2[1] === 'Piecewise' ? 'The rule changes partway through.' : m2[1] === 'Linear' ? 'It adds the same amount each time.' : 'It multiplies by the same amount each time.', 'Which model fits best?',
      C(m2[1], TYPES.filter(function (x) { return x !== m2[1]; })), { ref: 4, hint: 'Adding the same amount, multiplying, or changing rules?' }));
    return { variant: 'main', question: 'A ball’s height is h(t) = −16t² + ' + vv + 't feet after t seconds. Which model is it, and what domain makes sense?', steps: steps,
      final: [FS(S('', '', '', C('Quadratic', ['Linear', 'Exponential', 'Piecewise'])), 'Which type of function is it?'), FS(steps[2])],
      solGraph: { x: [0, T2], y: [0, Math.ceil(4 * T2 * T2 * 1.15 / 10) * 10 + 10], xStep: 1, curves: [{ f: function (t) { return -16 * t * t + vv * t; }, from: 0, to: T2 }], points: [{ x: 0, y: 0 }, { x: T2, y: 0 }] },
      data: { T: T2, v: vv } };
  };

  // =====================================================================
  // ZONE E: PREREQUISITES
  // =====================================================================

  var TRIPLES = [[3, 4, 5], [6, 8, 10], [5, 12, 13], [8, 15, 17]];
  var FORMULAS0 = [
    { f: 'A = lw', for: 'w', right: 'w = A/l', wrong: ['w = Al', 'w = A − l', 'w = l/A'], how: 'w is multiplied by l. Undo it by dividing by l.' },
    { f: 'd = rt', for: 't', right: 't = d/r', wrong: ['t = dr', 't = d − r', 't = r/d'], how: 't is multiplied by r. Undo it by dividing by r.' },
    { f: 'P = 2l + 2w', for: 'l', right: 'l = (P − 2w)/2', wrong: ['l = P/2 − 2w', 'l = (P + 2w)/2', 'l = P − w'], how: 'Subtract 2w first, then divide by 2.' },
    { f: 'y = mx + b', for: 'x', right: 'x = (y − b)/m', wrong: ['x = y/m − b', 'x = (y + b)/m', 'x = m(y − b)'], how: 'Subtract b first, then divide by m.' },
    { f: 'C = 2πr', for: 'r', right: 'r = C/(2π)', wrong: ['r = 2πC', 'r = C − 2π', 'r = 2π/C'], how: 'r is multiplied by 2π. Divide both sides by 2π.' },
    { f: 'I = Prt', for: 'r', right: 'r = I/(Pt)', wrong: ['r = IPt', 'r = Pt/I', 'r = I − Pt'], how: 'r is multiplied by P and t. Divide by both.' },
    { f: 'V = lwh', for: 'h', right: 'h = V/(lw)', wrong: ['h = Vlw', 'h = lw/V', 'h = V − lw'], how: 'h is multiplied by l and w. Divide by both.' },
    { f: 'A = (1/2)bh', for: 'h', right: 'h = 2A/b', wrong: ['h = A/(2b)', 'h = 2b/A', 'h = Ab/2'], how: 'Multiply both sides by 2, then divide by b.' }
  ];
  function circleEq(h, k, r2) {
    var px = h === 0 ? 'x²' : '(' + facBare(h) + ')²', py = k === 0 ? 'y²' : '(' + facBare(k, 'y') + ')²';
    return px + ' + ' + py + ' = ' + r2;
  }
  function pointSlope(m, x1, y1) {
    var left = y1 === 0 ? 'y' : 'y ' + (y1 > 0 ? '− ' + N(y1) : '+ ' + N(-y1));
    var right = x1 === 0 ? NF(m) + 'x' : (Math.abs(m) === 1 ? (m < 0 ? M : '') : NF(m)) + '(' + facBare(x1) + ')';
    if (x1 === 0 && Math.abs(m) === 1) right = (m < 0 ? M : '') + 'x';
    return left + ' = ' + right;
  }
  function intervalPick(R) {
    var a = R.int(-9, 5), b = a + R.int(1, 8);
    var t = R.pick([
      { d: 'bigger than ' + N(a) + ', up to and including ' + N(b), r: '(' + N(a) + ', ' + N(b) + ']' },
      { d: 'at least ' + N(a) + ' and less than ' + N(b), r: '[' + N(a) + ', ' + N(b) + ')' },
      { d: 'from ' + N(a) + ' to ' + N(b) + ', including both', r: '[' + N(a) + ', ' + N(b) + ']' },
      { d: 'between ' + N(a) + ' and ' + N(b) + ', not including either', r: '(' + N(a) + ', ' + N(b) + ')' },
      { d: 'at least ' + N(a), r: '[' + N(a) + ', ∞)', alt: ['(' + N(a) + ', ∞)', '(−∞, ' + N(a) + ']', '[' + N(a) + ', ∞]'] },
      { d: 'less than ' + N(b), r: '(−∞, ' + N(b) + ')', alt: ['(−∞, ' + N(b) + ']', '(' + N(b) + ', ∞)', '[−∞, ' + N(b) + ')'] }
    ]);
    var all = ['(' + N(a) + ', ' + N(b) + ']', '[' + N(a) + ', ' + N(b) + ')', '[' + N(a) + ', ' + N(b) + ']', '(' + N(a) + ', ' + N(b) + ')'];
    return { desc: t.d, right: t.r, wrong: t.alt || all.filter(function (x) { return x !== t.r; }), a: a, b: b };
  }
  VARIANTS['0'] = [['main', 3], ['dist', 1], ['mid', 1], ['circle', 1], ['slopes', 1], ['line', 1], ['solve', 1], ['interval', 1]];
  GENS['0'] = function (R, o) {
    var v = pickVariant(R, o, VARIANTS['0']);
    var tr = R.pick(TRIPLES), swap = R.chance(0.5);
    var dx = (swap ? tr[1] : tr[0]), dy = (swap ? tr[0] : tr[1]) * R.sign(), dist = tr[2];
    var x1 = R.int(-6, 5), y1 = R.int(-6, 6), x2 = x1 + dx, y2 = y1 + dy;
    var mx = (x1 + x2) / 2, my = (y1 + y2) / 2;
    var slope = dy / dx, perp = -dx / dy;
    var ptxt = '(' + N(x1) + ', ' + N(y1) + ') and (' + N(x2) + ', ' + N(y2) + ')';
    var ch = R.int(-6, 6), ck = R.int(-6, 6), rr = R.int(2, 9);
    var cEq = circleEq(ch, ck, rr * rr);
    var ctr = function (a, b) { return '(' + N(a) + ', ' + N(b) + ')'; };
    var centerC = C(ctr(ch, ck), [ctr(-ch, -ck), ctr(ch, -ck), ctr(-ch, ck), ctr(2 * ch, 2 * ck)]);
    var dS = S('Find the distance. Go across ' + dx + ' and ' + (dy > 0 ? 'up ' : 'down ') + Math.abs(dy) + ': √(' + (dx * dx) + ' + ' + (dy * dy) + ') = √' + (dist * dist) + '.',
      'It’s the Pythagorean theorem: across² + up² = distance².', 'What is the distance?', dist, { ref: 0, hint: 'Square the across and the up, add them, then take the square root.' });
    var mxS = S('Find the midpoint’s x: (' + N(x1) + ' + ' + NP(x2) + ') ÷ 2.', 'The middle is the average.', 'What is x?', mx, { ref: 1, hint: 'Add the two x’s, then divide by 2.' });
    var myS = S('Find the midpoint’s y: (' + N(y1) + ' + ' + NP(y2) + ') ÷ 2.', 'Same thing for y.', 'What is y?', my, { ref: 2, hint: 'Add the two y’s, then divide by 2.' });
    var slS = S('Find the slope: ' + (dy > 0 ? 'up ' : 'down ') + Math.abs(dy) + ' ÷ across ' + dx + ' = ' + N(dy) + '/' + dx + '.', gcd(dx, Math.abs(dy)) > 1 ? N(dy) + '/' + dx + ' shrinks to ' + NF(slope) + '.' : 'Rise over run.',
      'What is the slope?', slope, { ref: 3, fmt: 'frac', hint: 'Rise over run. Down counts as negative.' });
    var pS = S('Find the slope of a perpendicular line.', 'Perpendicular means a square corner. Flip the fraction and change the sign.', 'What is the perpendicular slope?', perp, { ref: 4, fmt: 'frac', hint: 'Flip ' + NF(slope) + ' upside down and change its sign.' });
    var cS = S('Read the circle’s center from ' + cEq + '.', 'The signs flip, just like with zeros.', 'What is the center?', centerC, { ref: 5, hint: '(x − h) means h. (x + h) means −h.' });
    var rS = S('Find the radius: √' + (rr * rr) + '.', 'The number on the right is the radius squared.', 'What is the radius?', rr, { ref: 6, hint: 'Take the square root of the number on the right.' });
    var iv = intervalPick(R);
    var iS = S('Write “' + iv.desc + '” as an interval.', 'A round ( means not included. A square ] means included. ∞ always gets a round bracket.', 'Which one is right?', C(iv.right, iv.wrong),
      { ref: 7, hint: 'Included: square bracket. Not included: round bracket.' });
    var g1 = { x: [Math.min(x1, x2) - 2, Math.max(x1, x2) + 2], y: [Math.min(y1, y2) - 2, Math.max(y1, y2) + 2], xStep: 1, yStep: 1,
      lines: [{ pts: [[x1, y1], [x2, y2]] }, { pts: [[x1, y1], [x2, y1], [x2, y2]], color: 'c4', dash: true }], points: [{ x: x1, y: y1, label: ctr(x1, y1) }, { x: x2, y: y2, label: ctr(x2, y2) }] };
    var g2 = { x: [ch - rr - 2, ch + rr + 2], y: [ck - rr - 2, ck + rr + 2], square: true, xStep: rr > 5 ? 2 : 1, yStep: rr > 5 ? 2 : 1, circles: [{ cx: ch, cy: ck, r: rr }], points: [{ x: ch, y: ck, label: ctr(ch, ck) }] };
    var data = { x1: x1, y1: y1, x2: x2, y2: y2, h: ch, k: ck, r: rr, iv: iv };
    if (v === 'dist') return { variant: v, question: 'Find the distance between ' + ptxt + '.', steps: [dS], final: [FS(dS)], solGraph: g1, data: data };
    if (v === 'mid') return { variant: v, question: 'Find the midpoint of ' + ptxt + '.', steps: [mxS, myS], final: [FS(mxS, 'Midpoint x?'), FS(myS, 'Midpoint y?')], solGraph: g1, data: data };
    if (v === 'circle') return { variant: v, question: 'Find the center and radius of the circle ' + cEq + '.', steps: [cS, rS], final: [FS(cS), FS(rS)], solGraph: g2, data: data };
    if (v === 'interval') return { variant: v, question: 'Write “' + iv.desc + '” in interval notation.', steps: [iS], final: [FS(iS)], data: data };
    if (v === 'slopes') {
      var par = S('Parallel lines never meet, so they have the same steepness.', 'Parallel means same slope.', 'What is the parallel slope?', slope, { fmt: 'frac', hint: 'Parallel lines have equal slopes.' });
      return { variant: v, question: 'A line goes through ' + ptxt + '. Find its slope, and the slopes of a parallel and a perpendicular line.', steps: [slS, par, pS], final: [FS(par), FS(pS)], solGraph: g1, data: data };
    }
    if (v === 'line') {
      var lm = R.nz(-5, 5), lx = R.nz(-6, 6), ly = R.nz(-6, 6);
      var mkL = function (m, a, b) { return [pointSlope(m, a, b), function (x) { return m * (x - a) + b; }]; };
      var l1 = S('Use point-slope form: y − y₁ = m(x − x₁).', 'It puts the slope and one point straight into the equation.', 'What are x₁ and y₁ here?', C(ctr(lx, ly) + ' gives x₁ = ' + N(lx) + ', y₁ = ' + N(ly),
        [ctr(lx, ly) + ' gives x₁ = ' + N(ly) + ', y₁ = ' + N(lx)]), { hint: 'The first number in a point is x.' });
      var l2 = S('Put them in. Minus a negative becomes plus.', 'y − (' + N(ly) + ') and x − (' + N(lx) + ') get their signs cleaned up.', 'Which equation is right?',
        C(mkL(lm, lx, ly), [mkL(lm, -lx, -ly), mkL(lm, ly, lx), mkL(-lm, lx, ly), mkL(lm, -lx, ly)]), { hint: 'Signs flip inside: a point with ' + N(lx) + ' gives (x ' + (lx > 0 ? '− ' + lx : '+ ' + (-lx)) + ').' });
      return { variant: v, question: 'Write the line through ' + ctr(lx, ly) + ' with slope ' + N(lm) + ' in point-slope form.', steps: [l1, l2], final: [FS(l2)], data: { m: lm, x1: lx, y1: ly } };
    }
    if (v === 'solve') {
      var fm = R.pick(FORMULAS0);
      var f1 = S('Find what is being done to ' + fm.for + ' in ' + fm.f + '.', fm.how, 'How do you get ' + fm.for + ' alone?', C(fm.how.split('. ').slice(-1)[0].replace(/\.$/, ''), ['Add the other letters to both sides', 'Multiply both sides by the other letters']),
        { hint: 'Undo each operation in reverse order.' });
      var f2 = S('Do the same thing to both sides.', 'Whatever you do to one side, you do to the other.', 'Which is ' + fm.f + ' solved for ' + fm.for + '?', C(fm.right, fm.wrong), { hint: 'Check by putting your answer back into the formula.' });
      return { variant: v, question: 'Solve ' + fm.f + ' for ' + fm.for + '.', steps: [f1, f2], final: [FS(f2)], data: { formula: fm.f } };
    }
    return { variant: 'main', question: 'Use points ' + ptxt + ', and the circle ' + cEq + '.', steps: [dS, mxS, myS, slS, pS, cS, rS, iS],
      final: [FS(dS), FS(pS), FS(cS), FS(rS)], solGraph: [g1, g2], data: data };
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
