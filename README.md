# Meta-Memory

[简体中文](./README.zh-CN.md)

A fresh agent can read the diff. Can it tell why you made that choice?

Meta-Memory is a [standalone skill](./skills/meta-memory/SKILL.md) for keeping project knowledge that would be costly to recover. A decision's rationale, a narrow exception, or a failed experiment can change what someone tries next.

## Where memory lives

The agent uses the project's designated memory folder or defaults to `.meta-memory/` at the project root. It creates the folder on the first useful write.

One Markdown note answers one recurring question. The answer and its scope come first, followed by the reason and a way to check it. The agent searches in the project's own vocabulary and revises the same note when the answer changes. You can read, edit, or move the files yourself.

Another agent with access to the same notes can pick up where you left off. Each host manages its own built-in memory separately.

To keep these notes out of Git, add `/.meta-memory/` to `.git/info/exclude` before staging them. This rule has no effect on tracked files. Asking the agent to forget something changes the current notes only. Copies in Git history and backups remain.

## Install

Place [SKILL.md](./skills/meta-memory/SKILL.md) in a `meta-memory/` folder under your agent's skills directory, or run one command from this checkout with Node.js 18 or later.

| Scope | Command |
| --- | --- |
| Codex and Pi together | `node scripts/meta-memory-install.js agents` |
| Claude Code | `node scripts/meta-memory-install.js claude` |
| All of the above | `node scripts/meta-memory-install.js --all` |
| Exact skill directory | `node scripts/meta-memory-install.js --path /path/to/project/.agents/skills/meta-memory` |

Both `codex` and `pi` alias the shared `~/.agents/skills/meta-memory/` location. Claude Code uses `~/.claude/skills/meta-memory/`. If you installed this checkout with `npm install -g .`, replace `node scripts/meta-memory-install.js` with `meta-memory-install`.

A host can find both a user and a project copy, so one location is usually enough. If the skill list looks stale after installation or an update, refresh it or restart the host.

Automatic selection depends on the host. Mention `meta-memory` in the request to select it explicitly. The installer only copies the skill. The agent needs read access to look up notes and write access to maintain them.

## Update

Identical installs are skipped. For a different version, check the destination and append `--update` to back up the previous `SKILL.md` beside it before replacement.

For a standalone Codex or Pi installation, use `--path` with its existing skill directory to update in place. If you used `--all` in 1.x, first move the old copies at `~/.codex/skills/meta-memory/` and `~/.pi/agent/skills/meta-memory/` outside the skill directories. Then run `node scripts/meta-memory-install.js --all --update`. Otherwise the host may still pick up the old skill.

Previous project notes stay where they are. To continue an older project, ask the agent to carry forward the decisions that still apply. The installer never migrates or deletes project notes.
