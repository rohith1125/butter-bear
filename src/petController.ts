import * as vscode from 'vscode';
import { ActivityState, Companion, CompanionListener } from './companion';
import { GROWTH_STAGES } from './bearState';
import { PetSnapshot, PetViewProvider } from './petView';
import {
  bearHeight, effectiveHat, FAST_TYPING, formatClock, formatDuration, friends, growthFraction, HATS,
  HEALTH_DAILY_CAP, HEALTH_REWARD, isHatUnlocked, isReturnFromAway, ReminderStyle, reminderChannel, SNOOZE_MINUTES, stretchTip,
  terminalReaction, TypingMeter, waterMessage,
} from './petLogic';
import { ClaudeBridge, parentPid } from './claudeBridge';
import { AwayDigest, ClaudeUpdate, DEFAULT_PORT, UnknownShapeError } from './claudeHooks';

const TYPING_THROTTLE_MS = 800;
const REMINDER_CHECK_MS = 30_000;
const ACTIVE_WINDOW_MS = 2 * 60_000;
const FOCUS_XP = 30;
const FOCUS_HONEY = 2;
const CLAUDE_TASK_XP = 10;
const NEEDS_NOTIFY_MS = 30_000;

type FocusPhase = 'off' | 'focus' | 'break';

/** Glues the companion's activity and state to the pixel bear webview. */
export class PetController implements CompanionListener, vscode.Disposable {
  private disposables: vscode.Disposable[] = [];
  private lastTypingSent = 0;
  private lastActive = 0;
  private lastTypingMinute = 0;
  private activeMsSinceReminder = 0;
  private reminderFlip = false;
  private stretchIndex = Math.floor(Math.random() * 7);
  private reminderTimer: ReturnType<typeof setInterval> | undefined;
  private meter = new TypingMeter();

  private focusPhase: FocusPhase = 'off';
  private focusEndsAt = 0;
  private focusTotalMs = 0;
  private focusTimer: ReturnType<typeof setInterval> | undefined;
  private focusItem: vscode.StatusBarItem;
  private nudgeItem: vscode.StatusBarItem;
  private claudeItem: vscode.StatusBarItem;
  private pendingReminder: 'water' | 'stretch' | undefined;
  private snoozedUntil = 0;

  private terminalStarts = new WeakMap<object, number>();

  private bridge: ClaudeBridge;
  private digest = new AwayDigest();
  private needsTimer: ReturnType<typeof setTimeout> | undefined;

  constructor(
    private readonly context: vscode.ExtensionContext,
    private readonly companion: Companion,
    private readonly view: PetViewProvider,
  ) {
    this.focusItem = vscode.window.createStatusBarItem(vscode.StatusBarAlignment.Right, 99);
    this.focusItem.command = 'butter.toggleFocus';
    this.nudgeItem = vscode.window.createStatusBarItem(vscode.StatusBarAlignment.Right, 98);
    this.nudgeItem.command = 'butter.answerReminder';
    this.claudeItem = vscode.window.createStatusBarItem(vscode.StatusBarAlignment.Right, 97);
    this.claudeItem.command = 'butter.jumpToClaude';
    this.disposables.push(this.focusItem, this.nudgeItem, this.claudeItem);
    this.bridge = new ClaudeBridge((u, pid) => this.onClaude(u, pid));
  }

  start(): void {
    this.companion.setListener(this);
    this.push();

    this.disposables.push(
      this.view.onPetted(() => {
        if (this.pendingReminder === 'stretch') { this.resolveReminder('done'); }
        this.companion.bearState.recordPet();
        this.companion.bearState.addXP(1);
        this.push();
      }),
      this.view.onJump(() => void this.jumpToClaude()),
      vscode.workspace.onDidChangeConfiguration((e) => {
        if (e.affectsConfiguration('butter.pet') || e.affectsConfiguration('butter.focus')) { this.push(); }
        if (e.affectsConfiguration('butter.claude')) { void this.startBridge(); }
      }),
    );

    this.reminderTimer = setInterval(() => this.checkReminder(), REMINDER_CHECK_MS);
    this.watchTerminals();
    void this.startBridge();
  }

  // ─── Snapshot ──────────────────────────────────────────────────────────────

  private cfg() { return vscode.workspace.getConfiguration('butter'); }

  private snapshot(): PetSnapshot {
    const bear = this.companion.bearState;
    const cfg = this.cfg();
    return {
      name: cfg.get<string>('pet.name', 'Butter').trim() || 'Butter',
      stageLevel: bear.stage.level,
      stageName: bear.stage.name,
      prestige: bear.prestigeLevel,
      hunger: bear.hunger,
      honey: bear.honey,
      streak: bear.streak,
      hat: effectiveHat(bear.hat, bear.stage.level, bear.prestigeLevel),
      coat: cfg.get<string>('pet.coat', 'honey'),
      heightPx: bearHeight(bear.xp, cfg.get<number>('pet.cubHeight', 20), cfg.get<number>('pet.adultHeight', 30)),
      growth: growthFraction(bear.xp),
      wander: cfg.get<boolean>('pet.wander', true),
      activity: this.companion.activity,
      sounds: cfg.get<boolean>('pet.sounds', false),
      water: bear.today.water,
      waterGoal: Math.max(0, cfg.get<number>('pet.waterGoal', 8)),
      calm: cfg.get<boolean>('focus.calm', true),
      friends: friends(cfg.get<number>('pet.friends', 0), cfg.get<string[]>('pet.friendNames', [])),
    };
  }

  private push(): void { this.view.setState(this.snapshot()); }

  private get name(): string { return this.snapshot().name; }

  private get calmNow(): boolean { return this.focusPhase === 'focus' && this.cfg().get<boolean>('focus.calm', true); }

  // ─── Companion events ─────────────────────────────────────────────────────

  onType(): void {
    const now = Date.now();
    if (isReturnFromAway(this.lastActive, now)) {
      const away = formatDuration(now - this.lastActive);
      const recap = this.digest.lines();
      this.digest.clear();
      const head = pick([`Welcome back! Away ${away}.`, `Oh hi! ${away} away.`, `Back after ${away}!`]);
      this.view.react('wave', recap.length ? `${head} While you were away: ${recap.join(' · ')}` : `${head} I kept your seat warm.`);
    }
    if (now - this.lastActive < ACTIVE_WINDOW_MS) {
      this.activeMsSinceReminder += now - this.lastActive;
    }
    if (now - this.lastTypingMinute >= 60_000) {
      this.lastTypingMinute = now;
      this.companion.bearState.bumpToday('typingMinutes');
    }
    this.lastActive = now;

    const streak = this.companion.bearState.touchStreak();
    if (streak !== undefined && streak > 1) {
      this.view.react('hop', `🔥 ${streak}-day coding streak!`);
      this.push();
    }

    const rate = this.meter.hit(now);
    if (now - this.lastTypingSent > TYPING_THROTTLE_MS) {
      this.lastTypingSent = now;
      this.view.typing(rate >= FAST_TYPING);
    }
  }

  onSave(errorCount: number): void {
    if (errorCount > 0 && !this.calmNow) {
      this.view.react('sad', errorCount === 1 ? 'One error left. We got this.' : `${errorCount} errors. One at a time.`);
    }
  }

  onActivity(state: ActivityState, message: string): void {
    this.push();
    const quiet = this.calmNow ? undefined : message;
    switch (state) {
      case 'celebrating': this.view.react('celebrate', quiet); break;
      case 'levelup': this.view.react('levelup', message); break;
      case 'hungry':
      case 'starving': this.view.react('hungry', quiet); break;
      case 'morning': this.view.react('wave', message); break;
      case 'thinking': if (quiet) { this.view.say(quiet); } break;
      default: break;
    }
  }

  onStateChanged(): void { this.push(); }

  onFed(message: string): void {
    this.view.react('eat', message);
    this.push();
  }

  // ─── Hats & name ──────────────────────────────────────────────────────────

  async chooseHat(): Promise<void> {
    const bear = this.companion.bearState;
    const current = effectiveHat(bear.hat, bear.stage.level, bear.prestigeLevel);
    const items = HATS.map((h) => {
      const unlocked = isHatUnlocked(h, bear.stage.level, bear.prestigeLevel);
      return {
        label: `${unlocked ? '' : '$(lock) '}${h.label}`,
        description: h.id === current ? '● wearing' : unlocked ? '' : `unlocks at ${GROWTH_STAGES[h.minStage].name}`,
        id: h.id,
        unlocked,
      };
    });
    const choice = await vscode.window.showQuickPick(items, { title: `Dress up ${this.name}`, placeHolder: 'Pick a hat' });
    if (!choice) { return; }
    if (!choice.unlocked) {
      vscode.window.showInformationMessage(`🔒 ${choice.label.replace('$(lock) ', '')} ${choice.description}. Keep coding!`);
      return;
    }
    bear.setHat(choice.id);
    this.push();
    this.view.react('hop', choice.id === 'none' ? 'Hat off!' : 'Looking sharp?');
  }

  async rename(): Promise<void> {
    const name = await vscode.window.showInputBox({
      title: 'Name your bear',
      value: this.name,
      validateInput: v => (v.trim().length === 0 ? 'Give them a name' : v.trim().length > 20 ? 'Keep it under 20 characters' : undefined),
    });
    if (!name) { return; }
    await vscode.workspace.getConfiguration('butter.pet').update('name', name.trim(), vscode.ConfigurationTarget.Global);
    this.view.react('hop', `${name.trim()}! I love it.`);
  }

  // ─── Water & stretching ───────────────────────────────────────────────────

  logWater(): void {
    if (this.pendingReminder === 'water') { this.clearReminder(); }
    const bear = this.companion.bearState;
    if (bear.today.water < HEALTH_DAILY_CAP) { bear.addHoney(HEALTH_REWARD.honey); bear.addXP(HEALTH_REWARD.xp); }
    const t = bear.bumpToday('water');
    const goal = Math.max(0, this.cfg().get<number>('pet.waterGoal', 8));
    this.push();
    const reached = goal > 0 && t.water === goal;
    this.view.react(reached ? 'celebrate' : 'drink', reached ? `💧 ${goal} glasses! Goal reached 🎉` : `💧 Glug! ${t.water}${goal ? `/${goal}` : ''} today`);
  }

  stretchNow(): void {
    this.stretchIndex++;
    this.view.react('stretch', `Stretch with ${this.name}! ${stretchTip(this.stretchIndex)}`);
    this.activeMsSinceReminder = 0;
    this.creditStretch();
  }

  private creditStretch(): void {
    if (this.pendingReminder === 'stretch') { this.clearReminder(); }
    const bear = this.companion.bearState;
    if (bear.today.stretches < HEALTH_DAILY_CAP) { bear.addHoney(HEALTH_REWARD.honey); bear.addXP(HEALTH_REWARD.xp); }
    bear.bumpToday('stretches');
    this.push();
  }

  /** Done / Snooze / Skip for the reminder that's waiting (status bar item or command). */
  async answerReminder(): Promise<void> {
    const kind = this.pendingReminder;
    if (!kind) { this.stretchNow(); return; }
    const done = kind === 'water' ? '💧 I drank water' : '🙆 I stretched';
    const pick = await vscode.window.showQuickPick(
      [done, `⏰ Snooze ${SNOOZE_MINUTES} min`, '⏭ Skip this one'],
      { title: kind === 'water' ? 'Water break' : `Stretch break: ${stretchTip(this.stretchIndex)}`, placeHolder: `+${HEALTH_REWARD.xp} XP and +${HEALTH_REWARD.honey} 🍯 for taking it` },
    );
    if (pick) { this.resolveReminder(pick === done ? 'done' : pick.startsWith('⏰') ? 'snooze' : 'skip'); }
  }

  private resolveReminder(answer: 'done' | 'snooze' | 'skip'): void {
    const kind = this.pendingReminder;
    if (!kind) { return; }
    if (answer === 'done') {
      if (kind === 'water') { this.logWater(); }
      else { this.creditStretch(); this.view.react('celebrate', `Nice stretch! +${HEALTH_REWARD.xp} XP`); }
      return;
    }
    this.clearReminder();
    if (answer === 'snooze') {
      const minutes = this.cfg().get<number>('pet.reminderMinutes', 60);
      this.activeMsSinceReminder = Math.max(0, (minutes - SNOOZE_MINUTES) * 60_000);
      this.reminderFlip = !this.reminderFlip;   // same reminder comes back next time
      this.view.say(`Okay, I'll ask again in ${SNOOZE_MINUTES} min.`);
    } else {
      this.companion.bearState.bumpToday('breaksSkipped');
      this.view.say('Skipped. Next one in a while.');
    }
  }

  private clearReminder(): void {
    this.pendingReminder = undefined;
    this.nudgeItem.hide();
  }

  snoozeReminders(): void {
    this.snoozedUntil = Date.now() + 60 * 60_000;
    this.clearReminder();
    vscode.window.showInformationMessage('🐻 Water and stretch reminders paused for 1 hour.');
  }

  // ─── Focus sessions ───────────────────────────────────────────────────────

  toggleFocus(): void {
    if (this.focusPhase === 'off') {
      this.startPhase('focus');
      this.view.react('hop', `Focus time! I'll stay quiet for ${formatDuration(this.focusTotalMs)}.`);
    } else {
      this.stopFocus();
      this.view.say('Focus stopped. Ready when you are.');
    }
  }

  private startPhase(phase: 'focus' | 'break'): void {
    const cfg = vscode.workspace.getConfiguration('butter.focus');
    const minutes = phase === 'focus' ? cfg.get<number>('minutes', 25) : cfg.get<number>('breakMinutes', 5);
    this.focusPhase = phase;
    this.focusTotalMs = Math.max(1, Math.min(180, minutes)) * 60_000;
    this.focusEndsAt = Date.now() + this.focusTotalMs;    // wall clock: survives sleep, like Snootle
    if (this.focusTimer === undefined) { this.focusTimer = setInterval(() => this.focusTick(), 1000); }
    this.focusTick();
  }

  private stopFocus(): void {
    this.focusPhase = 'off';
    if (this.focusTimer !== undefined) { clearInterval(this.focusTimer); this.focusTimer = undefined; }
    this.focusItem.hide();
    this.view.focus('off', 0, 0);
  }

  private focusTick(): void {
    if (this.focusPhase === 'off') { return; }
    const remaining = this.focusEndsAt - Date.now();
    if (remaining <= 0) { this.finishPhase(); return; }
    this.view.focus(this.focusPhase, remaining, this.focusTotalMs);
    this.focusItem.text = `${this.focusPhase === 'focus' ? '$(watch)' : '$(coffee)'} ${formatClock(remaining)}`;
    this.focusItem.tooltip = this.focusPhase === 'focus' ? 'Butter focus session. Click to stop.' : 'Break time. Click to stop.';
    this.focusItem.show();
  }

  private finishPhase(): void {
    const showMessages = this.cfg().get('companion.showMessages', true);
    if (this.focusPhase === 'focus') {
      const bear = this.companion.bearState;
      bear.addHoney(FOCUS_HONEY);
      bear.addXP(FOCUS_XP);
      bear.bumpToday('focusSessions');
      this.startPhase('break');
      this.stretchIndex++;
      this.view.react('stretch', `Focus done! Stretch with me 🙆 ${stretchTip(this.stretchIndex)}`);
      if (showMessages) {
        void vscode.window.showInformationMessage(
          `🐻 Focus session done! +${FOCUS_XP} XP, +${FOCUS_HONEY} 🍯. Take a short break.`, 'Skip break',
        ).then((a) => { if (a === 'Skip break') { this.stopFocus(); } });
      }
      this.push();
    } else {
      this.stopFocus();
      this.view.react('wave', 'Break over! Another round?');
      if (showMessages) {
        void vscode.window.showInformationMessage('🐻 Break over!', 'Start another focus').then((a) => { if (a) { this.toggleFocus(); } });
      }
    }
  }

  // ─── Health reminders (active time only, quiet during focus) ──────────────

  private checkReminder(): void {
    const minutes = this.cfg().get<number>('pet.reminderMinutes', 60);
    if (!minutes || minutes <= 0 || this.focusPhase !== 'off') { return; }
    if (Date.now() < this.snoozedUntil) { return; }
    if (!vscode.window.state.focused) { return; }               // one window reminds, not all of them
    if (this.activeMsSinceReminder < minutes * 60_000) { return; }
    if (Date.now() - this.lastActive > ACTIVE_WINDOW_MS) { return; }
    this.activeMsSinceReminder = 0;
    this.reminderFlip = !this.reminderFlip;
    const kind = this.reminderFlip ? 'water' : 'stretch';
    if (kind === 'stretch') { this.stretchIndex++; }
    this.pendingReminder = kind;

    const goal = Math.max(0, this.cfg().get<number>('pet.waterGoal', 8));
    const text = kind === 'water'
      ? waterMessage(this.companion.bearState.today.water, goal)
      : `Stretch break! ${stretchTip(this.stretchIndex)}`;

    this.nudgeItem.text = kind === 'water' ? '$(bell-dot) 💧 Water?' : '$(bell-dot) 🙆 Stretch?';
    this.nudgeItem.tooltip = `${text}\nClick: done / snooze / skip`;
    this.nudgeItem.show();

    const style = this.cfg().get<ReminderStyle>('pet.reminderStyle', 'auto');
    if (reminderChannel(style, this.view.visible) === 'bubble') {
      this.view.react(kind === 'water' ? 'drink' : 'stretch', `${text} ${kind === 'water' ? 'Tap 💧 when you do.' : 'Click me when done!'}`);
      return;
    }
    const done = kind === 'water' ? 'Drank 💧' : 'Stretched 🙆';
    void vscode.window.showInformationMessage(`🐻 ${text}`, done, `Snooze ${SNOOZE_MINUTES}m`, 'Skip').then((a) => {
      if (!a) { return; }                                         // dismissed: status bar nudge stays
      this.resolveReminder(a === done ? 'done' : a.startsWith('Snooze') ? 'snooze' : 'skip');
    });
  }

  // ─── Terminal ─────────────────────────────────────────────────────────────

  private watchTerminals(): void {
    const win = vscode.window as unknown as {
      onDidStartTerminalShellExecution?: vscode.Event<{ execution: object }>;
      onDidEndTerminalShellExecution?: vscode.Event<{ execution: object; exitCode: number | undefined }>;
    };
    if (!win.onDidStartTerminalShellExecution || !win.onDidEndTerminalShellExecution) { return; }
    this.disposables.push(
      win.onDidStartTerminalShellExecution((e) => this.terminalStarts.set(e.execution, Date.now())),
      win.onDidEndTerminalShellExecution((e) => {
        if (!this.cfg().get('pet.terminalReactions', true) || this.calmNow) { return; }
        const started = this.terminalStarts.get(e.execution);
        const r = terminalReaction(e.exitCode, started ? Date.now() - started : 0);
        if (r === 'pass') { this.view.react('celebrate', pick(['Command passed ✓', 'Green! ✓', 'That worked!'])); }
        else if (r === 'fail') { this.view.react('sad', `Exit code ${e.exitCode}. Let's look.`); }
      }),
    );
  }

  // ─── Claude Code ──────────────────────────────────────────────────────────

  private get port(): number {
    const p = this.cfg().get<number>('claude.port', DEFAULT_PORT);
    return Number.isInteger(p) && p > 1024 && p < 65536 ? p : DEFAULT_PORT;
  }

  private async startBridge(): Promise<void> {
    this.bridge.stop();
    if (!this.cfg().get<boolean>('claude.enabled', true)) { return; }
    // Only listen when hooks point at us; otherwise there is nothing to hear.
    if (!this.bridge.isInstalled(this.port)) { return; }
    try {
      await this.bridge.start(this.port);
    } catch {
      // Another VS Code window already listens on this port: that window's bear will react.
    }
  }

  async connectClaude(): Promise<void> {
    const ok = await vscode.window.showInformationMessage(
      `Connect Claude Code to ${this.name}? This adds small hooks to ~/.claude/settings.json that tell the bear what Claude is doing (a backup is saved next to it). Your own hooks are kept.`,
      { modal: true }, 'Connect',
    );
    if (ok !== 'Connect') { return; }
    try {
      const backup = this.bridge.install(this.port);
      await this.startBridge();
      this.view.react('celebrate', 'Connected! I\'ll keep an eye on Claude.');
      vscode.window.showInformationMessage(`🐻 Claude Code connected.${backup ? ` Backup: ${backup}` : ''} New Claude sessions will show up on the bear.`);
    } catch (e) {
      const msg = e instanceof UnknownShapeError ? e.message : (e as Error).message;
      vscode.window.showErrorMessage(`Couldn't connect Claude Code: ${msg}. Nothing was changed.`);
    }
  }

  async disconnectClaude(): Promise<void> {
    try {
      this.bridge.uninstall();
      this.bridge.stop();
      vscode.window.showInformationMessage('🐻 Claude Code disconnected. Butter hooks removed; your other hooks are untouched.');
    } catch (e) {
      vscode.window.showErrorMessage(`Couldn't disconnect: ${(e as Error).message}. Nothing was changed.`);
    }
  }

  private showClaudeStatus(u: ClaudeUpdate): void {
    if (!this.cfg().get<boolean>('claude.statusBar', true)) { this.claudeItem.hide(); return; }
    const it = this.claudeItem;
    it.backgroundColor = undefined;
    switch (u.state) {
      case 'needs':
        it.text = `$(bell-dot) Claude needs you`;
        it.tooltip = `${u.project}: click to open Claude's terminal`;
        it.backgroundColor = new vscode.ThemeColor('statusBarItem.warningBackground');
        it.show(); break;
      case 'thinking': case 'editing': case 'running':
        it.text = `$(loading~spin) Claude ${u.state}`;
        it.tooltip = `${u.project}: ${u.text ?? 'working'}`;
        it.show(); break;
      case 'error':
        it.text = `$(error) Claude stopped`;
        it.tooltip = u.text ?? '';
        it.backgroundColor = new vscode.ThemeColor('statusBarItem.errorBackground');
        it.show();
        setTimeout(() => it.hide(), 60_000); break;
      default: it.hide();
    }
  }

  private onClaude(u: ClaudeUpdate, _pid?: number): void {
    this.showClaudeStatus(u);
    const focused = vscode.window.state.focused;
    if (!focused || isReturnFromAway(this.lastActive, Date.now())) { this.digest.record(u); }
    if (this.needsTimer && u.state !== 'needs') { clearTimeout(this.needsTimer); this.needsTimer = undefined; }

    switch (u.state) {
      case 'done': {
        const bear = this.companion.bearState;
        bear.addXP(CLAUDE_TASK_XP);
        bear.bumpToday('claudeTasks');
        this.push();
        this.view.claude('done', this.calmNow ? undefined : u.text);
        break;
      }
      case 'needs':
        this.view.claude('needs', u.text);
        if (this.cfg().get<boolean>('claude.notify', true)) {
          if (this.needsTimer) { clearTimeout(this.needsTimer); }
          this.needsTimer = setTimeout(() => {
            this.needsTimer = undefined;
            if (vscode.window.state.focused) { return; }
            void vscode.window.showWarningMessage(`🐻 ${u.text?.replace(' Click me!', '') ?? 'Claude needs you.'}`, 'Show me')
              .then((a) => { if (a) { void this.jumpToClaude(); } });
          }, NEEDS_NOTIFY_MS);
        }
        break;
      default:
        this.view.claude(u.state, u.text);
    }
  }

  /** Brings the terminal running the Claude session that needs you to the front. */
  async jumpToClaude(): Promise<void> {
    const pid = this.bridge.lastNeeds?.pid;
    const terms = vscode.window.terminals;
    let target: vscode.Terminal | undefined;
    if (pid) {
      const shell = await parentPid(pid);
      for (const t of terms) {
        const tp = await t.processId;
        if (tp && (tp === shell || tp === pid)) { target = t; break; }
      }
    }
    target = target || terms.find(t => /claude/i.test(t.name)) || vscode.window.activeTerminal;
    if (target) { target.show(false); }
    else { vscode.window.showInformationMessage('🐻 Claude is waiting in a terminal outside VS Code.'); }
  }

  // ─── Today ────────────────────────────────────────────────────────────────

  todayLines(): string[] {
    const t = this.companion.bearState.today;
    const goal = Math.max(0, this.cfg().get<number>('pet.waterGoal', 8));
    return [
      `── Today ───────────────────────────`,
      `Saves: ${t.saves}   Errors fixed: ${t.errorsFixed}   Typing: ${t.typingMinutes} min`,
      `Focus sessions: ${t.focusSessions}   Claude tasks: ${t.claudeTasks}`,
      `Water: ${t.water}${goal ? `/${goal}` : ''} glasses   Stretches: ${t.stretches}   Breaks skipped: ${t.breaksSkipped}`,
      `Streak: 🔥 ${this.companion.bearState.streak} days`,
    ];
  }

  dispose(): void {
    this.companion.setListener(undefined);
    this.bridge.stop();
    if (this.reminderTimer !== undefined) { clearInterval(this.reminderTimer); }
    if (this.focusTimer !== undefined) { clearInterval(this.focusTimer); }
    if (this.needsTimer !== undefined) { clearTimeout(this.needsTimer); }
    this.disposables.forEach(d => d.dispose());
  }
}

function pick<T>(items: T[]): T {
  return items[Math.floor(Math.random() * items.length)];
}
