import { test } from 'node:test';
import * as assert from 'node:assert/strict';
import {
  advanceStreak, daysBetween, dayKey, effectiveHat, formatClock, formatDuration,
  isReturnFromAway, terminalReaction, AWAY_MS,
} from '../petLogic';

test('dayKey pads month and day', () => {
  assert.equal(dayKey(new Date(2026, 0, 5)), '2026-01-05');
});

test('daysBetween crosses month, year and DST boundaries', () => {
  assert.equal(daysBetween('2026-01-31', '2026-02-01'), 1);
  assert.equal(daysBetween('2026-12-31', '2027-01-01'), 1);
  assert.equal(daysBetween('2026-03-07', '2026-03-09'), 2);
  assert.equal(daysBetween('2026-11-01', '2026-11-02'), 1);
});

test('streak starts at 1 on first activity', () => {
  const s = advanceStreak({ streak: 0, best: 0, lastDay: '' }, '2026-12-05');
  assert.deepEqual(s, { streak: 1, best: 1, lastDay: '2026-12-05', changed: true });
});

test('streak unchanged on same day', () => {
  const s = advanceStreak({ streak: 3, best: 4, lastDay: '2026-12-05' }, '2026-12-05');
  assert.equal(s.streak, 3);
  assert.equal(s.changed, false);
});

test('streak grows on consecutive day and updates best', () => {
  const s = advanceStreak({ streak: 4, best: 4, lastDay: '2026-12-04' }, '2026-12-05');
  assert.equal(s.streak, 5);
  assert.equal(s.best, 5);
});

test('streak resets after a gap but keeps best', () => {
  const s = advanceStreak({ streak: 9, best: 9, lastDay: '2026-12-01' }, '2026-12-05');
  assert.equal(s.streak, 1);
  assert.equal(s.best, 9);
});

test('streak resets if the clock moved backwards', () => {
  const s = advanceStreak({ streak: 3, best: 3, lastDay: '2026-12-06' }, '2026-12-05');
  assert.equal(s.streak, 1);
});

test('formatDuration', () => {
  assert.equal(formatDuration(45_000), '45s');
  assert.equal(formatDuration(23 * 60_000), '23m');
  assert.equal(formatDuration(65 * 60_000), '1h 5m');
  assert.equal(formatDuration(120 * 60_000), '2h');
});

test('formatClock rounds up partial seconds', () => {
  assert.equal(formatClock(25 * 60_000), '25:00');
  assert.equal(formatClock(59_001), '1:00');
  assert.equal(formatClock(0), '0:00');
});

test('hats lock by stage and unlock after prestige', () => {
  assert.equal(effectiveHat('crown', 2, 0), 'none');
  assert.equal(effectiveHat('crown', 4, 0), 'crown');
  assert.equal(effectiveHat('crown', 0, 1), 'crown');
  assert.equal(effectiveHat('beanie', 0, 0), 'beanie');
  assert.equal(effectiveHat('nonsense', 4, 0), 'none');
});

test('away recap needs a real gap', () => {
  assert.equal(isReturnFromAway(0, AWAY_MS * 5), false);
  assert.equal(isReturnFromAway(1000, 1000 + AWAY_MS - 1), false);
  assert.equal(isReturnFromAway(1000, 1000 + AWAY_MS), true);
});

test('terminal reactions', () => {
  assert.equal(terminalReaction(0, 10_000), 'pass');
  assert.equal(terminalReaction(0, 1_000), 'none');
  assert.equal(terminalReaction(1, 200), 'fail');
  assert.equal(terminalReaction(130, 9_000), 'none');
  assert.equal(terminalReaction(undefined, 9_000), 'none');
});

import { bearHeight, friends, growthFraction, stretchTip, todayAsOf, freshToday, TypingMeter, waterMessage } from '../petLogic';

test('bear grows smoothly from cub to adult height', () => {
  assert.equal(bearHeight(0, 20, 30), 20);
  assert.equal(bearHeight(1850, 20, 30), 25);
  assert.equal(bearHeight(3700, 20, 30), 30);
  assert.equal(bearHeight(99999, 20, 30), 30);
  assert.equal(growthFraction(-5), 0);
});

test('height settings are clamped and adult never smaller than cub', () => {
  assert.equal(bearHeight(3700, 40, 25), 40);
  assert.equal(bearHeight(0, 2, 30), 14);
  assert.equal(bearHeight(3700, 20, 500), 64);
  assert.equal(bearHeight(0, NaN, 30), 20);
});

test('today counters roll over at midnight', () => {
  const t = { ...freshToday('2026-12-04'), saves: 9 };
  assert.equal(todayAsOf(t, '2026-12-04').saves, 9);
  assert.equal(todayAsOf(t, '2026-12-05').saves, 0);
  assert.equal(todayAsOf(undefined, '2026-12-05').day, '2026-12-05');
});

test('typing meter measures edits per second in a window', () => {
  const m = new TypingMeter(2000);
  let r = 0;
  for (let i = 0; i < 20; i++) { r = m.hit(1000 + i * 50); }
  assert.equal(r, 10);
  assert.equal(m.hit(10_000), 0.5);
});

test('health copy', () => {
  assert.equal(stretchTip(-1), stretchTip(6));
  assert.match(waterMessage(3, 8), /3\/8/);
  assert.match(waterMessage(8, 8), /Goal reached/);
});

test('friends: 0..2 with custom names', () => {
  assert.equal(friends(0).length, 0);
  assert.equal(friends(5).length, 2);
  assert.equal(friends(1, ['  Honey  '])[0].name, 'Honey');
  assert.equal(friends(2, [''])[0].name, 'Maple');
});

import { reminderChannel } from '../petLogic';

test('reminders never vanish when the bear is hidden', () => {
  assert.equal(reminderChannel('auto', true), 'bubble');
  assert.equal(reminderChannel('auto', false), 'notification');
  assert.equal(reminderChannel('bubble', false), 'bubble');
  assert.equal(reminderChannel('notification', true), 'notification');
});

test('old saved Today data gains new counters without NaN', () => {
  const old = { day: '2026-12-06', saves: 3, typingMinutes: 1, focusSessions: 0, errorsFixed: 0, claudeTasks: 0, water: 2 } as any;
  const t = todayAsOf(old, '2026-12-06');
  assert.equal(t.saves, 3);
  assert.equal(t.stretches, 0);
  assert.equal(t.breaksSkipped, 0);
  const fresh = freshToday('2026-12-06');
  assert.equal(todayAsOf(fresh, '2026-12-06'), fresh);
});
