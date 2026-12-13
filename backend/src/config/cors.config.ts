import { env } from './env.config.js';

export const allowedOrigins = new Set(
    env.CORS_ORIGIN.split(',')
        .map((o) => o.trim())
        .filter(Boolean)
        .map((o) => new URL(o).origin) // strips trailing slash and path
);