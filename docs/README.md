# Docs

Arranged so that any one task needs only a few short files. Read the row for your task, not the whole folder.

| Working on | Read | Skip |
|---|---|---|
| One game's rules, scoring, screens or secrets | [games/&lt;id&gt;.md](games/README.md) and `games/<id>.js` | Other games' sheets, platform docs |
| A new game | [games/README.md](games/README.md), the game's sheet (or [games/_template.md](games/_template.md)), the sheet of the game to copy | Other sheets |
| Lobby, joining, host powers, rules screen, results screen, anything every game shares | [platform/rooms.md](platform/rooms.md) | Game sheets, unless the change touches each game |
| Server, API, room state, privacy, look and feel | [platform/architecture.md](platform/architecture.md) | Game sheets |
| WSL, Fly.io, cloud VM, ads, deploys | [platform/hosting.md](platform/hosting.md) | Everything else |
| Planning, or a suggested change | [backlog.md](backlog.md), then the docs its scope names | — |
| Status, known limits | [roadmap.md](roadmap.md) | — |
| Why something is the way it is | [platform/decisions.md](platform/decisions.md) (index of every decision; game decisions are in their sheets) | — |
| Built-in content, player-facing words | [guides/content-style.md](guides/content-style.md) | — |
| Tests | [guides/testing.md](guides/testing.md) | — |
| A real playtest | [guides/playtest.md](guides/playtest.md) | — |

## Layout
```
docs/
  README.md          this map
  backlog.md         planned work: scope, status, order
  roadmap.md         done, not tested, known limits
  platform/          shared by every game
    rooms.md           room and lobby requirements (S1–S10), a game's life, shared features
    architecture.md    server, API, room state, privacy, rate limits, look
    hosting.md         WSL, Fly.io, cloud VM, ads, deploys
    decisions.md       platform decisions, and the index of all decisions
  games/             one self-contained sheet per game
    README.md          index: live and proposed games, which game to copy
    _template.md       sheet skeleton
    <id>.md            requirements, flow, scoring, secrets, settings, decisions, open items
  guides/            how to work
    content-style.md   voice and built-in content rules
    testing.md         what the tests cover
    playtest.md        running a session, and its log
```

## Keeping it this way
- Something about one game goes in that game's sheet, never in a platform doc.
- Something shared goes in a platform doc, and game sheets link to it instead of repeating it.
- Requirement and decision IDs stay unique across all files (S, G, T, E, C… per area; D-xx and B-xx are global, with the next free ID kept in [platform/decisions.md](platform/decisions.md) and [backlog.md](backlog.md)).
