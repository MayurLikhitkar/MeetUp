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

// Transports to use based on environment
const transports: transport[] = [
    // Console transport (always enabled)
    new winston.transports.Console({
        format: consoleFormat
    }),

    // File transport for errors
    new winston.transports.File({
        // filename: path.join('logs', 'error.log'),
        filename: 'logs/error.log',
        level: 'error',
        format: fileFormat,
        maxsize: 5 * 1024 * 1024,  // 5 MB
        maxFiles: 5,
    }),

    // File transport for all logs
    new winston.transports.File({
        // filename: path.join('logs', 'combined.log'),
        filename: 'logs/combined.log',
        format: fileFormat,
        maxsize: 10 * 1024 * 1024, // 10 MB
        maxFiles: 5,
    })
];


const logger = winston.createLogger({
    level: process.env.LOG_LEVEL ?? 'info',
    format: combine(
        errors({ stack: true }),
        timestamp({ format: TIMESTAMP_FORMAT }),
    ),
    transports,
    // Don't exit on unhandled errors
    exitOnError: false,
});

export default logger;