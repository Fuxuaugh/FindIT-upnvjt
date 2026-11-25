import { useMemo } from "react";
import { motion } from "motion/react";
import type { OlapLocationGrain, OlapQueryRow } from "../../../../shared/types";
import {
  DURATION_OPERATE,
  EASE_DECEL,
  getStaggerDelay,
  usePrefersReducedMotion,
} from "../../../motion/presets";

export interface OlapBarChartProps {
  rows: OlapQueryRow[];
  locationGrain: OlapLocationGrain;
}

interface ChartDatum {
  label: string;
  jumlahKasus: number;
  jumlahDikembalikan: number;
  tingkatKembaliPersen: number;
}

export function OlapBarChart({ rows, locationGrain }: OlapBarChartProps) {
  const reducedMotion = usePrefersReducedMotion();

  const chartData = useMemo<ChartDatum[]>(() => {
    // Prioritaskan subtotal per lokasi (mask === 3: lokasi != null, waktu == null, kategori == null)
    const locationTotals = rows.filter(
      (r) => r.lokasi !== null && r.waktu === null && r.kategori === null,
    );

    if (locationTotals.length > 0) {
      return locationTotals
        .slice()
        .sort((a, b) => b.jumlahKasus - a.jumlahKasus)
        .slice(0, 9)
        .map((r) => ({
          label: r.lokasi ?? "Lainnya",
          jumlahKasus: r.jumlahKasus,
          jumlahDikembalikan: r.jumlahDikembalikan,
          tingkatKembaliPersen: r.tingkatKembaliPersen,
        }));
    }

    // Fallback untuk mode GROUPING SETS: agregasi dari baris (lokasi, waktu) atau detail
    const byLokasi = new Map<string, { kasus: number; kembali: number }>();
    const preferredRows = rows.filter((r) => r.lokasi !== null && r.kategori === null);
    const sourceRows =
      preferredRows.length > 0
        ? preferredRows
        : rows.filter((r) => !r.isGrandTotal && !r.isSubtotal);

    for (const r of sourceRows) {
      const key = r.lokasi ?? r.kategori ?? r.waktu ?? "Semua";
      const prev = byLokasi.get(key) ?? { kasus: 0, kembali: 0 };
      prev.kasus += r.jumlahKasus;
      prev.kembali += r.jumlahDikembalikan;
      byLokasi.set(key, prev);
    }

    return Array.from(byLokasi.entries())
      .map(([label, v]) => ({
        label,
        jumlahKasus: v.kasus,
        jumlahDikembalikan: v.kembali,
        tingkatKembaliPersen:
          v.kasus > 0 ? Math.round((v.kembali / v.kasus) * 1000) / 10 : 0,
      }))
      .sort((a, b) => b.jumlahKasus - a.jumlahKasus)
      .slice(0, 9);
  }, [rows]);

  const maxCases = useMemo(
    () => Math.max(1, ...chartData.map((d) => d.jumlahKasus)),
    [chartData],
  );

  if (chartData.length === 0) {
    return null;
  }

  return (
    <section
      aria-label="Grafik komparatif hasil OLAP"
      className="rounded-[var(--radius-card)] border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-4 sm:p-5"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border-hairline)] pb-3">
        <div>
          <h3 className="font-body text-[14.5px] font-semibold text-[var(--text-primary)]">
            Komparasi Kasus per{" "}
            {locationGrain === "fakultas_zona" ? "Zona Fakultas" : "Gedung Kampus"}
          </h3>
          <p className="mt-0.5 text-[12.5px] text-[var(--text-secondary)]">
            Membandingkan total kasus tercatat terhadap jumlah barang yang telah dikembalikan.
          </p>
        </div>

        <div className="flex items-center gap-4 font-mono-data text-[11px] text-[var(--text-secondary)]">
          <span className="inline-flex items-center gap-1.5">
            <span
              aria-hidden="true"
              className="inline-block h-2.5 w-2.5 rounded-[2px] bg-[var(--brand-primary)]"
            />
            Total Kasus
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span
              aria-hidden="true"
              className="inline-block h-2.5 w-2.5 rounded-[2px] bg-[var(--brand-accent)]"
            />
            Dikembalikan
          </span>
        </div>
      </div>

      <div className="mt-4 space-y-3">
        {chartData.map((datum, idx) => {
          const totalRatio = Math.max(0.03, datum.jumlahKasus / maxCases);
          const returnedRatio =
            datum.jumlahDikembalikan > 0
              ? Math.max(0.02, datum.jumlahDikembalikan / maxCases)
              : 0;
          const delay = reducedMotion ? 0 : getStaggerDelay(idx, chartData.length, 0.03);

          return (
            <div key={datum.label} className="space-y-1">
              <div className="flex items-baseline justify-between gap-2 text-[12.5px]">
                <span className="truncate font-medium text-[var(--text-primary)]">
                  {datum.label}
                </span>
                <span className="shrink-0 font-mono-data text-[11.5px] text-[var(--text-secondary)]">
                  {datum.jumlahKasus} kasus · {datum.jumlahDikembalikan} kembali (
                  {datum.tingkatKembaliPersen.toFixed(1)}%)
                </span>
              </div>

              <div className="relative h-5 w-full overflow-hidden rounded-[4px] border border-[var(--border-hairline)] bg-[var(--bg-subtle)]">
                {/* Bar total kasus */}
                <motion.div
                  initial={{ scaleX: reducedMotion ? totalRatio : 0 }}
                  animate={{ scaleX: totalRatio }}
                  transition={{
                    duration: reducedMotion ? 0.1 : DURATION_OPERATE * 1.4,
                    delay,
                    ease: EASE_DECEL,
                  }}
                  style={{ transformOrigin: "left center" }}
                  className="absolute inset-y-0 left-0 w-full bg-[var(--brand-primary)]/85"
                />
                {/* Bar dikembalikan */}
                {returnedRatio > 0 && (
                  <motion.div
                    initial={{ scaleX: reducedMotion ? returnedRatio : 0 }}
                    animate={{ scaleX: returnedRatio }}
                    transition={{
                      duration: reducedMotion ? 0.1 : DURATION_OPERATE * 1.6,
                      delay: delay + 0.04,
                      ease: EASE_DECEL,
                    }}
                    style={{ transformOrigin: "left center" }}
                    className="absolute inset-y-0 left-0 w-full bg-[var(--brand-accent-bright)]/90"
                  />
                )}
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
