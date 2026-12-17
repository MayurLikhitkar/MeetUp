# TURN Server Setup (`coturn`)

Huddle uses `coturn` with ephemeral HMAC-SHA1 credentials (`use-auth-secret`) served by `GET /api/meetings/ice-servers`.

## Minimal `turnserver.conf`

```ini
listening-port=3478
tls-listening-port=5349

realm=turn.example.com
use-auth-secret
static-auth-secret=replace-with-long-random-secret

# TLS certificates (required for turns: on port 5349)
cert=/etc/letsencrypt/live/turn.example.com/fullchain.pem
pkey=/etc/letsencrypt/live/turn.example.com/privkey.pem

fingerprint
no-cli
no-multicast-peers
```

## Docker Compose Snippet

```yaml
services:
  coturn:
    image: coturn/coturn:4.6-alpine
    restart: unless-stopped
    network_mode: host
    volumes:
      - ./turnserver.conf:/etc/coturn/turnserver.conf:ro
      - /etc/letsencrypt:/etc/letsencrypt:ro
```

## Backend Environment Variables

```env
TURN_URLS=turn:turn.example.com:3478,turns:turn.example.com:5349
TURN_SECRET=replace-with-long-random-secret
TURN_TTL_SECONDS=3600
```

If `TURN_SECRET` is unset, `GET /api/meetings/ice-servers` falls back to STUN-only (`stun:stun.l.google.com:19302`).
