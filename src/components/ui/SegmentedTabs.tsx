import { useId, useRef, type KeyboardEvent } from "react";
import { motion } from "motion/react";
import { TRANSITION_SHARED_LAYOUT } from "../../motion/presets";

export interface SegmentedTabOption<T extends string> {
  value: T;
  label: string;
  count?: number;
  disabled?: boolean;
}

export interface SegmentedTabsProps<T extends string> {
  options: ReadonlyArray<SegmentedTabOption<T>>;
  value: T;
  onChange: (next: T) => void;
  /** ID unik untuk animasi shared-element `layoutId` */
  layoutId?: string;
  ariaLabel?: string;
  size?: "sm" | "md";
  /**
   * "segmented" (default): kontrol tersegmentasi bersih di atas lapisan subtle.
   * "underline": bilah tab editorial dengan garis bawah kuningan aktif.
   */
  variant?: "segmented" | "underline";
  className?: string;
}

/**
 * Tab switcher bersih tanpa ikon di dalam tab, mendukung navigasi keyboard penuh
 * (ArrowLeft/ArrowRight/Home/End) serta indikator aktif `motion/react` `layoutId`.
 */
export function SegmentedTabs<T extends string>({
  options,
  value,
  onChange,
  layoutId,
  ariaLabel = "Pilihan tampilan",
  size = "md",
  variant = "segmented",
  className = "",
}: SegmentedTabsProps<T>) {
  const autoId = useId();
  const indicatorLayoutId = layoutId ?? `segmented-tabs-${autoId}`;
  const buttonRefs = useRef<Array<HTMLButtonElement | null>>([]);

  const handleKeyDown = (event: KeyboardEvent<HTMLButtonElement>, idx: number) => {
    const enabledIndices = options
      .map((opt, i) => (opt.disabled ? -1 : i))
      .filter((i) => i >= 0);

    if (enabledIndices.length === 0) return;

    const currentPos = enabledIndices.indexOf(idx);
    let targetIndex: number | null = null;

    if (event.key === "ArrowRight") {
      targetIndex = enabledIndices[(currentPos + 1) % enabledIndices.length];
    } else if (event.key === "ArrowLeft") {
      targetIndex =
        enabledIndices[
          (currentPos - 1 + enabledIndices.length) % enabledIndices.length
        ];
    } else if (event.key === "Home") {
      targetIndex = enabledIndices[0];
    } else if (event.key === "End") {
      targetIndex = enabledIndices[enabledIndices.length - 1];
    }

    if (targetIndex !== null) {
      event.preventDefault();
      const targetOption = options[targetIndex];
      if (targetOption && !targetOption.disabled) {
        onChange(targetOption.value);
        buttonRefs.current[targetIndex]?.focus();
      }
    }
  };

  if (variant === "underline") {
    return (
      <div
        role="tablist"
        aria-label={ariaLabel}
        data-lenis-prevent
        className={[
          "inline-flex max-w-full items-center gap-5 overflow-x-auto border-b border-[var(--border-hairline)]",
          className,
        ]
          .filter(Boolean)
          .join(" ")}
      >
        {options.map((option, idx) => {
          const isActive = option.value === value;
          return (
            <button
              key={option.value}
              ref={(el) => {
                buttonRefs.current[idx] = el;
              }}
              type="button"
              role="tab"
              aria-selected={isActive}
              tabIndex={isActive ? 0 : -1}
              disabled={option.disabled}
              onClick={() => !option.disabled && onChange(option.value)}
              onKeyDown={(e) => handleKeyDown(e, idx)}
              className={[
                "relative inline-flex items-center gap-1.5 font-body font-medium transition-colors duration-150 cursor-pointer",
                "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--focus-ring)] rounded-t-[4px]",
                "disabled:opacity-45 disabled:cursor-not-allowed",
                size === "sm" ? "pb-2.5 text-[13px]" : "pb-3 text-[14px]",
                isActive
                  ? "text-[var(--text-primary)]"
                  : "text-[var(--text-muted)] hover:text-[var(--text-primary)]",
              ].join(" ")}
            >
              <span>{option.label}</span>
              {typeof option.count === "number" && (
                <span className="font-mono-data text-[11.5px] text-[var(--text-muted)]">
                  {option.count}
                </span>
              )}
              {isActive && (
                <motion.span
                  layoutId={indicatorLayoutId}
                  transition={TRANSITION_SHARED_LAYOUT}
                  className="pointer-events-none absolute inset-x-0 -bottom-px h-[2px] bg-[var(--brand-accent)]"
                />
              )}
            </button>
          );
        })}
      </div>
    );
  }

  return (
    <div
      role="tablist"
      aria-label={ariaLabel}
      data-lenis-prevent
      className={[
        "inline-flex max-w-full items-center overflow-x-auto rounded-[var(--radius-control)] border border-[var(--border-hairline)] bg-[var(--bg-subtle)] p-[3px]",
        className,
      ]
        .filter(Boolean)
        .join(" ")}
    >
      {options.map((option, idx) => {
        const isActive = option.value === value;
        return (
          <button
            key={option.value}
            ref={(el) => {
              buttonRefs.current[idx] = el;
            }}
            type="button"
            role="tab"
            aria-selected={isActive}
            tabIndex={isActive ? 0 : -1}
            disabled={option.disabled}
            onClick={() => !option.disabled && onChange(option.value)}
            onKeyDown={(e) => handleKeyDown(e, idx)}
            className={[
              "relative inline-flex items-center justify-center gap-1.5 font-body font-medium rounded-[4px] whitespace-nowrap cursor-pointer",
              "transition-colors duration-150",
              "focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[var(--focus-ring)]",
              "disabled:opacity-45 disabled:cursor-not-allowed",
              size === "sm"
                ? "px-2.5 py-1 text-[12.5px]"
                : "px-3.5 py-1.5 text-[13.5px]",
              isActive
                ? "text-[var(--text-primary)]"
                : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]",
            ].join(" ")}
          >
            {isActive && (
              <motion.span
                layoutId={indicatorLayoutId}
                transition={TRANSITION_SHARED_LAYOUT}
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 rounded-[4px] bg-[var(--bg-surface)] border border-[var(--border-hairline)] shadow-[var(--shadow-subtle)]"
              />
            )}
            <span className="relative z-10">{option.label}</span>
            {typeof option.count === "number" && (
              <span
                className={[
                  "relative z-10 font-mono-data text-[11px]",
                  isActive
                    ? "text-[var(--text-secondary)]"
                    : "text-[var(--text-muted)]",
                ].join(" ")}
              >
                {option.count}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}
