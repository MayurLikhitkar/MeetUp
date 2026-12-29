import mongoose, { type ConnectOptions } from 'mongoose';
import logger from '../utils/logger.js';
import { env } from './env.config.js';

// Never silently queue queries when the database is unavailable.
mongoose.set('bufferCommands', false);

// Collection creation should be managed deliberately.
// Normal MongoDB collections can still be created on first write.
mongoose.set('autoCreate', false);

const connection = mongoose.connection;

connection.on('connected', () => {
    logger.info('MongoDB connected successfully');
});

connection.on('disconnected', () => {
    logger.warn('MongoDB disconnected');
});

connection.on('reconnected', () => {
    logger.info('MongoDB reconnected successfully');
});

connection.on('error', (error) => {
    logger.error('MongoDB connection error', { error });
});

const CONNECTION_OPTIONS: ConnectOptions = {
    serverSelectionTimeoutMS: 5000,
    socketTimeoutMS: 45000,
    maxPoolSize: 10,
    retryWrites: true,
    readPreference: 'primaryPreferred',
    w: 'majority',
};

export const isDatabaseConnected = (): boolean => {
    return connection.readyState === 1;
};

/**
 * Attempts the initial MongoDB connection.
 * Initial connection failures are handled by connectDBWithRetry.
 */
const connectDB = async (): Promise<void> => {
    if (isDatabaseConnected()) {
        return;
    }

    await mongoose.connect(
        env.MONGO_URI,
        CONNECTION_OPTIONS
    );
};

/**
 * Retries initial database connection using exponential backoff.
 *
 * Once connected, Mongoose manages subsequent reconnection.
 */
export const connectDBWithRetry = async (
    shouldStop: () => boolean
): Promise<void> => {
    let delayMs = 1000;
    let attempt = 0;

    while (!shouldStop()) {
        if (isDatabaseConnected()) {
            return;
        }

        try {
            attempt += 1;

            logger.info(
                `Attempting MongoDB connection. Attempt: ${attempt}`
            );

            await connectDB();

            logger.info('MongoDB initialization completed');

            return;
        } catch (error) {
            logger.error('MongoDB connection attempt failed', {
                attempt,
                error,
            });

            await new Promise<void>((resolve) => {
                setTimeout(resolve, delayMs);
            });

            delayMs = Math.min(delayMs * 2, 30_000);
        }
    }
};

export default connectDB;