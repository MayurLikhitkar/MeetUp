import { ipKeyGenerator, rateLimit } from 'express-rate-limit';
import type { Request, Response } from 'express';
import { HttpStatus } from '../utils/constants.js';
import { errorResponse } from '../utils/responseHandler.js';

const handler = (_req: Request, res: Response): void => {
    res.status(HttpStatus.TOO_MANY_REQUESTS).json(errorResponse('Too many requests', 'RATE_LIMITED'));
};

const base = { standardHeaders: 'draft-7', legacyHeaders: false, handler } as const;

export const apiLimiter = rateLimit({
    ...base,
    windowMs: 60_000,
    limit: 120,
    keyGenerator: (req: Request) =>
        req.user?.userId ?? ipKeyGenerator(req.ip ?? req.socket.remoteAddress ?? ''),
});
export const loginLimiter = rateLimit({
    ...base,
    windowMs: 15 * 60_000,
    limit: 10,
    skipSuccessfulRequests: true, // only failed logins count
});
export const registerLimiter = rateLimit({ ...base, windowMs: 60 * 60_000, limit: 10 });
export const iceServersLimiter = rateLimit({ ...base, windowMs: 60_000, limit: 30 });