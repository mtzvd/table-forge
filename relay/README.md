# table-forge-relay

Minimal WebSocket relay for streaming scene state from a GM to players.

- Single file, no npm dependencies.
- Bun's built-in WebSocket. Nothing else.
- Stateless: holds no data between requests; sessions don't survive
  restarts. With `Restart=always` in systemd the process keeps running
  for as long as you want.

## What it does

- `GET /health` → `ok` — for monitoring or smoke tests.
- `GET /ws/:code?role=host` — GM connection. Only one host per room;
  a second attempt with this role gets close code `4001`.
- `GET /ws/:code` (or `?role=guest`) — player connection. Any number
  per room.

Routing:

- host → all guests in the room
- guest → only the host (other guests never see it)

JSON payloads are opaque to the relay — that contract is between SPA
clients only.

## Local development

```bash
cd relay
bun run dev
# table-forge-relay listening on 127.0.0.1:8084
```

Override port/host via `PORT` and `HOST` env vars.

Quick check:

```bash
curl http://127.0.0.1:8084/health
# ok
```

The WebSocket path is exercised by the SPA itself via
`src/lib/sharing/relay.ts` — no need to test it manually.

## Deploy on a VPS with Bun + Caddy

The instructions below use `relay.example.com` as a placeholder — swap
in your own subdomain everywhere.

### 1. Upload the file

```bash
ssh user@vps "sudo mkdir -p /opt/table-forge-relay && sudo chown $USER /opt/table-forge-relay"
scp relay/server.ts user@vps:/opt/table-forge-relay/
```

### 2. systemd unit

Copy `relay/table-forge-relay.service` to
`/etc/systemd/system/table-forge-relay.service` and substitute `<user>`
with the username running the relay:

```bash
sudo cp table-forge-relay.service /etc/systemd/system/
sudo sed -i "s/<user>/$USER/g" /etc/systemd/system/table-forge-relay.service
sudo systemctl daemon-reload
sudo systemctl enable --now table-forge-relay
sudo systemctl status table-forge-relay
```

Tail the logs:

```bash
journalctl -u table-forge-relay -f
```

### 3. Caddyfile

Add the block from `relay/Caddyfile.snippet` to `/etc/caddy/Caddyfile`:

```
relay.example.com {
    reverse_proxy localhost:8084
}
```

Caddy fetches the SSL certificate over ACME on first request.

```bash
sudo systemctl reload caddy
```

### 4. DNS

A record `relay.example.com` → VPS public IP.

### 5. Verify from outside

```bash
curl https://relay.example.com/health
# ok
```

WebSocket: open `wss://relay.example.com/ws/TEST` in two browser tabs;
messages should bounce between them through the relay.

### 6. Configure the SPA

Set the relay URL in the SPA's environment so the client knows where
to connect:

```bash
# in the project root, .env (or .env.production)
VITE_RELAY_URL=wss://relay.example.com
```

The SPA rebuilds will pick this up. Without it the "Share with players"
button shows an error.

## Updating the code

Edit locally → `scp server.ts` to the server →
`sudo systemctl restart table-forge-relay`. Single file, no build step.
