import 'dotenv/config';
import { z } from 'zod';
import logger from '../utils/logger.js';

// const secret = (name: string) =>
//     z.string().min(32, { error: `${name} must be at least 32 characters long` });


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

    // JWT_ACCESS_SECRET: secret('JWT_ACCESS_SECRET'),
    // JWT_REFRESH_SECRET: secret('JWT_REFRESH_SECRET'),

    JWT_REFRESH_SECRET: z
        .string()
        .min(10, { error: 'JWT_REFRESH_SECRET must be at least 10 characters long' }),

    JWT_REFRESH_EXPIRES_IN: z
        .string()
        .default('6h'),

    CORS_ORIGIN: z
        .string()
        .min(1, { error: 'CORS_ORIGIN is required' })
        .refine(
            (val) =>
                val
                    .split(',')
                    .map((s) => s.trim())
                    .filter(Boolean)
                    .every((u) => z.url().safeParse(u).success),
            { error: 'CORS_ORIGIN must be a valid URL or comma-separated list of URLs' }
        ),

    TURN_URLS: z.string().optional(),
    TURN_SECRET: z.string().min(1).optional(),
    TURN_TTL_SECONDS: z
        .string()
        .default('3600')
        .transform(Number)
        .refine((val) => Number.isInteger(val) && val > 0, {
            error: 'TURN_TTL_SECONDS must be a positive integer',
        }),

    MAX_PARTICIPANTS_PER_ROOM: z
        .string()
        .default('8')
        .transform(Number)
        .refine((val) => Number.isInteger(val) && val >= 2 && val <= 100, {
            error: 'MAX_PARTICIPANTS_PER_ROOM must be an integer between 2 and 100',
        }),

    SOCKET_MAX_CONNECTIONS_PER_IP: z
        .string()
        .default('20')
        .transform(Number)
        .refine((val) => Number.isInteger(val) && val >= 1 && val <= 1000, {
            error: 'SOCKET_MAX_CONNECTIONS_PER_IP must be an integer between 1 and 1000',
        }),

    SOCKET_EVENTS_PER_10S: z
        .string()
        .default('60')
        .transform(Number)
        .refine((val) => Number.isInteger(val) && val >= 10 && val <= 1000, {
            error: 'SOCKET_EVENTS_PER_10S must be an integer between 10 and 1000',
        }),

    SOCKET_ICE_EVENTS_PER_10S: z
        .string()
        .default('300')
        .transform(Number)
        .refine((val) => Number.isInteger(val) && val >= 50 && val <= 5000, {
            error: 'SOCKET_ICE_EVENTS_PER_10S must be an integer between 50 and 5000',
        }),
}).refine((e) => e.JWT_ACCESS_SECRET !== e.JWT_REFRESH_SECRET, {
    error: 'JWT_ACCESS_SECRET and JWT_REFRESH_SECRET must be different',
    path: ['JWT_REFRESH_SECRET'],
});

// parse() throws if validation fails — fails fast at startup
const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
    logger.error('❌ Invalid environment variables:');
    logger.error(z.treeifyError(parsed.error));
    process.exit(1);
}

export const env = parsed.data;