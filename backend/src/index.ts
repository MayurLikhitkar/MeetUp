import http from "node:http";
import { env } from './config/env.config.js';
import logger from './utils/logger.js';
import connectDB from './config/db.config.js';
import app from "./app.js";
import mongoose from "mongoose";

const server = http.createServer(app);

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

function shutdown(signal: string): void {
    if (shuttingDown) return;
    shuttingDown = true;
    logger.info(`${signal} received, shutting down gracefully`);

    server.close(async () => {
        try {
            await mongoose.connection.close();
            logger.info('HTTP server and MongoDB connection closed');
            process.exit(0);
        } catch (error) {
            logger.error('Error during shutdown', { error });
            process.exit(1);
        }
    });

    server.closeIdleConnections(); // Node 18.2+
    // When you add Socket.IO, also call io.close() here

    setTimeout(() => {
        logger.error('Forced shutdown after timeout');
        process.exit(1);
    }, 10_000).unref();
}


process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));


// Start server
try {
    await connectDB();

    server.listen(env.PORT, () => {
        logger.info(`Server running on port ${env.PORT}`);
    });
} catch (error) {
    logger.error('Failed to start server due to database connection error', { error });
    process.exit(1);
}