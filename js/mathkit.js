/* mathkit.js — numbers, answer checking, calculator and math-text formatting.
   No DOM code. Browser: window.MathKit. Node: module.exports. */
(function (root) {
  'use strict';

  var MINUS = '−';

  function gcd(a, b) {
    a = Math.abs(a); b = Math.abs(b);
    while (b) { var t = a % b; a = b; b = t; }
    return a;
  }

  function isInt(x) { return Math.abs(x - Math.round(x)) < 1e-9; }

  // Remove floating point noise such as 0.30000000000000004.
  function tidy(x) {
    if (typeof x !== 'number' || !isFinite(x)) return x;
    var r = Math.round(x * 1e10) / 1e10;
    return Math.abs(r - x) < 1e-9 * Math.max(1, Math.abs(x)) ? r : x;
  }

  // Find n/d equal to x with a small denominator, or null.
  function toFrac(x, maxDen) {
    maxDen = maxDen || 1000;
    for (var d = 1; d <= maxDen; d++) {
      var n = Math.round(x * d);
      if (Math.abs(x - n / d) < 1e-9 * Math.max(1, Math.abs(x))) return [n, d];
    }
    return null;
  }

  function trimDec(x, places) {
    var s = x.toFixed(places);
    if (s.indexOf('.') >= 0) s = s.replace(/0+$/, '').replace(/\.$/, '');
    if (s === '-0') s = '0';
    return s;
  }

  function withCommas(s) {
    var parts = s.split('.');
    parts[0] = parts[0].replace(/\B(?=(\d{3})+(?!\d))/g, ',');
    return parts.join('.');
  }

  /* Format a number for display.
     mode: undefined = auto, 'frac', 'dec', 'plain' (no commas), 'money',
     or {round: n}. Negative numbers use the real minus sign. */
  function fmtNum(x, mode) {
    if (typeof x !== 'number' || !isFinite(x)) return String(x);
    x = tidy(x);
    var neg = x < 0;
    var a = Math.abs(x);
    var s;
    if (mode === 'money') {
      s = '$' + withCommas(a.toFixed(2));
    } else if (mode && typeof mode === 'object' && mode.round != null) {
      s = a.toFixed(mode.round);
      if (mode.commas) s = withCommas(s);
    } else if (isInt(a)) {
      s = String(Math.round(a));
      if (mode !== 'plain' && a >= 10000) s = withCommas(s);
    } else if (mode === 'dec') {
      s = trimDec(a, 6);
    } else if (mode === 'frac') {
      var f = toFrac(a, 100000);
      s = f ? f[0] + '/' + f[1] : trimDec(a, 6);
    } else {
      if (Math.abs(a - Number(a.toFixed(2))) < 1e-9) s = trimDec(a, 2);
      else {
        var g = toFrac(a, 1000);
        s = g ? g[0] + '/' + g[1] : trimDec(a, 4);
      }
    }
    if (neg && s.replace(/[^1-9]/g, '') !== '') s = MINUS + s;
    return s;
  }

  // ---------- Answer parsing ----------

  function parseNumber(str, opts) {
    opts = opts || {};
    if (str == null) return { ok: false, empty: true };
    var s = String(str).trim();
    if (!s) return { ok: false, empty: true };
    s = s.replace(/[−‒–—﹣－]/g, '-');
    if (/%\s*$/.test(s)) {
      if (!opts.percent) return { ok: false, reason: 'percent' };
      s = s.replace(/%\s*$/, '');
    }
    s = s.replace(/\$/g, '');
    // Mixed number such as "1 1/2" or "-2 3/4".
    var mm = s.match(/^([-+]?)\s*(\d+)\s+(\d+)\s*\/\s*(\d+)$/);
    if (mm) {
      var den0 = Number(mm[4]);
      if (den0 === 0) return { ok: false, reason: 'zero' };
      var v0 = Number(mm[2]) + Number(mm[3]) / den0;
      return { ok: true, value: mm[1] === '-' ? -v0 : v0, kind: 'frac' };
    }
    s = s.replace(/[\s,]/g, '');
    if (/^[-+]?(\d+\.?\d*|\.\d+)$/.test(s)) {
      var dec = (s.split('.')[1] || '').length;
      return { ok: true, value: Number(s), kind: s.indexOf('.') >= 0 ? 'dec' : 'int', decimals: dec };
    }
    var m = s.match(/^([-+]?)(\d+\.?\d*|\.\d+)\/([-+]?)(\d+\.?\d*|\.\d+)$/);
    if (m) {
      var num = Number(m[2]), den = Number(m[4]);
      if (den === 0) return { ok: false, reason: 'zero' };
      var neg = (m[1] === '-') !== (m[3] === '-');
      return { ok: true, value: (neg ? -1 : 1) * num / den, kind: 'frac' };
    }
    return { ok: false, reason: 'format' };
  }

  function sameExact(v, ans) { return Math.abs(v - ans) <= 1e-9 * Math.max(1, Math.abs(ans)); }

  function judgeValue(p, ans, check) {
    var v = p.value;
    var diff = Math.abs(v - ans);
    if (check.money) {
      if (diff <= 0.01 + 1e-9) return 'right';
      if (diff <= 0.005 * Math.abs(ans)) return 'close-round';
      return 'wrong';
    }
    if (check.round != null) {
      var tol = 0.5 * Math.pow(10, -check.round) + 1e-9 * Math.max(1, Math.abs(ans));
      if (diff <= tol) return 'right';
      if (diff <= 0.005 * Math.abs(ans)) return 'close-round';
      return 'wrong';
    }
    if (sameExact(v, ans)) return 'right';
    if (p.kind === 'dec') {
      if (p.decimals >= 3 && diff <= Math.pow(10, -p.decimals) + 1e-12) return 'right';
      if (p.decimals < 3 && !isInt(ans) && diff < 0.01) return 'close-precision';
    }
    return 'wrong';
  }

  /* Check one typed number against the answer.
     Returns {status: 'right'|'close'|'wrong'|'unreadable', sign, message}. */
  function checkNumber(str, ans, check) {
    check = check || {};
    var p = parseNumber(str, { percent: check.percent });
    if (!p.ok) {
      return {
        status: 'unreadable',
        message: p.empty ? 'Type an answer first.' :
          p.reason === 'percent' ? 'Leave off the % sign for this one.' :
          p.reason === 'zero' ? 'You can’t divide by 0. Try again.' :
          'I can’t read that. Use a number like 12, −3.5 or 2/3.'
      };
    }
    var j = judgeValue(p, ans, check);
    if (j === 'right') return { status: 'right', value: p.value };
    if (j === 'close-round') return { status: 'close', value: p.value, message: 'Close! Don’t round until the end.' };
    if (j === 'close-precision') return { status: 'close', value: p.value, message: 'Close! Give at least 3 decimal places, or use a fraction.' };
    var flipped = { ok: true, value: -p.value, kind: p.kind, decimals: p.decimals };
    var sign = Math.abs(ans) > 1e-12 && judgeValue(flipped, ans, check) === 'right';
    return { status: 'wrong', value: p.value, sign: sign };
  }

  // Several numbers in any order. strs: array of typed strings.
  function checkSet(strs, answers, check) {
    check = check || {};
    var vals = [];
    for (var i = 0; i < strs.length; i++) {
      var p = parseNumber(strs[i], { percent: check.percent });
      if (!p.ok) {
        return { status: 'unreadable', message: p.empty ? 'Fill in every box first.' : 'I can’t read one of those. Use numbers like 4, −2 or 1/3.' };
      }
      vals.push(p);
    }
    function match(list) {
      var used = [];
      for (var a = 0; a < answers.length; a++) {
        var found = -1;
        for (var k = 0; k < list.length; k++) {
          if (used[k]) continue;
          if (judgeValue(list[k], answers[a], check) === 'right') { found = k; break; }
        }
        if (found < 0) return false;
        used[found] = true;
      }
      return list.length === answers.length;
    }
    if (match(vals)) return { status: 'right' };
    var neg = vals.map(function (p) { return { ok: true, value: -p.value, kind: p.kind, decimals: p.decimals }; });
    return { status: 'wrong', sign: match(neg) };
  }

  // ---------- Calculator ----------

  function tokenize(src) {
    var s = String(src).replace(/\s+/g, '');
    var out = [], i = 0;
    while (i < s.length) {
      var c = s[i];
      var rest = s.slice(i);
      var num = rest.match(/^(\d+\.?\d*|\.\d+)/);
      if (num) { out.push({ t: 'num', v: Number(num[1]) }); i += num[1].length; continue; }
      if (/^ans/i.test(rest)) { out.push({ t: 'ans' }); i += 3; continue; }
      if (/^sqrt/i.test(rest)) { out.push({ t: 'sqrt' }); i += 4; continue; }
      if (/^pi/i.test(rest)) { out.push({ t: 'const', v: Math.PI }); i += 2; continue; }
      if (c === 'π') { out.push({ t: 'const', v: Math.PI }); i++; continue; }
      if (c === 'e') { out.push({ t: 'const', v: Math.E }); i++; continue; }
      if (c === '√') { out.push({ t: 'sqrt' }); i++; continue; }
      if (c === '+') { out.push({ t: '+' }); i++; continue; }
      if (c === '-' || c === '−' || c === '–') { out.push({ t: '-' }); i++; continue; }
      if (c === '*' || c === '×' || c === '·' || c === 'x') { out.push({ t: '*' }); i++; continue; }
      if (c === '/' || c === '÷') { out.push({ t: '/' }); i++; continue; }
      if (c === '^') { out.push({ t: '^' }); i++; continue; }
      if (c === '(' || c === ')') { out.push({ t: c }); i++; continue; }
      if (c === '²') { out.push({ t: '^' }); out.push({ t: 'num', v: 2 }); i++; continue; }
      if (c === '³') { out.push({ t: '^' }); out.push({ t: 'num', v: 3 }); i++; continue; }
      throw new Error('I don’t know the symbol "' + c + '".');
    }
    return out;
  }

  /* Evaluate a calculator expression. -2^2 = -4 and (-2)^2 = 4.
     Returns {ok, value} or {ok:false, error}. Never uses eval. */
  function calc(src, prevAns) {
    var toks;
    try { toks = tokenize(src); } catch (err) { return { ok: false, error: err.message }; }
    if (!toks.length) return { ok: false, error: 'Type something to work out.' };
    var pos = 0;
    function peek() { return toks[pos]; }
    function next() { return toks[pos++]; }
    function startsFactor(t) { return t && (t.t === 'num' || t.t === 'const' || t.t === 'ans' || t.t === '(' || t.t === 'sqrt'); }
    function expr() {
      var v = term();
      while (peek() && (peek().t === '+' || peek().t === '-')) {
        var op = next().t; var r = term();
        v = op === '+' ? v + r : v - r;
      }
      return v;
    }
    function term() {
      var v = unary();
      for (;;) {
        var t = peek();
        if (t && (t.t === '*' || t.t === '/')) {
          next(); var r = unary();
          if (t.t === '/') { if (r === 0) throw new Error('You can’t divide by 0.'); v = v / r; } else v = v * r;
        } else if (startsFactor(t)) {
          if (t.t === 'num' && toks[pos - 1] && toks[pos - 1].t === 'num') throw new Error('Two numbers in a row. Add an operation between them.');
          v = v * unary();
        } else break;
      }
      return v;
    }
    function unary() {
      var t = peek();
      if (t && t.t === '-') { next(); return -unary(); }
      if (t && t.t === '+') { next(); return unary(); }
      return power();
    }
    function power() {
      var base = primary();
      if (peek() && peek().t === '^') { next(); var ex = unary(); return Math.pow(base, ex); }
      return base;
    }
    function primary() {
      var t = next();
      if (!t) throw new Error('The expression ends too early.');
      if (t.t === 'num' || t.t === 'const') return t.v;
      if (t.t === 'ans') {
        if (typeof prevAns !== 'number' || !isFinite(prevAns)) throw new Error('There is no previous answer yet.');
        return prevAns;
      }
      if (t.t === 'sqrt') {
        var inner = power();
        if (inner < 0) throw new Error('You can’t take the square root of a negative here.');
        return Math.sqrt(inner);
      }
      if (t.t === '(') {
        var v = expr();
        var c = next();
        if (!c || c.t !== ')') throw new Error('A bracket is missing its partner.');
        return v;
      }
      throw new Error('Something is out of place near "' + (t.t === 'num' ? t.v : t.t) + '".');
    }
    try {
      var value = expr();
      if (pos < toks.length) throw new Error(toks[pos].t === ')' ? 'There is an extra ) in there.' : 'Something is out of place.');
      if (!isFinite(value) || isNaN(value)) throw new Error('That doesn’t give a real number.');
      return { ok: true, value: tidy(value) };
    } catch (err) {
      return { ok: false, error: err.message };
    }
  }

  // ---------- Math text formatter ----------

  function escapeHtml(s) {
    return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  // Find the index of the bracket matching s[open].
  function matchParen(s, open) {
    var depth = 0;
    for (var i = open; i < s.length; i++) {
      if (s[i] === '(') depth++;
      else if (s[i] === ')') { depth--; if (depth === 0) return i; }
    }
    return -1;
  }

  function fracHtml(a, b) {
    return '<span class="frac"><span class="fn">' + a + '</span><span class="fd">' + b + '</span></span>';
  }

  // Turn plain text math into HTML: superscripts, square roots, stacked fractions, real minus signs.
  function fmtInner(s, inSup) {
    var out = '';
    var i = 0;
    while (i < s.length) {
      var c = s[i];
      if (c === '^') {
        if (s[i + 1] === '(') {
          var close = matchParen(s, i + 1);
          if (close > 0) { out += '<sup>' + fmtInner(s.slice(i + 2, close), true) + '</sup>'; i = close + 1; continue; }
        }
        var m = s.slice(i + 1).match(/^(−?[A-Za-z0-9.]+)/);
        if (m) { out += '<sup>' + fmtInner(m[1], true) + '</sup>'; i += 1 + m[1].length; continue; }
      }
      if (c === '√' && s[i + 1] === '(') {
        var cl = matchParen(s, i + 1);
        if (cl > 0) { out += '√<span class="rad">' + fmtInner(s.slice(i + 2, cl), inSup) + '</span>'; i = cl + 1; continue; }
      }
      out += c;
      i++;
    }
    if (!inSup) {
      // Stacked fractions for number/number and short letter groups like A/l.
      out = out.replace(/(^|[^\w.\/)²³])(\d+(?:\.\d+)?|[A-Za-zπ]{1,3})\/(\d+(?:\.\d+)?|[A-Za-zπ]{1,3})(?![\w.(\/])/g,
        function (all, pre, a, b) {
          if (/^[A-Za-z]/.test(a) && /^[A-Za-z]{2,}$/.test(a) && /^[A-Za-z]{2,}$/.test(b)) return all; // words like and/or
          return pre + fracHtml(a, b);
        });
    }
    return out;
  }

  function fmtPiecewise(body) {
    // body: rule|condition|rule|condition...
    var parts = body.split('|');
    var rows = '';
    for (var i = 0; i + 1 < parts.length; i += 2) {
      rows += '<span class="pw-row"><span class="pw-rule">' + fmtInner(parts[i]) + '</span><span class="pw-if">if ' + fmtInner(parts[i + 1]) + '</span></span>';
    }
    return '<span class="pw"><span class="pw-brace">{</span><span class="pw-rows">' + rows + '</span></span>';
  }

  function fmtTable(body) {
    var rows = body.split(';').map(function (r) {
      var cells = r.split('|');
      return '<tr><th>' + fmtInner(cells[0]) + '</th>' + cells.slice(1).map(function (c) { return '<td>' + fmtInner(c) + '</td>'; }).join('') + '</tr>';
    });
    return '<table class="mtable">' + rows.join('') + '</table>';
  }

  function fmt(text) {
    if (text == null) return '';
    var s = escapeHtml(String(text));
    // Hyphen to real minus, except between two letters (x-axis, half-life).
    s = s.replace(/-/g, function (m, idx, whole) {
      var a = whole[idx - 1] || '', b = whole[idx + 1] || '';
      if (/[A-Za-z]/.test(a) && /[A-Za-z]/.test(b)) return '-';
      return MINUS;
    });
    // Blocks: [[pw:rule|cond|rule|cond]] and [[tbl:x|0|1|2;y|3|5|7]]
    var out = '';
    var re = /\[\[(pw|tbl):([^\]]*)\]\]/g, last = 0, mm;
    while ((mm = re.exec(s))) {
      out += fmtInner(s.slice(last, mm.index)) + (mm[1] === 'pw' ? fmtPiecewise(mm[2]) : fmtTable(mm[2]));
      last = mm.index + mm[0].length;
    }
    out += fmtInner(s.slice(last));
    return out.replace(/\n/g, '<br>');
  }

  // Plain text version (for tests and aria labels).
  function plain(text) {
    return String(text).replace(/\[\[(pw|tbl):([^\]]*)\]\]/g, function (a, kind, body) {
      if (kind === 'tbl') return body.split(';').map(function (r) { return r.split('|').join(' '); }).join(' / ');
      var p = body.split('|'), r = [];
      for (var i = 0; i + 1 < p.length; i += 2) r.push(p[i] + ' if ' + p[i + 1]);
      return '{ ' + r.join('; ') + ' }';
    });
  }

  var MathKit = {
    MINUS: MINUS,
    gcd: gcd,
    isInt: isInt,
    tidy: tidy,
    toFrac: toFrac,
    fmtNum: fmtNum,
    withCommas: withCommas,
    parseNumber: parseNumber,
    checkNumber: checkNumber,
    checkSet: checkSet,
    calc: calc,
    fmt: fmt,
    plain: plain,
    escapeHtml: escapeHtml
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = MathKit;
  else root.MathKit = MathKit;
})(this);
