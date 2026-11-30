export const USER_ROLES = ['user', 'admin'] as const;
export type UserRole = typeof USER_ROLES[number];

export interface User {
    id: string;
    name: string;
    email: string;
    password: string;
    avatar?: string;
    role: UserRole;
    refreshToken?: string | null;
    createdAt: Date;
    updatedAt: Date;
}

export interface LoginPayload {
    email: string;
    password: string;
}

export interface RegisterPayload {
    name: string;
    email: string;
    password: string;
}

export interface AuthApiResponse<T> {
    success: boolean;
    message: string;
    data?: T;
    error?: unknown;
}
