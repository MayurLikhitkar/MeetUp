import type http from 'node:http';
import { parseCookie } from 'cookie';
import jwt from 'jsonwebtoken';
import { Server, type DefaultEventsMap, type Socket } from 'socket.io';
import { allowedOrigins } from '../config/cors.config.js';
import { env } from '../config/env.config.js';
import { applySocketRateLimit } from '../middlewares/socketRateLimit.js';
import { getHandshakeIp } from './clientIp.js';
import { ACCESS_COOKIE_NAME, verifyAccessToken, type Payload } from './jwt.js';
import logger from './logger.js';
import { socketLog } from './socketLogger.js';
import { registerMeetingGateway } from '../sockets/meeting.gateway.js';

export interface SocketData {
    user: Payload | null;
    meetingCode?: string;
}

export type AppServer = Server<
    DefaultEventsMap,
    DefaultEventsMap,
    DefaultEventsMap,
    SocketData
>;

export type AppSocket = Socket<
    DefaultEventsMap,
    DefaultEventsMap,
    DefaultEventsMap,
    SocketData
>;

const connectionCounts = new Map<string, number>();

export function getConnectionCounts(): ReadonlyMap<string, number> {
    return connectionCounts;
}

let ioInstance: AppServer | null = null;

export function getIO(): AppServer {
    if (!ioInstance) {
        throw new Error('Socket.IO has not been initialized. Call initSocket() first.');
    }
    return ioInstance;
}

export function initSocket(httpServer: http.Server): AppServer {
    const io: AppServer = new Server(httpServer, {
        maxHttpBufferSize: 1e6, // 1MB max message size
        pingTimeout: 20000,
        pingInterval: 25000,
        cors: {
            origin(origin, callback) {
                if (!origin || allowedOrigins.has(origin)) {
                    return callback(null, true);
                }
                return callback(null, false);
            },
            credentials: true,
        },
        allowRequest(req, callback) {
            const origin = req.headers.origin;
            if (origin && !allowedOrigins.has(origin)) {
                callback('ORIGIN_NOT_ALLOWED', false);
                return;
            }
            callback(null, true);
        },
    });

    io.use((socket, next) => {
        const origin = socket.handshake.headers.origin;
        if (origin && !allowedOrigins.has(origin)) {
            next(new Error('ORIGIN_NOT_ALLOWED'));
            return;
        }

        const ip = getHandshakeIp(socket.handshake);
        const count = connectionCounts.get(ip) ?? 0;
        if (count >= env.SOCKET_MAX_CONNECTIONS_PER_IP) {
            socketLog(socket).warn('connect: IP connection limit exceeded', {
                event: 'connect',
                ip,
                count,
            });
            next(new Error('TOO_MANY_CONNECTIONS'));
            return;
        }

        const cookieHeader = socket.handshake.headers.cookie;
        const token = cookieHeader ? parseCookie(cookieHeader)[ACCESS_COOKIE_NAME] : undefined;

        if (typeof token === 'string' && token.length > 0) {
            try {
                socket.data.user = verifyAccessToken(token);
            } catch (error) {
                if (error instanceof jwt.TokenExpiredError) {
                    // Signal expired access token so signed-in clients refresh before joining
                    next(new Error('TOKEN_EXPIRED'));
                    return;
                }
                // Treat other invalid tokens as guest; per-event handlers enforce auth where required
                socket.data.user = null;
            }
        } else {
            socket.data.user = null;
        }

        next();
    });

    io.on('connection', (socket) => {
        const ip = getHandshakeIp(socket.handshake);
        connectionCounts.set(ip, (connectionCounts.get(ip) ?? 0) + 1);
        applySocketRateLimit(socket, logger);

        socketLog(socket).debug('connect', { event: 'connect' });

        socket.on('disconnect', (reason) => {
            const remaining = (connectionCounts.get(ip) ?? 1) - 1;
            if (remaining <= 0) {
                connectionCounts.delete(ip);
            } else {
                connectionCounts.set(ip, remaining);
            }

            socketLog(socket).debug('disconnect', { event: 'disconnect', reason });
        });
    });

    registerMeetingGateway(io);

    ioInstance = io;
    return io;
}