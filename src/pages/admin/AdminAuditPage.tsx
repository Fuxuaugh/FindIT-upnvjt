import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, RefreshCw, Search, X } from "lucide-react";
import type { AdminAuditLogsResponse, AuditOpType } from "../../../shared/types";
import { api, formatDateTimeId } from "../../lib/api";
import { Button } from "../../components/ui/Button";
import {
  EmptyState,
  InlineErrorBanner,
  SkeletonRows,
} from "../../components/ui/FeedbackStates";

const OP_TYPES: readonly AuditOpType[] = [
  "BEGIN",
  "UPDATE",
  "COMMIT",
  "ABORT",
  "CLR",
  "CHECKPOINT",
];

function opBadgeClass(op: AuditOpType): string {
  switch (op) {
    case "COMMIT":
      return "border-[var(--status-returned-border)] bg-[var(--status-returned-bg)] text-[var(--status-returned)]";
    case "ABORT":
      return "border-[var(--status-lost-border)] bg-[var(--status-lost-bg)] text-[var(--status-lost)]";
    case "CLR":
    case "UPDATE":
      return "border-[var(--status-pending-border)] bg-[var(--status-pending-bg)] text-[var(--status-pending)]";
    case "CHECKPOINT":
      return "border-[var(--status-info-border)] bg-[var(--status-info-bg)] text-[var(--status-info)]";
    case "BEGIN":
    default:
      return "border-[var(--border-hairline)] bg-[var(--bg-subtle)] text-[var(--text-secondary)]";
  }
}

export default function AdminAuditPage() {
  const [opType, setOpType] = useState<AuditOpType | "">("");
  const [queryText, setQueryText] = useState("");
  const [debouncedQ, setDebouncedQ] = useState("");
  const [data, setData] = useState<AdminAuditLogsResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const t = window.setTimeout(() => setDebouncedQ(queryText.trim()), 200);
    return () => window.clearTimeout(t);
  }, [queryText]);

  const loadLogs = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.getAdminAuditLogs({
        opType: opType || undefined,
        q: debouncedQ || undefined,
        limit: 100,
      });
      setData(res);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Gagal memuat riwayat transaksi.",
      );
    } finally {
      setLoading(false);
    }
  }, [opType, debouncedQ]);

  useEffect(() => {
    void loadLogs();
  }, [loadLogs]);

  return (
    <div className="space-y-6">
      {/* Header */}
      <section className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-display text-[26px] font-bold tracking-[-0.025em] text-[var(--text-primary)] sm:text-[28px]">
            Riwayat Transaksi &amp; Audit Log (<code>item_logs</code>)
          </h1>
          <p className="mt-1 text-[14px] text-[var(--text-secondary)]">
            Pencatatan kronologis berpola Write-Ahead Logging: nomor urut{" "}
            <code className="rounded bg-[var(--bg-subtle)] px-1.5 py-0.5 text-[12.5px]">
              LSN
            </code>
            ,{" "}
            <code className="rounded bg-[var(--bg-subtle)] px-1.5 py-0.5 text-[12.5px]">
              TX_ID
            </code>
            , operasi transaksi (<code>BEGIN → UPDATE → COMMIT / ABORT / CLR / CHECKPOINT</code>), serta nilai status lama → baru.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          {data && (
            <div className="rounded-[var(--radius-control)] border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3.5 py-2 text-[12.5px] tabular-nums">
              <span className="text-[var(--text-muted)]">LSN Terakhir: </span>
              <strong className="font-mono-data text-[var(--text-primary)]">
                #{data.latestLsn}
              </strong>
            </div>
          )}
          <Button
            variant="secondary"
            size="sm"
            leftIcon={<RefreshCw className="h-3.5 w-3.5" />}
            loading={loading}
            onClick={() => void loadLogs()}
          >
            Segarkan Log
          </Button>
        </div>
      </section>

      {/* Ringkasan per Operasi (Klik untuk Filter) */}
      {data && (
        <section className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
          {OP_TYPES.map((op) => {
            const found = data.summaryByOp.find((s) => s.opType === op);
            const count = found?.count ?? 0;
            const active = opType === op;
            return (
              <button
                key={op}
                type="button"
                onClick={() => setOpType(active ? "" : op)}
                className={[
                  "rounded-[var(--radius-card)] border p-3.5 text-left transition-colors cursor-pointer",
                  active
                    ? "border-[var(--brand-primary)] bg-[var(--brand-primary-soft)]"
                    : "border-[var(--border-hairline)] bg-[var(--bg-surface)] hover:bg-[var(--bg-subtle)]",
                ].join(" ")}
              >
                <span
                  className={[
                    "inline-block rounded-[5px] border px-2 py-0.5 text-[11px] font-bold",
                    opBadgeClass(op),
                  ].join(" ")}
                >
                  {op}
                </span>
                <p className="mt-2 font-display text-[22px] font-bold tabular-nums text-[var(--text-primary)]">
                  {count}
                </p>
              </button>
            );
          })}
        </section>
      )}

      {/* Filter & Pencarian */}
      <section className="flex flex-col gap-3 rounded-[var(--radius-card)] border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-4 sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]" />
          <input
            type="search"
            value={queryText}
            onChange={(e) => setQueryText(e.target.value)}
            placeholder="Cari TX_ID (mis. TX-VER), nomor LSN, nama barang, atau catatan..."
            className="h-9 w-full rounded-[var(--radius-control)] border border-[var(--border-hairline)] bg-[var(--bg-subtle)] pl-9 pr-8 text-[13px] text-[var(--text-primary)]"
          />
          {queryText && (
            <button
              type="button"
              onClick={() => setQueryText("")}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
              aria-label="Hapus kata kunci"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>

        <select
          aria-label="Filter jenis operasi log"
          value={opType}
          onChange={(e) => setOpType(e.target.value as AuditOpType | "")}
          className="h-9 rounded-[var(--radius-control)] border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-3 text-[13px] text-[var(--text-primary)] sm:w-[190px]"
        >
          <option value="">Semua Operasi</option>
          {OP_TYPES.map((op) => (
            <option key={op} value={op}>
              {op}
            </option>
          ))}
        </select>
      </section>

      {error && (
        <InlineErrorBanner
          title="Gagal memuat log audit"
          message={error}
          onRetry={() => void loadLogs()}
        />
      )}

      {/* Tabel Log Transaksi */}
      {loading && !data ? (
        <SkeletonRows rows={6} columns={5} label="Memuat catatan transaksi..." />
      ) : data && data.logs.length === 0 ? (
        <EmptyState
          title="Tidak ada log transaksi yang cocok"
          description="Coba hapus kata kunci pencarian atau pilih filter 'Semua Operasi'."
          actionLabel="Reset Filter"
          onAction={() => {
            setOpType("");
            setQueryText("");
          }}
        />
      ) : data ? (
        <section className="overflow-hidden rounded-[var(--radius-card)] border border-[var(--border-hairline)] bg-[var(--bg-surface)] shadow-[var(--shadow-subtle)]">
          <div className="flex items-center justify-between border-b border-[var(--border-hairline)] px-5 py-3 text-[12.5px] text-[var(--text-muted)]">
            <span>
              Menampilkan <strong className="text-[var(--text-primary)]">{data.logs.length}</strong>{" "}
              dari <strong className="text-[var(--text-primary)]">{data.total}</strong> catatan log (diurutkan LSN terbaru)
            </span>
            <span>Transaksi atomik ACID</span>
          </div>

          <div className="overflow-x-auto" data-lenis-prevent>
            <table className="w-full border-collapse text-left text-[13px]">
              <thead>
                <tr className="border-b border-[var(--border-hairline)] bg-[var(--bg-subtle)] text-[11.5px] font-semibold text-[var(--text-secondary)]">
                  <th className="px-4 py-3">LSN</th>
                  <th className="px-4 py-3">TX ID</th>
                  <th className="px-4 py-3">Operasi</th>
                  <th className="px-4 py-3">Transisi (V1 → V2)</th>
                  <th className="px-4 py-3">Barang &amp; Catatan</th>
                  <th className="px-4 py-3">Aktor</th>
                  <th className="px-4 py-3 whitespace-nowrap">Waktu</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-hairline)]">
                {data.logs.map((log) => (
                  <tr
                    key={log.id}
                    className="align-top hover:bg-[var(--bg-subtle)]/40"
                  >
                    <td className="px-4 py-3 font-mono-data font-bold text-[var(--text-primary)] whitespace-nowrap">
                      #{log.lsn}
                    </td>
                    <td className="px-4 py-3 font-mono-data text-[12px] text-[var(--text-secondary)] whitespace-nowrap">
                      {log.txId}
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      <span
                        className={[
                          "inline-block rounded-[5px] border px-2 py-0.5 text-[11px] font-bold",
                          opBadgeClass(log.opType),
                        ].join(" ")}
                      >
                        {log.opType}
                      </span>
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap font-mono-data text-[12px]">
                      {log.statusSebelum || log.statusSesudah ? (
                        <span className="inline-flex items-center gap-1 text-[var(--text-primary)]">
                          <span className="text-[var(--text-muted)]">
                            {log.statusSebelum ?? "NULL"}
                          </span>
                          <ArrowRight className="h-3 w-3 text-[var(--text-muted)]" />
                          <strong>{log.statusSesudah ?? "NULL"}</strong>
                        </span>
                      ) : (
                        <span className="text-[var(--text-muted)]">—</span>
                      )}
                    </td>
                    <td className="px-4 py-3 min-w-[240px]">
                      {log.itemId && log.itemNama && (
                        <Link
                          to={`/katalog/${log.itemId}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="font-semibold text-[var(--brand-primary)] hover:underline"
                        >
                          #{log.itemId} · {log.itemNama}
                        </Link>
                      )}
                      <p className="mt-0.5 text-[12.5px] leading-snug text-[var(--text-secondary)]">
                        {log.catatan}
                      </p>
                    </td>
                    <td className="px-4 py-3 text-[12.5px] text-[var(--text-secondary)] whitespace-nowrap">
                      {log.actorNama ?? "Sistem"}
                    </td>
                    <td className="px-4 py-3 text-[12px] tabular-nums text-[var(--text-muted)] whitespace-nowrap">
                      {formatDateTimeId(log.createdAt)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      ) : null}
    </div>
  );
}
