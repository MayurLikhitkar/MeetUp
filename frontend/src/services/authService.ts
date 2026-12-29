import api, { ApiError } from "../config/apiConfig";
import type { ApiResponse } from "../types/apiResponse";
import type { LoginPayload, RegisterPayload, User } from "../types/auth";

export async function registerUser(payload: RegisterPayload): Promise<ApiResponse<User>> {
    const { data } = await api.post<ApiResponse<User>>("/auth/register", payload);
    return data;
}

export async function loginUser(payload: LoginPayload): Promise<ApiResponse<User>> {
    const { data } = await api.post<ApiResponse<User>>("/auth/login", payload);
    return data;
}

export async function fetchCurrentUser(): Promise<User | null> {
    try {
        const { data } = await api.get<ApiResponse<User>>("/auth/me");
        return data.success && data.data ? data.data : null;
    } catch (error) {
        if (error instanceof ApiError && error.status === 401) return null;
        throw error;
    }
}

export async function logoutUser(): Promise<ApiResponse<null>> {
    const { data } = await api.post<ApiResponse<null>>("/auth/logout");
    return data;
}
