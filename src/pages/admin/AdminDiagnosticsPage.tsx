import { useCallback, useEffect, useState } from "react";
import {
  Activity,
  CheckCircle2,
  Database,
  Play,
  RefreshCw,
  Terminal,
} from "lucide-react";
import type {
  AdminDiagnosticsResponse,
  AdminExplainPresetId,
  AdminExplainResultResponse,
} from "../../../shared/types";
import { api, formatDateTimeId } from "../../lib/api";
import { Button } from "../../components/ui/Button";
import {
  InlineErrorBanner,
  SkeletonRows,
  useToast,
} from "../../components/ui/FeedbackStates";

export default function AdminDiagnosticsPage() {
  const toast = useToast();
  const [diag, setDiag] = useState<AdminDiagnosticsResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [analyzing, setAnalyzing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [selectedPreset, setSelectedPreset] =
    useState<AdminExplainPresetId>("catalog_composite");
  const [explainLoading, setExplainLoading] = useState(false);
  const [explainResult, setExplainResult] =
    useState<AdminExplainResultResponse | null>(null);
  const [explainError, setExplainError] = useState<string | null>(null);

  const loadDiagnostics = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.getAdminDiagnostics();
      setDiag(res);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Gagal memuat diagnostik basis data.",
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadDiagnostics();
  }, [loadDiagnostics]);

  const handleAnalyze = async () => {
    setAnalyzing(true);
    try {
      const updated = await api.runAdminAnalyze();
      setDiag(updated);
      toast.success(
        "Statistik katalog diperbarui",
        updated.dbMode === "postgres"
          ? "Perintah ANALYZE berhasil dijalankan pada ke-5 tabel PostgreSQL."
          : "Aplikasi sedang dalam mode in-memory; ANALYZE akan aktif saat terhubung ke PostgreSQL.",
      );
    } catch (err) {
      toast.error(
        "Gagal menjalankan ANALYZE",
        err instanceof Error ? err.message : "Terjadi kesalahan saat memperbarui statistik.",
      );
    } finally {
      setAnalyzing(false);
    }
  };

  const handleRunExplain = async (presetId: AdminExplainPresetId) => {
    setSelectedPreset(presetId);
    setExplainLoading(true);
    setExplainError(null);
    try {
      const res = await api.runAdminExplain(presetId);
      setExplainResult(res);
    } catch (err) {
      setExplainError(
        err instanceof Error ? err.message : "Gagal menjalankan EXPLAIN ANALYZE.",
      );
    } finally {
      setExplainLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <section className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <h1 className="font-display text-[26px] font-bold tracking-[-0.025em] text-[var(--text-primary)] sm:text-[28px]">
            Indeks, Statistik Katalog &amp; Query Plan
          </h1>
          <p className="mt-1 text-[14px] text-[var(--text-secondary)]">
            Pemantauan katalog{" "}
            <code className="rounded bg-[var(--bg-subtle)] px-1.5 py-0.5 text-[12.5px]">
              pg_stat_user_tables
            </code>
            , daftar indeks B-Tree &amp; GIN (
            <code className="rounded bg-[var(--bg-subtle)] px-1.5 py-0.5 text-[12.5px]">
              pg_indexes
            </code>
            ), pembaruan{" "}
            <code className="rounded bg-[var(--bg-subtle)] px-1.5 py-0.5 text-[12.5px]">
              ANALYZE
            </code>
            , dan uji{" "}
            <code className="rounded bg-[var(--bg-subtle)] px-1.5 py-0.5 text-[12.5px]">
              EXPLAIN ANALYZE
            </code>{" "}
            preset read-only.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="primary"
            size="sm"
            leftIcon={<Activity className="h-3.5 w-3.5" />}
            loading={analyzing}
            loadingText="Menjalankan ANALYZE..."
            onClick={() => void handleAnalyze()}
          >
            Jalankan ANALYZE
          </Button>
          <Button
            variant="secondary"
            size="sm"
            leftIcon={<RefreshCw className="h-3.5 w-3.5" />}
            loading={loading}
            onClick={() => void loadDiagnostics()}
          >
            Segarkan
          </Button>
        </div>
      </section>

      {error && (
        <InlineErrorBanner
          title="Gagal memuat diagnostik"
          message={error}
          onRetry={() => void loadDiagnostics()}
        />
      )}

      {loading && !diag ? (
        <SkeletonRows rows={6} columns={4} label="Membaca katalog sistem PostgreSQL..." />
      ) : !diag ? null : (
        <>
          {/* Engine Banner */}
          <section className="flex flex-wrap items-center justify-between gap-3 rounded-[var(--radius-card)] border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-5 py-3.5 text-[13px]">
            <div className="flex items-center gap-2.5">
              <Database className="h-4.5 w-4.5 text-[var(--brand-primary)]" />
              <span className="font-semibold text-[var(--text-primary)]">
                {diag.postgresVersion}
              </span>
            </div>
            <span className="text-[12px] text-[var(--text-muted)]">
              {diag.indexes.length} indeks terdaftar pada {diag.tables.length} tabel inti
            </span>
          </section>

          {/* 1. Pengujian EXPLAIN ANALYZE Read-Only */}
          <section className="rounded-[var(--radius-card)] border border-[var(--border-hairline)] bg-[var(--bg-surface)] shadow-[var(--shadow-subtle)] overflow-hidden">
            <div className="border-b border-[var(--border-hairline)] px-5 py-4">
              <h2 className="font-display text-[17px] font-bold text-[var(--text-primary)]">
                Inspeksi Rencana Eksekusi Query (<code>EXPLAIN ANALYZE</code>)
              </h2>
              <p className="text-[12.5px] text-[var(--text-muted)]">
                Pilih salah satu preset query operasional ter-whitelist (read-only) untuk melihat rencana pilihan optimizer PostgreSQL.
              </p>
            </div>

            <div className="grid grid-cols-1 gap-3 p-5 md:grid-cols-2">
              {diag.presets.map((preset) => {
                const isSelected = selectedPreset === preset.id;
                return (
                  <div
                    key={preset.id}
                    className={[
                      "flex flex-col justify-between rounded-[var(--radius-card)] border p-4 transition-colors",
                      isSelected
                        ? "border-[var(--brand-primary)] bg-[var(--brand-primary-soft)]/50"
                        : "border-[var(--border-hairline)] bg-[var(--bg-canvas)]/50",
                    ].join(" ")}
                  >
                    <div>
                      <p className="font-display text-[14.5px] font-bold text-[var(--text-primary)]">
                        {preset.title}
                      </p>
                      <p className="mt-1 text-[12.5px] text-[var(--text-secondary)]">
                        {preset.subtitle}
                      </p>
                      <p className="mt-2 text-[11.5px] font-semibold text-[var(--brand-accent-text)]">
                        Target: {preset.targetIndex}
                      </p>
                      <pre
                        data-lenis-prevent
                        className="mt-2.5 overflow-x-auto rounded-[6px] bg-[var(--bg-ink-card)] p-3 text-[11.5px] leading-snug text-[var(--text-on-ink)] font-mono-data"
                      >
                        {preset.sql}
                      </pre>
                    </div>

                    <div className="mt-3 pt-2">
                      <Button
                        variant={isSelected ? "primary" : "secondary"}
                        size="sm"
                        leftIcon={<Play className="h-3.5 w-3.5" />}
                        loading={explainLoading && isSelected}
                        onClick={() => void handleRunExplain(preset.id)}
                      >
                        Jalankan EXPLAIN
                      </Button>
                    </div>
                  </div>
                );
              })}
            </div>

            {explainError && (
              <div className="px-5 pb-5">
                <InlineErrorBanner
                  title="EXPLAIN gagal dijalankan"
                  message={explainError}
                  onDismiss={() => setExplainError(null)}
                />
              </div>
            )}

            {explainResult && (
              <div className="border-t border-[var(--border-hairline)] bg-[var(--bg-subtle)]/50 p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2">
                    <Terminal className="h-4 w-4 text-[var(--brand-primary)]" />
                    <h3 className="font-display text-[15px] font-bold text-[var(--text-primary)]">
                      Hasil Plan: {explainResult.preset.title}
                    </h3>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 text-[12px] tabular-nums">
                    <span className="rounded-[6px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2.5 py-1">
                      Planning:{" "}
                      <strong className="font-mono-data">
                        {explainResult.planningTimeMs} ms
                      </strong>
                    </span>
                    <span className="rounded-[6px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2.5 py-1">
                      Execution:{" "}
                      <strong className="font-mono-data">
                        {explainResult.executionTimeMs} ms
                      </strong>
                    </span>
                    <span
                      className={[
                        "inline-flex items-center gap-1 rounded-[6px] border px-2.5 py-1 font-semibold",
                        explainResult.usesIndex
                          ? "border-[var(--status-returned-border)] bg-[var(--status-returned-bg)] text-[var(--status-returned)]"
                          : "border-[var(--status-pending-border)] bg-[var(--status-pending-bg)] text-[var(--status-pending)]",
                      ].join(" ")}
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      {explainResult.usesIndex
                        ? "Memakai Index / Bitmap Scan"
                        : "Sequential / Aggregate Scan"}
                    </span>
                  </div>
                </div>

                <pre
                  data-lenis-prevent
                  className="overflow-x-auto rounded-[var(--radius-control)] bg-[var(--bg-ink-card)] p-4 text-[12px] leading-relaxed text-[var(--text-on-ink)] font-mono-data"
                >
                  {explainResult.planLines.join("\n")}
                </pre>

                <details className="text-[12px]">
                  <summary className="font-semibold text-[var(--text-secondary)] cursor-pointer select-none">
                    Lihat JSON Plan Lengkap
                  </summary>
                  <pre
                    data-lenis-prevent
                    className="mt-2 max-h-[280px] overflow-auto rounded-[var(--radius-control)] bg-[var(--bg-ink-card)] p-3.5 text-[11.5px] text-[var(--text-on-ink-muted)] font-mono-data"
                  >
                    {JSON.stringify(explainResult.rawPlanJson, null, 2)}
                  </pre>
                </details>
              </div>
            )}
          </section>

          {/* 2. Statistik Katalog Tabel */}
          <section className="overflow-hidden rounded-[var(--radius-card)] border border-[var(--border-hairline)] bg-[var(--bg-surface)] shadow-[var(--shadow-subtle)]">
            <div className="border-b border-[var(--border-hairline)] px-5 py-4">
              <h2 className="font-display text-[16.5px] font-bold text-[var(--text-primary)]">
                Statistik Katalog Tabel (<code>pg_stat_user_tables</code>)
              </h2>
              <p className="text-[12.5px] text-[var(--text-muted)]">
                Digunakan Cost-Based Optimizer (Bab 7) untuk memperkirakan jumlah baris (<code>n_r</code>) dan memilih jalur akses.
              </p>
            </div>
            <div className="overflow-x-auto" data-lenis-prevent>
              <table className="w-full border-collapse text-left text-[13px]">
                <thead>
                  <tr className="border-b border-[var(--border-hairline)] bg-[var(--bg-subtle)] text-[11.5px] font-semibold text-[var(--text-secondary)]">
                    <th className="px-5 py-2.5">Tabel</th>
                    <th className="px-4 py-2.5 text-right">Live Tuples (n_r)</th>
                    <th className="px-4 py-2.5 text-right">Seq Scan</th>
                    <th className="px-4 py-2.5 text-right">Index Scan</th>
                    <th className="px-4 py-2.5">Terakhir ANALYZE</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-hairline)] tabular-nums">
                  {diag.tables.map((t) => (
                    <tr key={t.tableName} className="hover:bg-[var(--bg-subtle)]/40">
                      <td className="px-5 py-2.5 font-mono-data font-semibold text-[var(--text-primary)]">
                        {t.tableName}
                      </td>
                      <td className="px-4 py-2.5 text-right font-semibold">
                        {t.liveTuples}
                      </td>
                      <td className="px-4 py-2.5 text-right text-[var(--text-secondary)]">
                        {t.seqScan}
                      </td>
                      <td className="px-4 py-2.5 text-right text-[var(--status-returned)] font-semibold">
                        {t.idxScan}
                      </td>
                      <td className="px-4 py-2.5 text-[12px] text-[var(--text-muted)] whitespace-nowrap">
                        {t.lastAnalyze ? formatDateTimeId(t.lastAnalyze) : "Belum tercatat (mode lokal)"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          {/* 3. Daftar Indeks Aktif */}
          <section className="overflow-hidden rounded-[var(--radius-card)] border border-[var(--border-hairline)] bg-[var(--bg-surface)] shadow-[var(--shadow-subtle)]">
            <div className="border-b border-[var(--border-hairline)] px-5 py-4">
              <h2 className="font-display text-[16.5px] font-bold text-[var(--text-primary)]">
                Daftar Indeks Terpasang (<code>pg_indexes</code>)
              </h2>
              <p className="text-[12.5px] text-[var(--text-muted)]">
                Mencakup Primary Key, Unique Index, Composite B-Tree, B-Tree <code>DESC</code>, dan GIN <code>jsonb</code> (Bab 5).
              </p>
            </div>
            <div className="overflow-x-auto" data-lenis-prevent>
              <table className="w-full border-collapse text-left text-[13px]">
                <thead>
                  <tr className="border-b border-[var(--border-hairline)] bg-[var(--bg-subtle)] text-[11.5px] font-semibold text-[var(--text-secondary)]">
                    <th className="px-5 py-2.5">Tabel</th>
                    <th className="px-4 py-2.5">Nama Indeks</th>
                    <th className="px-4 py-2.5">Tipe</th>
                    <th className="px-4 py-2.5">Definisi DDL</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-hairline)]">
                  {diag.indexes.map((idx) => (
                    <tr key={`${idx.tableName}-${idx.indexName}`} className="align-top hover:bg-[var(--bg-subtle)]/40">
                      <td className="px-5 py-2.5 font-mono-data font-semibold text-[var(--text-primary)] whitespace-nowrap">
                        {idx.tableName}
                      </td>
                      <td className="px-4 py-2.5 font-mono-data text-[12px] text-[var(--text-primary)] whitespace-nowrap">
                        {idx.indexName}
                      </td>
                      <td className="px-4 py-2.5 whitespace-nowrap">
                        <span
                          className={[
                            "inline-block rounded-[5px] border px-2 py-0.5 text-[11px] font-bold uppercase",
                            idx.indexType === "gin"
                              ? "border-[var(--status-info-border)] bg-[var(--status-info-bg)] text-[var(--status-info)]"
                              : "border-[var(--border-hairline)] bg-[var(--bg-subtle)] text-[var(--text-secondary)]",
                          ].join(" ")}
                        >
                          {idx.indexType}
                        </span>
                      </td>
                      <td className="px-4 py-2.5 font-mono-data text-[11.5px] text-[var(--text-secondary)]">
                        {idx.indexDef}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </>
      )}
    </div>
  );
}
