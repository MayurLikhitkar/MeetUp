import type { RequestHandler } from 'express';

import mongoose from 'mongoose';

import { HttpStatus } from '../utils/constants.js';
import { errorResponse } from '../utils/responseHandler.js';

const requireDatabase: RequestHandler = (_req, res, next) => {
    if (mongoose.connection.readyState !== 1) {
        res.setHeader('Retry-After', '3');

        res.status(HttpStatus.SERVICE_UNAVAILABLE).json(
            errorResponse(
                'Database is temporarily unavailable',
                'DATABASE_UNAVAILABLE'
            )
        );

        return;
    }

    next();
};

export default requireDatabase;