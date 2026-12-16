/* fx.js — sound (Web Audio only), particles, confetti, shake and popups.
   Effects never block input: everything here is pointer-events:none and fire-and-forget. */
(function (root) {
  'use strict';

  var settings = function () { return { sound: true, volume: 0.6, chill: false }; };
  var ctx = null, master = null;
  var canvas = null, c2d = null, confetti = [], rafOn = false;

  var LINES = ['SHEEEESH', 'BIG BRAIN', 'ASYMPTOTE ASSASSIN', 'FACTORED. DESTROYED.', 'LOCKED IN', 'THE MATH IS MATHING',
    'EXPONENTIAL AURA', 'CERTIFIED GENIUS', 'NO NOTES', 'CLEAN WORK', 'ABSOLUTE UNIT CIRCLE', 'SLOPE GOD', 'ZERO MISTAKES ZONE',
    'BRAIN ON FIRE', 'HOLE IN ONE', 'POWER MOVE', 'DIVIDED AND CONQUERED', 'RADICAL', 'ON A ROLL', 'GRAPH GOAT'];
  var lineIdx = Math.floor(Math.random() * LINES.length);

  function init(getSettings) {
    settings = getSettings;
    canvas = document.getElementById('fx-canvas');
    if (canvas) {
      c2d = canvas.getContext('2d');
      var size = function () { canvas.width = root.innerWidth; canvas.height = root.innerHeight; };
      size();
      root.addEventListener('resize', size);
    }
    // Audio may only start after a user gesture.
    var unlock = function () {
      ensureAudio();
      if (ctx && ctx.state === 'suspended') ctx.resume().catch(function () {});
    };
    root.addEventListener('pointerdown', unlock, true);
    root.addEventListener('keydown', unlock, true);
  }

  function ensureAudio() {
    if (ctx) return ctx;
    try {
      var AC = root.AudioContext || root.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
      master = ctx.createGain();
      master.connect(ctx.destination);
    } catch (e) { ctx = null; }
    return ctx;
  }

  function tone(freq, start, dur, type, vol) {
    var s = settings();
    if (!s.sound || !ensureAudio() || ctx.state !== 'running') return;
    try {
      master.gain.value = s.volume * (s.chill ? 0.6 : 1);
      var o = ctx.createOscillator(), g = ctx.createGain();
      o.type = type || 'square';
      o.frequency.setValueAtTime(freq, ctx.currentTime + start);
      g.gain.setValueAtTime(0.0001, ctx.currentTime + start);
      g.gain.exponentialRampToValueAtTime(vol || 0.18, ctx.currentTime + start + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + start + dur);
      o.connect(g); g.connect(master);
      o.start(ctx.currentTime + start);
      o.stop(ctx.currentTime + start + dur + 0.05);
    } catch (e) { /* stay silent */ }
  }

  var SOUNDS = {
    pop: function (combo) {
      var n = Math.min(combo || 1, 16);
      var f = 440 * Math.pow(2, (n - 1) / 12);
      tone(f, 0, 0.12, 'square', 0.14); tone(f * 1.5, 0.05, 0.1, 'triangle', 0.1);
    },
    soft: function () { tone(220, 0, 0.15, 'triangle', 0.12); tone(196, 0.08, 0.18, 'triangle', 0.1); },
    click: function () { tone(660, 0, 0.04, 'triangle', 0.06); },
    jingle: function () { [523, 659, 784, 1047].forEach(function (f, i) { tone(f, i * 0.09, 0.16, 'square', 0.12); }); },
    big: function () {
      [523, 659, 784, 1047, 784, 1047, 1319].forEach(function (f, i) { tone(f, i * 0.08, 0.2, 'square', 0.13); });
      tone(262, 0, 0.6, 'triangle', 0.15);
    },
    fanfare: function () {
      [392, 523, 659, 784, 659, 784, 1047, 1047].forEach(function (f, i) { tone(f, i * 0.12, 0.25, 'square', 0.13); });
      tone(196, 0, 1.0, 'triangle', 0.15);
    },
    gold: function () { [880, 1175, 1397, 1760].forEach(function (f, i) { tone(f, i * 0.06, 0.2, 'sine', 0.15); }); }
  };
  function sound(name, arg) { if (SOUNDS[name]) SOUNDS[name](arg); }

  function rectOf(el) {
    if (!el || !el.getBoundingClientRect) return { left: root.innerWidth / 2, top: root.innerHeight / 2, width: 0, height: 0 };
    return el.getBoundingClientRect();
  }

  // Small burst of square particles from an element.
  function burst(el, count) {
    var s = settings();
    var r = rectOf(el);
    var n = s.chill ? 5 : (count || 14);
    var colors = ['#ff3df2', '#3dfcff', '#ffe23d', '#5dff6b', '#ff8a3d'];
    for (var i = 0; i < n; i++) {
      var p = document.createElement('span');
      p.className = 'particle';
      var ang = Math.random() * Math.PI * 2, dist = 30 + Math.random() * 50;
      p.style.left = (r.left + r.width / 2) + 'px';
      p.style.top = (r.top + r.height / 2) + 'px';
      p.style.background = colors[i % colors.length];
      p.style.setProperty('--dx', Math.cos(ang) * dist + 'px');
      p.style.setProperty('--dy', Math.sin(ang) * dist + 'px');
      document.body.appendChild(p);
      setTimeout(p.remove.bind(p), 650);
    }
  }

  function flyXP(el, amount, golden) {
    var r = rectOf(el);
    var t = document.createElement('span');
    t.className = 'fly-xp' + (golden ? ' gold' : '');
    t.textContent = '+' + amount + ' XP';
    t.style.left = Math.min(root.innerWidth - 120, r.left + r.width * 0.6) + 'px';
    t.style.top = (r.top - 4) + 'px';
    document.body.appendChild(t);
    setTimeout(t.remove.bind(t), 1000);
  }

  function nextLine() { lineIdx = (lineIdx + 1) % LINES.length; return LINES[lineIdx]; }

  function popup(text, kind) {
    var box = document.getElementById('popups');
    if (!box) return;
    var p = document.createElement('div');
    p.className = 'popup ' + (kind || '');
    p.textContent = text || nextLine();
    box.appendChild(p);
    while (box.children.length > 1) box.removeChild(box.firstChild);
    setTimeout(function () { if (p.parentNode) p.parentNode.removeChild(p); }, kind === 'big' ? 2200 : 1500);
  }

  function shake(el) {
    if (settings().chill || !el) return;
    el.classList.remove('shake');
    void el.offsetWidth;
    el.classList.add('shake');
    setTimeout(function () { el.classList.remove('shake'); }, 400);
  }

  // Wrong answer: the input bounces (allowed even in chill mode, it is small).
  function bounce(el) {
    if (!el) return;
    el.classList.remove('bounce');
    void el.offsetWidth;
    el.classList.add('bounce');
    setTimeout(function () { el.classList.remove('bounce'); }, 450);
  }

  function confettiBurst(amount) {
    if (settings().chill || !c2d) return;
    var colors = ['#ff3df2', '#3dfcff', '#ffe23d', '#5dff6b', '#ff8a3d', '#9d7bff'];
    var n = amount || 120;
    for (var i = 0; i < n; i++) {
      confetti.push({ x: Math.random() * canvas.width, y: -20 - Math.random() * canvas.height * 0.3,
        vx: (Math.random() - 0.5) * 3, vy: 2 + Math.random() * 3, s: 5 + Math.random() * 6,
        rot: Math.random() * 6, vr: (Math.random() - 0.5) * 0.2, c: colors[i % colors.length], life: 0 });
    }
    if (!rafOn) { rafOn = true; root.requestAnimationFrame(tick); }
  }
  function tick() {
    c2d.clearRect(0, 0, canvas.width, canvas.height);
    confetti = confetti.filter(function (p) { return p.y < canvas.height + 30 && p.life < 400; });
    confetti.forEach(function (p) {
      p.x += p.vx; p.y += p.vy; p.vy += 0.03; p.rot += p.vr; p.life++;
      c2d.save(); c2d.translate(p.x, p.y); c2d.rotate(p.rot); c2d.fillStyle = p.c; c2d.fillRect(-p.s / 2, -p.s / 2, p.s, p.s * 0.6); c2d.restore();
    });
    if (confetti.length) root.requestAnimationFrame(tick);
    else { rafOn = false; c2d.clearRect(0, 0, canvas.width, canvas.height); }
  }

  // Combo effects. Returns nothing; reads the combo count.
  function combo(n, anchorEl) {
    var body = document.body;
    var hud = document.getElementById('hud');
    if (n >= 5) body.classList.add('combo5'); else body.classList.remove('combo5');
    if (n >= 15 && !settings().chill) body.classList.add('rainbow'); else body.classList.remove('rainbow');
    if (n === 3) { popup(nextLine()); shake(hud); }
    else if (n === 5) { popup(n + 'x COMBO!'); }
    else if (n === 10) { popup('10x COMBO! ' + nextLine(), 'big'); confettiBurst(90); sound('jingle'); }
    else if (n === 15) { popup('RAINBOW MODE', 'big'); sound('jingle'); }
    else if (n > 15 && n % 5 === 0) { popup(n + 'x COMBO! ' + nextLine()); }
  }

  function comboBreak() { document.body.classList.remove('combo5'); document.body.classList.remove('rainbow'); }

  var FX = { init: init, sound: sound, burst: burst, flyXP: flyXP, popup: popup, shake: shake, bounce: bounce,
    confetti: confettiBurst, combo: combo, comboBreak: comboBreak, line: nextLine };
  root.FX = FX;
})(this);
