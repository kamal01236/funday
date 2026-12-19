# Hosting and deploys

Read this to run the app in WSL, put it online, or change deploys or ads. Nothing here affects how games play.

## Running in WSL

The `Makefile` runs the app directly, or as a systemd user service with `make deploy`. `HOST`, `PORT` and `PUBLIC_URL` configure the server.

WSL's own address can't be reached from other computers. `make share` forwards the port on Windows' network address to localhost, which WSL relays, and adds a firewall rule for the local subnet only. It saves the address in `.share.mk` so copied links use it ([D-08](decisions.md#d-08-wsl-sharing-forwards-to-localhost)).

## Fly.io

`make fly` puts it on Fly.io: one machine at most (`--ha=false`, scaled to 1), built from the `Dockerfile`, which Fly stops when no one is connected and starts again on the next visit (a few seconds). Rooms are saved on a volume at `/data`.

## Running on a cloud VM

`tools/server-setup.sh <domain>` sets up a fresh Ubuntu 24.04 server, such as a free-tier Oracle Cloud or Google Cloud VM ([D-17](decisions.md#d-17-online-it-runs-on-a-free-cloud-vm-behind-caddy)):

- Node and Caddy come from Ubuntu's own packages.
- The app runs as a system service under its own `funday` user. It listens on `127.0.0.1` only, keeps rooms in `/var/lib/funday` (readable by that user only), and can't write anywhere else.
- Caddy serves the domain over HTTPS with free certificates and passes requests on to the app. Event streams go through it unbuffered.
- `TRUST_PROXY=1` tells the server to take the visitor's address from `X-Forwarded-For`.

A free subdomain (for example from DuckDNS) avoids paying for a domain. Running the script again after `git pull` updates the app.

## How long data is kept

Rooms are deleted after 7 days without a move. Set `KEEP_DAYS` to change it, for example `fly secrets set KEEP_DAYS=14` when a Secret Gift Swap has to wait longer than a week for swap day. Photos go much sooner ([architecture.md](architecture.md#photos)). On Fly.io a sleeping machine deletes what's due when it next starts.

## Visitor address

The visitor's address (`addressOf` in `limits.js`, used for rate limits and Secret Gift Swap's one person per location) is, in order: the `Fly-Client-IP` header when present (Fly.io's proxy sets it to the real visitor), else the `X-Forwarded-For` entry added by the proxy when `TRUST_PROXY=1`, else the connection's own address. On Fly.io every connection comes from Fly's proxy, so without that header all visitors looked like one address ([D-21](decisions.md#d-21-on-flyio-the-visitors-address-comes-from-fly-client-ip)).

## Ads

Set `fly secrets set ADSENSE_CLIENT=ca-pub-… ADSENSE_SLOT_LEFT=… ADSENSE_SLOT_RIGHT=…` ([D-22](decisions.md#d-22-ads-are-off-unless-configured-and-only-on-the-home-screen-of-wide-screens)). `public/ads.js` adds the rails; the server adds the meta tags, the looser policy and `/ads.txt`.

## Deploys

`.github/workflows/deploy.yml` tests and deploys every push to `main`, or by hand from the Actions tab ([D-23](decisions.md#d-23-deploys-go-through-github-actions)). Add the token from `fly tokens create deploy -a funday` as the `FLY_API_TOKEN` repository secret.
