import { useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import {
    fetchCurrentUser,
    loginUser,
    logoutUser,
    registerUser,
} from "../services/authService";
import type { LoginPayload, RegisterPayload, User } from "../types/auth";
import { STORAGE_KEYS } from "../utils/constants";
import AuthContext from "./authContextValue";

const AuthProvider = ({ children }: { children: ReactNode }) => {
    const [user, setUser] = useState<User | null>(null);
    const [loading, setLoading] = useState(true);

    const syncUser = useCallback((nextUser: User | null) => {
        setUser(nextUser);
        if (nextUser?.name) {
            localStorage.setItem(STORAGE_KEYS.HUDDLE_NAME, nextUser.name);
        }
    }, []);

    const refreshProfile = useCallback(async () => {
        const profile = await fetchCurrentUser();
        syncUser(profile);
        return profile;
    }, [syncUser]);

    useEffect(() => {
        const onSessionExpired = () => {
            setUser(null);
        };
        window.addEventListener("auth:session-expired", onSessionExpired);
        return () => window.removeEventListener("auth:session-expired", onSessionExpired);
    }, []);

    useEffect(() => {
        let active = true;

        void (async () => {
            try {
                const profile = await fetchCurrentUser();
                if (!active) return;
                syncUser(profile);
            } catch {
                if (active) setUser(null);
            } finally {
                if (active) setLoading(false);
            }
        })();

        return () => {
            active = false;
        };
    }, [syncUser]);

    const login = useCallback(
        async (payload: LoginPayload) => {
            const response = await loginUser(payload);
            if (response.success && response.data) {
                syncUser(response.data);
            }
            return response;
        },
        [syncUser]
    );

    const register = useCallback(
        async (payload: RegisterPayload) => {
            const response = await registerUser(payload);
            if (response.success && response.data) {
                syncUser(response.data);
            }
            return response;
        },
        [syncUser]
    );

    const logout = useCallback(async () => {
        try {
            return await logoutUser();
        } finally {
            // Always clear local state, even if the request fails
            localStorage.removeItem(STORAGE_KEYS.HUDDLE_NAME);
            setUser(null);
        }
    }, []);

    const value = useMemo(
        () => ({ user, loading, login, register, logout, refreshProfile }),
        [user, loading, login, register, logout, refreshProfile]
    );

    return (
        <AuthContext.Provider value={value}>
            {children}
        </AuthContext.Provider>
    );
}

export default AuthProvider;