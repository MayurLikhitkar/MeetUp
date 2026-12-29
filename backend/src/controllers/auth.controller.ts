
import { type Request, type Response } from 'express';
import { asyncHandler } from "../utils/asyncHandler.js";
import { errorResponse, successResponse } from '../utils/responseHandler.js';
import User, { type IUser } from '../models/user.model.js';
import { HttpStatus } from '../utils/constants.js';
import { comparePassword, hashPassword } from '../utils/bcrypt.js';
import { clearAuthCookies, generateAccessToken, hashRefreshToken, issueRefreshToken, REFRESH_COOKIE_NAME, setAuthCookies, verifyRefreshToken, type Payload } from '../utils/jwt.js';
import type { LoginData, RegisterData } from '../validations/user.validation.js';
import RefreshSession from '../models/refreshSession.model.js';
import logger from '../utils/logger.js';
import { isDuplicateKeyError } from '../utils/mongooseErrors.js';

// A real hash with your real cost factor, so "user not found" takes as long as "wrong password"
const DUMMY_HASH = await hashPassword('timing-attack-dummy-password');

const toPublicUser = (user: IUser) => ({
    _id: user._id.toString(),
    name: user.name,
    email: user.email,
    role: user.role,
    avatar: user.avatar,
    createdAt: user.createdAt,
    updatedAt: user.updatedAt,
});

const toPayload = (user: IUser): Payload => ({
    userId: user._id.toString(),
    email: user.email,
    role: user.role,
});

const getUserAgent = (req: Request): string | undefined =>
    req.get('user-agent')?.slice(0, 512);

const MAX_SESSIONS_PER_USER = 10;

/** Creates a new refresh session (one per device) and sets both cookies. */
const startSession = async (req: Request, res: Response, user: IUser): Promise<void> => {
    const payload = toPayload(user);
    const accessToken = generateAccessToken(payload);
    const { token: refreshToken, expiresAt } = issueRefreshToken(payload);

    await RefreshSession.create({
        userId: user._id,
        tokenHash: hashRefreshToken(refreshToken),
        expiresAt,
        userAgent: getUserAgent(req),
    });

    const stale = await RefreshSession.find({ userId: user._id })
        .sort({ createdAt: -1 })
        .skip(MAX_SESSIONS_PER_USER)
        .select('_id')
        .lean();
    if (stale.length > 0) {
        await RefreshSession.deleteMany({ _id: { $in: stale.map((s) => s._id) } });
    }

    setAuthCookies(res, accessToken, refreshToken);
};

export const registerUser = asyncHandler(async (req: Request<{}, {}, RegisterData>, res: Response) => {

    const { name, email, password } = req.body;

    const existingUser = await User.findOne({ email });
    if (existingUser) {
        return res.status(HttpStatus.CONFLICT).json(
            errorResponse('User already exists', 'EMAIL_TAKEN')
        );
    }

    const hashedPassword = await hashPassword(password);
    try {
        const user = await User.create({ name, email, password: hashedPassword });
        await startSession(req, res, user);

        return res.status(HttpStatus.CREATED).json(
            successResponse('User registered successfully', toPublicUser(user))
        );
    } catch (error) {
        // Two simultaneous registrations can both pass the exists() check
        if (isDuplicateKeyError(error)) {
            return res.status(HttpStatus.CONFLICT).json(
                errorResponse('User already exists', 'EMAIL_TAKEN')
            );
        }
        throw error;
    }
});

export const loginUser = asyncHandler(async (req: Request<{}, {}, LoginData>, res: Response) => {
    const { email, password } = req.body;

    const user = await User.findOne({ email }).select('+password');

    const isPasswordValid = await comparePassword(password, user?.password ?? DUMMY_HASH);

    if (!user || !isPasswordValid) {
        return res.status(HttpStatus.UNAUTHORIZED).json(
            errorResponse('Invalid credentials', 'INVALID_CREDENTIALS')
        );
    }

    if (!user.isActive) {
        return res.status(HttpStatus.FORBIDDEN).json(
            errorResponse('Account disabled', 'ACCOUNT_DISABLED')
        );
    }

    await startSession(req, res, user);

    return res.status(HttpStatus.OK).json(
        successResponse('Logged in successfully', toPublicUser(user))
    );
});

export const refreshAccessToken = asyncHandler(
    async (req: Request, res: Response) => {
        const incoming: unknown = req.cookies?.[REFRESH_COOKIE_NAME];

        if (typeof incoming !== 'string' || incoming.length === 0) {
            clearAuthCookies(res);

            return res.status(HttpStatus.UNAUTHORIZED).json(
                errorResponse('Refresh token missing', 'REFRESH_TOKEN_MISSING')
            );
        }

        let decoded: Payload;

        try {
            decoded = verifyRefreshToken(incoming);
        } catch (error) {
            logger.warn('Refresh token verification failed', {
                reason: error instanceof Error ? error.message : 'Unknown error',
            });

            clearAuthCookies(res);

            return res.status(HttpStatus.UNAUTHORIZED).json(
                errorResponse(
                    'Invalid or expired refresh token',
                    'REFRESH_TOKEN_INVALID'
                )
            );
        }

        const user = await User.findById(decoded.userId);

        if (!user || !user.isActive) {
            await RefreshSession.deleteMany({
                userId: decoded.userId,
            });

            clearAuthCookies(res);

            return res.status(HttpStatus.UNAUTHORIZED).json(
                errorResponse(
                    'Account unavailable',
                    'ACCOUNT_UNAVAILABLE'
                )
            );
        }

        const payload = toPayload(user);

        // Generate both tokens before rotating the database record.
        const accessToken = generateAccessToken(payload);

        const {
            token: newRefreshToken,
            expiresAt,
        } = issueRefreshToken(payload);

        const now = new Date();

        // Atomically replace the old refresh-token hash.
        const rotatedSession = await RefreshSession.findOneAndUpdate(
            {
                userId: user._id,
                tokenHash: hashRefreshToken(incoming),
                expiresAt: { $gt: now },
            },
            {
                $set: {
                    tokenHash: hashRefreshToken(newRefreshToken),
                    expiresAt,
                },
            },
            {
                new: true,
                runValidators: true,
            }
        )
            .select('_id')
            .lean();

        // No matching session means the token is expired,
        // revoked, or has already been rotated.
        if (!rotatedSession) {
            logger.warn('Refresh session rejected', {
                userId: user._id.toString(),
            });

            clearAuthCookies(res);

            return res.status(HttpStatus.UNAUTHORIZED).json(
                errorResponse(
                    'Refresh session is invalid or expired',
                    'REFRESH_SESSION_INVALID'
                )
            );
        }

        // Only send the new cookies after successful DB rotation.
        setAuthCookies(res, accessToken, newRefreshToken);

        return res.status(HttpStatus.OK).json(
            successResponse('Access token refreshed successfully')
        );
    }
);

export const logoutUser = asyncHandler(async (req: Request, res: Response) => {
    const token: unknown = req.cookies?.[REFRESH_COOKIE_NAME];

    if (typeof token === 'string' && token.length > 0) {
        await RefreshSession.deleteOne({ tokenHash: hashRefreshToken(token) });
    }

    clearAuthCookies(res);
    return res.status(HttpStatus.OK).json(successResponse('Logged out successfully'));
});

export const logoutAllDevices = asyncHandler(async (req: Request, res: Response) => {
    await RefreshSession.deleteMany({ userId: req.user?.userId });
    clearAuthCookies(res);
    return res.status(HttpStatus.OK).json(successResponse('Logged out from all devices'));
});

export const getCurrentUser = asyncHandler(async (req: Request, res: Response) => {
    const user = await User.findById(req.user?.userId);

    if (!user?.isActive) {
        return res.status(HttpStatus.UNAUTHORIZED).json(
            errorResponse('Account unavailable', 'ACCOUNT_UNAVAILABLE')
        );
    }

    return res.status(HttpStatus.OK).json(
        successResponse('User profile fetched', toPublicUser(user))
    );
});