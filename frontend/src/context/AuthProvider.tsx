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
    const [authUnavailable, setAuthUnavailable] = useState(false);
    const [authError, setAuthError] = useState<string | null>(null);

    const syncUser = useCallback((nextUser: User | null) => {
        setUser(nextUser);
        setAuthUnavailable(false);
        setAuthError(null);

        if (nextUser?.name) {
            localStorage.setItem(STORAGE_KEYS.HUDDLE_NAME, nextUser.name);
        } else {
            localStorage.removeItem(STORAGE_KEYS.HUDDLE_NAME);
        }
    }, []);

    const refreshProfile = useCallback(async () => {
        const profile = await fetchCurrentUser();
        syncUser(profile);
        return profile;
    }, [syncUser]);

    useEffect(() => {
        let active = true;

        const onSessionExpired = () => {
            if (active) {
                syncUser(null);
            }
        };

        window.addEventListener(
            'auth:session-expired',
            onSessionExpired
        );

        void (async () => {
            setLoading(true);

            try {
                const profile = await fetchCurrentUser();

                if (active) {
                    syncUser(profile);
                }
            } catch (error) {
                if (active) {
                    setAuthUnavailable(true);

                    setAuthError(
                        error instanceof Error
                            ? error.message
                            : 'Unable to verify authentication'
                    );
                }
            } finally {
                if (active) {
                    setLoading(false);
                }
            }
        })();

        return () => {
            active = false;

            window.removeEventListener(
                'auth:session-expired',
                onSessionExpired
            );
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
            syncUser(null);
        }
    }, [syncUser]);

    const retryAuth = useCallback(async () => {
        setLoading(true);
        setAuthUnavailable(false);
        setAuthError(null);

        try {
            const profile = await fetchCurrentUser();
            syncUser(profile);
        } catch (error) {
            setAuthUnavailable(true);

            setAuthError(
                error instanceof Error
                    ? error.message
                    : 'Unable to verify authentication'
            );
        } finally {
            setLoading(false);
        }
    }, [syncUser]);

    const value = useMemo(
        () => ({ user, loading, authUnavailable, authError, retryAuth, login, register, logout, refreshProfile, }),
        [user, loading, authUnavailable, authError, retryAuth, login, register, logout, refreshProfile,]
    );

    return (
        <AuthContext.Provider value={value}>
            {children}
        </AuthContext.Provider>
    );
}

export default AuthProvider;