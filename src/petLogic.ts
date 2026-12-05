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
  { id: 'beanie', label: 'Beanie', minStage: 0 },
  { id: 'party', label: 'Party hat', minStage: 1 },
  { id: 'bow', label: 'Bow', minStage: 1 },
  { id: 'chef', label: 'Chef hat', minStage: 2 },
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
