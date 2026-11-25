import { useCallback, useEffect, useState } from "react";
import {
  Code2,
  Database,
  Layers,
  Play,
  ShieldCheck,
  Terminal,
} from "lucide-react";
import {
  ITEM_CATEGORIES,
  ITEM_STATUSES,
  ITEM_TYPES,
  type ApiErrorResponse,
  type CatalogTableStat,
  type ExplainRequest,
  type ExplainResponse,
  type ExplainScenarioId,
  type ItemCategory,
  type ItemStatus,
  type ItemType,
  type Location,
} from "../../../../shared/types";
import { COPY } from "../../../content/copy";
import { Button } from "../../ui/Button";
import {
  InlineErrorBanner,
  SkeletonBlock,
  SkeletonRows,
  useToast,
} from "../../ui/FeedbackStates";
import { SegmentedTabs, type SegmentedTabOption } from "../../ui/SegmentedTabs";
import { QueryTreeSvg } from "./QueryTreeSvg";

const FALLBACK_LOCATIONS: Location[] = [
  { id: 1, kodeGedung: "FIK-01", namaGedung: "Gedung FIK — Rungkut Madya", fakultasZona: "Fakultas Ilmu Komputer" },
  { id: 2, kodeGedung: "GKB-02", namaGedung: "Gedung Kuliah Bersama (GKB)", fakultasZona: "Zona Akademik Pusat" },
  { id: 3, kodeGedung: "FT-03", namaGedung: "Gedung Fakultas Teknik", fakultasZona: "Fakultas Teknik" },
  { id: 4, kodeGedung: "FEB-04", namaGedung: "Gedung Fakultas Ekonomi & Bisnis", fakultasZona: "Fakultas Ekonomi & Bisnis" },
  { id: 5, kodeGedung: "PERPUS-05", namaGedung: "Perpustakaan Pusat UPNVJT", fakultasZona: "Zona Akademik Pusat" },
];

const JSONB_PRESETS: ReadonlyArray<{ label: string; key: string; value: string }> = [
  { label: "warna = Hitam", key: "warna", value: "Hitam" },
  { label: "warna = Silver", key: "warna", value: "Silver" },
  { label: "merk = Lenovo", key: "merk", value: "Lenovo" },
  { label: "merk = Logitech", key: "merk", value: "Logitech" },
  { label: "bahan = Kanvas", key: "bahan", value: "Kanvas" },
  { label: "jenisDokumen = KTM", key: "jenisDokumen", value: "KTM" },
];

type TreeViewMode = "indexed" | "seq";

const TREE_MODE_OPTIONS: ReadonlyArray<SegmentedTabOption<TreeViewMode>> = [
  { value: "indexed", label: "Pohon: Dengan Index" },
  { value: "seq", label: "Pohon: Paksa Seq Scan" },
];

async function postExplain(body: ExplainRequest): Promise<ExplainResponse> {
  const res = await fetch("/api/lab/explain", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!res.ok) {
    let msg = COPY.states.error.explain.description;
    try {
      const errBody = (await res.json()) as ApiErrorResponse;
      if (errBody?.error?.message) msg = errBody.error.message;
    } catch {
      // pakai fallback
    }
    throw new Error(msg);
  }
  return (await res.json()) as ExplainResponse;
}

export interface ExplainLivePanelProps {
  tables: CatalogTableStat[];
  loadingStats: boolean;
  onDbModeChange?: (mode: "postgres" | "memory") => void;
}

export function ExplainLivePanel({
  tables,
  loadingStats,
  onDbModeChange,
}: ExplainLivePanelProps) {
  const toast = useToast();

  const [locations, setLocations] = useState<Location[]>(FALLBACK_LOCATIONS);
  const [scenario, setScenario] = useState<ExplainScenarioId>("catalog_filter");

  // Parameter dinamis skenario
  const [tipe, setTipe] = useState<ItemType>("TEMUAN");
  const [status, setStatus] = useState<ItemStatus>("OPEN");
  const [kategori, setKategori] = useState<ItemCategory>("Elektronik");
  const [locationId, setLocationId] = useState<number>(1);
  const [joinLocFilter, setJoinLocFilter] = useState<string>("");
  const [attrKey, setAttrKey] = useState<string>("warna");
  const [attrValue, setAttrValue] = useState<string>("Hitam");

  // Hasil perbandingan dua mode
  const [indexedPlan, setIndexedPlan] = useState<ExplainResponse | null>(null);
  const [seqPlan, setSeqPlan] = useState<ExplainResponse | null>(null);
  const [treeMode, setTreeMode] = useState<TreeViewMode>("indexed");
  const [showRawJson, setShowRawJson] = useState<boolean>(false);

  const [loading, setLoading] = useState<boolean>(true);
  const [running, setRunning] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [runCounter, setRunCounter] = useState<number>(0);

  // Muat daftar 9 gedung resmi dari /api/locations
  useEffect(() => {
    let active = true;
    fetch("/api/locations")
      .then((res) => (res.ok ? res.json() : null))
      .then((payload: { locations?: Location[] } | null) => {
        if (active && payload?.locations && payload.locations.length > 0) {
          setLocations(payload.locations);
        }
      })
      .catch(() => {
        // pertahankan fallback
      });
    return () => {
      active = false;
    };
  }, []);

  const buildParams = useCallback((): ExplainRequest["params"] => {
    if (scenario === "catalog_filter") {
      return { tipe, status, kategori };
    }
    if (scenario === "location_timeline") {
      return { locationId };
    }
    if (scenario === "items_claims_join") {
      return joinLocFilter ? { locationId: Number(joinLocFilter) } : {};
    }
    return {
      attrKey: attrKey.trim() || "warna",
      attrValue: attrValue.trim() || "Hitam",
    };
  }, [scenario, tipe, status, kategori, locationId, joinLocFilter, attrKey, attrValue]);

  const executeComparison = useCallback(
    async (notify = false) => {
      if (indexedPlan) {
        setRunning(true);
      } else {
        setLoading(true);
      }
      setErrorMsg(null);

      try {
        const params = buildParams();
        const [withIdx, forcedSeq] = await Promise.all([
          postExplain({ scenario, forceSeqScan: false, params }),
          postExplain({ scenario, forceSeqScan: true, params }),
        ]);

        setIndexedPlan(withIdx);
        setSeqPlan(forcedSeq);
        setRunCounter((c) => c + 1);
        onDbModeChange?.(withIdx.dbMode);

        if (notify) {
          toast.success(
            COPY.states.toast.explainCompleted.title,
            `${withIdx.scanMethod} (${withIdx.totalCost.toFixed(2)}) vs ${forcedSeq.scanMethod} (${forcedSeq.totalCost.toFixed(2)}).`,
          );
        }
      } catch (err) {
        const message =
          err instanceof Error ? err.message : COPY.states.error.explain.description;
        setErrorMsg(message);
      } finally {
        setLoading(false);
        setRunning(false);
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [scenario, buildParams, onDbModeChange, toast],
  );

  // Jalankan otomatis saat skenario berubah
  useEffect(() => {
    void executeComparison(false);
  }, [scenario, executeComparison]);

  const activeScenarioMeta =
    COPY.labs.bab57.scenarios.find((s) => s.id === scenario) ??
    COPY.labs.bab57.scenarios[0];

  const activePlan = treeMode === "indexed" ? indexedPlan : seqPlan;

  const costReductionPct =
    indexedPlan && seqPlan && seqPlan.totalCost > 0
      ? Math.round(((seqPlan.totalCost - indexedPlan.totalCost) / seqPlan.totalCost) * 100)
      : 0;

  const blockDiff =
    indexedPlan && seqPlan
      ? seqPlan.sharedHitBlocks - indexedPlan.sharedHitBlocks
      : 0;

  // Kumpulkan semua indeks terkurasi dari /api/lab/stats (prioritaskan custom idx_*)
  const customIndexes = tables.flatMap((t) =>
    t.indexes
      .filter((idx) => idx.indexName.startsWith("idx_"))
      .map((idx) => ({ tableName: t.tableName, ...idx })),
  );

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1.85fr)_minmax(295px,1fr)] lg:items-start">
      {/* ZONA KIRI (~65%): Perbandingan Metrik + Query Tree SVG + SQL + Katalog pg_stats */}
      <div className="min-w-0 space-y-5">
        {loading ? (
          <div className="space-y-4">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="rounded-[var(--radius-card)] border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-4 space-y-3">
                <SkeletonBlock className="h-4 w-40" />
                <SkeletonBlock className="h-7 w-28" />
                <SkeletonBlock className="h-3.5 w-full" />
              </div>
              <div className="rounded-[var(--radius-card)] border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-4 space-y-3">
                <SkeletonBlock className="h-4 w-44" />
                <SkeletonBlock className="h-7 w-28" />
                <SkeletonBlock className="h-3.5 w-full" />
              </div>
            </div>
            <SkeletonRows rows={5} columns={4} label={COPY.states.loading.explain} />
          </div>
        ) : errorMsg ? (
          <InlineErrorBanner
            title={COPY.states.error.explain.title}
            message={errorMsg}
            retryLabel={COPY.states.error.explain.retryLabel}
            onRetry={() => void executeComparison(false)}
            retrying={running}
          />
        ) : indexedPlan && seqPlan ? (
          <>
            {/* Kartu Perbandingan Berdampingan: Dengan Index vs Paksa Seq Scan */}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              {/* Kartu 1: Dengan Index */}
              <button
                type="button"
                onClick={() => setTreeMode("indexed")}
                className={[
                  "rounded-[var(--radius-card)] border p-4 text-left transition-colors duration-150 cursor-pointer",
                  treeMode === "indexed"
                    ? "border-[var(--status-returned)] bg-[var(--bg-surface)] shadow-[var(--shadow-subtle)]"
                    : "border-[var(--border-hairline)] bg-[var(--bg-surface)]/80 hover:border-[var(--border-strong)]",
                ].join(" ")}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-body text-[13px] font-semibold text-[var(--status-returned)]">
                    {COPY.labs.bab57.controls.modeWithIndex}
                  </span>
                  {costReductionPct > 0 && (
                    <span className="rounded-[4px] border border-[var(--status-returned-border)] bg-[var(--status-returned-bg)] px-1.5 py-0.5 font-mono-data text-[10.5px] font-semibold text-[var(--status-returned)]">
                      -{costReductionPct}% cost
                    </span>
                  )}
                </div>

                <div className="mt-2 truncate font-mono-data text-[12px] font-semibold text-[var(--text-primary)]">
                  {indexedPlan.scanMethod}
                </div>

                <div className="mt-3 grid grid-cols-3 gap-2 border-t border-[var(--border-hairline)] pt-3">
                  <div>
                    <div className="text-[11px] text-[var(--text-muted)]">Actual Time</div>
                    <div className="font-mono-data text-[16px] font-semibold text-[var(--text-primary)]">
                      {indexedPlan.executionTimeMs.toFixed(2)}ms
                    </div>
                  </div>
                  <div>
                    <div className="text-[11px] text-[var(--text-muted)]">Planner Cost</div>
                    <div className="font-mono-data text-[16px] font-semibold text-[var(--brand-primary)]">
                      {indexedPlan.totalCost.toFixed(2)}
                    </div>
                  </div>
                  <div>
                    <div className="text-[11px] text-[var(--text-muted)]">Shared Hit</div>
                    <div className="font-mono-data text-[16px] font-semibold text-[var(--text-primary)]">
                      {indexedPlan.sharedHitBlocks} blk
                    </div>
                  </div>
                </div>
              </button>

              {/* Kartu 2: Paksa Sequential Scan */}
              <button
                type="button"
                onClick={() => setTreeMode("seq")}
                className={[
                  "rounded-[var(--radius-card)] border p-4 text-left transition-colors duration-150 cursor-pointer",
                  treeMode === "seq"
                    ? "border-[var(--status-lost)] bg-[var(--bg-surface)] shadow-[var(--shadow-subtle)]"
                    : "border-[var(--border-hairline)] bg-[var(--bg-surface)]/80 hover:border-[var(--border-strong)]",
                ].join(" ")}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-body text-[13px] font-semibold text-[var(--status-lost)]">
                    Paksa Sequential Scan
                  </span>
                  {blockDiff > 0 && (
                    <span className="rounded-[4px] border border-[var(--status-lost-border)] bg-[var(--status-lost-bg)] px-1.5 py-0.5 font-mono-data text-[10.5px] font-semibold text-[var(--status-lost)]">
                      +{blockDiff} blok
                    </span>
                  )}
                </div>

                <div className="mt-2 truncate font-mono-data text-[12px] font-semibold text-[var(--text-primary)]">
                  {seqPlan.scanMethod}
                </div>

                <div className="mt-3 grid grid-cols-3 gap-2 border-t border-[var(--border-hairline)] pt-3">
                  <div>
                    <div className="text-[11px] text-[var(--text-muted)]">Actual Time</div>
                    <div className="font-mono-data text-[16px] font-semibold text-[var(--text-primary)]">
                      {seqPlan.executionTimeMs.toFixed(2)}ms
                    </div>
                  </div>
                  <div>
                    <div className="text-[11px] text-[var(--text-muted)]">Planner Cost</div>
                    <div className="font-mono-data text-[16px] font-semibold text-[var(--status-lost)]">
                      {seqPlan.totalCost.toFixed(2)}
                    </div>
                  </div>
                  <div>
                    <div className="text-[11px] text-[var(--text-muted)]">Shared Hit</div>
                    <div className="font-mono-data text-[16px] font-semibold text-[var(--text-primary)]">
                      {seqPlan.sharedHitBlocks} blk
                    </div>
                  </div>
                </div>
              </button>
            </div>

            {/* Switcher & Visualisasi Query Tree SVG (GSAP) */}
            <div className="space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <SegmentedTabs
                  options={TREE_MODE_OPTIONS}
                  value={treeMode}
                  onChange={setTreeMode}
                  size="sm"
                  layoutId="explain-tree-mode"
                  ariaLabel="Pilih pohon rencana eksekusi"
                />
                <span className="font-mono-data text-[11.5px] text-[var(--text-muted)]">
                  Baris dikembalikan: {activePlan?.rowsReturned ?? 0} · Planning:{" "}
                  {activePlan?.planningTimeMs.toFixed(2)}ms
                </span>
              </div>

              {activePlan && (
                <QueryTreeSvg
                  planTree={activePlan.planTree}
                  planKey={`${scenario}-${treeMode}-${runCounter}`}
                  caption={`${activePlan.scenarioLabel} · ${
                    treeMode === "indexed" ? "Index Aktif" : "enable_indexscan = off"
                  }`}
                />
              )}
            </div>

            {/* Cuplikan SQL Terparameterisasi & Raw EXPLAIN JSON */}
            {activePlan && (
              <section className="overflow-hidden rounded-[var(--radius-card)] border border-[var(--border-hairline)] bg-[var(--bg-surface)]">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-4 py-2">
                  <div className="flex items-center gap-2">
                    <Terminal
                      className="h-3.5 w-3.5 text-[var(--brand-primary)]"
                      aria-hidden="true"
                    />
                    <span className="font-mono-data text-[11.5px] font-semibold text-[var(--text-primary)]">
                      EXPLAIN (ANALYZE, BUFFERS, FORMAT JSON) · BEGIN READ ONLY
                    </span>
                  </div>

                  <button
                    type="button"
                    onClick={() => setShowRawJson((v) => !v)}
                    className="inline-flex items-center gap-1 font-mono-data text-[11px] font-medium text-[var(--brand-primary)] hover:underline cursor-pointer"
                  >
                    <Code2 className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{showRawJson ? "Sembunyikan JSON" : "Lihat Raw JSON"}</span>
                  </button>
                </div>

                <div
                  data-lenis-prevent
                  className="overflow-x-auto bg-[var(--bg-ink-card)] px-4 py-3 font-mono-data text-[12px] leading-relaxed text-[var(--text-on-ink)]"
                >
                  <pre className="m-0 whitespace-pre-wrap">
                    {treeMode === "seq"
                      ? `BEGIN READ ONLY;\nSET LOCAL enable_indexscan = off; SET LOCAL enable_bitmapscan = off;\nEXPLAIN (ANALYZE, BUFFERS, FORMAT JSON)\n${activePlan.sql}\nROLLBACK;`
                      : `BEGIN READ ONLY;\nSET LOCAL enable_indexscan = on; SET LOCAL enable_bitmapscan = on;\nEXPLAIN (ANALYZE, BUFFERS, FORMAT JSON)\n${activePlan.sql}\nROLLBACK;`}
                  </pre>
                </div>

                {showRawJson && (
                  <div
                    data-lenis-prevent
                    className="max-h-[260px] overflow-auto border-t border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-4 py-3 font-mono-data text-[11px] leading-relaxed text-[var(--text-secondary)]"
                  >
                    <pre className="m-0">
                      {JSON.stringify(activePlan.rawPlan, null, 2)}
                    </pre>
                  </div>
                )}
              </section>
            )}
          </>
        ) : null}

        {/* Panel Statistik Katalog & Daftar Indeks PostgreSQL dari /api/lab/stats */}
        <section className="overflow-hidden rounded-[var(--radius-card)] border border-[var(--border-hairline)] bg-[var(--bg-surface)]">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-4 py-2.5">
            <div className="flex items-center gap-2">
              <Layers
                className="h-4 w-4 text-[var(--brand-primary)]"
                aria-hidden="true"
              />
              <h3 className="font-body text-[13.5px] font-semibold text-[var(--text-primary)]">
                Indeks PostgreSQL Aktif &amp; Statistik Katalog (pg_indexes / pg_stats)
              </h3>
            </div>
            <span className="font-mono-data text-[11px] text-[var(--text-muted)]">
              {customIndexes.length} indeks skema kustom
            </span>
          </div>

          {loadingStats ? (
            <div className="p-4">
              <SkeletonRows rows={4} columns={4} showHeader={false} />
            </div>
          ) : (
            <div className="divide-y divide-[var(--border-hairline)]">
              {/* Daftar Indeks Kustom */}
              <div data-lenis-prevent className="overflow-x-auto">
                <table className="w-full min-w-[560px] border-collapse text-left text-[12px]">
                  <thead className="border-b border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[10.5px] uppercase text-[var(--text-muted)]">
                    <tr>
                      <th className="px-4 py-2 font-mono-data">Nama Indeks</th>
                      <th className="px-4 py-2 font-mono-data">Tabel</th>
                      <th className="px-4 py-2 font-mono-data">Struktur</th>
                      <th className="px-4 py-2 font-mono-data">Kolom / Ekspresi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--border-hairline)]">
                    {customIndexes.map((idx) => (
                      <tr key={idx.indexName}>
                        <td className="whitespace-nowrap px-4 py-2 font-mono-data font-semibold text-[var(--brand-primary)]">
                          {idx.indexName}
                        </td>
                        <td className="whitespace-nowrap px-4 py-2 font-mono-data text-[var(--text-secondary)]">
                          {idx.tableName}
                        </td>
                        <td className="whitespace-nowrap px-4 py-2 font-mono-data font-semibold text-[var(--brand-accent-text)]">
                          {idx.indexType}
                        </td>
                        <td className="px-4 py-2 font-mono-data text-[var(--text-primary)]">
                          ({idx.columns})
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Strip Ringkas n_r, b_r, V(A, r) */}
              <div className="grid grid-cols-2 divide-y divide-[var(--border-hairline)] bg-[var(--bg-canvas)]/50 sm:grid-cols-4 sm:divide-x sm:divide-y-0">
                {tables.map((t) => (
                  <div key={t.tableName} className="px-4 py-2.5">
                    <div className="font-mono-data text-[11px] font-semibold text-[var(--text-primary)]">
                      {t.tableName}
                    </div>
                    <div className="mt-0.5 font-mono-data text-[11px] text-[var(--text-secondary)]">
                      n_r={t.rowCount} · b_r={t.pageCount}
                    </div>
                    {t.columnStats[0] && (
                      <div className="mt-0.5 truncate font-mono-data text-[10.5px] text-[var(--text-muted)]">
                        V({t.columnStats[0].columnName})={t.columnStats[0].nDistinct}
                        {t.columnStats[2]
                          ? `, V(${t.columnStats[2].columnName})=${t.columnStats[2].nDistinct}`
                          : ""}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}
        </section>
      </div>

      {/* ZONA KANAN (~35%): Dek Kontrol Skenario & Parameter Query */}
      <aside className="space-y-4 lg:sticky lg:top-20">
        <div className="rounded-[var(--radius-card)] border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-4">
          <div className="flex items-center gap-2 border-b border-[var(--border-hairline)] pb-3">
            <Database
              className="h-4 w-4 text-[var(--brand-primary)]"
              aria-hidden="true"
            />
            <h2 className="font-body text-[14.5px] font-semibold text-[var(--text-primary)]">
              {COPY.labs.bab57.controls.scenarioLabel}
            </h2>
          </div>

          {/* 4 Skenario Ter-whitelist */}
          <div className="mt-3 space-y-2">
            {COPY.labs.bab57.scenarios.map((item) => {
              const active = item.id === scenario;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setScenario(item.id)}
                  className={[
                    "w-full rounded-[var(--radius-control)] border px-3 py-2.5 text-left transition-colors duration-150 cursor-pointer",
                    active
                      ? "border-[var(--brand-primary)] bg-[var(--brand-primary-soft)]"
                      : "border-[var(--border-hairline)] bg-[var(--bg-canvas)] hover:border-[var(--border-strong)]",
                  ].join(" ")}
                >
                  <div className="font-body text-[13px] font-semibold text-[var(--text-primary)]">
                    {item.title}
                  </div>
                  <div className="mt-0.5 font-mono-data text-[11px] text-[var(--brand-primary)]">
                    {item.indexUsed}
                  </div>
                </button>
              );
            })}
          </div>

          {/* Parameter Dinamis Sesuai Skenario */}
          <div className="mt-4 space-y-3 border-t border-[var(--border-hairline)] pt-4">
            <div className="text-[12px] font-semibold text-[var(--text-secondary)]">
              Parameter Query Terparameterisasi
            </div>

            {scenario === "catalog_filter" && (
              <>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label
                      htmlFor="ex-tipe"
                      className="block text-[11.5px] text-[var(--text-muted)]"
                    >
                      Tipe
                    </label>
                    <select
                      id="ex-tipe"
                      value={tipe}
                      onChange={(e) => setTipe(e.target.value as ItemType)}
                      className="mt-1 h-9 w-full rounded-[var(--radius-control)] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-2 font-mono-data text-[12px] text-[var(--text-primary)]"
                    >
                      {ITEM_TYPES.map((t) => (
                        <option key={t} value={t}>
                          {t}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label
                      htmlFor="ex-status"
                      className="block text-[11.5px] text-[var(--text-muted)]"
                    >
                      Status
                    </label>
                    <select
                      id="ex-status"
                      value={status}
                      onChange={(e) => setStatus(e.target.value as ItemStatus)}
                      className="mt-1 h-9 w-full rounded-[var(--radius-control)] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-2 font-mono-data text-[12px] text-[var(--text-primary)]"
                    >
                      {ITEM_STATUSES.map((s) => (
                        <option key={s} value={s}>
                          {s}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
                <div>
                  <label
                    htmlFor="ex-kat"
                    className="block text-[11.5px] text-[var(--text-muted)]"
                  >
                    Kategori
                  </label>
                  <select
                    id="ex-kat"
                    value={kategori}
                    onChange={(e) => setKategori(e.target.value as ItemCategory)}
                    className="mt-1 h-9 w-full rounded-[var(--radius-control)] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-2.5 font-mono-data text-[12px] text-[var(--text-primary)]"
                  >
                    {ITEM_CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
              </>
            )}

            {scenario === "location_timeline" && (
              <div>
                <label
                  htmlFor="ex-loc"
                  className="block text-[11.5px] text-[var(--text-muted)]"
                >
                  Gedung Kampus UPNVJT
                </label>
                <select
                  id="ex-loc"
                  value={locationId}
                  onChange={(e) => setLocationId(Number(e.target.value))}
                  className="mt-1 h-9 w-full rounded-[var(--radius-control)] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-2.5 font-mono-data text-[12px] text-[var(--text-primary)]"
                >
                  {locations.map((loc) => (
                    <option key={loc.id} value={loc.id}>
                      {loc.kodeGedung} — {loc.namaGedung}
                    </option>
                  ))}
                </select>
              </div>
            )}

            {scenario === "items_claims_join" && (
              <div>
                <label
                  htmlFor="ex-join-loc"
                  className="block text-[11.5px] text-[var(--text-muted)]"
                >
                  Filter Gedung Join (Opsional)
                </label>
                <select
                  id="ex-join-loc"
                  value={joinLocFilter}
                  onChange={(e) => setJoinLocFilter(e.target.value)}
                  className="mt-1 h-9 w-full rounded-[var(--radius-control)] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-2.5 font-mono-data text-[12px] text-[var(--text-primary)]"
                >
                  <option value="">Semua Gedung (status_klaim aktif)</option>
                  {locations.map((loc) => (
                    <option key={loc.id} value={String(loc.id)}>
                      {loc.kodeGedung} — {loc.namaGedung}
                    </option>
                  ))}
                </select>
              </div>
            )}

            {scenario === "jsonb_attribute" && (
              <div className="space-y-2.5">
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label
                      htmlFor="ex-attr-key"
                      className="block text-[11.5px] text-[var(--text-muted)]"
                    >
                      Key JSONB
                    </label>
                    <input
                      id="ex-attr-key"
                      type="text"
                      value={attrKey}
                      onChange={(e) => setAttrKey(e.target.value)}
                      className="mt-1 h-9 w-full rounded-[var(--radius-control)] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-2.5 font-mono-data text-[12px] text-[var(--text-primary)]"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="ex-attr-val"
                      className="block text-[11.5px] text-[var(--text-muted)]"
                    >
                      Nilai
                    </label>
                    <input
                      id="ex-attr-val"
                      type="text"
                      value={attrValue}
                      onChange={(e) => setAttrValue(e.target.value)}
                      className="mt-1 h-9 w-full rounded-[var(--radius-control)] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-2.5 font-mono-data text-[12px] text-[var(--text-primary)]"
                    />
                  </div>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {JSONB_PRESETS.map((p) => (
                    <button
                      key={p.label}
                      type="button"
                      onClick={() => {
                        setAttrKey(p.key);
                        setAttrValue(p.value);
                      }}
                      className="rounded-[4px] border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-2 py-1 font-mono-data text-[10.5px] text-[var(--text-secondary)] hover:border-[var(--border-strong)] hover:text-[var(--text-primary)] cursor-pointer transition-colors"
                    >
                      {p.label}
                    </button>
                  ))}
                </div>
              </div>
            )}

            <Button
              variant="primary"
              size="md"
              fullWidth
              loading={running}
              loadingText={COPY.labs.bab57.controls.runningExplain}
              onClick={() => void executeComparison(true)}
              leftIcon={<Play className="h-3.5 w-3.5" />}
            >
              {COPY.labs.bab57.controls.compareSideBySide}
            </Button>

            <div className="flex items-start gap-2 rounded-[4px] border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-2.5 py-2 text-[11.5px] text-[var(--text-secondary)]">
              <ShieldCheck
                className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--status-returned)]"
                aria-hidden="true"
              />
              <span>{COPY.labs.shared.readOnlyGuarantee}</span>
            </div>
          </div>
        </div>

        {/* Catatan Akademik Skenario */}
        <div className="rounded-[var(--radius-card)] border border-[var(--border-hairline)] bg-[var(--bg-subtle)] p-4">
          <h3 className="font-body text-[13px] font-semibold text-[var(--text-primary)]">
            Catatan Optimizer — {activeScenarioMeta.title}
          </h3>
          <p className="mt-1.5 text-[12.5px] leading-relaxed text-[var(--text-secondary)]">
            {activeScenarioMeta.experimentHint}
          </p>
          <p className="mt-2.5 border-t border-[var(--border-hairline)] pt-2.5 text-[12px] leading-relaxed text-[var(--text-muted)]">
            {COPY.labs.bab57.concepts.indexVsSeq}
          </p>
        </div>
      </aside>
    </div>
  );
}
