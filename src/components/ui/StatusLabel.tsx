import type { HTMLAttributes } from "react";

export type CanonicalStatus =
  | "TEMUAN"
  | "HILANG"
  | "VERIFIKASI"
  | "DIKEMBALIKAN";

export type ExtendedStatus =
  | CanonicalStatus
  | "OPEN"
  | "MATCHED"
  | "CLAIMED"
  | "RETURNED"
  | "PENDING"
  | "APPROVED"
  | "REJECTED";

type StatusTone = "returned" | "pending" | "lost" | "info" | "neutral";

interface StatusDescriptor {
  label: string;
  tone: StatusTone;
  marker: "solid" | "ring" | "diamond" | "bar";
}

const STATUS_MAP: Record<ExtendedStatus, StatusDescriptor> = {
  TEMUAN: { label: "Temuan", tone: "returned", marker: "solid" },
  HILANG: { label: "Hilang", tone: "lost", marker: "solid" },
  VERIFIKASI: { label: "Verifikasi", tone: "pending", marker: "solid" },
  DIKEMBALIKAN: { label: "Dikembalikan", tone: "returned", marker: "solid" },

  OPEN: { label: "Aktif", tone: "info", marker: "solid" },
  MATCHED: { label: "Ada Kecocokan", tone: "pending", marker: "solid" },
  CLAIMED: { label: "Verifikasi Klaim", tone: "pending", marker: "ring" },
  RETURNED: { label: "Dikembalikan", tone: "returned", marker: "solid" },
  PENDING: { label: "Menunggu Verifikasi", tone: "pending", marker: "solid" },
  APPROVED: { label: "Disetujui", tone: "returned", marker: "solid" },
  REJECTED: { label: "Ditolak", tone: "lost", marker: "bar" },
};

const TONE_INLINE_LIGHT: Record<StatusTone, string> = {
  returned: "text-[var(--status-returned)]",
  pending: "text-[var(--status-pending)]",
  lost: "text-[var(--status-lost)]",
  info: "text-[var(--status-info)]",
  neutral: "text-[var(--text-secondary)]",
};

const TONE_INLINE_ON_INK: Record<StatusTone, string> = {
  returned: "text-[#6EE7B7]",
  pending: "text-[var(--brand-accent-bright)]",
  lost: "text-[#FCA5A5]",
  info: "text-[#93C5FD]",
  neutral: "text-[var(--text-on-ink-muted)]",
};

const TONE_FRAMED: Record<StatusTone, string> = {
  returned:
    "text-[var(--status-returned)] bg-[var(--status-returned-bg)] border-[var(--status-returned-border)]",
  pending:
    "text-[var(--status-pending)] bg-[var(--status-pending-bg)] border-[var(--status-pending-border)]",
  lost: "text-[var(--status-lost)] bg-[var(--status-lost-bg)] border-[var(--status-lost-border)]",
  info: "text-[var(--status-info)] bg-[var(--status-info-bg)] border-[var(--status-info-border)]",
  neutral:
    "text-[var(--text-secondary)] bg-[var(--bg-subtle)] border-[var(--border-hairline)]",
};

export interface StatusLabelProps extends HTMLAttributes<HTMLSpanElement> {
  status: ExtendedStatus;
  label?: string;
  appearance?: "inline" | "framed";
  onInk?: boolean;
  showMarker?: boolean;
}

function StatusMarker({ marker }: { marker: StatusDescriptor["marker"] }) {
  if (marker === "diamond") {
    return (
      <span
        aria-hidden="true"
        className="inline-block h-[6px] w-[6px] shrink-0 rotate-45 bg-current"
      />
    );
  }
  if (marker === "ring") {
    return (
      <span
        aria-hidden="true"
        className="inline-block h-[7px] w-[7px] shrink-0 rounded-full border-[1.5px] border-current"
      />
    );
  }
  if (marker === "bar") {
    return (
      <span
        aria-hidden="true"
        className="inline-block h-[2px] w-[7px] shrink-0 bg-current"
      />
    );
  }
  return (
    <span
      aria-hidden="true"
      className="inline-block h-[6px] w-[6px] shrink-0 rounded-full bg-current"
    />
  );
}

export function StatusLabel({
  status,
  label,
  appearance = "inline",
  onInk = false,
  showMarker = true,
  className = "",
  ...rest
}: StatusLabelProps) {
  const descriptor = STATUS_MAP[status] ?? {
    label: status,
    tone: "neutral" as const,
    marker: "solid" as const,
  };

  const displayLabel = label ?? descriptor.label;

  const toneClass =
    appearance === "framed"
      ? `${TONE_FRAMED[descriptor.tone]} border rounded-[6px] px-2.5 py-1`
      : onInk
        ? TONE_INLINE_ON_INK[descriptor.tone]
        : TONE_INLINE_LIGHT[descriptor.tone];

  return (
    <span
      data-status={status}
      className={[
        "inline-flex items-center gap-1.5 font-body text-[11.5px] font-semibold leading-none whitespace-nowrap",
        toneClass,
        className,
      ]
        .filter(Boolean)
        .join(" ")}
      {...rest}
    >
      {showMarker && <StatusMarker marker={descriptor.marker} />}
      <span>{displayLabel}</span>
    </span>
  );
}
