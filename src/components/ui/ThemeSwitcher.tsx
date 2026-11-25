import {
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
  type KeyboardEvent,
} from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion } from "motion/react";
import { Check, ChevronDown, Palette } from "lucide-react";
import {
  useTheme,
  type ThemePreset,
  type ThemePresetMeta,
} from "../../context/ThemeContext";
import {
  DURATION_EXIT_FEEDBACK,
  DURATION_FEEDBACK,
  EASE_DECEL,
  EASE_EXIT,
} from "../../motion/presets";

export interface ThemeSwitcherProps {
  /**
   * "popover" (default): tombol ringkas dengan menu mengambang berbasis Portal
   *   agar tidak pernah terpotong oleh header/sidebar `overflow: hidden`.
   * "segmented": pemilih 3 preset sebaris untuk panel pengaturan atau drawer mobile.
   */
  variant?: "popover" | "segmented";
  /** Tampilkan versi ringkas hanya warna swatch + chevron pada top bar padat */
  compact?: boolean;
  /** Penjajaran menu popover terhadap tombol pemicu */
  align?: "left" | "right";
  className?: string;
}

function SwatchTrio({ swatches }: { swatches: ThemePresetMeta["swatches"] }) {
  return (
    <span className="inline-flex items-center gap-[3px]" aria-hidden="true">
      <span
        className="h-2.5 w-2.5 rounded-[2px] border border-black/15"
        style={{ backgroundColor: swatches[0] }}
      />
      <span
        className="h-2.5 w-2.5 rounded-[2px] border border-black/15"
        style={{ backgroundColor: swatches[2] }}
      />
      <span
        className="h-2.5 w-2.5 rounded-[2px] border border-black/15"
        style={{ backgroundColor: swatches[3] }}
      />
    </span>
  );
}

export function ThemeSwitcher({
  variant = "popover",
  compact = false,
  align = "right",
  className = "",
}: ThemeSwitcherProps) {
  const { theme, setTheme, presetMeta, presets } = useTheme();
  const [open, setOpen] = useState(false);
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const menuRef = useRef<HTMLDivElement | null>(null);
  const optionRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const [coords, setCoords] = useState<{ top: number; left: number; width: number }>({
    top: 0,
    left: 0,
    width: 268,
  });
  const menuId = useId();

  const updatePosition = useCallback(() => {
    const trigger = triggerRef.current;
    if (!trigger) return;
    const rect = trigger.getBoundingClientRect();
    const menuWidth = 272;
    const viewportWidth = window.innerWidth;
    const rawLeft =
      align === "right" ? rect.right - menuWidth : rect.left;
    const clampedLeft = Math.max(
      12,
      Math.min(rawLeft, viewportWidth - menuWidth - 12),
    );
    setCoords({
      top: rect.bottom + 8,
      left: clampedLeft,
      width: menuWidth,
    });
  }, [align]);

  useEffect(() => {
    if (!open) return;
    updatePosition();

    const handlePointerDown = (event: MouseEvent) => {
      const target = event.target as Node;
      if (
        triggerRef.current?.contains(target) ||
        menuRef.current?.contains(target)
      ) {
        return;
      }
      setOpen(false);
    };

    const handleKeyDown = (event: globalThis.KeyboardEvent) => {
      if (event.key === "Escape") {
        setOpen(false);
        triggerRef.current?.focus();
      }
    };

    window.addEventListener("mousedown", handlePointerDown);
    window.addEventListener("keydown", handleKeyDown);
    window.addEventListener("resize", updatePosition);
    window.addEventListener("scroll", updatePosition, true);

    return () => {
      window.removeEventListener("mousedown", handlePointerDown);
      window.removeEventListener("keydown", handleKeyDown);
      window.removeEventListener("resize", updatePosition);
      window.removeEventListener("scroll", updatePosition, true);
    };
  }, [open, updatePosition]);

  // Fokuskan preset aktif ketika menu dibuka
  useEffect(() => {
    if (!open) return;
    const activeIndex = presets.findIndex((p) => p.id === theme);
    const frame = window.requestAnimationFrame(() => {
      optionRefs.current[Math.max(0, activeIndex)]?.focus();
    });
    return () => window.cancelAnimationFrame(frame);
  }, [open, presets, theme]);

  const handleMenuKeyDown = (
    event: KeyboardEvent<HTMLButtonElement>,
    index: number,
  ) => {
    if (event.key === "ArrowDown") {
      event.preventDefault();
      optionRefs.current[(index + 1) % presets.length]?.focus();
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      optionRefs.current[(index - 1 + presets.length) % presets.length]?.focus();
    } else if (event.key === "Home") {
      event.preventDefault();
      optionRefs.current[0]?.focus();
    } else if (event.key === "End") {
      event.preventDefault();
      optionRefs.current[presets.length - 1]?.focus();
    }
  };

  const selectPreset = (next: ThemePreset) => {
    setTheme(next);
    setOpen(false);
    triggerRef.current?.focus();
  };

  if (variant === "segmented") {
    return (
      <div
        role="radiogroup"
        aria-label="Pilih preset tema FindIt"
        className={[
          "grid grid-cols-3 gap-1.5 rounded-[var(--radius-control)] border border-[var(--border-hairline)] bg-[var(--bg-subtle)] p-1",
          className,
        ]
          .filter(Boolean)
          .join(" ")}
      >
        {presets.map((preset) => {
          const active = preset.id === theme;
          return (
            <button
              key={preset.id}
              type="button"
              role="radio"
              aria-checked={active}
              onClick={() => setTheme(preset.id)}
              className={[
                "flex flex-col items-center gap-1.5 rounded-[4px] px-2 py-2 text-center transition-colors duration-150 cursor-pointer",
                "focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[var(--focus-ring)]",
                active
                  ? "bg-[var(--bg-surface)] text-[var(--text-primary)] border border-[var(--border-hairline)] shadow-[var(--shadow-subtle)]"
                  : "text-[var(--text-secondary)] border border-transparent hover:text-[var(--text-primary)]",
              ].join(" ")}
            >
              <SwatchTrio swatches={preset.swatches} />
              <span className="font-body text-[11.5px] font-medium leading-none">
                {preset.shortLabel}
              </span>
            </button>
          );
        })}
      </div>
    );
  }

  return (
    <div className={["relative inline-flex", className].filter(Boolean).join(" ")}>
      <button
        ref={triggerRef}
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? menuId : undefined}
        aria-label={`Preset tema aktif: ${presetMeta.label}. Klik untuk mengganti tema.`}
        onClick={() => setOpen((prev) => !prev)}
        className={[
          "inline-flex h-9 items-center gap-2 rounded-[var(--radius-control)] border border-[var(--border-hairline)]",
          "bg-[var(--bg-surface)] px-2.5 text-[12.5px] font-medium text-[var(--text-secondary)]",
          "hover:border-[var(--border-strong)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]",
          "transition-colors duration-150 cursor-pointer",
          "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--focus-ring)]",
        ].join(" ")}
      >
        <SwatchTrio swatches={presetMeta.swatches} />
        {!compact && (
          <span className="hidden xl:inline">{presetMeta.shortLabel}</span>
        )}
        <ChevronDown
          className={[
            "h-3.5 w-3.5 text-[var(--text-muted)] transition-transform duration-150 motion-reduce:transition-none",
            open ? "rotate-180" : "",
          ].join(" ")}
          aria-hidden="true"
        />
      </button>

      {typeof document !== "undefined"
        ? createPortal(
            <AnimatePresence>
              {open && (
                <motion.div
                  ref={menuRef}
                  id={menuId}
                  role="menu"
                  aria-label="Preset tema tampilan"
                  data-lenis-prevent
                  initial={{ opacity: 0, y: -4 }}
                  animate={{
                    opacity: 1,
                    y: 0,
                    transition: { duration: DURATION_FEEDBACK, ease: EASE_DECEL },
                  }}
                  exit={{
                    opacity: 0,
                    y: -3,
                    transition: {
                      duration: DURATION_EXIT_FEEDBACK,
                      ease: EASE_EXIT,
                    },
                  }}
                  style={{
                    position: "fixed",
                    top: coords.top,
                    left: coords.left,
                    width: coords.width,
                  }}
                  className="z-50 rounded-[var(--radius-card)] border border-[var(--border-strong)] bg-[var(--bg-surface)] p-1.5 shadow-[var(--shadow-popover)]"
                >
                  <div className="flex items-center gap-1.5 border-b border-[var(--border-hairline)] px-2.5 py-2">
                    <Palette
                      className="h-3.5 w-3.5 text-[var(--text-muted)]"
                      aria-hidden="true"
                    />
                    <span className="font-mono-data text-[10.5px] font-semibold tracking-[0.06em] uppercase text-[var(--text-muted)]">
                      Preset Tema CSS
                    </span>
                  </div>

                  <div className="mt-1 space-y-0.5">
                    {presets.map((preset, idx) => {
                      const active = preset.id === theme;
                      return (
                        <button
                          key={preset.id}
                          ref={(el) => {
                            optionRefs.current[idx] = el;
                          }}
                          type="button"
                          role="menuitemradio"
                          aria-checked={active}
                          onClick={() => selectPreset(preset.id)}
                          onKeyDown={(e) => handleMenuKeyDown(e, idx)}
                          className={[
                            "flex w-full items-start gap-2.5 rounded-[4px] px-2.5 py-2 text-left transition-colors duration-150 cursor-pointer",
                            "focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[var(--focus-ring)]",
                            active
                              ? "bg-[var(--brand-primary-soft)] text-[var(--text-primary)]"
                              : "text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]",
                          ].join(" ")}
                        >
                          <div className="mt-1 shrink-0">
                            <SwatchTrio swatches={preset.swatches} />
                          </div>
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-[13px] font-semibold text-[var(--text-primary)]">
                                {preset.label}
                              </span>
                              {active && (
                                <Check
                                  className="h-3.5 w-3.5 shrink-0 text-[var(--brand-primary)]"
                                  aria-hidden="true"
                                />
                              )}
                            </div>
                            <p className="mt-0.5 text-[11.5px] leading-snug text-[var(--text-muted)]">
                              {preset.description}
                            </p>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </motion.div>
              )}
            </AnimatePresence>,
            document.body,
          )
        : null}
    </div>
  );
}
