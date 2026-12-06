// Pure helpers for the pixel bear. No vscode imports, so they can be unit tested.

/** Local calendar day as YYYY-MM-DD. */
export function dayKey(d: Date): string {
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${d.getFullYear()}-${m}-${day}`;
}

/** Whole days between two YYYY-MM-DD keys (b - a). DST safe: uses UTC noon. */
export function daysBetween(a: string, b: string): number {
  const toUtc = (k: string) => {
    const [y, m, d] = k.split('-').map(Number);
    return Date.UTC(y, m - 1, d, 12);
  };
  return Math.round((toUtc(b) - toUtc(a)) / 86_400_000);
}

export interface StreakState {
  streak: number;
  best: number;
  lastDay: string; // '' when never coded
}

/**
 * Advance the daily coding streak for activity on `today`.
 * Same day: unchanged. Next day: +1. Gap (or clock moved back): restart at 1.
 */
export function advanceStreak(prev: StreakState, today: string): StreakState & { changed: boolean } {
  if (prev.lastDay === today) { return { ...prev, changed: false }; }
  const gap = prev.lastDay ? daysBetween(prev.lastDay, today) : NaN;
  const streak = gap === 1 ? prev.streak + 1 : 1;
  return { streak, best: Math.max(prev.best, streak), lastDay: today, changed: true };
}

/** "1h 5m", "23m", "45s" */
export function formatDuration(ms: number): string {
  const s = Math.max(0, Math.round(ms / 1000));
  if (s < 60) { return `${s}s`; }
  const m = Math.floor(s / 60);
  if (m < 60) { return `${m}m`; }
  const h = Math.floor(m / 60);
  const rem = m % 60;
  return rem ? `${h}h ${rem}m` : `${h}h`;
}

/** "24:59" countdown label. */
export function formatClock(ms: number): string {
  const s = Math.max(0, Math.ceil(ms / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

export interface Hat {
  id: string;
  label: string;
  minStage: number;
}

export const HATS: Hat[] = [
  { id: 'none', label: 'No hat', minStage: 0 },
  { id: 'bow', label: 'Bow', minStage: 0 },
  { id: 'flower', label: 'Flower', minStage: 0 },
  { id: 'beanie', label: 'Beanie', minStage: 0 },
  { id: 'santa', label: 'Santa hat', minStage: 0 },
  { id: 'party', label: 'Party hat', minStage: 1 },
  { id: 'cap', label: 'Cap', minStage: 1 },
  { id: 'tophat', label: 'Top hat', minStage: 2 },
  { id: 'wizard', label: 'Wizard hat', minStage: 3 },
  { id: 'crown', label: 'Crown', minStage: 4 },
];

/** A hat is unlocked by reaching its stage now, or at any point before a prestige reset. */
export function isHatUnlocked(hat: Hat, stageLevel: number, prestigeLevel: number): boolean {
  return prestigeLevel > 0 || stageLevel >= hat.minStage;
}

/** Hat id to render: the chosen one if still unlocked, otherwise none. */
export function effectiveHat(chosen: string, stageLevel: number, prestigeLevel: number): string {
  const hat = HATS.find(h => h.id === chosen);
  return hat && isHatUnlocked(hat, stageLevel, prestigeLevel) ? hat.id : 'none';
}

/** Away threshold for the "welcome back" recap. */
export const AWAY_MS = 10 * 60_000;

/** True when a gap of inactivity is long enough to deserve a welcome back. */
export function isReturnFromAway(lastActive: number, now: number): boolean {
  return lastActive > 0 && now - lastActive >= AWAY_MS;
}

/** Terminal commands shorter than this do not earn a celebration on success. */
export const LONG_COMMAND_MS = 5_000;

export type TerminalReaction = 'pass' | 'fail' | 'none';

export function terminalReaction(exitCode: number | undefined, durationMs: number): TerminalReaction {
  if (exitCode === undefined) { return 'none'; }
  if (exitCode !== 0) { return exitCode === 130 ? 'none' : 'fail'; } // 130 = Ctrl+C
  return durationMs >= LONG_COMMAND_MS ? 'pass' : 'none';
}

// ─── Growth ──────────────────────────────────────────────────────────────────

/** XP at which the bear is fully grown (Legend Bear). */
export const ADULT_XP = 3700;

/** 0 = newborn cub, 1 = adult. Smooth within and across stages. */
export function growthFraction(xp: number): number {
  return Math.max(0, Math.min(1, xp / ADULT_XP));
}

export const HEIGHT_LIMITS = { min: 14, max: 64 };

/**
 * Bear height in css px for the current growth. User settings are clamped to sane limits,
 * and the adult is never smaller than the cub.
 */
export function bearHeight(xp: number, cubHeight: number, adultHeight: number): number {
  const lim = (v: number, d: number) => (Number.isFinite(v) ? Math.max(HEIGHT_LIMITS.min, Math.min(HEIGHT_LIMITS.max, v)) : d);
  const cub = lim(cubHeight, 20);
  const adult = Math.max(cub, lim(adultHeight, 30));
  return Math.round(cub + (adult - cub) * growthFraction(xp));
}

// ─── Daily counters ("Today") ────────────────────────────────────────────────

export interface Today {
  day: string;
  saves: number;
  typingMinutes: number;
  focusSessions: number;
  errorsFixed: number;
  claudeTasks: number;
  water: number;
  stretches: number;
  breaksSkipped: number;
}

export function freshToday(day: string): Today {
  return { day, saves: 0, typingMinutes: 0, focusSessions: 0, errorsFixed: 0, claudeTasks: 0, water: 0, stretches: 0, breaksSkipped: 0 };
}

/** Counters roll over at local midnight. */
export function todayAsOf(t: Today | undefined, day: string): Today {
  if (!t || t.day !== day) { return freshToday(day); }
  // Older saves lack newer counters: fill them in so `+1` never gives NaN.
  return Object.keys(freshToday(day)).every(k => typeof (t as unknown as Record<string, unknown>)[k] === (k === 'day' ? 'string' : 'number'))
    ? t : { ...freshToday(day), ...t };
}

// ─── Typing speed ────────────────────────────────────────────────────────────

/** Keeps edit timestamps from the last `windowMs` and reports edits per second. */
export class TypingMeter {
  private stamps: number[] = [];
  constructor(private readonly windowMs = 2000) {}
  hit(now: number): number {
    this.stamps.push(now);
    while (this.stamps.length && now - this.stamps[0] > this.windowMs) { this.stamps.shift(); }
    return this.stamps.length / (this.windowMs / 1000);
  }
}

/** Edits per second above which the bear starts to sweat. */
export const FAST_TYPING = 7;

// ─── Health ──────────────────────────────────────────────────────────────────

export const STRETCH_TIPS = [
  'Roll your shoulders back 5 times.',
  'Look at something 20 feet away for 20 seconds.',
  'Stand up and reach for the ceiling.',
  'Tilt your head gently side to side.',
  'Shake out your hands and wrists.',
  'Take three slow, deep breaths.',
  'Stand up and walk around for a minute.',
];

export function stretchTip(index: number): string {
  const n = STRETCH_TIPS.length;
  return STRETCH_TIPS[((index % n) + n) % n];
}

export function waterMessage(glasses: number, goal: number): string {
  if (goal > 0 && glasses >= goal) { return `💧 ${glasses} glasses today. Goal reached, nice!`; }
  return goal > 0 ? `💧 Sip some water? ${glasses}/${goal} glasses today.` : '💧 Sip some water?';
}

// ─── Friends ─────────────────────────────────────────────────────────────────

const FRIEND_DEFAULTS = [
  { name: 'Maple', coat: 'cocoa', hat: 'beanie' },
  { name: 'Pip', coat: 'polar', hat: 'bow' },
];

export function friends(count: number, names: string[] = []): { name: string; coat: string; hat: string }[] {
  const n = Math.max(0, Math.min(2, Math.floor(count || 0)));
  return FRIEND_DEFAULTS.slice(0, n).map((f, i) => ({ ...f, name: (names[i] || '').trim().slice(0, 20) || f.name }));
}

// ─── Health reminders ────────────────────────────────────────────────────────

/** Small reward for actually taking a break: self-care feeds the bear (Finch-style loop). */
export const HEALTH_REWARD = { xp: 5, honey: 1 } as const;
export const SNOOZE_MINUTES = 15;
/** Rewards stop after this many per day so the 💧 button can't be farmed. */
export const HEALTH_DAILY_CAP = 12;

export type ReminderStyle = 'auto' | 'bubble' | 'notification';

/**
 * Where a due reminder should appear. `auto` uses the bear's bubble when the bear is on screen
 * and a notification otherwise, so a collapsed or hidden bear never swallows a reminder.
 */
export function reminderChannel(style: ReminderStyle, bearVisible: boolean): 'bubble' | 'notification' {
  if (style === 'bubble' || style === 'notification') { return style; }
  return bearVisible ? 'bubble' : 'notification';
}
