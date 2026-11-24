import { type ButtonHTMLAttributes, forwardRef } from "react";
import { twMerge } from "tailwind-merge";

type Variant = "purple" | "white" | "lilac" | "black" | "error" | "warn" | "success" | "info" | "transparent" | "text";
type Size = "sm" | "md" | "lg";

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
    variant?: Variant;
    size?: Size;
}

const variantStyles: Record<Variant, string> = {
    purple: "bg-purple text-white hover:bg-purple-light",
    lilac: "bg-white text-ink hover:bg-lilac",
    white: "border border-gray bg-white hover:bg-cream",
    transparent: "border border-gray bg-transparent",
    success: "bg-success text-white hover:bg-success",
    error: "bg-error text-white hover:bg-error",
    warn: "bg-warn text-white hover:bg-warn",
    info: "bg-info text-white hover:bg-info",
    black: "bg-black text-white hover:bg-black",
    text: "bg-transparent",
};

const sizeStyles: Record<Size, string> = {
    sm: "px-2 sm:px-3 py-0 sm:py-1 text-sm",
    md: "px-3 sm:px-4 py-1.5 sm:py-2 text-sm",
    lg: "px-5 sm:px-6 py-2 sm:py-3 text-base",
};

const Button = forwardRef<HTMLButtonElement, ButtonProps>(
    ({ className = "", variant = "purple", size = "sm", children, ...props }, ref) => {
        return (
            <button
                ref={ref}
                className={twMerge('inline-flex items-center justify-center rounded-md font-medium transition-all duration-200 hover:-translate-y-0.5 disabled:cursor-not-allowed disabled:hover:translate-y-0 disabled:opacity-50 disabled:pointer-events-none', variantStyles[variant], sizeStyles[size], className)}
                {...props}
            >
                {children}
            </button>
        );
    }
);

export default Button;
