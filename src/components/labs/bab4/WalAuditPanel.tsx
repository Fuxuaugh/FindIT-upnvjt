import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { AnimatePresence, motion } from "motion/react";
import {
  ArrowRight,
  Database,
  Filter,
  RefreshCw,
  ScrollText,
} from "lucide-react";
import type {
  ApiErrorResponse,
  LabWalLogsResponse,
  WalOpType,
} from "../../../../shared/types";
import { COPY } from "../../../content/copy";
import {
  createStaggerItemVariants,
  usePrefersReducedMotion,
} from "../../../motion/presets";
import { Button } from "../../ui/Button";
import {
  EmptyState,
  InlineErrorBanner,
  SkeletonRows,
  useToast,
} from "../../ui/FeedbackStates";
import { StatusLabel } from "../../ui/StatusLabel";

const WAL_OP_OPTIONS: ReadonlyArray<{ value: WalOpType | ""; label: string }> = [
  { value: "", label: COPY.labs.bab4.auditControls.allOps },
  { value: "BEGIN", label: "BEGIN" },
  { value: "UPDATE", label: "UPDATE" },
  { value: "COMMIT", label: "COMMIT" },
  { value: "ABORT", label: "ABORT" },
  { value: "CHECKPOINT", label: "CHECKPOINT" },
  { value: "CLR", label: "CLR" },
];

function formatShortTimestamp(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return new Intl.DateTimeFormat("id-ID", {
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  }).format(date);
}

export interface WalAuditPanelProps {
  onDbModeChange?: (mode: "postgres" | "memory") => void;
}

export function WalAuditPanel({ onDbModeChange }: WalAuditPanelProps) {
  const reducedMotion = usePrefersReducedMotion();
  const toast = useToast();

  const [opType, setOpType] = useState<WalOpType | "">("");
  const [txId, setTxId] = useState<string>("");
  const [limit, setLimit] = useState<number>(80);

  const [data, setData] = useState<LabWalLogsResponse | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [refreshing, setRefreshing] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const fetchWalLogs = useCallback(
    async (opts: { notify?: boolean } = {}) => {
      if (opts.notify) {
        setRefreshing(true);
      } else if (!data) {
        setLoading(true);
      } else {
        setRefreshing(true);
      }
      setErrorMsg(null);

      try {
        const params = new URLSearchParams();
        if (opType) params.set("op_type", opType);
        if (txId) params.set("tx_id", txId);
        params.set("limit", String(limit));

        const res = await fetch(`/api/lab/wal/logs?${params.toString()}`);
        if (!res.ok) {
          let message = COPY.states.error.server.description;
          try {
            const errBody = (await res.json()) as ApiErrorResponse;
            if (errBody?.error?.message) message = errBody.error.message;
          } catch {
            // pakai pesan fallback
          }
          throw new Error(message);
        }

        const payload = (await res.json()) as LabWalLogsResponse;
        setData(payload);
        onDbModeChange?.(payload.dbMode);

        if (opts.notify) {
          toast.info(
            "Audit WAL diperbarui",
            `LSN terakhir #${payload.summary.latestLsn} (${payload.summary.totalEntries} catatan aktif).`,
          );
        }
      } catch (err) {
        const message =
          err instanceof Error ? err.message : COPY.states.error.network.description;
        setErrorMsg(message);
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [opType, txId, limit, onDbModeChange, toast],
  );

  useEffect(() => {
    void fetchWalLogs();
  }, [fetchWalLogs]);

  const handleResetFilters = () => {
    setOpType("");
    setTxId("");
  };

  const summary = data?.summary;
  const logs = data?.logs ?? [];
  const transactions = data?.transactions ?? [];
  const hasFilters = Boolean(opType || txId);

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1.85fr)_minmax(290px,1fr)] lg:items-start">
      {/* ZONA KIRI (~65%): Ringkasan Metrik Datar + Tabel Audit WAL Nyata */}
      <div className="min-w-0 space-y-4">
        {/* Strip Metrik Datar (Zero-Pill, Hairline Border, tabular-nums) */}
        <div className="grid grid-cols-2 divide-y divide-[var(--border-hairline)] overflow-hidden rounded-[var(--radius-card)] border border-[var(--border-hairline)] bg-[var(--bg-surface)] sm:grid-cols-4 sm:divide-x sm:divide-y-0">
          <div className="px-4 py-3.5">
            <div className="text-[11.5px] font-medium text-[var(--text-muted)]">
              LSN Terakhir
            </div>
            <div className="mt-1 font-mono-data text-[20px] font-semibold tracking-[-0.02em] text-[var(--brand-primary)]">
              {summary ? `#${summary.latestLsn}` : "—"}
            </div>
            <div className="mt-0.5 font-mono-data text-[11px] text-[var(--text-muted)]">
              {summary ? `${summary.totalEntries} entri` : "Memuat..."}
            </div>
          </div>

          <div className="px-4 py-3.5">
            <div className="text-[11.5px] font-medium text-[var(--text-muted)]">
              Transaksi Unik
            </div>
            <div className="mt-1 font-mono-data text-[20px] font-semibold tracking-[-0.02em] text-[var(--text-primary)]">
              {summary ? summary.totalTransactions : "—"}
            </div>
            <div className="mt-0.5 font-mono-data text-[11px] text-[var(--text-muted)]">
              {summary ? `${summary.committedTx} COMMIT` : "—"}
            </div>
          </div>

          <div className="px-4 py-3.5">
            <div className="text-[11.5px] font-medium text-[var(--text-muted)]">
              Aborted / Rollback
            </div>
            <div className="mt-1 font-mono-data text-[20px] font-semibold tracking-[-0.02em] text-[var(--status-lost)]">
              {summary ? summary.abortedTx : "—"}
            </div>
            <div className="mt-0.5 font-mono-data text-[11px] text-[var(--text-muted)]">
              {summary ? `${summary.clrCount} record CLR` : "—"}
            </div>
          </div>

          <div className="px-4 py-3.5">
            <div className="text-[11.5px] font-medium text-[var(--text-muted)]">
              Checkpoint
            </div>
            <div className="mt-1 font-mono-data text-[20px] font-semibold tracking-[-0.02em] text-[var(--brand-accent-text)]">
              {summary ? summary.checkpoints : "—"}
            </div>
            <div className="mt-0.5 font-mono-data text-[11px] text-[var(--text-muted)]">
              {data?.dbMode === "postgres" ? "PostgreSQL live" : "In-memory demo"}
            </div>
          </div>
        </div>

        {/* 4 State UI Tabel item_logs */}
        {loading ? (
          <SkeletonRows
            rows={7}
            columns={5}
            label={COPY.states.loading.walLogs}
          />
        ) : errorMsg ? (
          <InlineErrorBanner
            title={COPY.states.error.server.title}
            message={errorMsg}
            onRetry={() => void fetchWalLogs({ notify: false })}
            retrying={refreshing}
          />
        ) : logs.length === 0 ? (
          <EmptyState
            icon={<ScrollText className="h-5 w-5" />}
            title={COPY.states.empty.walLogs.title}
            description={COPY.states.empty.walLogs.description}
            actionLabel={
              hasFilters
                ? COPY.states.empty.walLogs.actionLabel
                : COPY.navigation.actions.reportCta
            }
            onAction={hasFilters ? handleResetFilters : undefined}
          />
        ) : (
          <div className="overflow-hidden rounded-[var(--radius-card)] border border-[var(--border-hairline)] bg-[var(--bg-surface)]">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-4 py-2.5">
              <div className="flex items-center gap-2">
                <Database
                  className="h-3.5 w-3.5 text-[var(--brand-primary)]"
                  aria-hidden="true"
                />
                <span className="font-mono-data text-[12px] font-semibold text-[var(--text-primary)]">
                  public.item_logs
                </span>
                <span className="font-mono-data text-[11.5px] text-[var(--text-muted)]">
                  · menampilkan {logs.length} baris (ORDER BY lsn DESC)
                </span>
              </div>
              {hasFilters && (
                <button
                  type="button"
                  onClick={handleResetFilters}
                  className="font-body text-[12px] font-medium text-[var(--brand-primary)] underline underline-offset-4 hover:text-[var(--brand-primary-hover)] cursor-pointer"
                >
                  Hapus Filter
                </button>
              )}
            </div>

            <div
              data-lenis-prevent
              className="max-h-[540px] overflow-auto"
            >
              <table className="w-full min-w-[680px] border-collapse text-left">
                <thead className="sticky top-0 z-10 border-b border-[var(--border-hairline)] bg-[var(--bg-subtle)] text-[11px] font-semibold tracking-[0.05em] uppercase text-[var(--text-muted)]">
                  <tr>
                    <th className="px-3.5 py-2.5 font-mono-data">LSN</th>
                    <th className="px-3.5 py-2.5 font-mono-data">TxID</th>
                    <th className="px-3.5 py-2.5">Operasi</th>
                    <th className="px-3.5 py-2.5">Transisi Status &amp; Catatan</th>
                    <th className="px-3.5 py-2.5 text-right">Waktu</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-hairline)] text-[13px]">
                  <AnimatePresence initial={false}>
                    {logs.map((row, idx) => {
                      const variants = createStaggerItemVariants(
                        idx,
                        Math.min(logs.length, 10),
                        reducedMotion,
                      );
                      return (
                        <motion.tr
                          key={row.lsn}
                          variants={variants}
                          initial="initial"
                          animate="animate"
                          exit="exit"
                          className="transition-colors duration-150 hover:bg-[var(--bg-subtle)]/70"
                        >
                          <td className="whitespace-nowrap px-3.5 py-2.5 align-top font-mono-data text-[12.5px] font-semibold text-[var(--brand-primary)]">
                            #{row.lsn}
                          </td>
                          <td className="whitespace-nowrap px-3.5 py-2.5 align-top">
                            <button
                              type="button"
                              onClick={() =>
                                setTxId((prev) => (prev === row.txId ? "" : row.txId))
                              }
                              title="Klik untuk menyaring transaksi ini"
                              className="font-mono-data text-[12px] text-[var(--text-primary)] hover:text-[var(--brand-primary)] hover:underline cursor-pointer"
                            >
                              {row.txId}
                            </button>
                            {row.actorNama && (
                              <div className="mt-0.5 text-[11.5px] text-[var(--text-muted)]">
                                {row.actorNama}
                              </div>
                            )}
                          </td>
                          <td className="whitespace-nowrap px-3.5 py-2.5 align-top">
                            <StatusLabel status={row.opType} appearance="framed" />
                          </td>
                          <td className="px-3.5 py-2.5 align-top">
                            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                              {row.itemNama && (
                                <span className="font-medium text-[var(--text-primary)]">
                                  {row.itemNama}
                                </span>
                              )}
                              {(row.statusSebelum || row.statusSesudah) && (
                                <span className="inline-flex items-center gap-1 font-mono-data text-[11px] text-[var(--text-secondary)]">
                                  <span>{row.statusSebelum ?? "NULL"}</span>
                                  <ArrowRight
                                    className="h-3 w-3 text-[var(--text-muted)]"
                                    aria-hidden="true"
                                  />
                                  <span className="font-semibold text-[var(--text-primary)]">
                                    {row.statusSesudah ?? "NULL"}
                                  </span>
                                </span>
                              )}
                            </div>
                            <p className="mt-0.5 text-[12.5px] leading-snug text-[var(--text-secondary)]">
                              {row.catatan}
                            </p>
                          </td>
                          <td className="whitespace-nowrap px-3.5 py-2.5 text-right align-top font-mono-data text-[11.5px] text-[var(--text-muted)]">
                            {formatShortTimestamp(row.createdAt)}
                          </td>
                        </motion.tr>
                      );
                    })}
                  </AnimatePresence>
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>

      {/* ZONA KANAN (~35%): Dek Kontrol Filter & Panduan Eksperimen */}
      <aside className="space-y-4 lg:sticky lg:top-20">
        <div className="rounded-[var(--radius-card)] border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-4">
          <div className="flex items-center justify-between gap-2 border-b border-[var(--border-hairline)] pb-3">
            <div className="flex items-center gap-2">
              <Filter
                className="h-4 w-4 text-[var(--brand-primary)]"
                aria-hidden="true"
              />
              <h2 className="font-body text-[14.5px] font-semibold text-[var(--text-primary)]">
                Kontrol Audit WAL
              </h2>
            </div>
            <Button
              variant="primary"
              size="sm"
              loading={refreshing}
              loadingText="Memuat..."
              onClick={() => void fetchWalLogs({ notify: true })}
              leftIcon={<RefreshCw className="h-3.5 w-3.5" />}
            >
              {COPY.labs.bab4.auditControls.refreshLabel}
            </Button>
          </div>

          <div className="mt-4 space-y-4">
            {/* Filter op_type */}
            <div>
              <label className="block text-[12px] font-semibold text-[var(--text-secondary)]">
                {COPY.labs.bab4.auditControls.filterOpLabel}
              </label>
              <div className="mt-2 grid grid-cols-2 gap-1.5 sm:grid-cols-3 lg:grid-cols-2">
                {WAL_OP_OPTIONS.map((opt) => {
                  const active = opType === opt.value;
                  return (
                    <button
                      key={opt.value || "ALL"}
                      type="button"
                      onClick={() => setOpType(opt.value)}
                      className={[
                        "rounded-[var(--radius-control)] border px-2.5 py-1.5 text-left font-mono-data text-[11.5px] font-medium transition-colors duration-150 cursor-pointer",
                        active
                          ? "border-[var(--brand-primary)] bg-[var(--brand-primary-soft)] text-[var(--brand-primary)]"
                          : "border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--text-secondary)] hover:border-[var(--border-strong)] hover:text-[var(--text-primary)]",
                      ].join(" ")}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Filter tx_id */}
            <div>
              <label
                htmlFor="wal-tx-filter"
                className="block text-[12px] font-semibold text-[var(--text-secondary)]"
              >
                {COPY.labs.bab4.auditControls.filterTxLabel}
              </label>
              <select
                id="wal-tx-filter"
                value={txId}
                onChange={(e) => setTxId(e.target.value)}
                className="mt-1.5 h-9 w-full rounded-[var(--radius-control)] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-2.5 font-mono-data text-[12.5px] text-[var(--text-primary)] focus:border-[var(--brand-primary)]"
              >
                <option value="">{COPY.labs.bab4.auditControls.allTx}</option>
                {transactions.map((id) => (
                  <option key={id} value={id}>
                    {id}
                  </option>
                ))}
              </select>
            </div>

            {/* Limit baris */}
            <div>
              <label
                htmlFor="wal-limit-select"
                className="block text-[12px] font-semibold text-[var(--text-secondary)]"
              >
                Batas Record Ditampilkan
              </label>
              <select
                id="wal-limit-select"
                value={limit}
                onChange={(e) => setLimit(Number(e.target.value))}
                className="mt-1.5 h-9 w-full rounded-[var(--radius-control)] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-2.5 font-mono-data text-[12.5px] text-[var(--text-primary)] focus:border-[var(--brand-primary)]"
              >
                <option value={40}>40 LSN terbaru</option>
                <option value={80}>80 LSN terbaru</option>
                <option value={160}>160 LSN terbaru</option>
                <option value={300}>300 LSN terbaru</option>
              </select>
            </div>
          </div>
        </div>

        {/* Panduan Praktikum Langsung */}
        <div className="rounded-[var(--radius-card)] border border-[var(--border-hairline)] bg-[var(--bg-subtle)] p-4">
          <h3 className="font-body text-[13.5px] font-semibold text-[var(--text-primary)]">
            Uji Write-Ahead Logging Nyata
          </h3>
          <p className="mt-1.5 text-[13px] leading-relaxed text-[var(--text-secondary)]">
            {COPY.labs.bab4.experimentGuide}
          </p>
          <div className="mt-3.5 flex flex-wrap gap-2">
            <Link
              to="/lapor"
              className="inline-flex h-8 items-center gap-1.5 rounded-[var(--radius-control)] border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 text-[12.5px] font-medium text-[var(--text-primary)] hover:bg-[var(--bg-canvas)] transition-colors"
            >
              <span>Buat Laporan Baru</span>
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
            <Link
              to="/klaim"
              className="inline-flex h-8 items-center gap-1.5 rounded-[var(--radius-control)] border border-[var(--border-hairline)] bg-transparent px-3 text-[12.5px] font-medium text-[var(--text-secondary)] hover:bg-[var(--bg-surface)] hover:text-[var(--text-primary)] transition-colors"
            >
              <span>Buka Antrean Klaim</span>
            </Link>
          </div>
        </div>
      </aside>
    </div>
  );
}
