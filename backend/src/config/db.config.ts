import mongoose from 'mongoose';
import logger from '../utils/logger.js';
import { env } from './env.config.js';

const connectDB = async () => {
    const conn = await mongoose.connect(env.MONGO_URI, {
        serverSelectionTimeoutMS: 5000,
        socketTimeoutMS: 45000,
        maxPoolSize: 10,
        retryWrites: true,
        readPreference: 'primaryPreferred',
        w: 'majority',
    });
    logger.info(`MongoDB connected: ${conn.connection.host}`);

    mongoose.connection.on('error', (err) => {
        logger.error('MongoDB connection error after initial connect', { err });
    });

    mongoose.connection.on('disconnected', () => {
        logger.warn('MongoDB disconnected');
    });
};

export default connectDB;