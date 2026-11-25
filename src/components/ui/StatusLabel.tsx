import type { HTMLAttributes } from "react";

export type CanonicalStatus =
  | "TEMUAN"
  | "HILANG"
  | "VERIFIKASI"
  | "DIKEMBALIKAN"
  | "COMMIT"
  | "ACTIVE"
  | "ABORTED";

export type ExtendedStatus =
  | CanonicalStatus
  | "OPEN"
  | "MATCHED"
  | "CLAIMED"
  | "RETURNED"
  | "PENDING"
  | "APPROVED"
  | "REJECTED"
  | "BEGIN"
  | "UPDATE"
  | "ABORT"
  | "CHECKPOINT"
  | "CLR";

type StatusTone = "returned" | "pending" | "lost" | "info" | "neutral";

interface StatusDescriptor {
  label: string;
  tone: StatusTone;
  marker: "solid" | "ring" | "diamond" | "bar";
}

const STATUS_MAP: Record<ExtendedStatus, StatusDescriptor> = {
  // Status utama FindIt & WAL
  TEMUAN: { label: "TEMUAN", tone: "returned", marker: "solid" },
  HILANG: { label: "HILANG", tone: "lost", marker: "diamond" },
  VERIFIKASI: { label: "VERIFIKASI", tone: "pending", marker: "ring" },
  DIKEMBALIKAN: { label: "DIKEMBALIKAN", tone: "returned", marker: "solid" },
  COMMIT: { label: "COMMIT", tone: "returned", marker: "solid" },
  ACTIVE: { label: "ACTIVE", tone: "pending", marker: "ring" },
  ABORTED: { label: "ABORTED", tone: "lost", marker: "bar" },

  // Alias entitas OLTP & WAL dari shared/types.ts
  OPEN: { label: "TERBUKA", tone: "info", marker: "ring" },
  MATCHED: { label: "COCOK", tone: "pending", marker: "solid" },
  CLAIMED: { label: "VERIFIKASI", tone: "pending", marker: "ring" },
  RETURNED: { label: "DIKEMBALIKAN", tone: "returned", marker: "solid" },
  PENDING: { label: "VERIFIKASI", tone: "pending", marker: "ring" },
  APPROVED: { label: "DISETUJUI", tone: "returned", marker: "solid" },
  REJECTED: { label: "DITOLAK", tone: "lost", marker: "bar" },
  BEGIN: { label: "BEGIN", tone: "info", marker: "ring" },
  UPDATE: { label: "UPDATE", tone: "pending", marker: "diamond" },
  ABORT: { label: "ABORTED", tone: "lost", marker: "bar" },
  CHECKPOINT: { label: "CHECKPOINT", tone: "info", marker: "solid" },
  CLR: { label: "CLR", tone: "neutral", marker: "diamond" },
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
  /** Teks khusus bila ingin mengganti label baku */
  label?: string;
  /**
   * "inline" (default): disiplin tipografi zero-pill untuk kartu & header.
   * "framed": bingkai hairline tipis 4px untuk tabel WAL/audit padat.
   */
  appearance?: "inline" | "framed";
  /** Aktifkan bila dirender di atas permukaan gelap `--bg-ink-slab` */
  onInk?: boolean;
  /** Tampilkan penanda geometris statis untuk membantu keterbacaan buta warna */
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

/**
 * Indikator status semantik FindIt dengan teks eksplisit dan penanda bentuk
 * geometris statis (ramah buta warna, zero-pill, tanpa animasi berkedip).
 */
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
      ? `${TONE_FRAMED[descriptor.tone]} border rounded-[4px] px-1.5 py-0.5`
      : onInk
        ? TONE_INLINE_ON_INK[descriptor.tone]
        : TONE_INLINE_LIGHT[descriptor.tone];

  return (
    <span
      data-status={status}
      className={[
        "inline-flex items-center gap-1.5 font-mono-data text-[11px] font-semibold leading-none tracking-[0.06em] uppercase whitespace-nowrap",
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
