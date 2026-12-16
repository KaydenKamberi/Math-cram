/* logic.js — XP, ranks, miss memory, scheduling, saving and progress codes.
   No DOM code. Browser: window.Logic. Node: module.exports. */
(function (root) {
  'use strict';

  var SAVE_KEY = 'mathCram.v1';
  var CODE_PREFIX = 'MATHCRAM1';

  var RANKS = [
    [0, 'Calculator Dependent'],
    [500, 'Number Goblin'],
    [1500, 'Slope Rider'],
    [3000, 'Factor Fiend'],
    [5000, 'Asymptote Assassin'],
    [8000, 'Exponential Menace'],
    [12000, 'Final Boss of Precalc']
  ];

  var XP = { solo: 100, mixin: 60, weak: 60, topic: 100, zone: 300, finalEach: 30, goldenMult: 5 };

  var ZONES = [
    { id: 'A', name: 'Polynomials and rationals', finalCount: 7 },
    { id: 'B', name: 'Exponentials and sequences', finalCount: 6 },
    { id: 'C', name: 'Rates of change', finalCount: 4 },
    { id: 'D', name: 'Function families', finalCount: 2 },
    { id: 'E', name: 'Prerequisites', finalCount: 1 }
  ];

  // Seeded random numbers (mulberry32).
  function rng(seed) {
    var a = (seed >>> 0) || 1;
    return function () {
      a = (a + 0x6D2B79F5) >>> 0;
      var t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function stepXP(combo) { return 10 + Math.min(20, 2 * Math.max(0, combo - 1)); }

  function rankFor(xp) {
    var idx = 0;
    for (var i = 0; i < RANKS.length; i++) if (xp >= RANKS[i][0]) idx = i;
    var next = RANKS[idx + 1];
    return {
      idx: idx,
      name: RANKS[idx][1],
      min: RANKS[idx][0],
      next: next ? next[0] : null,
      nextName: next ? next[1] : null,
      progress: next ? (xp - RANKS[idx][0]) / (next[0] - RANKS[idx][0]) : 1
    };
  }

  function today(now) {
    var d = new Date(now || Date.now());
    var m = d.getMonth() + 1, day = d.getDate();
    return d.getFullYear() + '-' + (m < 10 ? '0' : '') + m + '-' + (day < 10 ? '0' : '') + day;
  }

  function defaultTopic() {
    return { status: 'new', stage: 0, missWeight: 0, stepMisses: {}, lastSeen: 0, soloFails: 0, completedAt: 0 };
  }

  function defaultState() {
    return {
      v: 1,
      xp: 0,
      topics: {},
      zonesDone: {},
      study: { date: today(), sec: 0 },
      settings: { sound: true, volume: 0.6, chill: false, chillSet: false },
      exam: null,
      bestCombo: 0
    };
  }

  function num(x, lo, hi, dflt) {
    x = Number(x);
    if (!isFinite(x)) return dflt;
    return Math.max(lo, Math.min(hi, x));
  }

  // Merge any saved object into a clean state. Unknown keys are dropped, missing keys filled.
  function normalize(raw) {
    var s = defaultState();
    if (!raw || typeof raw !== 'object') return s;
    s.xp = Math.round(num(raw.xp, 0, 1e9, 0));
    s.bestCombo = Math.round(num(raw.bestCombo, 0, 1e6, 0));
    if (raw.topics && typeof raw.topics === 'object') {
      Object.keys(raw.topics).forEach(function (id) {
        var t = raw.topics[id];
        if (!t || typeof t !== 'object') return;
        var d = defaultTopic();
        if (['new', 'progress', 'complete'].indexOf(t.status) >= 0) d.status = t.status;
        d.stage = Math.round(num(t.stage, 0, 3, 0));
        d.missWeight = num(t.missWeight, 0, 10, 0);
        d.lastSeen = num(t.lastSeen, 0, 1e15, 0);
        d.soloFails = Math.round(num(t.soloFails, 0, 1000, 0));
        d.completedAt = num(t.completedAt, 0, 1e15, 0);
        if (t.stepMisses && typeof t.stepMisses === 'object') {
          Object.keys(t.stepMisses).forEach(function (k) {
            var e = t.stepMisses[k];
            if (e && typeof e === 'object') d.stepMisses[k] = { n: Math.round(num(e.n, 0, 1e6, 0)), label: String(e.label || '').slice(0, 200) };
          });
        }
        s.topics[id] = d;
      });
    }
    if (raw.zonesDone && typeof raw.zonesDone === 'object') {
      ZONES.forEach(function (z) { if (raw.zonesDone[z.id]) s.zonesDone[z.id] = true; });
    }
    if (raw.study && typeof raw.study === 'object' && typeof raw.study.date === 'string') {
      s.study = { date: raw.study.date, sec: num(raw.study.sec, 0, 1e7, 0) };
    }
    if (raw.settings && typeof raw.settings === 'object') {
      s.settings.sound = raw.settings.sound !== false;
      s.settings.volume = num(raw.settings.volume, 0, 1, 0.6);
      s.settings.chill = !!raw.settings.chill;
      s.settings.chillSet = !!raw.settings.chillSet;
    }
    if (raw.exam && typeof raw.exam === 'object' && Array.isArray(raw.exam.items)) {
      s.exam = raw.exam;
    }
    return s;
  }

  function topicState(state, id) {
    if (!state.topics[id]) state.topics[id] = defaultTopic();
    return state.topics[id];
  }

  // ---------- Saving ----------

  function getStorage() {
    try { return root.localStorage || null; } catch (e) { return null; }
  }

  function load(storage) {
    storage = storage || getStorage();
    try {
      if (!storage) return defaultState();
      var txt = storage.getItem(SAVE_KEY);
      if (!txt) return defaultState();
      return normalize(JSON.parse(txt));
    } catch (e) {
      return defaultState();
    }
  }

  function save(state, storage) {
    storage = storage || getStorage();
    try {
      if (!storage) return false;
      storage.setItem(SAVE_KEY, JSON.stringify(state));
      return true;
    } catch (e) {
      return false;
    }
  }

  function hash(str) {
    var h = 2166136261 >>> 0;
    for (var i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; }
    return ('0000000' + h.toString(16)).slice(-8);
  }

  function b64encode(str) {
    var utf8 = unescape(encodeURIComponent(str));
    if (typeof btoa === 'function') return btoa(utf8);
    return Buffer.from(utf8, 'binary').toString('base64');
  }
  function b64decode(b64) {
    var bin = typeof atob === 'function' ? atob(b64) : Buffer.from(b64, 'base64').toString('binary');
    return decodeURIComponent(escape(bin));
  }

  function exportCode(state) {
    var copy = JSON.parse(JSON.stringify(state));
    copy.exam = null; // exams are tied to one computer session
    var body = b64encode(JSON.stringify(copy));
    return CODE_PREFIX + '.' + body + '.' + hash(body);
  }

  // Returns {ok:true, state} or {ok:false, error}. Never throws.
  function importCode(code) {
    try {
      var c = String(code || '').replace(/\s+/g, '');
      if (!c) return { ok: false, error: 'Paste a progress code first.' };
      var parts = c.split('.');
      if (parts.length !== 3 || parts[0] !== CODE_PREFIX) return { ok: false, error: 'That doesn’t look like a Math Cram progress code.' };
      if (hash(parts[1]) !== parts[2]) return { ok: false, error: 'That code is incomplete or has a typo. Try copying it again.' };
      var raw = JSON.parse(b64decode(parts[1]));
      if (!raw || typeof raw !== 'object' || raw.v !== 1) return { ok: false, error: 'That code is from a different version.' };
      return { ok: true, state: normalize(raw) };
    } catch (e) {
      return { ok: false, error: 'That code could not be read. Your current progress is safe.' };
    }
  }

  // ---------- Miss memory ----------

  function addMiss(state, id, amount) {
    var t = topicState(state, id);
    t.missWeight = Math.max(0, Math.min(10, t.missWeight + amount));
  }

  function soloResult(state, id, correct) { addMiss(state, id, correct ? -1 : 2); }

  function stepMissed(state, id, key, label, thirdMiss) {
    var t = topicState(state, id);
    var e = t.stepMisses[key] || { n: 0, label: label || '' };
    e.n += 1;
    if (label) e.label = label;
    t.stepMisses[key] = e;
    if (thirdMiss) addMiss(state, id, 1);
  }

  function weakStep(state, id) {
    var t = state.topics[id];
    if (!t) return null;
    var best = null;
    Object.keys(t.stepMisses).forEach(function (k) {
      var e = t.stepMisses[k];
      if (e.n >= 2 && (!best || e.n > best.n)) best = { key: k, n: e.n, label: e.label };
    });
    return best;
  }

  function status(state, id) {
    var t = state.topics[id];
    if (!t || t.status === 'new') return 'new';
    if (t.status === 'complete') return t.missWeight >= 3 ? 'review' : 'complete';
    return 'progress';
  }

  // ---------- Scheduling ----------

  function completedCount(state, topics) {
    return topics.filter(function (t) { return state.topics[t.id] && state.topics[t.id].status === 'complete'; }).length;
  }

  function nextRecommended(state, topics) {
    for (var i = 0; i < topics.length; i++) {
      var t = state.topics[topics[i].id];
      if (!t || t.status !== 'complete') return topics[i].id;
    }
    var best = topics[0].id, w = -1;
    topics.forEach(function (tp) {
      var mw = state.topics[tp.id].missWeight;
      if (mw > w) { w = mw; best = tp.id; }
    });
    return best;
  }

  // Order earlier completed topics: highest missWeight, then least recently seen.
  function reviewOrder(state, topics, excludeId) {
    var list = topics.filter(function (t) {
      return t.id !== excludeId && state.topics[t.id] && state.topics[t.id].status === 'complete';
    }).map(function (t) { return t.id; });
    list.sort(function (a, b) {
      var A = state.topics[a], B = state.topics[b];
      if (B.missWeight !== A.missWeight) return B.missWeight - A.missWeight;
      return A.lastSeen - B.lastSeen;
    });
    return list;
  }

  function pickMixins(state, topics, justDoneId) {
    var list = reviewOrder(state, topics, justDoneId);
    if (!list.length) return [];
    if (list.length === 1) return [list[0], list[0]];
    return [list[0], list[1]];
  }

  // Fix My Weak Spots: pick among the highest missWeight topics, avoiding an immediate repeat.
  function pickWeak(state, topics, rand, lastId) {
    var pool = topics.map(function (t) { return t.id; }).filter(function (id) {
      return state.topics[id] && state.topics[id].missWeight > 0;
    });
    if (!pool.length) {
      pool = topics.map(function (t) { return t.id; }).filter(function (id) { return state.topics[id] && state.topics[id].status !== 'new'; });
    }
    if (!pool.length) pool = topics.map(function (t) { return t.id; });
    pool.sort(function (a, b) { return ((state.topics[b] || {}).missWeight || 0) - ((state.topics[a] || {}).missWeight || 0); });
    pool = pool.slice(0, 4);
    if (pool.length > 1 && lastId) pool = pool.filter(function (id) { return id !== lastId; });
    var weights = pool.map(function (id) { return 1 + ((state.topics[id] || {}).missWeight || 0); });
    var total = weights.reduce(function (a, b) { return a + b; }, 0);
    var r = rand() * total;
    for (var i = 0; i < pool.length; i++) { r -= weights[i]; if (r < 0) return pool[i]; }
    return pool[pool.length - 1];
  }

  // Practice Final: 20 topics by zone. Higher priority topics are picked first; ties broken randomly.
  function planFinal(topics, rand) {
    var out = [];
    ZONES.forEach(function (z) {
      var inZone = topics.filter(function (t) { return t.zone === z.id; });
      var scored = inZone.map(function (t) { return { id: t.id, s: t.priority + rand() * 1.5 }; });
      scored.sort(function (a, b) { return b.s - a.s; });
      var picks = [];
      for (var i = 0; picks.length < z.finalCount; i++) picks.push(scored[i % scored.length].id);
      // keep packet order inside a zone
      picks.sort(function (a, b) { return inZone.findIndex(function (t) { return t.id === a; }) - inZone.findIndex(function (t) { return t.id === b; }); });
      out = out.concat(picks);
    });
    return out;
  }

  function addStudySeconds(state, sec, now) {
    var d = today(now);
    if (state.study.date !== d) state.study = { date: d, sec: 0 };
    state.study.sec += sec;
  }

  function zoneComplete(state, topics, zoneId) {
    var list = topics.filter(function (t) { return t.zone === zoneId; });
    return list.length > 0 && list.every(function (t) { return state.topics[t.id] && state.topics[t.id].status === 'complete'; });
  }

  var Logic = {
    SAVE_KEY: SAVE_KEY,
    RANKS: RANKS,
    XP: XP,
    ZONES: ZONES,
    rng: rng,
    stepXP: stepXP,
    rankFor: rankFor,
    today: today,
    defaultState: defaultState,
    normalize: normalize,
    topicState: topicState,
    load: load,
    save: save,
    exportCode: exportCode,
    importCode: importCode,
    soloResult: soloResult,
    addMiss: addMiss,
    stepMissed: stepMissed,
    weakStep: weakStep,
    status: status,
    completedCount: completedCount,
    nextRecommended: nextRecommended,
    reviewOrder: reviewOrder,
    pickMixins: pickMixins,
    pickWeak: pickWeak,
    planFinal: planFinal,
    addStudySeconds: addStudySeconds,
    zoneComplete: zoneComplete
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = Logic;
  else root.Logic = Logic;
})(this);
