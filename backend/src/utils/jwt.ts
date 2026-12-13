import crypto from 'node:crypto';
import jwt, { type SignOptions, type VerifyOptions } from 'jsonwebtoken';
import { type CookieOptions, type Response } from 'express';
import { z } from 'zod';
import { env } from '../config/env.config.js';
import { USER_ROLES, type UserRole } from '../types/user.types.js';
import ms, { type StringValue } from 'ms';

export interface Payload {
    userId: string;
    email: string;
    role: UserRole;
}

type TokenType = 'access' | 'refresh';

const tokenPayloadSchema = z.object({
    userId: z.string().min(1),
    email: z.email(),
    role: z.enum(USER_ROLES),
    typ: z.enum(['access', 'refresh']),
});

const JWT_ISSUER = 'huddle-api';
const JWT_AUDIENCE = 'huddle-web';
const JWT_ALGORITHM = 'HS256' as const;

export const ACCESS_COOKIE_NAME = 'accessToken';
export const REFRESH_COOKIE_NAME = 'refreshToken';
// Must cover every route that reads the refresh cookie (/refresh, /logout)
export const REFRESH_COOKIE_PATH = '/api/auth';

const toMs = (value: string): number => {
    const result = ms(value as StringValue);
    if (typeof result !== 'number' || result <= 0) {
        throw new Error(`Invalid duration in env: "${value}"`);
    }
    return result;
};

// Evaluated at startup, so a bad env value fails fast
const ACCESS_TTL_MS = toMs(env.JWT_ACCESS_EXPIRES_IN);
const REFRESH_TTL_MS = toMs(env.JWT_REFRESH_EXPIRES_IN);

export const hashRefreshToken = (token: string): string =>
    crypto.createHash('sha256').update(token).digest('hex');

const signToken = (payload: Payload, typ: TokenType, secret: string, ttlMs: number): string => {
    const options: SignOptions = {
        algorithm: JWT_ALGORITHM,
        issuer: JWT_ISSUER,
        audience: JWT_AUDIENCE,
        expiresIn: Math.floor(ttlMs / 1000), // seconds, so no type cast is needed
        jwtid: crypto.randomUUID(), // every token is unique
    };
    return jwt.sign(
        { userId: payload.userId, email: payload.email, role: payload.role, typ },
        secret,
        options
    );
};

const verifyToken = (token: string, secret: string, expected: TokenType): Payload => {
    const options: VerifyOptions = {
        algorithms: [JWT_ALGORITHM],
        issuer: JWT_ISSUER,
        audience: JWT_AUDIENCE,
    };
    const raw = jwt.verify(token, secret, options);
    const parsed = tokenPayloadSchema.parse(raw); // rejects string payloads too
    if (parsed.typ !== expected) {
        throw new jwt.JsonWebTokenError('Invalid token type');
    }
    return { userId: parsed.userId, email: parsed.email, role: parsed.role };
};

export const generateAccessToken = (payload: Payload): string =>
    signToken(payload, 'access', env.JWT_ACCESS_SECRET, ACCESS_TTL_MS);

export const issueRefreshToken = (payload: Payload): { token: string; expiresAt: Date } => ({
    token: signToken(payload, 'refresh', env.JWT_REFRESH_SECRET, REFRESH_TTL_MS),
    expiresAt: new Date(Date.now() + REFRESH_TTL_MS),
});

export const verifyAccessToken = (token: string): Payload =>
    verifyToken(token, env.JWT_ACCESS_SECRET, 'access');

export const verifyRefreshToken = (token: string): Payload =>
    verifyToken(token, env.JWT_REFRESH_SECRET, 'refresh');

const isProd = env.NODE_ENV === 'production';

const baseCookieOptions: CookieOptions = {
    httpOnly: true,
    secure: isProd,
    // 'none' is only needed if frontend and API are on different SITES; prefer 'lax'/'strict' otherwise
    sameSite: isProd ? 'none' : 'lax',
};

const accessCookieOptions: CookieOptions = { ...baseCookieOptions, path: '/' };
const refreshCookieOptions: CookieOptions = { ...baseCookieOptions, path: REFRESH_COOKIE_PATH };

export const setAuthCookies = (res: Response, accessToken: string, refreshToken: string): void => {
    res.cookie(ACCESS_COOKIE_NAME, accessToken, { ...accessCookieOptions, maxAge: ACCESS_TTL_MS });
    res.cookie(REFRESH_COOKIE_NAME, refreshToken, { ...refreshCookieOptions, maxAge: REFRESH_TTL_MS });
};

export const clearAuthCookies = (res: Response): void => {
    // Attributes must match those used when setting, or the browser keeps the cookie
    res.clearCookie(ACCESS_COOKIE_NAME, accessCookieOptions);
    res.clearCookie(REFRESH_COOKIE_NAME, refreshCookieOptions);
};