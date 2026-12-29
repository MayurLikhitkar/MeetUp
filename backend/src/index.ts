import http from "node:http";
import { env } from './config/env.config.js';
import logger from './utils/logger.js';
import { connectDBWithRetry } from './config/db.config.js';
import app from "./app.js";
import mongoose from "mongoose";
import { initSocket, type AppServer } from './utils/socket.js';
import { clearAbandonTimers } from './sockets/meeting.gateway.js';

const server = http.createServer(app);
let io: AppServer | undefined;

process.on('unhandledRejection', (reason) => {
    logger.error('Unhandled promise rejection', { reason });
    process.exit(1);
});

process.on('uncaughtException', (err) => {
    logger.error('Uncaught exception', { err });
    process.exit(1);
});

server.on('error', (err) => {
    logger.error('HTTP server error', { err });
    process.exit(1);
});

let shuttingDown = false;

async function shutdown(signal: string): Promise<void> {
    if (shuttingDown) return;
    shuttingDown = true;
    logger.info(`${signal} received, shutting down gracefully`);

    setTimeout(() => {
        logger.error('Forced shutdown after timeout');
        process.exit(1);
    }, 10_000).unref();

    try {
        clearAbandonTimers();
        const closeServer = io
            ? io.close()
            : new Promise<void>((resolve, reject) => {
                server.close((err) => (err ? reject(err) : resolve()));
            });

        server.closeIdleConnections(); // Node 18.2+
        await closeServer;
        await mongoose.connection.close();
        logger.info('HTTP server and MongoDB connection closed');
        process.exit(0);
    } catch (error) {
        logger.error('Error during shutdown', { error });
        process.exit(1);
    }
}


process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));


// Initialize Socket.IO independently of MongoDB availability.
io = initSocket(server);

// Start accepting HTTP connections immediately.
server.listen(env.PORT, () => {
    logger.info(`Server running on port ${env.PORT}`);
});

// Database connection runs independently.
// The readiness endpoint and database middleware
// prevent database-dependent operations until connected.
void connectDBWithRetry(() => shuttingDown);