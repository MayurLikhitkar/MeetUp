import winston, { type transport } from 'winston';

const { combine, timestamp, printf, colorize, errors, splat, json } = winston.format;

// Colors for each level
const colors = {
    error: 'red',
    warn: 'yellow',
    info: 'cyan',
    http: 'magenta',
    debug: 'blue',
};

winston.addColors(colors);

const TIMESTAMP_FORMAT = 'YYYY-MM-DD HH:mm:ss';

const REDACTED_KEYS = new Set([
    'sdp',
    'candidate',
    'text',
    'password',
    'token',
    'accesstoken',
    'refreshtoken',
    'cookie',
    'authorization',
]);

const MAX_REDACT_DEPTH = 5;

function redactValue(value: unknown, depth = 0): unknown {
    if (value === null || typeof value !== 'object' || depth >= MAX_REDACT_DEPTH) {
        return value;
    }

    if (Array.isArray(value)) {
        return value.map((item) => redactValue(item, depth + 1));
    }

    const result: Record<string, unknown> = {};
    for (const [key, val] of Object.entries(value)) {
        if (REDACTED_KEYS.has(key.toLowerCase())) {
            result[key] = '[REDACTED]';
        } else {
            result[key] = redactValue(val, depth + 1);
        }
    }
    return result;
}

const redact = winston.format((info) => {
    for (const [key, val] of Object.entries(info)) {
        if (key === 'level' || key === 'message' || key === 'timestamp') continue;
        if (REDACTED_KEYS.has(key.toLowerCase())) {
            info[key] = '[REDACTED]';
        } else if (val !== null && typeof val === 'object') {
            info[key] = redactValue(val, 1);
        }
    }
    return info;
});

// Format for console output (development)
const consoleFormat = combine(
    winston.format((info) => {
        const { level, message, timestamp, ...meta } = info;
        if (Object.keys(meta).length) {
            info.message = `${message} ${JSON.stringify(meta, null, 2)}`;
        }
        return info;
    })(),
    colorize({ all: true }),
    printf(({ timestamp, level, message }) => `${timestamp} [${level}]: ${message}`)
);

// Log format
const fileFormat = combine(
    timestamp({ format: TIMESTAMP_FORMAT }),
    splat(),
    json()
);

const isProd = process.env.NODE_ENV === 'production';

// Transports to use based on environment
const transports: transport[] = [
    // Console transport (always enabled)
    new winston.transports.Console({
        format: isProd ? fileFormat : consoleFormat,
    }),

    ...(!isProd
        ? [
            new winston.transports.File({
                filename: 'logs/error.log',
                level: 'error',
                format: fileFormat,
                maxsize: 5 * 1024 * 1024,
                maxFiles: 5,
            }),
            new winston.transports.File({
                filename: 'logs/combined.log',
                format: fileFormat,
                maxsize: 10 * 1024 * 1024,
                maxFiles: 5,
            }),
        ] :
        []),
];


const logger = winston.createLogger({
    level: process.env.LOG_LEVEL ?? 'info',
    format: combine(
        redact(),
        errors({ stack: true }),
        timestamp({ format: TIMESTAMP_FORMAT }),
    ),
    transports,
    // Don't exit on unhandled errors
    exitOnError: false,
});

export default logger;