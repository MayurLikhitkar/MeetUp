import { Navigate, Outlet, useLocation, useParams, useSearchParams } from "react-router-dom";
import useAuth from "../../context/useAuth";

function AuthLoadingScreen() {
    return (
        <div className="flex min-h-screen items-center justify-center bg-cream-light text-ink">
            <div className="flex flex-col items-center gap-3">
                <span className="size-8 animate-spin rounded-full border-3 border-lilac border-t-purple" />
                <p className="text-xs font-semibold text-grey">Loading your workspace...</p>
            </div>
        </div>
    );
}

function AuthUnavailableScreen() {
    const { authError, retryAuth, loading } = useAuth();

    return (
        <div className="flex min-h-screen flex-col items-center justify-center gap-4 bg-cream-light p-6">
            <h1 className="text-xl font-bold text-ink">
                Unable to verify your session
            </h1>

            <p className="text-sm text-grey">
                {authError || 'The authentication service is unavailable.'}
            </p>

            <button
                type="button"
                disabled={loading}
                onClick={() => void retryAuth()}
                className="rounded-lg bg-purple px-5 py-2 text-sm font-semibold text-white disabled:opacity-50"
            >
                {loading ? 'Checking...' : 'Retry'}
            </button>
        </div>
    );
}

export function ProtectedRoute() {
    const { user, loading, authUnavailable } = useAuth();

    if (loading) return <AuthLoadingScreen />;

    if (authUnavailable) return <AuthUnavailableScreen />;

    if (!user) {
        return <Navigate to="/login" replace />;
    }

    return <Outlet />;
}

export function MeetingAccessRoute() {
    const { user, loading, authUnavailable } = useAuth();

    const location = useLocation();

    const { code: paramCode } = useParams();

    const [searchParams] = useSearchParams();

    const hasMeetingCode = Boolean(
        paramCode?.trim() || searchParams.get('code')?.trim()
    );

    if (loading) {
        return <AuthLoadingScreen />;
    }

    if (authUnavailable) {
        return <AuthUnavailableScreen />;
    }

    if (hasMeetingCode) {
        return <Outlet />;
    }

    if (!user) {
        return (
            <Navigate
                to="/login"
                state={{ from: location }}
                replace
            />
        );
    }

    return <Outlet />;
}

export function GuestOnlyRoute() {
    const { user, loading, authUnavailable } = useAuth();

    if (loading) return <AuthLoadingScreen />;

    if (authUnavailable) return <AuthUnavailableScreen />;

    // Authenticated users should not access login/signup.
    if (user) {
        return <Navigate to="/dashboard" replace />;
    }

    // Anonymous users must be allowed to see login/signup.
    return <Outlet />;
}
