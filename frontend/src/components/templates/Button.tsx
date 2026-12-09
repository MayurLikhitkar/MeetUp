import { type ButtonHTMLAttributes, forwardRef } from "react";
import { twMerge } from "tailwind-merge";

type Variant = "purple" | "white" | "lilac" | "black" | "error" | "warn" | "success" | "info" | "transparent" | "text";
type Size = "sm" | "md" | "lg";

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
    variant?: Variant;
    size?: Size;
}

const variantStyles: Record<Variant, string> = {
    purple: "bg-purple text-white hover:bg-purple-dark",
    lilac: "bg-lilac text-purple hover:bg-purple-light/20",
    white: "border border-cream-dark bg-white text-ink hover:bg-cream-light",
    transparent: "border border-cream-dark bg-transparent text-ink hover:bg-cream-light",
    success: "bg-success text-white hover:bg-success-dark",
    error: "bg-error text-white hover:bg-error-dark",
    warn: "bg-warn text-white hover:bg-warn-dark",
    info: "bg-info text-white hover:bg-info-dark",
    black: "bg-ink text-white hover:bg-grey-dark",
    text: "bg-transparent text-ink",
};

const sizeStyles: Record<Size, string> = {
    sm: "px-3 py-1.5 text-xs",
    md: "px-4 py-2 text-sm",
    lg: "px-6 py-3 text-base",
};

const Button = forwardRef<HTMLButtonElement, ButtonProps>(
    ({ className = "", variant = "purple", size = "md", children, ...props }, ref) => {
        return (
            <button
                ref={ref}
                className={twMerge('inline-flex cursor-pointer items-center justify-center gap-2 rounded-lg font-semibold transition-all duration-200 hover:-translate-y-0.5 disabled:cursor-not-allowed disabled:hover:translate-y-0 disabled:opacity-50 disabled:pointer-events-none', variantStyles[variant], sizeStyles[size], className)}
                {...props}
            >
                {children}
            </button>
        );
    }
);

export default Button;
