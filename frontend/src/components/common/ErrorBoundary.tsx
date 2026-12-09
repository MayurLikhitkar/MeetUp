import { Component, type ReactNode } from "react";

interface ErrorBoundaryProps {
    children: ReactNode;
}

interface ErrorBoundaryState {
    error: Error | null;
}

class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
    state: ErrorBoundaryState = { error: null };

    static getDerivedStateFromError(error: Error): ErrorBoundaryState {
        return { error };
    }

    render() {
        if (this.state.error) {
            return (
                <div className="flex min-h-screen items-center justify-center bg-cream p-6 text-center">
                    <p className="text-sm font-medium text-error">
                        Something went wrong. Please refresh.
                    </p>
                </div>
            );
        }
        return this.props.children;
    }
}

export default ErrorBoundary;
