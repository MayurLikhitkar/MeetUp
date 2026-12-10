import type { NextFunction, Request, Response } from "express";
import logger from "../utils/logger.js";
import { HttpStatus } from "../utils/constants.js";
import { errorResponse } from "../utils/responseHandler.js";

const errorHandler = (err: unknown, req: Request, res: Response, _next: NextFunction) => {
    const requestId = req.id;

    if (err instanceof Error) {
        logger.error(`${req.method} ${req.originalUrl} — ${err.message}`, {
            requestId,
            method: req.method,
            url: req.originalUrl,
            stack: err.stack,
        });
    } else {
        logger.error(`${req.method} ${req.originalUrl} — Unhandled error`, {
            requestId,
            error: err,
            method: req.method,
            url: req.originalUrl,
        });
    }

    return res.status(HttpStatus.INTERNAL_SERVER_ERROR).json(
        errorResponse("Internal server error", {
            requestId,
            timestamp: new Date().toISOString(),
        })
    );
};

export default errorHandler;
