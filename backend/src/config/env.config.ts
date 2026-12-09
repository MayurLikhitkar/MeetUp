import 'dotenv/config';
import { z } from 'zod';
import logger from '../utils/logger.js';

const envSchema = z.object({

    NODE_ENV: z
        .enum(['development', 'production', 'test'])
        .default('development'),

    PORT: z
        .string()
        .default('3001')
        .transform(Number)
        .refine((val) => !Number.isNaN(val) && val > 0 && val < 65536, {
            error: 'PORT must be a valid number between 1 and 65535',
        }),

    MONGO_URI: z.url({ error: 'MONGO_URI must be a valid URL' }),

    BCRYPT_SALT_ROUNDS: z
        .string()
        .default('12')
        .transform(Number)
        .refine((val) => !Number.isNaN(val) && val >= 4 && val <= 15, {
            error: 'BCRYPT_SALT_ROUNDS must be between 4 and 15 (bcrypt cost factor)',
        }),

    LOG_LEVEL: z
        .string()
        .default('info')
        .refine((val) => ['debug', 'info', 'warn', 'error'].includes(val), {
            error: 'LOG_LEVEL must be one of debug, info, warn, error',
        }),

    JWT_ACCESS_SECRET: z
        .string()
        .min(10, { error: 'JWT_ACCESS_SECRET must be at least 10 characters long' }),

    JWT_ACCESS_EXPIRES_IN: z
        .string()
        .default('15m'),

    JWT_REFRESH_SECRET: z
        .string()
        .min(10, { error: 'JWT_REFRESH_SECRET must be at least 10 characters long' }),

    JWT_REFRESH_EXPIRES_IN: z
        .string()
        .default('6h'),

    CORS_ORIGIN: z.url({ error: 'CORS_ORIGIN must be a valid URL' })
});

// parse() throws if validation fails — fails fast at startup
const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
    logger.error('❌ Invalid environment variables:');
    logger.error(z.treeifyError(parsed.error));
    process.exit(1);
}

export const env = parsed.data;