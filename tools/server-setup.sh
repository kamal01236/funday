#!/bin/sh
# Puts Fun Day on the internet from a fresh Ubuntu 24.04 cloud server, such as an Oracle Cloud or Google Cloud
# free-tier VM. Run it from the app's folder, ideally /opt/funday:  sudo sh tools/server-setup.sh funday.duckdns.org
# It installs Node and Caddy from Ubuntu, runs the app as its own user on localhost only, and puts Caddy in front
# for HTTPS (free Let's Encrypt certificates, renewed automatically). Run it again after `git pull` to update.
set -eu

DOMAIN=${1:-}
PORT=${PORT:-3000}
ROOM_HOURS=${ROOM_HOURS:-2} # how long a room stays open; players can extend it
ROOM_WARN_MINUTES=${ROOM_WARN_MINUTES:-10} # warning before it closes
ROOM_EXTEND_HOURS=${ROOM_EXTEND_HOURS:-1} # added by "Keep playing"
APP=$(cd "$(dirname "$0")/.." && pwd)
DATA=/var/lib/funday

say() { printf '\n== %s\n' "$*"; }
die() { printf '\n%s\n' "$*" >&2; exit 1; }

[ "$(id -u)" = 0 ] || die "Run it with sudo: sudo sh tools/server-setup.sh your-name.duckdns.org"
[ -n "$DOMAIN" ] || die "Give the web address, for example: sudo sh tools/server-setup.sh funday.duckdns.org"
printf '%s' "$DOMAIN" | grep -Eq '^[A-Za-z0-9.-]+\.[A-Za-z]{2,}$' || die "\"$DOMAIN\" isn't a web address like funday.duckdns.org"
[ -f "$APP/server.js" ] || die "Run it from the Fun Day folder."
case "$APP" in /home/* | /root/*) die "The app's service can't see home folders. Put the app in /opt/funday: sudo git clone <repo> /opt/funday" ;; esac

say "Installing Node and Caddy"
export DEBIAN_FRONTEND=noninteractive
apt-get update -q
apt-get install -y -q nodejs caddy curl
NODE=$(command -v node)
"$NODE" -e 'process.exit(+process.versions.node.split(".")[0] >= 18 ? 0 : 1)' \
  || die "Fun Day needs Node 18 or later, and this Ubuntu has $("$NODE" -v). Use an Ubuntu 24.04 server."

say "Creating the funday user and data folder"
id funday >/dev/null 2>&1 || useradd --system --home-dir "$DATA" --shell /usr/sbin/nologin funday
mkdir -p "$DATA" && chown funday:funday "$DATA" && chmod 700 "$DATA"
su -s /bin/sh funday -c "test -r '$APP/server.js'" \
  || die "The funday user can't read $APP. Put the app in /opt/funday: sudo git clone <repo> /opt/funday"

say "Running the app as a service"
cat > /etc/systemd/system/funday.service <<EOF
[Unit]
Description=Fun Day team games
After=network.target

[Service]
User=funday
WorkingDirectory=$APP
Environment=PORT=$PORT HOST=127.0.0.1 DATA_DIR=$DATA PUBLIC_URL=https://$DOMAIN TRUST_PROXY=1 ROOM_HOURS=$ROOM_HOURS ROOM_WARN_MINUTES=$ROOM_WARN_MINUTES ROOM_EXTEND_HOURS=$ROOM_EXTEND_HOURS
ExecStart=$NODE server.js
Restart=always
RestartSec=3
NoNewPrivileges=true
ProtectSystem=strict
ProtectHome=true
PrivateTmp=true
ReadWritePaths=$DATA

[Install]
WantedBy=multi-user.target
EOF
systemctl daemon-reload
systemctl enable -q funday
systemctl restart funday
ok=
for i in 1 2 3 4 5 6 7 8 9 10; do curl -fs "http://127.0.0.1:$PORT/api/games" >/dev/null && { ok=1; break; }; sleep 1; done
[ -n "$ok" ] || { journalctl -u funday -n 20 --no-pager; die "The app didn't start. The log is above."; }

say "Setting up HTTPS with Caddy"
cat > /etc/caddy/Caddyfile <<EOF
$DOMAIN {
	reverse_proxy 127.0.0.1:$PORT
}
EOF
systemctl enable -q caddy
systemctl restart caddy

# Oracle's Ubuntu images block every port but SSH in iptables, as well as in the cloud's own firewall.
if command -v netfilter-persistent >/dev/null 2>&1; then
  say "Opening ports 80 and 443 in this server's firewall"
  for p in 80 443; do
    iptables -C INPUT -p tcp --dport "$p" -j ACCEPT 2>/dev/null || iptables -I INPUT 1 -p tcp --dport "$p" -j ACCEPT
  done
  netfilter-persistent save >/dev/null
fi
if command -v ufw >/dev/null 2>&1 && ufw status | grep -q 'Status: active'; then
  ufw allow 80/tcp >/dev/null && ufw allow 443/tcp >/dev/null
fi

say "Done"
cat <<EOF
Fun Day is running. Once $DOMAIN points at this server's public address, and ports 80 and 443 are open in the
cloud provider's firewall, teammates can play at:

  https://$DOMAIN

The first visit can take up to a minute while Caddy gets the certificate. If it doesn't load:
  journalctl -u caddy -n 30 --no-pager     (certificate problems)
  journalctl -u funday -n 30 --no-pager    (app problems)

To update later:  cd $APP && sudo git pull && sudo sh tools/server-setup.sh $DOMAIN
EOF
