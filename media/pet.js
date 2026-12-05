// Butter Bear pixel pet.
// Procedural pixel art, the Snootle way: every bear is built from shapes (ellipses for head,
// body, ears, paws) on a character grid, then auto-outlined. Proportions are a function of
// growth, so a round big-headed cub turns smoothly into a taller adult bear. One art pixel is
// PX css pixels; the bear's height in css px comes from the extension (user settings).
(function () {
  'use strict';

  const vscode = acquireVsCodeApi();
  const canvas = document.getElementById('pet');
  const ctx = canvas.getContext('2d');
  const stageEl = document.getElementById('stage');
  const bubble = document.getElementById('bubble');
  const labelEl = document.getElementById('label');
  const metersEl = document.getElementById('meters');
  const focusBar = document.getElementById('focusbar');
  const focusFill = document.getElementById('focusfill');
  const focusText = document.getElementById('focustext');
  const focusBtn = document.getElementById('focusbtn');
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const PX = 2;            // css px per art pixel
  const GROUND = 8;        // css px from stage bottom to the ground line
  const lerp = (a, b, t) => a + (b - a) * t;
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  const rand = (a, b) => a + Math.random() * (b - a);
  const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];

  // ─── Colours ───────────────────────────────────────────────────────────────
  const COATS = {
    honey:   { o: '#4a2c17', b: '#c8853a', d: '#a5692a', l: '#f2d49b', p: '#e8999a', e: '#1d120a', n: '#2a1a10' },
    cocoa:   { o: '#2a170c', b: '#7b4a2b', d: '#5f3720', l: '#c99b6b', p: '#d88a8a', e: '#140a05', n: '#1c0f08' },
    polar:   { o: '#5b6270', b: '#eef0f2', d: '#cfd4da', l: '#ffffff', p: '#f2b8c0', e: '#1b1f27', n: '#2d3340' },
    grizzly: { o: '#2b2219', b: '#8c6a48', d: '#6f5236', l: '#c9ab83', p: '#c98c80', e: '#16110c', n: '#1f1810' },
    panda:   { o: '#26262b', b: '#f4f4f2', d: '#2f2f35', l: '#ffffff', p: '#55555e', e: '#0e0e10', n: '#1a1a1d', patch: true },
  };
  const HAT = {
    w: '#f7f4ee', r: '#e0485a', R: '#b53c3c', y: '#ffd34d', u: '#4f7fd9', k: '#2e2a30', K: '#1c191e',
    g: '#f2c230', G: '#c99a1a', v: '#6a4fc2', V: '#4a3592', s: '#ffd34d', f: '#f7a8c4', c: '#ffd84d',
  };
  const PROP = {
    honey: ['..kkkk..', '.khhhhk.', 'kttttttk', 'kthhhttk', 'kttttttk', '.kttttk.', '..kkkk..'],
    ball: ['.www.', 'wwkww', 'wkkkw', 'wwkww', '.www.'],
    heart: ['rr.rr', 'rrrrr', '.rrr.', '..r..'],
    drop: ['.u.', 'uuu', 'uuu', '.u.'],
    spark: ['.y.', 'yyy', '.y.'],
    sweat: ['.a', 'aa', 'aa'],
  };
  const PROP_COLORS = { r: '#e0485a', w: '#f7f4ee', y: '#ffd34d', u: '#4f7fd9', k: '#3a2410', h: '#ffbf2e', t: '#d9822b', a: '#8fd0ff' };

  // ─── Procedural bear ───────────────────────────────────────────────────────
  // Returns { rows: string[], w, h, a: anchors }. Keys:
  //  o outline  b fur  d shade fur (paws)  l muzzle/belly  p inner ear  e/f eye rows  n nose  m mouth
  const artCache = new Map();

  function buildBear(R, t, pose, step) {
    const key = `${R}|${t.toFixed(2)}|${pose}|${step}`;
    if (artCache.has(key)) { return artCache.get(key); }

    const h = R - 2;
    const headH = Math.max(5, Math.round(h * lerp(0.62, 0.47, t)));
    const headW = headH * lerp(1.28, 1.16, t);
    const earR = Math.max(1.15, headH * lerp(0.2, 0.17, t));
    const armsOut = pose === 'armsUp' || pose === 'wave';
    let W = Math.ceil(headW + 4 + (armsOut ? 3 : 0));
    if (W % 2) { W++; }
    const cx = W / 2;
    const g = Array.from({ length: R }, () => Array(W).fill('.'));

    const fill = (ex, ey, rx, ry, ch, over) => {
      for (let y = 0; y < R; y++) {
        for (let x = 0; x < W; x++) {
          const dx = (x + 0.5 - ex) / rx, dy = (y + 0.5 - ey) / ry;
          if (dx * dx + dy * dy <= 1 && (!over || over.includes(g[y][x]))) { g[y][x] = ch; }
        }
      }
    };
    const set = (x, y, ch) => { if (y >= 0 && y < R && x >= 0 && x < W) { g[y][x] = ch; } };
    const ears = (earY) => {
      fill(cx - headW * 0.38, earY, earR, earR, 'b');
      fill(cx + headW * 0.38, earY, earR, earR, 'b');
      if (earR >= 1.6) {
        fill(cx - headW * 0.38, earY, earR * 0.5, earR * 0.5, 'p', ['b']);
        fill(cx + headW * 0.38, earY, earR * 0.5, earR * 0.5, 'p', ['b']);
      }
    };

    const bottom = R - 1;
    let headTop, hy;

    if (pose === 'lie') {
      // Curled up: low wide body, head resting on it.
      const bodyRy = Math.max(1.6, h * 0.24);
      fill(cx, bottom - bodyRy, headW * 0.62, bodyRy, 'b');
      headTop = Math.max(1 + Math.round(earR * 0.5), bottom - Math.round(bodyRy * 0.9) - headH);
      hy = headTop + headH / 2;
      ears(headTop + earR * 0.4);
      fill(cx, hy, headW / 2, headH / 2, 'b');
      fill(cx - headW * 0.3, bottom - 0.9, Math.max(1, headW * 0.14), 1, 'd');
      fill(cx + headW * 0.3, bottom - 0.9, Math.max(1, headW * 0.14), 1, 'd');
    } else {
      headTop = 1 + Math.round(earR * 0.55);
      hy = headTop + headH / 2;
      const bodyTop = headTop + headH - Math.max(1, Math.round(headH * 0.18));
      const bodyRy = (bottom - bodyTop) / 2;
      const bodyCy = bodyTop + bodyRy;
      const bodyRx = headW * lerp(0.4, 0.47, t);
      fill(cx, bodyCy, bodyRx, bodyRy, 'b');
      fill(cx, bodyCy + bodyRy * 0.12, bodyRx * 0.58, bodyRy * 0.68, 'l', ['b']);

      const footRx = Math.max(1, bodyRx * 0.36), footY = bottom - 1;
      const lift = pose === 'walk' ? (step % 2 === 0 ? [1, 0] : [0, 1]) : [0, 0];
      fill(cx - bodyRx * 0.55, footY - lift[0] + 0.4, footRx, 1.1, 'd');
      fill(cx + bodyRx * 0.55, footY - lift[1] + 0.4, footRx, 1.1, 'd');

      const armRx = Math.max(0.9, bodyRx * 0.27), armRy = Math.max(1.1, bodyRy * 0.55);
      const armX = bodyRx * 0.86;
      const armY = bodyTop + bodyRy * 0.85;
      if (armsOut) {
        const upY = headTop + headH * 0.35;
        fill(cx - headW / 2 - 0.2, upY, armRx, armRy * 1.1, 'd');
        if (pose === 'armsUp') { fill(cx + headW / 2 + 0.2, upY, armRx, armRy * 1.1, 'd'); }
        else { fill(cx + armX, armY, armRx, armRy, 'd'); }
      } else {
        const tapL = pose === 'tap' && step % 2 === 0 ? 1 : 0;
        const tapR = pose === 'tap' && step % 2 === 1 ? 1 : 0;
        fill(cx - armX, armY - tapL, armRx, armRy, 'd');
        fill(cx + armX, armY - tapR, armRx, armRy, 'd');
      }

      ears(headTop + earR * 0.35);
      fill(cx, hy, headW / 2, headH / 2, 'b');
    }

    // Face.
    fill(cx, hy + headH * 0.22, Math.max(1.5, headW * 0.21), Math.max(1.05, headH * 0.17), 'l', ['b']);
    const noseY = Math.round(hy + headH * 0.1);
    set(Math.floor(cx) - 1, noseY, 'n'); set(Math.floor(cx), noseY, 'n');
    if (g[noseY + 1] && g[noseY + 1][Math.floor(cx)] === 'l') {
      set(Math.floor(cx) - 1, noseY + 1, 'm'); set(Math.floor(cx), noseY + 1, 'm');
    }
    const eyeY = Math.round(hy - headH * 0.06);
    const eyeL = Math.floor(cx - headW * 0.25);
    const eyeR = W - 1 - eyeL;
    const tall = headH >= 8;
    for (const ex of [eyeL, eyeR]) {
      if (tall) { set(ex, eyeY - 1, 'e'); }
      set(ex, eyeY, 'f');
    }

    // Auto-outline (4-neighbour), like Snootle's SpeciesArt.
    const out = g.map(r => r.slice());
    for (let y = 0; y < R; y++) {
      for (let x = 0; x < W; x++) {
        if (g[y][x] !== '.') { continue; }
        if ([[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => g[y + dy] && g[y + dy][x + dx] && g[y + dy][x + dx] !== '.')) { out[y][x] = 'o'; }
      }
    }
    const art = { rows: out.map(r => r.join('')), w: W, h: R, a: { headTop, hy, headW, headH, cx, eyeY, eyeL, eyeR, tall, earR, noseY } };
    artCache.set(key, art);
    return art;
  }

  // Hats are generated for the head width too, so they fit cubs and adults alike.
  function buildHat(id, headW) {
    const w = Math.max(4, Math.round(headW * 0.62));
    const T = w + 4;
    const row = (n, ch) => { n = Math.min(n, T); const pad = Math.max(0, Math.round((T - n) / 2)); return '.'.repeat(pad) + ch.repeat(n) + '.'.repeat(Math.max(0, T - n - pad)); };
    let rows = [];
    switch (id) {
      case 'beanie': rows = [row(2, 'w'), row(w - 2, 'r'), row(w, 'r'), row(w, 'w')]; break;
      case 'party': {
        const hgt = Math.max(3, Math.round(w * 0.85));
        rows.push(row(1, 'y'));
        for (let i = 1; i <= hgt; i++) { rows.push(row(Math.max(1, Math.round((i / hgt) * w)), i % 2 ? 'u' : 'y')); }
        break;
      }
      case 'cap': {
        const pad = Math.round((T - w) / 2);
        rows = [row(1, 'w'), row(w - 2, 'r'), row(w, 'r'), ('.'.repeat(pad) + 'R'.repeat(w + 2)).padEnd(T, '.').slice(0, T)];
        break;
      }
      case 'tophat': {
        const hgt = Math.max(2, Math.round(w * 0.55));
        for (let i = 0; i < hgt; i++) { rows.push(row(w - 2, 'k')); }
        rows.push(row(w - 2, 'r'), row(w + 2, 'K'));
        break;
      }
      case 'crown': {
        const base = row(w, 'g');
        const pts = base.split('').map((c, i) => (c === 'g' && i % 2 === 0 ? 'g' : '.')).join('');
        const mid = base.split(''); mid[Math.floor(T / 2)] = 'r'; mid[Math.floor(T / 2) - 1] = 'r';
        rows = [pts, mid.join(''), row(w, 'G')];
        break;
      }
      case 'wizard': {
        const hgt = Math.max(4, Math.round(w * 1.1));
        for (let i = 1; i <= hgt; i++) {
          const r = row(Math.max(1, Math.round((i / hgt) * (w - 1))), 'v').split('');
          if (i === Math.round(hgt * 0.55)) { const c = r.lastIndexOf('v'); if (c > 0) { r[c - 1] = 's'; } }
          rows.push(r.join(''));
        }
        rows.push(row(w + 2, 'V'));
        break;
      }
      case 'santa': {
        const hgt = Math.max(3, Math.round(w * 0.8));
        const tip = Math.min(T - 1, Math.round(T / 2) + Math.round(w / 2));
        rows.push('.'.repeat(tip) + 'w' + '.'.repeat(T - tip - 1));
        for (let i = 1; i <= hgt; i++) { rows.push(row(Math.max(1, Math.round((i / hgt) * w)), 'r')); }
        rows.push(row(w + 1, 'w'));
        break;
      }
      case 'bow': return { rows: ['rr.rr', 'rrrrr', 'rr.rr'], ear: true };
      case 'flower': return { rows: ['.f.', 'fcf', '.f.'], ear: true };
      default: return null;
    }
    return { rows, ear: false };
  }

  // ─── State ─────────────────────────────────────────────────────────────────
  const saved = vscode.getState() || {};
  let W = 220, H = 104;
  let pet = {
    name: 'Butter', stageLevel: 0, stageName: 'Newborn Cub', prestige: 0, hunger: 80, honey: 0, streak: 0,
    hat: 'none', coat: 'honey', heightPx: 20, growth: 0, wander: true, activity: 'idle', sounds: false,
    water: 0, waterGoal: 8, friends: [], calm: true,
  };
  const mood = { night: false, tired: false };
  let ball = null;
  const particles = [];
  let bubbleTimer = 0, bubbleOwner = null;
  let tick = 0;
  let lastPetSent = 0;
  let claude = null;
  let focusPhase = 'off';

  class Bear {
    constructor(opts) {
      Object.assign(this, {
        name: 'Butter', coat: 'honey', hat: 'none', main: false, heightPx: 0, growthT: undefined,
        x: 40, y: 0, vy: 0, mode: 'idle', targetX: 0, busy: null,
        blinkUntil: 0, nextBlink: 0, typingUntil: 0, sweatUntil: 0, chaseUntil: 0, cursorX: 0, lastGreet: 0,
      }, opts);
    }
    get rows() { const hp = +(this.heightPx || pet.heightPx) || 24; return clamp(Math.round(hp / PX), 9, 40); }
    get growth() { return this.growthT ?? pet.growth; }
    art() {
      const b = this.busy && this.busy.kind;
      let pose = 'sit', step = 0;
      if (this.mode === 'sleep') { pose = 'lie'; }
      else if (this.mode === 'held' || this.mode === 'fall') { pose = 'armsUp'; }
      else if (b === 'stretch') { pose = Math.floor(tick / 6) % 2 ? 'armsUp' : 'sit'; }
      else if (b === 'levelup' || b === 'alert') { pose = 'armsUp'; }
      else if (b === 'wave' || b === 'greet') { pose = 'wave'; }
      else if (this.mode === 'walk' || this.mode === 'chase' || this.mode === 'cursor') { pose = 'walk'; step = Math.floor(tick / 2); }
      else if (this.typingUntil > performance.now()) { pose = 'tap'; step = tick; }
      return buildBear(this.rows, this.growth, pose, step % 2);
    }
    get width() { return this.art().w * PX; }
    get center() { return this.x + this.width / 2; }
    clampX(x) { return clamp(x, 2, Math.max(2, W - this.width - 2)); }
    startBusy(kind, ms) {
      if (['sleep', 'walk', 'cursor'].includes(this.mode)) { this.mode = 'idle'; }
      this.busy = { kind, until: performance.now() + ms };
    }
    jump(power) { if (!reducedMotion && this.y === 0 && this.mode !== 'held') { this.vy = power; } }
    eyes() {
      const b = this.busy && this.busy.kind;
      if (this.mode === 'sleep') { return 'closed'; }
      if (['celebrate', 'levelup', 'petted', 'eat', 'greet', 'wave'].includes(b)) { return 'happy'; }
      if (b === 'stretch') { return Math.floor(tick / 6) % 2 ? 'happy' : 'open'; }
      if (b === 'sad') { return 'sad'; }
      if (b === 'alert' || this.mode === 'held' || this.mode === 'fall') { return 'wide'; }
      if (performance.now() < this.blinkUntil) { return 'closed'; }
      if (mood.tired || (mood.night && tick % 90 < 30)) { return 'closed'; }
      return 'open';
    }

    update(now) {
      if (this.mode === 'held') { return; }
      if (this.y > 0 || this.vy > 0 || this.mode === 'fall') {
        this.y += this.vy; this.vy -= 0.8;
        if (this.y <= 0) {
          const hard = this.vy < -9;
          this.y = 0; this.vy = 0;
          if (this.mode === 'fall') { this.mode = 'idle'; this.startBusy(hard ? 'sad' : 'petted', 700); }
        }
      }
      if (this.busy && now > this.busy.until) { this.busy = null; }
      if (this.busy && this.busy.kind === 'hungry') { this.x = this.clampX(this.x + (tick % 2 ? 1 : -1)); }
      if (this.busy && this.busy.kind === 'alert' && tick % 8 === 0) { this.jump(2.6); }
      if (now > this.nextBlink) { this.blinkUntil = now + 140; this.nextBlink = now + rand(2500, 6500); }
      if (this.busy || this.mode === 'fall') { return; }

      const slow = mood.tired || mood.night ? 0.6 : 1;

      if (this.mode === 'chase' && ball) {
        const d = ball.x - this.width / 2 - this.x;
        this.x = this.clampX(this.x + Math.sign(d) * Math.min(Math.abs(d), 3.4 * slow));
        if (Math.abs(d) < 4 && ball.y > H - GROUND - 10) {
          ball.kicks++;
          ball.vx = (Math.random() < 0.5 ? -1 : 1) * rand(2.5, 5);
          ball.vy = -rand(5, 8);
          this.jump(3);
          if (ball.kicks >= 3) {
            this.mode = 'idle';
            this.startBusy('celebrate', 1200);
            if (this.main) { say(this, pick(['Goal!', 'Again? Again!', 'Best game ever.']), 2200); voice('done'); }
          }
        }
        return;
      }
      if (this.mode === 'chase') { this.mode = 'idle'; }

      if (this.mode === 'cursor') {
        if (now > this.chaseUntil) { this.mode = 'idle'; return; }
        const d = this.cursorX - this.width / 2 - this.x;
        this.x = this.clampX(this.x + Math.sign(d) * Math.min(Math.abs(d), 3.2));
        return;
      }

      if (this.mode === 'walk') {
        const d = this.targetX - this.x;
        this.x = this.clampX(this.x + Math.sign(d) * Math.min(Math.abs(d), 1.2 * slow));
        if (Math.abs(d) < 1.5) { this.mode = 'idle'; }
        return;
      }

      if (this.mode === 'idle') {
        const calm = pet.calm && focusPhase === 'focus';
        if (pet.wander && !reducedMotion && !calm && this.typingUntil < now && Math.random() < 0.012 * slow) {
          this.targetX = this.clampX(rand(0, W - this.width));
          this.mode = 'walk';
        } else if ((mood.night || mood.tired) && Math.random() < 0.002 && this.typingUntil < now) {
          this.mode = 'sleep';
          if (this.main && Math.random() < 0.5) { say(this, mood.tired ? '*yawn* battery low… me too' : '*yawn* it\'s late…', 2600); }
        }
      }
    }

    draw() {
      const coat = COATS[this.coat] || COATS.honey;
      const art = this.art();
      const eyes = this.eyes();
      const b = this.busy && this.busy.kind;
      const mouthOpen = (b === 'eat' && tick % 4 < 2) || b === 'levelup' || b === 'alert' || (b === 'celebrate' && tick % 6 < 3);
      const groundY = H - GROUND;
      const ox = Math.round(this.x);
      const oy = Math.round(groundY - art.h * PX - this.y);
      const A = art.a;

      ctx.fillStyle = 'rgba(0,0,0,0.22)';
      ctx.beginPath();
      ctx.ellipse(ox + art.w * PX / 2, groundY + 1, Math.max(3, art.w * PX * (0.36 - Math.min(this.y, 40) / 200)), PX, 0, 0, Math.PI * 2);
      ctx.fill();

      const patch = (x, y) => coat.patch && y >= A.eyeY - 1 && y <= A.eyeY && (Math.abs(x - A.eyeL) <= 1 || Math.abs(x - A.eyeR) <= 1);
      const furAt = (x, y) => (patch(x, y) ? coat.d : coat.b);
      grid(art.rows, ox, oy, PX, (ch, x, y) => {
        switch (ch) {
          case 'o': return coat.o;
          case 'b': return furAt(x, y);
          case 'd': return coat.d;
          case 'l': return coat.l;
          case 'p': return coat.p;
          case 'n': return coat.n;
          case 'm': return mouthOpen ? coat.o : coat.l;
          case 'e': return eyes === 'open' || eyes === 'wide' ? coat.e : furAt(x, y);
          case 'f': return eyes === 'happy' ? furAt(x, y) : coat.e;
          default: return null;
        }
      });
      const eyeC = coat.patch ? '#ffffff' : coat.e;
      if (coat.patch && (eyes === 'open' || eyes === 'wide')) {
        for (const ex of [A.eyeL, A.eyeR]) { px(ox + ex * PX, oy + A.eyeY * PX, '#ffffff'); }
      }
      if (eyes === 'happy') {
        for (const ex of [A.eyeL, A.eyeR]) {
          px(ox + (ex - 1) * PX, oy + A.eyeY * PX, eyeC);
          px(ox + ex * PX, oy + (A.eyeY - 1) * PX, eyeC);
          px(ox + (ex + 1) * PX, oy + A.eyeY * PX, eyeC);
        }
      }
      if (eyes === 'wide' && A.tall && !coat.patch) {
        for (const ex of [A.eyeL, A.eyeR]) { px(ox + ex * PX, oy + (A.eyeY - 1) * PX, '#ffffff', 1); }
      }
      if (eyes === 'sad' && tick % 10 < 7) {
        px(ox + A.eyeL * PX, oy + (A.eyeY + 1 + (tick % 10) / 4) * PX, '#6fb3ff');
      }

      const hat = buildHat(this.hat, A.headW);
      let hatTop = A.headTop;
      if (hat && hat.ear) {
        const hx = Math.round(A.cx - A.headW * 0.38 - hat.rows[0].length / 2);
        grid(hat.rows, ox + hx * PX, oy + Math.round(A.headTop - A.earR - 0.5) * PX, PX, ch => HAT[ch]);
        hatTop = A.headTop - 2;
      } else if (hat) {
        const hx = Math.round(A.cx - hat.rows[0].length / 2);
        hatTop = A.headTop + 1 - hat.rows.length;
        grid(hat.rows, ox + hx * PX, oy + hatTop * PX, PX, ch => HAT[ch]);
      }
      if (this.main) {
        for (let i = 0; i < Math.min(pet.prestige, 3); i++) {
          if ((tick + i * 7) % 20 < 14) {
            grid(PROP.spark, ox + (art.w * PX) / 2 + (i - 1) * 7 - 2, oy + hatTop * PX - 8, 1, ch => PROP_COLORS[ch]);
          }
        }
      }

      if (b === 'eat') {
        grid(PROP.honey, ox + (art.w * PX) / 2 - 8, oy + art.h * PX - 16, PX, ch => PROP_COLORS[ch]);
      } else if (b === 'drink') {
        grid(PROP.drop, ox + art.w * PX + 1, oy + (A.noseY + (tick % 8) / 4) * PX, PX, ch => PROP_COLORS[ch]);
      }
      if (this.sweatUntil > performance.now() && tick % 6 < 4) {
        grid(PROP.sweat, ox + art.w * PX - PX, oy + (A.headTop + 1) * PX + (tick % 6), PX, ch => PROP_COLORS[ch]);
      }

      if (this.mode === 'sleep') {
        ctx.fillStyle = getComputedStyle(document.body).color;
        ctx.globalAlpha = 0.7;
        const phase = (tick % 30) / 30;
        ctx.font = 'bold 9px monospace';
        ctx.fillText('z', ox + art.w * PX - 2, oy + A.headTop * PX - phase * 10);
        ctx.font = 'bold 7px monospace';
        ctx.fillText('z', ox + art.w * PX + 4, oy + A.headTop * PX - 6 - ((phase + 0.5) % 1) * 10);
        ctx.globalAlpha = 1;
      }
    }
  }

  const main = new Bear({ main: true, x: typeof saved.x === 'number' ? saved.x : 40 });
  let bears = [main];

  // ─── Drawing helpers ───────────────────────────────────────────────────────
  function px(x, y, color, s) {
    ctx.fillStyle = color;
    ctx.fillRect(Math.round(x), Math.round(y), s || PX, s || PX);
  }
  function grid(rows, ox, oy, s, colorOf) {
    for (let r = 0; r < rows.length; r++) {
      for (let c = 0; c < rows[r].length; c++) {
        const color = colorOf(rows[r][c], c, r);
        if (color) { px(ox + c * s, oy + r * s, color, s); }
      }
    }
  }
  function burst(bear, kind, n) {
    for (let i = 0; i < n; i++) {
      particles.push({
        kind, x: bear.center + rand(-0.5, 0.5) * bear.width, y: H - GROUND - bear.art().h * PX + rand(0, 8),
        vx: rand(-0.6, 0.6), vy: -rand(0.6, 1.8), life: rand(18, 28), max: 28,
      });
    }
  }

  // ─── Voice (procedural, WebAudio; off unless butter.pet.sounds) ───────────
  let audio = null;
  function voice(call) {
    if (!pet.sounds) { return; }
    try {
      audio = audio || new (window.AudioContext || window.webkitAudioContext)();
      const t0 = audio.currentTime;
      const out = audio.createGain();
      out.gain.value = 0.18;
      out.connect(audio.destination);
      const base = 120 + (1 - pet.growth) * 120;            // cubs squeak higher
      const pitch = call === 'done' ? 1.25 : call === 'alert' ? 1.1 : 1;
      const parts = call === 'alert' ? 3 : call === 'petted' ? 1 : 2;
      for (let i = 0; i < parts; i++) {
        const s = t0 + i * (call === 'alert' ? 0.16 : 0.22);
        const len = call === 'petted' ? 0.6 : 0.14;
        const o = audio.createOscillator();
        o.type = 'sawtooth';
        o.frequency.setValueAtTime(base * pitch * (i ? 1.12 : 1), s);
        o.frequency.exponentialRampToValueAtTime(base * pitch * 0.7, s + len);
        const f = audio.createBiquadFilter();
        f.type = 'lowpass'; f.frequency.value = 700 + pitch * 300;
        const gnode = audio.createGain();
        gnode.gain.setValueAtTime(0, s);
        gnode.gain.linearRampToValueAtTime(1, s + 0.02);
        gnode.gain.exponentialRampToValueAtTime(0.001, s + len);
        if (call === 'petted') {
          const lfo = audio.createOscillator(); const lg = audio.createGain();
          lfo.frequency.value = 24; lg.gain.value = 0.5; lfo.connect(lg); lg.connect(gnode.gain);
          lfo.start(s); lfo.stop(s + len);
        }
        o.connect(f); f.connect(gnode); gnode.connect(out);
        o.start(s); o.stop(s + len + 0.02);
      }
    } catch (e) { /* audio unavailable: stay quiet */ }
  }

  // ─── Speech ────────────────────────────────────────────────────────────────
  function say(bear, text, ms) {
    if (!text) { return; }
    bubbleOwner = bear;
    bubble.textContent = text;
    bubble.hidden = false;
    positionBubble();
    clearTimeout(bubbleTimer);
    bubbleTimer = setTimeout(() => { bubble.hidden = true; bubbleOwner = null; }, ms || 3800);
  }
  function positionBubble() {
    if (bubble.hidden || !bubbleOwner) { return; }
    const half = bubble.offsetWidth / 2;
    bubble.style.left = `${clamp(bubbleOwner.center + 4, half + 4, Math.max(half + 4, W - half - 4))}px`;
  }

  // ─── Reactions from the extension ─────────────────────────────────────────
  function react(kind, message, extra) {
    const m = main;
    switch (kind) {
      case 'typing':
        if (m.mode === 'sleep') { m.mode = 'idle'; }
        m.typingUntil = performance.now() + 1500;
        if (extra && extra.fast) { m.sweatUntil = performance.now() + 2200; }
        break;
      case 'celebrate': m.startBusy('celebrate', 1600); m.jump(4.5); burst(m, 'spark', 6); voice('done'); friendsCheer(); break;
      case 'levelup': m.startBusy('levelup', 3000); m.jump(6); burst(m, 'spark', 14); voice('done'); friendsCheer(); break;
      case 'sad': m.startBusy('sad', 2600); break;
      case 'eat': m.startBusy('eat', 2600); burst(m, 'heart', 3); break;
      case 'stretch': m.startBusy('stretch', 5200); break;
      case 'drink': m.startBusy('drink', 2600); break;
      case 'hungry': if (!m.busy) { m.startBusy('hungry', 1200); } break;
      case 'hop': m.jump(4); break;
      case 'wave': m.startBusy('wave', 1600); m.jump(3); voice('greet'); break;
      case 'alert': m.startBusy('alert', 4000); voice('alert'); break;
      case 'sleep': if (!m.busy && m.mode !== 'chase') { m.mode = 'sleep'; } break;
      case 'wake': if (m.mode === 'sleep') { m.mode = 'idle'; m.jump(2.5); } break;
    }
    if (message) { say(m, message); }
  }
  function friendsCheer() {
    bears.slice(1).forEach((f, i) => setTimeout(() => { f.startBusy('celebrate', 1000); f.jump(3.5); }, 150 + i * 120));
  }

  function throwBall(atX, fromY) {
    const x = typeof atX === 'number' ? atX : (main.center < W / 2 ? W - 20 : 20);
    ball = { x: clamp(x, 8, W - 8), y: typeof fromY === 'number' ? fromY : 10, vx: rand(-1, 1), vy: 0, kicks: 0, rest: 0 };
    main.busy = null;
    main.mode = 'chase';
    bears.slice(1).forEach(f => { if (Math.random() < 0.6) { f.busy = null; f.mode = 'chase'; } });
    say(main, pick(['Ball!!', 'Mine!', '*wiggles*']), 1800);
  }

  // ─── World update ─────────────────────────────────────────────────────────
  function update(now) {
    tick++;
    bears.forEach(b => b.update(now));

    // Friends greet each other when they meet.
    for (let i = 0; i < bears.length; i++) {
      for (let j = i + 1; j < bears.length; j++) {
        const a = bears[i], b = bears[j];
        const near = Math.abs(a.center - b.center) < (a.width + b.width) / 2;
        const free = !a.busy && !b.busy && a.mode !== 'sleep' && b.mode !== 'sleep' && a.mode !== 'held' && b.mode !== 'held';
        if (near && free && now - a.lastGreet > 20000 && now - b.lastGreet > 20000) {
          a.lastGreet = b.lastGreet = now;
          a.startBusy('greet', 1400); b.startBusy('greet', 1400);
          a.jump(3); setTimeout(() => b.jump(3), 200);
          burst(a, 'heart', 2);
          if (!(pet.calm && focusPhase === 'focus')) { say(a, `Hi ${b.name}!`, 1800); }
        }
      }
    }

    if (ball) {
      const floor = H - GROUND;
      ball.vy += 0.6; ball.x += ball.vx; ball.y += ball.vy;
      if (ball.y > floor) { ball.y = floor; ball.vy = -ball.vy * 0.55; if (Math.abs(ball.vy) < 1) { ball.vy = 0; } ball.vx *= 0.92; }
      if (ball.x < 6 || ball.x > W - 6) { ball.vx = -ball.vx * 0.8; ball.x = clamp(ball.x, 6, W - 6); }
      if (ball.kicks >= 3) {
        bears.forEach(b => { if (b.mode === 'chase') { b.mode = 'idle'; } });
        if (Math.abs(ball.vx) < 0.05 && ball.y >= floor && ++ball.rest > 40) { ball = null; }
      }
    }

    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.x += p.vx; p.y += p.vy; p.vy += 0.02; p.life--;
      if (p.life <= 0) { particles.splice(i, 1); }
    }
  }

  function render() {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    const dpr = window.devicePixelRatio || 1;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (ball) { grid(PROP.ball, ball.x - 5, ball.y - 10, 2, ch => PROP_COLORS[ch]); }
    bears.slice(1).forEach(b => b.draw());
    main.draw();
    for (const p of particles) {
      ctx.globalAlpha = Math.max(0, p.life / p.max);
      grid(PROP[p.kind], p.x, p.y, 2, ch => PROP_COLORS[ch]);
    }
    ctx.globalAlpha = 1;
    if (claude && (claude.state === 'thinking' || claude.state === 'editing' || claude.state === 'running')) {
      // Thought dots over the main bear while Claude works.
      const a = main.art();
      const x = main.center + 6, y = H - GROUND - a.h * PX - main.y - 4;
      ctx.fillStyle = getComputedStyle(document.body).color;
      ctx.globalAlpha = 0.6;
      for (let i = 0; i < 3; i++) { if ((tick >> 2) % 4 > i) { ctx.fillRect(x + i * 4, y - i * 3, 2, 2); } }
      ctx.globalAlpha = 1;
    }
  }

  let acc = 0, last = performance.now(), saveTick = 0;
  function loop(now) {
    acc += now - last;
    last = now;
    if (acc > 1000) { acc = 84; }
    let changed = false;
    while (acc >= 83) { update(now); acc -= 83; changed = true; }
    if (changed) {
      render();
      positionBubble();
      if (++saveTick % 24 === 0) { vscode.setState({ x: main.x }); }
    }
    requestAnimationFrame(loop);
  }

  function resize() {
    const rect = stageEl.getBoundingClientRect();
    W = Math.max(80, rect.width);
    H = rect.height;
    const dpr = window.devicePixelRatio || 1;
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);
    ctx.imageSmoothingEnabled = false;
    bears.forEach(b => { b.x = b.clampX(b.x); });
    render();
  }

  // ─── HUD ───────────────────────────────────────────────────────────────────
  function renderHud() {
    const stars = '★'.repeat(Math.min(pet.prestige, 3));
    labelEl.textContent = `${pet.name} · ${pet.stageName}${stars ? ' ' + stars : ''}`;
    const blocks = clamp(Math.round(pet.hunger / 20), 0, 5);
    const parts = ['▮'.repeat(blocks) + '▯'.repeat(5 - blocks), `🍯${pet.honey}`];
    if (pet.waterGoal > 0) { parts.push(`💧${pet.water}/${pet.waterGoal}`); }
    if (pet.streak > 1) { parts.push(`🔥${pet.streak}`); }
    metersEl.textContent = parts.join('  ');
    metersEl.title = `Hunger ${pet.hunger}/100 · Honey ${pet.honey}${pet.waterGoal ? ` · Water ${pet.water}/${pet.waterGoal} glasses` : ''}${pet.streak ? ` · ${pet.streak}-day coding streak` : ''}`;
  }

  function applyState(next) {
    const prev = pet.activity;
    pet = Object.assign(pet, next);
    main.name = pet.name; main.coat = pet.coat; main.hat = pet.hat;
    const fr = (pet.friends || []).slice(0, 2);
    bears = [main].concat(fr.map((f, i) => {
      const b = bears[i + 1] || new Bear({ x: clamp(main.x + (i + 1) * 60, 2, Math.max(2, W - 40)), nextBlink: performance.now() + 900 * (i + 1) });
      Object.assign(b, { name: f.name, coat: f.coat, hat: f.hat || 'none', heightPx: Math.round(pet.heightPx * 0.92), growthT: pet.growth });
      return b;
    }));
    if (pet.activity === 'resting' && prev !== 'resting') { react('sleep'); bears.slice(1).forEach(b => { if (!b.busy) { b.mode = 'sleep'; } }); }
    if (pet.activity !== 'resting' && main.mode === 'sleep' && prev === 'resting') { react('wake'); bears.slice(1).forEach(b => { if (b.mode === 'sleep') { b.mode = 'idle'; } }); }
    bears.forEach(b => { b.x = b.clampX(b.x); });
    renderHud();
  }

  function applyFocus(f) {
    focusPhase = f.phase;
    if (f.phase === 'off') { focusBar.hidden = true; focusBtn.textContent = '⏱ Focus'; return; }
    focusBar.hidden = false;
    focusBar.classList.toggle('break', f.phase === 'break');
    const pct = f.totalMs ? (1 - f.remainingMs / f.totalMs) * 100 : 0;
    focusFill.style.width = `${clamp(pct, 0, 100)}%`;
    const s = Math.max(0, Math.ceil(f.remainingMs / 1000));
    const clock = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
    focusText.textContent = f.phase === 'focus' ? `Focus · ${clock}` : `Break · ${clock}`;
    focusBtn.textContent = '⏹ Stop';
  }

  function applyClaude(c) {
    const prev = claude && claude.state;
    claude = c;
    switch (c.state) {
      case 'thinking': case 'editing': case 'running':
        if (main.mode === 'sleep') { main.mode = 'idle'; }
        if (prev !== c.state && c.text && !(pet.calm && focusPhase === 'focus')) { say(main, c.text, 2600); }
        break;
      case 'done': react('celebrate', c.text); claude = null; break;
      case 'error': react('sad', c.text); claude = null; break;
      case 'needs': react('alert', c.text || 'Claude needs you! Click me.'); break;
      default: claude = null; break;
    }
  }

  // ─── Input: pet (click or rub), drag & drop, cursor flicks, ball ─────────
  function hitBear(x, y) {
    for (const b of bears) {
      const a = b.art();
      const top = H - GROUND - a.h * PX - b.y;
      if (x >= b.x - 2 && x <= b.x + a.w * PX + 2 && y >= top - 4 && y <= H - GROUND + 4) { return b; }
    }
    return null;
  }
  const pos = (e) => { const r = canvas.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };

  function petted(b) {
    if (b.mode === 'sleep') { b.mode = 'idle'; b.jump(2.5); say(b, '*yawn* oh, hi!', 1800); return; }
    b.startBusy('petted', 1400);
    burst(b, 'heart', 4);
    if (b === main) {
      voice('petted');
      const now = Date.now();
      if (now - lastPetSent > 1500) { lastPetSent = now; vscode.postMessage({ type: 'petted' }); }
      say(b, pick(['♥', 'Hehe', '*happy rumble*', 'More scritches!', 'You\'re the best']), 1800);
    } else {
      say(b, pick(['♥', `${b.name} says hi!`, '*wiggle*']), 1500);
    }
  }

  let drag = null, down = null;
  const rub = { lastX: 0, dir: 0, flips: 0, since: 0 };
  let lastMove = { x: 0, t: 0 };

  canvas.addEventListener('mousedown', (e) => {
    const p = pos(e);
    down = { ...p, bear: hitBear(p.x, p.y) };
  });

  window.addEventListener('mousemove', (e) => {
    const p = pos(e);
    const now = performance.now();
    if (down && down.bear && !drag && Math.hypot(p.x - down.x, p.y - down.y) > 5) {
      drag = { bear: down.bear, dx: p.x - down.bear.x };
      drag.bear.mode = 'held'; drag.bear.busy = null; drag.bear.vy = 0;
      if (drag.bear === main) { say(main, pick(['Wheee!', 'Whoa!', 'Up we go!']), 1200); }
    }
    if (drag) {
      const a = drag.bear.art();
      drag.bear.x = drag.bear.clampX(p.x - drag.dx);
      drag.bear.y = clamp(H - GROUND - p.y - a.h * PX * 0.25, 0, Math.max(0, H - GROUND - a.h * PX));
      return;
    }
    const over = hitBear(p.x, p.y);
    if (over && !down) {
      const dir = Math.sign(p.x - rub.lastX);
      if (dir && dir !== rub.dir) {
        if (now - rub.since > 900) { rub.flips = 0; rub.since = now; }
        rub.flips++; rub.dir = dir;
        if (rub.flips >= 4) { rub.flips = 0; rub.since = now; petted(over); }
      }
    }
    rub.lastX = p.x;
    const dt = now - lastMove.t;
    if (dt > 0 && dt < 100 && !over && p.y >= 0 && p.y <= H) {
      const speed = Math.abs(p.x - lastMove.x) / dt * 1000;
      if (speed > 900 && main.mode === 'idle' && !main.busy && !reducedMotion) {
        main.mode = 'cursor'; main.chaseUntil = now + 1800;
      }
    }
    if (main.mode === 'cursor') { main.cursorX = p.x; }
    lastMove = { x: p.x, t: now };
  });

  window.addEventListener('mouseup', (e) => {
    const p = pos(e);
    if (drag) {
      drag.bear.mode = drag.bear.y > 2 ? 'fall' : 'idle';
      drag.bear.vy = 0;
      drag = null; down = null;
      return;
    }
    if (down && Math.hypot(p.x - down.x, p.y - down.y) <= 5) {
      if (down.bear) {
        if (down.bear === main && claude && claude.state === 'needs') {
          vscode.postMessage({ type: 'jump' });
          claude = null; main.busy = null;
        } else {
          petted(down.bear);
        }
      } else if (e.target === canvas) {
        throwBall(p.x, p.y);
      }
    }
    down = null;
  });

  canvas.addEventListener('dblclick', (e) => {
    const p = pos(e);
    const b = hitBear(p.x, p.y);
    if (b) { b.jump(5); }
  });

  document.querySelectorAll('#actions button').forEach((btn) => {
    btn.addEventListener('click', () => {
      if (btn.dataset.act === 'ball') { throwBall(); return; }
      vscode.postMessage({ type: 'command', command: btn.dataset.cmd });
    });
  });

  window.addEventListener('message', (event) => {
    const msg = event.data;
    if (!msg || typeof msg !== 'object') { return; }
    switch (msg.type) {
      case 'state': applyState(msg.state); break;
      case 'react': react(msg.reaction, msg.message, msg); break;
      case 'say': say(main, msg.message); break;
      case 'focus': applyFocus(msg); break;
      case 'claude': applyClaude(msg); break;
    }
  });

  // ─── Machine moods: sleepy at night, tired on low battery ─────────────────
  function checkMood() {
    const hr = new Date().getHours();
    mood.night = hr >= 23 || hr < 6;
  }
  if (navigator.getBattery) {
    navigator.getBattery().then((bat) => {
      const upd = () => { mood.tired = !bat.charging && bat.level <= 0.2; };
      upd();
      bat.addEventListener('levelchange', upd);
      bat.addEventListener('chargingchange', upd);
    }).catch(() => {});
  }
  checkMood();
  setInterval(checkMood, 60_000);

  new ResizeObserver(resize).observe(stageEl);
  resize();
  renderHud();
  requestAnimationFrame(loop);
  vscode.postMessage({ type: 'ready' });
})();
