
import { type Request, type Response } from 'express';
import { asyncHandler } from "../utils/asyncHandler.js";
import { errorResponse, successResponse } from '../utils/responseHandler.js';
import User from '../models/user.model.js';
import { HttpStatus } from '../utils/constants.js';
import { comparePassword, hashPassword } from '../utils/bcrypt.js';
import { clearAuthCookies, generateAccessToken, generateRefreshToken, hashRefreshToken, REFRESH_COOKIE_NAME, setAuthCookies, verifyRefreshToken, type Payload } from '../utils/jwt.js';
import type { LoginData, RegisterData } from '../validations/user.validation.js';

export const registerUser = asyncHandler(async (req: Request<{}, {}, RegisterData>, res: Response) => {

    const { name, email, password } = req.body;

    const existingUser = await User.findOne({ email });
    if (existingUser) {
        return res.status(HttpStatus.CONFLICT).json(
            errorResponse('User already exists', 'An account with this email already exists')
        );
    }

    const hashedPassword = await hashPassword(password);
    try {
        const user = await User.create({
            name,
            email,
            password: hashedPassword,
        });

        const payload: Payload = {
            userId: user._id.toString(),
            email: user.email,
            role: user.role,
        };

        const accessToken = generateAccessToken(payload);
        const refreshToken = generateRefreshToken(payload);

        user.refreshToken = hashRefreshToken(refreshToken);
        await user.save();

        setAuthCookies(res, accessToken, refreshToken);

        return res.status(HttpStatus.CREATED).json(
            successResponse('User registered successfully', {
                id: user._id,
                name: user.name,
                email: user.email,
                role: user.role,
                avatar: user.avatar,
            })
        );
    } catch (error: any) {
        if (error.code === 11000) {
            return res.status(HttpStatus.CONFLICT).json(
                errorResponse('User already exists', 'An account with this email already exists')
            );
        }
        throw error;
    }
});

export const loginUser = asyncHandler(async (req: Request<{}, {}, LoginData>, res: Response) => {
    const { email, password } = req.body;

    const user = await User.findOne({ email }).select('+password');

    const isPasswordValid = user
        ? await comparePassword(password, user.password)
        : await comparePassword(password, 'DUMMY_HASH_TO_PREVENT_TIMING_ATTACKS');

    if (!user || !isPasswordValid) {
        return res.status(HttpStatus.UNAUTHORIZED).json(
            errorResponse('Invalid credentials', 'Invalid email or password')
        );
    }

    const payload: Payload = {
        userId: user._id.toString(),
        email: user.email,
        role: user.role,
    };

    const accessToken = generateAccessToken(payload);
    const refreshToken = generateRefreshToken(payload);

    user.refreshToken = hashRefreshToken(refreshToken);
    await user.save();

    setAuthCookies(res, accessToken, refreshToken);

    return res.status(HttpStatus.OK).json(
        successResponse('Logged in successfully', {
            id: user._id,
            name: user.name,
            email: user.email,
            role: user.role,
            avatar: user.avatar,
        })
    );
});

export const refreshAccessToken = asyncHandler(async (req: Request, res: Response) => {
    const incomingRefreshToken = req.cookies?.[REFRESH_COOKIE_NAME];

    if (!incomingRefreshToken) {
        return res.status(HttpStatus.UNAUTHORIZED).json(
            errorResponse('Refresh token missing', 'Please log in again')
        );
    }

    let decoded: Payload;
    try {
        decoded = verifyRefreshToken(incomingRefreshToken);
    } catch (error) {
        clearAuthCookies(res);
        return res.status(HttpStatus.UNAUTHORIZED).json(
            errorResponse('Invalid or expired refresh token', error)
        );
    }

    const payload: Payload = {
        userId: decoded.userId,
        email: decoded.email,
        role: decoded.role,
    };

    const newAccessToken = generateAccessToken(payload);
    const newRefreshToken = generateRefreshToken(payload);

    const updated = await User.findOneAndUpdate(
        {
            _id: decoded.userId,
            refreshToken: hashRefreshToken(incomingRefreshToken),
        },
        {
            $set: { refreshToken: hashRefreshToken(newRefreshToken) },
        },
        { new: true }
    );

    if (!updated) {
        clearAuthCookies(res);
        return res.status(HttpStatus.UNAUTHORIZED).json(
            errorResponse('Session revoked or invalid', 'Please log in again')
        );
    }

    setAuthCookies(res, newAccessToken, newRefreshToken);

    return res.status(HttpStatus.OK).json(
        successResponse('Access token refreshed successfully')
    );
});

export const logoutUser = asyncHandler(async (req: Request, res: Response) => {
    const refreshToken = req.cookies?.[REFRESH_COOKIE_NAME];

    if (refreshToken) {
        await User.findOneAndUpdate(
            { refreshToken: hashRefreshToken(refreshToken) },
            { $set: { refreshToken: null } }
        );
    }

    clearAuthCookies(res);

    return res.status(HttpStatus.OK).json(
        successResponse('Logged out successfully')
    );
});

export const getCurrentUser = asyncHandler(async (req: Request, res: Response) => {
    const user = await User.findById(req.user?.userId);
    if (!user) {
        return res.status(HttpStatus.NOT_FOUND).json(
            errorResponse('User not found', 'Account no longer exists')
        );
    }

    return res.status(HttpStatus.OK).json(
        successResponse('User profile fetched', {
            id: user._id,
            name: user.name,
            email: user.email,
            role: user.role,
            avatar: user.avatar,
        })
    );
});