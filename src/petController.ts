import * as vscode from 'vscode';
import { ActivityState, Companion, CompanionListener } from './companion';
import { GROWTH_STAGES } from './bearState';
import { PetSnapshot, PetViewProvider } from './petView';
import {
  effectiveHat, formatClock, formatDuration, HATS, isHatUnlocked, isReturnFromAway, terminalReaction,
} from './petLogic';

const TYPING_THROTTLE_MS = 800;
const REMINDER_CHECK_MS = 30_000;
const ACTIVE_WINDOW_MS = 2 * 60_000;
const FOCUS_XP = 30;
const FOCUS_HONEY = 2;

type FocusPhase = 'off' | 'focus' | 'break';

/** Glues the companion's activity and state to the pixel bear webview. */
export class PetController implements CompanionListener, vscode.Disposable {
  private disposables: vscode.Disposable[] = [];
  private lastTypingSent = 0;
  private lastActive = 0;
  private activeMsSinceReminder = 0;
  private reminderFlip = false;
  private reminderTimer: ReturnType<typeof setInterval> | undefined;

  private focusPhase: FocusPhase = 'off';
  private focusEndsAt = 0;
  private focusTotalMs = 0;
  private focusTimer: ReturnType<typeof setInterval> | undefined;
  private focusItem: vscode.StatusBarItem;

  private terminalStarts = new WeakMap<object, number>();

  constructor(private readonly companion: Companion, private readonly view: PetViewProvider) {
    this.focusItem = vscode.window.createStatusBarItem(vscode.StatusBarAlignment.Right, 99);
    this.focusItem.command = 'butter.toggleFocus';
    this.disposables.push(this.focusItem);
  }

  start(): void {
    this.companion.setListener(this);
    this.push();

    this.disposables.push(
      this.view.onPetted(() => {
        this.companion.bearState.recordPet();
        this.companion.bearState.addXP(1);
        this.push();
      }),
      vscode.workspace.onDidChangeConfiguration((e) => {
        if (e.affectsConfiguration('butter.pet')) { this.push(); }
      }),
    );

    this.reminderTimer = setInterval(() => this.checkReminder(), REMINDER_CHECK_MS);
    this.watchTerminals();
  }

  // ─── Snapshot ──────────────────────────────────────────────────────────────

  private snapshot(): PetSnapshot {
    const bear = this.companion.bearState;
    const cfg = vscode.workspace.getConfiguration('butter.pet');
    return {
      name: cfg.get<string>('name', 'Butter').trim() || 'Butter',
      stageLevel: bear.stage.level,
      stageName: bear.stage.name,
      prestige: bear.prestigeLevel,
      hunger: bear.hunger,
      honey: bear.honey,
      streak: bear.streak,
      hat: effectiveHat(bear.hat, bear.stage.level, bear.prestigeLevel),
      coat: cfg.get<string>('coat', 'honey'),
      size: cfg.get<string>('size', 'medium'),
      wander: cfg.get<boolean>('wander', true),
      activity: this.companion.activity,
    };
  }

  private push(): void {
    this.view.setState(this.snapshot());
  }

  private get name(): string { return this.snapshot().name; }

  // ─── Companion events ─────────────────────────────────────────────────────

  onType(): void {
    const now = Date.now();
    if (isReturnFromAway(this.lastActive, now)) {
      const away = formatDuration(now - this.lastActive);
      const lines = [
        `Welcome back! You were away ${away}. I kept your seat warm.`,
        `Oh hi! ${away} away. I napped the whole time.`,
        `Back after ${away}! Let's pick up where we left off.`,
      ];
      this.view.react('wave', pick(lines));
    }
    if (now - this.lastActive < ACTIVE_WINDOW_MS) {
      this.activeMsSinceReminder += Math.min(now - this.lastActive, ACTIVE_WINDOW_MS);
    }
    this.lastActive = now;

    const streak = this.companion.bearState.touchStreak();
    if (streak !== undefined && streak > 1) {
      this.view.react('hop', `🔥 ${streak}-day coding streak!`);
      this.push();
    }

    if (now - this.lastTypingSent > TYPING_THROTTLE_MS) {
      this.lastTypingSent = now;
      this.view.react('typing');
    }
  }

  onSave(errorCount: number): void {
    if (errorCount > 0) {
      const msg = errorCount === 1 ? 'One error left. We got this.' : `${errorCount} errors. One at a time.`;
      this.view.react('sad', msg);
    }
  }

  onActivity(state: ActivityState, message: string): void {
    this.push();
    switch (state) {
      case 'celebrating': this.view.react('celebrate', message); break;
      case 'levelup': this.view.react('levelup', message); break;
      case 'hungry':
      case 'starving': this.view.react('hungry', message); break;
      case 'morning': this.view.react('wave', message); break;
      case 'thinking': this.view.say(message); break;
      default: break; // coding/idle/resting are shown through the snapshot
    }
  }

  onStateChanged(): void {
    this.push();
  }

  onFed(message: string): void {
    this.view.react('eat', message);
    this.push();
  }

  // ─── Hats ─────────────────────────────────────────────────────────────────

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

  // ─── Focus sessions ───────────────────────────────────────────────────────

  toggleFocus(): void {
    if (this.focusPhase === 'off') {
      this.startPhase('focus');
      this.view.react('hop', `Focus time! I'll guard the ${formatDuration(this.focusTotalMs)}.`);
    } else {
      this.stopFocus();
      this.view.say('Focus stopped. Ready when you are.');
    }
  }

  private startPhase(phase: 'focus' | 'break'): void {
    const cfg = vscode.workspace.getConfiguration('butter.focus');
    const minutes = phase === 'focus' ? cfg.get<number>('minutes', 25) : cfg.get<number>('breakMinutes', 5);
    this.focusPhase = phase;
    this.focusTotalMs = Math.max(1, minutes) * 60_000;
    this.focusEndsAt = Date.now() + this.focusTotalMs;
    if (this.focusTimer === undefined) {
      this.focusTimer = setInterval(() => this.focusTick(), 1000);
    }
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
    const icon = this.focusPhase === 'focus' ? '$(watch)' : '$(coffee)';
    this.focusItem.text = `${icon} ${formatClock(remaining)}`;
    this.focusItem.tooltip = this.focusPhase === 'focus' ? 'Butter focus session. Click to stop.' : 'Break time. Click to stop.';
    this.focusItem.show();
  }

  private finishPhase(): void {
    const showMessages = vscode.workspace.getConfiguration('butter').get('companion.showMessages', true);
    if (this.focusPhase === 'focus') {
      const bear = this.companion.bearState;
      bear.addHoney(FOCUS_HONEY);
      bear.addXP(FOCUS_XP);
      this.startPhase('break');
      this.view.react('stretch', 'Focus done! Stand up and stretch with me 🙆');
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
        void vscode.window.showInformationMessage('🐻 Break over!', 'Start another focus').then((a) => {
          if (a) { this.toggleFocus(); }
        });
      }
    }
  }

  // ─── Health reminders ─────────────────────────────────────────────────────

  private checkReminder(): void {
    const minutes = vscode.workspace.getConfiguration('butter.pet').get<number>('reminderMinutes', 60);
    if (!minutes || minutes <= 0 || this.focusPhase === 'break') { return; }
    if (this.activeMsSinceReminder < minutes * 60_000) { return; }
    if (Date.now() - this.lastActive > ACTIVE_WINDOW_MS) { return; } // only nudge while you're here
    this.activeMsSinceReminder = 0;
    this.reminderFlip = !this.reminderFlip;
    if (this.reminderFlip) {
      this.view.react('drink', pick(['Sip some water? 💧', 'Hydration check! 💧', 'Water break, then back to it.']));
    } else {
      this.view.react('stretch', pick(['Stretch break! Roll those shoulders.', 'Look away from the screen for 20 seconds 👀', 'Stand up and stretch with me!']));
    }
  }

  // ─── Terminal ─────────────────────────────────────────────────────────────

  private watchTerminals(): void {
    // Shell integration events exist from VS Code 1.93; feature-detect for older hosts.
    const win = vscode.window as unknown as {
      onDidStartTerminalShellExecution?: vscode.Event<{ execution: object }>;
      onDidEndTerminalShellExecution?: vscode.Event<{ execution: object; exitCode: number | undefined }>;
    };
    if (!win.onDidStartTerminalShellExecution || !win.onDidEndTerminalShellExecution) { return; }
    this.disposables.push(
      win.onDidStartTerminalShellExecution((e) => this.terminalStarts.set(e.execution, Date.now())),
      win.onDidEndTerminalShellExecution((e) => {
        if (!vscode.workspace.getConfiguration('butter.pet').get('terminalReactions', true)) { return; }
        const started = this.terminalStarts.get(e.execution);
        const duration = started ? Date.now() - started : 0;
        const r = terminalReaction(e.exitCode, duration);
        if (r === 'pass') {
          this.view.react('celebrate', pick(['Command passed ✓', 'Green! ✓', 'That worked!']));
        } else if (r === 'fail') {
          this.view.react('sad', `Exit code ${e.exitCode}. Let's look.`);
        }
      }),
    );
  }

  dispose(): void {
    this.companion.setListener(undefined);
    if (this.reminderTimer !== undefined) { clearInterval(this.reminderTimer); }
    if (this.focusTimer !== undefined) { clearInterval(this.focusTimer); }
    this.disposables.forEach(d => d.dispose());
  }
}

function pick<T>(items: T[]): T {
  return items[Math.floor(Math.random() * items.length)];
}
