#!/usr/bin/env node
import {
  constants, copyFileSync, lstatSync, mkdirSync, readFileSync, readdirSync,
  renameSync, unlinkSync, writeFileSync,
} from 'node:fs';
import { homedir } from 'node:os';
import { join, resolve } from 'node:path';
import { randomUUID } from 'node:crypto';

const source = new URL('../skills/meta-memory/SKILL.md', import.meta.url);
const skill = readFileSync(source);
const home = homedir();
const shared = join(home, '.agents', 'skills', 'meta-memory');
const claude = join(home, '.claude', 'skills', 'meta-memory');
const usage = `Install the Meta-Memory SKILL.md

  meta-memory-install agents | codex | pi     ${shared}
  meta-memory-install claude                  ${claude}
  meta-memory-install --all                   Both directories
  meta-memory-install --path <directory>      Exact skill directory

Append --update to replace a different SKILL.md after saving a backup.`;

function destinations(args) {
  if (args.length === 2 && args[0] === '--path') {
    const dir = args[1];
    if (!dir.trim() || dir.startsWith('-') || /^~(?![/\\])/.test(dir)) throw Error(usage);
    return [resolve(dir.replace(/^~[/\\]/, () => home + '/'))];
  }
  if (args.length !== 1) throw Error(usage);
  switch (args[0]) {
    case 'agents':
    case 'codex':
    case 'pi': return [shared];
    case 'claude': return [claude];
    case '--all': return [shared, claude];
    default: throw Error(usage);
  }
}

const entry = path => lstatSync(path, { throwIfNoEntry: false });

// Only accept the simple frontmatter used by released copies of this skill.
function isMetaMemory(contents) {
  const [before, header, body] = contents.toString('utf8').split(/^---[ \t]*\r?$/m, 3);
  if (before !== '' || body === undefined) return false;
  const names = header.match(/^name:.*$/gm) ?? [];
  return names.length === 1 && /^name:\s+(['"]?)meta-memory\1\s*$/.test(names[0]);
}

function plan(dir, update) {
  const file = join(dir, 'SKILL.md');
  const folder = entry(dir);
  if (folder && !folder.isDirectory()) throw Error(`Expected a regular directory: ${dir}`);
  const existing = entry(file);
  if (!existing) {
    if (folder && readdirSync(dir).length) throw Error(`Choose an empty skill directory: ${dir}`);
    return { dir, file, action: 'install' };
  }
  if (!existing.isFile()) throw Error(`Expected a regular file: ${file}`);
  const current = readFileSync(file);
  if (current.equals(skill)) return { file, action: 'skip' };
  if (!isMetaMemory(current)) {
    throw Error(`Cannot identify this as Meta-Memory. Leaving it untouched: ${file}`);
  }
  if (!update) throw Error(`Different file at ${file}. Review it and append --update to back it up and replace it.`);
  return { file, action: 'update' };
}

function apply({ dir, file, action }) {
  if (action === 'skip') return console.log(`Up to date: ${file}`);
  if (action === 'install') {
    mkdirSync(dir, { recursive: true });
    writeFileSync(file, skill, { flag: 'wx' });
  } else {
    const id = randomUUID();
    const temp = `${file}.${id}.tmp`;
    const backup = `${file}.${id}.bak`;
    copyFileSync(file, backup, constants.COPYFILE_EXCL);
    console.log(`Previous copy: ${backup}`);
    writeFileSync(temp, skill, { flag: 'wx' });
    try {
      renameSync(temp, file);
    } catch (error) {
      unlinkSync(temp);
      throw error;
    }
  }
  console.log(`Installed: ${file}`);
}

function main(args) {
  if (args.length === 1 && ['-h', '--help'].includes(args[0])) return console.log(usage);
  const update = args.at(-1) === '--update';
  const dirs = destinations(update ? args.slice(0, -1) : args);
  if (dirs.includes(shared)) {
    for (const old of ['.codex', '.pi/agent']) {
      const dir = join(home, old, 'skills', 'meta-memory');
      if (entry(join(dir, 'SKILL.md'))) {
        throw Error(`Another copy exists at ${dir}. Move legacy copies outside skill directories before using the shared location. For a standalone copy, use --path "${dir}" --update.`);
      }
    }
  }
  // Check every destination before changing any of them.
  dirs.map(dir => plan(dir, update)).forEach(apply);
}

try {
  main(process.argv.slice(2));
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
