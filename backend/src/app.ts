import crypto from 'node:crypto';
import express, { type Application, type NextFunction, type Request, type Response } from 'express';
import mongoose from 'mongoose';
import { HttpStatus } from './utils/constants.js';
import cors from 'cors';
import helmet from 'helmet';
import { errorResponse, successResponse } from './utils/responseHandler.js';
import authRoutes from './routes/auth.routes.js';
import meetingRoutes from './routes/meeting.routes.js';
import cookieParser from 'cookie-parser';
import { env } from './config/env.config.js';
import { csrfProtection } from './middlewares/csrf.middleware.js';
import errorHandler from './middlewares/errorHandler.js';
import { apiLimiter } from './middlewares/rateLimit.middleware.js';
import type { Payload } from './utils/jwt.js';
import { allowedOrigins } from './config/cors.config.js';
import { optionalAuthenticate } from './middlewares/auth.middleware.js';
import requireDatabase from './middlewares/database.middleware.js';

declare global {
    namespace Express {
        interface Request {
            id?: string;
            user?: Payload;
        }
    }
}

const app: Application = express();

if (env.NODE_ENV === 'production') {
    app.set('trust proxy', env.TRUST_PROXY_HOPS);
}

app.use((req: Request, res: Response, next: NextFunction) => {
    req.id = crypto.randomUUID();
    res.setHeader('X-Request-Id', req.id);
    next();
});

app.use(helmet());
app.use(
    cors({
        origin(origin, callback) {
            if (!origin || allowedOrigins.has(origin)) {
                return callback(null, true);
            }
            return callback(null, false);
        },
        credentials: true,
        allowedHeaders: ['Content-Type', 'X-Requested-With'],
    })
);
app.use(cookieParser());
app.use(express.json({ limit: '20kb' }));
app.use(express.urlencoded({ extended: true, limit: '20kb' }));

// Liveness probe
app.get('/api/health/live', (_req: Request, res: Response) => {
    return res.status(HttpStatus.OK).json(successResponse(
        'App is alive', { status: 'alive', timestamp: new Date().toISOString() }
    ));
});

// Readiness probe
app.get('/api/health', (_req: Request, res: Response) => {
    const dbConnected = mongoose.connection.readyState === 1;
    const status = dbConnected ? HttpStatus.OK : HttpStatus.SERVICE_UNAVAILABLE;
    return res.status(status).json(
        dbConnected
            ? successResponse('App is ready', { db: true, timestamp: new Date().toISOString() })
            : errorResponse('Service unavailable', { db: false, timestamp: new Date().toISOString() })
    );
});

app.use('/api', optionalAuthenticate, apiLimiter);
app.use('/api', csrfProtection);
app.use('/api', requireDatabase);
app.use('/api/auth', authRoutes);
app.use('/api/meetings', meetingRoutes);

if (env.NODE_ENV !== 'production') {
    app.get('/', (_req: Request, res: Response) => {
        res.send(`
            <html>
                <head>
                    <title>Backend Server</title>
                </head>
                <body style="font-family: Arial; text-align: center; margin-top: 100px;">
                    <h1>🚀 Backend Server</h1>
                    <p style="color: green;">Server is running successfully!</p>
                </body>
            </html>
        `);
    });
}


// Route not found
app.use((req: Request, res: Response) => {
    return res.status(HttpStatus.NOT_FOUND).json(errorResponse(
        'Route not found', { requestId: req.id, timestamp: new Date().toISOString() }
    ));
});


// Error handler
app.use(errorHandler);


export default app;