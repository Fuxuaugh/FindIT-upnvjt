import { useMemo, useRef, useState } from "react";
import gsap from "gsap";
import { useGSAP } from "@gsap/react";
import { RotateCw } from "lucide-react";
import type { ExplainPlanNode } from "../../../../shared/types";
import { GSAP_EASE_OPERATE } from "../../../motion/presets";

if (typeof window !== "undefined") {
  gsap.registerPlugin(useGSAP);
}

interface PositionedNode {
  id: string;
  node: ExplainPlanNode;
  depth: number;
  x: number; // center X
  y: number; // top Y
  parentId: string | null;
}

interface TreeEdge {
  id: string;
  from: PositionedNode; // child (source of tuples)
  to: PositionedNode; // parent (consumer)
}

const NODE_W = 216;
const NODE_H = 84;
const H_GAP = 28;
const V_GAP = 48;
const PAD_X = 28;
const PAD_Y = 24;

function computeTreeLayout(root: ExplainPlanNode): {
  nodes: PositionedNode[];
  edges: TreeEdge[];
  width: number;
  height: number;
  maxDepth: number;
} {
  let leafCounter = 0;
  let idCounter = 0;
  let maxDepth = 0;

  interface TempNode {
    id: string;
    node: ExplainPlanNode;
    depth: number;
    gridX: number;
    parentId: string | null;
    children: TempNode[];
  }

  function build(node: ExplainPlanNode, depth: number, parentId: string | null): TempNode {
    const id = `qnode-${idCounter++}`;
    if (depth > maxDepth) maxDepth = depth;
    const rawChildren = node.plans ?? [];
    if (rawChildren.length === 0) {
      const gx = leafCounter++;
      return { id, node, depth, gridX: gx, parentId, children: [] };
    }
    const children = rawChildren.map((child) => build(child, depth + 1, id));
    const avgX = children.reduce((acc, c) => acc + c.gridX, 0) / children.length;
    return { id, node, depth, gridX: avgX, parentId, children };
  }

  const rootTemp = build(root, 0, null);
  const totalSlots = Math.max(1, leafCounter);
  const slotW = NODE_W + H_GAP;
  const contentW = totalSlots * NODE_W + Math.max(0, totalSlots - 1) * H_GAP;
  const width = Math.max(520, contentW + PAD_X * 2);
  const offsetX = (width - contentW) / 2;

  const nodes: PositionedNode[] = [];
  const edges: TreeEdge[] = [];
  const byId = new Map<string, PositionedNode>();

  function flatten(t: TempNode) {
    const x = offsetX + t.gridX * slotW + NODE_W / 2;
    const y = PAD_Y + t.depth * (NODE_H + V_GAP);
    const placed: PositionedNode = {
      id: t.id,
      node: t.node,
      depth: t.depth,
      x,
      y,
      parentId: t.parentId,
    };
    nodes.push(placed);
    byId.set(placed.id, placed);
    for (const c of t.children) {
      flatten(c);
    }
  }

  flatten(rootTemp);

  for (const n of nodes) {
    if (n.parentId) {
      const parent = byId.get(n.parentId);
      if (parent) {
        edges.push({ id: `${n.id}->${parent.id}`, from: n, to: parent });
      }
    }
  }

  const height = PAD_Y * 2 + (maxDepth + 1) * NODE_H + maxDepth * V_GAP;
  return { nodes, edges, width, height, maxDepth };
}

function classifyNodeTone(nodeType: string): {
  stroke: string;
  badgeFill: string;
  badgeText: string;
  tag: string;
} {
  const lower = nodeType.toLowerCase();
  if (lower.includes("index") || lower.includes("bitmap")) {
    return {
      stroke: "var(--status-returned)",
      badgeFill: "var(--status-returned-bg)",
      badgeText: "var(--status-returned)",
      tag: "INDEX",
    };
  }
  if (lower.includes("seq scan")) {
    return {
      stroke: "var(--status-lost)",
      badgeFill: "var(--status-lost-bg)",
      badgeText: "var(--status-lost)",
      tag: "SEQ SCAN",
    };
  }
  if (lower.includes("join") || lower.includes("nested loop")) {
    return {
      stroke: "var(--brand-accent)",
      badgeFill: "var(--brand-accent-soft)",
      badgeText: "var(--brand-accent-text)",
      tag: "JOIN",
    };
  }
  return {
    stroke: "var(--status-info)",
    badgeFill: "var(--status-info-bg)",
    badgeText: "var(--status-info)",
    tag: "OPERATOR",
  };
}

function truncateText(str: string, max: number): string {
  if (str.length <= max) return str;
  return `${str.slice(0, max - 1)}…`;
}

export interface QueryTreeSvgProps {
  planTree: ExplainPlanNode;
  planKey: string;
  caption: string;
}

export function QueryTreeSvg({ planTree, planKey, caption }: QueryTreeSvgProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [replayCount, setReplayCount] = useState(0);
  const [selectedId, setSelectedId] = useState<string>("qnode-0");

  const layout = useMemo(() => computeTreeLayout(planTree), [planTree]);

  const selectedNode = useMemo(() => {
    return layout.nodes.find((n) => n.id === selectedId) ?? layout.nodes[0];
  }, [layout.nodes, selectedId]);

  // Koreografi GSAP bottom-up (leaf -> parent -> root) sesuai urutan eksekusi PostgreSQL
  useGSAP(
    () => {
      const rootEl = containerRef.current;
      if (!rootEl) return;

      const mm = gsap.matchMedia();
      mm.add("(prefers-reduced-motion: no-preference)", () => {
        const tl = gsap.timeline({ defaults: { ease: GSAP_EASE_OPERATE } });

        // Mulai dari kedalaman terdalam (daun / scan) naik ke root
        for (let depth = layout.maxDepth; depth >= 0; depth--) {
          const depthNodes = rootEl.querySelectorAll(`[data-qt-node-depth="${depth}"]`);
          const depthEdges = rootEl.querySelectorAll(`[data-qt-edge-from-depth="${depth}"]`);

          if (depthNodes.length > 0) {
            tl.fromTo(
              depthNodes,
              { opacity: 0.45, y: 8 },
              { opacity: 1, y: 0, duration: 0.28, stagger: 0.05 },
              depth === layout.maxDepth ? 0 : ">-0.12",
            );
          }

          if (depthEdges.length > 0) {
            depthEdges.forEach((edgeEl) => {
              const path = edgeEl as SVGPathElement;
              const len = typeof path.getTotalLength === "function" ? path.getTotalLength() : 140;
              gsap.set(path, { strokeDasharray: len, strokeDashoffset: len });
            });
            tl.to(
              depthEdges,
              { strokeDashoffset: 0, duration: 0.3, stagger: 0.04 },
              ">-0.14",
            );
          }
        }
      });

      mm.add("(prefers-reduced-motion: reduce)", () => {
        gsap.set(rootEl.querySelectorAll("[data-qt-node-depth]"), {
          opacity: 1,
          y: 0,
        });
        gsap.set(rootEl.querySelectorAll("[data-qt-edge-from-depth]"), {
          strokeDasharray: "none",
          strokeDashoffset: 0,
        });
      });

      return () => mm.revert();
    },
    { scope: containerRef, dependencies: [planKey, replayCount, layout.maxDepth] },
  );

  return (
    <div
      ref={containerRef}
      className="overflow-hidden rounded-[var(--radius-card)] border border-[var(--border-hairline)] bg-[var(--bg-surface)]"
    >
      {/* Bar Header Kanvas Query Tree */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-4 py-2.5">
        <div className="min-w-0">
          <span className="font-body text-[13px] font-semibold text-[var(--text-primary)]">
            Visualisasi Pohon Query (Query Tree)
          </span>
          <span className="ml-2 font-mono-data text-[11px] text-[var(--text-muted)]">
            {caption}
          </span>
        </div>

        <button
          type="button"
          onClick={() => setReplayCount((c) => c + 1)}
          className="inline-flex h-7 items-center gap-1.5 rounded-[4px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2.5 font-mono-data text-[11px] font-medium text-[var(--text-secondary)] hover:border-[var(--border-strong)] hover:text-[var(--text-primary)] cursor-pointer transition-colors"
        >
          <RotateCw className="h-3 w-3" aria-hidden="true" />
          <span>Putar Alur Eksekusi</span>
        </button>
      </div>

      {/* Kanvas SVG dengan latar garis surveyor halus */}
      <div
        data-lenis-prevent
        className="bg-surveyor-grid overflow-x-auto px-2 py-4"
      >
        <svg
          width={layout.width}
          height={layout.height}
          viewBox={`0 0 ${layout.width} ${layout.height}`}
          role="img"
          aria-label={`Diagram pohon rencana eksekusi PostgreSQL: ${caption}`}
          className="mx-auto block max-w-none"
        >
          <defs>
            <marker
              id={`qt-arrow-${planKey}`}
              viewBox="0 0 10 10"
              refX="8"
              refY="5"
              markerWidth="6"
              markerHeight="6"
              orient="auto"
            >
              <path d="M 0 1.5 L 8.5 5 L 0 8.5 z" fill="var(--brand-primary)" />
            </marker>
          </defs>

          {/* Jalur Aliran Tuple (Child -> Parent) */}
          {layout.edges.map((edge) => {
            const startX = edge.from.x;
            const startY = edge.from.y;
            const endX = edge.to.x;
            const endY = edge.to.y + NODE_H;
            const midY = (startY + endY) / 2;
            const d = `M ${startX} ${startY} C ${startX} ${midY}, ${endX} ${midY}, ${endX} ${endY + 4}`;

            return (
              <g key={edge.id}>
                <path
                  d={d}
                  fill="none"
                  stroke="var(--border-hairline)"
                  strokeWidth="1.5"
                />
                <path
                  data-qt-edge-from-depth={edge.from.depth}
                  d={d}
                  fill="none"
                  stroke="var(--brand-primary)"
                  strokeWidth="2"
                  markerEnd={`url(#qt-arrow-${planKey})`}
                />
              </g>
            );
          })}

          {/* Node Operator Rencana Eksekusi */}
          {layout.nodes.map((item) => {
            const tone = classifyNodeTone(item.node.nodeType);
            const left = item.x - NODE_W / 2;
            const top = item.y;
            const isSelected = selectedNode?.id === item.id;
            const targetLabel = item.node.indexName
              ? item.node.indexName
              : item.node.relationName
                ? `public.${item.node.relationName}`
                : item.node.joinType
                  ? `${item.node.joinType} Join`
                  : "In-Memory Operator";

            return (
              <g
                key={item.id}
                data-qt-node-depth={item.depth}
                onClick={() => setSelectedId(item.id)}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    setSelectedId(item.id);
                  }
                }}
                aria-label={`${item.node.nodeType} pada ${targetLabel}`}
                style={{ cursor: "pointer" }}
              >
                <rect
                  x={left}
                  y={top}
                  width={NODE_W}
                  height={NODE_H}
                  rx="6"
                  fill="var(--bg-surface)"
                  stroke={isSelected ? "var(--brand-primary)" : tone.stroke}
                  strokeWidth={isSelected ? "2.2" : "1.4"}
                />

                {/* Baris atas: Tipe Node + Tag */}
                <text
                  x={left + 12}
                  y={top + 22}
                  fill="var(--text-primary)"
                  fontSize="12.5"
                  fontWeight="600"
                  fontFamily="var(--font-body)"
                >
                  {truncateText(item.node.nodeType, 18)}
                </text>

                <rect
                  x={left + NODE_W - 64}
                  y={top + 9}
                  width="54"
                  height="17"
                  rx="3"
                  fill={tone.badgeFill}
                />
                <text
                  x={left + NODE_W - 37}
                  y={top + 20.5}
                  textAnchor="middle"
                  fill={tone.badgeText}
                  fontSize="8.5"
                  fontWeight="700"
                  fontFamily="var(--font-mono)"
                >
                  {tone.tag}
                </text>

                {/* Relasi / Indeks */}
                <text
                  x={left + 12}
                  y={top + 41}
                  fill="var(--text-secondary)"
                  fontSize="10.5"
                  fontFamily="var(--font-mono)"
                >
                  {truncateText(targetLabel, 28)}
                </text>

                {/* Garis pemisah tipis */}
                <line
                  x1={left + 10}
                  y1={top + 52}
                  x2={left + NODE_W - 10}
                  y2={top + 52}
                  stroke="var(--border-hairline)"
                  strokeWidth="1"
                />

                {/* Metrik biaya & baris */}
                <text
                  x={left + 12}
                  y={top + 70}
                  fill="var(--text-muted)"
                  fontSize="10"
                  fontFamily="var(--font-mono)"
                >
                  cost {item.node.totalCost.toFixed(2)} · {item.node.actualTotalTimeMs.toFixed(2)}ms
                </text>
                <text
                  x={left + NODE_W - 12}
                  y={top + 70}
                  textAnchor="end"
                  fill="var(--brand-primary)"
                  fontSize="10"
                  fontWeight="600"
                  fontFamily="var(--font-mono)"
                >
                  {item.node.actualRows}r · {item.node.sharedHitBlocks}b
                </text>
              </g>
            );
          })}
        </svg>
      </div>

      {/* Inspektor Node Terpilih */}
      {selectedNode && (
        <div className="border-t border-[var(--border-hairline)] bg-[var(--bg-subtle)]/75 px-4 py-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-mono-data text-[11px] font-semibold uppercase tracking-[0.06em] text-[var(--text-muted)]">
                Inspeksi Node:
              </span>
              <span className="font-body text-[13px] font-semibold text-[var(--text-primary)]">
                {selectedNode.node.nodeType}
              </span>
              {selectedNode.node.indexName && (
                <span className="font-mono-data text-[11.5px] text-[var(--status-returned)]">
                  via {selectedNode.node.indexName}
                </span>
              )}
              {selectedNode.node.relationName && (
                <span className="font-mono-data text-[11.5px] text-[var(--text-secondary)]">
                  on {selectedNode.node.relationName}
                </span>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-3 font-mono-data text-[11.5px] text-[var(--text-secondary)]">
              <span>
                Cost: <strong className="text-[var(--text-primary)]">{selectedNode.node.startupCost}..{selectedNode.node.totalCost}</strong>
              </span>
              <span>
                Rows: <strong className="text-[var(--text-primary)]">{selectedNode.node.actualRows}</strong> (plan {selectedNode.node.planRows})
              </span>
              <span>
                Buffer Hit: <strong className="text-[var(--text-primary)]">{selectedNode.node.sharedHitBlocks}</strong>
              </span>
            </div>
          </div>

          {(selectedNode.node.indexCond ||
            selectedNode.node.filter ||
            selectedNode.node.hashCond) && (
            <div className="mt-2 rounded-[4px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 py-1.5 font-mono-data text-[11.5px] text-[var(--text-primary)]">
              {selectedNode.node.indexCond && (
                <div>Index Cond: {selectedNode.node.indexCond}</div>
              )}
              {selectedNode.node.hashCond && (
                <div>Hash Cond: {selectedNode.node.hashCond}</div>
              )}
              {selectedNode.node.filter && (
                <div>Filter: {selectedNode.node.filter}</div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
