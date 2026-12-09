import express, { type Application, type NextFunction, type Request, type Response } from 'express';
import { HttpStatus } from './utils/constants.js';
import logger from './utils/logger.js';
import cors from 'cors';
import helmet from 'helmet';
import { errorResponse, successResponse } from './utils/responseHandler.js';
import authRoutes from './routes/auth.routes.js';
import meetingRoutes from './routes/meeting.routes.js';
import cookieParser from 'cookie-parser';
import { env } from './config/env.config.js';

const app: Application = express();


app.use(helmet());
app.use(cors({ origin: env.CORS_ORIGIN, credentials: true }));
app.use(cookieParser());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));


app.use('/api/auth', authRoutes);
app.use('/api/meetings', meetingRoutes);


// Health check
app.get('/api/health', (_req: Request, res: Response) => {
    return res.status(HttpStatus.OK).json(successResponse(
        'App is running', { status: "Active", timestamp: new Date().toISOString() }
    ));
});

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


// Route not found
app.use((_req: Request, res: Response) => {
    return res.status(HttpStatus.NOT_FOUND).json(errorResponse(
        'Route not found', { timestamp: new Date().toISOString() }
    ));
});


// Error handler
app.use((err: Error, _req: Request, res: Response, _next: NextFunction) => {
    logger.error(err);
    return res.status(HttpStatus.INTERNAL_SERVER_ERROR).json(errorResponse(
        'Internal server error', { timestamp: new Date().toISOString() }
    ));
});


export default app;