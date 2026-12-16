import { Server } from 'socket.io';
import { allowedOrigins } from '../config/cors.config.js';

const io = new Server(server, {
    maxHttpBufferSize: 1e6, // 1MB max message size
    pingTimeout: 60000,
    pingInterval: 25000,
    cors: {
        origin: allowedOrigins,
        credentials: true,
    },
});