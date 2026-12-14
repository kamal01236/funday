# Fun Day

Four team games you play in the browser: Story Gone Wrong, Secret Gift Swap, Truth or Lie, and The Excuse Awards. Start one, share the code, and everyone joins from their own phone or laptop.

## Run it in WSL

You need Node 18 or later and `make` (`sudo apt install nodejs make`).

```bash
cd /mnt/c/NAGP/funday
make start
```

Open http://localhost:3000. Run `make` on its own to see every command:

| Command | What it does |
|---|---|
| `make start` | Run until you press Ctrl+C |
| `make deploy` | Run in the background, and whenever WSL starts |
| `make stop`, `restart`, `status`, `logs` | Manage the background app |
| `make uninstall` | Remove the background app |
| `make share` / `make unshare` | Let teammates on your network join, or stop |
| `make test` | Run the tests |

Add `PORT=4000` to use another port, and use the same one for every command.

Keep a WSL terminal open while you play, because WSL can shut down when idle. Rooms are saved, so you can carry on after a restart.

## Let teammates join

WSL is hidden from your network until you share it:

```bash
make share    # asks for Windows admin
make start    # or make deploy
```

Run `make share` again if your computer's address changes. It doesn't open the app to public Wi-Fi. If company policy blocks it, or your team is remote, the app needs hosting on a server they can reach.

## Run it on Windows

```
npm start
```

## Privacy

Players can't see each other's secrets, but whoever runs the server can, by opening `data/rooms.json`.

## Working on it

Start with [CLAUDE.md](CLAUDE.md). It links to every doc: requirements, design, one sheet per game, the backlog, decisions, and the testing and playtest guides.
