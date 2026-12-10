import type { NextFunction, Request, Response } from 'express';
import { HttpStatus } from '../utils/constants.js';
import { errorResponse } from '../utils/responseHandler.js';

const MUTATING_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);

export const csrfProtection = (req: Request, res: Response, next: NextFunction) => {
    if (MUTATING_METHODS.has(req.method) && req.header('X-Requested-With') !== 'fetch') {
        return res.status(HttpStatus.FORBIDDEN).json(
            errorResponse('CSRF validation failed', 'Missing or invalid X-Requested-With header')
        );
    }
    next();
};
