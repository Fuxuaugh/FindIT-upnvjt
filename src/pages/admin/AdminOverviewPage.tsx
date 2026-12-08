import { useCallback, useEffect, useState } from "react";
import {
  ArrowDownRight,
  ArrowUpRight,
  Code2,
  Minus,
  RefreshCw,
  RotateCcw,
} from "lucide-react";
import {
  ITEM_CATEGORIES,
  ITEM_STATUSES,
  type AdminAnalyticsResponse,
  type ItemCategory,
  type ItemStatus,
  type ItemType,
} from "../../../shared/types";
import { api } from "../../lib/api";
import { Button } from "../../components/ui/Button";
import {
  EmptyState,
  InlineErrorBanner,
  SkeletonRows,
} from "../../components/ui/FeedbackStates";
import { SegmentedTabs } from "../../components/ui/SegmentedTabs";

type OlapMode = "rollup" | "cube";

export default function AdminOverviewPage() {
  const [tipe, setTipe] = useState<ItemType | "">("");
  const [status, setStatus] = useState<ItemStatus | "">("");
  const [kategori, setKategori] = useState<ItemCategory | "">("");
  const [olapMode, setOlapMode] = useState<OlapMode>("rollup");

  const [data, setData] = useState<AdminAnalyticsResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadAnalytics = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.getAdminAnalytics({
        tipe: tipe || undefined,
        status: status || undefined,
        kategori: kategori || undefined,
      });
      setData(res);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Gagal memuat data analitik OLAP.",
      );
    } finally {
      setLoading(false);
    }
  }, [tipe, status, kategori]);

  useEffect(() => {
    void loadAnalytics();
  }, [loadAnalytics]);

  const hasFilters = Boolean(tipe || status || kategori);

  const resetFilters = () => {
    setTipe("");
    setStatus("");
    setKategori("");
  };

  return (
    <div className="space-y-6">
      {/* Header + Slice/Dice Filter Bar */}
      <section className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <h1 className="font-display text-[26px] font-bold tracking-[-0.025em] text-[var(--text-primary)] sm:text-[28px]">
            Ringkasan &amp; Analitik OLAP Kampus
          </h1>
          <p className="mt-1 text-[14px] text-[var(--text-secondary)]">
            Rekap multidimensi lintas 9 gedung UPNVJT menggunakan{" "}
            <code className="rounded bg-[var(--bg-subtle)] px-1.5 py-0.5 text-[12.5px]">
              GROUP BY ROLLUP
            </code>
            ,{" "}
            <code className="rounded bg-[var(--bg-subtle)] px-1.5 py-0.5 text-[12.5px]">
              CUBE
            </code>
            , dan Window Functions (
            <code className="rounded bg-[var(--bg-subtle)] px-1.5 py-0.5 text-[12.5px]">
              SUM() OVER
            </code>
            ,{" "}
            <code className="rounded bg-[var(--bg-subtle)] px-1.5 py-0.5 text-[12.5px]">
              LAG
            </code>
            ,{" "}
            <code className="rounded bg-[var(--bg-subtle)] px-1.5 py-0.5 text-[12.5px]">
              RANK
            </code>
            ).
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="secondary"
            size="sm"
            leftIcon={<RefreshCw className="h-3.5 w-3.5" />}
            loading={loading}
            onClick={() => void loadAnalytics()}
          >
            Muat Ulang
          </Button>
        </div>
      </section>

      {/* Kontrol Slice & Dice */}
      <section className="rounded-[var(--radius-card)] border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-4 shadow-[var(--shadow-subtle)]">
        <div className="flex flex-wrap items-end gap-3">
          <div className="min-w-[150px] flex-1">
            <label
              htmlFor="olap-tipe"
              className="block text-[11.5px] font-semibold text-[var(--text-muted)]"
            >
              Slice Tipe Laporan
            </label>
            <select
              id="olap-tipe"
              value={tipe}
              onChange={(e) => setTipe(e.target.value as ItemType | "")}
              className="mt-1 h-9 w-full rounded-[var(--radius-control)] border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-3 text-[13px] text-[var(--text-primary)]"
            >
              <option value="">Semua Tipe</option>
              <option value="HILANG">Hilang</option>
              <option value="TEMUAN">Temuan</option>
            </select>
          </div>

          <div className="min-w-[160px] flex-1">
            <label
              htmlFor="olap-status"
              className="block text-[11.5px] font-semibold text-[var(--text-muted)]"
            >
              Slice Status Barang
            </label>
            <select
              id="olap-status"
              value={status}
              onChange={(e) => setStatus(e.target.value as ItemStatus | "")}
              className="mt-1 h-9 w-full rounded-[var(--radius-control)] border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-3 text-[13px] text-[var(--text-primary)]"
            >
              <option value="">Semua Status</option>
              {ITEM_STATUSES.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </div>

          <div className="min-w-[170px] flex-1">
            <label
              htmlFor="olap-kategori"
              className="block text-[11.5px] font-semibold text-[var(--text-muted)]"
            >
              Dice Kategori
            </label>
            <select
              id="olap-kategori"
              value={kategori}
              onChange={(e) => setKategori(e.target.value as ItemCategory | "")}
              className="mt-1 h-9 w-full rounded-[var(--radius-control)] border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-3 text-[13px] text-[var(--text-primary)]"
            >
              <option value="">Semua Kategori</option>
              {ITEM_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>

          {hasFilters && (
            <Button
              variant="ghost"
              size="sm"
              leftIcon={<RotateCcw className="h-3.5 w-3.5" />}
              onClick={resetFilters}
            >
              Reset Filter
            </Button>
          )}
        </div>
      </section>

      {error && (
        <InlineErrorBanner
          title="Gagal memuat analitik"
          message={error}
          onRetry={() => void loadAnalytics()}
        />
      )}

      {loading && !data ? (
        <SkeletonRows rows={6} columns={4} label="Menghitung agregasi OLAP..." />
      ) : !data ? null : (
        <>
          {/* 4 Kartu KPI (Rasio non-additive dihitung ulang dari pembilang & penyebut) */}
          <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <article className="rounded-[var(--radius-card)] border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5 shadow-[var(--shadow-subtle)]">
              <p className="text-[12.5px] font-medium text-[var(--text-muted)]">
                Total Kasus (Sesuai Filter)
              </p>
              <p className="mt-2 font-display text-[30px] font-bold tabular-nums text-[var(--text-primary)]">
                {data.kpi.totalKasus}
              </p>
              <p className="mt-1 text-[12px] text-[var(--text-secondary)] tabular-nums">
                {data.kpi.hilangAktif} hilang aktif · {data.kpi.temuanMenunggu} temuan menunggu
              </p>
            </article>

            <article className="rounded-[var(--radius-card)] border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5 shadow-[var(--shadow-subtle)]">
              <p className="text-[12.5px] font-medium text-[var(--text-muted)]">
                Tingkat Pengembalian (Rasio)
              </p>
              <p className="mt-2 font-display text-[30px] font-bold tabular-nums text-[var(--status-returned)]">
                {data.kpi.tingkatKembaliPersen.toFixed(1)}%
              </p>
              <p className="mt-1 text-[12px] text-[var(--text-secondary)] tabular-nums">
                {data.kpi.dikembalikan} dari {data.kpi.totalKasus} kasus (pembilang ÷ penyebut)
              </p>
            </article>

            <article className="rounded-[var(--radius-card)] border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5 shadow-[var(--shadow-subtle)]">
              <p className="text-[12.5px] font-medium text-[var(--text-muted)]">
                Rata-Rata Durasi Kembali
              </p>
              <p className="mt-2 font-display text-[30px] font-bold tabular-nums text-[var(--text-primary)]">
                {data.kpi.rataDurasiKembaliJam.toFixed(1)}{" "}
                <span className="text-[15px] font-semibold text-[var(--text-muted)]">jam</span>
              </p>
              <p className="mt-1 text-[12px] text-[var(--text-secondary)]">
                Dari pengajuan klaim hingga disetujui
              </p>
            </article>

            <article className="rounded-[var(--radius-card)] border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5 shadow-[var(--shadow-subtle)]">
              <p className="text-[12.5px] font-medium text-[var(--text-muted)]">
                Antrean Klaim Pending
              </p>
              <p className="mt-2 font-display text-[30px] font-bold tabular-nums text-[var(--status-pending)]">
                {data.kpi.totalKlaimPending}
              </p>
              <p className="mt-1 text-[12px] text-[var(--text-secondary)] tabular-nums">
                {data.kpi.dalamVerifikasi} barang dalam tahap verifikasi
              </p>
            </article>
          </section>

          {/* Panel Utama: ROLLUP vs CUBE */}
          <section className="rounded-[var(--radius-card)] border border-[var(--border-hairline)] bg-[var(--bg-surface)] shadow-[var(--shadow-subtle)] overflow-hidden">
            <div className="flex flex-col gap-3 border-b border-[var(--border-hairline)] px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h2 className="font-display text-[17.5px] font-bold text-[var(--text-primary)]">
                  Rekap Multidimensi OLAP
                </h2>
                <p className="text-[12.5px] text-[var(--text-muted)]">
                  Sumber: {data.sqlBacked ? "PostgreSQL SQL Live (ROLLUP / CUBE)" : "Fallback In-Memory"}
                </p>
              </div>
              <SegmentedTabs
                layoutId="admin-olap-mode"
                size="sm"
                value={olapMode}
                onChange={setOlapMode}
                options={[
                  {
                    value: "rollup",
                    label: "ROLLUP (Zona → Gedung)",
                    count: data.rollupByZoneBuilding.length,
                  },
                  {
                    value: "cube",
                    label: "CUBE (Kategori × Tipe)",
                    count: data.cubeByCategoryType.length,
                  },
                ]}
              />
            </div>

            {olapMode === "rollup" ? (
              data.rollupByZoneBuilding.length === 0 ? (
                <div className="p-6">
                  <EmptyState
                    title="Tidak ada data untuk kombinasi filter ini"
                    description="Longgarkan filter Slice/Dice di atas untuk menampilkan rekap ROLLUP."
                    actionLabel="Reset Filter"
                    onAction={resetFilters}
                  />
                </div>
              ) : (
                <div className="overflow-x-auto" data-lenis-prevent>
                  <table className="w-full border-collapse text-left text-[13px]">
                    <thead>
                      <tr className="border-b border-[var(--border-hairline)] bg-[var(--bg-subtle)] text-[11.5px] font-semibold text-[var(--text-secondary)]">
                        <th className="px-5 py-3">Zona Fakultas</th>
                        <th className="px-4 py-3">Gedung</th>
                        <th className="px-4 py-3 text-right">Hilang</th>
                        <th className="px-4 py-3 text-right">Temuan</th>
                        <th className="px-4 py-3 text-right">Total</th>
                        <th className="px-4 py-3 text-right">Kembali</th>
                        <th className="px-4 py-3 text-right">Rasio (%)</th>
                        <th className="px-4 py-3 text-center">GROUPING</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--border-hairline)] tabular-nums">
                      {data.rollupByZoneBuilding.map((row, idx) => {
                        const isGrand = row.groupingLevel === "GRAND_TOTAL";
                        const isSubtotal = row.groupingLevel === "SUBTOTAL_ZONA";
                        return (
                          <tr
                            key={`${row.fakultasZona ?? "ALL"}-${row.kodeGedung ?? "SUB"}-${idx}`}
                            className={
                              isGrand
                                ? "bg-[var(--bg-ink-slab)] font-bold text-[var(--text-on-ink)]"
                                : isSubtotal
                                  ? "bg-[var(--brand-accent-soft)] font-semibold text-[var(--text-primary)]"
                                  : "hover:bg-[var(--bg-subtle)]/50 text-[var(--text-primary)]"
                            }
                          >
                            <td className="px-5 py-2.5">
                              {isGrand ? "TOTAL SELURUH KAMPUS" : row.fakultasZona}
                            </td>
                            <td className="px-4 py-2.5">
                              {isGrand ? (
                                <span className="opacity-80">(semua gedung)</span>
                              ) : isSubtotal ? (
                                <span className="text-[var(--brand-accent-text)]">
                                  Subtotal Zona
                                </span>
                              ) : (
                                <span>
                                  <strong className="font-mono-data">{row.kodeGedung}</strong>{" "}
                                  <span className="text-[var(--text-secondary)]">
                                    · {row.namaGedung}
                                  </span>
                                </span>
                              )}
                            </td>
                            <td className="px-4 py-2.5 text-right">{row.hilang}</td>
                            <td className="px-4 py-2.5 text-right">{row.temuan}</td>
                            <td className="px-4 py-2.5 text-right font-semibold">
                              {row.totalKasus}
                            </td>
                            <td className="px-4 py-2.5 text-right">{row.dikembalikan}</td>
                            <td className="px-4 py-2.5 text-right">
                              {row.tingkatKembaliPersen.toFixed(1)}%
                            </td>
                            <td className="px-4 py-2.5 text-center font-mono-data text-[12px]">
                              {row.groupingCode}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )
            ) : (
              <div className="overflow-x-auto" data-lenis-prevent>
                <table className="w-full border-collapse text-left text-[13px]">
                  <thead>
                    <tr className="border-b border-[var(--border-hairline)] bg-[var(--bg-subtle)] text-[11.5px] font-semibold text-[var(--text-secondary)]">
                      <th className="px-5 py-3">Kategori Barang</th>
                      <th className="px-4 py-3">Tipe Laporan</th>
                      <th className="px-4 py-3 text-right">Total Kasus</th>
                      <th className="px-4 py-3 text-right">Verifikasi</th>
                      <th className="px-4 py-3 text-right">Dikembalikan</th>
                      <th className="px-4 py-3 text-right">Rasio Kembali</th>
                      <th className="px-4 py-3 text-center">GROUPING(k, t)</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--border-hairline)] tabular-nums">
                    {data.cubeByCategoryType.map((row, idx) => {
                      const isGrand = row.groupingCode === 3;
                      const isSub = row.groupingCode === 1 || row.groupingCode === 2;
                      return (
                        <tr
                          key={`${row.kategori ?? "ALL"}-${row.tipe ?? "ALL"}-${idx}`}
                          className={
                            isGrand
                              ? "bg-[var(--bg-ink-slab)] font-bold text-[var(--text-on-ink)]"
                              : isSub
                                ? "bg-[var(--brand-accent-soft)] font-semibold text-[var(--text-primary)]"
                                : "hover:bg-[var(--bg-subtle)]/50 text-[var(--text-primary)]"
                          }
                        >
                          <td className="px-5 py-2.5">
                            {row.kategori ?? (isGrand ? "TOTAL SEMUA" : "(semua kategori)")}
                          </td>
                          <td className="px-4 py-2.5">
                            {row.tipe ?? "(semua tipe)"}
                          </td>
                          <td className="px-4 py-2.5 text-right font-semibold">
                            {row.totalKasus}
                          </td>
                          <td className="px-4 py-2.5 text-right">{row.dalamVerifikasi}</td>
                          <td className="px-4 py-2.5 text-right">{row.dikembalikan}</td>
                          <td className="px-4 py-2.5 text-right">
                            {row.tingkatKembaliPersen.toFixed(1)}%
                          </td>
                          <td className="px-4 py-2.5 text-center font-mono-data text-[12px]">
                            {row.groupingCode}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}

            <details className="border-t border-[var(--border-hairline)] bg-[var(--bg-subtle)]/60 px-5 py-3">
              <summary className="inline-flex items-center gap-2 text-[12.5px] font-semibold text-[var(--text-secondary)] cursor-pointer select-none">
                <Code2 className="h-3.5 w-3.5" />
                <span>
                  Lihat Query SQL PostgreSQL ({olapMode === "rollup" ? "ROLLUP" : "CUBE"})
                </span>
              </summary>
              <pre
                data-lenis-prevent
                className="mt-3 overflow-x-auto rounded-[var(--radius-control)] bg-[var(--bg-ink-card)] p-4 text-[12px] leading-relaxed text-[var(--text-on-ink)] font-mono-data"
              >
                {olapMode === "rollup" ? data.sqlSnippets.rollup : data.sqlSnippets.cube}
              </pre>
            </details>
          </section>

          {/* Grid Bawah: Tren Bulanan (Window Functions) + Peringkat Gedung (RANK OVER) */}
          <section className="grid grid-cols-1 gap-6 xl:grid-cols-12">
            {/* Tren Bulanan */}
            <div className="rounded-[var(--radius-card)] border border-[var(--border-hairline)] bg-[var(--bg-surface)] shadow-[var(--shadow-subtle)] overflow-hidden xl:col-span-6">
              <div className="border-b border-[var(--border-hairline)] px-5 py-4">
                <h2 className="font-display text-[16.5px] font-bold text-[var(--text-primary)]">
                  Tren Bulanan (Window Functions)
                </h2>
                <p className="text-[12.5px] text-[var(--text-muted)]">
                  Kumulatif <code>SUM() OVER</code>, selisih <code>LAG()</code>, dan porsi kontribusi bulanan.
                </p>
              </div>
              <div className="overflow-x-auto" data-lenis-prevent>
                <table className="w-full border-collapse text-left text-[13px]">
                  <thead>
                    <tr className="border-b border-[var(--border-hairline)] bg-[var(--bg-subtle)] text-[11.5px] font-semibold text-[var(--text-secondary)]">
                      <th className="px-5 py-2.5">Bulan</th>
                      <th className="px-3 py-2.5 text-right">Kasus</th>
                      <th className="px-3 py-2.5 text-right">Kumulatif</th>
                      <th className="px-3 py-2.5 text-right">Selisih (LAG)</th>
                      <th className="px-4 py-2.5 text-right">Porsi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--border-hairline)] tabular-nums">
                    {data.monthlyTrend.map((m) => (
                      <tr key={m.bulan} className="hover:bg-[var(--bg-subtle)]/40">
                        <td className="px-5 py-2.5 font-medium text-[var(--text-primary)]">
                          {m.labelBulan}
                        </td>
                        <td className="px-3 py-2.5 text-right font-semibold">
                          {m.jumlahKasus}
                        </td>
                        <td className="px-3 py-2.5 text-right text-[var(--text-secondary)]">
                          {m.kumulatifKasus}
                        </td>
                        <td className="px-3 py-2.5 text-right">
                          {m.selisihBulanLalu === null ? (
                            <span className="text-[var(--text-muted)]">—</span>
                          ) : m.selisihBulanLalu > 0 ? (
                            <span className="inline-flex items-center gap-0.5 font-semibold text-[var(--status-lost)]">
                              <ArrowUpRight className="h-3.5 w-3.5" />+{m.selisihBulanLalu}
                            </span>
                          ) : m.selisihBulanLalu < 0 ? (
                            <span className="inline-flex items-center gap-0.5 font-semibold text-[var(--status-returned)]">
                              <ArrowDownRight className="h-3.5 w-3.5" />
                              {m.selisihBulanLalu}
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-0.5 text-[var(--text-muted)]">
                              <Minus className="h-3 w-3" />0
                            </span>
                          )}
                        </td>
                        <td className="px-4 py-2.5 text-right text-[var(--text-secondary)]">
                          {m.porsiPersen.toFixed(1)}%
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <details className="border-t border-[var(--border-hairline)] bg-[var(--bg-subtle)]/60 px-5 py-3">
                <summary className="inline-flex items-center gap-2 text-[12px] font-semibold text-[var(--text-secondary)] cursor-pointer select-none">
                  <Code2 className="h-3.5 w-3.5" />
                  <span>Lihat Query SQL Window Functions</span>
                </summary>
                <pre
                  data-lenis-prevent
                  className="mt-2.5 overflow-x-auto rounded-[var(--radius-control)] bg-[var(--bg-ink-card)] p-3.5 text-[11.5px] leading-relaxed text-[var(--text-on-ink)] font-mono-data"
                >
                  {data.sqlSnippets.windowTrend}
                </pre>
              </details>
            </div>

            {/* Peringkat Gedung */}
            <div className="rounded-[var(--radius-card)] border border-[var(--border-hairline)] bg-[var(--bg-surface)] shadow-[var(--shadow-subtle)] overflow-hidden xl:col-span-6">
              <div className="border-b border-[var(--border-hairline)] px-5 py-4">
                <h2 className="font-display text-[16.5px] font-bold text-[var(--text-primary)]">
                  Peringkat 9 Gedung (<code>RANK() OVER</code>)
                </h2>
                <p className="text-[12.5px] text-[var(--text-muted)]">
                  Urutan intensitas laporan per gedung beserta porsi terhadap total kampus.
                </p>
              </div>
              <div className="divide-y divide-[var(--border-hairline)]">
                {data.buildingRanking.map((b) => {
                  const maxCount = Math.max(1, data.buildingRanking[0]?.totalKasus ?? 1);
                  const widthPct = Math.round((b.totalKasus / maxCount) * 100);
                  return (
                    <div key={b.kodeGedung} className="px-5 py-3">
                      <div className="flex items-center justify-between gap-3 text-[13px]">
                        <div className="flex min-w-0 items-center gap-2.5">
                          <span className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-[6px] bg-[var(--bg-subtle)] font-mono-data text-[11.5px] font-bold text-[var(--text-primary)]">
                            #{b.peringkat}
                          </span>
                          <div className="min-w-0">
                            <p className="truncate font-semibold text-[var(--text-primary)]">
                              {b.kodeGedung} · {b.namaGedung}
                            </p>
                            <p className="text-[11.5px] text-[var(--text-muted)]">
                              {b.fakultasZona} · Kembali {b.tingkatKembaliPersen.toFixed(1)}%
                            </p>
                          </div>
                        </div>
                        <div className="shrink-0 text-right tabular-nums">
                          <p className="font-bold text-[var(--text-primary)]">
                            {b.totalKasus} kasus
                          </p>
                          <p className="text-[11.5px] text-[var(--text-muted)]">
                            {b.porsiPersen.toFixed(1)}%
                          </p>
                        </div>
                      </div>
                      <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-[var(--bg-subtle)]">
                        <div
                          className="h-full rounded-full bg-[var(--brand-primary)] transition-[width] duration-300"
                          style={{ width: `${widthPct}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </section>
        </>
      )}
    </div>
  );
}
