import { ACCESS_COOKIE_NAME, clearAuthCookies, verifyAccessToken, type Payload } from '../utils/jwt.js';
import { HttpStatus } from '../utils/constants.js';
import { errorResponse } from '../utils/responseHandler.js';
import logger from '../utils/logger.js';
import type { Response, Request, NextFunction } from 'express';
import type { UserRole } from '../types/user.types.js';
import jwt from 'jsonwebtoken';
import { asyncHandler } from '../utils/asyncHandler.js';
import User from '../models/user.model.js';

export const authenticate = asyncHandler(
    async (request, response, next) => {
        const token: unknown =
            request.cookies?.[ACCESS_COOKIE_NAME];

        if (typeof token !== 'string' || !token) {
            response.status(HttpStatus.UNAUTHORIZED).json(
                errorResponse(
                    'Authentication required',
                    'TOKEN_MISSING'
                )
            );

            return;
        }

        let payload: Payload;

        try {
            payload = verifyAccessToken(token);
        } catch (error) {
            const expired =
                error instanceof jwt.TokenExpiredError;

            response.status(HttpStatus.UNAUTHORIZED).json(
                errorResponse(
                    expired
                        ? 'Access token expired'
                        : 'Invalid access token',
                    expired
                        ? 'TOKEN_EXPIRED'
                        : 'TOKEN_INVALID'
                )
            );

            return;
        }

        const activeUser = await User.exists({
            _id: payload.userId,
            isActive: true,
        });

        if (!activeUser) {
            clearAuthCookies(response);

            response.status(HttpStatus.UNAUTHORIZED).json(
                errorResponse(
                    'Account is unavailable',
                    'ACCOUNT_DISABLED'
                )
            );

            return;
        }

        request.user = payload;

        next();
    }
);

export const optionalAuthenticate = (
    request: Request,
    _response: Response,
    next: NextFunction
) => {
    const token: unknown = request.cookies?.[ACCESS_COOKIE_NAME];

    if (typeof token === 'string' && token.length > 0) {
        try {
            request.user = verifyAccessToken(token);
        } catch (error) {
            if (!(error instanceof jwt.TokenExpiredError)) {
                logger.debug(
                    `Optional auth ignored token: ${error instanceof Error ? error.message : 'unknown error'}`
                );
            }
        }
    }

    next();
};

export const authenticateIfPresent = asyncHandler(
    async (request, response, next) => {
        const token: unknown = request.cookies?.[ACCESS_COOKIE_NAME];

        // No cookie means this request may be from a guest.
        if (typeof token !== 'string' || token.length === 0) {
            next();
            return;
        }

        let payload: Payload;

        try {
            payload = verifyAccessToken(token);
        } catch (error) {
            const expired =
                error instanceof jwt.TokenExpiredError;

            response.status(HttpStatus.UNAUTHORIZED).json(
                errorResponse(
                    expired
                        ? 'Access token expired'
                        : 'Invalid access token',
                    expired
                        ? 'TOKEN_EXPIRED'
                        : 'TOKEN_INVALID'
                )
            );

            return;
        }

        const activeUser = await User.exists({
            _id: payload.userId,
            isActive: true,
        });

        if (!activeUser) {
            clearAuthCookies(response);

            response.status(HttpStatus.UNAUTHORIZED).json(
                errorResponse(
                    'Account is unavailable',
                    'ACCOUNT_DISABLED'
                )
            );

            return;
        }

        request.user = payload;

        next();
    }
);

export const authorize = (...allowedRoles: UserRole[]) => {
    return (request: Request, response: Response, next: NextFunction) => {
        if (!request.user) {
            logger.warn('Unauthorized: missing user payload');
            response.status(HttpStatus.UNAUTHORIZED).json(errorResponse('Unauthorized', 'Payload Not Found'));
            return;
        }

        if (!allowedRoles.includes(request.user.role)) {
            logger.warn(`Forbidden: role "${request.user.role}" not in [${allowedRoles.join(', ')}]`);
            response.status(HttpStatus.FORBIDDEN).json(errorResponse('Access denied', 'Role Not Recognized'));
            return;
        }

        next();
    };
};