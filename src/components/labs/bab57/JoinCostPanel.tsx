import { useMemo, useState } from "react";
import { motion } from "motion/react";
import { Calculator, SlidersHorizontal, Table2 } from "lucide-react";
import type { CatalogTableStat } from "../../../../shared/types";
import { COPY } from "../../../content/copy";
import {
  DURATION_OPERATE,
  EASE_DECEL,
  usePrefersReducedMotion,
} from "../../../motion/presets";
import { SkeletonRows } from "../../ui/FeedbackStates";

type JoinPairId = "items_claims" | "items_item_logs" | "items_locations";

const JOIN_PAIRS: ReadonlyArray<{
  id: JoinPairId;
  label: string;
  outerTable: string;
  innerTable: string;
  joinExpr: string;
}> = [
  {
    id: "items_claims",
    label: "items ⋈ claims",
    outerTable: "items",
    innerTable: "claims",
    joinExpr: "items.id = claims.item_id",
  },
  {
    id: "items_item_logs",
    label: "items ⋈ item_logs",
    outerTable: "items",
    innerTable: "item_logs",
    joinExpr: "items.id = item_logs.item_id",
  },
  {
    id: "items_locations",
    label: "items ⋈ locations",
    outerTable: "items",
    innerTable: "locations",
    joinExpr: "items.location_id = locations.id",
  },
];

const SCALE_PRESETS = [
  { factor: 1, label: "1× (Data Live FindIt)" },
  { factor: 25, label: "25× (1 Tahun Kampus)" },
  { factor: 150, label: "150× (Multi-Kampus)" },
] as const;

interface JoinCostMetric {
  id: "bnlj" | "smj" | "hash" | "tnlj";
  name: string;
  blocksIo: number;
  formula: string;
  detail: string;
}

function computeJoinCosts(
  bOuter: number,
  bInner: number,
  nOuter: number,
  bufferM: number,
): JoinCostMetric[] {
  const M = Math.max(3, bufferM);
  // Pilih relasi lebih kecil sebagai outer untuk BNLJ & Hash build
  const br = Math.min(bOuter, bInner);
  const bs = Math.max(bOuter, bInner);

  // 1. Block Nested-Loop Join: br + ceil(br / (M - 2)) * bs
  const bnljPasses = Math.ceil(br / Math.max(1, M - 2));
  const bnljBlocks = br + bnljPasses * bs;

  // 2. Sort-Merge Join (External Merge Sort + Merge pass):
  // Pass sort r = 2 * br * (1 + ceil(log_{M-1}(br / M))) jika br > M, else 2 * br
  const sortPassesR =
    br <= M ? 1 : 1 + Math.ceil(Math.log(br / M) / Math.log(Math.max(2, M - 1)));
  const sortPassesS =
    bs <= M ? 1 : 1 + Math.ceil(Math.log(bs / M) / Math.log(Math.max(2, M - 1)));
  const smjBlocks = 2 * br * sortPassesR + 2 * bs * sortPassesS + br + bs;

  // 3. Grace Hash Join: 3 * (br + bs) jika M > sqrt(br) + 1 (atau 1 pass jika br <= M - 2)
  let hashBlocks: number;
  let hashFormula: string;
  if (br <= M - 2) {
    hashBlocks = br + bs;
    hashFormula = `b_r + b_s (In-Memory Hash Build, b_r <= M - 2)`;
  } else if (M > Math.sqrt(br) + 1) {
    hashBlocks = 3 * (br + bs);
    hashFormula = `3 × (b_r + b_s) [1 fase partisi + probe]`;
  } else {
    const recPasses = Math.max(2, Math.ceil(Math.log(br / M) / Math.log(Math.max(2, M - 1))));
    hashBlocks = (2 * recPasses + 1) * (br + bs);
    hashFormula = `(2 × ${recPasses} + 1) × (b_r + b_s) [partisi rekursif]`;
  }

  // 4. Tuple Nested-Loop (referensi tanpa blok)
  const tnljBlocks = bOuter + nOuter * bInner;

  return [
    {
      id: "bnlj",
      name: "Block Nested-Loop Join",
      blocksIo: bnljBlocks,
      formula: `b_r + ceil(b_r / (M - 2)) × b_s = ${br} + ${bnljPasses} × ${bs}`,
      detail: `Memanfaatkan ${M - 2} halaman buffer untuk blok outer sebelum memindai inner.`,
    },
    {
      id: "smj",
      name: "Sort-Merge Join",
      blocksIo: smjBlocks,
      formula: `2·b_r·(${sortPassesR}) + 2·b_s·(${sortPassesS}) + (b_r + b_s)`,
      detail: `Mengurutkan kedua relasi dengan External Merge Sort lalu melakukan satu merge pass.`,
    },
    {
      id: "hash",
      name: "Hash Join (Grace / Hybrid)",
      blocksIo: hashBlocks,
      formula: hashFormula,
      detail: `Membangun tabel hash dari relasi lebih kecil (b_r=${br}) lalu probe terhadap b_s=${bs}.`,
    },
    {
      id: "tnlj",
      name: "Naive Tuple Nested-Loop (Referensi)",
      blocksIo: tnljBlocks,
      formula: `b_outer + n_outer × b_inner = ${bOuter} + ${nOuter.toLocaleString("id-ID")} × ${bInner}`,
      detail: `Tanpa pemblokiran buffer — menunjukkan mengapa optimizer menghindari tuple-at-a-time scan.`,
    },
  ];
}

export interface JoinCostPanelProps {
  tables: CatalogTableStat[];
  loadingStats: boolean;
}

export function JoinCostPanel({ tables, loadingStats }: JoinCostPanelProps) {
  const reducedMotion = usePrefersReducedMotion();

  const [pairId, setPairId] = useState<JoinPairId>("items_claims");
  const [bufferM, setBufferM] = useState<number>(8);
  const [scaleFactor, setScaleFactor] = useState<number>(1);

  const tableMap = useMemo(
    () => new Map(tables.map((t) => [t.tableName, t])),
    [tables],
  );

  const pair = JOIN_PAIRS.find((p) => p.id === pairId) ?? JOIN_PAIRS[0];
  const outerStat = tableMap.get(pair.outerTable);
  const innerStat = tableMap.get(pair.innerTable);

  const bOuter = Math.max(1, (outerStat?.pageCount ?? 11) * scaleFactor);
  const bInner = Math.max(1, (innerStat?.pageCount ?? 3) * scaleFactor);
  const nOuter = Math.max(1, (outerStat?.rowCount ?? 164) * scaleFactor);
  const nInner = Math.max(1, (innerStat?.rowCount ?? 42) * scaleFactor);

  const results = useMemo(
    () => computeJoinCosts(bOuter, bInner, nOuter, bufferM),
    [bOuter, bInner, nOuter, bufferM],
  );

  const mainThree = results.slice(0, 3);
  const maxMainBlocks = Math.max(...mainThree.map((r) => r.blocksIo), 1);
  const bestAlgo = mainThree.reduce((best, curr) =>
    curr.blocksIo < best.blocksIo ? curr : best,
  );
  const naiveRef = results[3];

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1.85fr)_minmax(290px,1fr)] lg:items-start">
      {/* ZONA KIRI (~65%): Komparator Batang Biaya I/O + Statistik Katalog pg_stats */}
      <div className="min-w-0 space-y-5">
        {/* Ringkasan Parameter Relasi */}
        <div className="grid grid-cols-2 divide-y divide-[var(--border-hairline)] overflow-hidden rounded-[var(--radius-card)] border border-[var(--border-hairline)] bg-[var(--bg-surface)] sm:grid-cols-4 sm:divide-x sm:divide-y-0">
          <div className="px-4 py-3">
            <div className="font-mono-data text-[11px] text-[var(--text-muted)]">
              Relasi Outer ({pair.outerTable})
            </div>
            <div className="mt-1 font-mono-data text-[18px] font-semibold text-[var(--text-primary)]">
              b_r = {bOuter.toLocaleString("id-ID")}
            </div>
            <div className="font-mono-data text-[11px] text-[var(--text-muted)]">
              n_r = {nOuter.toLocaleString("id-ID")} baris
            </div>
          </div>

          <div className="px-4 py-3">
            <div className="font-mono-data text-[11px] text-[var(--text-muted)]">
              Relasi Inner ({pair.innerTable})
            </div>
            <div className="mt-1 font-mono-data text-[18px] font-semibold text-[var(--text-primary)]">
              b_s = {bInner.toLocaleString("id-ID")}
            </div>
            <div className="font-mono-data text-[11px] text-[var(--text-muted)]">
              n_s = {nInner.toLocaleString("id-ID")} baris
            </div>
          </div>

          <div className="px-4 py-3">
            <div className="font-mono-data text-[11px] text-[var(--text-muted)]">
              Buffer Memori (M)
            </div>
            <div className="mt-1 font-mono-data text-[18px] font-semibold text-[var(--brand-primary)]">
              {bufferM} halaman
            </div>
            <div className="font-mono-data text-[11px] text-[var(--text-muted)]">
              {(bufferM * 8).toLocaleString("id-ID")} KB (8 KB/page)
            </div>
          </div>

          <div className="px-4 py-3">
            <div className="font-mono-data text-[11px] text-[var(--text-muted)]">
              Algoritma Terhemat
            </div>
            <div className="mt-1 font-body text-[14.5px] font-semibold text-[var(--status-returned)]">
              {bestAlgo.name.replace(" (Grace / Hybrid)", "")}
            </div>
            <div className="font-mono-data text-[11px] text-[var(--text-muted)]">
              {bestAlgo.blocksIo.toLocaleString("id-ID")} blok I/O
            </div>
          </div>
        </div>

        {/* Kartu Komparator Batang Beranimasi */}
        <section className="overflow-hidden rounded-[var(--radius-card)] border border-[var(--border-hairline)] bg-[var(--bg-surface)]">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-4 py-2.5">
            <div className="flex items-center gap-2">
              <Calculator
                className="h-4 w-4 text-[var(--brand-primary)]"
                aria-hidden="true"
              />
              <h2 className="font-body text-[14px] font-semibold text-[var(--text-primary)]">
                Estimasi Transfer Blok I/O Join ({pair.label})
              </h2>
            </div>
            <span className="font-mono-data text-[11px] text-[var(--text-muted)]">
              ON {pair.joinExpr}
            </span>
          </div>

          <div className="divide-y divide-[var(--border-hairline)] p-4">
            {mainThree.map((algo) => {
              const isWinner = algo.id === bestAlgo.id;
              const ratio = Math.max(0.06, algo.blocksIo / maxMainBlocks);
              return (
                <div key={algo.id} className="py-3.5 first:pt-0 last:pb-0">
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="font-body text-[14px] font-semibold text-[var(--text-primary)]">
                        {algo.name}
                      </span>
                      {isWinner && (
                        <span className="rounded-[4px] border border-[var(--status-returned-border)] bg-[var(--status-returned-bg)] px-1.5 py-0.5 font-mono-data text-[10px] font-semibold uppercase text-[var(--status-returned)]">
                          Biaya Terendah
                        </span>
                      )}
                    </div>
                    <span className="font-mono-data text-[15px] font-semibold text-[var(--text-primary)]">
                      {algo.blocksIo.toLocaleString("id-ID")}{" "}
                      <span className="text-[11.5px] font-normal text-[var(--text-muted)]">
                        blok I/O
                      </span>
                    </span>
                  </div>

                  {/* Batang Perbandingan Beranimasi */}
                  <div className="mt-2 h-3 w-full overflow-hidden rounded-[3px] bg-[var(--bg-subtle)]">
                    <motion.div
                      initial={false}
                      animate={{ scaleX: ratio }}
                      transition={{
                        duration: reducedMotion ? 0.05 : DURATION_OPERATE * 1.4,
                        ease: EASE_DECEL,
                      }}
                      style={{ transformOrigin: "left center" }}
                      className={[
                        "h-full w-full rounded-[3px]",
                        isWinner
                          ? "bg-[var(--status-returned)]"
                          : algo.id === "bnlj"
                            ? "bg-[var(--brand-accent)]"
                            : "bg-[var(--brand-primary)]",
                      ].join(" ")}
                    />
                  </div>

                  <div className="mt-1.5 flex flex-wrap items-center justify-between gap-2 text-[12px]">
                    <span className="font-mono-data text-[11.5px] text-[var(--text-secondary)]">
                      {algo.formula}
                    </span>
                    <span className="text-[var(--text-muted)]">{algo.detail}</span>
                  </div>
                </div>
              );
            })}

            {/* Catatan Naive Tuple Nested Loop */}
            {naiveRef && (
              <div className="mt-3 pt-3.5 text-[12px]">
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-[4px] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-2">
                  <div>
                    <span className="font-semibold text-[var(--text-secondary)]">
                      {naiveRef.name}:
                    </span>{" "}
                    <span className="font-mono-data text-[11.5px] text-[var(--text-muted)]">
                      {naiveRef.formula}
                    </span>
                  </div>
                  <span className="font-mono-data text-[12.5px] font-semibold text-[var(--status-lost)]">
                    {naiveRef.blocksIo.toLocaleString("id-ID")} blok I/O
                  </span>
                </div>
              </div>
            )}
          </div>
        </section>

        {/* Tabel Statistik Katalog Nyata (pg_class & pg_stats) */}
        <section className="overflow-hidden rounded-[var(--radius-card)] border border-[var(--border-hairline)] bg-[var(--bg-surface)]">
          <div className="flex items-center justify-between border-b border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-4 py-2.5">
            <div className="flex items-center gap-2">
              <Table2
                className="h-4 w-4 text-[var(--brand-primary)]"
                aria-hidden="true"
              />
              <h3 className="font-body text-[13.5px] font-semibold text-[var(--text-primary)]">
                Statistik Katalog Sistem (pg_class &amp; pg_stats)
              </h3>
            </div>
            <span className="font-mono-data text-[11px] text-[var(--text-muted)]">
              Sumber langsung /api/lab/stats
            </span>
          </div>

          {loadingStats ? (
            <div className="p-4">
              <SkeletonRows rows={4} columns={4} showHeader={false} />
            </div>
          ) : (
            <div data-lenis-prevent className="overflow-x-auto">
              <table className="w-full min-w-[560px] border-collapse text-left text-[12.5px]">
                <thead className="border-b border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[10.5px] uppercase text-[var(--text-muted)]">
                  <tr>
                    <th className="px-4 py-2.5 font-mono-data">Tabel</th>
                    <th className="px-4 py-2.5 text-right font-mono-data">Baris (n_r)</th>
                    <th className="px-4 py-2.5 text-right font-mono-data">Halaman (b_r)</th>
                    <th className="px-4 py-2.5 text-right font-mono-data">Ukuran</th>
                    <th className="px-4 py-2.5">Kardinalitas Unik V(A, r)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-hairline)]">
                  {tables.map((tbl) => (
                    <tr key={tbl.tableName}>
                      <td className="whitespace-nowrap px-4 py-2.5 font-mono-data font-semibold text-[var(--brand-primary)]">
                        public.{tbl.tableName}
                      </td>
                      <td className="whitespace-nowrap px-4 py-2.5 text-right font-mono-data text-[var(--text-primary)]">
                        {tbl.rowCount.toLocaleString("id-ID")}
                      </td>
                      <td className="whitespace-nowrap px-4 py-2.5 text-right font-mono-data font-semibold text-[var(--text-primary)]">
                        {tbl.pageCount.toLocaleString("id-ID")}
                      </td>
                      <td className="whitespace-nowrap px-4 py-2.5 text-right font-mono-data text-[var(--text-secondary)]">
                        {Math.round(tbl.sizeBytes / 1024)} KB
                      </td>
                      <td className="px-4 py-2.5 font-mono-data text-[11px] text-[var(--text-secondary)]">
                        {tbl.columnStats
                          .slice(0, 4)
                          .map((c) => `${c.columnName}=${c.nDistinct}`)
                          .join(" · ")}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>

      {/* ZONA KANAN (~35%): Dek Kontrol Slider Buffer M & Skala */}
      <aside className="space-y-4 lg:sticky lg:top-20">
        <div className="rounded-[var(--radius-card)] border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-4">
          <div className="flex items-center gap-2 border-b border-[var(--border-hairline)] pb-3">
            <SlidersHorizontal
              className="h-4 w-4 text-[var(--brand-primary)]"
              aria-hidden="true"
            />
            <h3 className="font-body text-[14px] font-semibold text-[var(--text-primary)]">
              Parameter Cost Model
            </h3>
          </div>

          <div className="mt-4 space-y-4">
            {/* Pilih Pasangan Relasi */}
            <div>
              <label className="block text-[12px] font-semibold text-[var(--text-secondary)]">
                Pasangan Tabel Join FindIt
              </label>
              <div className="mt-1.5 space-y-1.5">
                {JOIN_PAIRS.map((item) => {
                  const active = item.id === pairId;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setPairId(item.id)}
                      className={[
                        "flex w-full items-center justify-between rounded-[var(--radius-control)] border px-3 py-2 text-left transition-colors cursor-pointer",
                        active
                          ? "border-[var(--brand-primary)] bg-[var(--brand-primary-soft)] text-[var(--brand-primary)]"
                          : "border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--text-secondary)] hover:border-[var(--border-strong)] hover:text-[var(--text-primary)]",
                      ].join(" ")}
                    >
                      <span className="font-mono-data text-[12px] font-semibold">
                        {item.label}
                      </span>
                      <span className="font-mono-data text-[10.5px] opacity-80">
                        {item.joinExpr}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Slider Ukuran Buffer M */}
            <div>
              <div className="flex items-center justify-between text-[12px]">
                <label
                  htmlFor="join-buffer-slider"
                  className="font-semibold text-[var(--text-secondary)]"
                >
                  Ukuran Buffer Pool (M)
                </label>
                <span className="font-mono-data font-semibold text-[var(--brand-primary)]">
                  M = {bufferM} halaman
                </span>
              </div>
              <input
                id="join-buffer-slider"
                type="range"
                min={3}
                max={64}
                step={1}
                value={bufferM}
                onChange={(e) => setBufferM(Number(e.target.value))}
                className="mt-2 w-full accent-[var(--brand-primary)] cursor-pointer"
              />
              <div className="mt-1 flex justify-between font-mono-data text-[10.5px] text-[var(--text-muted)]">
                <span>3 hal (ketat)</span>
                <span>32 hal</span>
                <span>64 hal (longgar)</span>
              </div>
            </div>

            {/* Pengali Skala Data */}
            <div>
              <label className="block text-[12px] font-semibold text-[var(--text-secondary)]">
                Proyeksi Skala Tabel
              </label>
              <div className="mt-1.5 space-y-1.5">
                {SCALE_PRESETS.map((preset) => {
                  const active = scaleFactor === preset.factor;
                  return (
                    <button
                      key={preset.factor}
                      type="button"
                      onClick={() => setScaleFactor(preset.factor)}
                      className={[
                        "w-full rounded-[var(--radius-control)] border px-3 py-1.5 text-left font-mono-data text-[11.5px] font-medium cursor-pointer transition-colors",
                        active
                          ? "border-[var(--brand-primary)] bg-[var(--brand-primary-soft)] text-[var(--brand-primary)]"
                          : "border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--text-secondary)] hover:border-[var(--border-strong)]",
                      ].join(" ")}
                    >
                      {preset.label}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>

        <div className="rounded-[var(--radius-card)] border border-[var(--border-hairline)] bg-[var(--bg-subtle)] p-4">
          <h3 className="font-body text-[13px] font-semibold text-[var(--text-primary)]">
            Rumus Biaya Optimizer (Bab 7)
          </h3>
          <p className="mt-1.5 text-[12.5px] leading-relaxed text-[var(--text-secondary)]">
            {COPY.labs.bab57.concepts.joinExplanation}
          </p>
          <p className="mt-2 text-[12px] leading-relaxed text-[var(--text-muted)]">
            {COPY.labs.bab57.concepts.costFormula}
          </p>
        </div>
      </aside>
    </div>
  );
}
