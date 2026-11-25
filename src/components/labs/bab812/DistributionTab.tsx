import { useMemo, useRef, useState } from "react";
import { useGSAP } from "@gsap/react";
import gsap from "gsap";
import {
  CheckCircle2,
  Cpu,
  HardDrive,
  Play,
  RotateCcw,
  ShieldAlert,
  XCircle,
} from "lucide-react";
import type { LabDistributionResponse } from "../../../../shared/types";
import { COPY } from "../../../content/copy";
import {
  GSAP_EASE_DECEL,
  GSAP_EASE_OPERATE,
  usePrefersReducedMotion,
} from "../../../motion/presets";
import { Button } from "../../ui/Button";
import { StatusLabel } from "../../ui/StatusLabel";

export interface DistributionTabProps {
  data: LabDistributionResponse;
}

type TwoPcOutcome = "IDLE" | "RUNNING" | "COMMITTED" | "ABORTED";

interface TwoPcLogEntry {
  phase: string;
  actor: string;
  message: string;
  tone: "info" | "ok" | "abort";
}

export function DistributionTab({ data }: DistributionTabProps) {
  const reducedMotion = usePrefersReducedMotion();
  const twoPcRef = useRef<HTMLDivElement>(null);

  // Selected shard untuk inspeksi sampel data nyata
  const [selectedShardId, setSelectedShardId] = useState<string>(
    () => data.fragments[0]?.shardId ?? "SHARD-FIK",
  );

  // Kalkulator Quorum (N, R, W)
  const [quorumN, setQuorumN] = useState<number>(5);
  const [quorumR, setQuorumR] = useState<number>(3);
  const [quorumW, setQuorumW] = useState<number>(3);

  // Kalkulator Hukum Amdahl
  const [serialFraction, setSerialFraction] = useState<number>(0.15);
  const [processorsP, setProcessorsP] = useState<number>(8);

  // Simulator Two-Phase Commit (2PC)
  const [twoPcOutcome, setTwoPcOutcome] = useState<TwoPcOutcome>("IDLE");
  const [twoPcRunId, setTwoPcRunId] = useState<number>(0);
  const [twoPcMode, setTwoPcMode] = useState<"COMMIT" | "ABORT">("COMMIT");
  const [twoPcLogs, setTwoPcLogs] = useState<TwoPcLogEntry[]>([]);
  const [shardAState, setShardAState] = useState<string>("READY");
  const [shardBState, setShardBState] = useState<string>("READY");
  const [coordState, setCoordState] = useState<string>("STANDBY");

  const selectedFragment = useMemo(
    () =>
      data.fragments.find((f) => f.shardId === selectedShardId) ??
      data.fragments[0] ??
      null,
    [data.fragments, selectedShardId],
  );

  // Dua shard nyata untuk skenario 2PC lintas gedung
  const shardA = data.fragments[0]?.shardId ?? "SHARD-FIK";
  const shardB = data.fragments[1]?.shardId ?? "SHARD-PUSAT";

  // Validasi Quorum
  const readWriteConsistent = quorumR + quorumW > quorumN;
  const writeExclusive = quorumW > quorumN / 2;
  const overlapCount = Math.max(0, quorumR + quorumW - quorumN);

  // Perhitungan Hukum Amdahl
  const amdahlSpeedup = 1 / (serialFraction + (1 - serialFraction) / processorsP);
  const amdahlMaxSpeedup = 1 / serialFraction;
  const amdahlEfficiencyPct = (amdahlSpeedup / processorsP) * 100;

  const amdahlCurvePoints = useMemo(() => {
    const pts: Array<{ p: number; s: number }> = [];
    for (let p = 1; p <= 32; p++) {
      pts.push({ p, s: 1 / (serialFraction + (1 - serialFraction) / p) });
    }
    return pts;
  }, [serialFraction]);

  const handleNChange = (nextN: number) => {
    setQuorumN(nextN);
    setQuorumR((prev) => Math.min(prev, nextN));
    setQuorumW((prev) => Math.min(prev, nextN));
  };

  const triggerTwoPc = (mode: "COMMIT" | "ABORT") => {
    setTwoPcMode(mode);
    setTwoPcOutcome("RUNNING");
    setCoordState("PHASE 1 · PREPARE");
    setShardAState("PREPARING");
    setShardBState("PREPARING");
    setTwoPcLogs([
      {
        phase: "PHASE 1",
        actor: "COORDINATOR",
        message: `Mengirim PREPARE(tx_claim_lintas_gedung) ke ${shardA} dan ${shardB}.`,
        tone: "info",
      },
    ]);
    setTwoPcRunId((id) => id + 1);
  };

  const resetTwoPc = () => {
    setTwoPcOutcome("IDLE");
    setCoordState("STANDBY");
    setShardAState("READY");
    setShardBState("READY");
    setTwoPcLogs([]);
    setTwoPcRunId(0);
  };

  useGSAP(
    () => {
      if (twoPcRunId <= 0) return;

      const isCommit = twoPcMode === "COMMIT";
      const finishLogs: TwoPcLogEntry[] = isCommit
        ? [
            {
              phase: "PHASE 1",
              actor: "COORDINATOR",
              message: `PREPARE dikirim ke ${shardA} (asal barang) & ${shardB} (verifikator).`,
              tone: "info",
            },
            {
              phase: "VOTE",
              actor: `${shardA} & ${shardB}`,
              message: "Kedua shard mengunci baris, menulis log PREPARE, dan membalas VOTE_COMMIT.",
              tone: "ok",
            },
            {
              phase: "DECISION",
              actor: "COORDINATOR",
              message: "Seluruh suara COMMIT diterima -> menulis GLOBAL_COMMIT ke WAL Koordinator.",
              tone: "ok",
            },
            {
              phase: "PHASE 2",
              actor: `${shardA} & ${shardB}`,
              message: "Status barang berubah RETURNED & klaim APPROVED secara atomik -> ACK_COMMIT.",
              tone: "ok",
            },
          ]
        : [
            {
              phase: "PHASE 1",
              actor: "COORDINATOR",
              message: `PREPARE dikirim ke ${shardA} (asal barang) & ${shardB} (verifikator).`,
              tone: "info",
            },
            {
              phase: "VOTE",
              actor: shardA,
              message: `${shardA} siap mengunci baris barang -> membalas VOTE_COMMIT.`,
              tone: "ok",
            },
            {
              phase: "VOTE",
              actor: shardB,
              message: `${shardB} gagal mengunci / timeout koneksi -> membalas VOTE_ABORT!`,
              tone: "abort",
            },
            {
              phase: "PHASE 2",
              actor: "COORDINATOR",
              message: `Satu VOTE_ABORT memicu GLOBAL_ABORT ke semua shard -> ${shardA} & ${shardB} ROLLBACK penuh.`,
              tone: "abort",
            },
          ];

      if (reducedMotion) {
        setCoordState(isCommit ? "GLOBAL_COMMIT" : "GLOBAL_ABORT");
        setShardAState(isCommit ? "COMMITTED" : "ROLLED BACK");
        setShardBState(isCommit ? "COMMITTED" : "ABORTED / ROLLBACK");
        setTwoPcOutcome(isCommit ? "COMMITTED" : "ABORTED");
        setTwoPcLogs(finishLogs);
        return;
      }

      const tl = gsap.timeline();
      tl.set(".twopc-pkt", { opacity: 0 });

      // 1. PREPARE: Coordinator (340, 66) -> Shard A (130, 214) & Shard B (550, 214)
      tl.fromTo(
        "#pkt-prep-a",
        { attr: { cx: 340, cy: 84 }, opacity: 0 },
        { attr: { cx: 145, cy: 205 }, opacity: 1, duration: 0.52, ease: GSAP_EASE_OPERATE },
        0,
      );
      tl.fromTo(
        "#pkt-prep-b",
        { attr: { cx: 340, cy: 84 }, opacity: 0 },
        { attr: { cx: 535, cy: 205 }, opacity: 1, duration: 0.52, ease: GSAP_EASE_OPERATE },
        0.06,
      );
      tl.to(["#pkt-prep-a", "#pkt-prep-b"], { opacity: 0, duration: 0.14 }, 0.54);

      tl.call(
        () => {
          setShardAState("VOTE_COMMIT");
          setShardBState(isCommit ? "VOTE_COMMIT" : "VOTE_ABORT");
          setTwoPcLogs(finishLogs.slice(0, isCommit ? 2 : 3));
        },
        undefined,
        0.62,
      );

      // 2. VOTE: Shards -> Coordinator
      tl.fromTo(
        "#pkt-vote-a",
        { attr: { cx: 145, cy: 205 }, opacity: 0 },
        { attr: { cx: 325, cy: 86 }, opacity: 1, duration: 0.52, ease: GSAP_EASE_OPERATE },
        0.72,
      );
      tl.fromTo(
        "#pkt-vote-b",
        { attr: { cx: 535, cy: 205 }, opacity: 0 },
        { attr: { cx: 355, cy: 86 }, opacity: 1, duration: 0.52, ease: GSAP_EASE_OPERATE },
        0.78,
      );
      tl.to(["#pkt-vote-a", "#pkt-vote-b"], { opacity: 0, duration: 0.14 }, 1.28);

      tl.call(
        () => {
          setCoordState(isCommit ? "GLOBAL_COMMIT" : "GLOBAL_ABORT");
          setTwoPcLogs(finishLogs.slice(0, 3));
        },
        undefined,
        1.34,
      );

      // 3. GLOBAL DECISION: Coordinator -> Shards
      tl.fromTo(
        "#pkt-dec-a",
        { attr: { cx: 340, cy: 84 }, opacity: 0 },
        { attr: { cx: 145, cy: 205 }, opacity: 1, duration: 0.52, ease: GSAP_EASE_DECEL },
        1.45,
      );
      tl.fromTo(
        "#pkt-dec-b",
        { attr: { cx: 340, cy: 84 }, opacity: 0 },
        { attr: { cx: 535, cy: 205 }, opacity: 1, duration: 0.52, ease: GSAP_EASE_DECEL },
        1.5,
      );
      tl.to(["#pkt-dec-a", "#pkt-dec-b"], { opacity: 0, duration: 0.16 }, 2.02);

      tl.call(
        () => {
          setShardAState(isCommit ? "COMMITTED" : "ROLLED BACK");
          setShardBState(isCommit ? "COMMITTED" : "ROLLED BACK");
          setTwoPcOutcome(isCommit ? "COMMITTED" : "ABORTED");
          setTwoPcLogs(finishLogs);
        },
        undefined,
        2.06,
      );
    },
    { scope: twoPcRef, dependencies: [twoPcRunId, twoPcMode, reducedMotion] },
  );

  // Konversi kurva Amdahl ke path SVG (viewBox 360 x 140)
  const amdahlPath = useMemo(() => {
    const maxY = Math.max(2, Math.min(20, amdahlMaxSpeedup * 1.15));
    return amdahlCurvePoints
      .map((pt, idx) => {
        const x = 32 + ((pt.p - 1) / 31) * 310;
        const y = 118 - (Math.min(pt.s, maxY) / maxY) * 96;
        return `${idx === 0 ? "M" : "L"} ${x.toFixed(1)} ${y.toFixed(1)}`;
      })
      .join(" ");
  }, [amdahlCurvePoints, amdahlMaxSpeedup]);

  const amdahlMarker = useMemo(() => {
    const maxY = Math.max(2, Math.min(20, amdahlMaxSpeedup * 1.15));
    const clampedP = Math.min(32, processorsP);
    const x = 32 + ((clampedP - 1) / 31) * 310;
    const y = 118 - (Math.min(amdahlSpeedup, maxY) / maxY) * 96;
    const ceilY = 118 - (Math.min(amdahlMaxSpeedup, maxY) / maxY) * 96;
    return { x, y, ceilY };
  }, [amdahlSpeedup, amdahlMaxSpeedup, processorsP]);

  return (
    <div className="space-y-6">
      {/* ====================================================================
       * 1. FRAGMENTASI HORIZONTAL ZONA FAKULTAS (Data Nyata)
       * ==================================================================== */}
      <section
        aria-label="Fragmentasi Horizontal Zona Fakultas"
        className="grid grid-cols-1 gap-5 xl:grid-cols-12"
      >
        <div className="space-y-3 xl:col-span-8">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <div>
              <h2 className="font-body text-[16px] font-semibold text-[var(--text-primary)]">
                {COPY.labs.bab812.distribution.fragmentHeading}
              </h2>
              <p className="mt-0.5 prose-measure text-[13px] text-[var(--text-secondary)]">
                {COPY.labs.bab812.distribution.fragmentExplanation}
              </p>
            </div>
            <span className="font-mono-data text-[11.5px] text-[var(--text-muted)]">
              TOTAL {data.totalItems} BARIS · {data.fragments.length} SHARD
            </span>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {data.fragments.map((frag) => {
              const sharePct =
                data.totalItems > 0
                  ? Math.round((frag.itemCount / data.totalItems) * 1000) / 10
                  : 0;
              const isSelected = selectedFragment?.shardId === frag.shardId;

              return (
                <button
                  key={frag.shardId}
                  type="button"
                  onClick={() => setSelectedShardId(frag.shardId)}
                  className={[
                    "flex flex-col justify-between rounded-[var(--radius-card)] border p-3.5 text-left transition-colors duration-150 cursor-pointer",
                    "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--focus-ring)]",
                    isSelected
                      ? "border-[var(--brand-primary)] bg-[var(--brand-primary-soft)]/55"
                      : "border-[var(--border-hairline)] bg-[var(--bg-surface)] hover:border-[var(--border-strong)] hover:bg-[var(--bg-subtle)]/50",
                  ].join(" ")}
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono-data text-[11px] font-semibold text-[var(--brand-primary)]">
                        {frag.shardId}
                      </span>
                      <span className="font-mono-data text-[11px] text-[var(--text-muted)]">
                        {sharePct.toFixed(1)}%
                      </span>
                    </div>

                    <p className="mt-1 text-[13.5px] font-semibold text-[var(--text-primary)]">
                      {frag.fakultasZona}
                    </p>

                    <div className="mt-2 h-1.5 w-full overflow-hidden rounded-[2px] bg-[var(--bg-subtle)]">
                      <div
                        style={{ width: `${Math.max(4, sharePct)}%` }}
                        className="h-full bg-[var(--brand-primary)]"
                      />
                    </div>
                  </div>

                  <div className="mt-3 flex items-center justify-between border-t border-[var(--border-hairline)] pt-2 font-mono-data text-[11px] text-[var(--text-secondary)]">
                    <span>{frag.itemCount} barang</span>
                    <span>
                      H:{frag.hilangCount} · T:{frag.temuanCount}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Inspektor Shard Terpilih */}
        <aside
          aria-label="Inspeksi Sampel Shard Terpilih"
          className="flex flex-col rounded-[var(--radius-card)] border border-[var(--border-hairline)] bg-[var(--bg-surface)] xl:col-span-4"
        >
          <div className="flex items-center justify-between border-b border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-4 py-3">
            <div className="flex items-center gap-2">
              <HardDrive className="h-4 w-4 text-[var(--brand-primary)]" aria-hidden="true" />
              <h3 className="font-mono-data text-[13px] font-semibold text-[var(--text-primary)]">
                {selectedFragment?.shardId ?? "SHARD"}
              </h3>
            </div>
            <span className="font-mono-data text-[11px] text-[var(--text-muted)]">
              {selectedFragment?.itemCount ?? 0} tupel
            </span>
          </div>

          {selectedFragment && (
            <div className="space-y-3 p-4 text-[12.5px]">
              <div>
                <p className="font-mono-data text-[10.5px] uppercase text-[var(--text-muted)]">
                  Predikat Fragmentasi Horizontal (σ)
                </p>
                <p className="mt-1 rounded-[4px] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-2.5 py-1.5 font-mono-data text-[11.5px] text-[var(--text-primary)]">
                  σ fakultas_zona = &apos;{selectedFragment.fakultasZona}&apos; (items ⋈ locations)
                </p>
              </div>

              <div>
                <p className="font-mono-data text-[10.5px] uppercase text-[var(--text-muted)]">
                  Gedung dalam Partisi
                </p>
                <ul className="mt-1 space-y-1 text-[var(--text-secondary)]">
                  {selectedFragment.gedungList.map((g) => (
                    <li key={g} className="font-mono-data text-[11.5px]">
                      · {g}
                    </li>
                  ))}
                </ul>
              </div>

              <div>
                <p className="font-mono-data text-[10.5px] uppercase text-[var(--text-muted)]">
                  Sampel Barang Nyata ({selectedFragment.sampleItems.length} terbaru)
                </p>
                <ul
                  data-lenis-prevent
                  className="mt-1.5 max-h-[160px] divide-y divide-[var(--border-hairline)] overflow-y-auto rounded-[4px] border border-[var(--border-hairline)] bg-[var(--bg-canvas)]"
                >
                  {selectedFragment.sampleItems.map((it) => (
                    <li
                      key={it.id}
                      className="flex items-center justify-between gap-2 px-2.5 py-2"
                    >
                      <div className="min-w-0">
                        <p className="truncate font-medium text-[var(--text-primary)]">
                          #{it.id} {it.namaBarang}
                        </p>
                        <p className="font-mono-data text-[10.5px] text-[var(--text-muted)]">
                          {it.kategori}
                        </p>
                      </div>
                      <StatusLabel status={it.status} appearance="framed" />
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          )}
        </aside>
      </section>

      {/* ====================================================================
       * 2. SIMULATOR TWO-PHASE COMMIT (2PC) DENGAN ANIMASI GSAP SVG
       * ==================================================================== */}
      <section
        ref={twoPcRef}
        aria-label="Simulator Two-Phase Commit Lintas Gedung"
        className="grid grid-cols-1 gap-5 xl:grid-cols-12"
      >
        <div className="overflow-hidden rounded-[var(--radius-card)] border border-[var(--border-ink)] bg-[var(--bg-ink-slab)] text-[var(--text-on-ink)] xl:col-span-7">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-ink)] bg-[var(--bg-ink-card)] px-4 py-3">
            <div>
              <h2 className="font-body text-[14.5px] font-semibold text-[var(--text-on-ink)]">
                {COPY.labs.bab812.distribution.twoPcHeading}
              </h2>
              <p className="font-mono-data text-[10.5px] text-[var(--text-on-ink-muted)]">
                PREPARE → VOTE_COMMIT / VOTE_ABORT → GLOBAL_COMMIT / GLOBAL_ABORT
              </p>
            </div>
            <StatusLabel
              status={
                twoPcOutcome === "COMMITTED"
                  ? "COMMIT"
                  : twoPcOutcome === "ABORTED"
                    ? "ABORTED"
                    : twoPcOutcome === "RUNNING"
                      ? "ACTIVE"
                      : "BEGIN"
              }
              label={twoPcOutcome}
              onInk
            />
          </div>

          <div className="bg-surveyor-grid-ink px-3 py-4 sm:px-5">
            <svg
              viewBox="0 0 680 286"
              role="img"
              aria-label="Diagram alur protokol Two-Phase Commit antara Koordinator dan dua Shard Kampus"
              className="h-auto w-full select-none"
            >
              {/* Jalur komunikasi Koordinator <-> Shards */}
              <g stroke="#B6C9BC" strokeOpacity="0.4" strokeWidth="1.5" fill="none">
                <line x1="290" y1="90" x2="145" y2="196" strokeDasharray="5 4" />
                <line x1="390" y1="90" x2="535" y2="196" strokeDasharray="5 4" />
              </g>

              {/* Node Coordinator */}
              <g>
                <rect
                  x="220"
                  y="18"
                  width="240"
                  height="74"
                  rx="6"
                  fill="var(--bg-ink-card)"
                  stroke={
                    twoPcOutcome === "ABORTED"
                      ? "#F87171"
                      : twoPcOutcome === "COMMITTED"
                        ? "#6EE7B7"
                        : "#D4A73C"
                  }
                  strokeWidth="1.8"
                />
                <text
                  x="340"
                  y="40"
                  textAnchor="middle"
                  fontFamily="var(--font-mono)"
                  fontSize="11"
                  fontWeight="700"
                  fill="#E9C66B"
                >
                  COORDINATOR · FINDIT TX MGR
                </text>
                <text
                  x="340"
                  y="60"
                  textAnchor="middle"
                  fontFamily="var(--font-mono)"
                  fontSize="10.5"
                  fill="#F4F5F0"
                >
                  State: {coordState}
                </text>
                <text
                  x="340"
                  y="78"
                  textAnchor="middle"
                  fontFamily="var(--font-mono)"
                  fontSize="9.5"
                  fill="#B6C9BC"
                >
                  WAL Log Koordinator (Atomic Decision)
                </text>
              </g>

              {/* Node Partisipan A */}
              <g>
                <rect
                  x="30"
                  y="196"
                  width="230"
                  height="72"
                  rx="6"
                  fill="var(--bg-ink-card)"
                  stroke={
                    shardAState === "COMMITTED"
                      ? "#6EE7B7"
                      : shardAState === "ROLLED BACK"
                        ? "#F87171"
                        : "var(--border-ink)"
                  }
                  strokeWidth="1.6"
                />
                <text
                  x="145"
                  y="218"
                  textAnchor="middle"
                  fontFamily="var(--font-mono)"
                  fontSize="11"
                  fontWeight="700"
                  fill="#F4F5F0"
                >
                  PARTISIPAN 1 · {shardA}
                </text>
                <text
                  x="145"
                  y="237"
                  textAnchor="middle"
                  fontFamily="var(--font-mono)"
                  fontSize="10"
                  fill="#6EE7B7"
                >
                  State: {shardAState}
                </text>
                <text
                  x="145"
                  y="255"
                  textAnchor="middle"
                  fontFamily="var(--font-mono)"
                  fontSize="9.5"
                  fill="#B6C9BC"
                >
                  Tabel items (UPDATE status → RETURNED)
                </text>
              </g>

              {/* Node Partisipan B */}
              <g>
                <rect
                  x="420"
                  y="196"
                  width="230"
                  height="72"
                  rx="6"
                  fill="var(--bg-ink-card)"
                  stroke={
                    shardBState === "COMMITTED"
                      ? "#6EE7B7"
                      : shardBState.includes("ABORT") || shardBState.includes("ROLLED")
                        ? "#F87171"
                        : "var(--border-ink)"
                  }
                  strokeWidth="1.6"
                />
                <text
                  x="535"
                  y="218"
                  textAnchor="middle"
                  fontFamily="var(--font-mono)"
                  fontSize="11"
                  fontWeight="700"
                  fill="#F4F5F0"
                >
                  PARTISIPAN 2 · {shardB}
                </text>
                <text
                  x="535"
                  y="237"
                  textAnchor="middle"
                  fontFamily="var(--font-mono)"
                  fontSize="10"
                  fill={
                    shardBState.includes("ABORT") || shardBState.includes("ROLLED")
                      ? "#FCA5A5"
                      : "#6EE7B7"
                  }
                >
                  State: {shardBState}
                </text>
                <text
                  x="535"
                  y="255"
                  textAnchor="middle"
                  fontFamily="var(--font-mono)"
                  fontSize="9.5"
                  fill="#B6C9BC"
                >
                  Tabel claims (UPDATE status → APPROVED)
                </text>
              </g>

              {/* Label fase di tengah */}
              <text
                x="340"
                y="156"
                textAnchor="middle"
                fontFamily="var(--font-mono)"
                fontSize="10"
                fill="#B6C9BC"
              >
                {twoPcOutcome === "IDLE"
                  ? "Siap menjalankan transaksi lintas gedung"
                  : twoPcMode === "COMMIT"
                    ? "Jalur Sukses: PREPARE → VOTE_COMMIT → GLOBAL_COMMIT"
                    : "Jalur Gagal: PREPARE → VOTE_ABORT → GLOBAL_ABORT"}
              </text>

              {/* Paket pesan GSAP */}
              <g pointerEvents="none">
                <circle id="pkt-prep-a" className="twopc-pkt" r="6" fill="#E9C66B" opacity="0" />
                <circle id="pkt-prep-b" className="twopc-pkt" r="6" fill="#E9C66B" opacity="0" />
                <circle id="pkt-vote-a" className="twopc-pkt" r="6" fill="#6EE7B7" opacity="0" />
                <circle
                  id="pkt-vote-b"
                  className="twopc-pkt"
                  r="6"
                  fill={twoPcMode === "COMMIT" ? "#6EE7B7" : "#F87171"}
                  opacity="0"
                />
                <circle
                  id="pkt-dec-a"
                  className="twopc-pkt"
                  r="6.5"
                  fill={twoPcMode === "COMMIT" ? "#6EE7B7" : "#F87171"}
                  opacity="0"
                />
                <circle
                  id="pkt-dec-b"
                  className="twopc-pkt"
                  r="6.5"
                  fill={twoPcMode === "COMMIT" ? "#6EE7B7" : "#F87171"}
                  opacity="0"
                />
              </g>
            </svg>
          </div>
        </div>

        {/* Dek Kontrol & Log 2PC */}
        <div className="flex flex-col justify-between rounded-[var(--radius-card)] border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-4 xl:col-span-5">
          <div className="space-y-3">
            <p className="text-[13px] leading-relaxed text-[var(--text-secondary)]">
              {COPY.labs.bab812.distribution.twoPcExplanation}
            </p>

            <div className="flex flex-wrap gap-2">
              <Button
                variant="primary"
                size="sm"
                disabled={twoPcOutcome === "RUNNING"}
                leftIcon={<Play className="h-3.5 w-3.5" />}
                onClick={() => triggerTwoPc("COMMIT")}
              >
                {COPY.labs.bab812.distribution.twoPcActions.runCommit}
              </Button>
              <Button
                variant="danger"
                size="sm"
                disabled={twoPcOutcome === "RUNNING"}
                leftIcon={<ShieldAlert className="h-3.5 w-3.5" />}
                onClick={() => triggerTwoPc("ABORT")}
              >
                {COPY.labs.bab812.distribution.twoPcActions.runAbort}
              </Button>
              <Button
                variant="secondary"
                size="sm"
                disabled={twoPcOutcome === "RUNNING"}
                leftIcon={<RotateCcw className="h-3.5 w-3.5" />}
                onClick={resetTwoPc}
              >
                {COPY.labs.bab812.distribution.twoPcActions.reset}
              </Button>
            </div>
          </div>

          <div
            data-lenis-prevent
            className="mt-4 max-h-[188px] min-h-[132px] overflow-y-auto rounded-[var(--radius-control)] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-3 font-mono-data text-[11.5px]"
          >
            {twoPcLogs.length === 0 ? (
              <p className="text-[var(--text-muted)]">
                Pilih salah satu skenario di atas untuk mengamati pertukaran pesan Phase 1
                (Voting) dan Phase 2 (Decision) secara atomik.
              </p>
            ) : (
              <ol className="space-y-2">
                {twoPcLogs.map((entry, idx) => (
                  <li
                    key={idx}
                    className="rounded-[4px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2.5 py-2"
                  >
                    <div className="flex items-center justify-between gap-2 text-[10.5px]">
                      <span
                        className={
                          entry.tone === "abort"
                            ? "font-semibold text-[var(--status-lost)]"
                            : entry.tone === "ok"
                              ? "font-semibold text-[var(--status-returned)]"
                              : "font-semibold text-[var(--brand-primary)]"
                        }
                      >
                        {entry.phase} · {entry.actor}
                      </span>
                      <span className="text-[var(--text-muted)]">#{idx + 1}</span>
                    </div>
                    <p className="mt-0.5 font-body text-[12px] text-[var(--text-primary)]">
                      {entry.message}
                    </p>
                  </li>
                ))}
              </ol>
            )}
          </div>
        </div>
      </section>

      {/* ====================================================================
       * 3. KALKULATOR QUORUM (N, R, W) & HUKUM AMDAHL (PARALEL)
       * ==================================================================== */}
      <section
        aria-label="Kalkulator Quorum dan Hukum Amdahl"
        className="grid grid-cols-1 gap-5 lg:grid-cols-2"
      >
        {/* Kalkulator Quorum N, R, W */}
        <div className="rounded-[var(--radius-card)] border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-4 sm:p-5 space-y-4">
          <div>
            <h3 className="font-body text-[15px] font-semibold text-[var(--text-primary)]">
              {COPY.labs.bab812.distribution.quorumHeading}
            </h3>
            <p className="mt-0.5 text-[12.5px] text-[var(--text-secondary)]">
              {COPY.labs.bab812.distribution.quorumExplanation}
            </p>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <label className="space-y-1.5 rounded-[var(--radius-control)] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-3">
              <div className="flex justify-between font-mono-data text-[12px]">
                <span className="text-[var(--text-secondary)]">Replika (N)</span>
                <span className="font-semibold text-[var(--text-primary)]">{quorumN}</span>
              </div>
              <input
                type="range"
                min={1}
                max={9}
                value={quorumN}
                onChange={(e) => handleNChange(Number(e.target.value))}
                className="w-full accent-[var(--brand-primary)]"
              />
            </label>

            <label className="space-y-1.5 rounded-[var(--radius-control)] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-3">
              <div className="flex justify-between font-mono-data text-[12px]">
                <span className="text-[var(--text-secondary)]">Read (R)</span>
                <span className="font-semibold text-[var(--text-primary)]">{quorumR}</span>
              </div>
              <input
                type="range"
                min={1}
                max={quorumN}
                value={quorumR}
                onChange={(e) => setQuorumR(Number(e.target.value))}
                className="w-full accent-[var(--brand-primary)]"
              />
            </label>

            <label className="space-y-1.5 rounded-[var(--radius-control)] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-3">
              <div className="flex justify-between font-mono-data text-[12px]">
                <span className="text-[var(--text-secondary)]">Write (W)</span>
                <span className="font-semibold text-[var(--text-primary)]">{quorumW}</span>
              </div>
              <input
                type="range"
                min={1}
                max={quorumN}
                value={quorumW}
                onChange={(e) => setQuorumW(Number(e.target.value))}
                className="w-full accent-[var(--brand-accent)]"
              />
            </label>
          </div>

          {/* Visualisasi Matriks Node Replika & Irisan R ∩ W */}
          <div className="space-y-2 rounded-[var(--radius-control)] border border-[var(--border-hairline)] bg-[var(--bg-subtle)] p-3">
            <div className="flex items-center justify-between font-mono-data text-[11px] text-[var(--text-muted)]">
              <span>MATRIKS REPLIKA ({quorumN} NODE)</span>
              <span>IRISAN R ∩ W: {overlapCount} NODE</span>
            </div>
            <div className="flex flex-wrap gap-2">
              {Array.from({ length: quorumN }).map((_, idx) => {
                const inWrite = idx < quorumW;
                const inRead = idx >= quorumN - quorumR;
                const isOverlap = inWrite && inRead;
                return (
                  <div
                    key={idx}
                    className={[
                      "flex h-11 min-w-[54px] flex-col items-center justify-center rounded-[4px] border font-mono-data text-[11px]",
                      isOverlap
                        ? "border-[var(--status-returned)] bg-[var(--status-returned-bg)] text-[var(--status-returned)] font-semibold"
                        : inWrite
                          ? "border-[var(--brand-accent)] bg-[var(--brand-accent-soft)] text-[var(--brand-accent-text)]"
                          : inRead
                            ? "border-[var(--status-info-border)] bg-[var(--status-info-bg)] text-[var(--status-info)]"
                            : "border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-muted)]",
                    ].join(" ")}
                  >
                    <span>N{idx + 1}</span>
                    <span className="text-[9.5px]">
                      {isOverlap ? "R+W" : inWrite ? "W" : inRead ? "R" : "—"}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Validasi 2 Syarat Quorum */}
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            <div
              className={[
                "flex items-start gap-2.5 rounded-[var(--radius-control)] border p-3",
                readWriteConsistent
                  ? "border-[var(--status-returned-border)] bg-[var(--status-returned-bg)]"
                  : "border-[var(--status-lost-border)] bg-[var(--status-lost-bg)]",
              ].join(" ")}
            >
              {readWriteConsistent ? (
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[var(--status-returned)]" />
              ) : (
                <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-[var(--status-lost)]" />
              )}
              <div className="text-[12px]">
                <p className="font-mono-data font-semibold text-[var(--text-primary)]">
                  R + W = {quorumR + quorumW} {readWriteConsistent ? ">" : "≤"} N ({quorumN})
                </p>
                <p className="text-[var(--text-secondary)]">
                  {readWriteConsistent
                    ? "Konsistensi baca-tulis terpenuhi (data terbaru terbaca)."
                    : "Stale read mungkin terjadi (tidak ada irisan node)."}
                </p>
              </div>
            </div>

            <div
              className={[
                "flex items-start gap-2.5 rounded-[var(--radius-control)] border p-3",
                writeExclusive
                  ? "border-[var(--status-returned-border)] bg-[var(--status-returned-bg)]"
                  : "border-[var(--status-lost-border)] bg-[var(--status-lost-bg)]",
              ].join(" ")}
            >
              {writeExclusive ? (
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[var(--status-returned)]" />
              ) : (
                <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-[var(--status-lost)]" />
              )}
              <div className="text-[12px]">
                <p className="font-mono-data font-semibold text-[var(--text-primary)]">
                  W = {quorumW} {writeExclusive ? ">" : "≤"} N/2 ({(quorumN / 2).toFixed(1)})
                </p>
                <p className="text-[var(--text-secondary)]">
                  {writeExclusive
                    ? "Mayoritas tulis aman dari konflik write bersamaan."
                    : "Rawan split-brain / write conflict bersamaan."}
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Kalkulator Speedup Hukum Amdahl */}
        <div className="rounded-[var(--radius-card)] border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-4 sm:p-5 space-y-4">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h3 className="font-body text-[15px] font-semibold text-[var(--text-primary)]">
                {COPY.labs.bab812.distribution.amdahlHeading}
              </h3>
              <p className="mt-0.5 text-[12.5px] text-[var(--text-secondary)]">
                {COPY.labs.bab812.distribution.amdahlExplanation}
              </p>
            </div>
            <Cpu className="h-5 w-5 shrink-0 text-[var(--brand-primary)]" aria-hidden="true" />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <label className="space-y-1.5 rounded-[var(--radius-control)] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-3">
              <div className="flex justify-between font-mono-data text-[12px]">
                <span className="text-[var(--text-secondary)]">Fraksi Serial (s)</span>
                <span className="font-semibold text-[var(--text-primary)]">
                  {(serialFraction * 100).toFixed(0)}% ({serialFraction.toFixed(2)})
                </span>
              </div>
              <input
                type="range"
                min={0.05}
                max={0.8}
                step={0.05}
                value={serialFraction}
                onChange={(e) => setSerialFraction(Number(e.target.value))}
                className="w-full accent-[var(--brand-primary)]"
              />
            </label>

            <label className="space-y-1.5 rounded-[var(--radius-control)] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-3">
              <div className="flex justify-between font-mono-data text-[12px]">
                <span className="text-[var(--text-secondary)]">Jumlah Prosesor (P)</span>
                <span className="font-semibold text-[var(--text-primary)]">{processorsP} core</span>
              </div>
              <input
                type="range"
                min={1}
                max={32}
                step={1}
                value={processorsP}
                onChange={(e) => setProcessorsP(Number(e.target.value))}
                className="w-full accent-[var(--brand-accent)]"
              />
            </label>
          </div>

          {/* Grafik Kurva Amdahl */}
          <div className="rounded-[var(--radius-control)] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-3">
            <svg
              viewBox="0 0 360 140"
              role="img"
              aria-label="Kurva Speedup Hukum Amdahl terhadap jumlah prosesor P"
              className="h-auto w-full"
            >
              {/* Sumbu */}
              <line x1="32" y1="118" x2="344" y2="118" stroke="var(--border-strong)" strokeWidth="1" />
              <line x1="32" y1="18" x2="32" y2="118" stroke="var(--border-strong)" strokeWidth="1" />

              {/* Garis batas asimtotik 1/s */}
              <line
                x1="32"
                y1={amdahlMarker.ceilY}
                x2="344"
                y2={amdahlMarker.ceilY}
                stroke="var(--brand-accent)"
                strokeWidth="1.2"
                strokeDasharray="4 4"
              />
              <text
                x="342"
                y={Math.max(14, amdahlMarker.ceilY - 4)}
                textAnchor="end"
                fontFamily="var(--font-mono)"
                fontSize="9"
                fill="var(--brand-accent-text)"
              >
                Batas Maks 1/s = {amdahlMaxSpeedup.toFixed(2)}x
              </text>

              {/* Kurva Speedup */}
              <path
                d={amdahlPath}
                fill="none"
                stroke="var(--brand-primary)"
                strokeWidth="2.2"
              />

              {/* Titik aktif P */}
              <line
                x1={amdahlMarker.x}
                y1={amdahlMarker.y}
                x2={amdahlMarker.x}
                y2="118"
                stroke="var(--brand-primary)"
                strokeOpacity="0.35"
                strokeDasharray="2 2"
              />
              <circle
                cx={amdahlMarker.x}
                cy={amdahlMarker.y}
                r="4.5"
                fill="var(--brand-accent)"
                stroke="var(--bg-surface)"
                strokeWidth="1.5"
              />

              {/* Label Sumbu */}
              <text x="32" y="132" fontFamily="var(--font-mono)" fontSize="9" fill="var(--text-muted)">
                P=1
              </text>
              <text x="184" y="132" fontFamily="var(--font-mono)" fontSize="9" fill="var(--text-muted)">
                P=16
              </text>
              <text
                x="344"
                y="132"
                textAnchor="end"
                fontFamily="var(--font-mono)"
                fontSize="9"
                fill="var(--text-muted)"
              >
                P=32
              </text>
            </svg>
          </div>

          <div className="grid grid-cols-3 gap-2.5 font-mono-data">
            <div className="rounded-[4px] border border-[var(--border-hairline)] bg-[var(--bg-subtle)] p-2.5">
              <p className="text-[10px] uppercase text-[var(--text-muted)]">Speedup Aktual</p>
              <p className="mt-0.5 text-[18px] font-semibold text-[var(--brand-primary)]">
                {amdahlSpeedup.toFixed(2)}x
              </p>
            </div>
            <div className="rounded-[4px] border border-[var(--border-hairline)] bg-[var(--bg-subtle)] p-2.5">
              <p className="text-[10px] uppercase text-[var(--text-muted)]">Batas Maks (1/s)</p>
              <p className="mt-0.5 text-[18px] font-semibold text-[var(--text-primary)]">
                {amdahlMaxSpeedup.toFixed(2)}x
              </p>
            </div>
            <div className="rounded-[4px] border border-[var(--border-hairline)] bg-[var(--bg-subtle)] p-2.5">
              <p className="text-[10px] uppercase text-[var(--text-muted)]">Efisiensi</p>
              <p className="mt-0.5 text-[18px] font-semibold text-[var(--text-primary)]">
                {amdahlEfficiencyPct.toFixed(1)}%
              </p>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
