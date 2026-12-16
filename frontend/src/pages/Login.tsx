import { useState } from "react";
import toast from "react-hot-toast";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { FiArrowRight, FiLock } from "react-icons/fi";
import Logo from "../components/common/Logo";
import Button from "../components/templates/Button";
import Input from "../components/templates/Input";
import Label from "../components/templates/Label";
import useAuth from "../context/useAuth";
import { FORM_ERROR, KICKER, PAGE } from "../utils/ui";

const loginSchema = z.object({
    email: z.email("Enter a valid email address").trim().toLowerCase(),
    password: z.string().min(1, "Password is required"),
});

type LoginFields = z.infer<typeof loginSchema>;

const Login = () => {
    const navigate = useNavigate();
    const location = useLocation();
    const redirectTo =
        (location.state as { from?: { pathname?: string; search?: string } } | null)?.from
            ?.pathname
            ? `${(location.state as { from: { pathname: string; search?: string } }).from.pathname}${(location.state as { from: { search?: string } }).from.search || ""}`
            : "/dashboard";
    const { login } = useAuth();
    const [serverError, setServerError] = useState("");

    const {
        register,
        handleSubmit,
        formState: { errors, isSubmitting },
    } = useForm<LoginFields>({
        resolver: zodResolver(loginSchema),
    });

    const onSubmit = async (values: LoginFields) => {
        setServerError("");
        try {
            const res = await login(values);
            if (res.success) {
                toast.success(res.message || "Logged in successfully");
                await navigate(redirectTo, { replace: true });
            } else {
                const message = res.message || "Could not log in";
                setServerError(message);
                toast.error(message);
            }
        } catch (err) {
            const message = err instanceof Error ? err.message : "Could not log in";
            setServerError(message);
            toast.error(message);
        }
    };

    return (
        <div className="min-h-screen bg-cream-light text-ink">
            <header className={`flex items-center justify-between ${PAGE}`}>
                <Logo />
                <Link
                    to="/signup"
                    className="text-xs font-bold text-grey transition-colors hover:text-purple"
                >
                    Create an account
                </Link>
            </header>

            <main className="mx-auto flex max-w-md flex-col justify-center px-5 py-12 md:py-20">
                <div className="rounded-2xl border border-cream-dark bg-white p-7 shadow-sm md:p-8">
                    <span className="mb-5 grid size-10 place-items-center rounded-xl bg-lilac text-lg text-purple">
                        <FiLock />
                    </span>
                    <span className={KICKER}>WELCOME BACK</span>
                    <h1 className="mb-1.5 mt-2 font-display text-2xl font-extrabold tracking-tight text-ink">
                        Log in to Huddle
                    </h1>
                    <p className="mb-6 text-xs text-grey">
                        Enter your email and password to access your workspace.
                    </p>

                    {serverError && (
                        <div className="mb-4 rounded-lg border border-error/30 bg-error-light/15 px-3 py-2 text-xs font-medium text-error-dark">
                            {serverError}
                        </div>
                    )}

                    <form onSubmit={handleSubmit(onSubmit)} className="space-y-1" noValidate>
                        <div>
                            <Label label="Email address" htmlFor="login-email" />
                            <Input
                                id="login-email"
                                type="email"
                                placeholder="you@example.com"
                                autoComplete="email"
                                errorId="login-email-error"
                                hasError={!!errors.email}
                                {...register("email")}
                            />
                            <span id="login-email-error" className={FORM_ERROR}>{errors.email?.message}</span>
                        </div>

                        <div>
                            <Label label="Password" htmlFor="login-password" className="mt-3" />
                            <Input
                                id="login-password"
                                type="password"
                                placeholder="Enter your password"
                                autoComplete="current-password"
                                errorId="login-password-error"
                                hasError={!!errors.password}
                                {...register("password")}
                            />
                            <span id="login-password-error" className={FORM_ERROR}>{errors.password?.message}</span>
                        </div>

                        <Button
                            type="submit"
                            variant="purple" size="md"
                            disabled={isSubmitting}
                            className="flex w-full"
                        >
                            {isSubmitting ? "Logging in..." : "Log in"} <FiArrowRight />
                        </Button>
                    </form>

                    <p className="mt-6 text-center text-xs text-grey">
                        Don&apos;t have an account?{" "}
                        <Link to="/signup" className="font-bold text-purple hover:underline">
                            Sign up
                        </Link>
                    </p>
                </div>
            </main>
        </div>
    );
};

export default Login;
