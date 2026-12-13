import type { NextFunction, Request, Response } from 'express';
import { HttpStatus } from '../utils/constants.js';
import { errorResponse } from '../utils/responseHandler.js';
import { allowedOrigins } from '../config/cors.config.js';

const MUTATING_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);

export const csrfProtection = (req: Request, res: Response, next: NextFunction) => {
    if (!MUTATING_METHODS.has(req.method)) {
        next();
        return;
    }

    // Layer 1: browsers always send Origin on cross-origin mutating requests
    const origin = req.get('origin');
    if (origin && !allowedOrigins.has(origin)) {
        res.status(HttpStatus.FORBIDDEN).json(
            errorResponse('CSRF validation failed', 'CSRF_ORIGIN_INVALID')
        );
        return;
    }

    // Layer 2: custom header forces a CORS preflight, which your allowlist controls
    if (req.get('x-requested-with') !== 'fetch') {
        res.status(HttpStatus.FORBIDDEN).json(
            errorResponse('CSRF validation failed', 'CSRF_HEADER_MISSING')
        );
        return;
    }
    next();
};
