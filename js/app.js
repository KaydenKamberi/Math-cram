/* app.js — screens and input. Uses MathKit, Logic, Topics, Generators, Graph and FX. */
(function () {
  'use strict';

  var MK = window.MathKit, LG = window.Logic, TP = window.Topics, GEN = window.Generators, GR = window.Graph, FX = window.FX;
  var TOPICS = TP.TOPICS;
  var $app, $hud, $modal;
  var S = LG.load();
  var session = { combo: 0, seen: {}, lastAct: Date.now(), calcAns: null, lastWeak: null };
  var view = { name: 'home' };

  var reduceMotion = false;
  try { reduceMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) { /* ignore */ }
  if (reduceMotion && !S.settings.chillSet) S.settings.chill = true;

  // ---------- small helpers ----------

  var fmt = MK.fmt, esc = MK.escapeHtml;
  function save() { LG.save(S); }
  function byId(id) { return TP.byId(id); }
  function tname(id) { var t = byId(id); return t ? t.name : id; }
  function tlabel(id) { return id === '0' ? 'Unit 0' : id; }
  function zoneName(z) { var f = LG.ZONES.filter(function (x) { return x.id === z; })[0]; return f ? f.name : z; }
  function hashStr(s) { var h = 2166136261 >>> 0; for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; } return h; }
  function q(sel, el) { return (el || $app).querySelector(sel); }
  function qa(sel, el) { return Array.prototype.slice.call((el || $app).querySelectorAll(sel)); }
  function on(sel, fn, el) { var n = q(sel, el); if (n) n.addEventListener('click', fn); return n; }
  function animOK() { return !S.settings.chill; }
  function firstSentence(s) { var m = String(s).match(/^.*?[.!?](\s|$)/); var t = (m ? m[0] : String(s)).trim(); return t.length > 90 ? t.slice(0, 87) + '…' : t; }

  function ansText(box) {
    var a = box.answer;
    if (typeof a === 'number') return MK.fmtNum(a, box.fmt || undefined);
    if (Array.isArray(a)) return a.map(function (x) { return MK.fmtNum(x, box.fmt || undefined); }).join(', ');
    return String(a);
  }

  function setStage(id, stage) {
    var ts = LG.topicState(S, id);
    if (ts.status === 'new') ts.status = 'progress';
    if (ts.status !== 'complete') ts.stage = Math.max(ts.stage, stage);
    ts.lastSeen = Date.now();
    save();
  }

  // A fresh problem that has not appeared yet this session. Falls back to the worked example.
  function newProblem(id, opts) {
    var p = null;
    for (var i = 0; i < 30; i++) {
      var seed = Math.floor(Math.random() * 2147483646) + 1;
      try { p = GEN.has(id) ? GEN.make(id, seed, opts || {}) : null; } catch (e) { p = null; }
      if (!p) break;
      if (!session.seen[p.question]) break;
    }
    if (!p) p = TP.example(id);
    session.seen[p.question] = 1;
    return p;
  }

  function graphFor(p, phase) {
    if (p.example) return p.graphFn ? p.graphFn(phase === 'question' ? 0 : 99) : null;
    if (phase === 'question') return p.graph || null;
    return p.graph || p.solGraph || null;
  }
  function mountGraph(el, spec) { if (el) GR.mount(el, spec, { animate: animOK() }); }

  // ---------- problem panel with highlights ----------

  function highlight(text, hl) {
    if (!hl) return fmt(text);
    var list = [].concat(hl), ranges = [];
    list.forEach(function (h) {
      var at = text.indexOf(h);
      if (at >= 0) ranges.push([at, at + h.length]);
    });
    ranges.sort(function (a, b) { return a[0] - b[0]; });
    var out = '', pos = 0;
    ranges.forEach(function (r) {
      if (r[0] < pos) return;
      out += fmt(text.slice(pos, r[0])) + '<mark class="glow">' + fmt(text.slice(r[0], r[1])) + '</mark>';
      pos = r[1];
    });
    return out + fmt(text.slice(pos));
  }

  function problemPanel(p, opts) {
    opts = opts || {};
    var calc = p.calc ? '<button class="calc-chip" data-open-calc="1" title="This one needs a calculator">🧮 Calculator</button>' : '';
    var gold = opts.golden ? '<span class="gold-chip">★ GOLDEN ×5 XP</span>' : '';
    return '<div class="problem panel pinned" id="problem"><div class="problem-head"><span class="plabel">' + esc(opts.label || 'Problem') + '</span>' + gold + calc + '</div>' +
      '<div class="ptext">' + highlight(p.question, opts.hl) + '</div></div>';
  }

  function stageBar(active) {
    var names = ['Watch it', 'Do it together', 'Solo'];
    return '<ol class="stagebar">' + names.map(function (n, i) {
      return '<li class="' + (i + 1 === active ? 'on' : i + 1 < active ? 'past' : '') + '">' + (i + 1) + '. ' + n + '</li>';
    }).join('') + '</ol>';
  }

  function topBar(title, backLabel, backFn) {
    view.back = backFn;
    return '<div class="topbar"><button class="btn ghost small" id="back">◀ ' + esc(backLabel || 'Home') + '</button><h1 class="ttitle">' + title + '</h1></div>';
  }
  function wireBack() { on('#back', function () { (view.back || showHome)(); }); }

  // ---------- answer boxes ----------

  function boxOrder(p, key, n) {
    var r = LG.rng(hashStr(p.question + '|' + key));
    var idx = [];
    for (var i = 0; i < n; i++) idx.push(i);
    for (var j = n - 1; j > 0; j--) { var k = Math.floor(r() * (j + 1)); var t = idx[j]; idx[j] = idx[k]; idx[k] = t; }
    return idx;
  }

  function boxHtml(p, box, key) {
    var a = box.answer;
    var label = esc(MK.plain(box.ask || 'Answer'));
    if (typeof a === 'number') {
      return '<div class="box num" data-key="' + key + '"><input class="ans" data-key="' + key + '" type="text" inputmode="text" autocomplete="off" spellcheck="false" aria-label="' + label + '" placeholder="type a number"></div>';
    }
    if (Array.isArray(a)) {
      var inputs = a.map(function (x, i) {
        return '<input class="ans set" data-key="' + key + '" data-i="' + i + '" type="text" inputmode="text" autocomplete="off" spellcheck="false" aria-label="' + label + ', number ' + (i + 1) + ' of ' + a.length + '" placeholder="?">';
      });
      return '<div class="box set" data-key="' + key + '">' + inputs.join('<span class="and">and</span>') + '<span class="anyorder">any order</span></div>';
    }
    var order = boxOrder(p, key, box.choices.length);
    return '<div class="box choices" role="group" aria-label="' + label + '" data-key="' + key + '">' + order.map(function (ci, n) {
      return '<button class="choice" type="button" data-key="' + key + '" data-ci="' + ci + '" aria-pressed="false"><span class="ckey">' + (n + 1) + '</span><span class="ctext">' + fmt(box.choices[ci]) + '</span></button>';
    }).join('') + '</div>';
  }

  function readBox(box, key, scope) {
    scope = scope || $app;
    if (typeof box.answer === 'number') { var i = q('input.ans[data-key="' + key + '"]', scope); return i ? i.value : ''; }
    if (Array.isArray(box.answer)) return qa('input.ans[data-key="' + key + '"]', scope).map(function (x) { return x.value; });
    var sel = q('.choice[data-key="' + key + '"][aria-pressed="true"]', scope);
    return sel ? box.choices[Number(sel.getAttribute('data-ci'))] : null;
  }

  function writeBox(box, key, val, scope) {
    scope = scope || $app;
    if (val == null) return;
    if (typeof box.answer === 'number') { var i = q('input.ans[data-key="' + key + '"]', scope); if (i) i.value = val; return; }
    if (Array.isArray(box.answer)) { qa('input.ans[data-key="' + key + '"]', scope).forEach(function (x, k) { x.value = val[k] || ''; }); return; }
    var ci = box.choices.indexOf(val);
    qa('.choice[data-key="' + key + '"]', scope).forEach(function (b) { b.setAttribute('aria-pressed', Number(b.getAttribute('data-ci')) === ci ? 'true' : 'false'); });
  }

  function judge(box, val) {
    if (typeof box.answer === 'number') return MK.checkNumber(val, box.answer, box.check || {});
    if (Array.isArray(box.answer)) return MK.checkSet(val, box.answer, box.check || {});
    if (val == null) return { status: 'unreadable', message: 'Pick one of the choices first.' };
    return { status: val === box.answer ? 'right' : 'wrong' };
  }

  function padHtml() {
    var keys = ['7', '8', '9', '/', '4', '5', '6', '−', '1', '2', '3', '.', '0', '⌫', '↵'];
    return '<div class="pad" aria-label="Number pad">' + keys.map(function (k) {
      var lbl = k === '⌫' ? 'Delete' : k === '↵' ? 'Enter' : k;
      return '<button type="button" class="padk' + (k === '↵' ? ' enter' : '') + '" data-pad="' + k + '" aria-label="' + lbl + '">' + (k === '↵' ? 'Enter' : k) + '</button>';
    }).join('') + '</div>';
  }

  function padPress(k) {
    var inp = view.lastInput && view.lastInput.isConnected ? view.lastInput : q('input.ans');
    if (k === '↵') { if (view.primary) view.primary(); return; }
    if (!inp) return;
    if (k === '⌫') inp.value = inp.value.slice(0, -1);
    else inp.value += (k === '−' ? '-' : k);
    inp.focus();
    inp.dispatchEvent(new Event('input', { bubbles: true }));
  }

  function choose(btn) {
    var key = btn.getAttribute('data-key');
    if (btn.disabled) return;
    qa('.choice[data-key="' + key + '"]').forEach(function (b) { b.setAttribute('aria-pressed', b === btn ? 'true' : 'false'); });
    FX.sound('click');
    if (view.onChoose) view.onChoose(key, btn);
  }

  function hasNumberBox(boxes) { return boxes.some(function (b) { return typeof b.answer === 'number' || Array.isArray(b.answer); }); }

  // ---------- rewards ----------

  function gainXP(n, el, golden) {
    S.xp += n;
    save();
    renderHud();
    FX.flyXP($hud.querySelector('.xpbar'), n, golden);
  }

  function rightStep(el) {
    session.combo += 1;
    if (session.combo > S.bestCombo) S.bestCombo = session.combo;
    FX.sound('pop', session.combo);
    FX.burst(el);
    gainXP(LG.stepXP(session.combo), el);
    FX.combo(session.combo, el);
  }
  function breakCombo() {
    if (session.combo) { session.combo = 0; FX.comboBreak(); renderHud(); }
  }

  // Topic finished: mark it, XP, zone trophy. Returns {newly, zone}.
  function completeTopic(id) {
    var ts = LG.topicState(S, id);
    var newly = ts.status !== 'complete';
    ts.status = 'complete'; ts.stage = 3; ts.soloFails = 0; ts.lastSeen = Date.now();
    if (newly) { ts.completedAt = Date.now(); S.xp += LG.XP.topic; }
    var zone = null;
    var z = byId(id).zone;
    if (!S.zonesDone[z] && LG.zoneComplete(S, TOPICS, z)) { S.zonesDone[z] = true; S.xp += LG.XP.zone; zone = z; }
    save(); renderHud();
    return { newly: newly, zone: zone };
  }

  function zoneCelebration(z, then) {
    FX.sound('fanfare');
    FX.confetti(260);
    showModal('<div class="celebrate"><div class="trophy">🏆</div><h2>ZONE ' + z + ' CLEARED!</h2><p>' + esc(zoneName(z)) + '</p><p class="xpbig">+' + LG.XP.zone + ' XP</p>' +
      '<button class="btn big" id="zone-ok">LET’S GO</button></div>', { celebrate: true });
    var b = document.getElementById('zone-ok');
    b.focus();
    b.addEventListener('click', function () { closeModal(); if (then) then(); });
  }

  // ---------- HUD ----------

  function measurePins() {
    var root = document.documentElement;
    var hudStatic = window.getComputedStyle($hud).position !== 'sticky';
    root.style.setProperty('--hud-h', (hudStatic ? 0 : $hud.offsetHeight) + 'px');
    var pr = document.getElementById('problem');
    root.style.setProperty('--prob-h', (pr ? pr.offsetHeight : 0) + 'px');
  }

  function renderHud() {
    var r = LG.rankFor(S.xp);
    var done = LG.completedCount(S, TOPICS);
    var mins = S.study.date === LG.today() ? Math.floor(S.study.sec / 60) : 0;
    $hud.innerHTML = '<button class="logo" data-hud="home" aria-label="Home">MATH<span>CRAM</span></button>' +
      '<div class="rank"><div class="rank-name">' + esc(r.name) + '</div><div class="xpbar" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="' + Math.round(r.progress * 100) + '"><div style="width:' + Math.round(r.progress * 100) + '%"></div></div>' +
      '<div class="xp-num">' + MK.withCommas(String(S.xp)) + ' XP' + (r.next ? ' · next rank at ' + MK.withCommas(String(r.next)) : '') + '</div></div>' +
      '<div class="stats"><span title="Topics complete"><b>' + done + '</b>/25 topics</span><span title="Minutes studied today"><b>' + mins + '</b> min today</span>' +
      (session.combo >= 2 ? '<span class="combo">×' + session.combo + ' combo</span>' : '') + '</div>' +
      '<div class="hud-btns"><button data-hud="calc" title="Calculator" aria-label="Calculator">🧮</button>' +
      '<button data-hud="mute" title="Sound" aria-label="' + (S.settings.sound ? 'Mute sound' : 'Turn sound on') + '">' + (S.settings.sound ? '🔊' : '🔇') + '</button>' +
      '<button data-hud="settings" title="Settings" aria-label="Settings">⚙️</button></div>';
    measurePins();
  }

  // ---------- HOME ----------

  var STATUS_LABEL = { 'new': 'New', progress: 'In progress', complete: 'Complete', review: 'Needs review' };

  function showHome() {
    view = { name: 'home' };
    var rec = LG.nextRecommended(S, TOPICS);
    var done = LG.completedCount(S, TOPICS);
    var html = '<section class="home">';
    html += '<div class="hero panel-neon"><button class="keep-going" id="kg"><span class="kg-big">KEEP GOING ▶</span><span class="kg-small">' + tlabel(rec) + ' · ' + esc(tname(rec)) + '</span></button>' +
      '<div class="hero-btns"><button class="btn" id="go-final">📝 Practice Final' + (S.exam && !S.exam.done ? ' (resume)' : '') + '</button>' +
      '<button class="btn" id="go-weak">🔧 Fix My Weak Spots</button><button class="btn" id="go-sheet">📄 Formula Sheet</button></div>' +
      '<p class="hero-note">' + done + ' of 25 topics complete. Every topic is open. Stars show how much each one is worth on the final.</p></div>';
    var trophies = LG.ZONES.filter(function (z) { return S.zonesDone[z.id]; });
    if (trophies.length) html += '<div class="shelf">' + trophies.map(function (z) { return '<span class="trophy-sm" title="Zone ' + z.id + ' cleared">🏆 ' + z.id + '</span>'; }).join('') + '</div>';
    LG.ZONES.forEach(function (z) {
      html += '<section class="zone"><h2>Zone ' + z.id + ': ' + esc(z.name) + (S.zonesDone[z.id] ? ' <span class="zt">🏆</span>' : '') + '</h2><div class="tiles">';
      TOPICS.filter(function (t) { return t.zone === z.id; }).forEach(function (t) {
        var st = LG.status(S, t.id);
        html += '<button class="tile st-' + st + (t.id === rec ? ' rec' : '') + '" data-topic="' + esc(t.id) + '">' +
          '<span class="tid">' + tlabel(t.id) + '</span><span class="tname">' + esc(t.name) + '</span>' +
          '<span class="tfoot"><span class="tstat">' + STATUS_LABEL[st] + '</span><span class="prio" title="Priority ' + t.priority + ' of 3" aria-label="Priority ' + t.priority + ' of 3">' + '★★★'.slice(0, t.priority) + '<span class="dim">' + '★★★'.slice(0, 3 - t.priority) + '</span></span></span></button>';
      });
      html += '</div></section>';
    });
    html += '</section>';
    $app.innerHTML = html;
    on('#kg', function () { showTopic(rec, true); });
    on('#go-final', showFinalStart);
    on('#go-weak', showWeak);
    on('#go-sheet', showSheet);
    qa('.tile').forEach(function (b) { b.addEventListener('click', function () { showTopic(b.getAttribute('data-topic')); }); });
    view.primary = function () { showTopic(rec, true); };
    window.scrollTo(0, 0);
    q('#kg').focus({ preventScroll: true });
  }

  // ---------- TOPIC INTRO ----------

  function showTopic(id, autostart) {
    var t = byId(id), ts = LG.topicState(S, id);
    ts.lastSeen = Date.now(); save();
    view = { name: 'topic', id: id };
    var st = LG.status(S, id);
    var weak = LG.weakStep(S, id);
    var main, mainLabel;
    if (st === 'complete' || st === 'review') { mainLabel = 'Practice: solo problem ▶'; main = function () { showSolo(id, 'solo'); }; }
    else if (ts.stage >= 3) { mainLabel = 'Continue: Solo ▶'; main = function () { showSolo(id, 'solo'); }; }
    else if (ts.stage === 2) { mainLabel = 'Continue: Do it together ▶'; main = function () { showTogether(id); }; }
    else { mainLabel = 'Start: Watch it ▶'; main = function () { showWatch(id); }; }
    var html = topBar(tlabel(id) + ' · ' + esc(t.name), 'Home', showHome);
    html += stageBar(st === 'complete' || st === 'review' ? 4 : Math.max(1, ts.stage));
    html += '<div class="panel intro"><p class="kicker">The big idea</p><p class="big">' + fmt(t.big) + '</p>' +
      '<p class="kicker">Key rule</p><p class="formula">' + fmt(t.formula) + '</p></div>';
    if (weak) html += '<div class="note warn">🔎 You keep slipping on step ' + stepNumFromKey(weak.key) + ': ' + fmt(weak.label) + '</div>';
    if (st === 'review') html += '<div class="note warn">This one needs review. A couple of solo problems will fix it.</div>';
    html += '<div class="actions"><button class="btn big" id="main">' + mainLabel + '</button>' +
      (ts.stage >= 2 || st === 'complete' || st === 'review' ? '<button class="btn" id="rewatch">Watch it again</button>' : '') +
      '<button class="btn alt" id="testout">I already know this</button></div>' +
      '<p class="small-note">“I already know this” gives you one solo problem cold. Get it right and the topic is done. Miss it and you start at Watch it, with no penalty.</p>';
    $app.innerHTML = html;
    wireBack();
    on('#main', main);
    on('#rewatch', function () { showWatch(id); });
    on('#testout', function () { showSolo(id, 'testout'); });
    view.primary = main;
    window.scrollTo(0, 0);
    q('#main').focus({ preventScroll: true });
    if (autostart && st === 'new') { /* stay on the intro so the big idea is read first */ }
  }

  function stepNumFromKey(key) {
    var m = String(key).match(/:(r|s)(\d+)$/);
    return m ? Number(m[2]) + 1 : '?';
  }

  // ---------- STAGE 1: WATCH IT ----------

  function showWatch(id, useExtra) {
    setStage(id, 1);
    var ex = TP.example(id, useExtra);
    view = { name: 'watch', id: id, ex: ex, shown: 1, finished: false, extra: !!useExtra, graphKey: null };
    var t = byId(id);
    var html = topBar(tlabel(id) + ' · ' + esc(t.name), 'Topic', function () { showTopic(id); });
    html += stageBar(1);
    html += '<div id="problem-slot"></div>';
    html += '<div class="cols"><div class="col-main">' +
      (useExtra ? '<div class="note">Second example. This one has a hole.</div>' : '<div class="panel bigidea"><p>' + fmt(t.big) + '</p></div>') +
      '<div id="steps" class="steps"></div><div id="watch-end"></div><div class="actions" id="watch-actions"></div></div>' +
      '<div class="col-side"><div id="graph" class="graph-box panel"></div></div></div>';
    $app.innerHTML = html;
    wireBack();
    window.scrollTo(0, 0);
    updateWatch();
  }

  function graphKey(spec) {
    if (!spec) return 'none';
    try { return JSON.stringify(spec, function (k, v) { return typeof v === 'function' ? String(v).length : v; }); } catch (e) { return String(Math.random()); }
  }

  function stepCardHtml(s, i, cls, extra) {
    return '<div class="step panel ' + (cls || '') + '"><div class="snum">Step ' + (i + 1) + '</div>' +
      '<div class="sdo">' + fmt(s.do) + '</div><div class="swhy"><b>Why:</b> ' + fmt(s.why) + '</div>' +
      '<div class="sres"><span class="sask">' + fmt(s.ask) + '</span> <span class="sans">' + fmt(ansText(s)) + '</span></div>' + (extra || '') + '</div>';
  }

  function updateWatch() {
    var v = view, ex = v.ex, t = byId(v.id);
    var cur = ex.steps[v.shown - 1];
    q('#problem-slot').innerHTML = problemPanel(ex, { hl: v.finished ? null : cur.hl, label: v.extra ? 'Second example' : 'Worked example' });
    measurePins();
    q('#steps').innerHTML = ex.steps.slice(0, v.shown).map(function (s, i) {
      return stepCardHtml(s, i, i < v.shown - 1 || v.finished ? 'faded' : 'current reveal');
    }).join('');
    var spec = ex.graphFn ? ex.graphFn(v.shown) : null;
    var key = graphKey(spec);
    var gbox = q('#graph');
    if (key !== v.graphKey) { v.graphKey = key; mountGraph(gbox, spec); gbox.style.display = spec ? '' : 'none'; }
    var acts = q('#watch-actions'), end = q('#watch-end');
    if (!v.finished) {
      end.innerHTML = '';
      var last = v.shown >= ex.steps.length;
      acts.innerHTML = '<button class="btn big" id="wnext">' + (last ? 'Finish the example ▶' : 'Next step ▶') + '</button><span class="kbd-hint">or press Enter</span>' +
        '<span class="progress-txt">Step ' + v.shown + ' of ' + ex.steps.length + '</span>';
      v.primary = function () {
        if (v.shown < ex.steps.length) { v.shown++; FX.sound('click'); updateWatch(); scrollToLast('#steps .step'); }
        else { v.finished = true; updateWatch(); }
      };
      on('#wnext', v.primary);
      q('#wnext').focus({ preventScroll: true });
    } else {
      end.innerHTML = '<div class="panel trap"><p class="kicker">⚠️ Watch out</p><p>' + fmt(t.trap) + '</p></div>';
      var needExtra = t.extra && !v.extra;
      var required = needExtra && t.id === '2.6';
      acts.innerHTML = (needExtra ? '<button class="btn ' + (required ? 'big' : '') + '" id="wextra">' + (required ? 'Next: second example (with a hole) ▶' : 'See a second example') + '</button>' : '') +
        (!required ? '<button class="btn big" id="wtog">Do one together ▶</button>' : '') +
        '<button class="btn ghost" id="wagain">Replay this example</button>';
      on('#wextra', function () { showWatch(v.id, true); });
      on('#wtog', function () { showTogether(v.id); });
      on('#wagain', function () { showWatch(v.id, v.extra); });
      v.primary = required ? function () { showWatch(v.id, true); } : function () { showTogether(v.id); };
      var b = q(required ? '#wextra' : '#wtog');
      if (b) b.focus({ preventScroll: true });
      end.scrollIntoView({ block: 'nearest', behavior: animOK() ? 'smooth' : 'auto' });
    }
  }

  function scrollToLast(sel) {
    var all = qa(sel);
    var el = all[all.length - 1];
    if (el) el.scrollIntoView({ block: 'nearest', behavior: animOK() ? 'smooth' : 'auto' });
  }

  // ---------- STAGE 2: DO IT TOGETHER (also used for "find where it went wrong") ----------

  function showTogether(id) {
    setStage(id, 2);
    var p = newProblem(id, { main: true });
    startSteps(id, p, 'together');
  }

  function startSteps(id, p, mode, after) {
    var t = byId(id);
    view = { name: 'steps', id: id, p: p, mode: mode, ex: TP.example(id), idx: 0, misses: 0, results: [], firstWrong: null, after: after || null, wrongChoices: {} };
    var title = mode === 'walk' ? 'Let’s find where it went wrong' : 'Do it together';
    var html = topBar(tlabel(id) + ' · ' + esc(t.name), 'Topic', function () { showTopic(id); });
    html += stageBar(mode === 'walk' ? 3 : 2);
    html += problemPanel(p, { label: title });
    html += '<div class="cols"><div class="col-main"><div id="steps" class="steps"></div><div id="steps-end"></div></div>' +
      '<div class="col-side"><div id="graph" class="graph-box panel"></div><div id="helpex"></div></div></div>';
    $app.innerHTML = html;
    wireBack();
    var spec = graphFor(p, 'steps');
    var gb = q('#graph');
    mountGraph(gb, spec);
    gb.style.display = spec ? '' : 'none';
    window.scrollTo(0, 0);
    renderSteps();
  }

  function renderSteps() {
    var v = view, p = v.p;
    var html = '';
    p.steps.forEach(function (s, i) {
      if (i < v.idx) {
        var res = v.results[i];
        html += '<div class="step panel locked ' + (res === 'missed' ? 'missed' : 'right') + '"><div class="snum">Step ' + (i + 1) + (res === 'missed' ? ' · shown' : ' ✔') + '</div>' +
          '<div class="sdo">' + fmt(s.do) + '</div><div class="sres"><span class="sask">' + fmt(s.ask) + '</span> <span class="sans">' + fmt(ansText(s)) + '</span></div>' +
          '<div class="swhy"><b>Why:</b> ' + fmt(s.why) + '</div>' + (res === 'right' ? '<span class="stamp" aria-hidden="true">✔</span>' : '') + '</div>';
      } else if (i === v.idx) {
        html += '<div class="step panel current" id="cur"><div class="snum">Step ' + (i + 1) + ' of ' + p.steps.length + '</div>' +
          '<div class="sdo">' + fmt(s.do) + '</div><label class="sask big">' + fmt(s.ask) + '</label>' +
          boxHtml(p, s, 's' + i) +
          '<div class="row"><button class="btn big" id="check">Check ✔</button><span class="kbd-hint">Enter</span></div>' +
          (hasNumberBox([s]) ? padHtml() : '') +
          '<div class="feedback" id="fb" aria-live="polite"></div></div>';
      }
    });
    q('#steps').innerHTML = html;
    q('#helpex').innerHTML = '';
    if (v.idx >= p.steps.length) { stepsDone(); return; }
    var s = p.steps[v.idx];
    (v.wrongChoices[v.idx] || []).forEach(function (ci) {
      var b = q('.choice[data-key="s' + v.idx + '"][data-ci="' + ci + '"]');
      if (b) { b.disabled = true; b.classList.add('wrong'); }
    });
    v.primary = submitStep;
    v.onChoose = function () { submitStep(); };
    on('#check', submitStep);
    focusFirst('#cur');
    var cur = q('#cur');
    if (v.idx > 0 && cur) cur.scrollIntoView({ block: 'nearest', behavior: animOK() ? 'smooth' : 'auto' });
  }

  function focusFirst(scopeSel) {
    var scope = q(scopeSel);
    if (!scope) return;
    var el = q('input.ans', scope) || q('.choice:not([disabled])', scope) || q('#check', scope);
    if (el) el.focus({ preventScroll: true });
  }

  function hintFor(s) {
    if (s.hint) return s.hint;
    if (typeof s.answer === 'number' || Array.isArray(s.answer)) return 'Read the step again and do the arithmetic one small piece at a time.';
    return 'Read the “Why” idea from the worked example and pick the choice that matches it.';
  }

  function submitStep() {
    var v = view, p = v.p, s = p.steps[v.idx];
    if (!s || v.locked) return;
    var key = 's' + v.idx;
    var val = readBox(s, key);
    var r = judge(s, val);
    var fb = q('#fb');
    var box = q('.box[data-key="' + key + '"]');
    if (r.status === 'unreadable' || r.status === 'close') {
      fb.innerHTML = '<div class="msg neutral">' + fmt(r.message) + '</div>';
      if (r.status === 'close') FX.sound('soft');
      return;
    }
    if (r.status === 'right') {
      v.results[v.idx] = 'right';
      rightStep(q('#check'));
      v.idx++; v.misses = 0;
      renderSteps();
      return;
    }
    // wrong
    breakCombo();
    FX.sound('soft');
    FX.bounce(box);
    v.misses++;
    if (s.choices) {
      var ci = s.choices.indexOf(val);
      (v.wrongChoices[v.idx] = v.wrongChoices[v.idx] || []).push(ci);
      var wb = q('.choice[data-key="' + key + '"][data-ci="' + ci + '"]');
      if (wb) { wb.disabled = true; wb.classList.add('wrong'); wb.setAttribute('aria-pressed', 'false'); }
    } else {
      var inp = q('input.ans', q('#cur'));
      if (inp) inp.select();
    }
    if (v.misses === 1) {
      var exRef = s.ref != null && v.ex && v.ex.steps[s.ref] ? v.ex.steps[s.ref] : null;
      LG.stepMissed(S, v.id, s.key || ('s' + v.idx), firstSentence(exRef ? exRef.do : s.do), false);
      save();
      if (v.mode === 'walk' && v.firstWrong === null) v.firstWrong = v.idx;
    }
    var signTxt = r.sign ? '<b>Check your sign.</b> The size is right. ' : '';
    if (v.misses === 1) {
      fb.innerHTML = '<div class="msg wrongmsg">Not quite. ' + signTxt + fmt(hintFor(s)) + '</div>';
    } else if (v.misses === 2) {
      fb.innerHTML = '<div class="msg wrongmsg">Still not it. ' + signTxt + 'Look at the matching step from the worked example. ' + fmt(hintFor(s)) + '</div>';
      var ex = v.ex, ref = s.ref;
      var exStep = ex && ref != null ? ex.steps[ref] : null;
      q('#helpex').innerHTML = exStep ? '<div class="helpex">' + '<p class="kicker">From the worked example</p>' +
        '<p class="exq">' + fmt(ex.question) + '</p>' + stepCardHtml(exStep, ref, 'mini') + '</div>' :
        '<div class="helpex"><p class="kicker">The idea behind this step</p><div class="panel step mini"><div class="sdo">' + fmt(s.why) + '</div></div></div>';
      var hx = q('#helpex');
      if (window.innerWidth < 900) hx.scrollIntoView({ block: 'nearest', behavior: animOK() ? 'smooth' : 'auto' });
    } else {
      v.results[v.idx] = 'missed';
      LG.addMiss(S, v.id, 1);
      save();
      v.locked = true;
      fb.innerHTML = '<div class="msg reveal">Here it is: <b>' + fmt(ansText(s)) + '</b>. ' + fmt(s.why) + '</div>' +
        '<button class="btn big" id="cont">Got it, continue ▶</button>';
      qa('#cur input, #cur .choice, #check').forEach(function (e) { e.disabled = true; });
      var go = function () { v.locked = false; v.idx++; v.misses = 0; renderSteps(); };
      on('#cont', go);
      v.primary = go;
      q('#cont').focus({ preventScroll: true });
    }
  }

  function stepsDone() {
    var v = view, p = v.p, t = byId(v.id);
    var missed = v.results.filter(function (x) { return x === 'missed'; }).length;
    var end = q('#steps-end');
    var graphSpec = graphFor(p, 'solution');
    if (graphSpec && q('#graph').style.display === 'none') { mountGraph(q('#graph'), graphSpec); q('#graph').style.display = ''; }
    if (v.mode === 'together') {
      setStage(v.id, 3);
      end.innerHTML = '<div class="panel done-card"><h2>' + (missed ? 'Done together!' : 'Every step right! 🔥') + '</h2><p>' +
        (missed ? 'You needed help on ' + missed + ' step' + (missed > 1 ? 's' : '') + '. That’s how learning works. ' : '') + 'Now try one alone: same steps, no hints.</p>' +
        '<div class="actions"><button class="btn big" id="gosolo">Go solo ▶</button><button class="btn ghost" id="again">Do another together</button></div></div>';
      on('#gosolo', function () { showSolo(v.id, 'solo'); });
      on('#again', function () { showTogether(v.id); });
      v.primary = function () { showSolo(v.id, 'solo'); };
      q('#gosolo').focus({ preventScroll: true });
    } else {
      var w = v.firstWrong;
      var msg = w !== null ? 'The step to watch is <b>step ' + (w + 1) + '</b>: ' + fmt(firstSentence(p.steps[w].do)) + ' Slow down on that one next time.' :
        'You got every step right this time, so the slip was probably a quick mental mistake. Take the solo one step at a time.';
      end.innerHTML = '<div class="panel done-card"><h2>Found it</h2><p>' + msg + '</p><div class="actions"><button class="btn big" id="fresh">Try a fresh solo problem ▶</button>' +
        '<button class="btn ghost" id="rew">Replay Watch it</button></div></div>';
      on('#fresh', function () { showSolo(v.id, 'solo'); });
      on('#rew', function () { showWatch(v.id); });
      v.primary = function () { showSolo(v.id, 'solo'); };
      q('#fresh').focus({ preventScroll: true });
    }
    end.scrollIntoView({ block: 'nearest', behavior: animOK() ? 'smooth' : 'auto' });
  }

  // ---------- final-answer boxes (Solo, test out, mix-in, weak spots) ----------

  function finalBoxesHtml(p, prefix) {
    return p.final.map(function (f, i) {
      return '<div class="fbox" data-fi="' + i + '"><label class="sask big">' + (p.final.length > 1 ? '<span class="fnum">' + (i + 1) + '</span> ' : '') + fmt(f.ask) + '</label>' + boxHtml(p, f, prefix + i) + '<div class="fmark" aria-live="polite"></div></div>';
    }).join('');
  }

  // Check all final boxes. Returns {status:'right'|'wrong'|'close'|'unreadable', results, message}
  function checkFinal(p, prefix, scope) {
    var results = p.final.map(function (f, i) { return judge(f, readBox(f, prefix + i, scope)); });
    var un = results.filter(function (r) { return r.status === 'unreadable'; });
    if (un.length) {
      var idx = results.indexOf(un[0]);
      return { status: 'unreadable', results: results, message: (p.final.length > 1 ? 'Box ' + (idx + 1) + ': ' : '') + un[0].message };
    }
    var wrong = results.filter(function (r) { return r.status === 'wrong'; }).length;
    var close = results.filter(function (r) { return r.status === 'close'; });
    if (!wrong && close.length) return { status: 'close', results: results, message: close[0].message };
    return { status: wrong ? 'wrong' : 'right', results: results };
  }

  function markBoxes(results, scope) {
    qa('.fbox', scope).forEach(function (el, i) {
      var r = results[i];
      el.classList.remove('ok', 'bad');
      if (!r) return;
      if (r.status === 'right') el.classList.add('ok');
      else if (r.status === 'wrong') el.classList.add('bad');
      var m = q('.fmark', el);
      if (m) m.textContent = r.status === 'right' ? '✔ right' : r.status === 'wrong' ? (r.sign ? '✖ check your sign' : '✖ not this one') : '';
    });
  }

  function solutionHtml(p, title) {
    return '<div class="solution"><h3>' + esc(title || 'Full solution') + '</h3>' + p.steps.map(function (s, i) { return stepCardHtml(s, i, 'sol'); }).join('') + '</div>';
  }

  // ---------- STAGE 3: SOLO and TEST OUT ----------

  function showSolo(id, mode) {
    if (mode !== 'testout') setStage(id, 3);
    var t = byId(id);
    var p = newProblem(id, { main: true });
    var golden = mode === 'solo' && Math.random() < 0.1;
    view = { name: 'solo', id: id, p: p, mode: mode, golden: golden, done: false };
    var html = topBar(tlabel(id) + ' · ' + esc(t.name), 'Topic', function () { showTopic(id); });
    html += mode === 'testout' ? '<div class="note">Test out: one problem, no hints. Get it right and this topic is done.</div>' : stageBar(3);
    html += problemPanel(p, { label: mode === 'testout' ? 'Test out' : 'Solo', golden: golden });
    html += '<div class="cols"><div class="col-main"><div class="panel answers" id="answers">' + finalBoxesHtml(p, 'f') +
      '<div class="row"><button class="btn big" id="submit">Submit ✔</button><span class="kbd-hint">Enter</span></div>' +
      (hasNumberBox(p.final) ? padHtml() : '') + '<div class="feedback" id="fb" aria-live="polite"></div></div><div id="solo-end"></div></div>' +
      '<div class="col-side"><div id="graph" class="graph-box panel"></div></div></div>';
    $app.innerHTML = html;
    wireBack();
    var spec = graphFor(p, 'question');
    mountGraph(q('#graph'), spec);
    q('#graph').style.display = spec ? '' : 'none';
    view.primary = submitSolo;
    view.onChoose = null;
    on('#submit', submitSolo);
    window.scrollTo(0, 0);
    focusFirst('#answers');
    if (golden) { FX.sound('gold'); FX.popup('GOLDEN PROBLEM ×5', 'gold'); }
  }

  function submitSolo() {
    var v = view, p = v.p;
    if (v.done) return;
    var res = checkFinal(p, 'f');
    var fb = q('#fb');
    if (res.status === 'unreadable' || res.status === 'close') {
      fb.innerHTML = '<div class="msg neutral">' + fmt(res.message) + '</div>';
      if (res.status === 'close') { FX.sound('soft'); markBoxes(res.results.map(function (r) { return r.status === 'close' ? null : r; })); }
      return;
    }
    v.done = true;
    qa('#answers input, #answers .choice, #submit').forEach(function (e) { e.disabled = true; });
    markBoxes(res.results);
    var ts = LG.topicState(S, v.id);
    var end = q('#solo-end');
    if (res.status === 'right') {
      LG.soloResult(S, v.id, true);
      session.combo += 1;
      FX.combo(session.combo);
      var xp = LG.XP.solo * (v.golden ? LG.XP.goldenMult : 1);
      FX.sound('big');
      FX.confetti(v.golden ? 260 : 170);
      FX.burst(q('#submit'), 26);
      FX.popup(v.golden ? 'GOLDEN! ' + FX.line() : FX.line(), 'big');
      gainXP(xp, q('#submit'), v.golden);
      var c = completeTopic(v.id);
      var mix = LG.pickMixins(S, TOPICS, v.id);
      var parts = ['Solo: +' + xp + ' XP' + (v.golden ? ' (golden ×5)' : '')];
      if (c.newly) parts.push('Topic complete: +' + LG.XP.topic + ' XP');
      end.innerHTML = '<div class="panel done-card win"><h2>' + (c.newly ? 'TOPIC COMPLETE! 🎉' : 'SOLVED IT! 🔥') + '</h2><p>' + parts.join(' · ') + '</p>' +
        '<div class="actions">' + (mix.length ? '<button class="btn big" id="mix">Bonus: 2 quick review problems ▶</button>' : '<button class="btn big" id="next">Next topic ▶</button>') +
        '<button class="btn ghost" id="home2">Home</button></div></div>';
      var go = mix.length ? function () { startMixin(mix, v.id); } : function () { showTopicDone(v.id); };
      on('#mix', go); on('#next', go); on('#home2', showHome);
      view.primary = go;
      var focusBtn = q('#mix') || q('#next');
      if (c.zone) zoneCelebration(c.zone, function () { if (focusBtn) focusBtn.focus(); });
      else if (focusBtn) focusBtn.focus({ preventScroll: true });
      end.scrollIntoView({ block: 'nearest', behavior: animOK() ? 'smooth' : 'auto' });
      return;
    }
    breakCombo();
    FX.sound('soft');
    if (v.mode === 'testout') {
      ts.lastSeen = Date.now(); save();
      end.innerHTML = '<div class="panel done-card"><h2>No problem. Let’s learn it properly.</h2><p>Nothing lost. Watch one, do one together, then do one alone.</p>' +
        '<div class="actions"><button class="btn big" id="learn">Start: Watch it ▶</button></div>' + solutionHtml(p, 'How this one works') + '</div>';
      on('#learn', function () { showWatch(v.id); });
      view.primary = function () { showWatch(v.id); };
      q('#learn').focus({ preventScroll: true });
      return;
    }
    LG.soloResult(S, v.id, false);
    ts.soloFails += 1;
    save();
    var stuck = ts.soloFails >= 3;
    end.innerHTML = '<div class="panel done-card"><h2>Close one. Let’s find where it went wrong.</h2>' +
      '<p>We’ll go through this same problem step by step. The first step that trips you up is the one to watch.</p>' +
      (stuck ? '<div class="note warn">This topic is being stubborn (' + ts.soloFails + ' tries). It’s fine to replay Watch it, or come back later with fresh eyes.</div>' : '') +
      '<div class="actions"><button class="btn big" id="walk">Find the slip ▶</button>' +
      (stuck ? '<button class="btn" id="rew">Replay Watch it</button><button class="btn ghost" id="later">Come back later</button>' : '') + '</div></div>';
    on('#walk', function () { startSteps(v.id, p, 'walk'); });
    on('#rew', function () { showWatch(v.id); });
    on('#later', showHome);
    view.primary = function () { startSteps(v.id, p, 'walk'); };
    q('#walk').focus({ preventScroll: true });
    end.scrollIntoView({ block: 'nearest', behavior: animOK() ? 'smooth' : 'auto' });
  }

  function showTopicDone(id) {
    var rec = LG.nextRecommended(S, TOPICS);
    view = { name: 'done', id: id };
    var html = '<div class="panel done-card win center"><h2>✔ ' + esc(tname(id)) + ' is complete</h2>' +
      '<p>' + LG.completedCount(S, TOPICS) + ' of 25 topics done. Next up: ' + tlabel(rec) + ' · ' + esc(tname(rec)) + '.</p>' +
      '<div class="actions"><button class="btn big" id="kg2">KEEP GOING ▶</button><button class="btn ghost" id="home3">Home</button></div></div>';
    $app.innerHTML = html;
    on('#kg2', function () { showTopic(rec, true); });
    on('#home3', showHome);
    view.primary = function () { showTopic(rec, true); };
    q('#kg2').focus();
    window.scrollTo(0, 0);
  }

  // ---------- quick problems: mix-in and Fix My Weak Spots ----------

  function startMixin(ids, doneId) {
    var list = ids.slice();
    var i = 0;
    var next = function () {
      if (i >= list.length) { showTopicDone(doneId); return; }
      var id = list[i++];
      showQuick(id, { kind: 'mixin', title: 'Quick review ' + i + ' of ' + list.length, onNext: next, nextLabel: i >= list.length ? 'Finish ▶' : 'Next review problem ▶' });
    };
    next();
  }

  function showWeak() {
    var id = LG.pickWeak(S, TOPICS, Math.random, session.lastWeak);
    session.lastWeak = id;
    showQuick(id, { kind: 'weak', title: 'Fix My Weak Spots', onNext: showWeak, nextLabel: 'Next problem ▶', back: showHome });
  }

  function showQuick(id, o) {
    var t = byId(id);
    var p = newProblem(id, {});
    view = { name: 'quick', id: id, p: p, o: o, done: false };
    var html = topBar(esc(o.title), 'Home', o.back || showHome);
    html += '<div class="note">' + tlabel(id) + ' · ' + esc(t.name) + (o.kind === 'weak' ? ' · miss score ' + LG.topicState(S, id).missWeight + '/10' : '') + '</div>';
    html += problemPanel(p, { label: o.kind === 'mixin' ? 'Review' : 'Weak spot' });
    html += '<div class="cols"><div class="col-main"><div class="panel answers" id="answers">' + finalBoxesHtml(p, 'f') +
      '<div class="row"><button class="btn big" id="submit">Submit ✔</button><span class="kbd-hint">Enter</span>' + (o.kind === 'weak' ? '<button class="btn ghost" id="skip">Skip</button>' : '') + '</div>' +
      (hasNumberBox(p.final) ? padHtml() : '') + '<div class="feedback" id="fb" aria-live="polite"></div></div><div id="quick-end"></div></div>' +
      '<div class="col-side"><div id="graph" class="graph-box panel"></div></div></div>';
    $app.innerHTML = html;
    wireBack();
    var spec = graphFor(p, 'question');
    mountGraph(q('#graph'), spec);
    q('#graph').style.display = spec ? '' : 'none';
    view.primary = submitQuick;
    view.onChoose = null;
    on('#submit', submitQuick);
    on('#skip', o.onNext);
    window.scrollTo(0, 0);
    focusFirst('#answers');
  }

  function submitQuick() {
    var v = view, p = v.p;
    if (v.done) return;
    var res = checkFinal(p, 'f');
    var fb = q('#fb');
    if (res.status === 'unreadable' || res.status === 'close') { fb.innerHTML = '<div class="msg neutral">' + fmt(res.message) + '</div>'; return; }
    v.done = true;
    qa('#answers input, #answers .choice, #submit').forEach(function (e) { e.disabled = true; });
    markBoxes(res.results);
    var ts = LG.topicState(S, v.id);
    ts.lastSeen = Date.now();
    var end = q('#quick-end');
    var nextBtn = '<button class="btn big" id="qnext">' + v.o.nextLabel + '</button>';
    if (res.status === 'right') {
      LG.soloResult(S, v.id, true);
      session.combo += 1;
      FX.combo(session.combo);
      FX.sound('jingle'); FX.burst(q('#submit'), 18); FX.popup(FX.line());
      gainXP(v.o.kind === 'mixin' ? LG.XP.mixin : LG.XP.weak, q('#submit'));
      end.innerHTML = '<div class="panel done-card win"><h2>Still got it! 🧠</h2><div class="actions">' + nextBtn + '</div></div>';
    } else {
      LG.soloResult(S, v.id, false);
      save();
      breakCombo();
      FX.sound('soft');
      end.innerHTML = '<div class="panel done-card"><h2>Not this time. Here’s the whole thing.</h2><p>This topic will come back so you can fix it.' +
        (v.o.kind === 'mixin' ? ' Your topic stays complete.' : '') + '</p><div class="actions">' + nextBtn + '</div>' + solutionHtml(p) + '</div>';
      var gs = graphFor(p, 'solution');
      if (gs && q('#graph').style.display === 'none') { mountGraph(q('#graph'), gs); q('#graph').style.display = ''; }
    }
    renderHud();
    on('#qnext', v.o.onNext);
    view.primary = v.o.onNext;
    q('#qnext').focus({ preventScroll: true });
    end.scrollIntoView({ block: 'nearest', behavior: animOK() ? 'smooth' : 'auto' });
  }

  // ---------- PRACTICE FINAL ----------

  var examCache = {};
  function examProblem(item) {
    var k = item.id + ':' + item.seed;
    if (!examCache[k]) {
      try { examCache[k] = GEN.make(item.id, item.seed, {}) || TP.example(item.id); } catch (e) { examCache[k] = TP.example(item.id); }
    }
    return examCache[k];
  }

  function showFinalStart() {
    view = { name: 'final-start' };
    var resume = S.exam && !S.exam.done;
    var html = topBar('Practice Final', 'Home', showHome);
    html += '<div class="panel intro"><p class="big">20 problems with new numbers, mixed like the real final.</p>' +
      '<table class="mixtable"><tr><th>Zone</th><th>Problems</th></tr>' + LG.ZONES.map(function (z) { return '<tr><td>' + z.id + '. ' + esc(z.name) + '</td><td>' + z.finalCount + '</td></tr>'; }).join('') + '</table>' +
      '<p class="small-note">This mix is an <b>estimate based on packet pages</b>, not the teacher’s real weighting.</p>' +
      '<p>No hints and no right or wrong until the end. You can skip, go back and change answers. Your exam is saved if you refresh.</p></div>' +
      '<div class="actions">' + (resume ? '<button class="btn big" id="resume">Resume exam (' + examAnswered() + '/20 answered) ▶</button><button class="btn" id="newexam">Start a new exam</button>' :
        '<button class="btn big" id="newexam">Start the Practice Final ▶</button>') + '</div>';
    $app.innerHTML = html;
    wireBack();
    on('#resume', function () { showExam(S.exam.current || 0); });
    on('#newexam', function () {
      if (resume) {
        inlineConfirm(q('.actions'), 'Start over? Your current exam answers will be lost.', 'Yes, new exam', startExam);
      } else startExam();
    });
    view.primary = resume ? function () { showExam(S.exam.current || 0); } : startExam;
    var b = q('#resume') || q('#newexam'); b.focus();
    window.scrollTo(0, 0);
  }

  function startExam() {
    var plan = LG.planFinal(TOPICS, Math.random);
    var used = {};
    S.exam = { items: plan.map(function (id) {
      var seed, p, tries = 0;
      do { seed = Math.floor(Math.random() * 2147483646) + 1; p = examProblem({ id: id, seed: seed }); tries++; } while (used[p.question] && tries < 20);
      used[p.question] = 1;
      return { id: id, seed: seed };
    }), answers: plan.map(function () { return []; }), current: 0, startedAt: Date.now(), done: false };
    save();
    showExam(0);
  }

  function isAnswered(item, ans) {
    var p = examProblem(item);
    return p.final.some(function (f, b) {
      var a = ans[b];
      if (a == null) return false;
      if (Array.isArray(a)) return a.some(function (x) { return String(x).trim(); });
      return String(a).trim() !== '';
    });
  }
  function examAnswered() {
    if (!S.exam) return 0;
    return S.exam.items.filter(function (it, i) { return isAnswered(it, S.exam.answers[i] || []); }).length;
  }

  function showExam(i) {
    var ex = S.exam;
    if (!ex) { showFinalStart(); return; }
    i = Math.max(0, Math.min(ex.items.length - 1, i));
    ex.current = i; save();
    var item = ex.items[i], p = examProblem(item);
    view = { name: 'exam', i: i, p: p };
    var nav = '<div class="examnav" role="navigation" aria-label="Exam questions">' + ex.items.map(function (it, k) {
      return '<button class="qdot' + (k === i ? ' on' : '') + (isAnswered(it, ex.answers[k] || []) ? ' done' : '') + '" data-q="' + k + '" aria-label="Question ' + (k + 1) + '">' + (k + 1) + '</button>';
    }).join('') + '</div>';
    var html = topBar('Practice Final · Question ' + (i + 1) + ' of 20', 'Save and exit', showHome) + nav;
    html += problemPanel(p, { label: 'Question ' + (i + 1) + ' · Zone ' + byId(item.id).zone });
    html += '<div class="cols"><div class="col-main"><div class="panel answers" id="answers">' + finalBoxesHtml(p, 'e') +
      (hasNumberBox(p.final) ? padHtml() : '') +
      '<div class="row exam-row"><button class="btn" id="prev"' + (i === 0 ? ' disabled' : '') + '>◀ Back</button>' +
      '<button class="btn ghost" id="skipq">Skip</button>' +
      (i < ex.items.length - 1 ? '<button class="btn big" id="nextq">Next ▶</button>' : '<button class="btn big" id="finish">Finish exam ✔</button>') + '</div>' +
      (i < ex.items.length - 1 ? '<div class="row"><button class="btn ghost small" id="finish">Finish exam now</button></div>' : '') +
      '<div id="confirm-slot"></div></div></div><div class="col-side"><div id="graph" class="graph-box panel"></div></div></div>';
    $app.innerHTML = html;
    wireBack();
    var spec = graphFor(p, 'question');
    mountGraph(q('#graph'), spec);
    q('#graph').style.display = spec ? '' : 'none';
    var ans = ex.answers[i] || [];
    p.final.forEach(function (f, b) { writeBox(f, 'e' + b, ans[b]); });
    var store = function () {
      ex.answers[i] = p.final.map(function (f, b) { return readBox(f, 'e' + b); });
      save();
      var dot = q('.qdot[data-q="' + i + '"]');
      if (dot) dot.classList.toggle('done', isAnswered(item, ex.answers[i]));
    };
    $app.addEventListener('input', store);
    view.onChoose = function () { store(); };
    view.cleanup = function () { $app.removeEventListener('input', store); };
    qa('.qdot').forEach(function (b) { b.addEventListener('click', function () { store(); leave(); showExam(Number(b.getAttribute('data-q'))); }); });
    var leave = function () { if (view.cleanup) view.cleanup(); };
    on('#prev', function () { store(); leave(); showExam(i - 1); });
    on('#skipq', function () { store(); leave(); if (i < ex.items.length - 1) showExam(i + 1); else askFinish(); });
    on('#nextq', function () { store(); leave(); showExam(i + 1); });
    qa('#finish').forEach(function (b) { b.addEventListener('click', function () { store(); askFinish(); }); });
    view.back = function () { store(); leave(); showHome(); };
    view.primary = function () { store(); leave(); if (i < ex.items.length - 1) showExam(i + 1); else askFinish(); };
    window.scrollTo(0, 0);
    focusFirst('#answers');
    function askFinish() {
      var left = ex.items.length - examAnswered();
      if (left > 0) inlineConfirm(q('#confirm-slot'), left + ' question' + (left > 1 ? 's are' : ' is') + ' still blank. Finish anyway?', 'Yes, finish', function () { leave(); finishExam(); });
      else { leave(); finishExam(); }
    }
  }

  function finishExam() {
    var ex = S.exam;
    if (!ex) return;
    var rows = ex.items.map(function (it, i) {
      var p = examProblem(it);
      var ans = ex.answers[i] || [];
      var results = p.final.map(function (f, b) {
        var a = ans[b];
        if (Array.isArray(f.answer) && !Array.isArray(a)) a = f.answer.map(function () { return ''; });
        return judge(f, a == null ? (typeof f.answer === 'string' ? null : '') : a);
      });
      var right = results.every(function (r) { return r.status === 'right'; });
      return { item: it, p: p, right: right, ans: ans, results: results };
    });
    var score = rows.filter(function (r) { return r.right; }).length;
    rows.forEach(function (r) { LG.soloResult(S, r.item.id, r.right); });
    S.xp += score * LG.XP.finalEach;
    var result = { rows: rows.map(function (r) { return { id: r.item.id, seed: r.item.seed, right: r.right, ans: r.ans }; }), score: score, at: Date.now() };
    S.exam = null;
    S.lastExam = result;
    save();
    renderHud();
    if (score >= 16) { FX.sound('fanfare'); FX.confetti(200); } else FX.sound('jingle');
    showExamResults(result);
  }

  function showExamResults(result) {
    view = { name: 'results' };
    var byZone = {};
    LG.ZONES.forEach(function (z) { byZone[z.id] = { right: 0, total: 0 }; });
    var missCount = {};
    result.rows.forEach(function (r) {
      var z = byId(r.id).zone;
      byZone[z].total++;
      if (r.right) byZone[z].right++; else missCount[r.id] = (missCount[r.id] || 0) + 1;
    });
    var redo = Object.keys(missCount).sort(function (a, b) {
      return missCount[b] - missCount[a] || byId(b).priority - byId(a).priority;
    }).slice(0, 3);
    var html = topBar('Practice Final results', 'Home', showHome);
    html += '<div class="panel done-card win center"><h2>' + result.score + ' / 20</h2><p>' + Math.round(result.score / 20 * 100) + '% · +' + result.score * LG.XP.finalEach + ' XP</p></div>';
    html += '<div class="panel"><table class="mixtable"><tr><th>Zone</th><th>Score</th></tr>' + LG.ZONES.map(function (z) {
      var b = byZone[z.id];
      return '<tr><td>' + z.id + '. ' + esc(z.name) + '</td><td>' + b.right + ' / ' + b.total + '</td></tr>';
    }).join('') + '</table></div>';
    if (redo.length) {
      html += '<div class="panel"><h3>Redo these first</h3><div class="redo">' + redo.map(function (id) {
        return '<button class="btn" data-redo="' + esc(id) + '">' + tlabel(id) + ' · ' + esc(tname(id)) + ' ▶</button>';
      }).join('') + '</div></div>';
    } else html += '<div class="panel"><h3>Perfect score. Nothing to redo! 🏆</h3></div>';
    html += '<h3>Every problem</h3>';
    result.rows.forEach(function (r, i) {
      var p = examProblem({ id: r.id, seed: r.seed });
      var yours = p.final.map(function (f, b) {
        var a = r.ans[b];
        var shown = a == null || a === '' || (Array.isArray(a) && !a.join('').trim()) ? '(blank)' : Array.isArray(a) ? a.join(', ') : a;
        return '<li>' + fmt(f.ask) + ' You: <b>' + fmt(String(shown)) + '</b> · Answer: <b>' + fmt(ansText(f)) + '</b></li>';
      }).join('');
      html += '<details class="panel review ' + (r.right ? 'ok' : 'bad') + '"><summary><span class="mark">' + (r.right ? '✔' : '✖') + '</span> Question ' + (i + 1) + ' · ' + tlabel(r.id) + ' ' + esc(tname(r.id)) + '</summary>' +
        '<p class="ptext">' + fmt(p.question) + '</p><ul class="yours">' + yours + '</ul>' + solutionHtml(p, 'Steps') + '</details>';
    });
    html += '<div class="actions"><button class="btn big" id="again">Take another Practice Final</button><button class="btn ghost" id="home4">Home</button></div>';
    $app.innerHTML = html;
    wireBack();
    qa('[data-redo]').forEach(function (b) { b.addEventListener('click', function () { showTopic(b.getAttribute('data-redo')); }); });
    on('#again', showFinalStart);
    on('#home4', showHome);
    view.primary = null;
    window.scrollTo(0, 0);
  }

  // ---------- FORMULA SHEET ----------

  var UNITS = { '0': 'Unit 0: Prerequisites', '1': 'Unit 1: Rates of change', '2': 'Unit 2: Polynomials and rationals', '3': 'Unit 3: Function families', '4': 'Unit 4: Exponentials and sequences' };
  function showSheet() {
    view = { name: 'sheet' };
    var html = topBar('Formula Sheet', 'Home', showHome);
    html += '<div class="actions noprint"><button class="btn" id="print">🖨 Print</button></div><div class="sheet">';
    ['0', '1', '2', '3', '4'].forEach(function (u) {
      var list = TOPICS.filter(function (t) { return t.id.split('.')[0] === u; }).sort(function (a, b) { return Number(a.id.split('.')[1] || 0) - Number(b.id.split('.')[1] || 0); });
      html += '<section class="panel unit"><h2>' + UNITS[u] + '</h2><dl>' + list.map(function (t) {
        return '<dt>' + tlabel(t.id) + ' · ' + esc(t.name) + '</dt><dd>' + fmt(t.formula) + '<div class="trapline">⚠ ' + fmt(t.trap) + '</div></dd>';
      }).join('') + '</dl></section>';
    });
    html += '</div>';
    $app.innerHTML = html;
    wireBack();
    on('#print', function () { window.print(); });
    view.primary = null;
    window.scrollTo(0, 0);
  }

  // ---------- modal, confirm, settings ----------

  function showModal(html, o) {
    o = o || {};
    $modal.innerHTML = '<div class="modal-back' + (o.celebrate ? ' celebrate-back' : '') + '"><div class="modal panel" role="dialog" aria-modal="true">' + html + '</div></div>';
    document.body.classList.toggle('celebrating', !!o.celebrate);
    view.modalPrev = view.primary;
  }
  function closeModal() {
    $modal.innerHTML = '';
    document.body.classList.remove('celebrating');
  }

  function inlineConfirm(slot, text, yesLabel, yes) {
    if (!slot) { yes(); return; }
    var box = document.createElement('div');
    box.className = 'confirm';
    box.innerHTML = '<p>' + esc(text) + '</p><button class="btn danger" type="button">' + esc(yesLabel) + '</button><button class="btn ghost" type="button">Cancel</button>';
    var old = slot.querySelector('.confirm');
    if (old) old.remove();
    slot.appendChild(box);
    var b = box.querySelectorAll('button');
    b[0].addEventListener('click', function () { box.remove(); yes(); });
    b[1].addEventListener('click', function () { box.remove(); });
    b[1].focus();
  }

  function showSettings() {
    var st = S.settings;
    showModal('<h2>Settings</h2>' +
      '<label class="set-row"><input type="checkbox" id="s-sound"' + (st.sound ? ' checked' : '') + '> Sound</label>' +
      '<label class="set-row">Volume <input type="range" id="s-vol" min="0" max="1" step="0.05" value="' + st.volume + '"></label>' +
      '<label class="set-row"><input type="checkbox" id="s-chill"' + (st.chill ? ' checked' : '') + '> Chill mode (no shaking, confetti or rainbow)</label>' +
      '<h3>Progress code</h3><p class="small-note">Copy this code to move your progress to another computer.</p>' +
      '<div class="row"><button class="btn" id="s-copy">Copy my code</button></div><textarea id="s-code" rows="3" readonly aria-label="Your progress code"></textarea><p id="s-copymsg" class="small-note" aria-live="polite"></p>' +
      '<p class="small-note">Paste a code here to load it. This replaces the progress on this computer.</p>' +
      '<textarea id="s-load" rows="3" aria-label="Paste a progress code"></textarea><div class="row"><button class="btn" id="s-loadbtn">Load code</button></div><p id="s-loadmsg" class="small-note" aria-live="polite"></p>' +
      '<h3>Reset</h3><div id="s-reset-slot"><button class="btn danger" id="s-reset">Reset all progress</button></div>' +
      '<div class="row right"><button class="btn big" id="s-close">Done</button></div>');
    var $ = function (id) { return document.getElementById(id); };
    $('s-sound').addEventListener('change', function (e) { st.sound = e.target.checked; save(); renderHud(); });
    $('s-vol').addEventListener('input', function (e) { st.volume = Number(e.target.value); save(); });
    $('s-vol').addEventListener('change', function () { FX.sound('pop', 3); });
    $('s-chill').addEventListener('change', function (e) { st.chill = e.target.checked; st.chillSet = true; save(); applyChill(); });
    $('s-copy').addEventListener('click', function () {
      var code = LG.exportCode(S);
      var ta = $('s-code');
      ta.value = code;
      ta.select();
      var done = function (okk) { $('s-copymsg').textContent = okk ? 'Copied! Paste it somewhere safe.' : 'Select the code above and copy it (Ctrl+C).'; };
      try {
        if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(code).then(function () { done(true); }, function () { try { done(document.execCommand('copy')); } catch (e) { done(false); } });
        else done(document.execCommand('copy'));
      } catch (e) { done(false); }
    });
    $('s-loadbtn').addEventListener('click', function () {
      var r = LG.importCode($('s-load').value);
      if (!r.ok) { $('s-loadmsg').textContent = r.error; return; }
      S = r.state; save(); applyChill(); renderHud();
      $('s-loadmsg').textContent = 'Loaded! Your progress is back.';
      setTimeout(function () { closeModal(); showHome(); }, 700);
    });
    $('s-reset').addEventListener('click', function () {
      inlineConfirm($('s-reset-slot'), 'This wipes all XP and progress on this computer. Are you sure?', 'Yes, reset everything', function () {
        var keep = { sound: S.settings.sound, volume: S.settings.volume, chill: S.settings.chill, chillSet: S.settings.chillSet };
        S = LG.defaultState(); S.settings = keep; save(); session.combo = 0; FX.comboBreak(); renderHud(); closeModal(); showHome();
      });
    });
    $('s-close').addEventListener('click', closeModal);
    $('s-close').focus();
  }

  function applyChill() { document.body.classList.toggle('chill', !!S.settings.chill); if (S.settings.chill) FX.comboBreak(); }

  // ---------- calculator ----------

  function buildCalc() {
    var c = document.getElementById('calc');
    var keys = ['(', ')', '^', '√', '7', '8', '9', '÷', '4', '5', '6', '×', '1', '2', '3', '−', '0', '.', 'π', '+', 'e', 'ans', '⌫', 'C'];
    c.innerHTML = '<div class="calc-head"><b>Calculator</b><button class="btn ghost small" id="calc-x" aria-label="Close calculator">✕</button></div>' +
      '<input id="calc-in" type="text" autocomplete="off" spellcheck="false" aria-label="Calculator input" placeholder="type, then Enter">' +
      '<div id="calc-out" class="calc-out" aria-live="polite">&nbsp;</div><div class="calc-keys">' +
      keys.map(function (k) { return '<button type="button" data-ck="' + k + '">' + k + '</button>'; }).join('') +
      '<button type="button" class="eq" data-ck="=">=</button></div><p class="small-note">− 2^2 = −4, but (−2)^2 = 4. Use brackets!</p>';
    var inp = document.getElementById('calc-in'), out = document.getElementById('calc-out');
    var evalNow = function () {
      var r = MK.calc(inp.value, session.calcAns);
      if (r.ok) { session.calcAns = r.value; out.innerHTML = '= <b>' + esc(String(Number(r.value.toPrecision(12))).replace('-', '\u2212')) + '</b>'; }
      else out.textContent = r.error;
    };
    c.addEventListener('click', function (e) {
      var b = e.target.closest('[data-ck]');
      if (!b) return;
      var k = b.getAttribute('data-ck');
      if (k === '=') evalNow();
      else if (k === 'C') { inp.value = ''; out.innerHTML = '&nbsp;'; }
      else if (k === '⌫') inp.value = inp.value.slice(0, -1);
      else inp.value += k === '√' ? '√(' : k;
      inp.focus();
    });
    inp.addEventListener('keydown', function (e) {
      e.stopPropagation();
      if (e.key === 'Enter') { e.preventDefault(); evalNow(); }
      if (e.key === 'Escape') toggleCalc(false);
    });
    document.getElementById('calc-x').addEventListener('click', function () { toggleCalc(false); });
  }
  function toggleCalc(force) {
    var c = document.getElementById('calc');
    var show = force == null ? c.hidden : force;
    c.hidden = !show;
    if (show) document.getElementById('calc-in').focus();
  }

  // ---------- global events ----------

  function wire() {
    $hud.addEventListener('click', function (e) {
      var b = e.target.closest('[data-hud]');
      if (!b) return;
      var k = b.getAttribute('data-hud');
      if (k === 'home') { if (view.cleanup) view.cleanup(); showHome(); }
      if (k === 'mute') { S.settings.sound = !S.settings.sound; save(); renderHud(); }
      if (k === 'settings') showSettings();
      if (k === 'calc') toggleCalc();
    });
    $app.addEventListener('click', function (e) {
      var ch = e.target.closest('.choice');
      if (ch && $app.contains(ch)) { choose(ch); return; }
      var pk = e.target.closest('[data-pad]');
      if (pk) { padPress(pk.getAttribute('data-pad')); return; }
      if (e.target.closest('[data-open-calc]')) toggleCalc(true);
    });
    document.addEventListener('focusin', function (e) {
      if (e.target.classList && e.target.classList.contains('ans')) view.lastInput = e.target;
    });
    document.addEventListener('keydown', function (e) {
      session.lastAct = Date.now();
      if ($modal.innerHTML && e.key === 'Escape') { closeModal(); return; }
      if ($modal.innerHTML) return;
      var t = e.target;
      var tag = (t.tagName || '').toLowerCase();
      if (e.key === 'Enter') {
        if (tag === 'button' || tag === 'textarea' || tag === 'a' || tag === 'summary') return;
        if (tag === 'input' && t.classList.contains('set')) {
          var sibs = qa('input.ans[data-key="' + t.getAttribute('data-key') + '"]');
          var at = sibs.indexOf(t);
          if (at < sibs.length - 1 && !sibs[at + 1].value) { e.preventDefault(); sibs[at + 1].focus(); return; }
        }
        if (view.primary) { e.preventDefault(); view.primary(); }
        return;
      }
      if (/^[1-4]$/.test(e.key) && tag !== 'input' && tag !== 'textarea') {
        var group = t.closest ? t.closest('.choices') : null;
        if (!group) { var groups = qa('.choices').filter(function (g) { return !q('.choice:disabled', g) || q('.choice:not(:disabled)', g); }); if (groups.length === 1) group = groups[0]; }
        if (group) {
          var btns = qa('.choice', group);
          var b = btns[Number(e.key) - 1];
          if (b && !b.disabled) { e.preventDefault(); b.focus(); choose(b); }
        }
      }
    });
    window.addEventListener('resize', measurePins);
    new MutationObserver(function () { measurePins(); }).observe(document.getElementById('app'), { childList: true, subtree: false });
    ['pointerdown', 'input'].forEach(function (ev) { document.addEventListener(ev, function () { session.lastAct = Date.now(); }, true); });
    // minutes studied today: count time while active
    setInterval(function () {
      if (document.visibilityState === 'hidden') return;
      if (Date.now() - session.lastAct > 120000) return;
      LG.addStudySeconds(S, 15);
      save();
      if (S.study.sec % 60 < 15) renderHud();
    }, 15000);
  }

  function boot() {
    $app = document.getElementById('app');
    $hud = document.getElementById('hud');
    $modal = document.getElementById('modal-root');
    FX.init(function () { return S.settings; });
    applyChill();
    buildCalc();
    wire();
    renderHud();
    if (S.exam && !S.exam.done && S.exam.items) {
      // a saved exam: keep it available from the home screen
    }
    showHome();
    window.__mathCram = { state: function () { return S; }, view: function () { return view; } };
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
