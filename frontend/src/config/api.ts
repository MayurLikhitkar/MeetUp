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


// Preserves status/data from the original Axios error instead of collapsing
// everything into a bare Error with just a string message.
export class ApiError extends Error {
    status?: number;
    data?: unknown;

    constructor(message: string, status?: number, data?: unknown) {
        super(message);
        this.name = "ApiError";
        this.status = status;
        this.data = data;
    }
}

const api: AxiosInstance = axios.create({
    baseURL: API_URL,
    withCredentials: true,
    headers: {
        "Content-Type": "application/json",
        "X-Requested-With": "fetch",
    },
});

let refreshPromise: Promise<boolean> | null = null;

async function refreshSession(): Promise<boolean> {
    refreshPromise ??= api
        .post<AuthApiResponse<null>>("/auth/refresh")
        .then((res) => res.data.success)
        .catch(() => false)
        .finally(() => {
            refreshPromise = null;
        });
    return refreshPromise;
}

function handleSessionExpired(): void {
    window.dispatchEvent(new CustomEvent("auth:session-expired"));
}

api.interceptors.request.use(
    (config: InternalAxiosRequestConfig): InternalAxiosRequestConfig => {
        return config;
    },
    (error: AxiosError): Promise<never> => {
        return Promise.reject(error);
    }
);

api.interceptors.response.use(
    (response: AxiosResponse): AxiosResponse => {
        return response;
    },
    async (error: AxiosError<ApiErrorResponse>): Promise<unknown> => {
        const originalRequest = error.config as RetryableRequestConfig | undefined;
        const status = error.response?.status;
        const requestUrl = originalRequest?.url ?? "";

        const isAuthEndpoint =
            requestUrl.includes("/auth/refresh") ||
            requestUrl.includes("/auth/login") ||
            requestUrl.includes("/auth/register");

        if (status === 401 && originalRequest && !originalRequest._retry && !isAuthEndpoint) {
            originalRequest._retry = true;
            const refreshed = await refreshSession();
            if (refreshed) {
                return api(originalRequest);
            }
            handleSessionExpired();
        }

        const data = error.response?.data;
        const message =
            data?.message ||
            (typeof data?.error === "string" && data.error) ||
            error.message ||
            "Something went wrong";

        throw new ApiError(message, status, data);
    }
);

export default api;
