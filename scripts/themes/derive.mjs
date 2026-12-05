// Derives new Butter variants from butter-dark.json by remapping every colour role.
// Butter Dark covers the full workbench + syntax; each palette below assigns a new
// hex to each of its 61 colours, keeping alpha suffixes. Comments are then checked to be
// >= 4.6:1 against the editor background (WCAG AA) and lightened if needed.
//
//   node scripts/themes/derive.mjs
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const base = JSON.parse(fs.readFileSync(path.join(ROOT, 'themes/butter-dark.json'), 'utf8'));

// Butter Dark hex → role → per-theme hex.
const ROLES = {
  '#c9a227': 'accent', '#e8dfc8': 'fg', '#4a4438': 'border', '#c85050': 'error', '#252015': 'input',
  '#c8bc9c': 'fg2', '#d4956a': 'type', '#2a2416': 'button2', '#16130d': 'deepest', '#7ab860': 'added',
  '#1e1b12': 'bg', '#c47c3a': 'keyword', '#0d0b07': 'edge', '#e8c870': 'func', '#d4a843': 'string',
  '#e8b050': 'constant', '#000000': 'black', '#b8a878': 'property', '#60a8b0': 'info', '#1a1710': 'side',
  '#a8a090': 'module', '#c8884a': 'operator', '#2e2918': 'listSel', '#7a7060': 'dim', '#3a3428': 'guide',
  '#8a8070': 'punct', '#d4824a': 'bracket2', '#8fbc6a': 'bracket3', '#e8c84a': 'number', '#181510': 'tabs',
  '#6a8cc8': 'blue', '#c8c0a8': 'variable', '#b87840': 'decorator', '#5a5040': 'placeholder',
  '#b8ad8c': 'header', '#91846e': 'comment', '#d4b030': 'accentHover', '#3a3020': 'selection',
  '#b87090': 'magenta', '#c8a040': 'warning', '#242015': 'listInactive', '#b8b0a0': 'parameter',
  '#c4845a': 'tag', '#c84a4a': 'invalid', '#3a1818': 'errorBg', '#182830': 'infoBg', '#302010': 'warnBg',
  '#232018': 'tabHover', '#242018': 'lineHL', '#302818': 'wordHL', '#60500a': 'find', '#3a3010': 'findHL',
  '#8a8060': 'lineNoActive', '#8a3020': 'debug', '#13110b': 'titleInactive', '#88aadf': 'brightBlue',
  '#80c8d0': 'brightCyan', '#9ad878': 'brightGreen', '#d890b0': 'brightMagenta', '#e06060': 'brightRed',
  '#b8a060': 'attribute',
};

const PALETTES = {
  // One Dark Pro's slate + its green/blue/red/orange syntax, with Butter's amber keywords and UI accent.
  one: {
    label: 'Butter One',
    accent: '#e5a84b', accentHover: '#f0b85c', fg: '#abb2bf', fg2: '#9da5b4', header: '#a3aab6', punct: '#8b929e',
    dim: '#7d8490', placeholder: '#5c6370', comment: '#7f848e', lineNoActive: '#abb2bf',
    bg: '#282c34', side: '#21252b', tabs: '#21252b', deepest: '#1b1d23', edge: '#181a1f', titleInactive: '#1b1d23',
    input: '#1d1f23', button2: '#333842', listSel: '#2c313a', listInactive: '#2a2f37', tabHover: '#2a2e36',
    lineHL: '#2c313c', wordHL: '#343a46', selection: '#3e4451', find: '#5a4a20', findHL: '#45402c',
    guide: '#4b5263', border: '#3e4451', black: '#000000',
    keyword: '#e5a84b', string: '#98c379', func: '#61afef', type: '#e5c07b', constant: '#d19a66', number: '#d19a66',
    property: '#e8838b', variable: '#e8838b', parameter: '#d19a66', module: '#e5c07b', operator: '#56b6c2',
    decorator: '#c678dd', tag: '#e8838b', attribute: '#d19a66', invalid: '#e05561',
    bracket2: '#c678dd', bracket3: '#98c379', magenta: '#c678dd', info: '#56b6c2', blue: '#61afef',
    added: '#98c379', warning: '#e5c07b', error: '#e06c75', debug: '#be5046',
    errorBg: '#3b2228', infoBg: '#1d3040', warnBg: '#3a2e1c',
    brightBlue: '#79bbf3', brightCyan: '#6fd0dc', brightGreen: '#a5d68a', brightMagenta: '#d68df0', brightRed: '#ef7b84',
  },
  // Bearded Theme Arc's deep blue + neon syntax, with Butter's amber keywords and UI accent.
  bearded: {
    label: 'Butter Bearded',
    accent: '#f0b44c', accentHover: '#f5c46a', fg: '#c3cfd9', fg2: '#9aa6bc', header: '#a9b4c9', punct: '#7e8ba3',
    dim: '#6a7891', placeholder: '#4f5d75', comment: '#7686a3', lineNoActive: '#c3cfd9',
    bg: '#1c2433', side: '#18202d', tabs: '#172030', deepest: '#121926', edge: '#0f141e', titleInactive: '#131a26',
    input: '#141b27', button2: '#26314a', listSel: '#263247', listInactive: '#222c3e', tabHover: '#222b3b',
    lineHL: '#222c3c', wordHL: '#2a3650', selection: '#2f3d57', find: '#5a4a20', findHL: '#3a3a32',
    guide: '#34425a', border: '#2c384c', black: '#000000',
    keyword: '#f0b44c', string: '#3cec85', func: '#69c3ff', type: '#b78aff', constant: '#ff955c', number: '#ff955c',
    property: '#22ecdb', variable: '#c3cfd9', parameter: '#e8a6ff', module: '#b78aff', operator: '#ff738a',
    decorator: '#f38cec', tag: '#ff738a', attribute: '#ff955c', invalid: '#ff5370',
    bracket2: '#ff955c', bracket3: '#3cec85', magenta: '#f38cec', info: '#69c3ff', blue: '#69c3ff',
    added: '#3cec85', warning: '#eacd61', error: '#ff738a', debug: '#b0404a',
    errorBg: '#3a2030', infoBg: '#16304a', warnBg: '#3a2e1c',
    brightBlue: '#8fd3ff', brightCyan: '#5ff5e8', brightGreen: '#6ff2a3', brightMagenta: '#f7a8f2', brightRed: '#ff95a7',
  },
};

// The base theme uses #e8c84a for both numbers and bright yellow; keep the latter yellow.
const ANSI_FIX = { one: { 'terminal.ansiBrightYellow': '#f0d48a' }, bearded: { 'terminal.ansiBrightYellow': '#f5dc85' } };

function lum(h) {
  const c = [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255).map(x => (x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4));
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
}
export function contrast(a, b) {
  const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
}
function lighten(h, bg, target) {
  let [r, g, b] = [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
  while (contrast(h, bg) < target) {
    r = Math.min(255, r + 2); g = Math.min(255, g + 2); b = Math.min(255, b + 2);
    h = '#' + [r, g, b].map(v => v.toString(16).padStart(2, '0')).join('');
  }
  return h;
}

function remap(value, pal, where) {
  if (typeof value !== 'string' || !value.startsWith('#')) { return value; }
  const hex = value.slice(0, 7).toLowerCase();
  const role = ROLES[hex];
  if (!role || !pal[role]) { throw new Error(`No role for ${hex} (${where})`); }
  return pal[role] + value.slice(7);
}

for (const [id, pal0] of Object.entries(PALETTES)) {
  const pal = { ...pal0 };
  pal.comment = lighten(pal.comment, pal.bg, 4.6);
  const t = JSON.parse(JSON.stringify(base));
  t.name = pal.label;
  for (const k of Object.keys(t.colors)) { t.colors[k] = remap(t.colors[k], pal, k); }
  Object.assign(t.colors, ANSI_FIX[id]);
  for (const tc of t.tokenColors) {
    for (const p of ['foreground', 'background']) {
      if (tc.settings?.[p]) { tc.settings[p] = remap(tc.settings[p], pal, tc.name); }
    }
  }
  for (const [k, v] of Object.entries(t.semanticTokenColors || {})) {
    if (typeof v === 'string') { t.semanticTokenColors[k] = remap(v, pal, k); }
    else if (v.foreground) { v.foreground = remap(v.foreground, pal, k); }
  }
  fs.writeFileSync(path.join(ROOT, `themes/butter-${id}.json`), JSON.stringify(t, null, 2) + '\n');
  const report = ['comment', 'fg', 'keyword', 'string', 'func', 'type', 'number', 'property', 'variable', 'operator', 'decorator']
    .map(r => `${r} ${contrast(pal[r], pal.bg).toFixed(2)}`).join(' · ');
  console.log(`${pal.label}: ${report}`);
}
