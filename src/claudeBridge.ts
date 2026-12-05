import * as fs from 'fs';
import * as http from 'http';
import * as os from 'os';
import * as path from 'path';
import { execFile } from 'child_process';
import { addHooks, ClaudeState, ClaudeUpdate, hooksInstalled, interpret, removeHooks, UnknownShapeError } from './claudeHooks';

const MAX_BODY = 256 * 1024;

/**
 * Loopback HTTP listener for Claude Code hook events + safe installer for the hooks.
 * Rules carried over from Snootle: loopback only, browser requests (Origin header) rejected,
 * JSON only, never block Claude (we answer at once), never corrupt ~/.claude/settings.json.
 */
export class ClaudeBridge {
  private server: http.Server | undefined;
  private sessions = new Map<string, { state: ClaudeState; pid?: number; at: number }>();
  lastNeeds: { session: string; pid?: number; at: number } | undefined;

  constructor(
    private readonly onUpdate: (u: ClaudeUpdate, pid?: number) => void,
    private readonly settingsPath = path.join(os.homedir(), '.claude', 'settings.json'),
  ) {}

  start(port: number): Promise<void> {
    this.stop();
    return new Promise((resolve, reject) => {
      const srv = http.createServer((req, res) => this.handle(req, res));
      srv.on('error', reject);
      srv.listen(port, '127.0.0.1', () => { this.server = srv; resolve(); });
    });
  }

  stop(): void {
    this.server?.close();
    this.server = undefined;
  }

  get listening(): boolean { return !!this.server; }

  private handle(req: http.IncomingMessage, res: http.ServerResponse): void {
    const done = (code: number) => { res.writeHead(code, { 'Content-Type': 'application/json' }); res.end('{}'); };
    if (req.method !== 'POST' || req.url !== '/butter/claude') { return done(404); }
    if (req.headers.origin) { return done(403); }                      // web pages can't fake events
    if (!String(req.headers['content-type'] || '').startsWith('application/json')) { return done(415); }
    let size = 0;
    const chunks: Buffer[] = [];
    req.on('data', (c: Buffer) => {
      size += c.length;
      if (size > MAX_BODY) { done(413); req.destroy(); return; }
      chunks.push(c);
    });
    req.on('end', () => {
      if (size > MAX_BODY) { return; }
      done(200);                                                        // answer first: never slow Claude down
      let obj: unknown;
      try { obj = JSON.parse(Buffer.concat(chunks).toString('utf8')); } catch { return; }
      const pidHeader = Number(req.headers['x-claude-pid']);
      const pid = Number.isInteger(pidHeader) && pidHeader > 1 ? pidHeader : undefined;
      const sessionId = (obj as { session_id?: unknown })?.session_id;
      const prev = typeof sessionId === 'string' ? this.sessions.get(sessionId.slice(0, 80))?.state : undefined;
      const u = interpret(obj, prev);
      if (!u) { return; }
      if (u.state === 'idle' && (obj as { hook_event_name?: string }).hook_event_name === 'SessionEnd') {
        this.sessions.delete(u.session);
      } else {
        this.sessions.set(u.session, { state: u.state === 'done' ? 'idle' : u.state, pid, at: Date.now() });
      }
      if (u.state === 'needs') { this.lastNeeds = { session: u.session, pid, at: Date.now() }; }
      else if (this.lastNeeds?.session === u.session) { this.lastNeeds = undefined; }
      this.onUpdate(u, pid);
    });
  }

  // ─── Installer ──────────────────────────────────────────────────────────

  private realPath(): string {
    try { return fs.realpathSync(this.settingsPath); } catch { return this.settingsPath; }
  }

  private read(): { json: Record<string, unknown>; raw: string | undefined } {
    const p = this.realPath();
    if (!fs.existsSync(p)) { return { json: {}, raw: undefined }; }
    const raw = fs.readFileSync(p, 'utf8');
    if (!raw.trim()) { return { json: {}, raw }; }
    try { return { json: JSON.parse(raw), raw }; } catch {
      throw new UnknownShapeError(`${this.settingsPath} is not valid JSON; not touching it`);
    }
  }

  private write(next: Record<string, unknown>, raw: string | undefined): string | undefined {
    const p = this.realPath();
    fs.mkdirSync(path.dirname(p), { recursive: true });
    let backup: string | undefined;
    let mode = 0o600;
    if (raw !== undefined) {
      backup = `${p}.butter-backup`;
      fs.writeFileSync(backup, raw, { mode: 0o600 });
      try { mode = fs.statSync(p).mode & 0o777; } catch { /* keep default */ }
    }
    const tmp = `${p}.butter-tmp-${process.pid}`;
    fs.writeFileSync(tmp, JSON.stringify(next, null, 2) + '\n', { mode });
    fs.renameSync(tmp, p);                                              // atomic replace
    return backup;
  }

  isInstalled(port: number): boolean {
    try { return hooksInstalled(this.read().json, port); } catch { return false; }
  }

  install(port: number): string | undefined {
    const { json, raw } = this.read();
    return this.write(addHooks(json, port), raw);
  }

  uninstall(): string | undefined {
    const { json, raw } = this.read();
    if (raw === undefined) { return undefined; }
    return this.write(removeHooks(json), raw);
  }
}

/** Parent PID of a process (Claude's parent is the terminal's shell). */
export function parentPid(pid: number): Promise<number | undefined> {
  return new Promise((resolve) => {
    if (process.platform === 'win32') { resolve(undefined); return; }
    execFile('ps', ['-o', 'ppid=', '-p', String(pid)], { timeout: 1500 }, (err, out) => {
      const n = Number(String(out).trim());
      resolve(err || !Number.isInteger(n) || n <= 1 ? undefined : n);
    });
  });
}
