import {
  forwardRef,
  type ButtonHTMLAttributes,
  type ReactNode,
} from "react";
import { AlertCircle, Loader2 } from "lucide-react";

export type ButtonVariant =
  | "primary"
  | "secondary"
  | "ghost"
  | "danger"
  | "accent";

export type ButtonSize = "sm" | "md" | "lg";

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  loading?: boolean;
  loadingText?: string;
  error?: boolean;
  leftIcon?: ReactNode;
  rightIcon?: ReactNode;
  fullWidth?: boolean;
}

const SIZE_CLASSES: Record<ButtonSize, string> = {
  sm: "h-8 px-3 text-[13px] gap-1.5",
  md: "h-10 px-4 text-[14px] gap-2",
  lg: "h-11 px-5 text-[14.5px] gap-2",
};

const VARIANT_CLASSES: Record<ButtonVariant, string> = {
  primary: [
    "bg-[var(--brand-primary)] text-[var(--text-on-brand)] border border-transparent",
    "hover:bg-[var(--brand-primary-hover)]",
    "active:bg-[var(--brand-primary-active)]",
    "shadow-[var(--shadow-subtle)]",
  ].join(" "),
  secondary: [
    "bg-[var(--bg-surface)] text-[var(--text-primary)] border border-[var(--border-hairline)]",
    "hover:border-[var(--border-strong)] hover:bg-[var(--bg-subtle)]",
    "active:bg-[var(--bg-subtle-hover)]",
    "shadow-[var(--shadow-subtle)]",
  ].join(" "),
  ghost: [
    "bg-transparent text-[var(--text-secondary)] border border-transparent",
    "hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]",
    "active:bg-[var(--bg-subtle-hover)]",
  ].join(" "),
  danger: [
    "bg-[#B91C1C] text-white border border-transparent",
    "hover:bg-[#991B1B]",
    "active:bg-[#7F1D1D]",
    "shadow-[var(--shadow-subtle)]",
  ].join(" "),
  accent: [
    "bg-[var(--brand-accent-bright)] text-[#141C16] border border-transparent",
    "hover:brightness-95",
    "active:brightness-90",
    "shadow-[var(--shadow-subtle)]",
  ].join(" "),
};

const ERROR_OVERRIDE_CLASSES = [
  "bg-[var(--status-lost-bg)] text-[var(--status-lost)]",
  "border border-[var(--status-lost-border)]",
  "hover:border-[var(--status-lost)]",
  "active:opacity-90",
].join(" ");

/**
 * Primitif tombol operasional FindIt dengan 5 varian dan 7 state lengkap:
 * default, hover, focus-visible, active, disabled, loading, dan error.
 */
export const Button = forwardRef<HTMLButtonElement, ButtonProps>(
  function Button(
    {
      variant = "primary",
      size = "md",
      loading = false,
      loadingText,
      error = false,
      leftIcon,
      rightIcon,
      fullWidth = false,
      disabled,
      type = "button",
      className = "",
      children,
      ...rest
    },
    ref,
  ) {
    const isDisabled = Boolean(disabled || loading);

    const classes = [
      "inline-flex items-center justify-center shrink-0 select-none font-body font-medium",
      "rounded-[var(--radius-control)] whitespace-nowrap cursor-pointer",
      "transition-[background-color,border-color,color,box-shadow,transform,opacity] duration-150 ease-[cubic-bezier(0.16,1,0.3,1)]",
      "active:scale-[0.985] motion-reduce:active:scale-100",
      "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--focus-ring)]",
      "disabled:opacity-50 disabled:cursor-not-allowed disabled:pointer-events-none disabled:shadow-none",
      SIZE_CLASSES[size],
      error ? ERROR_OVERRIDE_CLASSES : VARIANT_CLASSES[variant],
      fullWidth ? "w-full" : "",
      className,
    ]
      .filter(Boolean)
      .join(" ");

    return (
      <button
        ref={ref}
        type={type}
        disabled={isDisabled}
        aria-busy={loading || undefined}
        aria-invalid={error || undefined}
        data-state={
          loading
            ? "loading"
            : error
              ? "error"
              : disabled
                ? "disabled"
                : "default"
        }
        className={classes}
        {...rest}
      >
        {loading ? (
          <>
            <Loader2
              className="h-4 w-4 shrink-0 animate-spin motion-reduce:animate-none"
              aria-hidden="true"
            />
            <span>{loadingText ?? children}</span>
          </>
        ) : (
          <>
            {error && !leftIcon ? (
              <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
            ) : (
              leftIcon && (
                <span className="inline-flex shrink-0 items-center" aria-hidden="true">
                  {leftIcon}
                </span>
              )
            )}
            <span>{children}</span>
            {rightIcon && (
              <span className="inline-flex shrink-0 items-center" aria-hidden="true">
                {rightIcon}
              </span>
            )}
          </>
        )}
      </button>
    );
  },
);
