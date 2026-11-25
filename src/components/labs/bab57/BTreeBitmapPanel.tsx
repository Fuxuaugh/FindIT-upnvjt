import { useMemo, useRef, useState } from "react";
import gsap from "gsap";
import { useGSAP } from "@gsap/react";
import { motion } from "motion/react";
import { Binary, GitBranch, Search } from "lucide-react";
import type { ItemCategory, ItemStatus } from "../../../../shared/types";
import { COPY } from "../../../content/copy";
import {
  DURATION_OPERATE,
  EASE_DECEL,
  GSAP_EASE_OPERATE,
  usePrefersReducedMotion,
} from "../../../motion/presets";
import { Button } from "../../ui/Button";
import { StatusLabel } from "../../ui/StatusLabel";

if (typeof window !== "undefined") {
  gsap.registerPlugin(useGSAP);
}

// ============================================================================
// Data B+ Tree Deterministik (Kode Barang FindIt #101 - #124)
// ============================================================================

interface BTreeLeafRecord {
  key: number;
  label: string;
  gedung: string;
}

const BTREE_LEAVES: ReadonlyArray<{
  id: string;
  keys: BTreeLeafRecord[];
  x: number;
}> = [
  {
    id: "L0",
    x: 96,
    keys: [
      { key: 101, label: "Charger 65W", gedung: "FIK-01" },
      { key: 103, label: "KTM 230810", gedung: "GKB-02" },
    ],
  },
  {
    id: "L1",
    x: 244,
    keys: [
      { key: 105, label: "Tumbler GKB", gedung: "GKB-02" },
      { key: 108, label: "Mouse M331", gedung: "FIK-01" },
    ],
  },
  {
    id: "L2",
    x: 392,
    keys: [
      { key: 110, label: "Kunci Vario", gedung: "FT-03" },
      { key: 112, label: "Dompet Kulit", gedung: "PERPUS-05" },
    ],
  },
  {
    id: "L3",
    x: 540,
    keys: [
      { key: 115, label: "Powerbank 10K", gedung: "FEB-04" },
      { key: 118, label: "Flashdisk 64G", gedung: "FIK-01" },
    ],
  },
  {
    id: "L4",
    x: 688,
    keys: [
      { key: 120, label: "Map KRS", gedung: "FISIP-06" },
      { key: 124, label: "Kunci NMAX", gedung: "PARKIR-08" },
    ],
  },
];

const INTERNAL_NODES = [
  { id: "I0", keys: [105, 110], x: 244, children: ["L0", "L1", "L2"] },
  { id: "I1", keys: [120], x: 614, children: ["L3", "L4"] },
] as const;

const ROOT_NODE = { id: "R0", keys: [115], x: 429, children: ["I0", "I1"] } as const;

const ALL_BTREE_KEYS = BTREE_LEAVES.flatMap((l) => l.keys);

function traceBTreeSearch(searchKey: number, rangeEndKey?: number) {
  const visitedNodes: string[] = ["R0"];
  const visitedEdges: string[] = [];
  const steps: string[] = [];

  // Root comparison (key 115)
  const goRight = searchKey >= 115;
  const internalId = goRight ? "I1" : "I0";
  visitedNodes.push(internalId);
  visitedEdges.push(`R0->${internalId}`);
  steps.push(
    `1. Root [115]: ${searchKey} ${goRight ? ">=" : "<"} 115 -> turun ke cabang ${goRight ? "kanan (I1)" : "kiri (I0)"}.`,
  );

  // Internal comparison
  let leafIdx = 0;
  if (!goRight) {
    if (searchKey < 105) {
      leafIdx = 0;
      steps.push(`2. Internal I0 [105 | 110]: ${searchKey} < 105 -> turun ke Leaf L0.`);
    } else if (searchKey < 110) {
      leafIdx = 1;
      steps.push(`2. Internal I0 [105 | 110]: 105 <= ${searchKey} < 110 -> turun ke Leaf L1.`);
    } else {
      leafIdx = 2;
      steps.push(`2. Internal I0 [105 | 110]: ${searchKey} >= 110 -> turun ke Leaf L2.`);
    }
  } else {
    if (searchKey < 120) {
      leafIdx = 3;
      steps.push(`2. Internal I1 [120]: ${searchKey} < 120 -> turun ke Leaf L3.`);
    } else {
      leafIdx = 4;
      steps.push(`2. Internal I1 [120]: ${searchKey} >= 120 -> turun ke Leaf L4.`);
    }
  }

  const startLeaf = BTREE_LEAVES[leafIdx];
  visitedNodes.push(startLeaf.id);
  visitedEdges.push(`${internalId}->${startLeaf.id}`);

  const matchedRecords: BTreeLeafRecord[] = [];
  if (rangeEndKey !== undefined && rangeEndKey >= searchKey) {
    // Range scan mengikuti sibling pointer antar-leaf
    for (let i = leafIdx; i < BTREE_LEAVES.length; i++) {
      const leaf = BTREE_LEAVES[i];
      if (i > leafIdx) {
        visitedNodes.push(leaf.id);
        visitedEdges.push(`${BTREE_LEAVES[i - 1].id}->${leaf.id}`);
      }
      for (const rec of leaf.keys) {
        if (rec.key >= searchKey && rec.key <= rangeEndKey) {
          matchedRecords.push(rec);
        }
      }
      const maxLeafKey = leaf.keys[leaf.keys.length - 1]?.key ?? 0;
      if (maxLeafKey >= rangeEndKey) break;
    }
    steps.push(
      `3. Leaf Sibling Scan: menelusuri tautan daun -> ditemukan ${matchedRecords.length} barang dalam rentang [#${searchKey}..#${rangeEndKey}].`,
    );
  } else {
    const found = startLeaf.keys.find((k) => k.key === searchKey);
    if (found) {
      matchedRecords.push(found);
      steps.push(
        `3. Leaf ${startLeaf.id}: kunci #${found.key} DITEMUKAN (${found.label} · ${found.gedung}) dalam 3 bacaan blok halaman.`,
      );
    } else {
      steps.push(
        `3. Leaf ${startLeaf.id}: kunci #${searchKey} tidak ada di daun (index miss selesai dalam 3 bacaan blok tanpa full scan).`,
      );
    }
  }

  return {
    visitedNodes,
    visitedEdges,
    matchedRecords,
    steps,
    blocksRead: visitedNodes.length,
  };
}

// ============================================================================
// Data Bitmap Index (10 Baris Sampel Tabel items FindIt)
// ============================================================================

interface BitmapSampleRow {
  rowId: number;
  nama: string;
  gedung: string;
  kategori: ItemCategory;
  status: ItemStatus;
}

const BITMAP_ROWS: readonly BitmapSampleRow[] = [
  { rowId: 1, nama: "Charger USB-C 65W", gedung: "FIK-01", kategori: "Elektronik", status: "OPEN" },
  { rowId: 2, nama: "KTM Informatika", gedung: "GKB-02", kategori: "Dokumen/KTM", status: "OPEN" },
  { rowId: 3, nama: "Mouse Logitech M331", gedung: "FIK-01", kategori: "Elektronik", status: "CLAIMED" },
  { rowId: 4, nama: "Kunci Honda Vario", gedung: "FT-03", kategori: "Kunci", status: "OPEN" },
  { rowId: 5, nama: "Dompet Lipat Kulit", gedung: "PERPUS-05", kategori: "Dompet/Tas", status: "RETURNED" },
  { rowId: 6, nama: "Powerbank Anker 10K", gedung: "FEB-04", kategori: "Elektronik", status: "OPEN" },
  { rowId: 7, nama: "Map Berkas KRS", gedung: "GKB-02", kategori: "Dokumen/KTM", status: "CLAIMED" },
  { rowId: 8, nama: "Earphone TWS Baseus", gedung: "KANTIN-07", kategori: "Elektronik", status: "OPEN" },
  { rowId: 9, nama: "Kunci Kos Loker", gedung: "FIK-01", kategori: "Kunci", status: "RETURNED" },
  { rowId: 10, nama: "Pouch Kabel Kanvas", gedung: "PERPUS-05", kategori: "Dompet/Tas", status: "OPEN" },
];

const BITMAP_CATEGORIES: readonly ItemCategory[] = [
  "Elektronik",
  "Dokumen/KTM",
  "Kunci",
  "Dompet/Tas",
];

const BITMAP_STATUSES: readonly ItemStatus[] = ["OPEN", "CLAIMED", "RETURNED"];

export function BTreeBitmapPanel() {
  const reducedMotion = usePrefersReducedMotion();
  const btreeRef = useRef<HTMLDivElement | null>(null);

  // State B+ Tree
  const [searchMode, setSearchMode] = useState<"exact" | "range">("exact");
  const [targetKey, setTargetKey] = useState<number>(108);
  const [rangeEnd, setRangeEnd] = useState<number>(115);
  const [runPulse, setRunPulse] = useState<number>(0);

  // State Bitmap Index
  const [bmpCategory, setBmpCategory] = useState<ItemCategory>("Elektronik");
  const [bmpStatus, setBmpStatus] = useState<ItemStatus>("OPEN");
  const [bmpOperator, setBmpOperator] = useState<"AND" | "OR">("AND");

  const trace = useMemo(
    () =>
      traceBTreeSearch(
        targetKey,
        searchMode === "range" ? Math.max(targetKey, rangeEnd) : undefined,
      ),
    [targetKey, rangeEnd, searchMode],
  );

  // GSAP animasi penelusuran jalur B+ Tree (Root -> Internal -> Leaf -> Sibling)
  useGSAP(
    () => {
      const rootEl = btreeRef.current;
      if (!rootEl) return;

      const mm = gsap.matchMedia();
      mm.add("(prefers-reduced-motion: no-preference)", () => {
        const tl = gsap.timeline({ defaults: { ease: GSAP_EASE_OPERATE } });
        trace.visitedNodes.forEach((nodeId, idx) => {
          const el = rootEl.querySelector(`[data-bt-node="${nodeId}"]`);
          if (el) {
            tl.fromTo(
              el,
              { scale: 0.96, opacity: 0.65 },
              {
                scale: 1,
                opacity: 1,
                duration: 0.24,
                transformOrigin: "center center",
              },
              idx === 0 ? 0 : ">-0.06",
            );
          }
          const nextEdge = trace.visitedEdges[idx];
          if (nextEdge) {
            const edgeEl = rootEl.querySelector(
              `[data-bt-edge="${nextEdge}"]`,
            ) as SVGPathElement | null;
            if (edgeEl) {
              const len =
                typeof edgeEl.getTotalLength === "function"
                  ? edgeEl.getTotalLength()
                  : 120;
              gsap.set(edgeEl, { strokeDasharray: len, strokeDashoffset: len });
              tl.to(edgeEl, { strokeDashoffset: 0, duration: 0.24 }, ">-0.08");
            }
          }
        });
      });

      mm.add("(prefers-reduced-motion: reduce)", () => {
        gsap.set(rootEl.querySelectorAll("[data-bt-node]"), { opacity: 1, scale: 1 });
        gsap.set(rootEl.querySelectorAll("[data-bt-edge]"), {
          strokeDasharray: "none",
          strokeDashoffset: 0,
        });
      });

      return () => mm.revert();
    },
    {
      scope: btreeRef,
      dependencies: [targetKey, rangeEnd, searchMode, runPulse],
    },
  );

  // Hitung vektor bit Bitmap Index
  const catBits = BITMAP_ROWS.map((r) => (r.kategori === bmpCategory ? 1 : 0));
  const statusBits = BITMAP_ROWS.map((r) => (r.status === bmpStatus ? 1 : 0));
  const resultBits = BITMAP_ROWS.map((_, idx) =>
    bmpOperator === "AND"
      ? catBits[idx] & statusBits[idx]
      : catBits[idx] | statusBits[idx],
  );
  const matchedBitmapRows = BITMAP_ROWS.filter((_, idx) => resultBits[idx] === 1);

  return (
    <div className="space-y-8">
      {/* ===================================================================== */}
      {/* BAGIAN 1: SIMULATOR B+ TREE (Two-Zone)                                */}
      {/* ===================================================================== */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1.85fr)_minmax(290px,1fr)] lg:items-start">
        {/* Kanvas B+ Tree SVG */}
        <section
          ref={btreeRef}
          className="overflow-hidden rounded-[var(--radius-card)] border border-[var(--border-hairline)] bg-[var(--bg-surface)]"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-4 py-2.5">
            <div className="flex items-center gap-2">
              <GitBranch
                className="h-4 w-4 text-[var(--brand-primary)]"
                aria-hidden="true"
              />
              <h2 className="font-body text-[14px] font-semibold text-[var(--text-primary)]">
                Simulator Penelusuran B+ Tree (Indeks Kode Barang)
              </h2>
            </div>
            <span className="font-mono-data text-[11.5px] text-[var(--brand-primary)]">
              Blok dibaca: {trace.blocksRead} (vs 12 blok Full Scan)
            </span>
          </div>

          <div
            data-lenis-prevent
            className="bg-surveyor-grid overflow-x-auto px-3 py-5"
          >
            <svg
              width={784}
              height={292}
              viewBox="0 0 784 292"
              role="img"
              aria-label="Diagram struktur B+ Tree pencarian kode barang FindIt"
              className="mx-auto block max-w-none"
            >
              <defs>
                <marker
                  id="bt-arrow-active"
                  viewBox="0 0 10 10"
                  refX="8"
                  refY="5"
                  markerWidth="6"
                  markerHeight="6"
                  orient="auto"
                >
                  <path d="M 0 1.5 L 8.5 5 L 0 8.5 z" fill="var(--brand-primary)" />
                </marker>
                <marker
                  id="bt-arrow-muted"
                  viewBox="0 0 10 10"
                  refX="8"
                  refY="5"
                  markerWidth="5"
                  markerHeight="5"
                  orient="auto"
                >
                  <path d="M 0 1.5 L 8.5 5 L 0 8.5 z" fill="var(--border-strong)" />
                </marker>
              </defs>

              {/* Edges Root -> Internal */}
              {INTERNAL_NODES.map((intern) => {
                const edgeId = `R0->${intern.id}`;
                const active = trace.visitedEdges.includes(edgeId);
                const d = `M ${ROOT_NODE.x} 64 C ${ROOT_NODE.x} 86, ${intern.x} 86, ${intern.x} 106`;
                return (
                  <g key={edgeId}>
                    <path
                      d={d}
                      fill="none"
                      stroke="var(--border-hairline)"
                      strokeWidth="1.5"
                    />
                    {active && (
                      <path
                        data-bt-edge={edgeId}
                        d={d}
                        fill="none"
                        stroke="var(--brand-primary)"
                        strokeWidth="2.4"
                        markerEnd="url(#bt-arrow-active)"
                      />
                    )}
                  </g>
                );
              })}

              {/* Edges Internal -> Leaves */}
              {INTERNAL_NODES.map((intern) =>
                intern.children.map((leafId) => {
                  const leaf = BTREE_LEAVES.find((l) => l.id === leafId)!;
                  const edgeId = `${intern.id}->${leaf.id}`;
                  const active = trace.visitedEdges.includes(edgeId);
                  const d = `M ${intern.x} 152 C ${intern.x} 178, ${leaf.x} 178, ${leaf.x} 198`;
                  return (
                    <g key={edgeId}>
                      <path
                        d={d}
                        fill="none"
                        stroke="var(--border-hairline)"
                        strokeWidth="1.5"
                      />
                      {active && (
                        <path
                          data-bt-edge={edgeId}
                          d={d}
                          fill="none"
                          stroke="var(--brand-primary)"
                          strokeWidth="2.4"
                          markerEnd="url(#bt-arrow-active)"
                        />
                      )}
                    </g>
                  );
                }),
              )}

              {/* Sibling Leaf Linked-List Arrows */}
              {BTREE_LEAVES.slice(0, -1).map((leaf, idx) => {
                const nextLeaf = BTREE_LEAVES[idx + 1];
                const edgeId = `${leaf.id}->${nextLeaf.id}`;
                const active = trace.visitedEdges.includes(edgeId);
                const d = `M ${leaf.x + 64} 234 L ${nextLeaf.x - 68} 234`;
                return (
                  <g key={edgeId}>
                    <path
                      d={d}
                      fill="none"
                      stroke="var(--border-strong)"
                      strokeWidth="1.3"
                      strokeDasharray="4 3"
                      markerEnd="url(#bt-arrow-muted)"
                    />
                    {active && (
                      <path
                        data-bt-edge={edgeId}
                        d={d}
                        fill="none"
                        stroke="var(--brand-accent)"
                        strokeWidth="2.5"
                        markerEnd="url(#bt-arrow-active)"
                      />
                    )}
                  </g>
                );
              })}

              {/* Level Label Kiri */}
              <text x="12" y="46" fill="var(--text-muted)" fontSize="9.5" fontFamily="var(--font-mono)">
                L0 ROOT
              </text>
              <text x="12" y="135" fill="var(--text-muted)" fontSize="9.5" fontFamily="var(--font-mono)">
                L1 INT
              </text>
              <text x="12" y="236" fill="var(--text-muted)" fontSize="9.5" fontFamily="var(--font-mono)">
                L2 LEAF
              </text>

              {/* Root Node */}
              <g data-bt-node="R0">
                <rect
                  x={ROOT_NODE.x - 54}
                  y={20}
                  width={108}
                  height={44}
                  rx="6"
                  fill={
                    trace.visitedNodes.includes("R0")
                      ? "var(--brand-primary-soft)"
                      : "var(--bg-surface)"
                  }
                  stroke={
                    trace.visitedNodes.includes("R0")
                      ? "var(--brand-primary)"
                      : "var(--border-strong)"
                  }
                  strokeWidth={trace.visitedNodes.includes("R0") ? "2" : "1.3"}
                />
                <text
                  x={ROOT_NODE.x}
                  y={36}
                  textAnchor="middle"
                  fill="var(--text-muted)"
                  fontSize="9"
                  fontFamily="var(--font-mono)"
                >
                  ROOT · R0
                </text>
                <text
                  x={ROOT_NODE.x}
                  y={54}
                  textAnchor="middle"
                  fill="var(--text-primary)"
                  fontSize="13"
                  fontWeight="700"
                  fontFamily="var(--font-mono)"
                >
                  [ #115 ]
                </text>
              </g>

              {/* Internal Nodes */}
              {INTERNAL_NODES.map((intern) => {
                const active = trace.visitedNodes.includes(intern.id);
                return (
                  <g key={intern.id} data-bt-node={intern.id}>
                    <rect
                      x={intern.x - 66}
                      y={108}
                      width={132}
                      height={44}
                      rx="6"
                      fill={active ? "var(--brand-primary-soft)" : "var(--bg-surface)"}
                      stroke={active ? "var(--brand-primary)" : "var(--border-strong)"}
                      strokeWidth={active ? "2" : "1.3"}
                    />
                    <text
                      x={intern.x}
                      y={124}
                      textAnchor="middle"
                      fill="var(--text-muted)"
                      fontSize="9"
                      fontFamily="var(--font-mono)"
                    >
                      INTERNAL · {intern.id}
                    </text>
                    <text
                      x={intern.x}
                      y={142}
                      textAnchor="middle"
                      fill="var(--text-primary)"
                      fontSize="12.5"
                      fontWeight="700"
                      fontFamily="var(--font-mono)"
                    >
                      [ {intern.keys.map((k) => `#${k}`).join(" | ")} ]
                    </text>
                  </g>
                );
              })}

              {/* Leaf Nodes */}
              {BTREE_LEAVES.map((leaf) => {
                const visited = trace.visitedNodes.includes(leaf.id);
                const hasMatch = leaf.keys.some((k) =>
                  trace.matchedRecords.some((m) => m.key === k.key),
                );
                return (
                  <g key={leaf.id} data-bt-node={leaf.id}>
                    <rect
                      x={leaf.x - 64}
                      y={200}
                      width={128}
                      height={74}
                      rx="6"
                      fill={
                        hasMatch
                          ? "var(--status-returned-bg)"
                          : visited
                            ? "var(--brand-accent-soft)"
                            : "var(--bg-surface)"
                      }
                      stroke={
                        hasMatch
                          ? "var(--status-returned)"
                          : visited
                            ? "var(--brand-accent)"
                            : "var(--border-strong)"
                      }
                      strokeWidth={visited ? "2" : "1.2"}
                    />
                    <text
                      x={leaf.x}
                      y={216}
                      textAnchor="middle"
                      fill="var(--text-muted)"
                      fontSize="9"
                      fontFamily="var(--font-mono)"
                    >
                      LEAF {leaf.id}
                    </text>
                    {leaf.keys.map((rec, idx) => {
                      const isHit = trace.matchedRecords.some((m) => m.key === rec.key);
                      return (
                        <text
                          key={rec.key}
                          x={leaf.x}
                          y={236 + idx * 20}
                          textAnchor="middle"
                          fill={isHit ? "var(--status-returned)" : "var(--text-primary)"}
                          fontSize="10.5"
                          fontWeight={isHit ? "700" : "500"}
                          fontFamily="var(--font-mono)"
                        >
                          #{rec.key} {rec.label.slice(0, 10)}
                        </text>
                      );
                    })}
                  </g>
                );
              })}
            </svg>
          </div>

          {/* Log Langkah Penelusuran */}
          <div className="border-t border-[var(--border-hairline)] bg-[var(--bg-subtle)]/70 px-4 py-3">
            <div className="space-y-1 font-mono-data text-[12px] text-[var(--text-secondary)]">
              {trace.steps.map((line, i) => (
                <div key={i} className="leading-relaxed">
                  {line}
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Dek Kontrol B+ Tree */}
        <aside className="space-y-4">
          <div className="rounded-[var(--radius-card)] border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-4">
            <h3 className="font-body text-[14px] font-semibold text-[var(--text-primary)]">
              Kontrol Pencarian B+ Tree
            </h3>

            <div className="mt-3 grid grid-cols-2 gap-1.5">
              <button
                type="button"
                onClick={() => setSearchMode("exact")}
                className={[
                  "rounded-[var(--radius-control)] border px-2.5 py-1.5 font-mono-data text-[11.5px] font-medium cursor-pointer transition-colors",
                  searchMode === "exact"
                    ? "border-[var(--brand-primary)] bg-[var(--brand-primary-soft)] text-[var(--brand-primary)]"
                    : "border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--text-secondary)]",
                ].join(" ")}
              >
                Exact Match (=)
              </button>
              <button
                type="button"
                onClick={() => setSearchMode("range")}
                className={[
                  "rounded-[var(--radius-control)] border px-2.5 py-1.5 font-mono-data text-[11.5px] font-medium cursor-pointer transition-colors",
                  searchMode === "range"
                    ? "border-[var(--brand-primary)] bg-[var(--brand-primary-soft)] text-[var(--brand-primary)]"
                    : "border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--text-secondary)]",
                ].join(" ")}
              >
                Range (BETWEEN)
              </button>
            </div>

            <div className="mt-3.5 space-y-3">
              <div>
                <label
                  htmlFor="btree-key-select"
                  className="block text-[12px] font-semibold text-[var(--text-secondary)]"
                >
                  {searchMode === "exact" ? "Kode Barang Dicari" : "Batas Awal Rentang"}
                </label>
                <select
                  id="btree-key-select"
                  value={targetKey}
                  onChange={(e) => {
                    setTargetKey(Number(e.target.value));
                    setRunPulse((p) => p + 1);
                  }}
                  className="mt-1 h-9 w-full rounded-[var(--radius-control)] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-2.5 font-mono-data text-[12px] text-[var(--text-primary)]"
                >
                  {ALL_BTREE_KEYS.map((item) => (
                    <option key={item.key} value={item.key}>
                      #{item.key} — {item.label} ({item.gedung})
                    </option>
                  ))}
                  <option value={107}>#107 — (Uji Miss / Tidak Ada)</option>
                </select>
              </div>

              {searchMode === "range" && (
                <div>
                  <label
                    htmlFor="btree-range-end"
                    className="block text-[12px] font-semibold text-[var(--text-secondary)]"
                  >
                    Batas Akhir Rentang
                  </label>
                  <select
                    id="btree-range-end"
                    value={Math.max(targetKey, rangeEnd)}
                    onChange={(e) => {
                      setRangeEnd(Number(e.target.value));
                      setRunPulse((p) => p + 1);
                    }}
                    className="mt-1 h-9 w-full rounded-[var(--radius-control)] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-2.5 font-mono-data text-[12px] text-[var(--text-primary)]"
                  >
                    {ALL_BTREE_KEYS.filter((item) => item.key >= targetKey).map((item) => (
                      <option key={item.key} value={item.key}>
                        #{item.key} — {item.label}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <Button
                variant="primary"
                size="sm"
                fullWidth
                leftIcon={<Search className="h-3.5 w-3.5" />}
                onClick={() => setRunPulse((p) => p + 1)}
              >
                Telusuri Ulang Jalur B+ Tree
              </Button>
            </div>

            <p className="mt-3.5 border-t border-[var(--border-hairline)] pt-3 text-[12.5px] leading-relaxed text-[var(--text-secondary)]">
              {COPY.labs.bab57.concepts.btreeExplanation}
            </p>
          </div>
        </aside>
      </div>

      {/* ===================================================================== */}
      {/* BAGIAN 2: SIMULATOR BITMAP INDEX (Bitwise AND / OR)                   */}
      {/* ===================================================================== */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1.85fr)_minmax(290px,1fr)] lg:items-start">
        <section className="overflow-hidden rounded-[var(--radius-card)] border border-[var(--border-hairline)] bg-[var(--bg-surface)]">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-4 py-2.5">
            <div className="flex items-center gap-2">
              <Binary
                className="h-4 w-4 text-[var(--brand-primary)]"
                aria-hidden="true"
              />
              <h2 className="font-body text-[14px] font-semibold text-[var(--text-primary)]">
                Simulasi Operasi Bitwise Bitmap Index
              </h2>
            </div>
            <span className="font-mono-data text-[11.5px] font-semibold text-[var(--status-returned)]">
              {matchedBitmapRows.length} / {BITMAP_ROWS.length} baris cocok (bit = 1)
            </span>
          </div>

          <div data-lenis-prevent className="overflow-x-auto p-4">
            {/* Matriks Bit Vector */}
            <div className="min-w-[600px] space-y-2.5">
              {/* Header Nomor Baris */}
              <div className="grid grid-cols-[210px_repeat(10,minmax(32px,1fr))] items-center gap-1.5 font-mono-data text-[10.5px] text-[var(--text-muted)]">
                <div>Row ID / Kondisi</div>
                {BITMAP_ROWS.map((r) => (
                  <div key={r.rowId} className="text-center font-semibold">
                    R{String(r.rowId).padStart(2, "0")}
                  </div>
                ))}
              </div>

              {/* Vektor 1: Kategori */}
              <div className="grid grid-cols-[210px_repeat(10,minmax(32px,1fr))] items-center gap-1.5">
                <div className="truncate font-mono-data text-[11.5px] text-[var(--text-secondary)]">
                  kategori = &apos;{bmpCategory}&apos;
                </div>
                {catBits.map((bit, idx) => (
                  <div
                    key={idx}
                    className={[
                      "flex h-8 items-center justify-center rounded-[4px] border font-mono-data text-[12.5px] font-semibold transition-colors duration-150",
                      bit === 1
                        ? "border-[var(--brand-primary)] bg-[var(--brand-primary-soft)] text-[var(--brand-primary)]"
                        : "border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--text-muted)]",
                    ].join(" ")}
                  >
                    {bit}
                  </div>
                ))}
              </div>

              {/* Vektor 2: Status */}
              <div className="grid grid-cols-[210px_repeat(10,minmax(32px,1fr))] items-center gap-1.5">
                <div className="truncate font-mono-data text-[11.5px] text-[var(--text-secondary)]">
                  status = &apos;{bmpStatus}&apos;
                </div>
                {statusBits.map((bit, idx) => (
                  <div
                    key={idx}
                    className={[
                      "flex h-8 items-center justify-center rounded-[4px] border font-mono-data text-[12.5px] font-semibold transition-colors duration-150",
                      bit === 1
                        ? "border-[var(--brand-accent)] bg-[var(--brand-accent-soft)] text-[var(--brand-accent-text)]"
                        : "border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--text-muted)]",
                    ].join(" ")}
                  >
                    {bit}
                  </div>
                ))}
              </div>

              {/* Garis Pemisah Operasi Bitwise */}
              <div className="flex items-center gap-2 py-0.5">
                <span className="font-mono-data text-[11px] font-bold text-[var(--brand-primary)]">
                  BITWISE {bmpOperator} ({bmpOperator === "AND" ? "&" : "|"})
                </span>
                <div className="h-px flex-1 bg-[var(--border-strong)]" />
              </div>

              {/* Vektor Hasil */}
              <div className="grid grid-cols-[210px_repeat(10,minmax(32px,1fr))] items-center gap-1.5">
                <div className="font-mono-data text-[12px] font-semibold text-[var(--text-primary)]">
                  Result Bitmap Vector
                </div>
                {resultBits.map((bit, idx) => (
                  <motion.div
                    key={`${bmpCategory}-${bmpStatus}-${bmpOperator}-${idx}`}
                    initial={reducedMotion ? false : { scale: 0.9, opacity: 0.7 }}
                    animate={{ scale: 1, opacity: 1 }}
                    transition={{ duration: DURATION_OPERATE, ease: EASE_DECEL }}
                    className={[
                      "flex h-9 items-center justify-center rounded-[4px] border font-mono-data text-[13px] font-bold",
                      bit === 1
                        ? "border-[var(--status-returned)] bg-[var(--status-returned-bg)] text-[var(--status-returned)]"
                        : "border-[var(--border-hairline)] bg-[var(--bg-subtle)] text-[var(--text-muted)]",
                    ].join(" ")}
                  >
                    {bit}
                  </motion.div>
                ))}
              </div>
            </div>

            {/* Tabel Baris Heap yang Diambil */}
            <div className="mt-5 border-t border-[var(--border-hairline)] pt-4">
              <div className="mb-2 text-[12px] font-semibold text-[var(--text-secondary)]">
                Baris Heap Terpilih (Heap Fetch hanya pada bit = 1):
              </div>
              {matchedBitmapRows.length === 0 ? (
                <p className="font-mono-data text-[12px] text-[var(--text-muted)]">
                  Hasil vektor seluruhnya 0 — PostgreSQL melewati pembacaan blok tabel heap sepenuhnya.
                </p>
              ) : (
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {matchedBitmapRows.map((row) => (
                    <div
                      key={row.rowId}
                      className="flex items-center justify-between gap-2 rounded-[4px] border border-[var(--status-returned-border)] bg-[var(--status-returned-bg)]/50 px-3 py-2"
                    >
                      <div className="min-w-0">
                        <span className="font-mono-data text-[11.5px] font-semibold text-[var(--brand-primary)]">
                          R{String(row.rowId).padStart(2, "0")}
                        </span>
                        <span className="ml-2 text-[12.5px] font-medium text-[var(--text-primary)]">
                          {row.nama}
                        </span>
                        <div className="font-mono-data text-[11px] text-[var(--text-muted)]">
                          {row.kategori} · {row.gedung}
                        </div>
                      </div>
                      <StatusLabel status={row.status} appearance="framed" />
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </section>

        {/* Dek Kontrol Bitmap */}
        <aside className="space-y-4">
          <div className="rounded-[var(--radius-card)] border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-4">
            <h3 className="font-body text-[14px] font-semibold text-[var(--text-primary)]">
              Predikat Bitmap Index
            </h3>

            <div className="mt-3 space-y-3">
              <div>
                <label
                  htmlFor="bmp-cat-select"
                  className="block text-[12px] font-semibold text-[var(--text-secondary)]"
                >
                  Kondisi 1 (kategori)
                </label>
                <select
                  id="bmp-cat-select"
                  value={bmpCategory}
                  onChange={(e) => setBmpCategory(e.target.value as ItemCategory)}
                  className="mt-1 h-9 w-full rounded-[var(--radius-control)] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-2.5 font-mono-data text-[12px] text-[var(--text-primary)]"
                >
                  {BITMAP_CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>
                      kategori = &apos;{cat}&apos;
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[12px] font-semibold text-[var(--text-secondary)]">
                  Operator Bitwise CPU
                </label>
                <div className="mt-1 grid grid-cols-2 gap-1.5">
                  {(["AND", "OR"] as const).map((op) => (
                    <button
                      key={op}
                      type="button"
                      onClick={() => setBmpOperator(op)}
                      className={[
                        "rounded-[var(--radius-control)] border px-2.5 py-1.5 font-mono-data text-[12px] font-semibold cursor-pointer transition-colors",
                        bmpOperator === op
                          ? "border-[var(--brand-primary)] bg-[var(--brand-primary-soft)] text-[var(--brand-primary)]"
                          : "border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--text-secondary)]",
                      ].join(" ")}
                    >
                      {op === "AND" ? "AND (&)" : "OR (|)"}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label
                  htmlFor="bmp-status-select"
                  className="block text-[12px] font-semibold text-[var(--text-secondary)]"
                >
                  Kondisi 2 (status)
                </label>
                <select
                  id="bmp-status-select"
                  value={bmpStatus}
                  onChange={(e) => setBmpStatus(e.target.value as ItemStatus)}
                  className="mt-1 h-9 w-full rounded-[var(--radius-control)] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-2.5 font-mono-data text-[12px] text-[var(--text-primary)]"
                >
                  {BITMAP_STATUSES.map((st) => (
                    <option key={st} value={st}>
                      status = &apos;{st}&apos;
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="mt-3.5 rounded-[4px] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-2 font-mono-data text-[11px] text-[var(--text-primary)]">
              SELECT * FROM items WHERE kategori = &apos;{bmpCategory}&apos; {bmpOperator}{" "}
              status = &apos;{bmpStatus}&apos;;
            </div>

            <p className="mt-3 text-[12.5px] leading-relaxed text-[var(--text-secondary)]">
              {COPY.labs.bab57.concepts.bitmapExplanation}
            </p>
          </div>
        </aside>
      </div>
    </div>
  );
}
