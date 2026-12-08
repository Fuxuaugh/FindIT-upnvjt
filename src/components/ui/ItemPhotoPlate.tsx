import { useEffect, useRef, useState, type ReactNode } from "react";
import type { ItemCategory } from "../../../shared/types";

export interface ItemPhotoPlateProps {
  src?: string | null;
  alt: string;
  category?: ItemCategory | string;
  buildingCode?: string;
  /** Render bingkai border dan sudut kartu standar (matikan jika flush di atas kartu) */
  framed?: boolean;
  /** Aktifkan bila ditampilkan di atas permukaan gelap `--bg-ink-slab` */
  onInk?: boolean;
  /** Prioritas pemuatan gambar (untuk foto utama di first viewport) */
  priority?: boolean;
  /** Mode ringkas untuk thumbnail kecil (<= 140px): tampilkan ikon saja tanpa teks */
  compact?: boolean;
  /** Slot opsional di sudut kanan atas (mis. penanda arsip) */
  overlaySlot?: ReactNode;
  className?: string;
}

/**
 * Ilustrasi garis arsitektural presisi (1.25px stroke konsisten) untuk fallback
 * dokumenter saat foto barang belum tersedia atau gagal dimuat.
 */
function CategorySchematicSvg({ category }: { category?: string }) {
  const common = {
    viewBox: "0 0 80 60",
    fill: "none",
    xmlns: "http://www.w3.org/2000/svg",
    className: "w-16 h-12",
    "aria-hidden": true as const,
  };

  switch (category) {
    case "Elektronik":
      return (
        <svg {...common}>
          <rect
            x="16"
            y="14"
            width="48"
            height="30"
            rx="2.5"
            stroke="currentColor"
            strokeWidth="1.25"
          />
          <line x1="22" y1="22" x2="58" y2="22" stroke="currentColor" strokeWidth="1" opacity="0.45" />
          <line x1="10" y1="48" x2="70" y2="48" stroke="currentColor" strokeWidth="1.25" />
          <circle cx="40" cy="33" r="4" stroke="currentColor" strokeWidth="1.25" />
        </svg>
      );

    case "Dokumen/KTM":
      return (
        <svg {...common}>
          <rect
            x="14"
            y="13"
            width="52"
            height="34"
            rx="2.5"
            stroke="currentColor"
            strokeWidth="1.25"
          />
          <rect
            x="20"
            y="20"
            width="13"
            height="16"
            rx="1.5"
            stroke="currentColor"
            strokeWidth="1.25"
          />
          <line x1="38" y1="22" x2="59" y2="22" stroke="currentColor" strokeWidth="1.25" />
          <line x1="38" y1="28" x2="55" y2="28" stroke="currentColor" strokeWidth="1.1" opacity="0.65" />
          <line x1="38" y1="34" x2="50" y2="34" stroke="currentColor" strokeWidth="1.1" opacity="0.45" />
        </svg>
      );

    case "Kunci":
      return (
        <svg {...common}>
          <circle cx="28" cy="30" r="10" stroke="currentColor" strokeWidth="1.25" />
          <circle cx="28" cy="30" r="3.5" stroke="currentColor" strokeWidth="1.1" opacity="0.65" />
          <path
            d="M38 30H64M54 30V37M60 30V35"
            stroke="currentColor"
            strokeWidth="1.25"
            strokeLinecap="square"
          />
        </svg>
      );

    case "Dompet/Tas":
      return (
        <svg {...common}>
          <rect
            x="16"
            y="16"
            width="48"
            height="30"
            rx="2.5"
            stroke="currentColor"
            strokeWidth="1.25"
          />
          <path d="M16 25H64" stroke="currentColor" strokeWidth="1.1" opacity="0.55" />
          <rect
            x="45"
            y="27"
            width="19"
            height="9"
            rx="1.5"
            stroke="currentColor"
            strokeWidth="1.25"
          />
          <circle cx="50.5" cy="31.5" r="1.5" fill="currentColor" />
        </svg>
      );

    case "Buku/ATK":
      return (
        <svg {...common}>
          <path
            d="M16 14H38C40 14 40 16 40 18V46C40 44 38 43 36 43H16V14Z"
            stroke="currentColor"
            strokeWidth="1.25"
          />
          <path
            d="M64 14H42C40 14 40 16 40 18V46C40 44 42 43 44 43H64V14Z"
            stroke="currentColor"
            strokeWidth="1.25"
          />
          <line x1="21" y1="22" x2="34" y2="22" stroke="currentColor" strokeWidth="1" opacity="0.55" />
          <line x1="46" y1="22" x2="59" y2="22" stroke="currentColor" strokeWidth="1" opacity="0.55" />
          <line x1="46" y1="28" x2="56" y2="28" stroke="currentColor" strokeWidth="1" opacity="0.45" />
        </svg>
      );

    default:
      return (
        <svg {...common}>
          <rect
            x="22"
            y="12"
            width="36"
            height="36"
            rx="2.5"
            stroke="currentColor"
            strokeWidth="1.25"
          />
          <line x1="22" y1="22" x2="58" y2="22" stroke="currentColor" strokeWidth="1" opacity="0.45" />
          <path
            d="M32 35L38 29L43 34L48 28L53 35"
            stroke="currentColor"
            strokeWidth="1.25"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      );
  }
}

/**
 * Container foto dokumenter barang berasio ketat 4:3 dengan fallback ilustratif
 * arsitektural apabila gambar kosong atau gagal dimuat (zero broken images).
 */
export function ItemPhotoPlate({
  src,
  alt,
  category,
  buildingCode,
  framed = true,
  onInk = false,
  priority = false,
  compact = false,
  overlaySlot,
  className = "",
}: ItemPhotoPlateProps) {
  const imgRef = useRef<HTMLImageElement | null>(null);
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const [loadedSrc, setLoadedSrc] = useState<string | null>(null);

  const normalizedSrc = src && src.trim().length > 0 ? src.trim() : null;
  const failed = normalizedSrc !== null && failedSrc === normalizedSrc;
  const loaded = normalizedSrc !== null && loadedSrc === normalizedSrc;

  useEffect(() => {
    if (!normalizedSrc) return;
    const img = imgRef.current;
    if (img && img.complete && img.naturalWidth > 0) {
      setLoadedSrc(normalizedSrc);
    }
  }, [normalizedSrc]);

  const showImage = Boolean(normalizedSrc && !failed);

  return (
    <div
      className={[
        "relative aspect-[4/3] w-full overflow-hidden select-none",
        onInk
          ? "bg-[var(--bg-ink-card)] text-[var(--text-on-ink-muted)]"
          : "bg-[var(--bg-subtle)] text-[var(--text-muted)]",
        framed
          ? onInk
            ? "rounded-[var(--radius-card)] border border-[var(--border-ink)]"
            : "rounded-[var(--radius-card)] border border-[var(--border-hairline)]"
          : "",
        className,
      ]
        .filter(Boolean)
        .join(" ")}
    >
      {showImage ? (
        <>
          {!loaded && (
            <div
              aria-hidden="true"
              className={[
                "absolute inset-0",
                onInk ? "bg-[var(--bg-ink-elevated)]" : "bg-[var(--bg-subtle)]",
              ].join(" ")}
            />
          )}
          <img
            ref={imgRef}
            src={normalizedSrc as string}
            alt={alt}
            loading={priority ? "eager" : "lazy"}
            decoding={priority ? "sync" : "async"}
            onLoad={() => setLoadedSrc(normalizedSrc)}
            onError={() => setFailedSrc(normalizedSrc)}
            className="relative z-[1] h-full w-full object-cover"
          />
        </>
      ) : (
        <div
          role="img"
          aria-label={`Arsip tanpa foto: ${alt}`}
          className={[
            "relative flex h-full w-full flex-col items-center justify-center text-center",
            compact ? "p-2" : "p-4",
            onInk ? "bg-[var(--bg-ink-card)]" : "bg-[var(--bg-subtle)]",
          ].join(" ")}
        >
          <div
            className={[
              compact ? "scale-75" : "",
              onInk
                ? "text-[var(--brand-accent-bright)] opacity-80"
                : "text-[var(--brand-primary)] opacity-75",
            ]
              .filter(Boolean)
              .join(" ")}
          >
            <CategorySchematicSvg category={category} />
          </div>

          {!compact && (
            <>
              <p
                className={[
                  "mt-2.5 text-[11.5px] font-semibold tracking-[0.02em]",
                  onInk
                    ? "text-[var(--text-on-ink)]"
                    : "text-[var(--text-secondary)]",
                ].join(" ")}
              >
                Arsip Tanpa Foto · {category ?? "Barang Kampus"}
              </p>
              {buildingCode && (
                <p
                  className={[
                    "mt-0.5 text-[11px]",
                    onInk
                      ? "text-[var(--text-on-ink-muted)]"
                      : "text-[var(--text-muted)]",
                  ].join(" ")}
                >
                  Zona {buildingCode}
                </p>
              )}
            </>
          )}
        </div>
      )}

      {overlaySlot && (
        <div className="pointer-events-none absolute inset-x-2.5 top-2.5 flex justify-end">
          <div className="pointer-events-auto">{overlaySlot}</div>
        </div>
      )}
    </div>
  );
}
