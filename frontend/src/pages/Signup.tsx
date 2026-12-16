import { useState } from "react";
import toast from "react-hot-toast";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { FiArrowRight, FiUserPlus } from "react-icons/fi";
import Logo from "../components/common/Logo";
import Button from "../components/templates/Button";
import Input from "../components/templates/Input";
import Label from "../components/templates/Label";
import useAuth from "../context/useAuth";
import { FORM_ERROR, KICKER, PAGE } from "../utils/ui";

const signupSchema = z.object({
    name: z.string().trim().min(2, "Name must be at least 2 characters"),
    email: z.email("Enter a valid email address").trim().toLowerCase(),
    password: z.string().min(8, "Password must be at least 8 characters"),
});

type SignupFields = z.infer<typeof signupSchema>;

const Signup = () => {
    const navigate = useNavigate();
    const location = useLocation();
    const redirectTo =
        (location.state as { from?: { pathname?: string; search?: string } } | null)?.from
            ?.pathname
            ? `${(location.state as { from: { pathname: string; search?: string } }).from.pathname}${(location.state as { from: { search?: string } }).from.search || ""}`
            : "/dashboard";
    const { register: registerAccount } = useAuth();
    const [serverError, setServerError] = useState("");

    const {
        register,
        handleSubmit,
        formState: { errors, isSubmitting },
    } = useForm<SignupFields>({
        resolver: zodResolver(signupSchema),
    });

    const onSubmit = async (values: SignupFields) => {
        setServerError("");
        try {
            const res = await registerAccount(values);
            if (res.success) {
                toast.success(res.message || "Account created successfully");
                await navigate(redirectTo, { replace: true });
            } else {
                const message = res.message || "Could not create account";
                setServerError(message);
                toast.error(message);
            }
        } catch (err) {
            const message = err instanceof Error ? err.message : "Could not create account";
            setServerError(message);
            toast.error(message);
        }
    };

    return (
        <div className="min-h-screen bg-cream-light text-ink">
            <header className={`flex items-center justify-between ${PAGE}`}>
                <Logo />
                <Link
                    to="/login"
                    className="text-xs font-bold text-grey transition-colors hover:text-purple"
                >
                    Already have an account?
                </Link>
            </header>

            <main className="mx-auto flex max-w-md flex-col justify-center px-5 py-12 md:py-20">
                <div className="rounded-2xl border border-cream-dark bg-white p-7 shadow-sm md:p-8">
                    <span className="mb-5 grid size-10 place-items-center rounded-xl bg-lilac text-lg text-purple">
                        <FiUserPlus />
                    </span>
                    <span className={KICKER}>GET STARTED</span>
                    <h1 className="mb-1.5 mt-2 font-display text-2xl font-extrabold tracking-tight text-ink">
                        Create your account
                    </h1>
                    <p className="mb-6 text-xs text-grey">
                        Set up your Huddle space in seconds.
                    </p>

                    {serverError && (
                        <div className="mb-4 rounded-lg border border-error/30 bg-error-light/15 px-3 py-2 text-xs font-medium text-error-dark">
                            {serverError}
                        </div>
                    )}

                    <form onSubmit={handleSubmit(onSubmit)} className="space-y-1" noValidate>
                        <div>
                            <Label label="Full name" htmlFor="signup-name" />
                            <Input
                                id="signup-name"
                                placeholder="Ava Chen"
                                autoComplete="name"
                                errorId="signup-name-error"
                                hasError={!!errors.name}
                                {...register("name")}
                            />
                            <span id="signup-name-error" className={FORM_ERROR}>{errors.name?.message}</span>
                        </div>

                        <div>
                            <Label label="Email address" htmlFor="signup-email" />
                            <Input
                                id="signup-email"
                                type="email"
                                placeholder="you@example.com"
                                autoComplete="email"
                                errorId="signup-email-error"
                                hasError={!!errors.email}
                                {...register("email")}
                            />
                            <span id="signup-email-error" className={FORM_ERROR}>{errors.email?.message}</span>
                        </div>

                        <div>
                            <Label label="Password" htmlFor="signup-password" />
                            <Input
                                id="signup-password"
                                type="password"
                                placeholder="At least 6 characters"
                                autoComplete="new-password"
                                errorId="signup-password-error"
                                hasError={!!errors.password}
                                {...register("password")}
                            />
                            <span id="signup-password-error" className={FORM_ERROR}>{errors.password?.message}</span>
                        </div>

                        <Button
                            type="submit"
                            variant="purple" size="md"
                            disabled={isSubmitting}
                            className="flex w-full"
                        >
                            {isSubmitting ? "Creating account..." : "Sign up"} <FiArrowRight />
                        </Button>
                    </form>

                    <p className="mt-6 text-center text-xs text-grey">
                        Already have an account?{" "}
                        <Link to="/login" className="font-bold text-purple hover:underline">
                            Log in
                        </Link>
                    </p>
                </div>
            </main>
        </div>
    );
};

export default Signup;
