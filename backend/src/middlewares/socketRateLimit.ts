import type { Logger } from 'winston';
import { env } from '../config/env.config.js';
import type { AppSocket } from '../utils/socket.js';
import { socketLog } from '../utils/socketLogger.js';

/**
 * Manual abuse-protection verification checks:
 * 1. 25 simultaneous connections from one IP -> first 20 succeed; 21st–25th are rejected
 *    in io.use with Error('TOO_MANY_CONNECTIONS') and a warn log; disconnecting frees slots.
 * 2. 100 rapid `media-state-changed` events -> first 60 (SOCKET_EVENTS_PER_10S) pass;
 *    subsequent events are dropped and emit { code: 'RATE_LIMITED' }.
 * 3. 400 rapid `webrtc-ice-candidate` events -> first 300 (SOCKET_ICE_EVENTS_PER_10S) pass
 *    without starving general events; excess events are dropped.
 * 4. 10 dropped events within 60s (strikes) -> logs warn and disconnects via socket.disconnect(true).
 */

const WINDOW_MS = 10_000;
const JOIN_EVENTS_PER_10S = 5;
const STRIKE_LIMIT = 10;
const STRIKE_WINDOW_MS = 60_000;

interface TokenBucket {
    tokens: number;
    capacity: number;
    refillPerMs: number;
    lastRefill: number;
}

function createBucket(capacity: number, now: number): TokenBucket {
    return {
        tokens: capacity,
        capacity,
        refillPerMs: capacity / WINDOW_MS,
        lastRefill: now,
    };
}

function consumeBucket(bucket: TokenBucket, now: number): boolean {
    const elapsed = Math.max(0, now - bucket.lastRefill);
    bucket.tokens = Math.min(bucket.capacity, bucket.tokens + elapsed * bucket.refillPerMs);
    bucket.lastRefill = now;

    if (bucket.tokens < 1) {
        return false;
    }

    bucket.tokens -= 1;
    return true;
}

export function applySocketRateLimit(socket: AppSocket, _log: Logger): void {
    const now = Date.now();
    const iceBucket = createBucket(env.SOCKET_ICE_EVENTS_PER_10S, now);
    const joinBucket = createBucket(JOIN_EVENTS_PER_10S, now);
    const generalBucket = createBucket(env.SOCKET_EVENTS_PER_10S, now);

    let strikeCount = 0;
    let strikeWindowStart = now;

    socket.use(([event, ...args], next) => {
        const currentTime = Date.now();
        const bucket =
            event === 'webrtc-ice-candidate'
                ? iceBucket
                : event === 'join-meeting'
                  ? joinBucket
                  : generalBucket;

        if (consumeBucket(bucket, currentTime)) {
            next();
            return;
        }

        const lastArg = args.at(-1);
        if (typeof lastArg === 'function') {
            (lastArg as (res: { ok: false; reason: string }) => void)({
                ok: false,
                reason: 'RATE_LIMITED',
            });
        } else {
            socket.emit('error', { code: 'RATE_LIMITED' });
        }

        if (currentTime - strikeWindowStart > STRIKE_WINDOW_MS) {
            strikeWindowStart = currentTime;
            strikeCount = 1;
        } else {
            strikeCount += 1;
        }

        if (strikeCount >= STRIKE_LIMIT) {
            socketLog(socket).warn('rate-limit: strike limit exceeded, disconnecting', {
                event,
                strikes: strikeCount,
            });
            socket.disconnect(true);
            return;
        }

        socketLog(socket).warn('rate-limit: event dropped', {
            event,
            strikes: strikeCount,
        });
    });
}
