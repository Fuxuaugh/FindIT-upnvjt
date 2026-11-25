import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion } from "motion/react";
import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  FolderSearch,
  Info,
  RefreshCw,
  X,
} from "lucide-react";
import {
  DURATION_EXIT_OPERATE,
  DURATION_OPERATE,
  EASE_DECEL,
  EASE_EXIT,
} from "../../motion/presets";
import { Button } from "./Button";

/* ==========================================================================
 * 1. EmptyState — Membimbing langkah berikutnya (bukan sekadar "tidak ada data")
 * ========================================================================== */

export interface EmptyStateProps {
  title: string;
  description: string;
  icon?: ReactNode;
  actionLabel?: string;
  onAction?: () => void;
  secondaryActionLabel?: string;
  onSecondaryAction?: () => void;
  compact?: boolean;
  className?: string;
}

export function EmptyState({
  title,
  description,
  icon,
  actionLabel,
  onAction,
  secondaryActionLabel,
  onSecondaryAction,
  compact = false,
  className = "",
}: EmptyStateProps) {
  return (
    <div
      role="status"
      className={[
        "flex flex-col items-center justify-center text-center",
        "rounded-[var(--radius-card)] border border-dashed border-[var(--border-strong)] bg-[var(--bg-surface)]",
        compact ? "px-5 py-8" : "px-6 py-12",
        className,
      ]
        .filter(Boolean)
        .join(" ")}
    >
      <div
        className="mb-3.5 inline-flex h-11 w-11 items-center justify-center rounded-[var(--radius-control)] border border-[var(--border-hairline)] bg-[var(--bg-subtle)] text-[var(--brand-primary)]"
        aria-hidden="true"
      >
        {icon ?? <FolderSearch className="h-5 w-5" />}
      </div>

      <h3 className="font-body text-[15.5px] font-semibold text-[var(--text-primary)]">
        {title}
      </h3>
      <p className="mt-1.5 max-w-[48ch] text-[13.5px] leading-relaxed text-[var(--text-secondary)]">
        {description}
      </p>

      {(actionLabel || secondaryActionLabel) && (
        <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
          {actionLabel && onAction && (
            <Button variant="primary" size="sm" onClick={onAction}>
              {actionLabel}
            </Button>
          )}
          {secondaryActionLabel && onSecondaryAction && (
            <Button variant="secondary" size="sm" onClick={onSecondaryAction}>
              {secondaryActionLabel}
            </Button>
          )}
        </div>
      )}
    </div>
  );
}

/* ==========================================================================
 * 2. SkeletonBlock, SkeletonRows & SkeletonCardGrid
 * ========================================================================== */

export interface SkeletonBlockProps {
  className?: string;
}

export function SkeletonBlock({ className = "h-4 w-full" }: SkeletonBlockProps) {
  return (
    <div
      aria-hidden="true"
      className={[
        "skeleton-shimmer rounded-[4px]",
        className,
      ]
        .filter(Boolean)
        .join(" ")}
    />
  );
}

export interface SkeletonRowsProps {
  rows?: number;
  columns?: number;
  showHeader?: boolean;
  label?: string;
  className?: string;
}

const COLUMN_WIDTHS = ["w-20", "w-36", "w-28", "w-44", "w-24", "w-16"];

export function SkeletonRows({
  rows = 5,
  columns = 5,
  showHeader = true,
  label = "Memuat data tabel...",
  className = "",
}: SkeletonRowsProps) {
  const safeCols = Math.max(2, Math.min(columns, 8));
  const safeRows = Math.max(1, Math.min(rows, 12));

  return (
    <div
      role="status"
      aria-label={label}
      className={[
        "overflow-hidden rounded-[var(--radius-card)] border border-[var(--border-hairline)] bg-[var(--bg-surface)]",
        className,
      ]
        .filter(Boolean)
        .join(" ")}
    >
      <span className="sr-only">{label}</span>

      {showHeader && (
        <div
          className="grid gap-4 border-b border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-4 py-3"
          style={{
            gridTemplateColumns: `repeat(${safeCols}, minmax(0, 1fr))`,
          }}
        >
          {Array.from({ length: safeCols }).map((_, colIdx) => (
            <SkeletonBlock
              key={colIdx}
              className="h-3 max-w-[70%] bg-[var(--border-hairline)]"
            />
          ))}
        </div>
      )}

      <div className="divide-y divide-[var(--border-hairline)]">
        {Array.from({ length: safeRows }).map((_, rowIdx) => (
          <div
            key={rowIdx}
            className="grid items-center gap-4 px-4 py-3.5"
            style={{
              gridTemplateColumns: `repeat(${safeCols}, minmax(0, 1fr))`,
            }}
          >
            {Array.from({ length: safeCols }).map((_, colIdx) => {
              const widthClass =
                COLUMN_WIDTHS[(rowIdx + colIdx) % COLUMN_WIDTHS.length];
              return (
                <SkeletonBlock
                  key={colIdx}
                  className={`h-3.5 max-w-full ${widthClass}`}
                />
              );
            })}
          </div>
        ))}
      </div>
    </div>
  );
}

export function SkeletonCardGrid({
  count = 4,
  className = "",
}: {
  count?: number;
  className?: string;
}) {
  return (
    <div
      role="status"
      aria-label="Memuat daftar barang..."
      className={[
        "grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4",
        className,
      ]
        .filter(Boolean)
        .join(" ")}
    >
      <span className="sr-only">Memuat daftar barang...</span>
      {Array.from({ length: count }).map((_, idx) => (
        <div
          key={idx}
          className="overflow-hidden rounded-[var(--radius-card)] border border-[var(--border-hairline)] bg-[var(--bg-surface)]"
        >
          <SkeletonBlock className="aspect-[4/3] w-full rounded-none" />
          <div className="space-y-2.5 p-4">
            <SkeletonBlock className="h-3 w-32" />
            <SkeletonBlock className="h-4 w-4/5" />
            <SkeletonBlock className="h-3 w-3/5" />
            <div className="flex items-center justify-between border-t border-[var(--border-hairline)] pt-3">
              <SkeletonBlock className="h-3 w-28" />
              <SkeletonBlock className="h-3 w-14" />
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}

/* ==========================================================================
 * 3. InlineErrorBanner — Penuh hairline border (tanpa border-l-4), dengan Coba Lagi
 * ========================================================================== */

export interface InlineErrorBannerProps {
  title?: string;
  message: string;
  code?: string;
  onRetry?: () => void;
  retryLabel?: string;
  retrying?: boolean;
  onDismiss?: () => void;
  className?: string;
}

export function InlineErrorBanner({
  title = "Gagal memuat data",
  message,
  code,
  onRetry,
  retryLabel = "Coba Lagi",
  retrying = false,
  onDismiss,
  className = "",
}: InlineErrorBannerProps) {
  return (
    <div
      role="alert"
      className={[
        "flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between",
        "rounded-[var(--radius-card)] border border-[var(--status-lost-border)] bg-[var(--status-lost-bg)] px-4 py-3.5",
        className,
      ]
        .filter(Boolean)
        .join(" ")}
    >
      <div className="flex items-start gap-3">
        <AlertTriangle
          className="mt-0.5 h-4 w-4 shrink-0 text-[var(--status-lost)]"
          aria-hidden="true"
        />
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <p className="text-[13.5px] font-semibold text-[var(--text-primary)]">
              {title}
            </p>
            {code && (
              <span className="font-mono-data text-[11px] text-[var(--status-lost)]">
                {code}
              </span>
            )}
          </div>
          <p className="mt-0.5 text-[13px] leading-relaxed text-[var(--text-secondary)]">
            {message}
          </p>
        </div>
      </div>

      {(onRetry || onDismiss) && (
        <div className="flex shrink-0 items-center gap-2 sm:pl-3">
          {onRetry && (
            <Button
              variant="secondary"
              size="sm"
              loading={retrying}
              onClick={onRetry}
              leftIcon={<RefreshCw className="h-3.5 w-3.5" />}
            >
              {retryLabel}
            </Button>
          )}
          {onDismiss && (
            <button
              type="button"
              onClick={onDismiss}
              aria-label="Tutup pemberitahuan galat"
              className="inline-flex h-8 w-8 items-center justify-center rounded-[var(--radius-control)] text-[var(--text-secondary)] hover:bg-[var(--bg-surface)] hover:text-[var(--text-primary)] cursor-pointer transition-colors"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>
      )}
    </div>
  );
}

/* ==========================================================================
 * 4. ToastProvider & useToast — Pengganti window.alert beranimasi AnimatePresence
 * ========================================================================== */

export type ToastVariant = "success" | "error" | "info" | "warning";

export interface ToastInput {
  title: string;
  description?: string;
  variant?: ToastVariant;
  durationMs?: number;
  action?: {
    label: string;
    onClick: () => void;
  };
}

interface ToastItem extends Required<Pick<ToastInput, "title" | "variant" | "durationMs">> {
  id: string;
  description?: string;
  action?: ToastInput["action"];
}

export interface ToastContextValue {
  show: (input: ToastInput) => string;
  success: (title: string, description?: string) => string;
  error: (title: string, description?: string) => string;
  info: (title: string, description?: string) => string;
  warning: (title: string, description?: string) => string;
  dismiss: (id: string) => void;
  dismissAll: () => void;
}

const ToastContext = createContext<ToastContextValue | null>(null);

const TOAST_STYLE: Record<
  ToastVariant,
  {
    borderClass: string;
    iconClass: string;
    label: string;
    Icon: typeof CheckCircle2;
  }
> = {
  success: {
    borderClass: "border-[var(--status-returned-border)]",
    iconClass: "text-[var(--status-returned)]",
    label: "BERHASIL",
    Icon: CheckCircle2,
  },
  error: {
    borderClass: "border-[var(--status-lost-border)]",
    iconClass: "text-[var(--status-lost)]",
    label: "GALAT",
    Icon: AlertCircle,
  },
  warning: {
    borderClass: "border-[var(--status-pending-border)]",
    iconClass: "text-[var(--status-pending)]",
    label: "PERHATIAN",
    Icon: AlertTriangle,
  },
  info: {
    borderClass: "border-[var(--border-strong)]",
    iconClass: "text-[var(--status-info)]",
    label: "INFO",
    Icon: Info,
  },
};

function ToastCard({
  item,
  onDismiss,
}: {
  item: ToastItem;
  onDismiss: (id: string) => void;
}) {
  const pausedRef = useRef(false);
  const timerRef = useRef<number | null>(null);
  const remainingRef = useRef<number>(item.durationMs);
  const startedAtRef = useRef<number>(Date.now());

  const clearTimer = useCallback(() => {
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  const scheduleDismiss = useCallback(() => {
    if (item.durationMs <= 0) return;
    clearTimer();
    startedAtRef.current = Date.now();
    timerRef.current = window.setTimeout(() => {
      onDismiss(item.id);
    }, remainingRef.current);
  }, [clearTimer, item.durationMs, item.id, onDismiss]);

  useEffect(() => {
    scheduleDismiss();
    return clearTimer;
  }, [scheduleDismiss, clearTimer]);

  const handlePause = () => {
    if (pausedRef.current) return;
    pausedRef.current = true;
    const elapsed = Date.now() - startedAtRef.current;
    remainingRef.current = Math.max(800, remainingRef.current - elapsed);
    clearTimer();
  };

  const handleResume = () => {
    if (!pausedRef.current) return;
    pausedRef.current = false;
    scheduleDismiss();
  };

  const meta = TOAST_STYLE[item.variant];
  const IconComponent = meta.Icon;

  return (
    <motion.div
      layout
      role={item.variant === "error" ? "alert" : "status"}
      aria-live={item.variant === "error" ? "assertive" : "polite"}
      initial={{ opacity: 0, y: 12, scale: 0.98 }}
      animate={{
        opacity: 1,
        y: 0,
        scale: 1,
        transition: { duration: DURATION_OPERATE, ease: EASE_DECEL },
      }}
      exit={{
        opacity: 0,
        y: 6,
        scale: 0.98,
        transition: { duration: DURATION_EXIT_OPERATE, ease: EASE_EXIT },
      }}
      onMouseEnter={handlePause}
      onMouseLeave={handleResume}
      onFocus={handlePause}
      onBlur={handleResume}
      className={[
        "pointer-events-auto flex w-full max-w-[380px] items-start gap-3",
        "rounded-[var(--radius-card)] border bg-[var(--bg-surface)] px-4 py-3.5 shadow-[var(--shadow-popover)]",
        meta.borderClass,
      ].join(" ")}
    >
      <IconComponent
        className={`mt-0.5 h-4 w-4 shrink-0 ${meta.iconClass}`}
        aria-hidden="true"
      />

      <div className="min-w-0 flex-1">
        <p className="font-mono-data text-[10px] font-semibold tracking-[0.08em] uppercase text-[var(--text-muted)]">
          {meta.label}
        </p>
        <p className="mt-0.5 text-[13.5px] font-semibold text-[var(--text-primary)]">
          {item.title}
        </p>
        {item.description && (
          <p className="mt-0.5 text-[12.5px] leading-relaxed text-[var(--text-secondary)]">
            {item.description}
          </p>
        )}
        {item.action && (
          <button
            type="button"
            onClick={() => {
              item.action?.onClick();
              onDismiss(item.id);
            }}
            className="mt-2 font-body text-[12.5px] font-semibold text-[var(--brand-primary)] underline underline-offset-4 hover:text-[var(--brand-primary-hover)] cursor-pointer"
          >
            {item.action.label}
          </button>
        )}
      </div>

      <button
        type="button"
        onClick={() => onDismiss(item.id)}
        aria-label="Tutup notifikasi"
        className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-[4px] text-[var(--text-muted)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)] cursor-pointer transition-colors"
      >
        <X className="h-3.5 w-3.5" />
      </button>
    </motion.div>
  );
}

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const counterRef = useRef(0);

  const dismiss = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const dismissAll = useCallback(() => {
    setToasts([]);
  }, []);

  const show = useCallback((input: ToastInput): string => {
    counterRef.current += 1;
    const id = `findit-toast-${counterRef.current}-${Date.now()}`;
    const variant: ToastVariant = input.variant ?? "info";
    const defaultDuration = variant === "error" ? 6000 : 4200;

    const entry: ToastItem = {
      id,
      title: input.title,
      description: input.description,
      variant,
      durationMs: input.durationMs ?? defaultDuration,
      action: input.action,
    };

    setToasts((prev) => [...prev.slice(-3), entry]);
    return id;
  }, []);

  const value = useMemo<ToastContextValue>(
    () => ({
      show,
      success: (title, description) =>
        show({ title, description, variant: "success" }),
      error: (title, description) =>
        show({ title, description, variant: "error" }),
      info: (title, description) =>
        show({ title, description, variant: "info" }),
      warning: (title, description) =>
        show({ title, description, variant: "warning" }),
      dismiss,
      dismissAll,
    }),
    [show, dismiss, dismissAll],
  );

  const viewport = (
    <div
      aria-label="Notifikasi sistem"
      className="pointer-events-none fixed right-4 bottom-4 left-4 z-50 flex flex-col items-end gap-2.5 sm:left-auto sm:right-5 sm:bottom-5"
    >
      <AnimatePresence mode="popLayout">
        {toasts.map((item) => (
          <ToastCard key={item.id} item={item} onDismiss={dismiss} />
        ))}
      </AnimatePresence>
    </div>
  );

  return (
    <ToastContext.Provider value={value}>
      {children}
      {typeof document !== "undefined"
        ? createPortal(viewport, document.body)
        : null}
    </ToastContext.Provider>
  );
}

export function useToast(): ToastContextValue {
  const ctx = useContext(ToastContext);
  if (!ctx) {
    throw new Error("useToast harus dipanggil di dalam <ToastProvider>.");
  }
  return ctx;
}
