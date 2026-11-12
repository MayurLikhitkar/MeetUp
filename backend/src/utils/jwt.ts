// import jwt, { JsonWebTokenError, TokenExpiredError } from 'jsonwebtoken';
// import { JWT_REFRESH_SECRET, JWT_SECRET } from '../config/envConfig.js';
// import { TokenPayload } from '../types/authTypes.js';
// import logger from './logger.js';

// export const generateTokens = (payload: TokenPayload) => {
//     try {
//         const accessToken = jwt.sign(
//             payload,
//             JWT_SECRET,
//             // { expiresIn: JWT_EXPIRE || '7d' }
//             { expiresIn: '24h' }
//         );

//         const refreshToken = jwt.sign(
//             payload,
//             JWT_REFRESH_SECRET,
//             { expiresIn: '2d' }
//             // { expiresIn: JWT_REFRESH_EXPIRE || '30d' }
//         );

//         return { accessToken, refreshToken };
//     } catch (error) {
//         logger.error('JWT Error: Error generating tokens', { error });
//         return null;
//     }
// };

// export const verifyToken = (token: string, isRefreshToken = false) => {
//     try {
//         const secret = isRefreshToken
//             ? JWT_REFRESH_SECRET
//             : JWT_SECRET;

//         return jwt.verify(token, secret) as TokenPayload;
//     } catch (error) {
//         if (error instanceof TokenExpiredError) {
//             logger.warn('JWT Error: Token expired');
//         } else if (error instanceof JsonWebTokenError) {
//             logger.warn('JWT Error: Invalid token signature/format');
//         } else {
//             logger.error('JWT Error', { error });
//         }
//         return null;
//     }
// };



import jwt, { type SignOptions } from 'jsonwebtoken';
import { type Response } from 'express';
import { env } from '../config/env.config.js';
import type { UserRole } from '../types/user.types.js';

export interface Payload {
    userId: string;
    email: string;
    role: UserRole;
}

export const ACCESS_COOKIE_NAME = 'accessToken';
export const REFRESH_COOKIE_NAME = 'refreshToken';

export const generateAccessToken = (payload: Payload) => {
    const options: SignOptions = {
        expiresIn: env.JWT_ACCESS_EXPIRES_IN as SignOptions['expiresIn'],
    };
    return jwt.sign(payload, env.JWT_ACCESS_SECRET, options);
};

export const generateRefreshToken = (payload: Payload): string => {
    const options: SignOptions = {
        expiresIn: env.JWT_REFRESH_EXPIRES_IN as SignOptions['expiresIn'],
    };
    return jwt.sign(payload, env.JWT_REFRESH_SECRET, options);
};

export const verifyAccessToken = (token: string) => {
    return jwt.verify(token, env.JWT_ACCESS_SECRET) as Payload;
};

export const verifyRefreshToken = (token: string) => {
    return jwt.verify(token, env.JWT_REFRESH_SECRET) as Payload;
};

const baseCookieOptions = {
    httpOnly: true,
    secure: env.NODE_ENV === 'production',
    sameSite: (env.NODE_ENV === 'production' ? 'none' : 'lax') as 'none' | 'lax',
    path: '/',
};

export const setAuthCookies = (res: Response, accessToken: string, refreshToken: string) => {
    res.cookie(ACCESS_COOKIE_NAME, accessToken, {
        ...baseCookieOptions,
        maxAge: 15 * 60 * 1000, // 15 minutes
    });

    res.cookie(REFRESH_COOKIE_NAME, refreshToken, {
        ...baseCookieOptions,
        maxAge: 7 * 24 * 60 * 60 * 1000, // 7 days
    });
};

export const clearAuthCookies = (res: Response): void => {
    res.clearCookie(ACCESS_COOKIE_NAME, baseCookieOptions);
    res.clearCookie(REFRESH_COOKIE_NAME, baseCookieOptions);
};