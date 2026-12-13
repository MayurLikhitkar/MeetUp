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

    // Only real Error objects can leak internals, so only they are masked in production
    if (error instanceof Error) {
        return env.NODE_ENV === 'production'
            ? { name: 'Error', message: 'An unexpected error occurred.' }
            : { name: error.name, message: error.message, stack: error.stack };
    }

    // Codes, arrays and plain objects are what you pass deliberately: return as-is
    return error;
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
