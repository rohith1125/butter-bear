// Butter Bear pixel pet. Procedural pixel art on a canvas: every sprite below is a
// character grid, so there are no image assets to ship.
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

  // ─── Sprites ───────────────────────────────────────────────────────────────
  // Bear body: left half only (8 columns), mirrored to 16. Keys:
  //  o outline  b fur  l muzzle/belly  p inner ear  e upper eye  f lower eye
  //  n nose  m mouth (muzzle colour unless the mouth is open)
  const HALF = [
    '.ooo....',
    'obpbo...',
    'obbboooo',
    '.obbbbbb',
    'obbbbbbb',
    'obbbebbb',
    'obbbfbll',
    'obbbblln',
    '.obbbllm',
    '..oobbbb',
    '.obbbbll',
    'obobblll',
    'obobblll',
    '.obbblll',
    '.obbobbb',
    '..oo.ooo',
  ];
  const BEAR = HALF.map(r => r + r.split('').reverse().join(''));
  const SPRITE_W = 16;
  const SPRITE_H = 16;

  // Hats: full-width rows, drawn starting `top` rows above the head.
  const HATS = {
    beanie: { top: -3, rows: [
      '.......ww.......',
      '.....rrrrrr.....',
      '....rrrrrrrr....',
      '....wwwwwwww....'] },
    party: { top: -5, rows: [
      '.......yy.......',
      '.......uu.......',
      '......uyyu......',
      '......uuuu......',
      '.....yyuuyy.....',
      '.....uuuuuu.....'] },
    bow: { top: -1, rows: [
      '....rr.rr.......',
      '....rrrrr.......',
      '....rr.rr.......'] },
    chef: { top: -5, rows: [
      '....wwwwwwww....',
      '...wwwwwwwwww...',
      '...wwwwwwwwww...',
      '....wwwwwwww....',
      '....wwwwwwww....',
      '....qqqqqqqq....'] },
    wizard: { top: -7, rows: [
      '........uu......',
      '.......uuu......',
      '.......uus......',
      '......uuuuu.....',
      '......usuuu.....',
      '.....uuuuuuu....',
      '...uuuuuuuuuu...',
      '....uuuuuuuu....'] },
    crown: { top: -3, rows: [
      '....g..gg..g....',
      '....gg.gg.gg....',
      '....gggrrggg....',
      '....gggggggg....'] },
  };

  const PROPS = {
    honey: [
      '..kkkk..',
      '.khhhhk.',
      'kttttttk',
      'kthhhttk',
      'kttttttk',
      '.kttttk.',
      '..kkkk..'],
    ball: [
      '.www.',
      'wwkww',
      'wkkkw',
      'wwkww',
      '.www.'],
    heart: [
      'rr.rr',
      'rrrrr',
      '.rrr.',
      '..r..'],
    drop: [
      '.u.',
      'uuu',
      'uuu',
      '.u.'],
    spark: [
      '.y.',
      'yyy',
      '.y.'],
  };

  const PROP_COLORS = {
    r: '#e0485a', w: '#f7f4ee', y: '#ffd34d', u: '#4f7fd9', s: '#ffd34d',
    q: '#b9b4aa', g: '#f2c230', k: '#3a2410', h: '#ffbf2e', t: '#d9822b',
  };

  const COATS = {
    honey:   { o: '#4a2c17', b: '#c8853a', l: '#f2d49b', p: '#e8999a', e: '#1d120a', n: '#2a1a10' },
    cocoa:   { o: '#2a170c', b: '#7b4a2b', l: '#c99b6b', p: '#d88a8a', e: '#140a05', n: '#1c0f08' },
    polar:   { o: '#5b6270', b: '#eef0f2', l: '#ffffff', p: '#f2b8c0', e: '#1b1f27', n: '#2d3340' },
    grizzly: { o: '#2b2219', b: '#8c6a48', l: '#c9ab83', p: '#c98c80', e: '#16110c', n: '#1f1810' },
  };
  const SCALES = { small: 2, medium: 3, large: 4 };

  // ─── State ─────────────────────────────────────────────────────────────────
  const saved = vscode.getState() || {};
  let W = 200, H = 104;
  let pet = {
    name: 'Butter', stageLevel: 0, stageName: 'Newborn Cub', prestige: 0,
    hunger: 80, honey: 0, streak: 0, hat: 'none', coat: 'honey', size: 'medium',
    wander: true, activity: 'idle',
  };
  let scale = 3;
  const bear = {
    x: typeof saved.x === 'number' ? saved.x : 40,
    y: 0,          // jump offset (css px, up is positive)
    vy: 0,
    dir: 1,
    mode: 'idle',  // idle | walk | sleep | chase | busy
    targetX: 0,
    busy: null,    // { kind, until }
    blinkUntil: 0,
    nextBlink: 0,
    frame: 0,
    typingUntil: 0,
  };
  let ball = null;      // { x, y, vx, vy, kicks }
  const particles = []; // { kind, x, y, vx, vy, life, max }
  let bubbleTimer = 0;
  let tick = 0;
  let lastPetSent = 0;

  // ─── Drawing ───────────────────────────────────────────────────────────────
  function px(x, y, color, s) {
    ctx.fillStyle = color;
    ctx.fillRect(Math.round(x), Math.round(y), s, s);
  }

  function drawGrid(rows, ox, oy, colorOf, s) {
    for (let r = 0; r < rows.length; r++) {
      const row = rows[r];
      for (let c = 0; c < row.length; c++) {
        const color = colorOf(row[c]);
        if (color) { px(ox + c * s, oy + r * s, color, s); }
      }
    }
  }

  function bearRows() {
    let rows = BEAR.slice();
    const b = bear.busy && bear.busy.kind;
    if (bear.mode === 'sleep') {
      // Settle down: drop the neck/shoulder rows so the head sinks onto the body.
      rows = rows.slice(0, 9).concat(rows.slice(11));
    } else if (b === 'stretch' && Math.floor(tick / 5) % 2 === 0) {
      // Reach up: stretch the torso one row taller.
      rows = rows.slice(0, 10).concat([rows[10]], rows.slice(10));
    }
    if (bear.mode === 'walk' || bear.mode === 'chase') {
      // Waddle: lift one leg on alternate frames.
      const lift = Math.floor(tick / 2) % 2 === 0 ? [0, 8] : [8, 16];
      rows = rows.map(r => r.split(''));
      for (let r = 13; r < 16; r++) {
        for (let c = lift[0]; c < lift[1]; c++) {
          rows[r][c] = r < 15 ? rows[r + 1][c] : '.';
        }
      }
      rows = rows.map(r => r.join(''));
    }
    if (bear.typingUntil > performance.now() && !b && bear.mode === 'idle') {
      // Paw tapping: swap arm rows on alternate frames.
      if (tick % 2 === 0) {
        rows = rows.slice();
        rows[11] = rows[12].replace(/^obob/, 'oobb').replace(/bobo$/, 'bboo');
      }
    }
    return rows;
  }

  function eyeState() {
    const b = bear.busy && bear.busy.kind;
    const now = performance.now();
    if (bear.mode === 'sleep') { return 'closed'; }
    if (b === 'celebrate' || b === 'levelup' || b === 'petted' || b === 'stretch' || b === 'eat') { return 'happy'; }
    if (b === 'sad') { return 'sad'; }
    if (now < bear.blinkUntil) { return 'closed'; }
    return 'open';
  }

  function drawBear() {
    const coat = COATS[pet.coat] || COATS.honey;
    const eyes = eyeState();
    const b = bear.busy && bear.busy.kind;
    const mouthOpen = (b === 'eat' && tick % 4 < 2) || b === 'levelup' || (b === 'celebrate' && tick % 6 < 3);
    const rows = bearRows();
    const s = scale;
    const groundY = H - 8;
    const ox = bear.x;
    const oy = groundY - rows.length * s - bear.y;

    // Soft shadow shrinks as the bear jumps.
    const shadowW = Math.max(4, (SPRITE_W * s) * (0.75 - Math.min(bear.y, 40) / 120));
    ctx.fillStyle = 'rgba(0,0,0,0.22)';
    ctx.beginPath();
    ctx.ellipse(ox + SPRITE_W * s / 2, groundY + 1, shadowW / 2, s, 0, 0, Math.PI * 2);
    ctx.fill();

    drawGrid(rows, ox, oy, (ch) => {
      switch (ch) {
        case 'o': return coat.o;
        case 'b': return coat.b;
        case 'l': return coat.l;
        case 'p': return coat.p;
        case 'n': return coat.n;
        case 'm': return mouthOpen ? coat.o : coat.l;
        case 'e': return eyes === 'open' ? coat.e : coat.b;
        case 'f': return eyes === 'happy' ? coat.b : coat.e;
        default: return null;
      }
    }, s);

    // Happy eyes: little ^ arcs one row up.
    if (eyes === 'happy') {
      [4, 11].forEach(c => {
        px(ox + (c - 1) * s, oy + 6 * s, coat.e, s);
        px(ox + c * s, oy + 5 * s, coat.e, s);
        px(ox + (c + 1) * s, oy + 6 * s, coat.e, s);
      });
    }
    // Sad: a tear.
    if (eyes === 'sad' && tick % 10 < 7) {
      px(ox + 4 * s, oy + (7 + (tick % 10) / 3) * s, '#6fb3ff', s);
    }

    // Hat (+ prestige stars above it).
    const hat = HATS[pet.hat];
    if (hat) { drawGrid(hat.rows, ox, oy + hat.top * s, ch => PROP_COLORS[ch], s); }
    for (let i = 0; i < Math.min(pet.prestige, 3); i++) {
      const top = hat ? hat.top : 0;
      const twinkle = (tick + i * 7) % 20 < 14;
      if (twinkle) { drawGrid(PROPS.spark, ox + (4 + i * 3) * s, oy + (top - 4) * s, ch => PROP_COLORS[ch], Math.max(1, s - 1)); }
    }

    // Props held during reactions.
    if (b === 'eat') {
      drawGrid(PROPS.honey, ox + 4 * s, oy + 9 * s, ch => PROP_COLORS[ch], s);
    } else if (b === 'drink') {
      drawGrid(PROPS.drop, ox + 14 * s, oy + (6 + (tick % 8) / 4) * s, ch => PROP_COLORS[ch], s);
    }

    // Zzz while sleeping.
    if (bear.mode === 'sleep') {
      ctx.fillStyle = getComputedStyle(document.body).color;
      ctx.globalAlpha = 0.7;
      ctx.font = `bold ${4 * s}px monospace`;
      const phase = (tick % 30) / 30;
      ctx.fillText('z', ox + 15 * s, oy + 2 * s - phase * 6 * s);
      ctx.font = `bold ${3 * s}px monospace`;
      ctx.fillText('z', ox + 18 * s, oy - 1 * s - ((phase + 0.5) % 1) * 6 * s);
      ctx.globalAlpha = 1;
    }
  }

  function drawBall() {
    if (!ball) { return; }
    const s = Math.max(2, scale - 1);
    drawGrid(PROPS.ball, ball.x - 2.5 * s, ball.y - 5 * s, ch => PROP_COLORS[ch], s);
  }

  function drawParticles() {
    for (const p of particles) {
      const a = Math.max(0, p.life / p.max);
      ctx.globalAlpha = a;
      const grid = PROPS[p.kind];
      drawGrid(grid, p.x, p.y, ch => PROP_COLORS[ch], Math.max(1, scale - 1));
    }
    ctx.globalAlpha = 1;
  }

  // ─── Behaviour ─────────────────────────────────────────────────────────────
  function bearW() { return SPRITE_W * scale; }
  function clampX(x) { return Math.max(2, Math.min(W - bearW() - 2, x)); }
  function bearCenter() { return bear.x + bearW() / 2; }

  function startBusy(kind, ms) {
    if (bear.mode === 'sleep') { bear.mode = 'idle'; }
    if (bear.mode === 'walk') { bear.mode = 'idle'; }
    bear.busy = { kind, until: performance.now() + ms };
  }

  function jump(power) {
    if (reducedMotion) { return; }
    if (bear.y === 0) { bear.vy = power; }
  }

  function burst(kind, n) {
    for (let i = 0; i < n; i++) {
      particles.push({
        kind,
        x: bearCenter() + (Math.random() - 0.5) * bearW(),
        y: H - 8 - SPRITE_H * scale + Math.random() * 10,
        vx: (Math.random() - 0.5) * 1.2,
        vy: -0.6 - Math.random() * 1.2,
        life: 18 + Math.random() * 10,
        max: 28,
      });
    }
  }

  function say(text, ms) {
    if (!text) { return; }
    bubble.textContent = text;
    bubble.hidden = false;
    positionBubble();
    clearTimeout(bubbleTimer);
    bubbleTimer = setTimeout(() => { bubble.hidden = true; }, ms || 3800);
  }

  function positionBubble() {
    if (bubble.hidden) { return; }
    const half = bubble.offsetWidth / 2;
    const cx = Math.max(half + 4, Math.min(W - half - 4, bearCenter() + 6));
    bubble.style.left = `${cx}px`;
  }

  function react(kind, message) {
    switch (kind) {
      case 'typing':
        if (bear.mode === 'sleep') { bear.mode = 'idle'; }
        bear.typingUntil = performance.now() + 1500;
        break;
      case 'celebrate':
        startBusy('celebrate', 1600); jump(4.5); burst('spark', 6); break;
      case 'levelup':
        startBusy('levelup', 3000); jump(6); burst('spark', 14); break;
      case 'sad':
        startBusy('sad', 2600); break;
      case 'eat':
        startBusy('eat', 2600); burst('heart', 3); break;
      case 'stretch':
        startBusy('stretch', 4200); break;
      case 'drink':
        startBusy('drink', 2600); break;
      case 'hungry':
        if (!bear.busy) { startBusy('hungry', 1200); } break;
      case 'hop':
        jump(4); break;
      case 'wave':
        startBusy('petted', 1400); jump(3); break;
      case 'sleep':
        if (!bear.busy && bear.mode !== 'chase') { bear.mode = 'sleep'; } break;
      case 'wake':
        if (bear.mode === 'sleep') { bear.mode = 'idle'; jump(2.5); } break;
    }
    if (message) { say(message); }
  }

  function throwBall(atX, fromY) {
    const x = typeof atX === 'number' ? atX : (bearCenter() < W / 2 ? W - 20 : 20);
    ball = { x: Math.max(8, Math.min(W - 8, x)), y: typeof fromY === 'number' ? fromY : 10, vx: (Math.random() - 0.5) * 2, vy: 0, kicks: 0 };
    bear.busy = null;
    bear.mode = 'chase';
    say(['Ball!!', 'Mine!', '*wiggles*'][Math.floor(Math.random() * 3)], 1800);
  }

  function update(now) {
    tick++;
    const s = scale;

    // Gravity for jumps.
    if (bear.y > 0 || bear.vy > 0) {
      bear.y += bear.vy;
      bear.vy -= 0.8;
      if (bear.y <= 0) { bear.y = 0; bear.vy = 0; }
    }

    if (bear.busy && now > bear.busy.until) { bear.busy = null; }
    if (bear.busy && bear.busy.kind === 'hungry') { bear.x = clampX(bear.x + (tick % 2 ? 1 : -1)); }

    // Blink.
    if (now > bear.nextBlink) {
      bear.blinkUntil = now + 140;
      bear.nextBlink = now + 2500 + Math.random() * 4000;
    }

    // Ball physics.
    if (ball) {
      const floor = H - 8;
      ball.vy += 0.6;
      ball.x += ball.vx;
      ball.y += ball.vy;
      if (ball.y > floor) { ball.y = floor; ball.vy = -ball.vy * 0.55; if (Math.abs(ball.vy) < 1) { ball.vy = 0; } ball.vx *= 0.92; }
      if (ball.x < 6 || ball.x > W - 6) { ball.vx = -ball.vx * 0.8; ball.x = Math.max(6, Math.min(W - 6, ball.x)); }
      if (Math.abs(ball.vx) < 0.05 && ball.y >= floor && ball.kicks >= 3 && bear.mode !== 'chase') {
        ball.rest = (ball.rest || 0) + 1;
        if (ball.rest > 40) { ball = null; }
      }
    }

    if (bear.busy) { return; }

    if (bear.mode === 'chase' && ball) {
      const target = ball.x - bearW() / 2;
      const d = target - bear.x;
      bear.dir = Math.sign(d) || bear.dir;
      bear.x = clampX(bear.x + Math.sign(d) * Math.min(Math.abs(d), 2.6));
      if (Math.abs(d) < 4 && ball.y > H - 8 - 6 * s) {
        ball.kicks++;
        ball.vx = (Math.random() < 0.5 ? -1 : 1) * (2.5 + Math.random() * 2.5);
        ball.vy = -5 - Math.random() * 3;
        jump(3);
        if (ball.kicks >= 3) {
          bear.mode = 'idle';
          startBusy('celebrate', 1200);
          say(['Goal!', 'Again? Again!', 'Best game ever.'][Math.floor(Math.random() * 3)], 2200);
        }
      }
      return;
    }
    if (bear.mode === 'chase' && !ball) { bear.mode = 'idle'; }

    if (bear.mode === 'walk') {
      const d = bear.targetX - bear.x;
      bear.dir = Math.sign(d) || bear.dir;
      bear.x = clampX(bear.x + Math.sign(d) * Math.min(Math.abs(d), 1.2));
      if (Math.abs(d) < 1.5) { bear.mode = 'idle'; }
      return;
    }

    if (bear.mode === 'idle' && pet.wander && !reducedMotion && bear.typingUntil < now) {
      if (Math.random() < 0.012) {
        bear.targetX = clampX(Math.random() * (W - bearW()));
        bear.mode = 'walk';
      }
    }
  }

  function render() {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    const dpr = window.devicePixelRatio || 1;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    drawBall();
    drawBear();
    drawParticles();
  }

  function stepParticles() {
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.x += p.vx; p.y += p.vy; p.vy += 0.02; p.life--;
      if (p.life <= 0) { particles.splice(i, 1); }
    }
  }

  // Fixed 12 fps logic: chunky pixel motion, low CPU.
  let acc = 0, last = performance.now(), saveTick = 0;
  function loop(now) {
    acc += now - last;
    last = now;
    if (acc > 1000) { acc = 84; } // tab was hidden; don't fast-forward
    let changed = false;
    while (acc >= 83) { update(now); stepParticles(); acc -= 83; changed = true; }
    if (changed) {
      render();
      positionBubble();
      if (++saveTick % 24 === 0) { vscode.setState({ x: bear.x }); }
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
    bear.x = clampX(bear.x);
    render();
  }

  // ─── HUD ───────────────────────────────────────────────────────────────────
  function renderHud() {
    const stars = '★'.repeat(Math.min(pet.prestige, 3));
    labelEl.textContent = `${pet.name} · ${pet.stageName}${stars ? ' ' + stars : ''}`;
    const hungerBlocks = Math.round(pet.hunger / 20);
    const meter = '▮'.repeat(hungerBlocks) + '▯'.repeat(5 - hungerBlocks);
    metersEl.textContent = `${meter}  🍯${pet.honey}${pet.streak > 1 ? `  🔥${pet.streak}` : ''}`;
    metersEl.title = `Hunger ${pet.hunger}/100 · Honey ${pet.honey}${pet.streak ? ` · ${pet.streak}-day coding streak` : ''}`;
  }

  function applyState(next) {
    const prevActivity = pet.activity;
    pet = Object.assign(pet, next);
    scale = SCALES[pet.size] || 3;
    if (pet.activity === 'resting' && prevActivity !== 'resting') { react('sleep'); }
    if (pet.activity !== 'resting' && bear.mode === 'sleep') { react('wake'); }
    bear.x = clampX(bear.x);
    renderHud();
  }

  function applyFocus(f) {
    if (f.phase === 'off') {
      focusBar.hidden = true;
      focusBtn.textContent = '⏱ Focus';
      return;
    }
    focusBar.hidden = false;
    focusBar.classList.toggle('break', f.phase === 'break');
    const pct = f.totalMs ? (1 - f.remainingMs / f.totalMs) * 100 : 0;
    focusFill.style.width = `${Math.max(0, Math.min(100, pct))}%`;
    const s = Math.max(0, Math.ceil(f.remainingMs / 1000));
    const clock = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
    focusText.textContent = f.phase === 'focus' ? `Focus · ${clock}` : `Break · ${clock}`;
    focusBtn.textContent = '⏹ Stop';
  }

  // ─── Input ─────────────────────────────────────────────────────────────────
  function hitBear(x, y) {
    const top = H - 8 - SPRITE_H * scale - bear.y;
    return x >= bear.x && x <= bear.x + bearW() && y >= top - 4 && y <= H;
  }

  canvas.addEventListener('click', (e) => {
    const r = canvas.getBoundingClientRect();
    const x = e.clientX - r.left, y = e.clientY - r.top;
    if (hitBear(x, y)) {
      if (bear.mode === 'sleep') { react('wake', '*yawn* oh, hi!'); return; }
      startBusy('petted', 1400);
      burst('heart', 4);
      const now = Date.now();
      if (now - lastPetSent > 1500) { lastPetSent = now; vscode.postMessage({ type: 'petted' }); }
      say(['♥', 'Hehe', '*happy rumble*', 'More scritches!', 'You\'re the best'][Math.floor(Math.random() * 5)], 1800);
    } else {
      throwBall(x, y);
    }
  });

  canvas.addEventListener('dblclick', (e) => {
    const r = canvas.getBoundingClientRect();
    if (hitBear(e.clientX - r.left, e.clientY - r.top)) { jump(5); }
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
      case 'react': react(msg.reaction, msg.message); break;
      case 'say': say(msg.message); break;
      case 'focus': applyFocus(msg); break;
    }
  });

  new ResizeObserver(resize).observe(stageEl);
  resize();
  renderHud();
  requestAnimationFrame(loop);
  vscode.postMessage({ type: 'ready' });
})();
