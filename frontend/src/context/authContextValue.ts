import { createContext } from "react";
import type { LoginPayload, RegisterPayload, User } from "../types/auth";

export interface AuthContextValue {
    user: User | null;
    loading: boolean;
    login: (payload: LoginPayload) => Promise<User>;
    register: (payload: RegisterPayload) => Promise<User>;
    logout: () => Promise<void>;
    refreshProfile: () => Promise<User | null>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export default AuthContext;
