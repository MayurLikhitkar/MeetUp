import axios, {
    AxiosError,
    type AxiosInstance,
    type AxiosResponse,
    type InternalAxiosRequestConfig,
} from "axios";
import type { AuthApiResponse } from "../types/auth";
import { API_URL } from "./envConfig";
import type { ApiErrorResponse } from "../types/apiResponse";

interface RetryableRequestConfig extends InternalAxiosRequestConfig {
    _retry?: boolean;
}

const extractCode = (data?: ApiErrorResponse): string | undefined => {
    const e: unknown = data?.error;
    if (typeof e === 'string') return e;
    if (typeof e === 'object' && e !== null && typeof (e as { code?: unknown }).code === 'string') {
        return (e as { code: string }).code;
    }
    return undefined;
};

export class ApiError extends Error {
    status?: number;
    code?: string; // e.g. EMAIL_TAKEN, INVALID_CREDENTIALS
    data?: unknown;

    constructor(message: string, status?: number, data?: unknown, code?: string) {
        super(message);
        this.name = 'ApiError';
        this.status = status;
        this.data = data;
        this.code = code;
    }
}

const api: AxiosInstance = axios.create({
    baseURL: API_URL,
    withCredentials: true,
    timeout: 15_000,
    headers: {
        "Content-Type": "application/json",
        "X-Requested-With": "fetch",
    },
});

const AUTH_ENDPOINTS = ['/auth/login', '/auth/register', '/auth/refresh', '/auth/logout'];
const isAuthEndpoint = (url: string): boolean => AUTH_ENDPOINTS.some((p) => url.includes(p));

export type RefreshResult = 'ok' | 'expired' | 'failed';

async function performRefresh(): Promise<RefreshResult> {
    try {
        const res = await api.post<AuthApiResponse<null>>('/auth/refresh');
        return res.data.success ? 'ok' : 'failed';
    } catch (error) {
        // Only a 401 means the session is really gone; network errors / 5xx must not log the user out
        return error instanceof ApiError && error.status === 401 ? 'expired' : 'failed';
    }
}

// Web Locks serialize refreshes across tabs (cookies are shared, so the second tab
// simply refreshes again with the new cookie instead of tripping reuse detection)
const withRefreshLock = async <T>(fn: () => Promise<T>): Promise<T> =>
    'locks' in navigator ? navigator.locks.request('huddle-auth-refresh', () => fn()) : fn();

let refreshPromise: Promise<RefreshResult> | null = null;

export const refreshSession = (): Promise<RefreshResult> => {
    refreshPromise ??= withRefreshLock(performRefresh).finally(() => {
        refreshPromise = null;
    });
    return refreshPromise;
};

function handleSessionExpired(): void {
    window.dispatchEvent(new CustomEvent("auth:session-expired"));
}

api.interceptors.response.use(
    (response: AxiosResponse): AxiosResponse => {
        return response;
    },
    async (error: AxiosError<ApiErrorResponse>): Promise<unknown> => {
        const originalRequest = error.config as RetryableRequestConfig | undefined;
        const status = error.response?.status;

        if (
            status === 401 &&
            originalRequest &&
            !originalRequest._retry &&
            !isAuthEndpoint(originalRequest.url ?? '')
        ) {
            originalRequest._retry = true;

            const result = await refreshSession();

            if (result === 'ok') {
                return api(originalRequest);
            }

            if (result === 'expired') {
                handleSessionExpired();
            }

            if (result === 'failed') {
                throw new ApiError(
                    'Unable to verify your session. Please try again.',
                    503,
                    undefined,
                    'REFRESH_UNAVAILABLE'
                );
            }
        }

        const data = error.response?.data;
        const message =
            data?.message ||
            (typeof data?.error === "string" && data.error) ||
            error.message ||
            "Something went wrong";

        throw new ApiError(message, status, data, extractCode(data));
    }
);

export default api;
