import type { Request, Response, NextFunction } from 'express';
import { ZodError, ZodType } from 'zod';
import { HttpStatus } from '../utils/constants.js';
import { errorResponse } from '../utils/responseHandler.js';
import logger from '../utils/logger.js';

type Schemas = {
    body?: ZodType;
    params?: ZodType;
    query?: ZodType;
};

const validateRequest = (schemas: Schemas) => {
    return (req: Request, res: Response, next: NextFunction) => {
        try {
            if (schemas.body) {
                req.body = schemas.body.parse(req.body);
            }
            if (schemas.params) {
                res.locals.params = schemas.params.parse(req.params);
            }
            if (schemas.query) {
                res.locals.query = schemas.query.parse(req.query);
            }
            return next();
        } catch (err) {
            if (err instanceof ZodError) {
                logger.warn(err.issues)
                return res.status(HttpStatus.BAD_REQUEST).json(
                    errorResponse(
                        'Validation error',
                        err.issues.map((issue) => ({
                            path: issue.path.join('.'),
                            message: issue.message,
                        }))
                    )
                );
            }
            return next(err);
        }
    };
};

export default validateRequest;