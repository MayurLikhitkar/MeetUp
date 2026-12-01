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

export function ProtectedRoute() {
    const { user, loading } = useAuth();
    const location = useLocation();

    if (loading) return <AuthLoadingScreen />;
    if (!user) {
        return <Navigate to="/login" state={{ from: location }} replace />;
    }

    return <Outlet />;
}

export function MeetingAccessRoute() {
    const { user, loading } = useAuth();
    const location = useLocation();
    const { code: paramCode } = useParams();
    const [searchParams] = useSearchParams();

    const hasMeetingCode = Boolean(paramCode?.trim() || searchParams.get("code")?.trim());

    if (hasMeetingCode) {
        return <Outlet />;
    }

    if (loading) return <AuthLoadingScreen />;
    if (!user) {
        return <Navigate to="/login" state={{ from: location }} replace />;
    }

    return <Outlet />;
}

export function GuestOnlyRoute() {
    const { user, loading } = useAuth();

    if (loading) return <AuthLoadingScreen />;
    if (user) {
        return <Navigate to="/dashboard" replace />;
    }

    return <Outlet />;
}
