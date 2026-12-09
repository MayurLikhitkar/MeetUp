import jwt, { type SignOptions } from 'jsonwebtoken';
import { type Response } from 'express';
import { env } from '../config/env.config.js';
import type { UserRole } from '../types/user.types.js';
import ms, { type StringValue } from 'ms';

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
        maxAge: ms(env.JWT_ACCESS_EXPIRES_IN as StringValue),
    });

    res.cookie(REFRESH_COOKIE_NAME, refreshToken, {
        ...baseCookieOptions,
        maxAge: ms(env.JWT_REFRESH_EXPIRES_IN as StringValue),
    });
};

export const clearAuthCookies = (res: Response): void => {
    res.clearCookie(ACCESS_COOKIE_NAME, baseCookieOptions);
    res.clearCookie(REFRESH_COOKIE_NAME, baseCookieOptions);
};