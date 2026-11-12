import { ACCESS_COOKIE_NAME, verifyAccessToken, type Payload } from '../utils/jwt.js';
import { HttpStatus } from '../utils/constants.js';
import { errorResponse } from '../utils/responseHandler.js';
import logger from '../utils/logger.js';
import type { Response, Request, NextFunction } from 'express';
import type { UserRole } from '../types/user.types.js';

declare global {
    namespace Express {
        interface Request {
            user?: Payload;
        }
    }
}

export const authenticate = async (
    request: Request,
    response: Response,
    next: NextFunction
) => {
    const token = request.cookies?.[ACCESS_COOKIE_NAME];

    if (!token) {
        return response.status(HttpStatus.UNAUTHORIZED).json(
            errorResponse('Authentication required', 'Access token cookie is missing')
        );
    }

    try {
        request.user = verifyAccessToken(token);
        next();
    } catch (error) {
        return response.status(HttpStatus.UNAUTHORIZED).json(
            errorResponse('Access token expired or invalid', error)
        );
    }
};

export const authorize = (...allowedRoles: UserRole[]) => {
    return (req: Request, res: Response, next: NextFunction) => {
        if (!req.user) {
            logger.warn('Unauthorized: missing user payload');
            return res.status(HttpStatus.UNAUTHORIZED).json(errorResponse('Unauthorized', 'Payload Not Found'));
        }

        if (!allowedRoles.includes(req.user.role)) {
            logger.warn(`Forbidden: role "${req.user.role}" not in [${allowedRoles.join(', ')}]`);
            return res.status(HttpStatus.FORBIDDEN).json(errorResponse('Access denied', 'Role Not Recognized'));
        }

        next();
    };
};