# Fun Day. Run `make` to see the commands. Change the port with `make start PORT=4000`.
PORT ?= 3000
HOST ?= 0.0.0.0
# `make share` saves the address teammates use here
-include .share.mk
PUBLIC_URL ?=
# Hours a room stays open before it closes (players can extend it). Change with `make start ROOM_HOURS=4`, or in fly.env.
ROOM_HOURS ?= 2
# Minutes of warning before a room closes, and hours added when someone taps "Keep playing"
ROOM_WARN_MINUTES ?= 10
ROOM_EXTEND_HOURS ?= 1

NODE    := $(shell command -v node)
UNIT    := $(HOME)/.config/systemd/user/funday.service
TUNNEL  := $(HOME)/.config/systemd/user/funday-tunnel.service
CTL     := systemctl --user
WIN_PS  := powershell.exe -NoProfile -Command
export PORT HOST PUBLIC_URL ROOM_HOURS ROOM_WARN_MINUTES ROOM_EXTEND_HOURS

.DEFAULT_GOAL := help
.PHONY: help check start test deploy stop restart status logs uninstall share unshare tunnel untunnel fly fly-logs fly-status

help: ## Show these commands
	@grep -hE '^[a-z-]+:.*##' $(firstword $(MAKEFILE_LIST)) | awk -F ':.*## ' '{printf "  make %-10s %s\n", $$1, $$2}'

check:
	@test -n "$(NODE)" || { echo "Node isn't installed. Run: sudo apt install nodejs"; exit 1; }
	@"$(NODE)" -e 'if (+process.versions.node.split(".")[0] < 18) { console.error("Fun Day needs Node 18 or later. This is " + process.version); process.exit(1) }'

start: check ## Run here until you press Ctrl+C
	@exec "$(NODE)" server.js

test: check ## Run the tests
	@"$(NODE)" --test test/

deploy: check ## Run in the background, and whenever WSL starts
	@mkdir -p "$(dir $(UNIT))"
	@printf '%s\n' '[Unit]' 'Description=Fun Day team games' '[Service]' 'WorkingDirectory=$(CURDIR)' \
	  'Environment="PORT=$(PORT)" "HOST=$(HOST)" "PUBLIC_URL=$(PUBLIC_URL)" "ROOM_HOURS=$(ROOM_HOURS)" "ROOM_WARN_MINUTES=$(ROOM_WARN_MINUTES)" "ROOM_EXTEND_HOURS=$(ROOM_EXTEND_HOURS)"' \
	  'ExecStart="$(NODE)" server.js' 'Restart=on-failure' 'RestartSec=3' '[Install]' 'WantedBy=default.target' > "$(UNIT)"
	@$(CTL) daemon-reload && $(CTL) enable -q funday && $(CTL) restart funday
	@for i in 1 2 3 4 5 6 7 8 9 10; do curl -fs "http://localhost:$(PORT)/api/games" >/dev/null && $(CTL) -q is-active funday && { echo "Fun Day is running at http://localhost:$(PORT)"; exit 0; }; sleep 1; done; \
	  echo "Fun Day didn't start. Here's the log:"; journalctl --user -u funday -n 15 --no-pager; exit 1

stop: ## Stop the background app
	@$(CTL) stop funday && echo "Stopped."

restart: ## Restart the background app after code changes
	@$(CTL) restart funday && echo "Restarted."

status: ## Is the background app running?
	@$(CTL) status funday --no-pager || true

logs: ## Follow the background app's log
	@journalctl --user -u funday -f

uninstall: ## Remove the background app (saved rooms are kept)
	@$(CTL) disable -q --now funday funday-tunnel 2>/dev/null || true
	@rm -f "$(UNIT)" "$(TUNNEL)" .share.mk && $(CTL) daemon-reload && echo "Removed."

share: ## Let teammates on your network join (asks for Windows admin)
	@ip=$$($(WIN_PS) '(Get-NetIPConfiguration | Where-Object { $$_.IPv4DefaultGateway -and $$_.NetAdapter.Status -eq "Up" } | Select-Object -First 1).IPv4Address.IPAddress' | tr -d '\r'); \
	  test -n "$$ip" || { echo "Couldn't find this computer's network address."; exit 1; }; \
	  f=$$(wslpath -w tools/wsl-share.ps1); \
	  $(WIN_PS) "\$$p = Start-Process powershell -Verb RunAs -Wait -PassThru -ArgumentList '-NoProfile -ExecutionPolicy Bypass -File \"$$f\" -Ip $$ip -Port $(PORT)'; exit \$$p.ExitCode" || { echo "Sharing wasn't turned on."; exit 1; }; \
	  echo "PUBLIC_URL := http://$$ip:$(PORT)" > .share.mk; \
	  echo "Teammates can use http://$$ip:$(PORT). Run 'make start' or 'make deploy' again so links use it."

unshare: ## Stop sharing on your network
	@f=$$(wslpath -w tools/wsl-share.ps1); \
	  $(WIN_PS) "\$$p = Start-Process powershell -Verb RunAs -Wait -PassThru -ArgumentList '-NoProfile -ExecutionPolicy Bypass -File \"$$f\" -Port $(PORT) -Off'; exit \$$p.ExitCode" || { echo "Sharing is still on."; exit 1; }; \
	  rm -f .share.mk; echo "Sharing is off. Run 'make start' or 'make deploy' again."

# A Cloudflare quick tunnel: a free https://….trycloudflare.com address, no account needed. The address changes
# every time the tunnel starts, so it doesn't start with WSL: run `make tunnel` again for a new one.
tunnel: check ## Let anyone with the link join over the internet (trycloudflare)
	@CF=$$(command -v cloudflared) || { echo "cloudflared isn't installed. See https://developers.cloudflare.com/tunnel/downloads/"; exit 1; }; \
	  mkdir -p "$(dir $(TUNNEL))"; \
	  printf '%s\n' '[Unit]' 'Description=Fun Day quick tunnel' '[Service]' \
	    "ExecStart=\"$$CF\" tunnel --no-autoupdate --url http://localhost:$(PORT)" > "$(TUNNEL)"; \
	  $(CTL) daemon-reload && $(CTL) restart funday-tunnel; \
	  id=$$($(CTL) show -p InvocationID --value funday-tunnel); url=; \
	  for i in $$(seq 1 30); do url=$$(journalctl --user _SYSTEMD_INVOCATION_ID=$$id --no-pager -o cat | grep -o 'https://[a-z0-9-]*\.trycloudflare\.com' | head -1); test -n "$$url" && break; sleep 1; done; \
	  test -n "$$url" || { echo "Cloudflare didn't give an address. Here's the log:"; journalctl --user -u funday-tunnel -n 15 --no-pager; $(CTL) stop funday-tunnel; exit 1; }; \
	  echo "PUBLIC_URL := $$url" > .share.mk; \
	  $(MAKE) --no-print-directory deploy PUBLIC_URL=$$url || exit 1; \
	  printf 'Waiting for %s to come online' "$$url"; \
	  for i in $$(seq 1 60); do curl -fs "$$url/api/games" >/dev/null && { printf '\nAnyone can join at %s\nIt stays up while WSL runs. Run "make untunnel" to close it.\n' "$$url"; exit 0; }; printf .; sleep 2; done; \
	  printf '\nThe tunnel is up but %s isn'"'"'t answering yet. Try it in a minute, or see: journalctl --user -u funday-tunnel\n' "$$url"

untunnel: ## Close the internet link
	@$(CTL) stop funday-tunnel 2>/dev/null; rm -f "$(TUNNEL)"; $(CTL) daemon-reload
	@if grep -qs trycloudflare .share.mk; then rm -f .share.mk; $(CTL) -q is-active funday && $(MAKE) --no-print-directory deploy PUBLIC_URL= >/dev/null; fi; echo "The internet link is closed."

# Fly.io: always on at https://APP.fly.dev. Needs flyctl, signed in (`fly auth login`).
# Rooms live in one server's memory, so it runs on exactly one machine that is never stopped, with a volume for rooms.json.
# Settings come from fly.env (not in git); fly.toml is written from them on every run.
-include fly.env
FLY_APP    ?= funday
FLY_REGION ?= iad
FLY        := $(or $(shell command -v fly),$(shell command -v flyctl),$(HOME)/.fly/bin/flyctl)

fly: ## Put it online on Fly.io (settings in fly.env)
	@test -x "$(FLY)" || { echo "flyctl isn't installed. Run: curl -L https://fly.io/install.sh | sh"; exit 1; }
	@"$(FLY)" auth whoami >/dev/null 2>&1 || { echo "Not signed in to Fly. Run: fly auth login"; exit 1; }
	@printf '%s\n' 'app = "$(FLY_APP)"' 'primary_region = "$(FLY_REGION)"' '' \
	  '[env]' '  PUBLIC_URL = "https://$(FLY_APP).fly.dev"' '  ROOM_HOURS = "$(ROOM_HOURS)"' '  ROOM_WARN_MINUTES = "$(ROOM_WARN_MINUTES)"' '  ROOM_EXTEND_HOURS = "$(ROOM_EXTEND_HOURS)"' '' \
	  '[http_service]' '  internal_port = 8080' '  force_https = true' '  auto_stop_machines = "stop"' \
	  '  auto_start_machines = true' '  min_machines_running = 0' '' \
	  '[http_service.concurrency]' '  type = "connections"' '  soft_limit = 150' '  hard_limit = 200' '' \
	  '[mounts]' '  source = "funday_data"' '  destination = "/data"' '' \
	  '[[vm]]' '  memory = "256mb"' '  cpu_kind = "shared"' '  cpus = 1' > fly.toml
	@"$(FLY)" status --app $(FLY_APP) >/dev/null 2>&1 || "$(FLY)" apps create $(FLY_APP)
	@"$(FLY)" volumes list --app $(FLY_APP) 2>/dev/null | grep -q funday_data || \
	  "$(FLY)" volumes create funday_data --size 1 --region $(FLY_REGION) --app $(FLY_APP) --yes
	@"$(FLY)" deploy --app $(FLY_APP) --ha=false
	@"$(FLY)" scale count 1 --app $(FLY_APP) --yes >/dev/null
	@# Cost guards: only the free shared IPs, and only the one volume
	@"$(FLY)" ips list --app $(FLY_APP) | grep -Eq 'v4.*dedicated' && echo "WARNING: a paid dedicated IPv4 is attached. Remove it with: fly ips release <address> --app $(FLY_APP)" || true
	@test $$("$(FLY)" volumes list --app $(FLY_APP) | grep -c funday_data) -le 1 || echo "WARNING: more than one volume. Each is billed. See: fly volumes list --app $(FLY_APP)"
	@echo "Fun Day is online at https://$(FLY_APP).fly.dev"

fly-logs: ## Follow the Fly.io app's log
	@"$(FLY)" logs --app $(FLY_APP)

fly-status: ## Is the Fly.io app running?
	@"$(FLY)" status --app $(FLY_APP)
