import { useRef, useState } from "react";
import { useGSAP } from "@gsap/react";
import gsap from "gsap";
import { GSAP_EASE_DECEL, GSAP_EASE_OPERATE, usePrefersReducedMotion } from "../../../motion/presets";

export type StarTableId = "fact" | "dim_waktu" | "dim_lokasi" | "dim_kategori" | "oltp";

export interface StarSchemaCounts {
  dimWaktu: number;
  dimLokasi: number;
  dimKategori: number;
  factLostFound: number;
}

export interface StarSchemaDiagramProps {
  counts: StarSchemaCounts;
  scdVersionCount: number;
  sourceItemsCount?: number;
  /** Increment angka ini setiap kali ETL/SCD2 dijalankan untuk memicu animasi paket data GSAP */
  pulseSequence: number;
  lastPulseWasScd2: boolean;
  isSyncing: boolean;
  activeTable: StarTableId;
  onSelectTable: (table: StarTableId) => void;
  locationGrain: "fakultas_zona" | "nama_gedung";
  timeGrain: "semester_akademik" | "nama_bulan";
}

interface PacketSpec {
  id: string;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  color: string;
  delay: number;
}

const FLOW_PACKETS: readonly PacketSpec[] = [
  // OLTP -> Dimensi
  { id: "pkt-oltp-waktu", x1: 120, y1: 185, x2: 120, y2: 112, color: "#D4A73C", delay: 0 },
  { id: "pkt-oltp-kat", x1: 120, y1: 235, x2: 120, y2: 292, color: "#D4A73C", delay: 0.08 },
  { id: "pkt-oltp-loc", x1: 205, y1: 210, x2: 535, y2: 88, color: "#E9C66B", delay: 0.14 },
  // Dimensi -> Fact
  { id: "pkt-waktu-fact", x1: 205, y1: 88, x2: 318, y2: 175, color: "#6EE7B7", delay: 0.36 },
  { id: "pkt-loc-fact", x1: 535, y1: 88, x2: 432, y2: 175, color: "#6EE7B7", delay: 0.42 },
  { id: "pkt-kat-fact", x1: 205, y1: 312, x2: 318, y2: 245, color: "#6EE7B7", delay: 0.48 },
];

export function StarSchemaDiagram({
  counts,
  scdVersionCount,
  sourceItemsCount,
  pulseSequence,
  lastPulseWasScd2,
  isSyncing,
  activeTable,
  onSelectTable,
  locationGrain,
  timeGrain,
}: StarSchemaDiagramProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const reducedMotion = usePrefersReducedMotion();
  const [flowStatusLabel, setFlowStatusLabel] = useState<string>(
    "Klik tabel untuk inspeksi skema atau jalankan ETL untuk melihat aliran data.",
  );

  useGSAP(
    () => {
      if (pulseSequence <= 0) return;

      const root = containerRef.current;
      if (!root) return;

      if (reducedMotion) {
        setFlowStatusLabel(
          lastPulseWasScd2
            ? "SCD Type 2 diperbarui di dim_lokasi dan fakta disinkronkan."
            : "Pipeline ETL selesai menyinkronkan dimensi ke fact_lost_found.",
        );
        gsap.fromTo(
          ".star-node-fact",
          { opacity: 0.72 },
          { opacity: 1, duration: 0.25, ease: "power2.out" },
        );
        return;
      }

      const tl = gsap.timeline({
        onStart: () => {
          setFlowStatusLabel(
            lastPulseWasScd2
              ? "ETL + SCD Type 2: menutup versi lama dim_lokasi & menyalurkan kunci baru ke fact_lost_found..."
              : "Pipeline ETL aktif: Extract OLTP -> Transform Dimensi -> Load fact_lost_found...",
          );
        },
        onComplete: () => {
          setFlowStatusLabel(
            lastPulseWasScd2
              ? "SCD Type 2 aktif: versi baru dim_lokasi dan baris fact_lost_found telah tersinkron."
              : "Sinkronisasi Star Schema selesai — tabel fakta siap untuk agregasi OLAP.",
          );
        },
      });

      // Reset paket
      tl.set(".etl-packet", { opacity: 0, scale: 0.6, transformOrigin: "center center" });

      // Tahap 1: Gelombang paket dari OLTP -> Dimensi -> Fact
      for (const pkt of FLOW_PACKETS) {
        tl.fromTo(
          `#${pkt.id}`,
          {
            attr: { cx: pkt.x1, cy: pkt.y1 },
            opacity: 0,
            scale: 0.7,
          },
          {
            attr: { cx: pkt.x2, cy: pkt.y2 },
            opacity: 1,
            scale: 1.15,
            duration: 0.56,
            ease: GSAP_EASE_OPERATE,
          },
          pkt.delay,
        );
        tl.to(
          `#${pkt.id}`,
          {
            opacity: 0,
            scale: 0.6,
            duration: 0.16,
            ease: "power2.in",
          },
          pkt.delay + 0.52,
        );
      }

      // Sorot garis konektor saat aktif
      tl.fromTo(
        ".star-connector-active",
        { strokeDashoffset: 48, opacity: 0.9 },
        {
          strokeDashoffset: 0,
          opacity: 0.25,
          duration: 0.9,
          ease: GSAP_EASE_DECEL,
        },
        0.1,
      );

      // Sorot dim_lokasi khusus jika SCD2 dipicu
      if (lastPulseWasScd2) {
        tl.fromTo(
          ".star-node-lokasi-ring",
          { opacity: 0.95, scale: 0.98, transformOrigin: "center center" },
          { opacity: 0, scale: 1.03, duration: 0.75, ease: GSAP_EASE_DECEL },
          0.24,
        );
      }

      // Sorot fact_lost_found saat Load selesai
      tl.fromTo(
        ".star-node-fact-ring",
        { opacity: 0.95, scale: 0.98, transformOrigin: "center center" },
        { opacity: 0, scale: 1.04, duration: 0.7, ease: GSAP_EASE_DECEL },
        0.72,
      );
    },
    { scope: containerRef, dependencies: [pulseSequence, reducedMotion, lastPulseWasScd2] },
  );

  const isSelected = (id: StarTableId) => activeTable === id;

  return (
    <div
      ref={containerRef}
      className="flex flex-col overflow-hidden rounded-[var(--radius-card)] border border-[var(--border-ink)] bg-[var(--bg-ink-slab)] text-[var(--text-on-ink)]"
    >
      {/* Header bar diagram */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-ink)] bg-[var(--bg-ink-card)] px-4 py-3">
        <div className="flex items-center gap-2.5">
          <span className="font-mono-data text-[11px] font-semibold tracking-[0.08em] uppercase text-[var(--brand-accent-bright)]">
            STAR SCHEMA · FINDIT DW
          </span>
          <span aria-hidden="true" className="h-3.5 w-px bg-[var(--border-ink)]" />
          <span className="font-mono-data text-[11px] text-[var(--text-on-ink-muted)]">
            1 TABEL FAKTA · 3 DIMENSI · SCD TYPE 2
          </span>
        </div>
        <span className="font-mono-data text-[11px] text-[var(--text-on-ink-muted)]">
          {isSyncing ? "MENYINKRONKAN ETL..." : `${counts.factLostFound} BARIS FAKTA`}
        </span>
      </div>

      {/* Kanvas SVG Star Schema */}
      <div className="bg-surveyor-grid-ink relative px-3 py-4 sm:px-5">
        <svg
          viewBox="0 0 740 390"
          role="img"
          aria-label="Diagram Star Schema FindIt: fact_lost_found terhubung ke dim_waktu, dim_lokasi dengan SCD Type 2, dan dim_kategori"
          className="h-auto w-full select-none"
        >
          <defs>
            <marker
              id="star-arrow-brass"
              viewBox="0 0 10 10"
              refX="8"
              refY="5"
              markerWidth="6"
              markerHeight="6"
              orient="auto-start-reverse"
            >
              <path d="M 0 1.5 L 8.5 5 L 0 8.5 z" fill="#D4A73C" fillOpacity="0.8" />
            </marker>
            <marker
              id="star-arrow-mint"
              viewBox="0 0 10 10"
              refX="8"
              refY="5"
              markerWidth="6"
              markerHeight="6"
              orient="auto-start-reverse"
            >
              <path d="M 0 1.5 L 8.5 5 L 0 8.5 z" fill="#6EE7B7" fillOpacity="0.85" />
            </marker>
          </defs>

          {/* Konektor statis OLTP -> Dimensi */}
          <g stroke="#B6C9BC" strokeOpacity="0.3" strokeWidth="1.25" fill="none">
            <line
              x1="120"
              y1="172"
              x2="120"
              y2="132"
              strokeDasharray="4 4"
              markerEnd="url(#star-arrow-brass)"
            />
            <line
              x1="120"
              y1="248"
              x2="120"
              y2="278"
              strokeDasharray="4 4"
              markerEnd="url(#star-arrow-brass)"
            />
            <path
              d="M 212 198 C 310 198, 420 112, 514 88"
              strokeDasharray="4 4"
              markerEnd="url(#star-arrow-brass)"
            />
          </g>

          {/* Konektor relasional 1:N Dimensi -> Fact */}
          <g stroke="#6EE7B7" strokeOpacity="0.55" strokeWidth="1.6" fill="none">
            {/* dim_waktu -> fact */}
            <path
              d="M 222 86 L 266 86 L 266 176 L 296 176"
              markerEnd="url(#star-arrow-mint)"
            />
            {/* dim_lokasi -> fact */}
            <path
              d="M 518 86 L 478 86 L 478 176 L 452 176"
              markerEnd="url(#star-arrow-mint)"
            />
            {/* dim_kategori -> fact */}
            <path
              d="M 222 324 L 266 324 L 266 252 L 296 252"
              markerEnd="url(#star-arrow-mint)"
            />
          </g>

          {/* Overlay jalur berdenyut saat ETL dijalankan */}
          <g
            className="star-connector-active"
            stroke="#D4A73C"
            strokeWidth="2.2"
            strokeDasharray="8 8"
            opacity="0"
            fill="none"
          >
            <path d="M 222 86 L 266 86 L 266 176 L 296 176" />
            <path d="M 518 86 L 478 86 L 478 176 L 452 176" />
            <path d="M 222 324 L 266 324 L 266 252 L 296 252" />
          </g>

          {/* Label Kardinalitas 1:N */}
          <g
            fontFamily="var(--font-mono)"
            fontSize="9.5"
            fill="#B6C9BC"
            fontWeight="600"
          >
            <text x="232" y="79">1</text>
            <text x="282" y="169">N</text>
            <text x="502" y="79">1</text>
            <text x="458" y="169">N</text>
            <text x="232" y="317">1</text>
            <text x="282" y="246">N</text>
          </g>

          {/* === NODE: OLTP SOURCE (Kiri Tengah) === */}
          <g
            role="button"
            tabIndex={0}
            aria-label="Sumber OLTP items dan claims"
            onClick={() => onSelectTable("oltp")}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                onSelectTable("oltp");
              }
            }}
            className="cursor-pointer outline-none"
          >
            <rect
              x="22"
              y="174"
              width="190"
              height="74"
              rx="6"
              fill="var(--bg-ink-card)"
              stroke={isSelected("oltp") ? "#D4A73C" : "var(--border-ink)"}
              strokeWidth={isSelected("oltp") ? "2" : "1.2"}
            />
            <rect
              x="22"
              y="174"
              width="190"
              height="24"
              rx="5"
              fill="rgba(212, 167, 60, 0.16)"
            />
            <text
              x="34"
              y="190"
              fontFamily="var(--font-mono)"
              fontSize="10.5"
              fontWeight="700"
              fill="#E9C66B"
            >
              OLTP · items + claims
            </text>
            <text
              x="34"
              y="214"
              fontFamily="var(--font-mono)"
              fontSize="10"
              fill="#F4F5F0"
            >
              Sumber: {sourceItemsCount ?? counts.factLostFound} laporan aktif
            </text>
            <text
              x="34"
              y="233"
              fontFamily="var(--font-mono)"
              fontSize="9.5"
              fill="#B6C9BC"
            >
              Extract → Transform → Load
            </text>
          </g>

          {/* === NODE 1: dim_waktu (Kiri Atas) === */}
          <g
            role="button"
            tabIndex={0}
            aria-label="Tabel dimensi dim_waktu"
            onClick={() => onSelectTable("dim_waktu")}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                onSelectTable("dim_waktu");
              }
            }}
            className="cursor-pointer outline-none"
          >
            <rect
              x="22"
              y="20"
              width="200"
              height="110"
              rx="6"
              fill="var(--bg-ink-card)"
              stroke={isSelected("dim_waktu") ? "#6EE7B7" : "var(--border-ink)"}
              strokeWidth={isSelected("dim_waktu") ? "2" : "1.2"}
            />
            <rect
              x="22"
              y="20"
              width="200"
              height="26"
              rx="5"
              fill="var(--bg-ink-elevated)"
            />
            <text
              x="34"
              y="37"
              fontFamily="var(--font-mono)"
              fontSize="11"
              fontWeight="700"
              fill="#F4F5F0"
            >
              dim_waktu
            </text>
            <text
              x="210"
              y="37"
              textAnchor="end"
              fontFamily="var(--font-mono)"
              fontSize="10"
              fill="#6EE7B7"
            >
              {counts.dimWaktu} baris
            </text>
            <text x="34" y="64" fontFamily="var(--font-mono)" fontSize="10" fill="#E9C66B">
              PK date_key (YYYYMMDD)
            </text>
            <text
              x="34"
              y="82"
              fontFamily="var(--font-mono)"
              fontSize="10"
              fill={timeGrain === "semester_akademik" ? "#6EE7B7" : "#B6C9BC"}
              fontWeight={timeGrain === "semester_akademik" ? "700" : "400"}
            >
              {timeGrain === "semester_akademik" ? "• " : "  "}semester_akademik
            </text>
            <text
              x="34"
              y="99"
              fontFamily="var(--font-mono)"
              fontSize="10"
              fill={timeGrain === "nama_bulan" ? "#6EE7B7" : "#B6C9BC"}
              fontWeight={timeGrain === "nama_bulan" ? "700" : "400"}
            >
              {timeGrain === "nama_bulan" ? "• " : "  "}nama_bulan · kuartal
            </text>
            <text x="34" y="116" fontFamily="var(--font-mono)" fontSize="9.5" fill="#B6C9BC">
              Hierarki: Bulan → Semester
            </text>
          </g>

          {/* === NODE 2: dim_lokasi + SCD Type 2 (Kanan Atas) === */}
          <g
            role="button"
            tabIndex={0}
            aria-label="Tabel dimensi dim_lokasi dengan SCD Type 2"
            onClick={() => onSelectTable("dim_lokasi")}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                onSelectTable("dim_lokasi");
              }
            }}
            className="cursor-pointer outline-none"
          >
            <rect
              className="star-node-lokasi-ring"
              x="514"
              y="16"
              width="208"
              height="136"
              rx="8"
              fill="none"
              stroke="#E9C66B"
              strokeWidth="2.5"
              opacity="0"
            />
            <rect
              x="518"
              y="20"
              width="200"
              height="128"
              rx="6"
              fill="var(--bg-ink-card)"
              stroke={isSelected("dim_lokasi") ? "#E9C66B" : "var(--border-ink)"}
              strokeWidth={isSelected("dim_lokasi") ? "2" : "1.2"}
            />
            <rect
              x="518"
              y="20"
              width="200"
              height="26"
              rx="5"
              fill="var(--bg-ink-elevated)"
            />
            <text
              x="530"
              y="37"
              fontFamily="var(--font-mono)"
              fontSize="11"
              fontWeight="700"
              fill="#F4F5F0"
            >
              dim_lokasi
            </text>
            <text
              x="706"
              y="37"
              textAnchor="end"
              fontFamily="var(--font-mono)"
              fontSize="10"
              fill="#E9C66B"
            >
              SCD2 · {scdVersionCount}v
            </text>
            <text x="530" y="63" fontFamily="var(--font-mono)" fontSize="10" fill="#E9C66B">
              PK location_key (Surrogate)
            </text>
            <text
              x="530"
              y="81"
              fontFamily="var(--font-mono)"
              fontSize="10"
              fill={locationGrain === "fakultas_zona" ? "#6EE7B7" : "#B6C9BC"}
              fontWeight={locationGrain === "fakultas_zona" ? "700" : "400"}
            >
              {locationGrain === "fakultas_zona" ? "• " : "  "}fakultas_zona
            </text>
            <text
              x="530"
              y="98"
              fontFamily="var(--font-mono)"
              fontSize="10"
              fill={locationGrain === "nama_gedung" ? "#6EE7B7" : "#B6C9BC"}
              fontWeight={locationGrain === "nama_gedung" ? "700" : "400"}
            >
              {locationGrain === "nama_gedung" ? "• " : "  "}kode_gedung · nama_gedung
            </text>
            <line x1="530" y1="108" x2="706" y2="108" stroke="var(--border-ink)" strokeWidth="1" />
            <text x="530" y="123" fontFamily="var(--font-mono)" fontSize="9.5" fill="#E9C66B">
              versi_scd · is_current
            </text>
            <text x="530" y="138" fontFamily="var(--font-mono)" fontSize="9.5" fill="#B6C9BC">
              effective_from / effective_to
            </text>
          </g>

          {/* === NODE 3: dim_kategori (Kiri Bawah) === */}
          <g
            role="button"
            tabIndex={0}
            aria-label="Tabel dimensi dim_kategori"
            onClick={() => onSelectTable("dim_kategori")}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                onSelectTable("dim_kategori");
              }
            }}
            className="cursor-pointer outline-none"
          >
            <rect
              x="22"
              y="280"
              width="200"
              height="92"
              rx="6"
              fill="var(--bg-ink-card)"
              stroke={isSelected("dim_kategori") ? "#6EE7B7" : "var(--border-ink)"}
              strokeWidth={isSelected("dim_kategori") ? "2" : "1.2"}
            />
            <rect
              x="22"
              y="280"
              width="200"
              height="26"
              rx="5"
              fill="var(--bg-ink-elevated)"
            />
            <text
              x="34"
              y="297"
              fontFamily="var(--font-mono)"
              fontSize="11"
              fontWeight="700"
              fill="#F4F5F0"
            >
              dim_kategori
            </text>
            <text
              x="210"
              y="297"
              textAnchor="end"
              fontFamily="var(--font-mono)"
              fontSize="10"
              fill="#6EE7B7"
            >
              {counts.dimKategori} baris
            </text>
            <text x="34" y="324" fontFamily="var(--font-mono)" fontSize="10" fill="#E9C66B">
              PK category_key
            </text>
            <text x="34" y="342" fontFamily="var(--font-mono)" fontSize="10" fill="#F4F5F0">
              nama_kategori (6 kelas)
            </text>
            <text x="34" y="359" fontFamily="var(--font-mono)" fontSize="9.5" fill="#B6C9BC">
              tingkat_urgensi (TINGGI..RENDAH)
            </text>
          </g>

          {/* === NODE PUSAT: fact_lost_found === */}
          <g
            role="button"
            tabIndex={0}
            aria-label="Tabel fakta utama fact_lost_found"
            onClick={() => onSelectTable("fact")}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                onSelectTable("fact");
              }
            }}
            className="star-node-fact cursor-pointer outline-none"
          >
            <rect
              className="star-node-fact-ring"
              x="293"
              y="128"
              width="162"
              height="182"
              rx="8"
              fill="none"
              stroke="#6EE7B7"
              strokeWidth="2.5"
              opacity="0"
            />
            <rect
              x="297"
              y="132"
              width="154"
              height="174"
              rx="6"
              fill="var(--bg-ink-card)"
              stroke={isSelected("fact") ? "#D4A73C" : "#6EE7B7"}
              strokeWidth={isSelected("fact") ? "2.2" : "1.6"}
            />
            <rect
              x="297"
              y="132"
              width="154"
              height="30"
              rx="5"
              fill="rgba(110, 231, 183, 0.14)"
            />
            <text
              x="374"
              y="151"
              textAnchor="middle"
              fontFamily="var(--font-mono)"
              fontSize="11.5"
              fontWeight="700"
              fill="#6EE7B7"
            >
              fact_lost_found
            </text>

            <text x="309" y="179" fontFamily="var(--font-mono)" fontSize="10" fill="#E9C66B">
              PK fact_id
            </text>
            <text x="309" y="196" fontFamily="var(--font-mono)" fontSize="10" fill="#B6C9BC">
              FK date_key
            </text>
            <text x="309" y="212" fontFamily="var(--font-mono)" fontSize="10" fill="#B6C9BC">
              FK location_key
            </text>
            <text x="309" y="228" fontFamily="var(--font-mono)" fontSize="10" fill="#B6C9BC">
              FK category_key
            </text>

            <line x1="309" y1="238" x2="439" y2="238" stroke="var(--border-ink)" strokeWidth="1" />

            <text x="309" y="254" fontFamily="var(--font-mono)" fontSize="10" fill="#F4F5F0">
              tipe (HILANG/TEMUAN)
            </text>
            <text x="309" y="270" fontFamily="var(--font-mono)" fontSize="10" fill="#F4F5F0">
              jumlah_kasus · is_returned
            </text>
            <text x="309" y="286" fontFamily="var(--font-mono)" fontSize="10" fill="#F4F5F0">
              durasi_kembali_jam
            </text>
            <text
              x="374"
              y="301"
              textAnchor="middle"
              fontFamily="var(--font-mono)"
              fontSize="9.5"
              fontWeight="600"
              fill="#E9C66B"
            >
              {counts.factLostFound} baris fakta
            </text>
          </g>

          {/* === CATATAN OLAP DI KANAN BAWAH === */}
          <g>
            <rect
              x="518"
              y="222"
              width="200"
              height="148"
              rx="6"
              fill="rgba(22, 44, 30, 0.55)"
              stroke="var(--border-ink)"
              strokeWidth="1"
              strokeDasharray="3 3"
            />
            <text
              x="530"
              y="244"
              fontFamily="var(--font-mono)"
              fontSize="10"
              fontWeight="700"
              fill="#E9C66B"
            >
              OPERASI OLAP AKTIF
            </text>
            <text x="530" y="266" fontFamily="var(--font-mono)" fontSize="9.5" fill="#F4F5F0">
              Roll-up : {locationGrain === "fakultas_zona" ? "Zona Fakultas" : "Per Gedung"}
            </text>
            <text x="530" y="284" fontFamily="var(--font-mono)" fontSize="9.5" fill="#F4F5F0">
              Drill   : {timeGrain === "semester_akademik" ? "Semester" : "Per Bulan"}
            </text>
            <text x="530" y="302" fontFamily="var(--font-mono)" fontSize="9.5" fill="#B6C9BC">
              Measure : SUM(kasus),
            </text>
            <text x="530" y="317" fontFamily="var(--font-mono)" fontSize="9.5" fill="#B6C9BC">
              SUM(is_returned),
            </text>
            <text x="530" y="332" fontFamily="var(--font-mono)" fontSize="9.5" fill="#B6C9BC">
              AVG(durasi_kembali_jam)
            </text>
            <text x="530" y="355" fontFamily="var(--font-mono)" fontSize="9" fill="#6EE7B7">
              PG READ ONLY · WHITELISTED
            </text>
          </g>

          {/* === PAKET DATA GSAP (tersembunyi sampai ETL dipicu) === */}
          <g pointerEvents="none">
            {FLOW_PACKETS.map((pkt) => (
              <circle
                key={pkt.id}
                id={pkt.id}
                className="etl-packet"
                cx={pkt.x1}
                cy={pkt.y1}
                r="5.5"
                fill={pkt.color}
                stroke="#141C16"
                strokeWidth="1.5"
                opacity="0"
              />
            ))}
          </g>
        </svg>
      </div>

      {/* Footer status aliran */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border-ink)] bg-[var(--bg-ink-card)] px-4 py-2.5 text-[12px] text-[var(--text-on-ink-muted)]">
        <span>{flowStatusLabel}</span>
        <span className="font-mono-data text-[10.5px] uppercase tracking-[0.06em] text-[var(--brand-accent-bright)]">
          Fokus: {activeTable}
        </span>
      </div>
    </div>
  );
}
