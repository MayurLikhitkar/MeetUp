# Operations

## Logging

Socket.IO events and lifecycle transitions are logged in JSON format to `logs/combined.log` (and `logs/error.log` for errors) via `winston` and `socketLog(socket)` in `backend/src/utils/socketLogger.ts`.

### Fields

Every socket log entry includes:
- `socketId`: Socket.IO connection ID.
- `userId`: Authenticated user ID, or `null` for guests.
- `meetingCode`: Active meeting code (kept on `socket.data.meetingCode`), or `null` before joining / after leaving.
- `ip`: Resolved client IP (`getHandshakeIp`).
- `event`: Event or lifecycle name (e.g., `connect`, `join-meeting`, `admit-participant`, `abandoned-meeting`).
- Moderation events (`admit-participant`, `deny-participant`, `mute-participant`, `kick-participant`) also include `targetSocketId` and `targetUserId` (never `displayName`).

### Levels

- `debug`: `connect`, `disconnect` (with `reason`), `media-state-changed`, dropped WebRTC relays (`webrtc-offer`, `webrtc-answer`, `webrtc-ice-candidate`), and accepted `chat-message` (`{ length }` only).
- `info`: `join-meeting` success (`status`, `isHost`) and same-identity eviction (`evictedSocketId`), `admit-participant`, `deny-participant`, `mute-participant`, `mute-all-participants`, `kick-participant`, `screen-share-state` start/stop, `leave-meeting`, `closeRoom`, and `abandoned-meeting` timer lifecycle.
- `warn`: `join-error` rejections (`reason`), non-host attempts on host-only events, `chat-message` / `screen-share-state` denials, rate-limit drops and strike disconnects, and IP connection cap rejections.
- `error`: Unhandled exceptions in `withSocketValidation` (serialized via `logErr`), disconnect cleanup errors, and abandoned-meeting persistence errors.

### Sensitive Data & Redaction

- **Treat logs as sensitive:** `meetingCode` is effectively a join credential for a meeting, so access to log files and log aggregators must be restricted accordingly.
- A `redact` format runs first in the logger pipeline and recursively replaces keys matching `sdp`, `candidate`, `text`, `password`, `token`, `accessToken`, `refreshToken`, `cookie`, and `authorization` (case-insensitive, up to depth 5) with `'[REDACTED]'` without mutating original objects.
- Payloads containing SDP, ICE candidates, chat message text, `displayName`, `email`, or cookies are never logged.

### Inspecting Logs with `jq`

Follow all events for a single socket connection:

```bash
cat logs/combined.log | jq 'select(.socketId=="<id>")'
```
