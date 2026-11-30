import api from "../config/api";
import type { AuthApiResponse, LoginPayload, RegisterPayload, User } from "../types/auth";

export async function registerUser(payload: RegisterPayload): Promise<User> {
    const { data } = await api.post<AuthApiResponse<User>>("/auth/register", payload);
    if (!data.success || !data.data) {
        throw new Error(data.message || "Could not create account");
    }
    return data.data;
}

export async function loginUser(payload: LoginPayload): Promise<User> {
    const { data } = await api.post<AuthApiResponse<User>>("/auth/login", payload);
    if (!data.success || !data.data) {
        throw new Error(data.message || "Invalid email or password");
    }
    return data.data;
}

export async function fetchCurrentUser(): Promise<User | null> {
    try {
        const { data } = await api.get<AuthApiResponse<User>>("/auth/me");
        return data.success && data.data ? data.data : null;
    } catch {
        return null;
    }
}

export async function logoutUser(): Promise<void> {
    await api.post("/auth/logout");
}
