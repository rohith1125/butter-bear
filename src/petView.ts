import * as vscode from 'vscode';

/** Messages the extension sends to the pixel bear webview. */
export type ToPet =
  | { type: 'state'; state: PetSnapshot }
  | { type: 'react'; reaction: PetReaction; message?: string }
  | { type: 'say'; message: string }
  | { type: 'focus'; remainingMs: number; totalMs: number; phase: 'focus' | 'break' | 'off' }
  | { type: 'react'; reaction: 'typing'; fast: boolean }
  | { type: 'claude'; state: string; text?: string };

export type PetReaction =
  | 'typing' | 'celebrate' | 'sad' | 'eat' | 'levelup' | 'stretch'
  | 'sleep' | 'wake' | 'hungry' | 'drink' | 'hop' | 'wave' | 'alert';

export interface PetSnapshot {
  name: string;
  stageLevel: number;
  stageName: string;
  prestige: number;
  hunger: number;
  honey: number;
  streak: number;
  hat: string;
  coat: string;
  heightPx: number;
  growth: number;
  wander: boolean;
  activity: string;
  sounds: boolean;
  water: number;
  waterGoal: number;
  calm: boolean;
  friends: { name: string; coat: string; hat: string }[];
}

/** Messages the webview sends back. */
type FromPet =
  | { type: 'ready' }
  | { type: 'petted' }
  | { type: 'jump' }
  | { type: 'command'; command: 'feed' | 'focus' | 'stats' | 'hat' | 'water' };

export class PetViewProvider implements vscode.WebviewViewProvider, vscode.Disposable {
  static readonly viewId = 'butter.bearView';

  private view: vscode.WebviewView | undefined;
  private lastState: PetSnapshot | undefined;
  private lastFocus: ToPet | undefined;
  private disposables: vscode.Disposable[] = [];
  private readonly onPettedEmitter = new vscode.EventEmitter<void>();
  readonly onPetted = this.onPettedEmitter.event;
  private readonly onJumpEmitter = new vscode.EventEmitter<void>();
  readonly onJump = this.onJumpEmitter.event;
  private lastClaude: ToPet | undefined;

  constructor(private readonly extensionUri: vscode.Uri) {}

  resolveWebviewView(view: vscode.WebviewView): void {
    this.view = view;
    const media = vscode.Uri.joinPath(this.extensionUri, 'media');
    view.webview.options = { enableScripts: true, localResourceRoots: [media] };
    view.webview.html = this.html(view.webview, media);

    this.disposables.push(
      view.webview.onDidReceiveMessage((msg: FromPet) => this.handle(msg)),
      view.onDidDispose(() => { this.view = undefined; }),
      view.onDidChangeVisibility(() => {
        if (view.visible) { this.flush(); }
      }),
    );
  }

  get visible(): boolean { return !!this.view?.visible; }

  setState(state: PetSnapshot): void {
    this.lastState = state;
    this.post({ type: 'state', state });
  }

  react(reaction: PetReaction, message?: string): void {
    this.post({ type: 'react', reaction, message });
  }

  say(message: string): void {
    this.post({ type: 'say', message });
  }

  focus(phase: 'focus' | 'break' | 'off', remainingMs: number, totalMs: number): void {
    const msg: ToPet = { type: 'focus', phase, remainingMs, totalMs };
    this.lastFocus = msg;
    this.post(msg);
  }

  typing(fast: boolean): void {
    this.post({ type: 'react', reaction: 'typing', fast });
  }

  claude(state: string, text?: string): void {
    const msg: ToPet = { type: 'claude', state, text };
    this.lastClaude = state === 'needs' || state === 'thinking' || state === 'editing' || state === 'running' ? msg : undefined;
    this.post(msg);
  }

  private flush(): void {
    if (this.lastClaude) { setTimeout(() => this.lastClaude && this.post(this.lastClaude), 300); }
    if (this.lastState) { this.post({ type: 'state', state: this.lastState }); }
    if (this.lastFocus) { this.post(this.lastFocus); }
  }

  private post(msg: ToPet): void {
    // Hidden webviews drop transient reactions on purpose: state is re-sent on show.
    if (this.view?.visible) { void this.view.webview.postMessage(msg); }
  }

  private handle(msg: FromPet): void {
    switch (msg.type) {
      case 'ready': this.flush(); break;
      case 'petted': this.onPettedEmitter.fire(); break;
      case 'jump': this.onJumpEmitter.fire(); break;
      case 'command': {
        const map = {
          feed: 'butter.feedBear',
          focus: 'butter.toggleFocus',
          stats: 'butter.bearStats',
          hat: 'butter.chooseHat',
          water: 'butter.logWater',
        } as const;
        const cmd = map[msg.command];
        if (cmd) { void vscode.commands.executeCommand(cmd); }
        break;
      }
    }
  }

  private html(webview: vscode.Webview, media: vscode.Uri): string {
    const nonce = makeNonce();
    const js = webview.asWebviewUri(vscode.Uri.joinPath(media, 'pet.js'));
    const css = webview.asWebviewUri(vscode.Uri.joinPath(media, 'pet.css'));
    return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src ${webview.cspSource}; script-src 'nonce-${nonce}';">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<link rel="stylesheet" href="${css}">
<title>Butter Bear</title>
</head>
<body>
  <div id="stage" aria-label="Butter Bear playground">
    <div id="bubble" role="status" aria-live="polite" hidden></div>
    <canvas id="pet"></canvas>
  </div>
  <div id="hud">
    <span id="label"></span>
    <span id="meters"></span>
  </div>
  <div id="focusbar" hidden><div id="focusfill"></div><span id="focustext"></span></div>
  <div id="actions">
    <button data-cmd="feed" title="Feed the bear (uses honey)">🍯 Feed</button>
    <button data-act="ball" title="Throw the ball">⚽ Play</button>
    <button data-cmd="focus" id="focusbtn" title="Start or stop a focus session">⏱ Focus</button>
    <button data-cmd="water" title="I drank a glass of water">💧</button>
    <button data-cmd="hat" title="Pick a hat">🎩</button>
  </div>
<script nonce="${nonce}" src="${js}"></script>
</body>
</html>`;
  }

  dispose(): void {
    this.onPettedEmitter.dispose();
    this.onJumpEmitter.dispose();
    this.disposables.forEach(d => d.dispose());
  }
}

function makeNonce(): string {
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
  let s = '';
  for (let i = 0; i < 32; i++) { s += chars.charAt(Math.floor(Math.random() * chars.length)); }
  return s;
}
