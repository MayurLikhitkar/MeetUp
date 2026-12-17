import type { NextFunction, Request, Response } from 'express';
import { HttpStatus } from '../utils/constants.js';
import { errorResponse } from '../utils/responseHandler.js';

export function createRateLimiter({ windowMs, max }: { windowMs: number; max: number }) {
    const hits = new Map<string, { count: number; resetAt: number }>();

    setInterval(() => {
        const now = Date.now();
        for (const [key, entry] of hits.entries()) {
            if (now >= entry.resetAt) {
                hits.delete(key);
            }
        }
    }, windowMs).unref();

    return (req: Request, res: Response, next: NextFunction): void => {
        const ip = req.ip || req.socket.remoteAddress || 'unknown';
        const now = Date.now();
        const current = hits.get(ip);

        if (!current || now >= current.resetAt) {
            hits.set(ip, { count: 1, resetAt: now + windowMs });
            next();
            return;
        }

        if (current.count >= max) {
            res.status(HttpStatus.TOO_MANY_REQUESTS).json(
                errorResponse('Too many requests', 'RATE_LIMITED')
            );
            return;
        }

        current.count += 1;
        next();
    };
}
