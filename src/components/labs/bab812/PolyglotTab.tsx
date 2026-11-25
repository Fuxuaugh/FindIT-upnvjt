import { useMemo, useState } from "react";
import { motion } from "motion/react";
import { Minus, Plus, RefreshCw } from "lucide-react";
import type {
  ItemCategory,
  ItemStatus,
  ItemType,
  LabPolyglotResponse,
} from "../../../../shared/types";
import { COPY } from "../../../content/copy";
import {
  DURATION_OPERATE,
  EASE_DECEL,
  usePrefersReducedMotion,
} from "../../../motion/presets";
import { Button } from "../../ui/Button";
import { SegmentedTabs } from "../../ui/SegmentedTabs";
import { StatusLabel } from "../../ui/StatusLabel";

export interface PolyglotDetailedData extends LabPolyglotResponse {
  selectedItemId?: number | null;
  sampleItems?: Array<{
    id: number;
    namaBarang: string;
    kategori: ItemCategory;
    kodeGedung: string;
    tipe: ItemType;
    status: ItemStatus;
  }>;
  mapReduceByCategory?: Array<{
    key: string;
    mappedCounts: number[];
    reducedTotal: number;
  }>;
}

export interface PolyglotTabProps {
  data: PolyglotDetailedData;
  onSelectItemId: (itemId: number) => void;
  loadingItem?: boolean;
}

type PolyglotViewMode = "kv" | "doc" | "graph" | "ring";
type MapReduceStage = "MAP" | "SHUFFLE" | "REDUCE";

/** Hash deterministik 0..359 derajat untuk cincin Consistent Hashing */
function hashToAngle(input: string): number {
  let hash = 2166136261;
  for (let i = 0; i < input.length; i++) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return Math.abs(hash) % 360;
}

function polarToCartesian(cx: number, cy: number, r: number, angleDeg: number) {
  const rad = ((angleDeg - 90) * Math.PI) / 180;
  return {
    x: cx + r * Math.cos(rad),
    y: cy + r * Math.sin(rad),
  };
}

const DEFAULT_RING_NODES = [
  "node-fik-01",
  "node-gkb-02",
  "node-ft-03",
  "node-perpus-05",
];

const EXTRA_RING_NODES = [
  "node-feb-04",
  "node-fisip-06",
  "node-kantin-07",
];

export function PolyglotTab({
  data,
  onSelectItemId,
  loadingItem = false,
}: PolyglotTabProps) {
  const reducedMotion = usePrefersReducedMotion();

  const [polyglotView, setPolyglotView] = useState<PolyglotViewMode>("kv");
  const [selectedGraphNode, setSelectedGraphNode] = useState<string | null>(null);

  // State Cincin Consistent Hashing
  const [ringNodes, setRingNodes] = useState<string[]>(DEFAULT_RING_NODES);
  const [prevAssignments, setPrevAssignments] = useState<Record<string, string>>({});

  // State Simulator MapReduce
  const [mrGroup, setMrGroup] = useState<"location" | "category">("location");
  const [mrStage, setMrStage] = useState<MapReduceStage>("REDUCE");

  // Layout Graph SVG (3 kolom terstruktur: User -> Item -> Location agar anti-tumpang-tindih)
  const graphLayout = useMemo(() => {
    const users = data.graph.nodes.filter((n) => n.group === "user");
    const items = data.graph.nodes.filter((n) => n.group === "item");
    const locations = data.graph.nodes.filter((n) => n.group === "location");

    const pos = new Map<
      string,
      { x: number; y: number; label: string; group: "item" | "location" | "user" }
    >();

    const placeColumn = (
      list: typeof users,
      x: number,
      height = 310,
      topPad = 42,
    ) => {
      const step = list.length > 1 ? (height - topPad * 2) / (list.length - 1) : 0;
      list.forEach((node, idx) => {
        const y = list.length === 1 ? height / 2 : topPad + idx * step;
        pos.set(node.id, { x, y, label: node.label, group: node.group });
      });
    };

    placeColumn(users, 110);
    placeColumn(items, 355);
    placeColumn(locations, 600);

    return pos;
  }, [data.graph.nodes]);

  // Consistent Hashing assignments
  const ringData = useMemo(() => {
    const sortedNodes = ringNodes
      .map((name) => ({ name, angle: hashToAngle(name) }))
      .sort((a, b) => a.angle - b.angle);

    const keys = data.keyValueEntries.map((entry) => {
      const angle = hashToAngle(entry.key);
      const owner =
        sortedNodes.find((n) => n.angle >= angle) ?? sortedNodes[0];
      const moved =
        Boolean(prevAssignments[entry.key]) &&
        prevAssignments[entry.key] !== owner?.name;
      return {
        key: entry.key,
        angle,
        owner: owner?.name ?? "—",
        moved,
      };
    });

    const movedCount = keys.filter((k) => k.moved).length;
    return { sortedNodes, keys, movedCount };
  }, [ringNodes, data.keyValueEntries, prevAssignments]);

  const snapshotAssignments = () => {
    const map: Record<string, string> = {};
    for (const k of ringData.keys) {
      map[k.key] = k.owner;
    }
    setPrevAssignments(map);
  };

  const handleAddNode = () => {
    const nextCandidate = [...DEFAULT_RING_NODES, ...EXTRA_RING_NODES].find(
      (n) => !ringNodes.includes(n),
    );
    if (!nextCandidate) return;
    snapshotAssignments();
    setRingNodes((prev) => [...prev, nextCandidate]);
  };

  const handleRemoveNode = () => {
    if (ringNodes.length <= 2) return;
    snapshotAssignments();
    setRingNodes((prev) => prev.slice(0, -1));
  };

  const handleResetRing = () => {
    setPrevAssignments({});
    setRingNodes(DEFAULT_RING_NODES);
  };

  // Data MapReduce aktif
  const activeMapReduce = useMemo(() => {
    if (mrGroup === "category" && data.mapReduceByCategory?.length) {
      return data.mapReduceByCategory;
    }
    return data.mapReduceSummary;
  }, [mrGroup, data.mapReduceSummary, data.mapReduceByCategory]);

  const maxMrTotal = useMemo(
    () => Math.max(1, ...activeMapReduce.map((m) => m.reducedTotal)),
    [activeMapReduce],
  );

  return (
    <div className="space-y-6">
      {/* ====================================================================
       * 1. POLYGLOT PERSISTENCE VIEWER (4 MODEL DATA DARI DATASET NYATA)
       * ==================================================================== */}
      <section
        aria-label="Transformasi Polyglot NoSQL"
        className="grid grid-cols-1 gap-5 xl:grid-cols-12"
      >
        {/* Kanvas Visual Kiri (8 kolom) */}
        <div className="space-y-4 xl:col-span-8">
          <div className="flex flex-col gap-3 rounded-[var(--radius-card)] border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="font-body text-[15.5px] font-semibold text-[var(--text-primary)]">
                {COPY.labs.bab812.nosql.polyglotHeading}
              </h2>
              <p className="mt-0.5 text-[12.5px] text-[var(--text-secondary)]">
                {polyglotView === "kv"
                  ? COPY.labs.bab812.nosql.kvExplanation
                  : polyglotView === "doc"
                    ? COPY.labs.bab812.nosql.docExplanation
                    : polyglotView === "graph"
                      ? COPY.labs.bab812.nosql.graphExplanation
                      : COPY.labs.bab812.nosql.hashingExplanation}
              </p>
            </div>

            <SegmentedTabs<PolyglotViewMode>
              size="sm"
              layoutId="bab812-polyglot-view"
              ariaLabel="Pilih model data NoSQL"
              value={polyglotView}
              onChange={setPolyglotView}
              options={[
                { value: "kv", label: "Redis KV" },
                { value: "doc", label: "MongoDB JSON" },
                { value: "graph", label: "Graph SVG" },
                { value: "ring", label: "Hash Ring" },
              ]}
            />
          </div>

          {/* VIEW A: KEY-VALUE REDIS */}
          {polyglotView === "kv" && (
            <div className="rounded-[var(--radius-card)] border border-[var(--border-hairline)] bg-[var(--bg-surface)] overflow-hidden">
              <div className="flex items-center justify-between border-b border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-4 py-2.5 font-mono-data text-[11px] text-[var(--text-muted)]">
                <span>REDIS IN-MEMORY CACHE · SETEX &amp; TTL</span>
                <span>{data.keyValueEntries.length} KUNCI SAMPEL</span>
              </div>
              <div
                data-lenis-prevent
                className="max-h-[420px] divide-y divide-[var(--border-hairline)] overflow-y-auto"
              >
                {data.keyValueEntries.map((entry) => (
                  <div key={entry.key} className="p-4 space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <code className="rounded-[4px] border border-[var(--border-hairline)] bg-[var(--brand-primary-soft)] px-2 py-0.5 font-mono-data text-[12px] font-semibold text-[var(--brand-primary)]">
                        SETEX {entry.key} {entry.ttlSeconds}
                      </code>
                      <span className="font-mono-data text-[11px] text-[var(--text-muted)]">
                        TTL {entry.ttlSeconds}s ({Math.round(entry.ttlSeconds / 60)} menit)
                      </span>
                    </div>
                    <pre className="overflow-x-auto rounded-[4px] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-3 font-mono-data text-[11.5px] leading-relaxed text-[var(--text-primary)]">
                      {JSON.stringify(entry.value, null, 2)}
                    </pre>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* VIEW B: DOCUMENT STORE MONGODB JSON */}
          {polyglotView === "doc" && (
            <div className="overflow-hidden rounded-[var(--radius-card)] border border-[var(--border-ink)] bg-[var(--bg-ink-card)] text-[var(--text-on-ink)]">
              <div className="flex items-center justify-between border-b border-[var(--border-ink)] px-4 py-2.5 font-mono-data text-[11px] text-[var(--text-on-ink-muted)]">
                <span>db.findit_items.find().limit({data.documentCollection.length})</span>
                <span className="text-[var(--brand-accent-bright)]">
                  EMBEDDED CLAIMS · ZERO JOIN
                </span>
              </div>
              <pre
                data-lenis-prevent
                className="max-h-[430px] overflow-auto px-4 py-3.5 font-mono-data text-[11.5px] leading-relaxed text-[var(--text-on-ink)]"
              >
                <code>{JSON.stringify(data.documentCollection, null, 2)}</code>
              </pre>
            </div>
          )}

          {/* VIEW C: GRAPH SVG (BARANG - GEDUNG - PELAPOR) */}
          {polyglotView === "graph" && (
            <div className="overflow-hidden rounded-[var(--radius-card)] border border-[var(--border-ink)] bg-[var(--bg-ink-slab)] text-[var(--text-on-ink)]">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-ink)] bg-[var(--bg-ink-card)] px-4 py-2.5 font-mono-data text-[11px]">
                <span className="text-[var(--brand-accent-bright)]">
                  PROPERTY GRAPH · {data.graph.nodes.length} NODES · {data.graph.edges.length} EDGES
                </span>
                <div className="flex items-center gap-3 text-[10.5px] text-[var(--text-on-ink-muted)]">
                  <span>● Pelapor/Pengklaim</span>
                  <span className="text-[#6EE7B7]">■ Barang</span>
                  <span className="text-[#E9C66B]">◆ Gedung</span>
                </div>
              </div>

              <div className="bg-surveyor-grid-ink px-3 py-4">
                <svg
                  viewBox="0 0 710 320"
                  role="img"
                  aria-label="Jejaring Graph hubungan Pelapor, Barang, dan Gedung Kampus"
                  className="h-auto w-full select-none"
                >
                  <defs>
                    <marker
                      id="graph-arrow"
                      viewBox="0 0 10 10"
                      refX="9"
                      refY="5"
                      markerWidth="5"
                      markerHeight="5"
                      orient="auto"
                    >
                      <path d="M 0 1.5 L 8.5 5 L 0 8.5 z" fill="#B6C9BC" fillOpacity="0.8" />
                    </marker>
                  </defs>

                  {/* Kolom header */}
                  <g fontFamily="var(--font-mono)" fontSize="9.5" fill="#B6C9BC" fontWeight="600">
                    <text x="110" y="18" textAnchor="middle">MAHASISWA / PETUGAS</text>
                    <text x="355" y="18" textAnchor="middle">ENTITAS BARANG</text>
                    <text x="600" y="18" textAnchor="middle">GEDUNG KAMPUS</text>
                  </g>

                  {/* Edges */}
                  {data.graph.edges.map((edge, idx) => {
                    const src = graphLayout.get(edge.source);
                    const tgt = graphLayout.get(edge.target);
                    if (!src || !tgt) return null;
                    const highlighted =
                      !selectedGraphNode ||
                      edge.source === selectedGraphNode ||
                      edge.target === selectedGraphNode;

                    const mx = (src.x + tgt.x) / 2;
                    const my = (src.y + tgt.y) / 2 - 4;

                    return (
                      <g key={`${edge.source}-${edge.target}-${idx}`} opacity={highlighted ? 1 : 0.2}>
                        <line
                          x1={src.x + 62}
                          y1={src.y}
                          x2={tgt.x - 66}
                          y2={tgt.y}
                          stroke={edge.relation === "MENGKLAIM" ? "#E9C66B" : "#6EE7B7"}
                          strokeOpacity={highlighted ? 0.72 : 0.25}
                          strokeWidth={highlighted ? 1.5 : 1}
                          markerEnd="url(#graph-arrow)"
                        />
                        <text
                          x={mx}
                          y={my}
                          textAnchor="middle"
                          fontFamily="var(--font-mono)"
                          fontSize="8.5"
                          fill={edge.relation === "MENGKLAIM" ? "#E9C66B" : "#B6C9BC"}
                        >
                          {edge.relation}
                        </text>
                      </g>
                    );
                  })}

                  {/* Nodes */}
                  {Array.from(graphLayout.entries()).map(([id, node]) => {
                    const isActive = selectedGraphNode === id;
                    const strokeColor =
                      node.group === "item"
                        ? "#6EE7B7"
                        : node.group === "location"
                          ? "#E9C66B"
                          : "#93C5FD";

                    return (
                      <g
                        key={id}
                        role="button"
                        tabIndex={0}
                        onClick={() =>
                          setSelectedGraphNode((prev) => (prev === id ? null : id))
                        }
                        onKeyDown={(e) => {
                          if (e.key === "Enter" || e.key === " ") {
                            e.preventDefault();
                            setSelectedGraphNode((prev) => (prev === id ? null : id));
                          }
                        }}
                        className="cursor-pointer outline-none"
                      >
                        <rect
                          x={node.x - 64}
                          y={node.y - 16}
                          width="128"
                          height="32"
                          rx={node.group === "user" ? 14 : 5}
                          fill="var(--bg-ink-card)"
                          stroke={strokeColor}
                          strokeWidth={isActive ? 2.2 : 1.2}
                        />
                        <text
                          x={node.x}
                          y={node.y + 4}
                          textAnchor="middle"
                          fontFamily="var(--font-mono)"
                          fontSize="9.5"
                          fill="#F4F5F0"
                        >
                          {node.label.length > 18
                            ? `${node.label.slice(0, 17)}…`
                            : node.label}
                        </text>
                      </g>
                    );
                  })}
                </svg>
              </div>

              <div className="border-t border-[var(--border-ink)] bg-[var(--bg-ink-card)] px-4 py-2.5 font-mono-data text-[11px] text-[var(--text-on-ink-muted)]">
                {selectedGraphNode
                  ? `Cypher fokus: MATCH (n {id: "${selectedGraphNode}"})-[r]-(m) RETURN n, r, m;`
                  : "Klik simpul untuk menyorot relasi (u:User)-[:MELAPORKAN]->(i:Item)-[:DITEMUKAN_DI]->(l:Location)."}
              </div>
            </div>
          )}

          {/* VIEW D: CINCIN CONSISTENT HASHING INTERAKTIF */}
          {polyglotView === "ring" && (
            <div className="overflow-hidden rounded-[var(--radius-card)] border border-[var(--border-ink)] bg-[var(--bg-ink-slab)] text-[var(--text-on-ink)]">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-ink)] bg-[var(--bg-ink-card)] px-4 py-2.5">
                <div>
                  <span className="font-mono-data text-[11px] font-semibold uppercase text-[var(--brand-accent-bright)]">
                    {COPY.labs.bab812.nosql.hashingHeading} ({ringNodes.length} NODE)
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <Button
                    variant="secondary"
                    size="sm"
                    disabled={ringNodes.length >= 7}
                    leftIcon={<Plus className="h-3.5 w-3.5" />}
                    onClick={handleAddNode}
                  >
                    Tambah Node
                  </Button>
                  <Button
                    variant="secondary"
                    size="sm"
                    disabled={ringNodes.length <= 2}
                    leftIcon={<Minus className="h-3.5 w-3.5" />}
                    onClick={handleRemoveNode}
                  >
                    Hapus Node
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={handleResetRing}
                    className="text-[var(--text-on-ink-muted)] hover:text-[var(--text-on-ink)]"
                  >
                    Reset
                  </Button>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 p-4 md:grid-cols-12">
                <div className="flex items-center justify-center md:col-span-6">
                  <svg
                    viewBox="0 0 300 300"
                    role="img"
                    aria-label="Cincin Consistent Hashing 0 sampai 359 derajat"
                    className="h-auto w-full max-w-[280px] select-none"
                  >
                    <circle
                      cx="150"
                      cy="150"
                      r="102"
                      fill="none"
                      stroke="var(--border-ink)"
                      strokeWidth="2"
                      strokeDasharray="4 4"
                    />
                    <text
                      x="150"
                      y="146"
                      textAnchor="middle"
                      fontFamily="var(--font-mono)"
                      fontSize="11"
                      fontWeight="700"
                      fill="#F4F5F0"
                    >
                      0° — 359°
                    </text>
                    <text
                      x="150"
                      y="163"
                      textAnchor="middle"
                      fontFamily="var(--font-mono)"
                      fontSize="9.5"
                      fill="#B6C9BC"
                    >
                      {ringData.movedCount} kunci berpindah
                    </text>

                    {/* Kunci barang pada cincin */}
                    {ringData.keys.map((k) => {
                      const pt = polarToCartesian(150, 150, 82, k.angle);
                      return (
                        <g key={k.key}>
                          <circle
                            cx={pt.x}
                            cy={pt.y}
                            r="5"
                            fill={k.moved ? "#E9C66B" : "#6EE7B7"}
                            stroke="#141C16"
                            strokeWidth="1.2"
                          />
                        </g>
                      );
                    })}

                    {/* Node server pada cincin */}
                    {ringData.sortedNodes.map((n) => {
                      const pt = polarToCartesian(150, 150, 102, n.angle);
                      const lbl = polarToCartesian(150, 150, 128, n.angle);
                      return (
                        <g key={n.name}>
                          <rect
                            x={pt.x - 6}
                            y={pt.y - 6}
                            width="12"
                            height="12"
                            rx="2"
                            fill="#D4A73C"
                            stroke="#141C16"
                            strokeWidth="1.5"
                          />
                          <text
                            x={lbl.x}
                            y={lbl.y + 3}
                            textAnchor="middle"
                            fontFamily="var(--font-mono)"
                            fontSize="8.5"
                            fill="#F4F5F0"
                          >
                            {n.name.replace("node-", "")}
                          </text>
                        </g>
                      );
                    })}
                  </svg>
                </div>

                <div className="space-y-2 md:col-span-6">
                  <p className="font-mono-data text-[10.5px] uppercase text-[var(--text-on-ink-muted)]">
                    Pemetaan Kunci Searah Jarum Jam (Clockwise)
                  </p>
                  <ul
                    data-lenis-prevent
                    className="max-h-[220px] space-y-1.5 overflow-y-auto font-mono-data text-[11px]"
                  >
                    {ringData.keys.map((k) => (
                      <li
                        key={k.key}
                        className={[
                          "flex items-center justify-between gap-2 rounded-[4px] border px-2.5 py-1.5",
                          k.moved
                            ? "border-[#E9C66B] bg-[#E9C66B]/15 text-[#F4F5F0]"
                            : "border-[var(--border-ink)] bg-[var(--bg-ink-card)] text-[var(--text-on-ink)]",
                        ].join(" ")}
                      >
                        <span>
                          {k.key} ({k.angle}°)
                        </span>
                        <span className="text-[#6EE7B7]">
                          → {k.owner}
                          {k.moved ? " [PINDAH]" : ""}
                        </span>
                      </li>
                    ))}
                  </ul>
                  <p className="text-[11.5px] text-[var(--text-on-ink-muted)]">
                    Bandingkan dengan modulo <code className="font-mono-data">hash % N</code> yang
                    memindahkan mayoritas kunci saat N berubah; Consistent Hashing hanya memindahkan
                    kunci pada busur tetangga.
                  </p>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Dek Kanan: Pemilih Sampel Barang Nyata dari DB (4 kolom) */}
        <aside
          aria-label="Pemilih Sampel Barang Polyglot"
          className="flex flex-col rounded-[var(--radius-card)] border border-[var(--border-hairline)] bg-[var(--bg-surface)] xl:col-span-4"
        >
          <div className="flex items-center justify-between border-b border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-4 py-3">
            <div>
              <h3 className="font-body text-[14px] font-semibold text-[var(--text-primary)]">
                Sampel Data Sumber ({data.totalSourceItems} total)
              </h3>
              <p className="text-[12px] text-[var(--text-secondary)]">
                Pilih satu barang untuk memfokuskan transformasi 4 model.
              </p>
            </div>
            {loadingItem && (
              <RefreshCw className="h-4 w-4 animate-spin text-[var(--brand-primary)]" />
            )}
          </div>

          <div
            data-lenis-prevent
            className="max-h-[420px] divide-y divide-[var(--border-hairline)] overflow-y-auto"
          >
            {(data.sampleItems ?? []).map((item) => {
              const isSelected = data.selectedItemId === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onSelectItemId(item.id)}
                  className={[
                    "flex w-full items-start justify-between gap-2 px-4 py-3 text-left transition-colors duration-150 cursor-pointer",
                    isSelected
                      ? "bg-[var(--brand-primary-soft)]/70"
                      : "hover:bg-[var(--bg-subtle)]/70",
                  ].join(" ")}
                >
                  <div className="min-w-0">
                    <p className="font-mono-data text-[11px] text-[var(--brand-primary)]">
                      findit:item:{item.id} · {item.kodeGedung}
                    </p>
                    <p className="mt-0.5 truncate text-[13px] font-medium text-[var(--text-primary)]">
                      {item.namaBarang}
                    </p>
                    <p className="text-[11.5px] text-[var(--text-muted)]">
                      {item.kategori}
                    </p>
                  </div>
                  <StatusLabel status={item.status} appearance="framed" />
                </button>
              );
            })}
          </div>
        </aside>
      </section>

      {/* ====================================================================
       * 2. SIMULATOR MAPREDUCE (MAP → SHUFFLE & SORT → REDUCE)
       * ==================================================================== */}
      <section
        aria-label="Simulator MapReduce Agregasi Laporan"
        className="rounded-[var(--radius-card)] border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-4 sm:p-5 space-y-4"
      >
        <div className="flex flex-col gap-3 border-b border-[var(--border-hairline)] pb-4 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <h2 className="font-body text-[15.5px] font-semibold text-[var(--text-primary)]">
              {COPY.labs.bab812.nosql.mapReduceHeading}
            </h2>
            <p className="mt-0.5 prose-measure text-[12.5px] text-[var(--text-secondary)]">
              {COPY.labs.bab812.nosql.mapReduceExplanation}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <SegmentedTabs<"location" | "category">
              size="sm"
              layoutId="bab812-mr-group"
              ariaLabel="Kunci agregasi MapReduce"
              value={mrGroup}
              onChange={setMrGroup}
              options={[
                { value: "location", label: "Per Gedung" },
                { value: "category", label: "Per Kategori" },
              ]}
            />
            <SegmentedTabs<MapReduceStage>
              size="sm"
              layoutId="bab812-mr-stage"
              ariaLabel="Tahap pipeline MapReduce"
              value={mrStage}
              onChange={setMrStage}
              options={[
                { value: "MAP", label: "01 Map" },
                { value: "SHUFFLE", label: "02 Shuffle & Sort" },
                { value: "REDUCE", label: "03 Reduce" },
              ]}
            />
          </div>
        </div>

        {/* Visualisasi Tahap Map / Shuffle / Reduce */}
        {mrStage === "MAP" && (
          <div className="space-y-2.5">
            <p className="font-mono-data text-[11.5px] text-[var(--text-muted)]">
              map(item) → emit(kunci, 1) · Menampilkan sampel 24 pasangan kunci-nilai dari{" "}
              {data.totalSourceItems} laporan nyata:
            </p>
            <div
              data-lenis-prevent
              className="grid max-h-[220px] grid-cols-1 gap-2 overflow-y-auto sm:grid-cols-2 lg:grid-cols-4"
            >
              {activeMapReduce
                .flatMap((row) =>
                  row.mappedCounts.slice(0, 4).map((_, i) => ({
                    id: `${row.key}-${i}`,
                    key: row.key,
                  })),
                )
                .slice(0, 24)
                .map((pair) => (
                  <div
                    key={pair.id}
                    className="rounded-[4px] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-2.5 py-1.5 font-mono-data text-[11px] text-[var(--text-primary)]"
                  >
                    (<span className="text-[var(--brand-primary)]">&quot;{pair.key}&quot;</span>, 1)
                  </div>
                ))}
            </div>
          </div>
        )}

        {mrStage === "SHUFFLE" && (
          <div className="space-y-2.5">
            <p className="font-mono-data text-[11.5px] text-[var(--text-muted)]">
              shuffle_and_sort() → mengelompokkan seluruh vektor nilai [1, 1, ...] pada kunci identik:
            </p>
            <div
              data-lenis-prevent
              className="max-h-[260px] space-y-2 overflow-y-auto"
            >
              {activeMapReduce.map((row) => {
                const previewOnes = row.mappedCounts
                  .slice(0, 12)
                  .join(", ");
                const remaining = Math.max(0, row.mappedCounts.length - 12);
                return (
                  <div
                    key={row.key}
                    className="flex flex-col gap-1 rounded-[4px] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-2 font-mono-data text-[11.5px] sm:flex-row sm:items-center sm:justify-between"
                  >
                    <span className="font-semibold text-[var(--brand-primary)]">
                      &quot;{row.key}&quot;
                    </span>
                    <span className="text-[var(--text-secondary)]">
                      [{previewOnes}
                      {remaining > 0 ? `, ... +${remaining} lagi` : ""}]
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {mrStage === "REDUCE" && (
          <div className="space-y-2.5">
            <p className="font-mono-data text-[11.5px] text-[var(--text-muted)]">
              reduce(kunci, daftar_nilai) → sum(daftar_nilai) · Agregasi dari seluruh{" "}
              {data.totalSourceItems} barang:
            </p>
            <div className="space-y-2.5">
              {activeMapReduce.map((row) => {
                const ratio = Math.max(0.04, row.reducedTotal / maxMrTotal);
                return (
                  <div key={row.key} className="space-y-1">
                    <div className="flex items-baseline justify-between text-[12.5px]">
                      <span className="font-medium text-[var(--text-primary)]">{row.key}</span>
                      <span className="font-mono-data text-[12px] font-semibold text-[var(--brand-primary)]">
                        {row.reducedTotal} kasus
                      </span>
                    </div>
                    <div className="h-4 w-full overflow-hidden rounded-[4px] border border-[var(--border-hairline)] bg-[var(--bg-subtle)]">
                      <motion.div
                        initial={{ scaleX: reducedMotion ? ratio : 0 }}
                        animate={{ scaleX: ratio }}
                        transition={{
                          duration: reducedMotion ? 0.08 : DURATION_OPERATE * 1.4,
                          ease: EASE_DECEL,
                        }}
                        style={{ transformOrigin: "left center" }}
                        className="h-full w-full bg-[var(--brand-primary)]"
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
