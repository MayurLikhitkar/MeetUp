import type http from 'node:http';
import { parseCookie } from 'cookie';
import jwt from 'jsonwebtoken';
import { Server, type DefaultEventsMap } from 'socket.io';
import { allowedOrigins } from '../config/cors.config.js';
import { ACCESS_COOKIE_NAME, verifyAccessToken, type Payload } from './jwt.js';
import logger from './logger.js';
import { registerMeetingGateway } from '../sockets/meeting.gateway.js';

export interface SocketData {
    user: Payload | null;
}

export type AppServer = Server<
    DefaultEventsMap,
    DefaultEventsMap,
    DefaultEventsMap,
    SocketData
>;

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
        pingTimeout: 60000,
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
        logger.debug('Socket connected', {
            socketId: socket.id,
            userId: socket.data.user?.userId ?? null,
        });

        socket.on('disconnect', (reason) => {
            logger.debug('Socket disconnected', {
                socketId: socket.id,
                userId: socket.data.user?.userId ?? null,
                reason,
            });
        });
    });

    registerMeetingGateway(io);

    ioInstance = io;
    return io;
}