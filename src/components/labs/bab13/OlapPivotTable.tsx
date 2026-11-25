import { useMemo, useState } from "react";
import type { OlapQueryRow } from "../../../../shared/types";
import { COPY } from "../../../content/copy";
import { SegmentedTabs } from "../../ui/SegmentedTabs";

export interface OlapPivotTableProps {
  rows: OlapQueryRow[];
  locationLabel: string;
  timeLabel: string;
}

type RowViewFilter = "ALL" | "ROLLUPS_ONLY" | "DETAIL_ONLY";

function formatMaskBits(mask: number): string {
  return mask.toString(2).padStart(3, "0");
}

export function OlapPivotTable({
  rows,
  locationLabel,
  timeLabel,
}: OlapPivotTableProps) {
  const [viewFilter, setViewFilter] = useState<RowViewFilter>("ALL");
  const headers = COPY.labs.bab13.tableHeaders;

  const summaryCounts = useMemo(() => {
    let detail = 0;
    let subtotal = 0;
    let grand = 0;
    for (const r of rows) {
      if (r.isGrandTotal) grand += 1;
      else if (r.isSubtotal) subtotal += 1;
      else detail += 1;
    }
    return { detail, subtotal, grand };
  }, [rows]);

  const visibleRows = useMemo(() => {
    if (viewFilter === "ROLLUPS_ONLY") {
      return rows.filter((r) => r.isSubtotal || r.isGrandTotal);
    }
    if (viewFilter === "DETAIL_ONLY") {
      return rows.filter((r) => !r.isSubtotal && !r.isGrandTotal);
    }
    return rows;
  }, [rows, viewFilter]);

  return (
    <section
      aria-label="Tabel Pivot Agregasi OLAP"
      className="overflow-hidden rounded-[var(--radius-card)] border border-[var(--border-hairline)] bg-[var(--bg-surface)]"
    >
      {/* Header toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-4 py-3">
        <div>
          <h3 className="font-body text-[14.5px] font-semibold text-[var(--text-primary)]">
            Tabel Pivot Hasil OLAP
          </h3>
          <p className="mt-0.5 font-mono-data text-[11px] text-[var(--text-muted)]">
            {rows.length} baris total ({summaryCounts.detail} detail · {summaryCounts.subtotal}{" "}
            subtotal · {summaryCounts.grand} grand total)
          </p>
        </div>

        <SegmentedTabs<RowViewFilter>
          size="sm"
          layoutId="olap-pivot-row-filter"
          ariaLabel="Saring jenis baris pivot"
          value={viewFilter}
          onChange={setViewFilter}
          options={[
            { value: "ALL", label: "Semua", count: rows.length },
            {
              value: "ROLLUPS_ONLY",
              label: "Subtotal & Total",
              count: summaryCounts.subtotal + summaryCounts.grand,
            },
            { value: "DETAIL_ONLY", label: "Detail", count: summaryCounts.detail },
          ]}
        />
      </div>

      {/* Scrollable data table (`data-lenis-prevent` wajib untuk kontainer scroll internal) */}
      <div
        data-lenis-prevent
        className="max-h-[440px] overflow-auto"
      >
        <table className="w-full min-w-[720px] border-collapse text-left text-[13px]">
          <thead className="sticky top-0 z-10 border-b border-[var(--border-strong)] bg-[var(--bg-subtle)]">
            <tr className="font-mono-data text-[10.5px] font-semibold tracking-[0.06em] uppercase text-[var(--text-muted)]">
              <th scope="col" className="px-4 py-2.5">
                {locationLabel}
              </th>
              <th scope="col" className="px-3 py-2.5">
                {timeLabel}
              </th>
              <th scope="col" className="px-3 py-2.5">
                {headers.kategori}
              </th>
              <th scope="col" className="px-3 py-2.5 text-center">
                Mask
              </th>
              <th scope="col" className="px-3 py-2.5 text-right">
                {headers.jumlahKasus}
              </th>
              <th scope="col" className="px-3 py-2.5 text-right">
                {headers.dikembalikan}
              </th>
              <th scope="col" className="px-3 py-2.5 text-right">
                {headers.tingkatKembali}
              </th>
              <th scope="col" className="px-4 py-2.5 text-right">
                {headers.rataDurasi}
              </th>
            </tr>
          </thead>

          <tbody className="divide-y divide-[var(--border-hairline)]">
            {visibleRows.map((row, idx) => {
              const rowClass = row.isGrandTotal
                ? "bg-[var(--brand-primary-soft)] font-semibold text-[var(--text-primary)]"
                : row.isSubtotal
                  ? "bg-[var(--brand-accent-soft)]/70 font-medium text-[var(--text-primary)]"
                  : "bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)]/70";

              return (
                <tr
                  key={`${row.lokasi ?? "ALL"}-${row.waktu ?? "ALL"}-${row.kategori ?? "ALL"}-${row.groupingMask}-${idx}`}
                  className={`transition-colors duration-150 ${rowClass}`}
                >
                  <td className="px-4 py-2.5">
                    {row.isGrandTotal ? (
                      <span className="inline-flex items-center gap-1.5 font-mono-data text-[11px] font-semibold tracking-[0.06em] uppercase text-[var(--brand-primary)]">
                        {headers.grandTotalTag}
                      </span>
                    ) : row.lokasi ? (
                      <span className="text-[var(--text-primary)]">{row.lokasi}</span>
                    ) : (
                      <span className="font-mono-data text-[11px] uppercase text-[var(--brand-accent-text)]">
                        {headers.subtotalTag} (Semua Lokasi)
                      </span>
                    )}
                  </td>

                  <td className="px-3 py-2.5">
                    {row.waktu ? (
                      <span>{row.waktu}</span>
                    ) : (
                      <span className="font-mono-data text-[11px] text-[var(--text-muted)]">
                        {row.isGrandTotal ? "Semua Waktu" : headers.subtotalTag}
                      </span>
                    )}
                  </td>

                  <td className="px-3 py-2.5">
                    {row.kategori ? (
                      <span>{row.kategori}</span>
                    ) : (
                      <span className="font-mono-data text-[11px] text-[var(--text-muted)]">
                        {row.isGrandTotal ? "Semua Kategori" : headers.subtotalTag}
                      </span>
                    )}
                  </td>

                  <td className="px-3 py-2.5 text-center">
                    <span
                      title={`GROUPING bitmask = ${row.groupingMask} (biner ${formatMaskBits(row.groupingMask)})`}
                      className="inline-block rounded-[4px] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-1.5 py-0.5 font-mono-data text-[10.5px] text-[var(--text-muted)]"
                    >
                      {formatMaskBits(row.groupingMask)}
                    </span>
                  </td>

                  <td className="px-3 py-2.5 text-right font-mono-data text-[12.5px] text-[var(--text-primary)]">
                    {row.jumlahKasus}
                  </td>

                  <td className="px-3 py-2.5 text-right font-mono-data text-[12.5px] text-[var(--status-returned)]">
                    {row.jumlahDikembalikan}
                  </td>

                  <td className="px-3 py-2.5 text-right font-mono-data text-[12.5px]">
                    {row.tingkatKembaliPersen.toFixed(1)}%
                  </td>

                  <td className="px-4 py-2.5 text-right font-mono-data text-[12.5px] text-[var(--text-secondary)]">
                    {row.rataDurasiJam !== null ? `${row.rataDurasiJam.toFixed(1)} jam` : "—"}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </section>
  );
}
