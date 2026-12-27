# Meta-Memory

[English](./README.md)

换一个 Agent 接手，它能读到代码，还知道你为什么这么改吗？

Meta-Memory 是一份[独立的 Skill](./skills/meta-memory/SKILL.md)。它让 Agent 留下下次仍会影响判断、却很难从项目里重新找回的信息。一次决定的原因、一条只在特定条件下成立的例外、一次代价高昂的失败，都值得记住。

## 记忆放在哪里

沿用项目指定的记忆目录，默认用项目根目录下的 `.meta-memory/`。第一次有内容值得保存时才建目录。

一个反复出现的问题用一份 Markdown 笔记回答。开头写当前结论和适用范围，后面留下原因与核实途径。下次按项目里的用词搜索，结论变了就修订原文。你也能直接阅读、修改或带走这些文件。

换用别的 Agent 时，只要它能读到同一份笔记，就能接着用。宿主自带的记忆由宿主管理。

如果不希望 Git 收录这些笔记，在首次暂存前把 `/.meta-memory/` 加到 `.git/info/exclude`。这条规则对已跟踪的文件无效。让 Agent 忘掉一条记录只会修改当前笔记，Git 历史和备份里的副本仍会保留。

## 安装

把 [SKILL.md](./skills/meta-memory/SKILL.md) 放进宿主技能目录下的 `meta-memory/`，或在本仓库根目录用 Node.js 18 及以上版本执行一条命令。

| 使用范围 | 命令 |
| --- | --- |
| Codex 和 Pi 共用 | `node scripts/meta-memory-install.js agents` |
| Claude Code | `node scripts/meta-memory-install.js claude` |
| 以上全部 | `node scripts/meta-memory-install.js --all` |
| 指定技能目录 | `node scripts/meta-memory-install.js --path /path/to/project/.agents/skills/meta-memory` |

共享位置是 `~/.agents/skills/meta-memory/`，`codex` 和 `pi` 都指向这里。Claude Code 使用 `~/.claude/skills/meta-memory/`。如已从本地用 `npm install -g .` 安装，可把表中的 `node scripts/meta-memory-install.js` 换成 `meta-memory-install`。

同一个宿主能同时发现用户目录和项目目录里的副本，通常选一个位置即可。安装或更新后，如果技能列表没变，刷新列表或重启宿主。

宿主决定是否自动选用技能。要明确调用它，可以在请求里点名 `meta-memory`。安装器只复制技能。Agent 需要读权限来查阅项目笔记，保存和更正时还需要写权限。

## 更新

相同内容会跳过。已有不同版本时，核对安装位置后在命令末尾加 `--update`。安装器会先把原来的 `SKILL.md` 备份在旁边。

如果旧版只装在 Codex 或 Pi 的专用目录，用 `--path` 指向原技能目录即可原地更新。如果之前用过 1.x 的 `--all`，请先把 `~/.codex/skills/meta-memory/` 和 `~/.pi/agent/skills/meta-memory/` 里的旧副本移到技能目录之外，再执行 `node scripts/meta-memory-install.js --all --update`。否则宿主可能继续选用旧版。

旧记忆保留在原处。需要延续旧项目时，可以让 Agent 从旧记录中提取仍然有效的决定。安装器不会迁移或删除项目笔记。
