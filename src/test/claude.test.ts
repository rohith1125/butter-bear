import { test } from 'node:test';
import * as assert from 'node:assert/strict';
import * as fs from 'fs';
import * as http from 'http';
import * as os from 'os';
import * as path from 'path';
import {
  addHooks, AwayDigest, hookCommand, hooksInstalled, HOOK_EVENTS, interpret, projectName, removeHooks, UnknownShapeError,
} from '../claudeHooks';
import { ClaudeBridge } from '../claudeBridge';

const userHook = { matcher: 'Bash', hooks: [{ type: 'command', command: 'echo mine' }] };

test('addHooks keeps user hooks and adds one Butter hook per event', () => {
  const out = addHooks({ model: 'x', hooks: { PreToolUse: [userHook] } }, 47824) as any;
  assert.equal(out.model, 'x');
  assert.deepEqual(out.hooks.PreToolUse[0], userHook);
  for (const ev of HOOK_EVENTS) {
    const ours = out.hooks[ev].flatMap((g: any) => g.hooks).filter((h: any) => h.command.includes('/butter/claude'));
    assert.equal(ours.length, 1, ev);
  }
  assert.ok(hooksInstalled(out, 47824));
  assert.ok(!hooksInstalled(out, 50000));
});

test('addHooks is idempotent and replaces an old port', () => {
  const once = addHooks({}, 47824);
  const twice = addHooks(once, 47824);
  assert.deepEqual(twice, once);
  const moved = addHooks(once, 50001) as any;
  assert.ok(hooksInstalled(moved, 50001));
  assert.ok(!JSON.stringify(moved).includes(':47824/'));
});

test('removeHooks leaves only user hooks and drops empty hooks object', () => {
  const back = removeHooks(addHooks({ hooks: { PreToolUse: [userHook] } }, 47824)) as any;
  assert.deepEqual(back, { hooks: { PreToolUse: [userHook] } });
  assert.deepEqual(removeHooks(addHooks({ a: 1 }, 47824)), { a: 1 });
});

test('removeHooks keeps a mixed group minus our hook', () => {
  const mixed = { hooks: { Stop: [{ hooks: [{ type: 'command', command: 'echo me' }, { type: 'command', command: hookCommand(47824) }] }] } };
  assert.deepEqual(removeHooks(mixed), { hooks: { Stop: [{ hooks: [{ type: 'command', command: 'echo me' }] }] } });
});

test('unknown shapes are refused', () => {
  assert.throws(() => addHooks({ hooks: [] } as any, 1), UnknownShapeError);
  assert.throws(() => addHooks({ hooks: { Stop: {} } } as any, 1), UnknownShapeError);
  assert.throws(() => addHooks({ hooks: { Stop: [{ command: 'x' }] } } as any, 1), UnknownShapeError);
});

test('interpret maps hook events', () => {
  const s = { session_id: 's1', cwd: '/Users/me/honey-api' };
  assert.equal(interpret({ ...s, hook_event_name: 'UserPromptSubmit' })?.state, 'thinking');
  assert.equal(interpret({ ...s, hook_event_name: 'PreToolUse', tool_name: 'Edit' })?.state, 'editing');
  assert.equal(interpret({ ...s, hook_event_name: 'PreToolUse', tool_name: 'Bash' })?.state, 'running');
  assert.equal(interpret({ ...s, hook_event_name: 'Notification', notification_type: 'permission_prompt' })?.state, 'needs');
  assert.equal(interpret({ ...s, hook_event_name: 'Notification', message: 'Claude is waiting for your input' })?.state, 'idle');
  assert.equal(interpret({ ...s, hook_event_name: 'Stop' }, 'thinking')?.state, 'done');
  assert.equal(interpret({ ...s, hook_event_name: 'Stop' }, 'idle')?.state, 'idle');
  assert.match(interpret({ ...s, hook_event_name: 'StopFailure', error: 'rate_limit' })?.text ?? '', /rate limit/);
  assert.equal(interpret({ hook_event_name: 42 }), undefined);
  assert.equal(interpret(null), undefined);
});

test('projectName is short and printable', () => {
  assert.equal(projectName('/a/b/honey-api/'), 'honey-api');
  assert.equal(projectName('/x/evil‮name\n'), 'evilname');
  assert.equal(projectName(undefined), 'Claude');
  assert.equal(projectName('/x/' + 'a'.repeat(40)).length, 18);
});

test('away digest summarises per project', () => {
  const d = new AwayDigest();
  d.record({ session: 'a', project: 'api', state: 'done' });
  d.record({ session: 'a', project: 'api', state: 'done' });
  d.record({ session: 'b', project: 'web', state: 'needs' });
  d.record({ session: 'b', project: 'web', state: 'thinking' });
  assert.deepEqual(d.lines(), ['✓ api: 2 tasks done', '⏳ web: waiting for you']);
});

function post(port: number, body: string, headers: Record<string, string> = {}): Promise<number> {
  return new Promise((resolve, reject) => {
    const req = http.request({ host: '127.0.0.1', port, method: 'POST', path: '/butter/claude', headers: { 'Content-Type': 'application/json', ...headers } }, (res) => {
      res.resume(); res.on('end', () => resolve(res.statusCode ?? 0));
    });
    req.on('error', reject);
    req.end(body);
  });
}

test('bridge: real socket, rejects browsers, installs into a temp settings file safely', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'butter-'));
  const file = path.join(dir, 'settings.json');
  fs.writeFileSync(file, JSON.stringify({ hooks: { PreToolUse: [userHook] } }), { mode: 0o640 });
  const seen: string[] = [];
  const bridge = new ClaudeBridge(u => seen.push(u.state), file);

  const backup = bridge.install(47999);
  assert.ok(backup && fs.existsSync(backup));
  assert.ok(bridge.isInstalled(47999));
  assert.equal(fs.statSync(file).mode & 0o777, 0o640);
  const written = JSON.parse(fs.readFileSync(file, 'utf8'));
  assert.deepEqual(written.hooks.PreToolUse[0], userHook);

  await bridge.start(47999);
  assert.equal(await post(47999, JSON.stringify({ hook_event_name: 'UserPromptSubmit', session_id: 'z' })), 200);
  assert.equal(await post(47999, JSON.stringify({ hook_event_name: 'Stop', session_id: 'z' })), 200);
  assert.equal(await post(47999, '{}', { Origin: 'https://evil.example' }), 403);
  assert.equal(await post(47999, 'not json'), 200);
  await new Promise(r => setTimeout(r, 50));
  bridge.stop();
  assert.deepEqual(seen, ['thinking', 'done']);

  bridge.uninstall();
  assert.deepEqual(JSON.parse(fs.readFileSync(file, 'utf8')), { hooks: { PreToolUse: [userHook] } });

  fs.writeFileSync(file, '{ broken');
  assert.throws(() => bridge.install(47999), UnknownShapeError);
  assert.equal(fs.readFileSync(file, 'utf8'), '{ broken');
  fs.rmSync(dir, { recursive: true, force: true });
});
