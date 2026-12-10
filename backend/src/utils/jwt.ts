import crypto from 'node:crypto';
import jwt, { type SignOptions } from 'jsonwebtoken';
import { type Response } from 'express';
import { z } from 'zod';
import { env } from '../config/env.config.js';
import { USER_ROLES, type UserRole } from '../types/user.types.js';
import ms, { type StringValue } from 'ms';

export interface Payload {
    userId: string;
    email: string;
    role: UserRole;
}

const basePayloadSchema = z.object({
    userId: z.string().min(1),
    email: z.email(),
    role: z.enum(USER_ROLES),
});

const accessPayloadSchema = basePayloadSchema.extend({
    typ: z.literal('access'),
});

const refreshPayloadSchema = basePayloadSchema.extend({
    typ: z.literal('refresh'),
});

const JWT_ISSUER = 'huddle-api';
const JWT_AUDIENCE = 'huddle-web';

export const ACCESS_COOKIE_NAME = 'accessToken';
export const REFRESH_COOKIE_NAME = 'refreshToken';

export const hashRefreshToken = (token: string): string =>
    crypto.createHash('sha256').update(token).digest('hex');

export const generateAccessToken = (payload: Payload) => {
    const options: SignOptions = {
        issuer: JWT_ISSUER,
        audience: JWT_AUDIENCE,
        expiresIn: env.JWT_ACCESS_EXPIRES_IN as SignOptions['expiresIn'],
    };
    return jwt.sign({ ...payload, typ: 'access' }, env.JWT_ACCESS_SECRET, options);
};

export const generateRefreshToken = (payload: Payload): string => {
    const options: SignOptions = {
        issuer: JWT_ISSUER,
        audience: JWT_AUDIENCE,
        expiresIn: env.JWT_REFRESH_EXPIRES_IN as SignOptions['expiresIn'],
    };
    return jwt.sign({ ...payload, typ: 'refresh' }, env.JWT_REFRESH_SECRET, options);
};

export const verifyAccessToken = (token: string): Payload => {
    const raw = jwt.verify(token, env.JWT_ACCESS_SECRET, {
        issuer: JWT_ISSUER,
        audience: JWT_AUDIENCE,
    });
    const { userId, email, role } = accessPayloadSchema.parse(raw);
    return { userId, email, role };
};

export const verifyRefreshToken = (token: string): Payload => {
    const raw = jwt.verify(token, env.JWT_REFRESH_SECRET, {
        issuer: JWT_ISSUER,
        audience: JWT_AUDIENCE,
    });
    const { userId, email, role } = refreshPayloadSchema.parse(raw);
    return { userId, email, role };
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