/* graph.js — small SVG graphs: grid, axes, curves (never joined across a wall),
   points, open dots, dashed asymptotes, shading, circles and a slide/flip animation. */
(function (root) {
  'use strict';

  var W = 360, ML = 36, MR = 12, MT = 12, MB = 26;

  // Left margin wide enough for the longest y label.
  function leftMargin(spec) {
    if (spec.noYLabels) return 16;
    var ys = spec.yStep || niceStep(spec.y[1] - spec.y[0], 8), longest = 1;
    for (var k = Math.ceil(spec.y[0] / ys - 1e-9); k * ys <= spec.y[1] + 1e-9; k++) longest = Math.max(longest, fmtTick(k * ys).length);
    return Math.max(26, 10 + longest * 6.6);
  }

  function niceStep(range, target) {
    var raw = range / (target || 8);
    var p = Math.pow(10, Math.floor(Math.log(raw) / Math.LN10));
    var m = raw / p;
    return (m <= 1 ? 1 : m <= 2 ? 2 : m <= 5 ? 5 : 10) * p;
  }

  function fmtTick(v) {
    var r = Math.round(v * 1000) / 1000;
    var s = String(r);
    if (Math.abs(r) >= 10000) s = String(r).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
    return r < 0 ? '−' + s.slice(1) : s;
  }

  function esc(s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); }

  function make(spec) {
    ML = leftMargin(spec);
    var x0 = spec.x[0], x1 = spec.x[1], y0 = spec.y[0], y1 = spec.y[1];
    var H = spec.square ? Math.max(200, Math.min(420, Math.round((W - ML - MR) * (y1 - y0) / (x1 - x0) + MT + MB))) : (spec.height || 270);
    var pw = W - ML - MR, ph = H - MT - MB;
    var sx = function (x) { return ML + (x - x0) / (x1 - x0) * pw; };
    var sy = function (y) { return MT + (y1 - y) / (y1 - y0) * ph; };
    return { x0: x0, x1: x1, y0: y0, y1: y1, H: H, pw: pw, ph: ph, sx: sx, sy: sy };
  }

  function pt(n) { return (Math.round(n * 10) / 10).toFixed(1); }

  // Sample a function into separate path pieces. Breaks at walls and gaps.
  function curvePieces(c, g) {
    var a = Math.max(g.x0, c.from != null ? c.from : g.x0), b = Math.min(g.x1, c.to != null ? c.to : g.x1);
    var n = 480, pieces = [], cur = [];
    var span = g.y1 - g.y0, lo = g.y0 - 4 * span, hi = g.y1 + 4 * span;
    var prevX = null, prevY = null, prevD = null;
    for (var i = 0; i <= n; i++) {
      var x = a + (b - a) * i / n;
      var y = c.f(x);
      var d = c.den ? c.den(x) : null;
      var brk = false;
      if (!isFinite(y) || isNaN(y)) { brk = true; }
      if (prevX !== null && c.den && d !== null && prevD !== null && (d === 0 || prevD * d < 0)) brk = true;
      if (prevY !== null && isFinite(y) && ((prevY > g.y1 + span && y < g.y0 - span) || (prevY < g.y0 - span && y > g.y1 + span))) brk = true;
      if (brk) {
        if (cur.length > 1) pieces.push(cur);
        cur = [];
        if (!isFinite(y) || isNaN(y)) { prevX = null; prevY = null; prevD = d; continue; }
      }
      var yy = Math.max(lo, Math.min(hi, y));
      cur.push([g.sx(x), g.sy(yy)]);
      prevX = x; prevY = y; prevD = d;
    }
    if (cur.length > 1) pieces.push(cur);
    return pieces;
  }

  function pathD(pts) {
    return pts.map(function (p, i) { return (i ? 'L' : 'M') + pt(p[0]) + ' ' + pt(p[1]); }).join('');
  }

  function svg(spec, opts) {
    opts = opts || {};
    var g = make(spec);
    var id = 'g' + Math.floor(Math.random() * 1e9);
    var out = [];
    var anim = opts.animate !== false;
    out.push('<svg class="graph" viewBox="0 0 ' + W + ' ' + g.H + '" role="img" aria-label="' + esc(spec.aria || 'Graph') + '">');
    out.push('<defs><clipPath id="' + id + 'c"><rect x="' + ML + '" y="' + MT + '" width="' + g.pw + '" height="' + g.ph + '"/></clipPath></defs>');
    out.push('<rect class="g-bg" x="' + ML + '" y="' + MT + '" width="' + g.pw + '" height="' + g.ph + '"/>');
    var xs = spec.xStep || niceStep(g.x1 - g.x0, 10), ys = spec.yStep || niceStep(g.y1 - g.y0, 8);
    var v, k;
    // shading
    (spec.shade || []).forEach(function (s) {
      out.push('<rect class="g-shade" x="' + pt(g.sx(s.x1)) + '" y="' + MT + '" width="' + pt(g.sx(s.x2) - g.sx(s.x1)) + '" height="' + g.ph + '"/>');
    });
    // grid
    for (k = Math.ceil(g.x0 / xs - 1e-9); k * xs <= g.x1 + 1e-9; k++) { v = k * xs; out.push('<line class="g-grid" x1="' + pt(g.sx(v)) + '" y1="' + MT + '" x2="' + pt(g.sx(v)) + '" y2="' + (MT + g.ph) + '"/>'); }
    for (k = Math.ceil(g.y0 / ys - 1e-9); k * ys <= g.y1 + 1e-9; k++) { v = k * ys; out.push('<line class="g-grid" x1="' + ML + '" y1="' + pt(g.sy(v)) + '" x2="' + (ML + g.pw) + '" y2="' + pt(g.sy(v)) + '"/>'); }
    // axes
    var axY = g.y0 <= 0 && g.y1 >= 0 ? g.sy(0) : null;
    var axX = g.x0 <= 0 && g.x1 >= 0 ? g.sx(0) : null;
    if (axY !== null) out.push('<line class="g-axis" x1="' + ML + '" y1="' + pt(axY) + '" x2="' + (ML + g.pw) + '" y2="' + pt(axY) + '"/>');
    if (axX !== null) out.push('<line class="g-axis" x1="' + pt(axX) + '" y1="' + MT + '" x2="' + pt(axX) + '" y2="' + (MT + g.ph) + '"/>');
    out.push('<rect class="g-frame" x="' + ML + '" y="' + MT + '" width="' + g.pw + '" height="' + g.ph + '"/>');
    // tick labels (skip some if crowded)
    var nx = Math.round((g.x1 - g.x0) / xs), skipX = nx > 14 ? Math.ceil(nx / 12) : 1;
    for (k = Math.ceil(g.x0 / xs - 1e-9); k * xs <= g.x1 + 1e-9; k++) {
      if (k % skipX) continue;
      v = k * xs;
      out.push('<text class="g-tick" x="' + pt(g.sx(v)) + '" y="' + (MT + g.ph + 16) + '" text-anchor="middle">' + fmtTick(v) + '</text>');
    }
    if (!spec.noYLabels) {
      var ny = Math.round((g.y1 - g.y0) / ys), skipY = ny > 12 ? Math.ceil(ny / 10) : 1;
      for (k = Math.ceil(g.y0 / ys - 1e-9); k * ys <= g.y1 + 1e-9; k++) {
        if (k % skipY) continue;
        v = k * ys;
        out.push('<text class="g-tick" x="' + (ML - 5) + '" y="' + pt(g.sy(v) + 4) + '" text-anchor="end">' + fmtTick(v) + '</text>');
      }
    }
    if (spec.xLabel) out.push('<text class="g-axlabel" x="' + (ML + g.pw) + '" y="' + (MT + g.ph - 5) + '" text-anchor="end">' + esc(spec.xLabel) + '</text>');
    if (spec.yLabel) out.push('<text class="g-axlabel" x="' + (ML + 5) + '" y="' + (MT + 13) + '">' + esc(spec.yLabel) + '</text>');
    out.push('<g clip-path="url(#' + id + 'c)">');
    (spec.hlines || []).forEach(function (h) {
      out.push('<line class="' + (h.solid ? 'g-zero' : 'g-asym') + '" x1="' + ML + '" y1="' + pt(g.sy(h.y)) + '" x2="' + (ML + g.pw) + '" y2="' + pt(g.sy(h.y)) + '"/>');
    });
    (spec.vlines || []).forEach(function (h) {
      out.push('<line class="g-asym" x1="' + pt(g.sx(h.x)) + '" y1="' + MT + '" x2="' + pt(g.sx(h.x)) + '" y2="' + (MT + g.ph) + '"/>');
    });
    (spec.circles || []).forEach(function (c) {
      var pts = [];
      for (var i = 0; i <= 160; i++) { var t = i / 160 * 2 * Math.PI; pts.push([g.sx(c.cx + c.r * Math.cos(t)), g.sy(c.cy + c.r * Math.sin(t))]); }
      out.push('<path class="g-curve ' + (c.color || 'c1') + (anim ? ' draw' : '') + '" pathLength="1" d="' + pathD(pts) + 'Z"/>');
    });
    (spec.curves || []).forEach(function (c, ci) {
      var pieces = curvePieces(c, g);
      pieces.forEach(function (pc) {
        var cls = 'g-curve ' + (c.color || 'c1') + (c.dash ? ' dash' : '') + (anim && c.draw ? ' draw' + (c.slow ? ' slow' : '') : '');
        var style = anim && c.draw && c.delay ? ' style="animation-delay:' + c.delay + 's"' : '';
        out.push('<path class="' + cls + '"' + style + ' pathLength="1" d="' + pathD(pc) + '"/>');
      });
    });
    (spec.lines || []).forEach(function (l) {
      var pts = l.pts.map(function (p) { return [g.sx(p[0]), g.sy(p[1])]; });
      out.push('<path class="g-curve ' + (l.color || 'c1') + (l.dash ? ' dash' : '') + '" d="' + pathD(pts) + '"/>');
    });
    if (spec.morph) out.push('<path class="g-curve c1 morph" d=""/><circle class="g-pt morph-pt" r="5" cx="-20" cy="-20"/>');
    out.push('</g>');
    // labels for asymptotes and curves (outside the clip so they stay readable)
    (spec.hlines || []).forEach(function (h) {
      if (h.label) out.push('<text class="g-label asym" x="' + (ML + g.pw - 4) + '" y="' + pt(g.sy(h.y) - 5) + '" text-anchor="end">' + esc(h.label) + '</text>');
    });
    (spec.vlines || []).forEach(function (h) {
      if (h.label) out.push('<text class="g-label asym" x="' + pt(g.sx(h.x) + 4) + '" y="' + (MT + 14) + '">' + esc(h.label) + '</text>');
    });
    (spec.curves || []).forEach(function (c) {
      if (!c.label) return;
      var a = Math.max(g.x0, c.from != null ? c.from : g.x0), b = Math.min(g.x1, c.to != null ? c.to : g.x1);
      var lx = (a + b) / 2, ly = c.f(lx);
      if (isFinite(ly) && ly >= g.y0 && ly <= g.y1) out.push('<text class="g-label" x="' + pt(g.sx(lx)) + '" y="' + pt(g.sy(ly) - 10) + '" text-anchor="middle">' + esc(c.label) + '</text>');
    });
    (spec.points || []).forEach(function (p) {
      if (p.x < g.x0 || p.x > g.x1 || p.y < g.y0 || p.y > g.y1) return;
      out.push('<circle class="g-pt' + (p.open ? ' open' : '') + '" cx="' + pt(g.sx(p.x)) + '" cy="' + pt(g.sy(p.y)) + '" r="' + (p.small ? 3.5 : 4.5) + '"/>');
      if (p.label) {
        var right = g.sx(p.x) < ML + g.pw * 0.7;
        out.push('<text class="g-label" x="' + pt(g.sx(p.x) + (right ? 7 : -7)) + '" y="' + pt(g.sy(p.y) + (p.labelBelow ? 16 : -7)) + '" text-anchor="' + (right ? 'start' : 'end') + '">' + esc(p.label) + '</text>');
      }
    });
    (spec.labels || []).forEach(function (l) {
      out.push('<text class="g-label" x="' + pt(g.sx(l.x)) + '" y="' + pt(g.sy(l.y)) + '" text-anchor="middle">' + esc(l.text) + '</text>');
    });
    out.push('</svg>');
    return out.join('');
  }

  // Slide, then stretch/flip, then shift: shows a transformation step by step.
  function runMorph(el, spec) {
    var m = spec.morph, g = make(spec);
    var path = el.querySelector('.morph'), dot = el.querySelector('.morph-pt');
    if (!path) return;
    var clamp = function (v) { return Math.max(0, Math.min(1, v)); };
    var start = null;
    function frame(ts) {
      if (!path.isConnected) return;
      if (start === null) start = ts;
      var t = ((ts - start) / 1000) % 6.5;
      var p = Math.min(3, t / 1.4);
      var sh = clamp(p), st = clamp(p - 1), up = clamp(p - 2);
      var tf = function (u, y) { return [u + m.h * sh, y * (1 + (m.a - 1) * st) + m.k * up]; };
      var pts = [];
      for (var i = 0; i <= 120; i++) {
        var u = m.u[0] + (m.u[1] - m.u[0]) * i / 120;
        var q = tf(u, m.f(u));
        var y = Math.max(g.y0 - 50, Math.min(g.y1 + 50, q[1]));
        pts.push([g.sx(q[0]), g.sy(y)]);
      }
      path.setAttribute('d', pathD(pts));
      if (m.pt && dot) {
        var d = tf(m.pt[0], m.pt[1]);
        dot.setAttribute('cx', pt(g.sx(d[0]))); dot.setAttribute('cy', pt(g.sy(d[1])));
      }
      root.requestAnimationFrame(frame);
    }
    if (opts_static(el)) {
      var pts2 = [];
      for (var i = 0; i <= 120; i++) { var u = m.u[0] + (m.u[1] - m.u[0]) * i / 120; pts2.push([g.sx(u + m.h), g.sy(Math.max(g.y0 - 50, Math.min(g.y1 + 50, m.a * m.f(u) + m.k)))]); }
      path.setAttribute('d', pathD(pts2));
      if (m.pt && dot) { dot.setAttribute('cx', pt(g.sx(m.pt[0] + m.h))); dot.setAttribute('cy', pt(g.sy(m.a * m.pt[1] + m.k))); }
      return;
    }
    root.requestAnimationFrame(frame);
  }
  function opts_static(el) { return el.getAttribute('data-static') === '1'; }

  // Put a graph in an element. opts.animate=false turns off drawing animations.
  function mount(el, spec, opts) {
    opts = opts || {};
    if (!spec) { el.innerHTML = ''; return; }
    var list = Array.isArray(spec) ? spec : [spec];
    el.innerHTML = list.map(function (sp) {
      return '<div class="g-one">' + svg(sp, opts) + (sp.note ? '<p class="g-note">' + (root.MathKit ? root.MathKit.fmt(sp.note) : esc(sp.note)) + '</p>' : '') + '</div>';
    }).join('');
    spec = list[0];
    if (opts.animate === false) el.setAttribute('data-static', '1'); else el.removeAttribute('data-static');
    if (spec.morph) runMorph(el, spec);
  }

  var Graph = { svg: svg, mount: mount, niceStep: niceStep };
  if (typeof module !== 'undefined' && module.exports) module.exports = Graph;
  else root.Graph = Graph;
})(this);
