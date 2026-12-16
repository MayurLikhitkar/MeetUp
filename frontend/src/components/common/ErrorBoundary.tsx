// frontend/src/components/common/ErrorBoundary.tsx
import { Component, type ReactNode, type ErrorInfo } from "react";

interface Props {
    children: ReactNode;
    fallback?: ReactNode;
}

interface State {
    error: Error | null;
    errorInfo: ErrorInfo | null;
}

class ErrorBoundary extends Component<Props, State> {
    state: State = { error: null, errorInfo: null };

    static getDerivedStateFromError(error: Error): Partial<State> {
        return { error };
    }

    componentDidCatch(error: Error, errorInfo: ErrorInfo) {
        this.setState({ errorInfo });

        // Log to your error tracking service
        console.error('ErrorBoundary caught:', error, errorInfo);

        // Optional: Send to monitoring service
        // reportError({ error, errorInfo, componentStack: errorInfo.componentStack });
    }

    render() {
        if (this.state.error) {
            return this.props.fallback || (
                <div className="flex min-h-screen items-center justify-center bg-cream p-6 text-center">
                    <div>
                        <p className="text-sm font-medium text-error mb-2">
                            Something went wrong.
                        </p>
                        {import.meta.env.DEV && (
                            <details className="text-left text-xs text-grey mt-4 max-w-lg">
                                <summary>Error details</summary>
                                <pre className="mt-2 p-4 bg-white rounded-lg overflow-auto">
                                    {this.state.error?.toString()}
                                    {'\n'}
                                    {this.state.errorInfo?.componentStack}
                                </pre>
                            </details>
                        )}
                        <button
                            onClick={() => window.location.reload()}
                            className="mt-4 px-4 py-2 bg-purple text-white rounded-lg text-sm"
                        >
                            Refresh Page
                        </button>
                    </div>
                </div>
            );
        }
        return this.props.children;
    }
}

export default ErrorBoundary;