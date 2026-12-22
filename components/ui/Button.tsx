import { forwardRef, AnchorHTMLAttributes, ButtonHTMLAttributes, Ref } from "react";
import { cn } from "@/lib/utils";

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
    as?: "a" | "button";
    href?: string;
    variant?: "primary" | "secondary" | "outline" | "ghost";
    size?: "sm" | "md" | "lg";
    isLoading?: boolean;
}

const Button = forwardRef<HTMLButtonElement, ButtonProps>(
    (
        {
            as = "button",
            className,
            variant = "primary",
            size = "md",
            isLoading = false,
            disabled,
            children,
            ...props
        },
        ref
    ) => {
        const baseStyles =
            "inline-flex items-center justify-center font-bold transition-all duration-200 disabled:opacity-50 disabled:cursor-not-allowed group";

        const variants: Record<string, string> = {
            primary:
                "bg-primary text-neutral-dark hover:bg-primary-dark rounded-lg shadow-lg shadow-primary/10",
            secondary:
                "bg-accent text-white hover:bg-accent/90 rounded-lg shadow-lg shadow-accent/10",
            outline:
                "bg-transparent border-2 border-[#E8E4DB] text-text-main hover:border-primary hover:text-primary rounded-lg",
            ghost:
                "bg-transparent hover:bg-primary/10 text-text-main hover:text-primary rounded-lg",
        };

        const sizes: Record<string, string> = {
            sm: "h-10 px-4 text-sm gap-2 rounded-lg",
            md: "h-12 px-8 text-base gap-2",
            lg: "h-14 px-10 text-lg gap-3",
        };

        const classStr = cn(baseStyles, variants[variant], sizes[size], className);

        if (as === "a") {
            return (
                <a
                    ref={ref as unknown as Ref<HTMLAnchorElement>}
                    className={classStr}
                    aria-disabled={disabled || isLoading}
                    {...(props as unknown as AnchorHTMLAttributes<HTMLAnchorElement>)}
                >
                    {isLoading ? (
                        <svg
                            className="animate-spin h-5 w-5"
                            xmlns="http://www.w3.org/2000/svg"
                            fill="none"
                            viewBox="0 0 24 24"
                        >
                            <circle
                                className="opacity-25"
                                cx="12"
                                cy="12"
                                r="10"
                                stroke="currentColor"
                                strokeWidth="4"
                            />
                            <path
                                className="opacity-75"
                                fill="currentColor"
                                d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
                            />
                        </svg>
                    ) : null}
                    {children}
                </a>
            );
        }

        return (
            <button
                ref={ref}
                className={classStr}
                disabled={disabled || isLoading}
                {...props}
            >
                {isLoading ? (
                    <svg
                        className="animate-spin h-5 w-5"
                        xmlns="http://www.w3.org/2000/svg"
                        fill="none"
                        viewBox="0 0 24 24"
                    >
                        <circle
                            className="opacity-25"
                            cx="12"
                            cy="12"
                            r="10"
                            stroke="currentColor"
                            strokeWidth="4"
                        />
                        <path
                            className="opacity-75"
                            fill="currentColor"
                            d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
                        />
                    </svg>
                ) : null}
                {children}
            </button>
        );
    }
);

Button.displayName = "Button";

export { Button };
