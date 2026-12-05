// Claude Code awareness, ported from Snootle (AgentTracker + HookInstaller), minus approvals.
// Pure logic only (no vscode import) so it can be unit tested.
//
// Butter installs one command hook per event that POSTs the hook JSON to a loopback port:
//   curl -s -m 1 -X POST -H 'Content-Type: application/json' -H "X-Claude-PID: $PPID" \
//        --data-binary @- http://127.0.0.1:<port>/butter/claude >/dev/null 2>&1 || true
// It never touches hooks it did not write, and refuses to edit settings it cannot understand.

export const HOOK_EVENTS = [
  'SessionStart', 'UserPromptSubmit', 'PreToolUse', 'PostToolUse', 'PostToolUseFailure',
  'Notification', 'Stop', 'StopFailure', 'SessionEnd',
] as const;

export const DEFAULT_PORT = 47824; // Snootle uses 47823; both can be connected at once.
const MARKER = '/butter/claude';

export function hookCommand(port: number): string {
  return `curl -s -m 1 -X POST -H 'Content-Type: application/json' -H "X-Claude-PID: $PPID" --data-binary @- http://127.0.0.1:${port}${MARKER} >/dev/null 2>&1 || true`;
}

export function isButterHook(h: unknown): boolean {
  return !!h && typeof h === 'object' && typeof (h as { command?: unknown }).command === 'string'
    && ((h as { command: string }).command).includes(MARKER);
}

type Json = Record<string, unknown>;

export class UnknownShapeError extends Error {}

function checkShape(settings: Json): Json {
  if (settings === null || typeof settings !== 'object' || Array.isArray(settings)) {
    throw new UnknownShapeError('settings.json is not a JSON object');
  }
  const hooks = settings.hooks;
  if (hooks === undefined) { return {}; }
  if (hooks === null || typeof hooks !== 'object' || Array.isArray(hooks)) {
    throw new UnknownShapeError('"hooks" is not an object');
  }
  for (const [event, groups] of Object.entries(hooks as Json)) {
    if (!Array.isArray(groups)) { throw new UnknownShapeError(`hooks.${event} is not a list`); }
    for (const g of groups) {
      if (!g || typeof g !== 'object' || !Array.isArray((g as Json).hooks)) {
        throw new UnknownShapeError(`hooks.${event} has an entry without a "hooks" list`);
      }
    }
  }
  return hooks as Json;
}

/** Copy of `settings` without any Butter hook; groups left empty by that are dropped. */
export function removeHooks(settings: Json): Json {
  const hooks = checkShape(settings);
  const out: Json = {};
  for (const [event, groups] of Object.entries(hooks)) {
    const kept = (groups as Json[])
      .map(g => ({ ...g, hooks: (g.hooks as unknown[]).filter(h => !isButterHook(h)) }))
      .filter((g, i) => (g.hooks as unknown[]).length > 0 || ((groups as Json[])[i].hooks as unknown[]).length === 0);
    if (kept.length) { out[event] = kept; }
  }
  const next: Json = { ...settings };
  if (Object.keys(out).length) { next.hooks = out; } else { delete next.hooks; }
  return next;
}

/** Copy of `settings` with exactly one up-to-date Butter hook per event; user hooks kept as-is. */
export function addHooks(settings: Json, port: number): Json {
  const base = removeHooks(settings);
  const hooks: Json = { ...((base.hooks as Json) || {}) };
  for (const event of HOOK_EVENTS) {
    const groups = Array.isArray(hooks[event]) ? [...(hooks[event] as unknown[])] : [];
    groups.push({ hooks: [{ type: 'command', command: hookCommand(port), timeout: 2 }] });
    hooks[event] = groups;
  }
  return { ...base, hooks };
}

/** Whether Butter hooks are installed for every event on `port`. */
export function hooksInstalled(settings: Json, port: number): boolean {
  let hooks: Json;
  try { hooks = checkShape(settings); } catch { return false; }
  return HOOK_EVENTS.every(ev => Array.isArray(hooks[ev]) && (hooks[ev] as Json[]).some(g =>
    (g.hooks as Json[]).some(h => isButterHook(h) && (h.command as string) === hookCommand(port))));
}

// ─── Events → what the bear shows ──────────────────────────────────────────

export type ClaudeState = 'thinking' | 'editing' | 'running' | 'done' | 'error' | 'needs' | 'idle';

export interface ClaudeUpdate {
  session: string;
  project: string;
  state: ClaudeState;
  text?: string;
}

/** Short, single-line, printable project name (hook payloads are untrusted). */
export function projectName(cwd: unknown): string {
  if (typeof cwd !== 'string' || !cwd) { return 'Claude'; }
  const last = cwd.split(/[\\/]/).filter(Boolean).pop() || '';
  const clean = last.replace(/[\u0000-\u001f\u007f-\u009f​-‏‪-‮⁦-⁩]/g, '').trim();
  if (!clean) { return 'Claude'; }
  return clean.length > 18 ? clean.slice(0, 17) + '…' : clean;
}

function toolLabel(tool: unknown): { state: ClaudeState; text: string } {
  switch (tool) {
    case 'Edit': case 'MultiEdit': case 'Write': case 'NotebookEdit': return { state: 'editing', text: 'Claude is editing…' };
    case 'Bash': return { state: 'running', text: 'Claude is running a command…' };
    case 'Read': case 'Grep': case 'Glob': case 'LS': return { state: 'thinking', text: 'Claude is reading code…' };
    case 'WebFetch': case 'WebSearch': return { state: 'thinking', text: 'Claude is searching the web…' };
    case 'Task': case 'Agent': return { state: 'thinking', text: 'Claude sent a helper…' };
    default: return { state: 'thinking', text: 'Claude is working…' };
  }
}

function failureText(err: unknown): string {
  const e = typeof err === 'string' ? err.toLowerCase() : '';
  if (e.includes('rate')) { return 'hit a rate limit'; }
  if (e.includes('overload')) { return 'is overloaded, try again soon'; }
  if (e.includes('auth') || e.includes('login')) { return 'needs you to log in'; }
  if (e.includes('billing') || e.includes('credit')) { return 'has a billing problem'; }
  return 'stopped with an error';
}

/**
 * Maps one hook JSON payload to a bear update, or undefined to ignore it.
 * `prev` is the session's previous state, used to tell a real finish from an idle Stop.
 */
export function interpret(obj: unknown, prev?: ClaudeState): ClaudeUpdate | undefined {
  if (!obj || typeof obj !== 'object') { return undefined; }
  const o = obj as Json;
  const event = o.hook_event_name;
  if (typeof event !== 'string') { return undefined; }
  const session = typeof o.session_id === 'string' ? o.session_id.slice(0, 80) : 'default';
  const project = projectName(o.cwd);
  const base = { session, project };
  switch (event) {
    case 'SessionStart': return { ...base, state: 'idle' };
    case 'UserPromptSubmit': return { ...base, state: 'thinking', text: 'Claude is thinking…' };
    case 'PostToolUse': case 'PostToolUseFailure': case 'SubagentStop': case 'PreCompact':
      return { ...base, state: 'thinking' };
    case 'PreToolUse': return { ...base, ...toolLabel(o.tool_name) };
    case 'Notification': case 'PermissionRequest': {
      const msg = typeof o.message === 'string' ? o.message.toLowerCase() : '';
      const kind = typeof o.notification_type === 'string' ? o.notification_type : '';
      if (event === 'PermissionRequest' || kind === 'permission_prompt' || msg.includes('permission')) {
        return { ...base, state: 'needs', text: `Claude needs your OK (${project}). Click me!` };
      }
      if (kind === 'idle_prompt' || msg.includes('waiting for your input')) { return { ...base, state: 'idle' }; }
      return { ...base, state: 'needs', text: `Claude needs you (${project}). Click me!` };
    }
    case 'Stop':
      if (!prev || prev === 'idle' || prev === 'done') { return { ...base, state: 'idle' }; }
      return { ...base, state: 'done', text: `Claude finished ✓ ${project}` };
    case 'StopFailure': return { ...base, state: 'error', text: `Claude ${failureText(o.error)} (${project})` };
    case 'SessionEnd': return { ...base, state: 'idle' };
    default: return undefined;
  }
}

/** While-you-were-away digest lines, Snootle style. */
export class AwayDigest {
  private entries = new Map<string, { done: number; failure?: string; needs: boolean }>();
  record(u: ClaudeUpdate): void {
    if (u.state !== 'done' && u.state !== 'error' && u.state !== 'needs') { return; }
    const e = this.entries.get(u.project) || { done: 0, needs: false };
    if (u.state === 'done') { e.done++; e.failure = undefined; }
    if (u.state === 'error') { e.failure = u.text; }
    if (u.state === 'needs') { e.needs = true; }
    this.entries.set(u.project, e);
  }
  get empty(): boolean { return this.entries.size === 0; }
  lines(): string[] {
    const out: string[] = [];
    for (const [p, e] of this.entries) {
      if (e.failure) { out.push(`✗ ${p}: failed`); }
      else if (e.done) { out.push(`✓ ${p}: ${e.done} task${e.done > 1 ? 's' : ''} done`); }
      if (e.needs) { out.push(`⏳ ${p}: waiting for you`); }
    }
    return out.slice(0, 4);
  }
  clear(): void { this.entries.clear(); }
}
