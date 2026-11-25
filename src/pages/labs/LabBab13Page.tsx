import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Check,
  Code2,
  Copy,
  Database,
  GitBranch,
  Layers,
  Play,
  RotateCcw,
  ShieldCheck,
  Terminal,
} from "lucide-react";
import {
  ITEM_CATEGORIES,
  type ApiErrorResponse,
  type ItemCategory,
  type ItemType,
  type OlapEtlResponse,
  type OlapGroupingMode,
  type OlapLocationGrain,
  type OlapQueryResponse,
  type OlapTimeGrain,
} from "../../../shared/types";
import { OlapBarChart } from "../../components/labs/bab13/OlapBarChart";
import { OlapPivotTable } from "../../components/labs/bab13/OlapPivotTable";
import {
  StarSchemaDiagram,
  type StarTableId,
} from "../../components/labs/bab13/StarSchemaDiagram";
import { Button } from "../../components/ui/Button";
import {
  EmptyState,
  InlineErrorBanner,
  SkeletonBlock,
  SkeletonRows,
  useToast,
} from "../../components/ui/FeedbackStates";
import { SegmentedTabs } from "../../components/ui/SegmentedTabs";
import { StatusLabel } from "../../components/ui/StatusLabel";
import { COPY } from "../../content/copy";

interface ScdLocationVersion {
  locationKey: number;
  locationId: number;
  kodeGedung: string;
  namaGedung: string;
  fakultasZona: string;
  versiScd: number;
  isCurrent: boolean;
  effectiveFrom: string;
  effectiveTo: string | null;
}

interface OlapEtlDetailed extends OlapEtlResponse {
  durationMs?: number;
  scdVersions?: ScdLocationVersion[];
}

interface OlapQueryDetailed extends OlapQueryResponse {
  diceSemester?: string;
  availableSemesters?: string[];
  executionMs?: number;
  scdVersions?: ScdLocationVersion[];
}

async function fetchLabJson<T>(url: string, init?: RequestInit): Promise<T> {
  const response = await fetch(url, {
    headers: {
      "Content-Type": "application/json",
      ...(init?.headers ?? {}),
    },
    ...init,
  });

  if (!response.ok) {
    let message = `Permintaan gagal dengan status ${response.status}.`;
    try {
      const errBody = (await response.json()) as ApiErrorResponse;
      if (errBody?.error?.message) {
        message = errBody.error.message;
      }
    } catch {
      // Abaikan kegagalan parsing JSON error
    }
    throw new Error(message);
  }

  return (await response.json()) as T;
}

const SCD_TARGET_BUILDINGS = [
  { code: "GKB-02", label: "GKB-02 · Gedung Kuliah Bersama" },
  { code: "FIK-01", label: "FIK-01 · Gedung FIK" },
  { code: "FT-03", label: "FT-03 · Fakultas Teknik" },
] as const;

const TABLE_INSPECTOR_META: Record<
  StarTableId,
  { title: string; role: string; columns: string[]; note: string }
> = {
  fact: {
    title: "fact_lost_found",
    role: "Tabel Fakta Utama (Granularitas: 1 baris per laporan barang)",
    columns: [
      "fact_id (PK)",
      "item_id (UK → items.id)",
      "date_key (FK → dim_waktu)",
      "location_key (FK → dim_lokasi)",
      "category_key (FK → dim_kategori)",
      "tipe (HILANG | TEMUAN)",
      "jumlah_kasus (Measure)",
      "is_returned (0 | 1)",
      "durasi_kembali_jam (Measure)",
    ],
    note: "Menyimpan metrik aditif & semi-aditif agar query ROLLUP, CUBE, dan GROUPING SETS cepat dihitung tanpa memindai tabel OLTP.",
  },
  dim_lokasi: {
    title: "dim_lokasi (SCD Type 2)",
    role: "Dimensi Geografi Kampus dengan Pelacakan Histori Versi",
    columns: [
      "location_key (Surrogate PK)",
      "location_id (Natural Key)",
      "kode_gedung",
      "nama_gedung",
      "fakultas_zona",
      "versi_scd",
      "is_current (boolean)",
      "effective_from / effective_to",
    ],
    note: COPY.labs.bab13.etl.scd2Explanation,
  },
  dim_waktu: {
    title: "dim_waktu",
    role: "Dimensi Kalender Akademik UPNVJT",
    columns: [
      "date_key (PK YYYYMMDD)",
      "tanggal",
      "bulan",
      "nama_bulan",
      "kuartal (Q1..Q4)",
      "tahun",
      "semester_akademik",
    ],
    note: "Mendukung operasi Drill-down dan Roll-up antara semester akademik (Ganjil/Genap) dan rincian bulanan.",
  },
  dim_kategori: {
    title: "dim_kategori",
    role: "Dimensi Klasifikasi & Tingkat Urgensi Barang",
    columns: [
      "category_key (PK)",
      "nama_kategori (6 kelas)",
      "tingkat_urgensi (TINGGI | SEDANG | RENDAH)",
    ],
    note: "Menyediakan sumbu penyaringan Dice untuk memetakan tingkat pengembalian kategori bernilai tinggi seperti Elektronik dan Dokumen/KTM.",
  },
  oltp: {
    title: "OLTP Source: items + claims + locations",
    role: "Sumber Operasional Transaksional Portal FindIt",
    columns: [
      "items (laporan hilang & temuan)",
      "claims (verifikasi status APPROVED)",
      "locations (9 gedung UPNVJT)",
    ],
    note: "Pipeline ETL menarik baris terbaru dari tabel operasional, menghitung durasi kembali (jam), lalu memuatnya secara idempoten ke Skema Bintang.",
  },
};

export default function LabBab13Page() {
  const toast = useToast();

  // State kontrol OLAP Cube
  const [mode, setMode] = useState<OlapGroupingMode>("ROLLUP");
  const [locationGrain, setLocationGrain] = useState<OlapLocationGrain>("fakultas_zona");
  const [timeGrain, setTimeGrain] = useState<OlapTimeGrain>("semester_akademik");
  const [sliceTipe, setSliceTipe] = useState<ItemType | "ALL">("ALL");
  const [diceKategori, setDiceKategori] = useState<ItemCategory | "ALL">("ALL");
  const [diceSemester, setDiceSemester] = useState<string>("ALL");

  // State data OLAP & ETL
  const [olapData, setOlapData] = useState<OlapQueryDetailed | null>(null);
  const [loadingOlap, setLoadingOlap] = useState<boolean>(true);
  const [olapError, setOlapError] = useState<string | null>(null);

  const [etlResult, setEtlResult] = useState<OlapEtlDetailed | null>(null);
  const [syncingEtl, setSyncingEtl] = useState<boolean>(false);
  const [syncingScd2, setSyncingScd2] = useState<boolean>(false);
  const [etlError, setEtlError] = useState<string | null>(null);
  const [scdTargetCode, setScdTargetCode] = useState<string>("GKB-02");

  // State UI interaktif
  const [pulseSequence, setPulseSequence] = useState<number>(0);
  const [lastPulseWasScd2, setLastPulseWasScd2] = useState<boolean>(false);
  const [activeTable, setActiveTable] = useState<StarTableId>("fact");
  const [copiedSql, setCopiedSql] = useState<boolean>(false);
  const [etlSideTab, setEtlSideTab] = useState<"logs" | "scd2">("logs");

  const fetchOlap = useCallback(async () => {
    setLoadingOlap(true);
    setOlapError(null);
    try {
      const qs = new URLSearchParams({
        mode,
        locationGrain,
        timeGrain,
        sliceTipe,
        diceKategori,
        diceSemester,
      });
      const data = await fetchLabJson<OlapQueryDetailed>(
        `/api/lab/olap/query?${qs.toString()}`,
      );
      setOlapData(data);
    } catch (err) {
      setOlapError(
        err instanceof Error ? err.message : COPY.states.error.server.description,
      );
    } finally {
      setLoadingOlap(false);
    }
  }, [mode, locationGrain, timeGrain, sliceTipe, diceKategori, diceSemester]);

  useEffect(() => {
    void fetchOlap();
  }, [fetchOlap]);

  const handleRunEtl = async (simulateScd2: boolean) => {
    setEtlError(null);
    if (simulateScd2) setSyncingScd2(true);
    else setSyncingEtl(true);

    try {
      const result = await fetchLabJson<OlapEtlDetailed>("/api/lab/olap/etl", {
        method: "POST",
        body: JSON.stringify({
          simulateScd2,
          locationCode: scdTargetCode,
        }),
      });
      setEtlResult(result);
      setLastPulseWasScd2(simulateScd2);
      setPulseSequence((seq) => seq + 1);
      if (simulateScd2) {
        setActiveTable("dim_lokasi");
        setEtlSideTab("scd2");
      }

      toast.success(
        simulateScd2 ? "SCD Type 2 & ETL diperbarui" : COPY.states.toast.etlSynced.title,
        simulateScd2 && result.scdEvent
          ? result.scdEvent
          : `${result.insertedRows} baris baru, ${result.updatedRows} diperbarui (${result.factRowsAfter} total baris fakta).`,
      );

      await fetchOlap();
    } catch (err) {
      const msg = err instanceof Error ? err.message : COPY.states.error.etl.description;
      setEtlError(msg);
      toast.error(COPY.states.error.etl.title, msg);
    } finally {
      setSyncingEtl(false);
      setSyncingScd2(false);
    }
  };

  const handleCopySql = async () => {
    if (!olapData?.sql) return;
    try {
      await navigator.clipboard.writeText(olapData.sql);
      setCopiedSql(true);
      toast.info("SQL disalin", "Query OLAP PostgreSQL siap ditempel ke psql atau SQL Editor.");
      window.setTimeout(() => setCopiedSql(false), 1800);
    } catch {
      toast.warning("Gagal menyalin otomatis", "Sorot teks SQL secara manual untuk menyalin.");
    }
  };

  const handleResetFilters = () => {
    setMode("ROLLUP");
    setLocationGrain("fakultas_zona");
    setTimeGrain("semester_akademik");
    setSliceTipe("ALL");
    setDiceKategori("ALL");
    setDiceSemester("ALL");
  };

  const hasCustomFilters =
    mode !== "ROLLUP" ||
    locationGrain !== "fakultas_zona" ||
    timeGrain !== "semester_akademik" ||
    sliceTipe !== "ALL" ||
    diceKategori !== "ALL" ||
    diceSemester !== "ALL";

  const starCounts = olapData?.starSchemaCounts ?? {
    dimWaktu: etlResult?.dimWaktuCount ?? 0,
    dimLokasi: etlResult?.dimLokasiScdVersions ?? 0,
    dimKategori: etlResult?.dimKategoriCount ?? 6,
    factLostFound: etlResult?.factRowsAfter ?? 0,
  };

  const scdVersions = useMemo<ScdLocationVersion[]>(
    () => etlResult?.scdVersions ?? olapData?.scdVersions ?? [],
    [etlResult, olapData],
  );

  const availableSemesters = useMemo<string[]>(
    () => olapData?.availableSemesters ?? [],
    [olapData],
  );

  const grandTotalRow = useMemo(
    () => olapData?.rows.find((r) => r.isGrandTotal) ?? null,
    [olapData],
  );

  const activeClauseInfo = useMemo(
    () => COPY.labs.bab13.clauses.find((c) => c.id === mode) ?? COPY.labs.bab13.clauses[0],
    [mode],
  );

  const dbMode = olapData?.dbMode ?? etlResult?.dbMode ?? "memory";
  const inspectedTable = TABLE_INSPECTOR_META[activeTable];

  return (
    <div className="mx-auto w-full max-w-[1440px] space-y-6 px-4 py-6 sm:px-6 lg:px-8">
      {/* Header Operasional Lab Bab 13 (tanpa kicker di atas H1) */}
      <header className="flex flex-col gap-4 border-b border-[var(--border-hairline)] pb-5 lg:flex-row lg:items-end lg:justify-between">
        <div className="space-y-1.5">
          <h1 className="font-body text-[24px] font-semibold leading-tight tracking-[-0.02em] text-[var(--text-primary)] sm:text-[26px]">
            {COPY.labs.bab13.title}
          </h1>
          <p className="prose-measure text-[14px] leading-relaxed text-[var(--text-secondary)]">
            {COPY.labs.bab13.subtitle}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <StatusLabel
            status={dbMode === "postgres" ? "COMMIT" : "ACTIVE"}
            appearance="framed"
            label={
              dbMode === "postgres"
                ? COPY.labs.shared.liveDbBadge
                : COPY.labs.shared.memoryDbBadge
            }
          />
          <Button
            variant="primary"
            size="sm"
            loading={syncingEtl}
            loadingText={COPY.labs.bab13.etl.runningLabel}
            disabled={syncingScd2}
            leftIcon={<Play className="h-3.5 w-3.5" />}
            onClick={() => void handleRunEtl(false)}
          >
            {COPY.labs.bab13.etl.buttonLabel}
          </Button>
          <Button
            variant="secondary"
            size="sm"
            loading={syncingScd2}
            loadingText="Menulis versi SCD2..."
            disabled={syncingEtl}
            leftIcon={<GitBranch className="h-3.5 w-3.5" />}
            onClick={() => void handleRunEtl(true)}
          >
            {COPY.labs.bab13.etl.scdDemoButton}
          </Button>
        </div>
      </header>

      {/* Ringkasan Metrik Fakta OLAP Aktif */}
      <section
        aria-label="Ringkasan Data Warehouse"
        className="grid grid-cols-2 gap-3 sm:grid-cols-4"
      >
        <div className="rounded-[var(--radius-card)] border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-4 py-3">
          <p className="font-mono-data text-[10.5px] font-semibold tracking-[0.06em] uppercase text-[var(--text-muted)]">
            Baris fact_lost_found
          </p>
          <p className="mt-1 font-mono-data text-[22px] font-semibold text-[var(--text-primary)]">
            {starCounts.factLostFound}
          </p>
          <p className="text-[12px] text-[var(--text-secondary)]">
            {starCounts.dimWaktu} tanggal · {starCounts.dimLokasi} versi lokasi
          </p>
        </div>

        <div className="rounded-[var(--radius-card)] border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-4 py-3">
          <p className="font-mono-data text-[10.5px] font-semibold tracking-[0.06em] uppercase text-[var(--text-muted)]">
            Grand Total Irisan
          </p>
          <p className="mt-1 font-mono-data text-[22px] font-semibold text-[var(--text-primary)]">
            {grandTotalRow ? grandTotalRow.jumlahKasus : "—"}
          </p>
          <p className="text-[12px] text-[var(--text-secondary)]">
            Slice: {sliceTipe} · Dice: {diceKategori === "ALL" ? "Semua" : diceKategori}
          </p>
        </div>

        <div className="rounded-[var(--radius-card)] border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-4 py-3">
          <p className="font-mono-data text-[10.5px] font-semibold tracking-[0.06em] uppercase text-[var(--text-muted)]">
            Rasio Pengembalian
          </p>
          <p className="mt-1 font-mono-data text-[22px] font-semibold text-[var(--status-returned)]">
            {grandTotalRow ? `${grandTotalRow.tingkatKembaliPersen.toFixed(1)}%` : "—"}
          </p>
          <p className="text-[12px] text-[var(--text-secondary)]">
            {grandTotalRow
              ? `${grandTotalRow.jumlahDikembalikan} kembali · rata ${grandTotalRow.rataDurasiJam ?? "—"} jam`
              : "Menunggu hasil query OLAP"}
          </p>
        </div>

        <div className="rounded-[var(--radius-card)] border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-4 py-3">
          <p className="font-mono-data text-[10.5px] font-semibold tracking-[0.06em] uppercase text-[var(--text-muted)]">
            Waktu Query OLAP
          </p>
          <p className="mt-1 font-mono-data text-[22px] font-semibold text-[var(--text-primary)]">
            {olapData?.executionMs !== undefined ? `${olapData.executionMs} ms` : "—"}
          </p>
          <p className="text-[12px] text-[var(--text-secondary)]">
            Klausa: {mode.replace("_", " ")} ({olapData?.rows.length ?? 0} baris)
          </p>
        </div>
      </section>

      {etlError && (
        <InlineErrorBanner
          title={COPY.states.error.etl.title}
          message={etlError}
          onRetry={() => void handleRunEtl(false)}
          onDismiss={() => setEtlError(null)}
        />
      )}

      {/* ====================================================================
       * ZONA 1: Star Schema SVG Interaktif (Kiri) + Dek Kontrol ETL & SCD2 (Kanan)
       * ==================================================================== */}
      <section
        aria-label="Diagram Star Schema dan Kontrol ETL"
        className="grid grid-cols-1 gap-5 xl:grid-cols-12"
      >
        {/* Kanvas Visual Kiri (7 kolom) */}
        <div className="space-y-4 xl:col-span-7">
          <StarSchemaDiagram
            counts={starCounts}
            scdVersionCount={scdVersions.length || starCounts.dimLokasi}
            sourceItemsCount={etlResult?.sourceItemsCount}
            pulseSequence={pulseSequence}
            lastPulseWasScd2={lastPulseWasScd2}
            isSyncing={syncingEtl || syncingScd2}
            activeTable={activeTable}
            onSelectTable={setActiveTable}
            locationGrain={locationGrain}
            timeGrain={timeGrain}
          />

          {/* Inspektor Tabel Star Schema Terpilih */}
          <div className="rounded-[var(--radius-card)] border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Database className="h-4 w-4 text-[var(--brand-primary)]" aria-hidden="true" />
                <h2 className="font-mono-data text-[13.5px] font-semibold text-[var(--text-primary)]">
                  {inspectedTable.title}
                </h2>
              </div>
              <span className="text-[12px] text-[var(--text-muted)]">
                {inspectedTable.role}
              </span>
            </div>

            <div className="mt-3 flex flex-wrap gap-1.5">
              {inspectedTable.columns.map((col) => (
                <span
                  key={col}
                  className="rounded-[4px] border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-2 py-0.5 font-mono-data text-[11px] text-[var(--text-secondary)]"
                >
                  {col}
                </span>
              ))}
            </div>

            <p className="mt-3 prose-measure text-[12.5px] leading-relaxed text-[var(--text-secondary)]">
              {inspectedTable.note}
            </p>
          </div>
        </div>

        {/* Dek Kontrol ETL & SCD Type 2 Kanan (5 kolom) */}
        <aside
          aria-label="Panel Kontrol ETL dan Histori SCD Type 2"
          className="flex flex-col rounded-[var(--radius-card)] border border-[var(--border-hairline)] bg-[var(--bg-surface)] xl:col-span-5"
        >
          <div className="border-b border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-4 py-3">
            <h2 className="font-body text-[14.5px] font-semibold text-[var(--text-primary)]">
              Pipeline ETL &amp; Kontrol SCD Type 2
            </h2>
            <p className="mt-0.5 text-[12.5px] text-[var(--text-secondary)]">
              Sinkronkan data OLTP terbaru atau uji pembaruan histori dimensi lokasi.
            </p>
          </div>

          <div className="space-y-4 p-4">
            {/* 3 Langkah E-T-L */}
            <ol className="space-y-2 text-[12.5px] text-[var(--text-secondary)]">
              <li className="rounded-[4px] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-2">
                <span className="font-mono-data text-[11px] font-semibold text-[var(--brand-primary)]">
                  01 EXTRACT ·{" "}
                </span>
                {COPY.labs.bab13.etl.extractNote.replace(/^Extract:\s*/i, "")}
              </li>
              <li className="rounded-[4px] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-2">
                <span className="font-mono-data text-[11px] font-semibold text-[var(--brand-primary)]">
                  02 TRANSFORM ·{" "}
                </span>
                {COPY.labs.bab13.etl.transformNote.replace(/^Transform:\s*/i, "")}
              </li>
              <li className="rounded-[4px] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-2">
                <span className="font-mono-data text-[11px] font-semibold text-[var(--brand-primary)]">
                  03 LOAD ·{" "}
                </span>
                {COPY.labs.bab13.etl.loadNote.replace(/^Load:\s*/i, "")}
              </li>
            </ol>

            {/* Kontrol Target Simulasi SCD Type 2 */}
            <div className="space-y-2 rounded-[var(--radius-control)] border border-[var(--border-hairline)] bg-[var(--bg-subtle)] p-3">
              <div className="flex items-center justify-between gap-2">
                <label
                  htmlFor="scd2-building-select"
                  className="text-[12.5px] font-medium text-[var(--text-primary)]"
                >
                  Target Gedung Demo SCD Type 2
                </label>
                <span className="font-mono-data text-[10.5px] text-[var(--text-muted)]">
                  is_current → false, v+1
                </span>
              </div>
              <div className="flex flex-col gap-2 sm:flex-row">
                <select
                  id="scd2-building-select"
                  value={scdTargetCode}
                  onChange={(e) => setScdTargetCode(e.target.value)}
                  className="h-9 flex-1 rounded-[var(--radius-control)] border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2.5 font-mono-data text-[12px] text-[var(--text-primary)]"
                >
                  {SCD_TARGET_BUILDINGS.map((b) => (
                    <option key={b.code} value={b.code}>
                      {b.label}
                    </option>
                  ))}
                </select>
                <Button
                  variant="accent"
                  size="sm"
                  loading={syncingScd2}
                  disabled={syncingEtl}
                  onClick={() => void handleRunEtl(true)}
                >
                  Picu SCD2
                </Button>
              </div>
            </div>

            {/* Tab Log ETL vs Histori Versi SCD Type 2 */}
            <div className="space-y-2.5">
              <SegmentedTabs<"logs" | "scd2">
                size="sm"
                layoutId="bab13-etl-side-tab"
                ariaLabel="Log ETL atau Histori SCD Type 2"
                value={etlSideTab}
                onChange={setEtlSideTab}
                options={[
                  {
                    value: "logs",
                    label: "Log Eksekusi ETL",
                    count: etlResult?.logs.length ?? 0,
                  },
                  {
                    value: "scd2",
                    label: "Versi dim_lokasi (SCD2)",
                    count: scdVersions.length,
                  },
                ]}
              />

              {etlSideTab === "logs" ? (
                <div
                  data-lenis-prevent
                  className="max-h-[196px] overflow-y-auto rounded-[var(--radius-control)] border border-[var(--border-ink)] bg-[var(--bg-ink-card)] p-3 font-mono-data text-[11.5px] leading-relaxed text-[var(--text-on-ink)]"
                >
                  <div className="mb-2 flex items-center justify-between border-b border-[var(--border-ink)] pb-1.5 text-[10.5px] text-[var(--text-on-ink-muted)]">
                    <span className="inline-flex items-center gap-1.5">
                      <Terminal className="h-3.5 w-3.5 text-[var(--brand-accent-bright)]" />
                      ETL PIPELINE CONSOLE
                    </span>
                    {etlResult && (
                      <span>
                        +{etlResult.insertedRows} baru · ~{etlResult.updatedRows} update
                        {etlResult.durationMs ? ` · ${etlResult.durationMs}ms` : ""}
                      </span>
                    )}
                  </div>

                  {etlResult ? (
                    <ul className="space-y-1.5">
                      {etlResult.logs.map((line, i) => (
                        <li key={i} className="text-[var(--text-on-ink)]">
                          <span className="mr-2 text-[var(--brand-accent-bright)]">
                            [{String(i + 1).padStart(2, "0")}]
                          </span>
                          {line}
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="text-[var(--text-on-ink-muted)]">
                      Tekan &ldquo;{COPY.labs.bab13.etl.buttonLabel}&rdquo; untuk menjalankan
                      sinkronisasi nyata dari tabel items &amp; claims ke fact_lost_found.
                    </p>
                  )}
                </div>
              ) : (
                <div
                  data-lenis-prevent
                  className="max-h-[196px] overflow-y-auto rounded-[var(--radius-control)] border border-[var(--border-hairline)] bg-[var(--bg-canvas)]"
                >
                  <table className="w-full border-collapse text-left text-[11.5px]">
                    <thead className="sticky top-0 border-b border-[var(--border-hairline)] bg-[var(--bg-subtle)] font-mono-data text-[10px] uppercase text-[var(--text-muted)]">
                      <tr>
                        <th className="px-2.5 py-2">Gedung</th>
                        <th className="px-2 py-2">Versi</th>
                        <th className="px-2 py-2">Status</th>
                        <th className="px-2.5 py-2">Label Gedung / Zona</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--border-hairline)]">
                      {scdVersions.map((v) => (
                        <tr
                          key={v.locationKey}
                          className={
                            v.isCurrent
                              ? "bg-[var(--bg-surface)] text-[var(--text-primary)]"
                              : "bg-[var(--bg-subtle)]/70 text-[var(--text-muted)]"
                          }
                        >
                          <td className="px-2.5 py-2 font-mono-data font-semibold">
                            {v.kodeGedung}
                          </td>
                          <td className="px-2 py-2 font-mono-data">v{v.versiScd}</td>
                          <td className="px-2 py-2">
                            <StatusLabel
                              status={v.isCurrent ? "COMMIT" : "ABORTED"}
                              label={v.isCurrent ? "CURRENT" : "HISTORI"}
                              appearance="framed"
                            />
                          </td>
                          <td className="px-2.5 py-2">{v.namaGedung}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        </aside>
      </section>

      {/* ====================================================================
       * ZONA 2: Two-Zone OLAP Cube Explorer (Kiri: Pivot/Grafik/SQL, Kanan: Kontrol)
       * ==================================================================== */}
      <section
        aria-label="OLAP Cube Explorer"
        className="grid grid-cols-1 gap-5 xl:grid-cols-12"
      >
        {/* Kanvas Hasil Analitik Kiri (8 kolom) */}
        <div className="space-y-5 xl:col-span-8">
          {/* Pemilih Klausa SQL OLAP */}
          <div className="flex flex-col gap-3 rounded-[var(--radius-card)] border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <Layers className="h-4 w-4 text-[var(--brand-primary)]" aria-hidden="true" />
                <h2 className="font-body text-[15px] font-semibold text-[var(--text-primary)]">
                  OLAP Cube Explorer
                </h2>
              </div>
              <p className="text-[12.5px] text-[var(--text-secondary)]">
                {activeClauseInfo.description}
              </p>
            </div>

            <SegmentedTabs<OlapGroupingMode>
              size="sm"
              layoutId="bab13-olap-clause-tabs"
              ariaLabel="Pilih klausa agregasi OLAP"
              value={mode}
              onChange={setMode}
              options={COPY.labs.bab13.clauses.map((c) => ({
                value: c.id,
                label: c.label,
              }))}
            />
          </div>

          {/* 4 State UI: Error -> Loading -> Empty -> Populated */}
          {olapError ? (
            <InlineErrorBanner
              title="Gagal menjalankan agregasi OLAP"
              message={olapError}
              onRetry={() => void fetchOlap()}
            />
          ) : loadingOlap && !olapData ? (
            <div className="space-y-4">
              <div className="rounded-[var(--radius-card)] border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5 space-y-3">
                <SkeletonBlock className="h-4 w-48" />
                <SkeletonBlock className="h-5 w-full" />
                <SkeletonBlock className="h-5 w-5/6" />
                <SkeletonBlock className="h-5 w-4/6" />
              </div>
              <SkeletonRows rows={6} columns={6} label={COPY.states.loading.olap} />
            </div>
          ) : olapData && olapData.rows.length === 0 ? (
            <EmptyState
              title={COPY.states.empty.olapRows.title}
              description={COPY.states.empty.olapRows.description}
              actionLabel={COPY.states.empty.olapRows.actionLabel}
              onAction={() => void handleRunEtl(false)}
              secondaryActionLabel={hasCustomFilters ? "Reset Filter Cube" : undefined}
              onSecondaryAction={hasCustomFilters ? handleResetFilters : undefined}
            />
          ) : olapData ? (
            <div className={loadingOlap ? "space-y-5 opacity-70 transition-opacity" : "space-y-5"}>
              {/* 1. Grafik Batang Komparatif */}
              <OlapBarChart rows={olapData.rows} locationGrain={locationGrain} />

              {/* 2. Tabel Pivot OLAP */}
              <OlapPivotTable
                rows={olapData.rows}
                locationLabel={
                  locationGrain === "fakultas_zona"
                    ? "Zona Fakultas (Roll-up)"
                    : "Gedung Kampus (Rinci)"
                }
                timeLabel={
                  timeGrain === "semester_akademik"
                    ? "Semester Akademik"
                    : "Bulan (Drill-down)"
                }
              />

              {/* 3. Cuplikan SQL PostgreSQL Asli */}
              <section
                aria-label="Cuplikan SQL OLAP PostgreSQL"
                className="overflow-hidden rounded-[var(--radius-card)] border border-[var(--border-ink)] bg-[var(--bg-ink-card)] text-[var(--text-on-ink)]"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-ink)] px-4 py-2.5">
                  <div className="flex items-center gap-2">
                    <Code2
                      className="h-4 w-4 text-[var(--brand-accent-bright)]"
                      aria-hidden="true"
                    />
                    <span className="font-mono-data text-[11px] font-semibold tracking-[0.06em] uppercase text-[var(--text-on-ink)]">
                      SQL PostgreSQL yang Dieksekusi
                    </span>
                  </div>

                  <div className="flex items-center gap-3">
                    <span className="hidden sm:inline-flex items-center gap-1 font-mono-data text-[10.5px] text-[var(--text-on-ink-muted)]">
                      <ShieldCheck className="h-3.5 w-3.5 text-[#6EE7B7]" aria-hidden="true" />
                      BEGIN TRANSACTION READ ONLY
                    </span>
                    <button
                      type="button"
                      onClick={() => void handleCopySql()}
                      className="inline-flex h-7 items-center gap-1.5 rounded-[4px] border border-[var(--border-ink)] bg-[var(--bg-ink-slab)] px-2.5 font-mono-data text-[11px] text-[var(--text-on-ink)] hover:border-[var(--brand-accent-bright)] cursor-pointer transition-colors"
                    >
                      {copiedSql ? (
                        <>
                          <Check className="h-3 w-3 text-[#6EE7B7]" />
                          Tersalin
                        </>
                      ) : (
                        <>
                          <Copy className="h-3 w-3" />
                          Salin SQL
                        </>
                      )}
                    </button>
                  </div>
                </div>

                <pre
                  data-lenis-prevent
                  className="max-h-[260px] overflow-auto px-4 py-3.5 font-mono-data text-[12px] leading-relaxed text-[var(--text-on-ink)]"
                >
                  <code>{olapData.sql}</code>
                </pre>
              </section>
            </div>
          ) : null}
        </div>

        {/* Dek Kontrol Dimensi OLAP Kanan (4 kolom) */}
        <aside
          aria-label="Kontrol Dimensi Roll-up, Drill-down, Slice, dan Dice"
          className="space-y-4 xl:col-span-4"
        >
          <div className="rounded-[var(--radius-card)] border border-[var(--border-hairline)] bg-[var(--bg-surface)]">
            <div className="flex items-center justify-between border-b border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-4 py-3">
              <div>
                <h2 className="font-body text-[14.5px] font-semibold text-[var(--text-primary)]">
                  Dek Operasi OLAP
                </h2>
                <p className="text-[12px] text-[var(--text-secondary)]">
                  Roll-up · Drill-down · Slice · Dice
                </p>
              </div>
              {hasCustomFilters && (
                <Button
                  variant="ghost"
                  size="sm"
                  leftIcon={<RotateCcw className="h-3.5 w-3.5" />}
                  onClick={handleResetFilters}
                >
                  Reset
                </Button>
              )}
            </div>

            <div className="divide-y divide-[var(--border-hairline)]">
              {/* 1. Roll-up Lokasi */}
              <div className="space-y-2 p-4">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[13px] font-semibold text-[var(--text-primary)]">
                    {COPY.labs.bab13.operations[0].label}
                  </span>
                  <span className="font-mono-data text-[10.5px] uppercase text-[var(--text-muted)]">
                    dim_lokasi
                  </span>
                </div>
                <p className="text-[12px] leading-relaxed text-[var(--text-secondary)]">
                  {COPY.labs.bab13.operations[0].description}
                </p>
                <SegmentedTabs<OlapLocationGrain>
                  size="sm"
                  layoutId="bab13-rollup-loc"
                  ariaLabel="Pilih granularitas lokasi"
                  value={locationGrain}
                  onChange={setLocationGrain}
                  className="w-full"
                  options={[
                    { value: "fakultas_zona", label: "Zona Fakultas (Roll-up)" },
                    { value: "nama_gedung", label: "Per Gedung (9 lokasi)" },
                  ]}
                />
              </div>

              {/* 2. Drill-down Waktu */}
              <div className="space-y-2 p-4">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[13px] font-semibold text-[var(--text-primary)]">
                    {COPY.labs.bab13.operations[1].label}
                  </span>
                  <span className="font-mono-data text-[10.5px] uppercase text-[var(--text-muted)]">
                    dim_waktu
                  </span>
                </div>
                <p className="text-[12px] leading-relaxed text-[var(--text-secondary)]">
                  {COPY.labs.bab13.operations[1].description}
                </p>
                <SegmentedTabs<OlapTimeGrain>
                  size="sm"
                  layoutId="bab13-drill-time"
                  ariaLabel="Pilih granularitas waktu"
                  value={timeGrain}
                  onChange={setTimeGrain}
                  className="w-full"
                  options={[
                    { value: "semester_akademik", label: "Per Semester" },
                    { value: "nama_bulan", label: "Per Bulan (Drill-down)" },
                  ]}
                />
              </div>

              {/* 3. Slice Tipe */}
              <div className="space-y-2 p-4">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[13px] font-semibold text-[var(--text-primary)]">
                    {COPY.labs.bab13.operations[2].label}
                  </span>
                  <span className="font-mono-data text-[10.5px] uppercase text-[var(--text-muted)]">
                    f.tipe
                  </span>
                </div>
                <p className="text-[12px] leading-relaxed text-[var(--text-secondary)]">
                  {COPY.labs.bab13.operations[2].description}
                </p>
                <SegmentedTabs<ItemType | "ALL">
                  size="sm"
                  layoutId="bab13-slice-tipe"
                  ariaLabel="Irisan tipe laporan"
                  value={sliceTipe}
                  onChange={setSliceTipe}
                  className="w-full"
                  options={[
                    { value: "ALL", label: "Semua" },
                    { value: "HILANG", label: "Hilang" },
                    { value: "TEMUAN", label: "Temuan" },
                  ]}
                />
              </div>

              {/* 4. Dice Multi-Dimensi (Kategori + Semester) */}
              <div className="space-y-3 p-4">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[13px] font-semibold text-[var(--text-primary)]">
                    {COPY.labs.bab13.operations[3].label}
                  </span>
                  <span className="font-mono-data text-[10.5px] uppercase text-[var(--text-muted)]">
                    WHERE ... AND ...
                  </span>
                </div>
                <p className="text-[12px] leading-relaxed text-[var(--text-secondary)]">
                  {COPY.labs.bab13.operations[3].description}
                </p>

                <div className="space-y-2.5">
                  <div>
                    <label
                      htmlFor="olap-dice-category"
                      className="mb-1 block text-[12px] font-medium text-[var(--text-primary)]"
                    >
                      Filter Kategori (dim_kategori)
                    </label>
                    <select
                      id="olap-dice-category"
                      value={diceKategori}
                      onChange={(e) => setDiceKategori(e.target.value as ItemCategory | "ALL")}
                      className="h-9 w-full rounded-[var(--radius-control)] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-2.5 text-[13px] text-[var(--text-primary)]"
                    >
                      <option value="ALL">Semua Kategori (6 kelas)</option>
                      {ITEM_CATEGORIES.map((cat) => (
                        <option key={cat} value={cat}>
                          {cat}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label
                      htmlFor="olap-dice-semester"
                      className="mb-1 block text-[12px] font-medium text-[var(--text-primary)]"
                    >
                      Filter Semester Akademik (dim_waktu)
                    </label>
                    <select
                      id="olap-dice-semester"
                      value={diceSemester}
                      onChange={(e) => setDiceSemester(e.target.value)}
                      className="h-9 w-full rounded-[var(--radius-control)] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-2.5 text-[13px] text-[var(--text-primary)]"
                    >
                      <option value="ALL">Semua Semester Tercatat</option>
                      {availableSemesters.map((sem) => (
                        <option key={sem} value={sem}>
                          {sem}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Panduan Eksperimen Praktikum Bab 13 */}
          <div className="rounded-[var(--radius-card)] border border-[var(--border-hairline)] bg-[var(--bg-subtle)] p-4 space-y-2">
            <h3 className="font-mono-data text-[11px] font-semibold tracking-[0.06em] uppercase text-[var(--brand-primary)]">
              Panduan Praktikum IF221114 · Bab 13
            </h3>
            <p className="text-[12.5px] leading-relaxed text-[var(--text-secondary)]">
              {COPY.labs.bab13.experimentGuide}
            </p>
            <p className="border-t border-[var(--border-hairline)] pt-2 font-mono-data text-[11px] text-[var(--text-muted)]">
              {COPY.labs.shared.readOnlyGuarantee}
            </p>
          </div>
        </aside>
      </section>
    </div>
  );
}
