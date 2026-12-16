/* Second-method checks for zones C, D and E. */
'use strict';
var path = require('path');
var MK = require(path.join(__dirname, '../js/mathkit.js'));

module.exports = function (T) {
  var V = T.VERIFY, ok = T.ok, near = T.near, fnOf = T.fnOf, peval = T.peval;

  V['1.4'] = function (p, w) {
    var d = p.data;
    var rate = p.final[0].answer;
    if (d.kind === 'word') {
      ok(near(rate * (d.b - d.a), d.E - d.S0, 1e-12), w, 'rate times time should equal the change');
      var mean = p.final[1].answer;
      var up = /farther|grows|goes up|fills|warms/.test(mean), down = /cools|closer|shrinks|goes down|drains/.test(mean);
      ok(rate > 0 ? up : down, w, 'meaning sign: ' + mean);
      ok(mean.indexOf(String(Math.abs(rate))) >= 0, w, 'meaning amount');
      return;
    }
    var f = function (x) { return x * x + d.p * x + d.q; };
    // for x^2 + px + q the secant slope is a + b + p
    ok(near(rate, d.a + d.b + d.p, 1e-12), w, 'secant slope shortcut disagrees');
    ok(near(rate, (f(d.b) - f(d.a)) / (d.b - d.a), 1e-12), w, 'rate');
    if (p.variant === 'graph') {
      [d.a, d.b].forEach(function (x) { ok(MK.isInt(f(x)) && Math.abs(f(x)) <= 12, w, 'graph point off grid'); });
    }
  };

  V['1.5'] = function (p, w) {
    var d = p.data;
    if (p.variant === 'check') {
      var dif = d.ys.slice(1).map(function (y, i) { return y - d.ys[i]; });
      var lin = dif.every(function (x) { return x === dif[0]; });
      ok(p.final[0].answer === (lin ? 'Linear' : 'Not linear'), w, 'linear check');
      return;
    }
    if (p.variant === 'fill') {
      // fit a line through two known points that are not the missing one
      var k1 = d.miss === 0 ? 1 : 0, k2 = 4;
      var m = (d.ys[k2] - d.ys[k1]) / (d.xs[k2] - d.xs[k1]);
      ok(near(d.ys[k1] + m * (d.xs[d.miss] - d.xs[k1]), p.final[0].answer, 1e-12), w, 'missing value');
      return;
    }
    var b = d.v0 - d.m * d.x1;
    var f = function (x) { return d.m * x + b; };
    ok(near(f(d.x2) - f(d.x1), d.dy, 1e-12), w, 'given difference');
    ok(near(p.final[0].answer, d.m, 1e-12), w, 'rate');
    ok(near(p.final[1].answer, f(d.x3), 1e-12) && MK.isInt(p.final[1].answer), w, 'f(x3)');
  };

  V['1.3'] = function (p, w) {
    var d = p.data;
    if (p.variant === 'table') {
      var y = d.ys, second = y[2] - 2 * y[1] + y[0];
      ok(p.final[0].answer === (second > 0 ? 'Concave up' : 'Concave down'), w, 'table concavity');
      return;
    }
    if (p.variant === 'combo') {
      var g = p.graph.curves[0];
      var mid = (g.from + g.to) / 2, h = 1e-3;
      var slope = (g.f(mid + h) - g.f(mid - h)) / (2 * h), curv = g.f(mid + h) - 2 * g.f(mid) + g.f(mid - h);
      var want = (slope > 0 ? 'Increasing' : 'Decreasing') + ' and concave ' + (curv > 0 ? 'up' : 'down');
      ok(p.final[0].answer === want, w, 'combo ' + want + ' vs ' + p.final[0].answer);
      return;
    }
    var f = function (x) { return peval(d.cf, x); };
    var sd = function (x) { return f(x + 0.01) - 2 * f(x) + f(x - 0.01); };
    ok(sd(d.h - 0.7) * sd(d.h + 0.7) < 0 && Math.abs(sd(d.h)) < 1e-9, w, 'inflection point not at ' + d.h);
    ok(p.final[0].answer === d.h, w, 'inflection answer');
    var downLeft = sd(d.h - 1) < 0;
    var want2 = d.askUp ? (downLeft ? 'x > ' : 'x < ') : (downLeft ? 'x < ' : 'x > ');
    ok(p.final[1].answer === want2 + MK.fmtNum(d.h), w, 'interval ' + p.final[1].answer);
    ok(MK.isInt(f(d.h)), w, 'inflection point off grid');
  };

  V['1.2'] = function (p, w) {
    var d = p.data, pts = d.pts;
    var at = function (t) {
      for (var i = 0; i + 1 < pts.length; i++) if (t >= pts[i][0] && t <= pts[i + 1][0]) return pts[i][1] + (pts[i + 1][1] - pts[i][1]) * (t - pts[i][0]) / (pts[i + 1][0] - pts[i][0]);
      return NaN;
    };
    ok(at(d.T) === p.final[1].answer, w, 'reading at T');
    var m = p.final[0].answer.match(/^(\d+) < t < (\d+)$/);
    ok(!!m && at(Number(m[2])) < at(Number(m[1])), w, 'decreasing interval');
    var stepRate = p.steps[3].answer;
    var first = null;
    for (var i = 0; i + 1 < pts.length; i++) if (pts[i + 1][1] > pts[i][1]) { first = (pts[i + 1][1] - pts[i][1]) / (pts[i + 1][0] - pts[i][0]); break; }
    ok(first === stepRate, w, 'rate of first rising part');
    for (var j = 1; j + 1 < pts.length; j++) {
      var s1 = (pts[j][1] - pts[j - 1][1]) / (pts[j][0] - pts[j - 1][0]), s2 = (pts[j + 1][1] - pts[j][1]) / (pts[j + 1][0] - pts[j][0]);
      ok(s1 !== s2, w, 'two parts in a row have the same slope');
    }
    pts.forEach(function (pt) { ok(pt[1] % p.graph.yStep === 0, w, 'corner off grid'); });
  };

  V['1.1'] = function (p, w) {
    var d = p.data;
    if (p.variant === 'table') { ok(p.final[0].answer === d.ys[d.i1] && p.final[1].answer === d.xs[d.i2], w, 'table read'); return; }
    if (p.variant === 'solve') { ok(d.m * p.final[0].answer + d.b === d.c, w, 'solution does not check'); return; }
    if (p.variant === 'story') { ok(near(p.final[1].answer, d.val, 1e-12), w, 'story value'); return; }
    var horner = 0;
    for (var i = d.cf.length - 1; i >= 0; i--) horner = horner * d.x0 + d.cf[i];
    ok(horner === p.final[0].answer, w, 'f(x0) by Horner ' + horner + ' vs ' + p.final[0].answer);
  };

  function F(u) { return u * u * u / 5 + u * u / 3 + u + 2; }

  V['3.2'] = function (p, w) {
    var d = p.data;
    if (p.variant === 'main') {
      // any f with f(x0) = y0 must give g(newX) = newY
      var g = function (x) { return d.a * d.sample(d.b * (x - d.h)) + d.k; };
      var nx = p.final[0].answer, ny = p.final[1].answer;
      ok(near(d.sample(d.x0), d.y0, 1e-12), w, 'sample f');
      ok(near(g(nx), ny, 1e-9), w, 'moved point is not on g');
      return;
    }
    if (p.variant === 'equation') {
      var f2 = fnOf(p.final[0]);
      [-1.3, 0.4, 2.2].forEach(function (x) { ok(near(f2(x), d.a * F(x - d.h) + d.k, 1e-9), w, 'equation choice'); });
      return;
    }
    if (p.variant === 'graph') {
      var P = d.par === 'sq' ? function (u) { return u * u; } : Math.abs;
      var f3 = fnOf(p.final[0]);
      [-1.3, 0.4, 2.2].forEach(function (x) { ok(near(f3(x), d.a * P(x - d.h) + d.k, 1e-9), w, 'graph choice'); });
      ok(p.graph.curves[1].f(d.h) === d.k, w, 'tip off grid');
    }
  };

  V['3.3'] = function (p, w) {
    var d = p.data;
    if (d.kind === 'price') {
      var C = function (n) { var t = 0; for (var i = 0; i < n; i++) t += (n <= d.N ? d.p1 : d.p2); return t; };
      ok(p.final[0].answer === C(d.N) && p.final[1].answer === C(d.N + 1) - C(d.N), w, 'price totals');
      return;
    }
    if (d.kind === 'story') {
      var cost = function (x) { return x <= d.L ? d.B : d.B + d.r * (x - d.L); };
      ok(p.final[0].answer === cost(d.x[0]) && p.final[1].answer === cost(d.x[1]), w, 'story cost');
      return;
    }
    // test the conditions written in the question text, not the generator's own function
    var which = function (x) {
      var conds;
      if (!d.three) conds = [d.leftIncl ? x <= d.B1 : x < d.B1, d.leftIncl ? x > d.B1 : x >= d.B1];
      else conds = [d.leftIncl ? x <= d.B1 : x < d.B1, (d.leftIncl ? x > d.B1 : x >= d.B1) && (d.rightIncl ? x < d.B2 : x <= d.B2), d.rightIncl ? x >= d.B2 : x > d.B2];
      var idx = conds.map(function (c, i) { return c ? i : -1; }).filter(function (i) { return i >= 0; });
      ok(idx.length === 1, w, 'conditions overlap or leave a gap at ' + x);
      return idx[0];
    };
    for (var x = -10; x <= 10; x++) which(x);
    d.x.forEach(function (x, i) { var pc = d.pieces[which(x)]; ok(pc.m * x + pc.b === p.final[i].answer, w, 'f(' + x + ')'); });
    if (p.variant === 'formula') {
      var body = p.question.match(/\[\[pw:([^\]]*)\]\]/)[1].split('|');
      var condText = d.leftIncl ? '≤' : '<';
      ok(body[1].indexOf(condText) >= 0, w, 'condition text');
    }
  };

  V['3.1'] = function (p, w) {
    var d = p.data;
    var PAR = { abs: '|x|', sq: 'x²', cube: 'x³', sqrt: '√x', recip: '1/x', lin: 'x' };
    if (p.variant === 'graph') { ok(p.final[0].answer === PAR[d.key], w, 'parent'); return; }
    if (p.variant === 'domain') {
      var g = d.key === 'sqrt' ? function (x) { return d.a * Math.sqrt(x - d.c) + d.k; } : function (x) { return d.a / (x - d.c) + d.k; };
      if (d.key === 'sqrt') ok(isFinite(g(d.c)) && isNaN(g(d.c - 0.01)), w, 'sqrt domain start');
      else ok(Math.abs(g(d.c + 1e-9)) > 1e6, w, 'recip asymptote');
      return;
    }
    ok(p.final[0].answer === PAR[d.key], w, 'parent ' + p.final[0].answer);
    var key = d.n / d.m;
    var inside = function (x) { return d.m * x - d.n; };
    ok(Math.abs(inside(key)) < 1e-12, w, 'key point not where inside = 0');
    var ans = p.final[1].answer;
    if (d.key === 'abs' || d.key === 'sq' || d.key === 'cube') ok(near(ans, key, 1e-12), w, 'key x');
    if (d.key === 'sqrt') ok(ans === 'x ≥ ' + MK.fmtNum(key, 'frac'), w, 'sqrt domain ' + ans);
    if (d.key === 'recip') ok(ans === 'x ≠ ' + MK.fmtNum(key, 'frac'), w, 'recip domain ' + ans);
    if (d.key === 'lin') ok(ans === (d.a * d.m > 0 ? 'Rises' : 'Falls'), w, 'line direction');
    if (d.key === 'abs' || d.key === 'sq') {
      var h = function (x) { return d.a * (d.key === 'abs' ? Math.abs(inside(x)) : inside(x) * inside(x)) + d.k; };
      ok(d.a > 0 ? h(key + 0.1) > h(key) && h(key - 0.1) > h(key) : h(key + 0.1) < h(key) && h(key - 0.1) < h(key), w, 'tip is not an extreme');
      ok(p.steps[2].answer === (d.a > 0 ? 'Up' : 'Down'), w, 'opens');
    }
  };

  V['3.4'] = function (p, w) {
    var d = p.data;
    if (p.variant === 'table') {
      var y = d.ys, d1 = y.slice(1).map(function (v, i) { return v - y[i]; }), d2 = d1.slice(1).map(function (v, i) { return v - d1[i]; });
      var eq = function (a) { return a.every(function (x) { return Math.abs(x - a[0]) < 1e-12; }); };
      var r = y.slice(1).map(function (v, i) { return v / y[i]; });
      var want = eq(d1) ? 'Linear' : eq(d2) ? 'Quadratic' : eq(r) ? 'Exponential' : '?';
      ok(p.final[0].answer === want, w, 'table model ' + want);
      return;
    }
    if (p.variant === 'main') {
      var h = function (t) { return -16 * t * t + d.v * t; };
      ok(h(0) === 0 && h(d.T) === 0 && h(d.T / 2) > 0, w, 'ground times');
      ok(p.final[1].answer === '0 ≤ t ≤ ' + d.T, w, 'domain');
      ok(near(p.steps[1].answer[1], d.T), w, 'landing');
      return;
    }
    ok(['Linear', 'Quadratic', 'Exponential', 'Piecewise'].indexOf(d.type) >= 0, w, 'type');
    ok(p.final[0].answer === d.type, w, 'model answer');
  };

  V['0'] = function (p, w) {
    var d = p.data;
    var dist = Math.hypot(d.x2 - d.x1, d.y2 - d.y1);
    var slope = (d.y2 - d.y1) / (d.x2 - d.x1);
    if (p.variant === 'main') {
      ok(near(p.final[0].answer, dist, 1e-12) && MK.isInt(dist), w, 'distance');
      ok(near(p.final[1].answer * slope, -1, 1e-12), w, 'perpendicular slopes should multiply to -1');
      ok(near(p.steps[1].answer, (d.x1 + d.x2) / 2) && near(p.steps[2].answer, (d.y1 + d.y2) / 2), w, 'midpoint');
    }
    if (p.variant === 'dist') ok(near(p.final[0].answer, dist, 1e-12), w, 'distance');
    if (p.variant === 'mid') ok(Math.abs(p.final[0].answer - d.x1) === Math.abs(d.x2 - p.final[0].answer), w, 'midpoint is halfway');
    if (p.variant === 'slopes') { ok(near(p.final[0].answer, slope), w, 'parallel'); ok(near(p.final[1].answer * slope, -1, 1e-12), w, 'perp'); }
    if (p.variant === 'main' || p.variant === 'circle') {
      var c = p.question.match(/circle (.*?)\.?$/)[1];
      // a point on the circle satisfies the equation shown
      var lhs = function (x, y) { return (x - d.h) * (x - d.h) + (y - d.k) * (y - d.k); };
      ok(lhs(d.h + d.r, d.k) === d.r * d.r, w, 'circle point');
      ok(c.indexOf('= ' + d.r * d.r) >= 0, w, 'circle text ' + c);
      var cen = (p.variant === 'main' ? p.final[2] : p.final[0]).answer.replace(/−/g, '-').match(/^\((-?\d+), (-?\d+)\)$/);
      ok(cen && Number(cen[1]) === d.h && Number(cen[2]) === d.k, w, 'center');
      ok((p.variant === 'main' ? p.final[3] : p.final[1]).answer === d.r, w, 'radius');
    }
    if (p.variant === 'line') {
      var f = fnOf(p.final[0]);
      ok(near(f(d.x1), d.y1, 1e-12) && near(f(d.x1 + 1) - f(d.x1), d.m, 1e-12), w, 'line choice');
    }
    if (p.variant === 'interval' || p.variant === 'main') {
      var ans = (p.variant === 'main' ? p.steps[7] : p.final[0]).answer;
      ok(/^[\[(]/.test(ans) && /[\])]$/.test(ans), w, 'interval shape');
      ok(ans.indexOf('∞]') < 0 && ans.indexOf('[−∞') < 0, w, 'infinity bracket');
    }
  };
};
