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
| `make fly` | Put it online on Fly.io. App name and region come from `fly.env` (not in git), default `funday` in `iad`, the cheapest region. One machine, stopped when nobody is connected |
| `make fly-logs`, `fly-status` | Check the Fly.io app |
| `make test` | Run the tests |

Add `PORT=4000` to use another port, and use the same one for every command.

Keep a WSL terminal open while you play, because WSL can shut down when idle. Rooms are saved, so you can carry on after a restart.

## Let teammates join

WSL is hidden from your network until you share it:

```bash
make share    # asks for Windows admin
make start    # or make deploy
```

Run `make share` again if your computer's address changes. It doesn't open the app to public Wi-Fi. If company policy blocks it, or your team is remote, put it online instead.

## Put it online for free

This runs it on an always-free cloud server with HTTPS and a free web address, so anyone can join from anywhere. Your computer doesn't need to be on.

1. **Get a free server.** Create an Oracle Cloud account and make an "Always Free" VM (Ampere A1 or E2.1.Micro) with **Ubuntu 24.04**. Google Cloud's free e2-micro, in a US region, also works. Both ask for a card to confirm who you are, but don't charge for free-tier machines. Note the server's public IP address.
2. **Open the web ports in the cloud's firewall.** Oracle: in the VM's subnet, open Security List and add ingress rules for TCP 80 and 443 from `0.0.0.0/0`. Google Cloud: tick "Allow HTTP" and "Allow HTTPS" on the VM.
3. **Get a free web address.** At duckdns.org, sign in, create a subdomain such as `funday`, and set its IP to the server's public IP. Your address is then `funday.duckdns.org`.
4. **Install it.** Connect with SSH and run:
   ```sh
   sudo apt-get update && sudo apt-get install -y git
   sudo git clone https://github.com/kamal01236/funday.git /opt/funday
   cd /opt/funday && sudo sh tools/server-setup.sh funday.duckdns.org
   ```
   If the repository is private, clone it with a GitHub access token, or copy the folder over with `scp`.
5. Open `https://funday.duckdns.org`. The first visit can take up to a minute while the certificate is issued.

To update after new changes are pushed: `cd /opt/funday && sudo git pull && sudo sh tools/server-setup.sh funday.duckdns.org`.

Requests are rate limited per address, but anyone with the address can start rooms. Share it with your team, not publicly.

## Run it on Windows

```
npm start
```

## Privacy

Players can't see each other's secrets, but whoever runs the server can, by opening `data/rooms.json` (`/var/lib/funday/rooms.json` on a cloud server).

## Working on it

Start with [CLAUDE.md](CLAUDE.md). It links to every doc: requirements, design, one sheet per game, the backlog, decisions, and the testing and playtest guides.
