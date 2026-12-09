import { env } from "../config/env.config.js";

interface ApiSuccessResponse<T = unknown, M = unknown> {
    success: true;
    message: string;
    data: T | null;
    meta: M | null;
}

interface ApiErrorResponse {
    success: false;
    message: string;
    error: unknown;
}

/**
 * Normalizes any thrown value into a JSON-serializable shape.
 * Error instances lose message/stack on JSON.stringify otherwise.
 */
function serializeError(error: unknown): unknown {
    if (error == null) return null;

    if (Array.isArray(error)) {
        return error;
    }

    if (!(error instanceof Error)) {
        return env.NODE_ENV === "production" ? null : error;
    }

    if (env.NODE_ENV === "production") {
        return {
            name: "Error",
            message: "An unexpected error occurred.",
        };
    }

    return {
        name: error.name,
        message: error.message,
        ...(error.stack ? { stack: error.stack } : {}),
    };
}

export const successResponse = <T = unknown, M = unknown>(
    message: string,
    data: T | null = null,
    meta: M | null = null
): ApiSuccessResponse<T, M> => ({ success: true, message, data, meta });

export const errorResponse = (
    message: string,
    error: unknown = null
): ApiErrorResponse => ({ success: false, message, error: serializeError(error) });
