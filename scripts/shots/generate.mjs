// Renders store screenshots for every Butter theme.
// Syntax colours come from the real theme JSON through Shiki (VS Code's TextMate engine);
// the editor chrome is drawn from each theme's own workbench colours; the sidebar bear is
// the real media/pet.js. Output: docs/img/themes/*.png, docs/img/themes-grid.png,
// docs/img/bear-moods.png, docs/img/bear.gif
//
//   cd scripts/shots && npm install && npm run shots
import { createHighlighter } from 'shiki';
import puppeteer from 'puppeteer-core';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '../..');
const OUT = path.join(ROOT, 'docs/img');
const TMP = path.join(HERE, '.tmp');
fs.mkdirSync(path.join(OUT, 'themes'), { recursive: true });
fs.rmSync(TMP, { recursive: true, force: true });
fs.mkdirSync(TMP, { recursive: true });

const CHROME = process.env.CHROME_PATH || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8'));

// Theme id → bear setup, so each shot shows a different coat / hat / mood.
const THEMES = [
  { id: 'dark',     coat: 'honey',   hat: 'party',  lvl: 1, stage: 'Tiny Cub',    react: 'celebrate', msg: 'Saved! ✨' },
  { id: 'light',    coat: 'honey',   hat: 'bow',    lvl: 1, stage: 'Tiny Cub',    react: 'eat',       msg: 'Nom nom! +15 XP' },
  { id: 'soft',     coat: 'cocoa',   hat: 'beanie', lvl: 0, stage: 'Newborn Cub', react: 'sleep',     msg: '' },
  { id: 'midnight', coat: 'polar',   hat: 'wizard', lvl: 3, stage: 'Adult Bear',  react: 'stretch',   msg: 'Focus done! Stretch with me 🙆' },
  { id: 'mocha',    coat: 'cocoa',   hat: 'chef',   lvl: 2, stage: 'Young Bear',  react: 'drink',     msg: 'Sip some water? 💧' },
  { id: 'storm',    coat: 'grizzly', hat: 'crown',  lvl: 4, stage: 'Legend Bear', react: 'levelup',   msg: '👑 Legendary status confirmed.', prestige: 2 },
  { id: 'rose',     coat: 'honey',   hat: 'bow',    lvl: 2, stage: 'Young Bear',  react: 'wave',      msg: 'Welcome back! You were away 23m.' },
  { id: 'forest',   coat: 'grizzly', hat: 'beanie', lvl: 2, stage: 'Young Bear',  react: 'hop',       msg: '🔥 6-day coding streak!' },
  { id: 'amoled',   coat: 'polar',   hat: 'party',  lvl: 1, stage: 'Tiny Cub',    react: 'celebrate', msg: 'Command passed ✓' },
  { id: 'hc',       coat: 'honey',   hat: 'crown',  lvl: 4, stage: 'Legend Bear', react: 'wave',      msg: 'Ship it.', prestige: 1 },
  { id: 'one',      coat: 'panda',   hat: 'cap',    lvl: 2, stage: 'Young Bear',  react: '',          msg: '', claude: 'needs', ct: 'Claude needs your OK (honey-api). Click me!' },
  { id: 'bearded',  coat: 'grizzly', hat: 'tophat', lvl: 3, stage: 'Adult Bear',  react: '',          msg: '', claude: 'done',  ct: 'Claude finished ✓ honey-api', friends: 1 },
];
const GROW = [0, 0.15, 0.4, 0.7, 1];

const LABEL = Object.fromEntries(pkg.contributes.themes.map(t => [path.basename(t.path, '.json').replace('butter-', ''), t.label]));

const CODE = `import { Bear, Honey } from './bear';

/**
 * Keeps the bear fed while you ship.
 * Every 50 keystrokes earns one honey.
 */
export class HoneyJar<T extends Honey> {
  private readonly stash: T[] = [];
  static readonly MAX = 999;

  constructor(private bear: Bear, public label = 'clover') {}

  // Comments stay readable on every Butter theme
  add(drop: T): number {
    if (this.stash.length >= HoneyJar.MAX) {
      throw new Error(\`Jar "\${this.label}" is full\`);
    }
    this.stash.push(drop);
    return this.stash.length; // new total
  }

  async feed(amount = 3): Promise<boolean> {
    const xp = amount * 15 * (this.bear.hungry ? 2 : 1);
    await this.bear.eat(this.stash.splice(0, amount));
    return this.bear.addXP(xp) > 0;
  }
}`;

function loadTheme(id) {
  const t = JSON.parse(fs.readFileSync(path.join(ROOT, `themes/butter-${id}.json`), 'utf8'));
  t.name = `butter-${id}`;
  t.type = id === 'light' ? 'light' : 'dark';
  return t;
}

const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

function editorPage(theme, cfg, codeHtml) {
  const c = theme.colors;
  const g = (k, ...fb) => c[k] || fb.find(Boolean) || '#888';
  const bg = g('editor.background');
  const fg = g('editor.foreground');
  const side = g('sideBar.background', bg);
  const sideFg = g('sideBar.foreground', fg);
  const lines = CODE.split('\n').length;
  const activeLine = 14;
  const nums = Array.from({ length: lines }, (_, i) =>
    `<div class="${i + 1 === activeLine ? 'cur' : ''}">${i + 1}</div>`).join('');

  const files = [
    ['▾', 'honey-api', 'folder', 0],
    ['▾', 'src', 'folder', 1],
    ['TS', 'bear.ts', 'ts', 2],
    ['TS', 'honeyJar.ts', 'ts', 2, true],
    ['TS', 'index.ts', 'ts', 2],
    ['›', 'tests', 'folder', 1],
    ['{}', 'package.json', 'json', 1],
    ['M↓', 'README.md', 'md', 1],
  ].map(([icon, name, kind, depth, active]) =>
    `<div class="row ${active ? 'sel' : ''}" style="padding-left:${10 + depth * 12}px"><span class="ic ${kind}">${icon}</span>${name}</div>`).join('');

  const petQuery = new URLSearchParams({
    coat: cfg.coat, hat: cfg.hat, lvl: cfg.lvl, sn: cfg.stage, pr: cfg.prestige || 0,
    r: cfg.react, m: cfg.msg, act: cfg.react === 'sleep' ? 'resting' : 'idle',
    grow: GROW[cfg.lvl], hpx: Math.round(20 + 10 * GROW[cfg.lvl]), claude: cfg.claude || '', ct: cfg.ct || '',
    friends: cfg.friends ? JSON.stringify([{ name: 'Maple', coat: 'cocoa', hat: 'beanie' }]) : '',
    bg: side, fg: sideFg, btn: g('button.secondaryBackground', g('button.background')), btnfg: g('button.secondaryForeground', g('button.foreground', fg)),
    hover: g('editorHoverWidget.background', g('editorWidget.background', side)), border: g('sideBarSectionHeader.border', g('panel.border', 'transparent')),
    bar: g('progressBar.background', '#c9a227'),
  });

  const ansi = k => g(`terminal.ansi${k}`);
  const status = `${cfg.lvl >= 4 ? '👑🐻' : cfg.lvl >= 2 ? '🧸' : '🐻'} ${esc(cfg.msg || cfg.ct || 'zz...z')}`;

  return `<!DOCTYPE html><html><head><meta charset="utf-8"><style>
  * { box-sizing: border-box; }
  body { margin:0; width:1440px; height:900px; display:flex; align-items:center; justify-content:center;
         background: radial-gradient(1200px 700px at 30% 20%, ${g('activityBarBadge.background', '#c9a227')}55, transparent 60%), linear-gradient(135deg, #2a2418, #120f0a);
         font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; font-size:13px; }
  .win { width:1280px; height:780px; border-radius:12px; overflow:hidden; display:grid;
         grid-template-rows: 34px 1fr 22px; box-shadow: 0 30px 80px rgba(0,0,0,.55), 0 0 0 1px rgba(255,255,255,.08); background:${bg}; }
  .title { background:${g('titleBar.activeBackground', side)}; color:${g('titleBar.activeForeground', sideFg)}; display:flex; align-items:center; padding:0 14px; font-size:12px; border-bottom:1px solid ${g('titleBar.border', 'transparent')}; }
  .dots { display:flex; gap:8px; } .dots i { width:12px; height:12px; border-radius:50%; display:block; }
  .title .t { flex:1; text-align:center; opacity:.8; margin-right:52px; }
  .main { display:grid; grid-template-columns: 48px 280px 1fr; min-height:0; }
  .act { background:${g('activityBar.background', side)}; border-right:1px solid ${g('activityBar.border', 'transparent')}; display:flex; flex-direction:column; align-items:center; padding-top:8px; gap:6px; }
  .act b { width:48px; height:42px; display:flex; align-items:center; justify-content:center; color:${g('activityBar.inactiveForeground', sideFg)}; font-size:20px; font-weight:normal; }
  .act b.on { color:${g('activityBar.foreground', fg)}; border-left:2px solid ${g('activityBar.activeBorder', g('focusBorder', fg))}; }
  .side { background:${side}; color:${sideFg}; border-right:1px solid ${g('sideBar.border', 'transparent')}; display:flex; flex-direction:column; min-height:0; }
  .head { padding:10px 14px 6px; font-size:11px; letter-spacing:.06em; opacity:.85; }
  .sec { background:${g('sideBarSectionHeader.background', side)}; color:${g('sideBarSectionHeader.foreground', sideFg)}; font-size:11px; font-weight:600; padding:4px 10px; letter-spacing:.04em; border-top:1px solid ${g('sideBarSectionHeader.border', 'transparent')}; }
  .row { height:22px; display:flex; align-items:center; gap:6px; white-space:nowrap; }
  .row.sel { background:${g('list.activeSelectionBackground', g('list.inactiveSelectionBackground', '#ffffff15'))}; color:${g('list.activeSelectionForeground', sideFg)}; }
  .ic { font-size:9px; font-weight:700; width:16px; text-align:center; opacity:.9; }
  .ic.ts { color:#4f9bd9; } .ic.json { color:#d9b44a; } .ic.md { color:#7aa0c8; } .ic.folder { opacity:.7; font-size:11px; }
  .pet { margin-top:auto; }
  .pet iframe { width:100%; height:196px; border:0; display:block; }
  .ed { display:grid; grid-template-rows: 35px 22px 1fr 118px; min-width:0; min-height:0; }
  .tabs { background:${g('editorGroupHeader.tabsBackground', side)}; display:flex; border-bottom:1px solid ${g('editorGroupHeader.tabsBorder', 'transparent')}; }
  .tab { padding:0 16px; display:flex; align-items:center; gap:6px; background:${g('tab.inactiveBackground', side)}; color:${g('tab.inactiveForeground', sideFg)}; border-right:1px solid ${g('tab.border', 'transparent')}; font-size:12.5px; }
  .tab.on { background:${g('tab.activeBackground', bg)}; color:${g('tab.activeForeground', fg)}; box-shadow: inset 0 1px 0 ${g('tab.activeBorderTop', 'transparent')}, inset 0 -1px 0 ${g('tab.activeBorder', 'transparent')}; }
  .crumbs { background:${g('breadcrumb.background', bg)}; color:${g('breadcrumb.foreground', fg)}; font-size:12px; padding:3px 18px; opacity:.85; }
  .code { display:grid; grid-template-columns: 56px 1fr; overflow:hidden; font-family: 'JetBrains Mono', 'SF Mono', Menlo, monospace; font-size:13.5px; line-height:20px; background:${bg}; }
  .nums { color:${g('editorLineNumber.foreground', fg)}; text-align:right; padding-right:14px; }
  .nums .cur { color:${g('editorLineNumber.activeForeground', fg)}; }
  .src { position:relative; }
  .src::before { content:''; position:absolute; left:0; right:0; top:${(activeLine - 1) * 20}px; height:20px; background:${g('editor.lineHighlightBackground', 'transparent')}; border:1px solid ${g('editor.lineHighlightBorder', 'transparent')}; }
  .src pre { margin:0; background:transparent !important; position:relative; }
  .src code { font-family:inherit; }
  .term { background:${g('terminal.background', g('panel.background', bg))}; color:${g('terminal.foreground', fg)}; border-top:1px solid ${g('panel.border', '#ffffff20')}; font-family:'SF Mono', Menlo, monospace; font-size:12.5px; padding:0 18px; }
  .term .ph { display:flex; gap:20px; font-family:-apple-system, sans-serif; font-size:11px; letter-spacing:.05em; padding:8px 0; color:${g('panelTitle.inactiveForeground', fg)}; }
  .term .ph .on { color:${g('panelTitle.activeForeground', fg)}; border-bottom:1px solid ${g('panelTitle.activeBorder', fg)}; }
  .term div.l { line-height:19px; white-space:pre; }
  .status { background:${g('statusBar.background', side)}; color:${g('statusBar.foreground', fg)}; display:flex; align-items:center; gap:16px; padding:0 10px; font-size:12px; border-top:1px solid ${g('statusBar.border', 'transparent')}; }
  .status .sp { flex:1; }
  </style></head><body><div class="win">
   <div class="title"><div class="dots"><i style="background:#ff5f57"></i><i style="background:#febc2e"></i><i style="background:#28c840"></i></div>
     <div class="t">honeyJar.ts — honey-api — ${esc(LABEL[cfg.id])}</div></div>
   <div class="main">
     <div class="act"><b class="on">⧉</b><b>⌕</b><b>⑂</b><b>▷</b><b>⊞</b></div>
     <div class="side"><div class="head">EXPLORER</div><div class="sec">HONEY-API</div>${files}
       <div class="pet"><div class="sec">BUTTER BEAR</div><iframe src="${pathToFileURL(path.join(HERE, 'pet-frame.html'))}?${petQuery}"></iframe></div></div>
     <div class="ed">
       <div class="tabs"><div class="tab on"><span class="ic ts">TS</span>honeyJar.ts</div><div class="tab"><span class="ic ts">TS</span>bear.ts</div><div class="tab"><span class="ic md">M↓</span>README.md</div></div>
       <div class="crumbs">src › honeyJar.ts › HoneyJar › add</div>
       <div class="code"><div class="nums">${nums}</div><div class="src">${codeHtml}</div></div>
       <div class="term"><div class="ph"><span>PROBLEMS</span><span>OUTPUT</span><span class="on">TERMINAL</span></div>
         <div class="l"><span style="color:${ansi('Green')}">➜</span> <span style="color:${ansi('Cyan')}">honey-api</span> <span style="color:${ansi('Blue')}">git:(</span><span style="color:${ansi('Red')}">main</span><span style="color:${ansi('Blue')}">)</span> npm test</div>
         <div class="l"> <span style="color:${ansi('Green')}">✓</span> HoneyJar › adds drops <span style="color:${ansi('BrightBlack')}">(3 ms)</span></div>
         <div class="l"> <span style="color:${ansi('Green')}">✓</span> HoneyJar › feeds the bear <span style="color:${ansi('BrightBlack')}">(5 ms)</span></div>
         <div class="l"><span style="color:${ansi('Green')}">Tests:</span> <span style="color:${ansi('Green')}">12 passed</span>, 12 total   <span style="color:${ansi('Yellow')}">Time: 0.84 s</span></div>
       </div>
     </div>
   </div>
   <div class="status"><span>⑂ main</span><span>⊗ 0  ⚠ 0</span><span class="sp"></span><span>Ln 14, Col 9</span><span>UTF-8</span><span>TypeScript</span><span>${status}</span></div>
  </div></body></html>`;
}

// Standalone pet harness (same DOM as the real webview), colours passed via query string.
fs.writeFileSync(path.join(HERE, 'pet-frame.html'), `<!DOCTYPE html><html><head><meta charset="utf-8">
<link rel="stylesheet" href="${pathToFileURL(path.join(ROOT, 'media/pet.css'))}">
<script>
const q = new URLSearchParams(location.search);
const css = document.documentElement.style;
css.setProperty('--vscode-foreground', q.get('fg') || '#ddd');
css.background = q.get('bg') || 'transparent';
css.colorScheme = 'normal';
css.setProperty('--vscode-font-family', '-apple-system, sans-serif');
css.setProperty('--vscode-font-size', '13px');
css.setProperty('--vscode-button-secondaryBackground', q.get('btn') || '#3a3d41');
css.setProperty('--vscode-button-secondaryForeground', q.get('btnfg') || '#fff');
css.setProperty('--vscode-editorHoverWidget-background', q.get('hover') || '#252526');
css.setProperty('--vscode-editorHoverWidget-foreground', q.get('fg') || '#ddd');
css.setProperty('--vscode-widget-border', q.get('border') || 'rgba(128,128,128,.35)');
css.setProperty('--vscode-progressBar-background', q.get('bar') || '#c9a227');
window.acquireVsCodeApi = () => ({ postMessage() {}, getState() { return { x: +(q.get('x') || 70) }; }, setState() {} });
if (q.get('still') !== '0') window.matchMedia = () => ({ matches: true });
</script></head><body>
<div id="stage"><div id="bubble" hidden></div><canvas id="pet"></canvas></div>
<div id="hud"><span id="label"></span><span id="meters"></span></div>
<div id="focusbar" hidden><div id="focusfill"></div><span id="focustext"></span></div>
<div id="actions"><button data-cmd="feed">🍯 Feed</button><button data-act="ball">⚽ Play</button><button data-cmd="focus" id="focusbtn">⏱ Focus</button><button data-cmd="water">💧</button><button data-cmd="hat">🎩</button></div>
<script src="${pathToFileURL(path.join(ROOT, 'media/pet.js'))}"></script>
<script>
postMessage({ type: 'state', state: { name: q.get('name') || 'Butter', stageLevel: +q.get('lvl') || 0, stageName: q.get('sn') || 'Tiny Cub',
  prestige: +q.get('pr') || 0, hunger: +(q.get('hunger') || 70), honey: 12, streak: 6, hat: q.get('hat') || 'none', coat: q.get('coat') || 'honey',
  heightPx: +(q.get('hpx') || 24), growth: +(q.get('grow') || 0), friends: q.get('friends') ? JSON.parse(q.get('friends')) : [], sounds: false, water: 3, waterGoal: 8, calm: true, wander: q.get('wander') === '1', activity: q.get('act') || 'idle' } });
if (q.get('focus')) postMessage({ type: 'focus', phase: 'focus', remainingMs: 912000, totalMs: 1500000 });
if (q.get('claude')) setTimeout(() => postMessage({ type: 'claude', state: q.get('claude'), text: q.get('ct') || undefined }), 200);
const r = q.get('r');
if (r) setTimeout(() => postMessage({ type: 'react', reaction: r, message: q.get('m') || undefined }), +(q.get('delay') || 150));
</script></body></html>`);

async function main() {
  const themes = Object.fromEntries(THEMES.map(t => [t.id, loadTheme(t.id)]));
  const hl = await createHighlighter({ themes: Object.values(themes), langs: ['typescript'] });
  const browser = await puppeteer.launch({
    executablePath: CHROME, headless: true,
    args: ['--allow-file-access-from-files', '--hide-scrollbars', '--font-render-hinting=none'],
  });
  const page = await browser.newPage();

  // 1. One full editor shot per theme.
  await page.setViewport({ width: 1440, height: 900, deviceScaleFactor: 2 });
  for (const cfg of THEMES) {
    const codeHtml = hl.codeToHtml(CODE, { lang: 'typescript', theme: `butter-${cfg.id}` });
    const file = path.join(TMP, `${cfg.id}.html`);
    fs.writeFileSync(file, editorPage(themes[cfg.id], cfg, codeHtml));
    await page.goto(pathToFileURL(file).href, { waitUntil: 'load' });
    await new Promise(r => setTimeout(r, 700));
    await page.screenshot({ path: path.join(OUT, 'themes', `butter-${cfg.id}.png`) });
    console.log('theme', cfg.id);
  }

  // 2. Gallery grid of all ten.
  const cells = THEMES.map(t => `<figure><img src="${pathToFileURL(path.join(OUT, 'themes', `butter-${t.id}.png`))}"><figcaption>${esc(LABEL[t.id])}</figcaption></figure>`).join('');
  const grid = path.join(TMP, 'grid.html');
  fs.writeFileSync(grid, `<html><body style="margin:0"><div id="wrap" style="width:1600px;padding:40px;background:linear-gradient(135deg,#2a2418,#120f0a);font-family:-apple-system,sans-serif;box-sizing:border-box">
    <div style="display:grid;grid-template-columns:repeat(4,1fr);gap:22px">${cells}</div></div>
    <style>figure{margin:0}img{width:100%;display:block;border-radius:8px}figcaption{color:#f2e3c0;text-align:center;font-size:17px;margin-top:8px;font-weight:600}</style></body></html>`);
  await page.setViewport({ width: 1600, height: 640, deviceScaleFactor: 1.5 });
  await page.goto(pathToFileURL(grid).href, { waitUntil: 'load' });
  await (await page.$('#wrap')).screenshot({ path: path.join(OUT, 'themes-grid.png') });
  console.log('grid');

  // 3. Bear moods card sheet.
  const frame = pathToFileURL(path.join(HERE, 'pet-frame.html')).href;
  const moods = [
    ['Newborn cub · 20px', { hpx: 20, grow: 0, sn: 'Newborn Cub', lvl: 0 }],
    ['Growing · 25px', { hpx: 25, grow: 0.5, hat: 'beanie', sn: 'Young Bear' }],
    ['Adult · 30px', { hpx: 30, grow: 1, hat: 'crown', pr: 2, sn: 'Legend Bear', lvl: 4 }],
    ['Sleeping', { hpx: 26, grow: 0.6, act: 'resting', coat: 'cocoa', hat: 'santa' }],
    ['Clean save', { hpx: 24, grow: 0.4, r: 'celebrate', m: 'Saved! ✨', hat: 'party' }],
    ['Claude needs you', { hpx: 28, grow: 0.8, claude: 'needs', ct: 'Claude needs your OK. Click me!', coat: 'polar', hat: 'wizard' }],
    ['Fed', { hpx: 22, grow: 0.2, r: 'eat', m: 'Nom nom! +15 XP', hat: 'bow' }],
    ['Friends', { hpx: 26, grow: 0.6, coat: 'panda', hat: 'cap', friends: JSON.stringify([{ name: 'Maple', coat: 'cocoa', hat: 'beanie' }, { name: 'Pip', coat: 'polar', hat: 'flower' }]) }],
].map(([label, o]) => {
    const q = new URLSearchParams({ x: 60, fg: '#e8dfc8', btn: '#3a3424', btnfg: '#f2e3c0', hover: '#2e2818', bar: '#c9a227', sn: 'Young Bear', lvl: 2, ...o });
    return `<figure><iframe src="${frame}?${q}"></iframe><figcaption>${label}</figcaption></figure>`;
  }).join('');
  const moodsFile = path.join(TMP, 'moods.html');
  fs.writeFileSync(moodsFile, `<html><body style="margin:0"><div id="wrap" style="width:1000px;padding:24px;background:#1e1b12;font-family:-apple-system,sans-serif;box-sizing:border-box">
    <div style="display:grid;grid-template-columns:repeat(4,1fr);gap:18px">${moods}</div></div>
    <style>figure{margin:0;background:#252015;border-radius:10px;overflow:hidden;border:1px solid #3a3424}iframe{width:100%;height:178px;border:0;display:block}
    figcaption{color:#c9a227;text-align:center;font-size:14px;font-weight:600;padding:2px 0 10px}</style></body></html>`);
  await page.setViewport({ width: 1000, height: 500, deviceScaleFactor: 3 });
  await page.goto(pathToFileURL(moodsFile).href, { waitUntil: 'load' });
  await new Promise(r => setTimeout(r, 900));
  await (await page.$('#wrap')).screenshot({ path: path.join(OUT, 'bear-moods.png') });
  console.log('moods');

  // 4. Animated GIF: the bear living its life (wander, ball, feed, celebrate).
  const gifDir = path.join(TMP, 'gif');
  fs.mkdirSync(gifDir);
  await page.setViewport({ width: 400, height: 178, deviceScaleFactor: 2 });
  const q = new URLSearchParams({ hpx: 26, grow: 0.55, friends: JSON.stringify([{ name: 'Maple', coat: 'cocoa', hat: 'beanie' }]), x: 40, still: '0', wander: '1', fg: '#e8dfc8', btn: '#3a3424', btnfg: '#f2e3c0', hover: '#2e2818', hat: 'party', lvl: 1 });
  await page.goto(`${frame}?${q}`, { waitUntil: 'load' });
  await page.evaluate(() => { document.body.style.background = '#1e1b12'; });
  const script = [
    [300, () => postMessage({ type: 'say', message: 'Hi! I live in your sidebar 🐻' })],
    [2200, () => postMessage({ type: 'react', reaction: 'typing' })],
    [2700, () => postMessage({ type: 'react', reaction: 'typing' })],
    [3600, () => document.getElementById('pet').dispatchEvent(new MouseEvent('click', { clientX: 230, clientY: 20, bubbles: true }))],
    [9000, () => postMessage({ type: 'claude', state: 'thinking', text: 'Claude is thinking…' })],
    [10800, () => postMessage({ type: 'claude', state: 'done', text: 'Claude finished ✓ honey-api' })],
    [13200, () => postMessage({ type: 'react', reaction: 'eat', message: 'Nom nom! +15 XP' })],
    [15600, () => postMessage({ type: 'react', reaction: 'stretch', message: 'Stretch break! Roll your shoulders.' })],
  ];
  const fps = 12, seconds = 18.5;
  const t0 = Date.now();
  let next = 0;
  for (let i = 0; i < fps * seconds; i++) {
    const elapsed = Date.now() - t0;
    while (next < script.length && script[next][0] <= elapsed) { await page.evaluate(script[next][1]); next++; }
    await page.screenshot({ path: path.join(gifDir, `f${String(i).padStart(4, '0')}.png`) });
    const wait = t0 + (i + 1) * (1000 / fps) - Date.now();
    if (wait > 0) { await new Promise(r => setTimeout(r, wait)); }
  }
  await browser.close();
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-framerate', String(fps), '-i', path.join(gifDir, 'f%04d.png'),
    '-vf', 'split[a][b];[a]palettegen=max_colors=96:stats_mode=diff[p];[b][p]paletteuse=dither=none', '-loop', '0', path.join(OUT, 'bear.gif')]);
  console.log('gif');
  fs.rmSync(TMP, { recursive: true, force: true });
}

main().catch((e) => { console.error(e); process.exit(1); });
