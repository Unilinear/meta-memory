import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import {
  existsSync, lstatSync, mkdirSync, mkdtempSync, readFileSync, readdirSync,
  renameSync, rmSync, symlinkSync, writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const cli = fileURLToPath(new URL('../scripts/meta-memory-install.js', import.meta.url));
const source = readFileSync(new URL('../skills/meta-memory/SKILL.md', import.meta.url), 'utf8');
const previous = '---\nname: meta-memory\ndescription: Earlier copy\n---\nMy notes\n';

function workspace(t) {
  const home = mkdtempSync(join(tmpdir(), 'meta-memory-'));
  t.after(() => rmSync(home, { recursive: true, force: true }));
  const path = (...parts) => join(home, ...parts);
  const read = (...parts) => readFileSync(path(...parts), 'utf8');
  function run(args, expected = 0) {
    const result = spawnSync(process.execPath, [cli, ...args], {
      cwd: home, encoding: 'utf8', env: { ...process.env, HOME: home, USERPROFILE: home },
    });
    assert.equal(result.status, expected, result.error?.message || result.stderr || result.stdout);
  }
  return { path, read, run };
}

test('all installs one shared copy for Codex and Pi, and one for Claude', t => {
  const { path, read, run } = workspace(t);
  run(['--all']);
  for (const dir of ['.agents', '.claude']) {
    assert.equal(read(dir, 'skills/meta-memory/SKILL.md'), source);
  }
  for (const target of ['codex', 'pi', 'agents', 'claude']) run([target]);
  assert.deepEqual(readdirSync(path()).sort(), ['.agents', '.claude']);
});

test('a project-local install is repeatable and leaves adjacent files alone', t => {
  const { path, read, run } = workspace(t);
  const dir = 'my project/.agents/skills/meta-memory';
  run(['--path', dir]);
  const file = path(dir, 'SKILL.md');
  const inode = lstatSync(file).ino;
  writeFileSync(path(dir, 'custom.md'), 'mine');
  run(['--path', '~/' + dir, '--update']);
  assert.equal(read(dir, 'SKILL.md'), source);
  assert.equal(lstatSync(file).ino, inode);
  assert.equal(read(dir, 'custom.md'), 'mine');
  assert.deepEqual(readdirSync(path(dir)).sort(), ['SKILL.md', 'custom.md']);
});

test('a different version needs --update, which preserves the previous file', t => {
  const { path, read, run } = workspace(t);
  mkdirSync(path('skill'));
  writeFileSync(path('skill/SKILL.md'), previous);
  writeFileSync(path('skill/custom.md'), 'mine');
  run(['--path', 'skill'], 1);
  assert.equal(read('skill/SKILL.md'), previous);
  run(['--path', 'skill', '--update']);
  const backup = readdirSync(path('skill')).filter(name => name.endsWith('.bak'));
  assert.equal(backup.length, 1);
  assert.equal(read('skill', backup[0]), previous);
  assert.equal(read('skill/SKILL.md'), source);
  assert.equal(read('skill/custom.md'), 'mine');
});

test('a parent directory and an unrelated skill are never repurposed', t => {
  const { path, read, run } = workspace(t);
  mkdirSync(path('skills/other'), { recursive: true });
  const other = '---\nname: other\n---\nname: meta-memory\n';
  writeFileSync(path('skills/other/SKILL.md'), other);
  run(['--path', 'skills', '--update'], 1);
  run(['--path', 'skills/other', '--update'], 1);
  assert.deepEqual(readdirSync(path('skills')), ['other']);
  assert.equal(read('skills/other/SKILL.md'), other);
});

test('an update requires an unambiguous name in a complete header', t => {
  const { path, read, run } = workspace(t);
  mkdirSync(path('skill'));
  for (const draft of [
    '---\ndescription: Unfinished\n\n# Notes\nname: meta-memory\n',
    '---\nname: other\nname: meta-memory\n---\n',
  ]) {
    writeFileSync(path('skill/SKILL.md'), draft);
    run(['--path', 'skill', '--update'], 1);
    assert.equal(read('skill/SKILL.md'), draft);
    assert.deepEqual(readdirSync(path('skill')), ['SKILL.md']);
  }
});

test('a conflict at the second location prevents both installs', t => {
  const { path, run, read } = workspace(t);
  mkdirSync(path('.claude/skills/meta-memory'), { recursive: true });
  writeFileSync(path('.claude/skills/meta-memory/SKILL.md'), previous);
  run(['--all'], 1);
  assert.equal(existsSync(path('.agents')), false);
  assert.equal(read('.claude/skills/meta-memory/SKILL.md'), previous);
});

test('a legacy install can be upgraded in place without creating a duplicate', t => {
  const { path, run, read } = workspace(t);
  const dir = '.codex/skills/meta-memory';
  mkdirSync(path(dir), { recursive: true });
  writeFileSync(path(dir, 'SKILL.md'), previous);
  run(['codex', '--update'], 1);
  run(['--path', dir, '--update']);
  assert.equal(read(dir, 'SKILL.md'), source);
  assert.equal(existsSync(path('.agents')), false);
});

test('a 1.x --all upgrade waits for both redundant copies to be moved aside', t => {
  const { path, run, read } = workspace(t);
  const targets = ['.agents', '.claude', '.codex', '.pi/agent'];
  for (const dir of targets) {
    mkdirSync(path(dir, 'skills/meta-memory'), { recursive: true });
    writeFileSync(path(dir, 'skills/meta-memory/SKILL.md'), previous);
  }
  for (const dir of ['.codex', '.pi/agent']) {
    run(['--all', '--update'], 1);
    for (const dest of ['.agents', '.claude']) {
      assert.equal(read(dest, 'skills/meta-memory/SKILL.md'), previous);
      assert.deepEqual(readdirSync(path(dest, 'skills/meta-memory')), ['SKILL.md']);
    }
    renameSync(path(dir, 'skills/meta-memory'), path(dir, 'archived'));
    assert.equal(read(dir, 'archived/SKILL.md'), previous);
  }
  run(['--all', '--update']);
  for (const dest of ['.agents', '.claude']) {
    assert.equal(read(dest, 'skills/meta-memory/SKILL.md'), source);
  }
});

test('do not follow a linked skill directory or file', { skip: process.platform === 'win32' }, t => {
  const { path, run, read } = workspace(t);
  mkdirSync(path('real'));
  writeFileSync(path('original'), previous);
  symlinkSync(path('real'), path('linked'));
  run(['--path', 'linked'], 1);
  assert.deepEqual(readdirSync(path('real')), []);
  symlinkSync(path('original'), path('real/SKILL.md'));
  run(['--path', 'real', '--update'], 1);
  assert.equal(read('original'), previous);
  assert.ok(lstatSync(path('real/SKILL.md')).isSymbolicLink());
});

test('help and bad arguments never write anything', t => {
  const { path, run } = workspace(t);
  run(['--help']);
  for (const args of [[], ['bad'], ['--path'], ['--path', ''], ['--path', '--all'], ['pi', 'typo']]) {
    run(args, 1);
  }
  assert.deepEqual(readdirSync(path()), []);
});
