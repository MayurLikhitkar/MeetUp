import type { Logger } from 'winston';
import { env } from '../config/env.config.js';
import { getHandshakeIp } from './clientIp.js';
import logger from './logger.js';
import type { AppSocket } from './socket.js';

export function socketLog(socket: AppSocket): Logger {
    return logger.child({
        socketId: socket.id,
        userId: socket.data.user?.userId ?? null,
        meetingCode: socket.data.meetingCode ?? null,
        ip: getHandshakeIp(socket.handshake),
    });
}

export function logErr(err: unknown): { err: string; stack?: string } {
    const message = err instanceof Error ? err.message : String(err);
    if (env.NODE_ENV !== 'production' && err instanceof Error && err.stack) {
        return { err: message, stack: err.stack };
    }
    return { err: message };
}
