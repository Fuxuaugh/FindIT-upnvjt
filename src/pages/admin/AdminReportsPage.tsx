import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import {
  Check,
  Code2,
  Copy,
  Database,
  Download,
  ExternalLink,
  FileCode2,
  Filter,
  Play,
  Printer,
  RotateCcw,
} from "lucide-react";
import {
  ITEM_CATEGORIES,
  type AdminExportFormat,
  type AdminReportFilters,
  type AdminReportResponse,
  type ItemCategory,
  type ItemType,
  type Location,
  type PickupStatusFilter,
} from "../../../shared/types";
import { api, formatDateTimeId } from "../../lib/api";
import { Button } from "../../components/ui/Button";
import {
  EmptyState,
  InlineErrorBanner,
  SkeletonRows,
  useToast,
} from "../../components/ui/FeedbackStates";
import { SegmentedTabs } from "../../components/ui/SegmentedTabs";
import { StatusLabel } from "../../components/ui/StatusLabel";

type SqlTab = "function" | "where" | "definition";

const MONTH_OPTIONS = [
  { value: 1, label: "Januari" },
  { value: 2, label: "Februari" },
  { value: 3, label: "Maret" },
  { value: 4, label: "April" },
  { value: 5, label: "Mei" },
  { value: 6, label: "Juni" },
  { value: 7, label: "Juli" },
  { value: 8, label: "Agustus" },
  { value: 9, label: "September" },
  { value: 10, label: "Oktober" },
  { value: 11, label: "November" },
  { value: 12, label: "Desember" },
] as const;

interface QuickPreset {
  id: string;
  label: string;
  filters: AdminReportFilters;
}

const QUICK_PRESETS: QuickPreset[] = [
  {
    id: "taken-nov-2026",
    label: "Sudah Diambil · Nov 2026",
    filters: {
      statusAmbil: "SUDAH_DIAMBIL",
      bulan: 11,
      tahun: 2026,
    },
  },
  {
    id: "electronics-pending",
    label: "Elektronik Belum Diambil",
    filters: {
      kategori: "Elektronik",
      statusAmbil: "BELUM_DIAMBIL",
    },
  },
  {
    id: "building-fik",
    label: "Laporan Gedung FIK-01",
    filters: {
      kodeGedung: "FIK-01",
    },
  },
  {
    id: "range-sep-nov-2026",
    label: "Rentang Sep–Nov 2026",
    filters: {
      tanggalAwal: "2026-09-01",
      tanggalAkhir: "2026-11-30",
    },
  },
];

interface DraftFilterState {
  tanggalAwal: string;
  tanggalAkhir: string;
  bulan: string;
  tahun: string;
  kategori: ItemCategory | "";
  kodeGedung: string;
  statusAmbil: PickupStatusFilter | "";
  tipe: ItemType | "";
}

const EMPTY_DRAFT: DraftFilterState = {
  tanggalAwal: "",
  tanggalAkhir: "",
  bulan: "",
  tahun: "",
  kategori: "",
  kodeGedung: "",
  statusAmbil: "",
  tipe: "",
};

function toDraftState(filters: AdminReportFilters): DraftFilterState {
  return {
    tanggalAwal: filters.tanggalAwal ?? "",
    tanggalAkhir: filters.tanggalAkhir ?? "",
    bulan: filters.bulan !== undefined ? String(filters.bulan) : "",
    tahun: filters.tahun !== undefined ? String(filters.tahun) : "",
    kategori: filters.kategori ?? "",
    kodeGedung: filters.kodeGedung ?? "",
    statusAmbil: filters.statusAmbil ?? "",
    tipe: filters.tipe ?? "",
  };
}

function toApiFilters(draft: DraftFilterState): AdminReportFilters {
  return {
    tanggalAwal: draft.tanggalAwal || undefined,
    tanggalAkhir: draft.tanggalAkhir || undefined,
    bulan: draft.bulan ? Number(draft.bulan) : undefined,
    tahun: draft.tahun ? Number(draft.tahun) : undefined,
    kategori: draft.kategori || undefined,
    kodeGedung: draft.kodeGedung || undefined,
    statusAmbil: draft.statusAmbil || undefined,
    tipe: draft.tipe || undefined,
  };
}

function areFiltersEqual(a: DraftFilterState, b: DraftFilterState): boolean {
  return (
    a.tanggalAwal === b.tanggalAwal &&
    a.tanggalAkhir === b.tanggalAkhir &&
    a.bulan === b.bulan &&
    a.tahun === b.tahun &&
    a.kategori === b.kategori &&
    a.kodeGedung === b.kodeGedung &&
    a.statusAmbil === b.statusAmbil &&
    a.tipe === b.tipe
  );
}

export default function AdminReportsPage() {
  const toast = useToast();
  const [locations, setLocations] = useState<Location[]>([]);
  const [draft, setDraft] = useState<DraftFilterState>(EMPTY_DRAFT);
  const [applied, setApplied] = useState<DraftFilterState>(EMPTY_DRAFT);

  const [report, setReport] = useState<AdminReportResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [downloading, setDownloading] = useState<AdminExportFormat | null>(null);

  const [sqlTab, setSqlTab] = useState<SqlTab>("function");
  const [copiedSql, setCopiedSql] = useState(false);

  const executeReport = useCallback(async (targetFilters: AdminReportFilters) => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.getAdminReport(targetFilters);
      setReport(res);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Gagal memproses laporan dinamis dari fungsi SQL.",
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    void api
      .getLocations()
      .then((res) => {
        if (active) setLocations(res.locations);
      })
      .catch(() => {});
    void executeReport({});
    return () => {
      active = false;
    };
  }, [executeReport]);

  const isDirty = useMemo(() => !areFiltersEqual(draft, applied), [draft, applied]);

  const activeDraftCount = useMemo(() => {
    return Object.values(draft).filter((v) => v !== "").length;
  }, [draft]);

  const handleProcess = async (e: FormEvent) => {
    e.preventDefault();
    if (draft.tanggalAwal && draft.tanggalAkhir && draft.tanggalAwal > draft.tanggalAkhir) {
      const msg = "Tanggal awal tidak boleh lebih besar dari tanggal akhir.";
      setError(msg);
      toast.error("Rentang tanggal tidak valid", msg);
      return;
    }
    setApplied(draft);
    await executeReport(toApiFilters(draft));
  };

  const handleReset = async () => {
    setDraft(EMPTY_DRAFT);
    setApplied(EMPTY_DRAFT);
    await executeReport({});
  };

  const handleApplyPreset = async (preset: QuickPreset) => {
    const nextDraft = toDraftState(preset.filters);
    setDraft(nextDraft);
    setApplied(nextDraft);
    await executeReport(preset.filters);
  };

  const handleDownload = async (format: AdminExportFormat) => {
    setDownloading(format);
    try {
      const apiFilters = toApiFilters(applied);
      const result = await api.downloadAdminExport({
        format,
        ...apiFilters,
      });
      toast.success(
        `Laporan ${format.toUpperCase()} diunduh`,
        `${result.filename} (${Math.max(1, Math.round(result.sizeBytes / 1024))} KB)`,
      );
    } catch (err) {
      toast.error(
        "Gagal mengunduh laporan",
        err instanceof Error ? err.message : "Terjadi kesalahan saat ekspor.",
      );
    } finally {
      setDownloading(null);
    }
  };

  const activeSqlText = useMemo(() => {
    if (!report) return "";
    if (sqlTab === "function") return report.generatedSql.functionCall;
    if (sqlTab === "where") return report.generatedSql.equivalentWhereSql;
    return report.generatedSql.functionDefinition;
  }, [report, sqlTab]);

  const handleCopySql = async () => {
    if (!activeSqlText) return;
    try {
      await navigator.clipboard.writeText(activeSqlText);
      setCopiedSql(true);
      toast.info("SQL disalin", "Kueri SQL yang dieksekusi telah disalin ke clipboard.");
      window.setTimeout(() => setCopiedSql(false), 1800);
    } catch {
      toast.error("Gagal menyalin", "Browser membatasi akses clipboard.");
    }
  };

  const availableYears = report?.availableYears ?? [2026, 2025];

  return (
    <div className="space-y-6">
      {/* Header */}
      <section className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <h1 className="font-display text-[26px] font-bold tracking-[-0.025em] text-[var(--text-primary)] sm:text-[28px]">
            Laporan Dinamis Berbasis Fungsi SQL
          </h1>
          <p className="mt-1 text-[14px] text-[var(--text-secondary)]">
            Saring laporan barang berdasarkan rentang tanggal, bulan, tahun, jenis barang, gedung/ruangan, dan status pengambilan dengan memanggil{" "}
            <code className="rounded bg-[var(--bg-subtle)] px-1.5 py-0.5 text-[12.5px]">
              public.fn_laporan_barang(...)
            </code>{" "}
            (<code className="rounded bg-[var(--bg-subtle)] px-1.5 py-0.5 text-[12.5px]">WHERE ... AND ...</code>).
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 print:hidden">
          <Button
            variant="secondary"
            size="sm"
            leftIcon={<Download className="h-3.5 w-3.5" />}
            loading={downloading === "csv"}
            onClick={() => void handleDownload("csv")}
          >
            Unduh CSV
          </Button>
          <Button
            variant="secondary"
            size="sm"
            leftIcon={<FileCode2 className="h-3.5 w-3.5" />}
            loading={downloading === "xml"}
            onClick={() => void handleDownload("xml")}
          >
            Unduh XML
          </Button>
          <Button
            variant="secondary"
            size="sm"
            leftIcon={<Printer className="h-3.5 w-3.5" />}
            onClick={() => window.print()}
          >
            Cetak
          </Button>
        </div>
      </section>

      {/* Skenario Cepat (Quick Presets) */}
      <section className="rounded-[var(--radius-card)] border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-4 shadow-[var(--shadow-subtle)] print:hidden">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-[12px] font-semibold text-[var(--text-muted)]">
            Skenario Uji Cepat (1-Klik Isi Filter &amp; Jalankan SQL):
          </span>
          <div className="flex flex-wrap items-center gap-2">
            {QUICK_PRESETS.map((preset) => (
              <button
                key={preset.id}
                type="button"
                disabled={loading}
                onClick={() => void handleApplyPreset(preset)}
                className="inline-flex items-center gap-1.5 rounded-[var(--radius-control)] border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-3 py-1.5 text-[12px] font-semibold text-[var(--text-primary)] hover:border-[var(--brand-accent)] hover:bg-[var(--brand-accent-soft)] transition-colors cursor-pointer disabled:opacity-50"
              >
                <Filter className="h-3 w-3 text-[var(--brand-accent-text)]" />
                <span>{preset.label}</span>
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* Form Filter Input User */}
      <section className="rounded-[var(--radius-card)] border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5 shadow-[var(--shadow-subtle)] print:hidden">
        <form onSubmit={(e) => void handleProcess(e)} className="space-y-4">
          {/* Baris 1: Periode (Tanggal Awal, Tanggal Akhir, Bulan, Tahun) */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <div>
              <label
                htmlFor="rpt-tgl-awal"
                className="block text-[11.5px] font-semibold text-[var(--text-muted)]"
              >
                Tanggal Awal
              </label>
              <input
                id="rpt-tgl-awal"
                type="date"
                value={draft.tanggalAwal}
                onChange={(e) =>
                  setDraft((prev) => ({ ...prev, tanggalAwal: e.target.value }))
                }
                className="mt-1 h-9 w-full rounded-[var(--radius-control)] border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-3 text-[13px] text-[var(--text-primary)]"
              />
            </div>

            <div>
              <label
                htmlFor="rpt-tgl-akhir"
                className="block text-[11.5px] font-semibold text-[var(--text-muted)]"
              >
                Tanggal Akhir
              </label>
              <input
                id="rpt-tgl-akhir"
                type="date"
                value={draft.tanggalAkhir}
                onChange={(e) =>
                  setDraft((prev) => ({ ...prev, tanggalAkhir: e.target.value }))
                }
                className="mt-1 h-9 w-full rounded-[var(--radius-control)] border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-3 text-[13px] text-[var(--text-primary)]"
              />
            </div>

            <div>
              <label
                htmlFor="rpt-bulan"
                className="block text-[11.5px] font-semibold text-[var(--text-muted)]"
              >
                Bulan Kejadian
              </label>
              <select
                id="rpt-bulan"
                value={draft.bulan}
                onChange={(e) =>
                  setDraft((prev) => ({ ...prev, bulan: e.target.value }))
                }
                className="mt-1 h-9 w-full rounded-[var(--radius-control)] border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-3 text-[13px] text-[var(--text-primary)]"
              >
                <option value="">Semua Bulan</option>
                {MONTH_OPTIONS.map((m) => (
                  <option key={m.value} value={String(m.value)}>
                    {m.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="rpt-tahun"
                className="block text-[11.5px] font-semibold text-[var(--text-muted)]"
              >
                Tahun
              </label>
              <select
                id="rpt-tahun"
                value={draft.tahun}
                onChange={(e) =>
                  setDraft((prev) => ({ ...prev, tahun: e.target.value }))
                }
                className="mt-1 h-9 w-full rounded-[var(--radius-control)] border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-3 text-[13px] text-[var(--text-primary)]"
              >
                <option value="">Semua Tahun</option>
                {availableYears.map((yr) => (
                  <option key={yr} value={String(yr)}>
                    {yr}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Baris 2: Dimensi Barang & Lokasi */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <div>
              <label
                htmlFor="rpt-kategori"
                className="block text-[11.5px] font-semibold text-[var(--text-muted)]"
              >
                Jenis / Kategori Barang
              </label>
              <select
                id="rpt-kategori"
                value={draft.kategori}
                onChange={(e) =>
                  setDraft((prev) => ({
                    ...prev,
                    kategori: e.target.value as ItemCategory | "",
                  }))
                }
                className="mt-1 h-9 w-full rounded-[var(--radius-control)] border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-3 text-[13px] text-[var(--text-primary)]"
              >
                <option value="">Semua Jenis Barang</option>
                {ITEM_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="rpt-gedung"
                className="block text-[11.5px] font-semibold text-[var(--text-muted)]"
              >
                Gedung / Ruangan Kampus
              </label>
              <select
                id="rpt-gedung"
                value={draft.kodeGedung}
                onChange={(e) =>
                  setDraft((prev) => ({ ...prev, kodeGedung: e.target.value }))
                }
                className="mt-1 h-9 w-full rounded-[var(--radius-control)] border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-3 text-[13px] text-[var(--text-primary)]"
              >
                <option value="">Semua Gedung / Ruangan</option>
                {locations.map((loc) => (
                  <option key={loc.id} value={loc.kodeGedung}>
                    {loc.kodeGedung} — {loc.namaGedung}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="rpt-status-ambil"
                className="block text-[11.5px] font-semibold text-[var(--text-muted)]"
              >
                Status Pengambilan Barang
              </label>
              <select
                id="rpt-status-ambil"
                value={draft.statusAmbil}
                onChange={(e) =>
                  setDraft((prev) => ({
                    ...prev,
                    statusAmbil: e.target.value as PickupStatusFilter | "",
                  }))
                }
                className="mt-1 h-9 w-full rounded-[var(--radius-control)] border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-3 text-[13px] text-[var(--text-primary)]"
              >
                <option value="">Semua (Sudah &amp; Belum Diambil)</option>
                <option value="SUDAH_DIAMBIL">Sudah Diambil (RETURNED)</option>
                <option value="BELUM_DIAMBIL">Belum Diambil (OPEN / MATCHED / CLAIMED)</option>
              </select>
            </div>

            <div>
              <label
                htmlFor="rpt-tipe"
                className="block text-[11.5px] font-semibold text-[var(--text-muted)]"
              >
                Tipe Laporan
              </label>
              <select
                id="rpt-tipe"
                value={draft.tipe}
                onChange={(e) =>
                  setDraft((prev) => ({
                    ...prev,
                    tipe: e.target.value as ItemType | "",
                  }))
                }
                className="mt-1 h-9 w-full rounded-[var(--radius-control)] border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-3 text-[13px] text-[var(--text-primary)]"
              >
                <option value="">Semua Tipe (Temuan &amp; Hilang)</option>
                <option value="TEMUAN">Temuan</option>
                <option value="HILANG">Hilang</option>
              </select>
            </div>
          </div>

          {/* Baris Aksi Form */}
          <div className="flex flex-col gap-3 border-t border-[var(--border-hairline)] pt-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex flex-wrap items-center gap-2 text-[12.5px]">
              <span className="inline-flex items-center gap-1.5 rounded-[6px] border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-2.5 py-1 font-medium text-[var(--text-secondary)]">
                <Database className="h-3.5 w-3.5 text-[var(--brand-primary)]" />
                <span>
                  {activeDraftCount > 0
                    ? `${activeDraftCount} kondisi WHERE aktif`
                    : "Menampilkan seluruh data (tanpa WHERE)"}
                </span>
              </span>

              {isDirty && (
                <span className="inline-flex items-center rounded-[6px] border border-[var(--status-pending-border)] bg-[var(--status-pending-bg)] px-2.5 py-1 text-[12px] font-semibold text-[var(--status-pending)]">
                  Filter berubah — klik Proses Laporan untuk menjalankan SQL
                </span>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {activeDraftCount > 0 && (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  leftIcon={<RotateCcw className="h-3.5 w-3.5" />}
                  disabled={loading}
                  onClick={() => void handleReset()}
                >
                  Reset Filter
                </Button>
              )}
              <Button
                type="submit"
                variant="primary"
                size="md"
                loading={loading}
                loadingText="Memproses SQL..."
                leftIcon={<Play className="h-4 w-4" />}
              >
                Proses Laporan
              </Button>
            </div>
          </div>
        </form>
      </section>

      {error && (
        <InlineErrorBanner
          title="Gagal memproses laporan"
          message={error}
          onRetry={() => void executeReport(toApiFilters(applied))}
        />
      )}

      {loading && !report ? (
        <SkeletonRows
          rows={6}
          columns={6}
          label="Memanggil fungsi SQL fn_laporan_barang..."
        />
      ) : !report ? null : (
        <>
          {/* 4 Kartu Ringkasan KPI */}
          <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <article className="rounded-[var(--radius-card)] border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5 shadow-[var(--shadow-subtle)]">
              <p className="text-[12.5px] font-medium text-[var(--text-muted)]">
                Total Hasil Laporan
              </p>
              <p className="mt-2 font-display text-[30px] font-bold tabular-nums text-[var(--text-primary)]">
                {report.summary.totalRows}
              </p>
              <p className="mt-1 text-[12px] text-[var(--text-secondary)]">
                Baris cocok dengan filter SQL
              </p>
            </article>

            <article className="rounded-[var(--radius-card)] border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5 shadow-[var(--shadow-subtle)]">
              <p className="text-[12.5px] font-medium text-[var(--text-muted)]">
                Sudah Diambil (RETURNED)
              </p>
              <p className="mt-2 font-display text-[30px] font-bold tabular-nums text-[var(--status-returned)]">
                {report.summary.sudahDiambil}
              </p>
              <p className="mt-1 text-[12px] text-[var(--text-secondary)] tabular-nums">
                {report.summary.tingkatDiambilPersen.toFixed(1)}% dari hasil filter
              </p>
            </article>

            <article className="rounded-[var(--radius-card)] border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5 shadow-[var(--shadow-subtle)]">
              <p className="text-[12.5px] font-medium text-[var(--text-muted)]">
                Belum Diambil
              </p>
              <p className="mt-2 font-display text-[30px] font-bold tabular-nums text-[var(--status-pending)]">
                {report.summary.belumDiambil}
              </p>
              <p className="mt-1 text-[12px] text-[var(--text-secondary)]">
                Status OPEN, MATCHED, atau CLAIMED
              </p>
            </article>

            <article className="rounded-[var(--radius-card)] border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5 shadow-[var(--shadow-subtle)]">
              <p className="text-[12.5px] font-medium text-[var(--text-muted)]">
                Komposisi &amp; Eksekusi Query
              </p>
              <p className="mt-2 font-display text-[22px] font-bold tabular-nums text-[var(--text-primary)]">
                {report.summary.temuan} Temuan · {report.summary.hilang} Hilang
              </p>
              <div className="mt-2 flex flex-wrap items-center gap-1.5 text-[11.5px]">
                <span className="rounded bg-[var(--brand-primary-soft)] px-2 py-0.5 font-semibold text-[var(--brand-primary)]">
                  {report.sqlFunctionUsed
                    ? "fn_laporan_barang()"
                    : report.dbMode === "postgres"
                      ? "SQL Parameterized"
                      : "In-Memory Fallback"}
                </span>
                <span className="font-mono-data text-[var(--text-muted)]">
                  {report.executionTimeMs.toFixed(2)} ms
                </span>
              </div>
            </article>
          </section>

          {/* Panel Transparansi SQL yang Dieksekusi */}
          <section className="rounded-[var(--radius-card)] border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5 shadow-[var(--shadow-subtle)] print:hidden">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-center gap-2">
                <Code2 className="h-4.5 w-4.5 text-[var(--brand-primary)]" />
                <div>
                  <h2 className="font-display text-[15.5px] font-bold text-[var(--text-primary)]">
                    Query &amp; Fungsi SQL yang Dieksekusi
                  </h2>
                  <p className="text-[12px] text-[var(--text-muted)]">
                    Otomatis diperbarui berdasarkan inputan filter yang diproses.
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <SegmentedTabs<SqlTab>
                  layoutId="admin-report-sql-tabs"
                  size="sm"
                  value={sqlTab}
                  onChange={setSqlTab}
                  options={[
                    { value: "function", label: "Fungsi SQL" },
                    { value: "where", label: "Klausa WHERE" },
                    { value: "definition", label: "CREATE FUNCTION" },
                  ]}
                />
                <Button
                  variant="secondary"
                  size="sm"
                  leftIcon={
                    copiedSql ? (
                      <Check className="h-3.5 w-3.5 text-[var(--status-returned)]" />
                    ) : (
                      <Copy className="h-3.5 w-3.5" />
                    )
                  }
                  onClick={() => void handleCopySql()}
                >
                  {copiedSql ? "Tersalin" : "Salin SQL"}
                </Button>
              </div>
            </div>

            {sqlTab === "where" && report.generatedSql.whereConditions.length > 0 && (
              <div className="mt-3 flex flex-wrap gap-1.5">
                {report.generatedSql.whereConditions.map((cond, idx) => (
                  <code
                    key={`${idx}-${cond}`}
                    className="rounded-[6px] border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-2 py-1 text-[11.5px] text-[var(--text-primary)]"
                  >
                    {idx > 0 ? `AND ${cond}` : cond}
                  </code>
                ))}
              </div>
            )}

            <pre
              data-lenis-prevent
              className="mt-3 max-h-[300px] overflow-auto rounded-[var(--radius-control)] border border-[var(--border-ink)] bg-[var(--bg-ink-slab)] p-4 font-mono text-[12px] leading-relaxed text-[var(--text-on-ink)]"
            >
              <code>{activeSqlText}</code>
            </pre>
          </section>

          {/* Tabel Hasil Laporan */}
          <section className="overflow-hidden rounded-[var(--radius-card)] border border-[var(--border-hairline)] bg-[var(--bg-surface)] shadow-[var(--shadow-subtle)]">
            <div className="flex flex-col gap-1 border-b border-[var(--border-hairline)] px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h2 className="font-display text-[16px] font-bold text-[var(--text-primary)]">
                  Daftar Barang Hasil Laporan ({report.rows.length})
                </h2>
                <p className="text-[12.5px] text-[var(--text-muted)]">
                  Diurutkan dari kejadian terbaru (waktu WIB · Asia/Jakarta). Data sensitif pelapor tetap terlindungi sesuai UU PDP No. 27/2022.
                </p>
              </div>
            </div>

            {report.rows.length === 0 ? (
              <div className="p-6">
                <EmptyState
                  icon={<Filter className="h-5 w-5" />}
                  title="Tidak ada barang yang cocok dengan filter"
                  description="Coba longgarkan rentang tanggal, pilih bulan/tahun lain, atau reset seluruh filter untuk menampilkan semua data."
                  actionLabel="Reset Semua Filter"
                  onAction={() => void handleReset()}
                />
              </div>
            ) : (
              <div className="overflow-x-auto" data-lenis-prevent>
                <table className="w-full min-w-[860px] border-collapse text-left text-[13px]">
                  <thead>
                    <tr className="border-b border-[var(--border-hairline)] bg-[var(--bg-subtle)] text-[11.5px] font-semibold uppercase tracking-wide text-[var(--text-muted)]">
                      <th className="px-4 py-3">ID</th>
                      <th className="px-4 py-3">Nama Barang &amp; Tipe</th>
                      <th className="px-4 py-3">Kategori</th>
                      <th className="px-4 py-3">Gedung / Zona</th>
                      <th className="px-4 py-3">Pelapor</th>
                      <th className="px-4 py-3">Waktu Kejadian</th>
                      <th className="px-4 py-3">Status Pengambilan</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--border-hairline)]">
                    {report.rows.map((row) => (
                      <tr
                        key={row.id}
                        className="hover:bg-[var(--bg-subtle)]/60 transition-colors"
                      >
                        <td className="px-4 py-3 font-mono-data text-[12px] text-[var(--text-muted)]">
                          #{row.id}
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex flex-col gap-1">
                            <a
                              href={`/katalog/${row.id}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 font-semibold text-[var(--text-primary)] hover:text-[var(--brand-primary)] hover:underline"
                            >
                              <span>{row.namaBarang}</span>
                              <ExternalLink className="h-3 w-3 shrink-0 opacity-60 print:hidden" />
                            </a>
                            <div>
                              <StatusLabel status={row.tipe} appearance="inline" />
                            </div>
                          </div>
                        </td>
                        <td className="px-4 py-3 text-[var(--text-secondary)]">
                          {row.kategori}
                        </td>
                        <td className="px-4 py-3">
                          <p className="font-medium text-[var(--text-primary)]">
                            {row.kodeGedung} — {row.namaGedung}
                          </p>
                          <p className="text-[11.5px] text-[var(--text-muted)]">
                            {row.fakultasZona}
                          </p>
                        </td>
                        <td className="px-4 py-3 text-[var(--text-secondary)]">
                          {row.pelaporNama}
                        </td>
                        <td className="px-4 py-3 whitespace-nowrap text-[12.5px] text-[var(--text-secondary)]">
                          {formatDateTimeId(row.waktuKejadian)}
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex flex-col items-start gap-1">
                            <StatusLabel
                              status={
                                row.statusPengambilan === "Sudah Diambil"
                                  ? "RETURNED"
                                  : "PENDING"
                              }
                              label={row.statusPengambilan}
                              appearance="framed"
                            />
                            <span className="font-mono-data text-[11px] text-[var(--text-muted)]">
                              Status: {row.status}
                            </span>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </>
      )}
    </div>
  );
}
