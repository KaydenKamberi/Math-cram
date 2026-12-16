/* Second-method checks for zones B to E. Each one re-derives the answer a different way
   from the numbers the generator chose (data), instead of reusing the generator's formula. */
'use strict';
var path = require('path');
var MK = require(path.join(__dirname, '../js/mathkit.js'));

module.exports = function (T) {
  var V = T.VERIFY, ok = T.ok, near = T.near, fnOf = T.fnOf;

  function loopPow(start, mult, times) { var v = start; for (var i = 0; i < times; i++) v *= mult; return v; }
  function seqGeo(a1, r, n) { var t = a1; for (var i = 1; i < n; i++) t *= r; return t; }
  function seqAri(a1, d, n) { var t = a1; for (var i = 1; i < n; i++) t += d; return t; }
  function compound(P, r, n, t) { var b = P; for (var i = 0; i < n * t; i++) b += b * (r / n); return b; }

  V['4.4'] = function (p, w) {
    var d = p.data;
    if (p.variant === 'read') {
      ok(p.final[0].answer === (d.b > 1 ? 'Growth' : 'Decay'), w, 'growth/decay');
      ok(near(Math.abs(d.b - 1) * 100, p.final[1].answer, 1e-9), w, 'percent');
      return;
    }
    var f = fnOf(p.final[0]);
    ok(near(f(0), d.a) && near(f(1), d.a * d.b) && near(f(2), d.a * d.b * d.b), w, 'function choice');
    if (p.variant === 'main') {
      var byLoop = loopPow(d.a, d.b, d.t);
      ok(Math.abs(byLoop - p.final[1].answer) < 1e-6, w, 'value by loop ' + byLoop + ' vs ' + p.final[1].answer);
      ok(near(d.b, d.kind === 'growth' ? 1 + d.P / 100 : 1 - d.P / 100, 1e-12), w, 'b from rate');
      ok(p.question.indexOf(d.P + '%') >= 0, w, 'rate in question');
    }
  };

  V['4.2'] = function (p, w) {
    var d = p.data;
    ok(near(seqGeo(d.a1, d.r, d.i), d.ai, 1e-12) && near(seqGeo(d.a1, d.r, d.j), d.aj, 1e-12), w, 'terms do not match a1, r');
    ok(MK.isInt(d.ai) && MK.isInt(d.aj), w, 'terms not integers');
    ok(p.question.indexOf(MK.fmtNum(d.ai)) >= 0 && p.question.indexOf(MK.fmtNum(d.aj)) >= 0, w, 'question terms');
    if (p.variant === 'later') { ok(near(seqGeo(d.a1, d.r, d.k), p.final[0].answer, 1e-12), w, 'later term'); return; }
    ok(near(p.final[0].answer, d.r) && p.final[1].answer === d.a1, w, 'r / a1');
    var f = fnOf(p.steps[5]);
    for (var n = 1; n <= 6; n++) ok(near(f(n), seqGeo(d.a1, d.r, n), 1e-9), w, 'formula at n=' + n);
  };

  V['4.3'] = function (p, w) {
    var d = p.data;
    if (p.variant === 'table') {
      var ys = d.ys, dif = [ys[1] - ys[0], ys[2] - ys[1], ys[3] - ys[2]];
      var lin = dif[0] === dif[1] && dif[1] === dif[2];
      ok(p.final[0].answer === (lin ? 'Linear' : 'Exponential'), w, 'table type');
      if (!lin) ok(near(ys[1] * ys[1], ys[0] * ys[2], 1e-12) && near(ys[2] * ys[2], ys[1] * ys[3], 1e-12), w, 'not really exponential');
      return;
    }
    var f = fnOf(p.final[0]);
    d.pts.forEach(function (pt) { ok(near(f(pt[0]), pt[1], 1e-9), w, 'point (' + pt + ') not on chosen function'); });
    if (p.variant === 'main') { ok(near(f(0), d.a, 1e-12) && MK.isInt(d.a), w, 'a'); ok(d.b > 0, w, 'b positive'); }
  };

  V['4.5'] = function (p, w) {
    var d = p.data;
    var g = function (x) { return d.a * Math.pow(d.b, x - d.h) + d.k; };
    if (p.variant === 'match') {
      var f = fnOf(p.final[0]);
      [-2.5, 0.3, 1.7].forEach(function (x) { ok(near(f(x), g(x), 1e-9), w, 'match choice'); });
      ok(near(g(d.h), d.a + d.k, 1e-12), w, 'marked point');
      return;
    }
    var stepAns = p.steps.map(function (s) { return s.answer; });
    ok(stepAns[0] === d.k, w, 'asymptote');
    ok(Math.abs(g(-60) - d.k) < 1e-6 || Math.abs(g(60) - d.k) < 1e-6, w, 'never approaches k');
    // range by sampling
    var above = true, below = true;
    for (var x = -20; x <= 20; x += 0.25) { var y = g(x); if (!(y > d.k)) above = false; if (!(y < d.k)) below = false; }
    ok(p.final[1].answer === (above ? 'y > ' : 'y < ') + MK.fmtNum(d.k), w, 'range ' + p.final[1].answer);
    ok(above !== below, w, 'range sampling');
    var lim = function (y) { return Math.abs(y - d.k) < 1e-6 ? MK.fmtNum(d.k) : y > 0 ? '∞' : '−∞'; };
    ok(stepAns[3] === lim(g(-80)), w, 'left limit ' + stepAns[3] + ' vs ' + lim(g(-80)));
    ok(stepAns[4] === lim(g(80)), w, 'right limit');
    ok(near(g(0), p.final[2].answer, 1e-12), w, 'y-intercept');
  };

  V['4.6'] = function (p, w) {
    var d = p.data, tol = function (a) { return Math.max(0.006, a * 2e-9); };
    if (p.variant === 'main') {
      var A1 = compound(d.P, d.r, d.na, d.t), A2 = compound(d.P, d.r, d.nb, d.t), Acont = d.P * Math.pow(1 + d.r / 1e6, 1e6 * d.t);
      ok(Math.abs(A1 - p.final[0].answer) < tol(A1), w, 'compound 1 by loop ' + A1 + ' vs ' + p.final[0].answer);
      ok(Math.abs(A2 - p.final[1].answer) < tol(A2), w, 'compound 2 by loop');
      ok(Math.abs(Acont - p.final[2].answer) / Acont < 1e-5, w, 'continuous by limit');
      ok(p.final[2].answer > p.final[0].answer && p.final[0].answer >= p.final[1].answer, w, 'continuous should be most');
    } else if (p.variant === 'formula') {
      var A = d.n ? compound(d.P, d.r, d.n, d.t) : d.P * Math.pow(1 + d.r / 1e6, 1e6 * d.t);
      ok(Math.abs(A - p.final[1].answer) / A < 1e-5, w, 'formula total');
      ok(near(fnOf(p.final[0])(0), p.final[1].answer, 1e-12), w, 'setup choice value');
    } else {
      var a1 = compound(d.P, d.r, d.n1, d.t), a2 = d.n2 ? compound(d.P, d.r2, d.n2, d.t) : d.P * Math.pow(1 + d.r2 / 1e6, 1e6 * d.t);
      ok(Math.abs(a1 - p.final[0].answer) < tol(a1), w, 'account A');
      ok(Math.abs(a2 - p.final[1].answer) / a2 < 1e-5, w, 'account B');
      ok(p.final[2].answer === (a1 > a2 ? 'Account A' : 'Account B'), w, 'compare');
    }
  };

  V['4.7'] = function (p, w) {
    var d = p.data;
    var f = fnOf(p.final[0]);
    ok(near(f(0), d.S, 1e-12), w, 'start');
    ok(near(f(d.T), d.L, 1e-9), w, 'f(T) should be ' + d.L + ' got ' + f(d.T));
    ok(near(f(d.k), d.S * d.b, 1e-9), w, 'one change');
    ok(near(loopPow(d.S, d.b, d.T / d.k), d.L, 1e-9), w, 'loop');
    if (!d.later) ok(p.final[1].answer === d.L, w, 'amount');
    ok(MK.isInt(d.S) && MK.isInt(d.L), w, 'clean numbers');
  };

  V['4.1'] = function (p, w) {
    var d = p.data;
    if (p.variant === 'kind') {
      var ts = d.ts, dif = ts.slice(1).map(function (x, i) { return x - ts[i]; });
      var ari = dif.every(function (x) { return x === dif[0]; });
      var geo = ts.slice(2).every(function (x, i) { return near(x * ts[i], ts[i + 1] * ts[i + 1], 1e-12); });
      ok(p.final[0].answer === (ari ? 'Arithmetic' : geo ? 'Geometric' : 'Neither'), w, 'kind');
      return;
    }
    ok(seqAri(d.a1, d.d, d.i) === d.ai && seqAri(d.a1, d.d, d.j) === d.aj, w, 'terms');
    if (p.variant === 'later') { ok(seqAri(d.a1, d.d, d.k) === p.final[0].answer, w, 'later'); return; }
    ok(p.final[0].answer === d.d, w, 'd');
    var f = fnOf(p.final[1]);
    for (var n = 1; n <= 8; n++) ok(near(f(n), seqAri(d.a1, d.d, n), 1e-12), w, 'formula n=' + n);
  };

  V['4.8'] = function (p, w) {
    var d = p.data;
    if (d.kind) {
      var ys = d.ys;
      var u = function (x) { return (x - 5.5) * (x - 5.5); };
      var mean = function (a) { return a.reduce(function (s, v) { return s + v; }, 0) / a.length; };
      var xs = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
      var corr = function (f) {
        var fx = xs.map(f), mx = mean(fx), my = mean(ys), a = 0, b = 0, c = 0;
        for (var i = 0; i < 10; i++) { a += (fx[i] - mx) * (ys[i] - my); b += (fx[i] - mx) * (fx[i] - mx); c += (ys[i] - my) * (ys[i] - my); }
        return a / Math.sqrt(b * c);
      };
      var cu = corr(u), cs = corr(function (x) { return Math.pow(x - 5.5, 3); });
      var pattern = cu > 0.8 ? 'U' : cu < -0.8 ? 'arch' : cs > 0.8 ? 'S' : 'random';
      if (d.kind === 'random') ok(Math.abs(cu) < 0.35 && Math.abs(cs) < 0.35, w, 'random plot has a pattern');
      else ok(pattern === d.kind, w, 'pattern plot not clear: ' + d.kind + ' read as ' + pattern);
      var fit = p.final[p.final.length - 1].answer;
      ok(fit === (d.kind === 'random' ? 'Yes' : 'No'), w, 'fit answer');
    }
    if (d.res != null) {
      ok(near(d.act - d.pred, d.res, 1e-9), w, 'actual - predicted != residual');
      ok(d.res !== 0, w, 'zero residual');
    }
    if (p.variant === 'main') {
      ok(near(p.final[0].answer, d.res, 1e-12), w, 'residual');
      ok(p.final[1].answer === (d.res < 0 ? 'It guessed too high' : 'It guessed too low'), w, 'over/under');
    }
    if (p.variant === 'actual') ok(near(p.final[0].answer, d.pred + d.res, 1e-9), w, 'actual');
  };

  // Zones C to E are added below this line.
  if (V.__more) V.__more(T);
  try { require('./verify_cde.js')(T); } catch (e) { if (e.code !== 'MODULE_NOT_FOUND') throw e; }
};
