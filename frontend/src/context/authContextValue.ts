import { createContext } from "react";
import type { ApiResponse } from "../types/apiResponse";
import type { LoginPayload, RegisterPayload, User } from "../types/auth";

export interface AuthContextValue {
    user: User | null;
    loading: boolean;
    authUnavailable: boolean;
    authError: string | null;

    retryAuth: () => Promise<void>;

    login: (payload: LoginPayload) => Promise<ApiResponse<User>>;
    register: (payload: RegisterPayload) => Promise<ApiResponse<User>>;
    logout: () => Promise<ApiResponse<null>>;
    refreshProfile: () => Promise<User | null>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export default AuthContext;