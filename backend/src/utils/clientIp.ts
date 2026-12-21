import type { Socket } from 'socket.io';
import { env } from '../config/env.config.js';

export function getHandshakeIp(handshake: Socket['handshake']): string {
    if (env.NODE_ENV === 'production') {
        const forwarded = handshake.headers['x-forwarded-for'];
        const raw = Array.isArray(forwarded) ? forwarded.at(-1) : forwarded;
        if (raw) {
            const parts = raw
                .split(',')
                .map((part) => part.trim())
                .filter(Boolean);
            const lastHop = parts.at(-1);
            if (lastHop) return lastHop;
        }
    }
    return handshake.address;
}
