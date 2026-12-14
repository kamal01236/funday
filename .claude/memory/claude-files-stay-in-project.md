---
name: claude-files-stay-in-project
description: Save all .claude files (settings, skills, agents, memory) inside the project folder, never in the user-level ~/.claude
metadata:
  type: feedback
---

Keep every Claude file for Fun Day in `c:\NAGP\funday\.claude\`, including memory, which goes in `.claude/memory/` here and not in `~/.claude/projects/...`.

**Why:** the owner asked for .claude files "in the current directory only" (2026-12-14). Their other projects in c:\NAGP also keep memory in `<project>/.claude/memory/`.

**How to apply:** new skills go in `.claude/skills/`, agents in `.claude/agents/`, and memories here with a line in [MEMORY.md](MEMORY.md). Personal, uncommitted settings go in `.claude/settings.local.json`, which is gitignored.
