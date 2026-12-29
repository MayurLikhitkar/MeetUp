import type { NextFunction, Request, Response } from "express";
import logger from "../utils/logger.js";
import { HttpStatus } from "../utils/constants.js";
import { errorResponse } from "../utils/responseHandler.js";
import mongoose from "mongoose";

interface ResolvedError {
    status: number;
    message: string;
    code: string;
}

const MONGO_UNAVAILABLE_ERRORS = new Set([
    'MongoServerSelectionError',
    'MongoNetworkError',
    'MongoNotConnectedError',
    'MongoTopologyClosedError',
    'MongoPoolClearedError',
]);

const isDatabaseUnavailableError = (error: unknown): boolean => {
    if (mongoose.connection.readyState !== 1) {
        return true;
    }

    if (typeof error !== 'object' || error === null) {
        return false;
    }

    const candidate = error as {
        name?: unknown;
        message?: unknown;
    };

    if (
        typeof candidate.name === 'string' &&
        MONGO_UNAVAILABLE_ERRORS.has(candidate.name)
    ) {
        return true;
    }

    return (
        typeof candidate.message === 'string' &&
        /buffering timed out/i.test(candidate.message)
    );
};

const resolveError = (err: unknown): ResolvedError => {
    if (isDatabaseUnavailableError(err)) {
        return {
            status: HttpStatus.SERVICE_UNAVAILABLE,
            message: 'Database is temporarily unavailable',
            code: 'DATABASE_UNAVAILABLE',
        };
    }
    if (err instanceof mongoose.Error.ValidationError) {
        return { status: 400, message: 'Validation failed', code: 'VALIDATION_ERROR' };
    }
    if (err instanceof mongoose.Error.CastError) {
        return { status: 400, message: 'Invalid identifier', code: 'INVALID_ID' };
    }
    // body-parser (express.json / urlencoded) errors carry a `type`
    const type = typeof err === 'object' && err !== null ? (err as { type?: unknown }).type : undefined;
    if (type === 'entity.parse.failed') {
        return { status: 400, message: 'Malformed JSON body', code: 'INVALID_JSON' };
    }
    if (type === 'entity.too.large') {
        return { status: 413, message: 'Request body too large', code: 'PAYLOAD_TOO_LARGE' };
    }
    return { status: HttpStatus.INTERNAL_SERVER_ERROR, message: 'Internal server error', code: 'INTERNAL_ERROR' };
};

const errorHandler = (err: unknown, req: Request, res: Response, next: NextFunction) => {

    if (res.headersSent) {
        next(err); // let Express close the connection
        return;
    }

    const { status, message, code } = resolveError(err);

    const meta = { requestId: req.id, method: req.method, url: req.originalUrl };

    if (status >= 500) {
        logger.error(`${req.method} ${req.originalUrl} — ${err instanceof Error ? err.message : 'Unhandled error'}`, {
            ...meta,
            ...(err instanceof Error ? { stack: err.stack } : { error: err }),
        });
    } else {
        logger.warn(`${req.method} ${req.originalUrl} — ${message}`, meta);
    }

    res.status(status).json(
        errorResponse(message, { code, requestId: req.id, timestamp: new Date().toISOString() })
    );
};

export default errorHandler;
