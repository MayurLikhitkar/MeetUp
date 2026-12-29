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
                <div className="flex min-h-screen items-center justify-center bg-cream p-6 font-['Manrope',sans-serif] text-ink">
                    <div className="w-full max-w-lg rounded-2xl border border-cream-dark bg-cream-light p-8 shadow-sm">
                        <span className="text-xs font-semibold tracking-widest text-warn-dark uppercase">
                            Hold on
                        </span>
                        <h1 className="mt-4 text-2xl font-bold text-ink">
                            We hit a snag showing this view
                        </h1>
                        <p className="mt-2 text-sm leading-relaxed text-grey-dark">
                            Nothing was lost—just give the page another moment to load or head back to the home screen of the app.
                        </p>
                        <div className="mt-6 flex flex-wrap gap-3">
                            <a
                                className="rounded-xl bg-purple px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-purple-dark"
                                href="/"

                            >
                                Back to Home
                            </a>
                            <button
                                onClick={() => window.location.reload()}
                                className="rounded-xl border border-cream-dark bg-white px-4 py-2.5 text-sm font-semibold text-ink transition hover:bg-lilac/50"
                            >
                                Reload
                            </button>
                        </div>
                        {import.meta.env.DEV && (
                            <details className="mt-6 text-xs text-grey">
                                <summary className="cursor-pointer">Dev details</summary>
                                <pre className="mt-2 max-h-40 overflow-auto rounded-lg bg-cream p-3 font-mono text-[11px] text-error-dark">
                                    {this.state.error?.toString()}
                                </pre>
                            </details>
                        )}
                    </div>
                </div>
            );
        }
        return this.props.children;
    }
}

export default ErrorBoundary;