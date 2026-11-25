import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useGSAP } from "@gsap/react";
import { AnimatePresence, motion } from "motion/react";
import { ArrowRight, Lock, Search } from "lucide-react";
import type {
  ItemPublic,
  Location,
  MetricsResponse,
} from "../../shared/types";
import { COPY } from "../content/copy";
import {
  api,
  formatLsnHex,
  formatRelativeTimeId,
} from "../lib/api";
import {
  DURATION_EXIT_OPERATE,
  DURATION_FOCAL,
  DURATION_OPERATE,
  EASE_DECEL,
  EASE_EXIT,
  GSAP_EASE_DECEL,
} from "../motion/presets";
import { Button } from "../components/ui/Button";
import {
  EmptyState,
  InlineErrorBanner,
  SkeletonBlock,
  SkeletonCardGrid,
} from "../components/ui/FeedbackStates";
import { ItemPhotoPlate } from "../components/ui/ItemPhotoPlate";
import { SegmentedTabs } from "../components/ui/SegmentedTabs";
import { StatusLabel } from "../components/ui/StatusLabel";

if (typeof window !== "undefined") {
  gsap.registerPlugin(ScrollTrigger, useGSAP);
}

type RecentFilter = "ALL" | "TEMUAN" | "HILANG";

const QUICK_SECTOR_SHORT_LABELS: Record<string, string> = {
  "FIK-01": "FIK",
  "GKB-02": "GKB",
  "PERPUS-05": "PERPUS",
  "FT-03": "FT",
  "FEB-04": "FEB",
  "KANTIN-07": "KANTIN",
};

const QUICK_SECTOR_ORDER = [
  "FIK-01",
  "GKB-02",
  "PERPUS-05",
  "FT-03",
  "FEB-04",
  "KANTIN-07",
] as const;

export default function ShowcasePage() {
  const navigate = useNavigate();
  const pageRef = useRef<HTMLDivElement | null>(null);
  const anatomyRef = useRef<HTMLElement | null>(null);

  const [metrics, setMetrics] = useState<MetricsResponse | null>(null);
  const [locations, setLocations] = useState<Location[]>([]);
  const [recentItems, setRecentItems] = useState<ItemPublic[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Interaksi Hero & Seksi
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedBuilding, setSelectedBuilding] = useState("");
  const [activeSectorCode, setActiveSectorCode] = useState<string>("FIK-01");
  const [recentFilter, setRecentFilter] = useState<RecentFilter>("ALL");
  const [activeAnatomyStage, setActiveAnatomyStage] = useState<number>(1);
  const [anatomyProgress, setAnatomyProgress] = useState<number>(0.42);
  const manualStageLockRef = useRef<number>(0);

  const loadShowcaseData = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const [metricsRes, locationsRes, itemsRes] = await Promise.all([
        api.getMetrics(),
        api.getLocations(),
        api.getItems({ limit: 24 }),
      ]);
      setMetrics(metricsRes);
      setLocations(locationsRes.locations);
      setRecentItems(itemsRes.items);
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : COPY.states.error.network.description,
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadShowcaseData();
  }, [loadShowcaseData]);

  // Koreografi Focal Entrance Hero & Scroll-Scrubbed Anatomi Transaksi (GSAP + matchMedia)
  useGSAP(
    () => {
      const mm = gsap.matchMedia();

      mm.add("(prefers-reduced-motion: no-preference)", () => {
        // 1. Authored Focal Entrance (500–750ms, konten tetap terlihat bila gagal)
        gsap.from("[data-hero-reveal]", {
          y: 16,
          opacity: 0,
          duration: DURATION_FOCAL,
          stagger: 0.065,
          ease: GSAP_EASE_DECEL,
          clearProps: "transform,opacity",
        });

        // 2. ScrollTrigger untuk segmen "Anatomi Satu Laporan FindIt"
        if (anatomyRef.current) {
          ScrollTrigger.create({
            trigger: anatomyRef.current,
            start: "top 72%",
            end: "bottom 32%",
            scrub: true,
            onUpdate: (self) => {
              const p = Math.max(0, Math.min(1, self.progress));
              setAnatomyProgress(Math.max(0.18, p));
              if (Date.now() > manualStageLockRef.current) {
                const stageIdx = Math.min(3, Math.floor(p * 4));
                setActiveAnatomyStage(stageIdx);
              }
            },
          });
        }
      });

      return () => mm.revert();
    },
    { scope: pageRef },
  );

  // Hitungan kasus per kode gedung dari /api/metrics
  const countsByCode = useMemo(() => {
    const map = new Map<string, number>();
    if (metrics?.byLocation) {
      for (const entry of metrics.byLocation) {
        map.set(entry.kodeGedung, entry.jumlah);
      }
    }
    return map;
  }, [metrics]);

  // Item spesimen untuk Peta Sektor Kampus (memprioritaskan barang berfoto di sektor aktif)
  const specimenItem = useMemo<ItemPublic | null>(() => {
    if (recentItems.length === 0) return null;

    const matchesSector = (item: ItemPublic) => {
      const code = item.location?.kodeGedung ?? "";
      if (activeSectorCode === "FT-03") {
        return (
          code === "FT-03" ||
          code === "FEB-04" ||
          code === "PARKIR-08" ||
          code === "KANTIN-07" ||
          code === "MASJID-09"
        );
      }
      return code === activeSectorCode;
    };

    const sectorItems = recentItems.filter(matchesSector);
    const withPhotoFound = sectorItems.find(
      (i) => i.fotoUrl && i.tipe === "TEMUAN",
    );
    if (withPhotoFound) return withPhotoFound;

    const withPhotoAny = sectorItems.find((i) => i.fotoUrl);
    if (withPhotoAny) return withPhotoAny;

    if (sectorItems.length > 0) return sectorItems[0];

    return recentItems.find((i) => i.fotoUrl) ?? recentItems[0];
  }, [recentItems, activeSectorCode]);

  // 4 kartu untuk Section 01 "Laporan Terbaru di Lingkungan Kampus"
  const filteredRecentCards = useMemo(() => {
    const filtered =
      recentFilter === "ALL"
        ? recentItems
        : recentItems.filter((item) => item.tipe === recentFilter);

    // Prioritaskan item berfoto dokumenter di baris teratas agar komposisi setia pada comp
    const withPhoto = filtered.filter((i) => Boolean(i.fotoUrl));
    const withoutPhoto = filtered.filter((i) => !i.fotoUrl);
    return [...withPhoto, ...withoutPhoto].slice(0, 4);
  }, [recentItems, recentFilter]);

  const handleSearchSubmit = (event: FormEvent) => {
    event.preventDefault();
    const params = new URLSearchParams();
    if (searchQuery.trim()) params.set("q", searchQuery.trim());
    if (selectedBuilding) params.set("gedung", selectedBuilding);
    const qs = params.toString();
    navigate(qs ? `/katalog?${qs}` : "/katalog");
  };

  const handleSelectAnatomyStage = (idx: number) => {
    manualStageLockRef.current = Date.now() + 2600;
    setActiveAnatomyStage(idx);
    setAnatomyProgress((idx + 1) / 4);
  };

  const hilangDisplay = metrics
    ? String(metrics.hilangAktif).padStart(3, "0")
    : "042";
  const temuanDisplay = metrics
    ? String(metrics.temuanMenunggu).padStart(3, "0")
    : "028";
  const returnRateDisplay = metrics
    ? `${metrics.tingkatPengembalianPersen.toFixed(1)}%`
    : "84.6%";
  const lsnDisplay = metrics ? formatLsnHex(metrics.latestLsn) : "0x04A9";

  return (
    <div ref={pageRef} className="w-full">
      {/* ====================================================================
       * HERO ASIMETRIS 1440px (840px Kanvas Alabaster | 600px Zaitun Veteran)
       * ==================================================================== */}
      <section className="w-full border-b border-[var(--border-hairline)]">
        <div className="mx-auto grid max-w-[1440px] grid-cols-1 lg:grid-cols-[minmax(0,840fr)_minmax(0,600fr)]">
          {/* KIRI: Arsip Kampus, Pencarian Aktif & Strip Telemetri Terkalibrasi */}
          <div className="flex flex-col justify-between bg-[var(--bg-canvas)]">
            <div className="px-5 pt-6 pb-8 sm:px-8 sm:pt-8 lg:px-10 lg:pt-8 lg:pb-10">
              {/* Baris Koordinat Kampus */}
              <div
                data-hero-reveal
                className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-hairline)] pb-4 font-mono-data text-[11px] font-medium tracking-[0.08em] uppercase"
              >
                <span className="text-[var(--text-muted)]">
                  <span className="hidden sm:inline">
                    {COPY.showcase.coordinates}
                  </span>
                  <span className="sm:hidden">
                    {COPY.showcase.mobileCoordinates}
                  </span>
                </span>
                <span className="hidden sm:inline text-[var(--brand-accent-text)]">
                  {COPY.showcase.archiveSemester}
                </span>
              </div>

              {/* Headline Display 3 Baris (Source Serif 4 + Italic) */}
              <h1
                data-hero-reveal
                className="mt-7 font-display text-[38px] sm:text-[52px] xl:text-[62px] font-semibold leading-[1.06] tracking-[-0.025em] text-[var(--text-primary)]"
              >
                <span className="block">{COPY.showcase.headline.line1}</span>
                <span className="block italic font-medium text-[var(--brand-primary)]">
                  <span className="hidden sm:inline">
                    {COPY.showcase.headline.line2Italic}
                  </span>
                  <span className="sm:hidden">
                    {COPY.showcase.headline.line2MobileItalic}
                  </span>
                </span>
                <span className="block">{COPY.showcase.headline.line3}</span>
              </h1>

              {/* Subcopy Taktis */}
              <p
                data-hero-reveal
                className="mt-5 max-w-[54ch] text-[15px] sm:text-[16px] leading-[1.6] text-[var(--text-secondary)]"
              >
                <span className="hidden sm:inline">
                  {COPY.showcase.subcopyDesktop}
                </span>
                <span className="sm:hidden">{COPY.showcase.subcopyMobile}</span>
              </p>

              {/* Bilah Pencarian Kampus Aktif + Pemilih 9 Gedung */}
              <form
                data-hero-reveal
                onSubmit={handleSearchSubmit}
                aria-label="Pencarian katalog barang kampus UPNVJT"
                className="mt-7 flex flex-col gap-2 rounded-[var(--radius-control)] border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-1.5 shadow-[var(--shadow-subtle)] sm:flex-row sm:items-center"
              >
                <div className="relative flex min-w-0 flex-1 items-center">
                  <Search
                    className="pointer-events-none absolute left-3 h-4 w-4 text-[var(--text-muted)]"
                    aria-hidden="true"
                  />
                  <input
                    type="search"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder={COPY.showcase.search.placeholder}
                    aria-label="Kata kunci pencarian barang"
                    className="h-10 w-full bg-transparent pr-3 pl-9 text-[14px] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none"
                  />
                </div>

                <span
                  aria-hidden="true"
                  className="hidden h-6 w-px shrink-0 bg-[var(--border-hairline)] sm:block"
                />

                <div className="flex min-w-0 items-center gap-2">
                  <select
                    aria-label="Filter gedung kampus"
                    value={selectedBuilding}
                    onChange={(e) => setSelectedBuilding(e.target.value)}
                    className="h-10 min-w-0 w-0 flex-1 truncate rounded-[4px] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-2.5 text-[13.5px] font-medium text-[var(--text-primary)] sm:w-[164px] sm:flex-none sm:border-transparent sm:bg-transparent focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--focus-ring)] cursor-pointer"
                  >
                    <option value="">
                      {COPY.showcase.search.allBuildingsOption}
                    </option>
                    {locations.map((loc) => (
                      <option key={loc.id} value={loc.kodeGedung}>
                        {loc.kodeGedung} · {loc.namaGedung}
                      </option>
                    ))}
                  </select>

                  <Button
                    type="submit"
                    variant="primary"
                    size="md"
                    className="shrink-0"
                  >
                    <span className="hidden sm:inline">
                      {COPY.showcase.search.submitLabel}
                    </span>
                    <span className="sm:hidden">Telusuri</span>
                  </Button>
                </div>
              </form>

              {/* Sektor Aktif Quick-Jump */}
              <div
                data-hero-reveal
                className="mt-4 flex flex-wrap items-center gap-x-2 gap-y-1.5 font-mono-data text-[11px] tracking-[0.04em] text-[var(--text-muted)]"
              >
                <span className="font-semibold uppercase text-[var(--text-secondary)]">
                  {COPY.showcase.search.activeSectorsLabel}
                </span>
                {QUICK_SECTOR_ORDER.map((code, idx) => {
                  const count = countsByCode.get(code) ?? 0;
                  return (
                    <span key={code} className="inline-flex items-center gap-2">
                      {idx > 0 && <span aria-hidden="true">·</span>}
                      <Link
                        to={`/katalog?gedung=${code}`}
                        className="hover:text-[var(--brand-primary)] hover:underline transition-colors"
                      >
                        {QUICK_SECTOR_SHORT_LABELS[code]} ({count})
                      </Link>
                    </span>
                  );
                })}
              </div>

              {/* Shortcut Lab Basis Data */}
              <div data-hero-reveal className="mt-5">
                <Link
                  to="/lab/bab4"
                  className="inline-flex items-center gap-2 rounded-[var(--radius-control)] border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-3.5 py-2 text-[13px] font-medium text-[var(--text-primary)] hover:border-[var(--border-strong)] hover:bg-[var(--bg-subtle-hover)] transition-colors"
                >
                  <span>{COPY.showcase.search.labJumpLabel}</span>
                  <ArrowRight className="h-3.5 w-3.5 text-[var(--brand-primary)]" aria-hidden="true" />
                </Link>
              </div>
            </div>

            {/* Strip Telemetri PostgreSQL Terkalibrasi (4 Slot) */}
            <div
              data-hero-reveal
              className="grid grid-cols-2 sm:grid-cols-4 border-t border-[var(--border-hairline)] bg-[var(--bg-subtle)] divide-y sm:divide-y-0 divide-x divide-[var(--border-hairline)]"
            >
              <div className="px-5 py-5 lg:px-6">
                <div className="font-mono-data text-[28px] xl:text-[32px] font-semibold leading-none tracking-[-0.02em] text-[var(--text-primary)]">
                  {loading ? <SkeletonBlock className="h-8 w-16" /> : hilangDisplay}
                </div>
                <p className="mt-2 font-mono-data text-[11px] font-semibold tracking-[0.06em] uppercase text-[var(--text-secondary)]">
                  {COPY.showcase.telemetry[0].label}
                </p>
                <p className="mt-0.5 text-[12px] text-[var(--text-muted)]">
                  {COPY.showcase.telemetry[0].sublabel}
                </p>
              </div>

              <div className="px-5 py-5 lg:px-6">
                <div className="font-mono-data text-[28px] xl:text-[32px] font-semibold leading-none tracking-[-0.02em] text-[var(--text-primary)]">
                  {loading ? <SkeletonBlock className="h-8 w-16" /> : temuanDisplay}
                </div>
                <p className="mt-2 font-mono-data text-[11px] font-semibold tracking-[0.06em] uppercase text-[var(--text-secondary)]">
                  {COPY.showcase.telemetry[1].label}
                </p>
                <p className="mt-0.5 text-[12px] text-[var(--text-muted)]">
                  {COPY.showcase.telemetry[1].sublabel}
                </p>
              </div>

              <div className="px-5 py-5 lg:px-6">
                <div className="font-mono-data text-[28px] xl:text-[32px] font-semibold leading-none tracking-[-0.02em] text-[var(--status-returned)]">
                  {loading ? (
                    <SkeletonBlock className="h-8 w-20" />
                  ) : (
                    returnRateDisplay
                  )}
                </div>
                <p className="mt-2 font-mono-data text-[11px] font-semibold tracking-[0.06em] uppercase text-[var(--text-secondary)]">
                  {COPY.showcase.telemetry[2].label}
                </p>
                <p className="mt-0.5 text-[12px] text-[var(--text-muted)]">
                  {COPY.showcase.telemetry[2].sublabel}
                </p>
              </div>

              <div className="px-5 py-5 lg:px-6">
                <div className="font-mono-data text-[28px] xl:text-[32px] font-semibold leading-none tracking-[-0.02em] text-[var(--brand-accent-text)]">
                  {loading ? <SkeletonBlock className="h-8 w-24" /> : lsnDisplay}
                </div>
                <p className="mt-2 font-mono-data text-[11px] font-semibold tracking-[0.06em] uppercase text-[var(--text-secondary)]">
                  {COPY.showcase.telemetry[3].label}
                </p>
                <p className="mt-0.5 text-[12px] text-[var(--text-muted)]">
                  {metrics?.dbMode === "postgres"
                    ? "Supabase PG · Bab 4"
                    : "PG Demo · Bab 4"}
                </p>
              </div>
            </div>
          </div>

          {/* KANAN: Bidang Zaitun Veteran — Peta Sektor Kampus + Spesimen Dokumenter */}
          <div className="flex flex-col justify-between gap-6 border-t border-[var(--border-ink)] bg-[var(--bg-ink-slab)] bg-surveyor-grid-ink p-5 text-[var(--text-on-ink)] sm:p-7 lg:border-t-0 lg:border-l lg:p-8">
            <div data-hero-reveal>
              {/* Header Peta Sektor */}
              <div className="flex items-center justify-between gap-2 font-mono-data text-[11px] font-medium tracking-[0.08em] uppercase">
                <span className="text-[var(--brand-accent-bright)]">
                  {COPY.showcase.sectorMap.eyebrowLeft}
                </span>
                <span className="text-[var(--text-on-ink-muted)]">
                  {COPY.showcase.sectorMap.eyebrowRight}
                </span>
              </div>

              {/* Grid 2x2 Sektor Kampus dengan sumbu potong kartografi */}
              <div className="relative mt-5 grid grid-cols-2 gap-3.5 sm:gap-4">
                <span
                  aria-hidden="true"
                  className="pointer-events-none hidden sm:block absolute inset-y-2 left-1/2 w-px -translate-x-1/2 bg-[var(--border-ink)]/70"
                />
                <span
                  aria-hidden="true"
                  className="pointer-events-none hidden sm:block absolute inset-x-2 top-1/2 h-px -translate-y-1/2 bg-[var(--border-ink)]/70"
                />

                {COPY.showcase.sectorMap.featuredZones.map((zone) => {
                  const isSelected = activeSectorCode === zone.kodeGedung;
                  const caseCount =
                    zone.kodeGedung === "FT-03"
                      ? (countsByCode.get("FT-03") ?? 0) +
                        (countsByCode.get("FEB-04") ?? 0) +
                        (countsByCode.get("PARKIR-08") ?? 0)
                      : (countsByCode.get(zone.kodeGedung) ?? 0);

                  return (
                    <button
                      key={zone.kodeGedung}
                      type="button"
                      onClick={() => setActiveSectorCode(zone.kodeGedung)}
                      aria-pressed={isSelected}
                      className={[
                        "relative flex flex-col justify-between rounded-[var(--radius-card)] border p-3.5 sm:p-4 text-left transition-colors duration-200 cursor-pointer",
                        "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--brand-accent-bright)]",
                        isSelected
                          ? "border-[var(--brand-accent-bright)] bg-[var(--bg-ink-elevated)]"
                          : "border-[var(--border-ink)] bg-[var(--bg-ink-card)]/65 hover:border-[var(--brand-accent-bright)]/60 hover:bg-[var(--bg-ink-elevated)]/60",
                      ].join(" ")}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <span
                          className={[
                            "font-mono-data text-[11px] font-semibold tracking-[0.06em] uppercase",
                            isSelected
                              ? "text-[var(--brand-accent-bright)]"
                              : "text-[var(--text-on-ink-muted)]",
                          ].join(" ")}
                        >
                          {zone.tag}
                        </span>
                        <span
                          aria-hidden="true"
                          className={[
                            "mt-0.5 h-2 w-2 shrink-0 rounded-full",
                            isSelected
                              ? "bg-[var(--brand-accent-bright)]"
                              : "bg-[var(--text-on-ink-muted)]/55",
                          ].join(" ")}
                        />
                      </div>

                      <p className="mt-2.5 font-display text-[17px] sm:text-[19px] font-semibold leading-snug text-[var(--text-on-ink)]">
                        {zone.title}
                      </p>

                      <p className="mt-3 font-mono-data text-[11px] text-[var(--text-on-ink-muted)]">
                        {String(caseCount).padStart(2, "0")} kasus ·{" "}
                        {isSelected ? "sektor dipilih" : "klik pratinjau"}
                      </p>
                    </button>
                  );
                })}
              </div>

              <div className="mt-3.5 flex items-center justify-between gap-2 font-mono-data text-[11px] tracking-[0.06em] uppercase text-[var(--text-on-ink-muted)]">
                <span>{COPY.showcase.sectorMap.helperCaption}</span>
                <Link
                  to={`/katalog?gedung=${activeSectorCode}`}
                  className="shrink-0 text-[var(--brand-accent-bright)] hover:underline"
                >
                  Filter {activeSectorCode}
                </Link>
              </div>
            </div>

            {/* Kartu Spesimen Dokumenter Live (4:3) */}
            <div
              data-hero-reveal
              className="rounded-[var(--radius-card)] border border-[var(--border-ink)] bg-[var(--bg-ink-card)] p-4 sm:p-5"
            >
              <AnimatePresence mode="wait">
                {loading ? (
                  <motion.div
                    key="specimen-skeleton"
                    initial={{ opacity: 0.4 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    className="space-y-3"
                  >
                    <SkeletonBlock className="h-3 w-48 bg-[var(--bg-ink-elevated)]" />
                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-[190px_1fr]">
                      <SkeletonBlock className="aspect-[4/3] w-full bg-[var(--bg-ink-elevated)]" />
                      <div className="space-y-2.5">
                        <SkeletonBlock className="h-5 w-4/5 bg-[var(--bg-ink-elevated)]" />
                        <SkeletonBlock className="h-3.5 w-full bg-[var(--bg-ink-elevated)]" />
                        <SkeletonBlock className="h-3.5 w-3/4 bg-[var(--bg-ink-elevated)]" />
                      </div>
                    </div>
                  </motion.div>
                ) : specimenItem ? (
                  <motion.div
                    key={`specimen-${specimenItem.id}-${activeSectorCode}`}
                    initial={{ opacity: 0, y: 6 }}
                    animate={{
                      opacity: 1,
                      y: 0,
                      transition: { duration: DURATION_OPERATE, ease: EASE_DECEL },
                    }}
                    exit={{
                      opacity: 0,
                      y: -4,
                      transition: {
                        duration: DURATION_EXIT_OPERATE,
                        ease: EASE_EXIT,
                      },
                    }}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 font-mono-data text-[11px] tracking-[0.06em] uppercase">
                      <span className="text-[var(--brand-accent-bright)]">
                        {specimenItem.tipe === "HILANG"
                          ? "LAPORAN HILANG"
                          : COPY.showcase.sectorMap.specimen.headerPrefix}{" "}
                        · SEKTOR {specimenItem.location?.kodeGedung ?? activeSectorCode} ·{" "}
                        {formatRelativeTimeId(specimenItem.waktuKejadian)}
                      </span>
                      <span className="text-[var(--text-on-ink-muted)]">
                        TX #{1000 + specimenItem.id}
                      </span>
                    </div>

                    <div className="mt-3.5 grid grid-cols-1 items-center gap-4 sm:grid-cols-[196px_1fr]">
                      <ItemPhotoPlate
                        src={specimenItem.fotoUrl}
                        alt={specimenItem.namaBarang}
                        category={specimenItem.kategori}
                        buildingCode={specimenItem.location?.kodeGedung}
                        onInk
                        priority
                      />

                      <div className="min-w-0">
                        <h2 className="font-display text-[19px] sm:text-[21px] font-semibold leading-snug text-[var(--text-on-ink)]">
                          {specimenItem.namaBarang}
                        </h2>
                        <p className="mt-2 line-clamp-3 text-[13px] leading-relaxed text-[var(--text-on-ink-muted)]">
                          {specimenItem.deskripsiPublik}
                        </p>
                        <p className="mt-3 inline-flex items-center gap-1.5 text-[12px] font-medium text-[var(--brand-accent-bright)]">
                          <Lock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                          <span>
                            {COPY.showcase.sectorMap.specimen.privacyBadge}
                          </span>
                        </p>
                      </div>
                    </div>

                    <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border-ink)] pt-3 text-[12.5px]">
                      <span className="text-[var(--text-on-ink-muted)]">
                        {specimenItem.kategori} ·{" "}
                        {specimenItem.location?.namaGedung ?? "UPNVJT"}
                      </span>
                      <Link
                        to={`/katalog/${specimenItem.id}`}
                        className="inline-flex items-center gap-1.5 font-medium text-[var(--brand-accent-bright)] hover:underline"
                      >
                        <span>{COPY.showcase.sectorMap.specimen.detailCta}</span>
                        <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                      </Link>
                    </div>
                  </motion.div>
                ) : (
                  <p className="text-[13px] text-[var(--text-on-ink-muted)]">
                    Belum ada spesimen laporan pada sektor ini.
                  </p>
                )}
              </AnimatePresence>
            </div>
          </div>
        </div>
      </section>

      {/* ====================================================================
       * SECTION 01: LAPORAN TERBARU DI LINGKUNGAN KAMPUS (4-Kolom Dokumenter)
       * ==================================================================== */}
      <section className="w-full bg-[var(--bg-canvas)] py-14 sm:py-16 lg:py-20">
        <div className="mx-auto max-w-[1440px] px-5 sm:px-8 lg:px-10">
          {errorMsg && (
            <div className="mb-6">
              <InlineErrorBanner
                title={COPY.states.error.network.title}
                message={errorMsg}
                onRetry={() => void loadShowcaseData()}
                retrying={loading}
              />
            </div>
          )}

          <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
            <div>
              <p className="font-mono-data text-[11px] font-medium tracking-[0.08em] uppercase text-[var(--brand-accent-text)]">
                {COPY.showcase.recentSection.eyebrow}
              </p>
              <h2 className="mt-2 font-display text-[28px] sm:text-[36px] font-semibold leading-[1.14] tracking-[-0.02em] text-[var(--text-primary)]">
                {COPY.showcase.recentSection.heading}
              </h2>
            </div>

            <div className="flex flex-wrap items-center gap-3 sm:gap-4">
              <SegmentedTabs<RecentFilter>
                layoutId="showcase-recent-tabs"
                ariaLabel="Filter jenis laporan terbaru"
                size="sm"
                value={recentFilter}
                onChange={setRecentFilter}
                options={[
                  { value: "ALL", label: COPY.showcase.recentSection.tabs.all },
                  {
                    value: "TEMUAN",
                    label: COPY.showcase.recentSection.tabs.found,
                  },
                  {
                    value: "HILANG",
                    label: COPY.showcase.recentSection.tabs.lost,
                  },
                ]}
              />

              <Link
                to="/katalog"
                className="inline-flex items-center gap-1.5 text-[13.5px] font-semibold text-[var(--brand-primary)] hover:text-[var(--brand-primary-hover)] hover:underline"
              >
                <span>{COPY.showcase.recentSection.openCatalogCta}</span>
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            </div>
          </div>

          <div className="mt-7">
            {loading ? (
              <SkeletonCardGrid count={4} />
            ) : filteredRecentCards.length === 0 ? (
              <EmptyState
                title={COPY.states.empty.catalogFiltered.title}
                description={COPY.states.empty.catalogFiltered.description}
                actionLabel="Tampilkan Semua Laporan"
                onAction={() => setRecentFilter("ALL")}
              />
            ) : (
              <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
                {filteredRecentCards.map((item) => {
                  const displayStatus =
                    item.status === "RETURNED"
                      ? "DIKEMBALIKAN"
                      : item.status === "CLAIMED"
                        ? "VERIFIKASI"
                        : item.tipe;

                  const footerStatusNote =
                    item.status === "RETURNED"
                      ? COPY.portal.catalog.card.returnedNote
                      : item.status === "CLAIMED"
                        ? COPY.portal.catalog.card.claimPendingNote
                        : item.tipe === "TEMUAN"
                          ? COPY.portal.catalog.card.privacyActive
                          : COPY.portal.catalog.card.waitingMatchNote;

                  return (
                    <Link
                      key={item.id}
                      to={`/katalog/${item.id}`}
                      className="card-interactive block rounded-[var(--radius-card)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--focus-ring)]"
                    >
                      <article className="card-surface flex h-full flex-col overflow-hidden rounded-[var(--radius-card)] border border-[var(--border-hairline)] bg-[var(--bg-surface)]">
                        <ItemPhotoPlate
                          src={item.fotoUrl}
                          alt={item.namaBarang}
                          category={item.kategori}
                          buildingCode={item.location?.kodeGedung}
                          framed={false}
                        />

                        <div className="flex flex-1 flex-col p-4">
                          <div className="flex flex-wrap items-center gap-x-1.5 gap-y-1 font-mono-data text-[11px] text-[var(--text-muted)]">
                            <StatusLabel
                              status={displayStatus}
                              showMarker={false}
                            />
                            <span aria-hidden="true">·</span>
                            <span>{item.location?.kodeGedung ?? "UPNVJT"}</span>
                            <span aria-hidden="true">·</span>
                            <span>
                              {formatRelativeTimeId(item.waktuKejadian)}
                            </span>
                          </div>

                          <h3 className="mt-2 line-clamp-2 font-body text-[15.5px] font-semibold leading-snug text-[var(--text-primary)]">
                            {item.namaBarang}
                          </h3>

                          <p className="mt-1 text-[13px] text-[var(--text-secondary)]">
                            {item.kategori} ·{" "}
                            {item.location?.namaGedung ?? "Kampus UPNVJT"}
                          </p>

                          <div className="mt-auto pt-4">
                            <div className="flex items-center justify-between gap-2 border-t border-[var(--border-hairline)] pt-3 text-[12px]">
                              <span
                                className={
                                  item.status === "CLAIMED"
                                    ? "font-medium text-[var(--status-pending)]"
                                    : item.status === "RETURNED"
                                      ? "font-medium text-[var(--status-returned)]"
                                      : "text-[var(--text-secondary)]"
                                }
                              >
                                {footerStatusNote}
                              </span>
                              <span className="font-mono-data text-[11px] text-[var(--text-muted)]">
                                TX #{1000 + item.id}
                              </span>
                            </div>
                          </div>
                        </div>
                      </article>
                    </Link>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </section>

      {/* ====================================================================
       * SECTION 02: ANATOMI SATU LAPORAN FINDIT (Lenis + GSAP ScrollTrigger)
       * ==================================================================== */}
      <section
        ref={anatomyRef}
        className="w-full border-y border-[var(--border-ink)] bg-[var(--bg-ink-slab)] bg-surveyor-grid-ink py-14 sm:py-16 lg:py-20 text-[var(--text-on-ink)]"
      >
        <div className="mx-auto max-w-[1440px] px-5 sm:px-8 lg:px-10">
          <div className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
            <div>
              <p className="font-mono-data text-[11px] font-medium tracking-[0.08em] uppercase text-[var(--brand-accent-bright)]">
                {COPY.showcase.anatomySection.eyebrow}
              </p>
              <h2 className="mt-2 max-w-[24ch] font-display text-[30px] sm:text-[38px] font-semibold leading-[1.12] tracking-[-0.02em] text-[var(--text-on-ink)]">
                {COPY.showcase.anatomySection.heading}
              </h2>
            </div>

            {/* Indikator Progres Scroll & Tahap Aktif */}
            <div className="w-full max-w-[280px] rounded-[var(--radius-control)] border border-[var(--border-ink)] bg-[var(--bg-ink-card)] px-4 py-3">
              <div className="flex items-center justify-between font-mono-data text-[11px] font-semibold tracking-[0.07em] uppercase">
                <span className="text-[var(--text-on-ink-muted)]">
                  {COPY.showcase.anatomySection.choreographyLabel}
                </span>
                <span className="text-[var(--brand-accent-bright)]">
                  {COPY.showcase.anatomySection.stagePrefix} 0
                  {activeAnatomyStage + 1} / 04
                </span>
              </div>
              <div className="mt-2.5 h-[3px] w-full overflow-hidden rounded-full bg-[var(--border-ink)]">
                <div
                  className="h-full bg-[var(--brand-accent-bright)] transition-[width] duration-200 ease-out"
                  style={{ width: `${Math.round(anatomyProgress * 100)}%` }}
                />
              </div>
            </div>
          </div>

          {/* 4 Kartu Lapisan PostgreSQL */}
          <div className="mt-8 grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-4">
            {COPY.showcase.anatomySection.stages.map((stage, idx) => {
              const active = idx === activeAnatomyStage;
              return (
                <button
                  key={stage.stepNumber}
                  type="button"
                  onClick={() => handleSelectAnatomyStage(idx)}
                  aria-pressed={active}
                  className={[
                    "flex flex-col justify-between rounded-[var(--radius-card)] border p-5 text-left transition-colors duration-200 cursor-pointer",
                    "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--brand-accent-bright)]",
                    active
                      ? "border-[var(--brand-accent-bright)] bg-[var(--bg-ink-elevated)]"
                      : "border-[var(--border-ink)] bg-[var(--bg-ink-card)]/75 hover:border-[var(--brand-accent-bright)]/55",
                  ].join(" ")}
                >
                  <div>
                    <p
                      className={[
                        "font-mono-data text-[11px] font-semibold tracking-[0.06em] uppercase",
                        active
                          ? "text-[var(--brand-accent-bright)]"
                          : "text-[var(--text-on-ink-muted)]",
                      ].join(" ")}
                    >
                      {stage.eyebrow}
                      {active ? " · AKTIF" : ""}
                    </p>
                    <h3 className="mt-3 font-display text-[20px] font-semibold leading-snug text-[var(--text-on-ink)]">
                      {stage.title}
                    </h3>
                    <p className="mt-2.5 text-[13.5px] leading-relaxed text-[var(--text-on-ink-muted)]">
                      {stage.description}
                    </p>
                  </div>

                  <div className="mt-5 flex items-center justify-between gap-2 border-t border-[var(--border-ink)] pt-3">
                    <span
                      className={[
                        "font-mono-data text-[11px]",
                        active
                          ? "text-[var(--brand-accent-bright)]"
                          : "text-[var(--text-on-ink-muted)]",
                      ].join(" ")}
                    >
                      {stage.monoCaption}
                    </span>
                    <Link
                      to={stage.targetPath}
                      onClick={(e) => e.stopPropagation()}
                      aria-label={`Buka modul ${stage.title}`}
                      className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-[4px] text-[var(--brand-accent-bright)] hover:bg-white/10"
                    >
                      <ArrowRight className="h-3.5 w-3.5" />
                    </Link>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Live Query Plan Snapshot */}
          <div className="mt-6 flex flex-col gap-4 rounded-[var(--radius-card)] border border-[var(--border-ink)] bg-[var(--bg-ink-card)] p-4 sm:p-5 lg:flex-row lg:items-center lg:justify-between">
            <div className="min-w-0">
              <p className="font-mono-data text-[11px] font-semibold tracking-[0.07em] uppercase text-[var(--brand-accent-bright)]">
                {COPY.showcase.anatomySection.querySnapshot.eyebrow}
              </p>
              <pre className="mt-2 overflow-x-auto font-mono-data text-[12px] leading-relaxed text-[var(--text-on-ink)]">
                <code>
                  {COPY.showcase.anatomySection.querySnapshot.sqlLine1}
                  {"\n"}
                  {COPY.showcase.anatomySection.querySnapshot.sqlLine2}
                </code>
              </pre>
            </div>

            <div className="flex shrink-0 flex-wrap items-center gap-6 border-t border-[var(--border-ink)] pt-4 lg:border-t-0 lg:border-l lg:pt-0 lg:pl-6">
              <div>
                <div className="font-mono-data text-[22px] font-semibold leading-none text-[var(--text-on-ink)]">
                  0.42 ms
                </div>
                <div className="mt-1 font-mono-data text-[11px] tracking-[0.06em] uppercase text-[var(--text-on-ink-muted)]">
                  {COPY.showcase.anatomySection.querySnapshot.actualTimeLabel}
                </div>
              </div>

              <div>
                <div className="font-mono-data text-[22px] font-semibold leading-none text-[var(--brand-accent-bright)]">
                  14 blks
                </div>
                <div className="mt-1 font-mono-data text-[11px] tracking-[0.06em] uppercase text-[var(--text-on-ink-muted)]">
                  {COPY.showcase.anatomySection.querySnapshot.sharedHitLabel}
                </div>
              </div>

              <Link
                to="/lab/bab5-7"
                className="inline-flex items-center gap-1.5 rounded-[var(--radius-control)] border border-[var(--brand-accent-bright)]/50 bg-[var(--bg-ink-elevated)] px-3.5 py-2 text-[13px] font-semibold text-[var(--brand-accent-bright)] hover:bg-[var(--brand-accent-bright)] hover:text-[#141C16] transition-colors"
              >
                <span>{COPY.showcase.anatomySection.querySnapshot.ctaLabel}</span>
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* ====================================================================
       * SECTION 03: DIREKTORI 2x2 EMPAT LABORATORIUM IF221114
       * ==================================================================== */}
      <section className="w-full bg-[var(--bg-canvas)] py-14 sm:py-16 lg:py-20">
        <div className="mx-auto max-w-[1440px] px-5 sm:px-8 lg:px-10">
          <p className="font-mono-data text-[11px] font-medium tracking-[0.08em] uppercase text-[var(--brand-accent-text)]">
            {COPY.showcase.labsSection.eyebrow}
          </p>
          <h2 className="mt-2 font-display text-[28px] sm:text-[36px] font-semibold leading-[1.14] tracking-[-0.02em] text-[var(--text-primary)]">
            {COPY.showcase.labsSection.heading}
          </h2>

          <div className="mt-7 grid grid-cols-1 overflow-hidden rounded-[var(--radius-card)] border border-[var(--border-hairline)] bg-[var(--bg-surface)] md:grid-cols-2">
            {COPY.showcase.labsSection.cards.map((card, idx) => {
              const borderClasses = [
                idx >= 2 ? "md:border-t" : "",
                idx % 2 === 1 ? "md:border-l" : "",
                idx > 0 ? "border-t md:border-t-0" : "",
              ]
                .filter(Boolean)
                .join(" ");

              return (
                <Link
                  key={card.id}
                  to={card.path}
                  className={[
                    "group flex flex-col justify-between p-6 sm:p-7 border-[var(--border-hairline)] hover:bg-[var(--bg-subtle)]/65 transition-colors duration-150",
                    "focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[var(--focus-ring)]",
                    borderClasses,
                  ].join(" ")}
                >
                  <div>
                    <p className="font-mono-data text-[11px] font-semibold tracking-[0.07em] uppercase text-[var(--brand-accent-text)]">
                      {card.eyebrow}
                    </p>
                    <h3 className="mt-2.5 font-display text-[22px] sm:text-[24px] font-semibold leading-snug text-[var(--text-primary)] group-hover:text-[var(--brand-primary)] transition-colors">
                      {card.title}
                    </h3>
                    <p className="mt-2 max-w-[54ch] text-[14px] leading-relaxed text-[var(--text-secondary)]">
                      {card.description}
                    </p>
                  </div>

                  <span className="mt-5 inline-flex items-center gap-1.5 text-[13.5px] font-semibold text-[var(--brand-primary)]">
                    <span>{card.ctaLabel}</span>
                    <ArrowRight
                      className="h-4 w-4 transition-transform duration-150 group-hover:translate-x-0.5 motion-reduce:group-hover:translate-x-0"
                      aria-hidden="true"
                    />
                  </span>
                </Link>
              );
            })}
          </div>
        </div>
      </section>

      {/* ====================================================================
       * SECTION 04: FOOTER INSTITUSIONAL UPNVJT
       * ==================================================================== */}
      <footer className="w-full border-t border-[var(--border-hairline)] bg-[var(--bg-subtle)]">
        <div className="mx-auto max-w-[1440px] px-5 py-10 sm:px-8 lg:px-10">
          <div className="grid grid-cols-1 gap-8 md:grid-cols-3">
            <div>
              <p className="font-display text-[20px] font-semibold text-[var(--text-primary)]">
                {COPY.brand.fullName}
              </p>
              <p className="mt-2 max-w-[38ch] text-[13.5px] leading-relaxed text-[var(--text-secondary)]">
                {COPY.showcase.footer.description}
              </p>
            </div>

            <div>
              <p className="font-mono-data text-[11px] font-semibold tracking-[0.07em] uppercase text-[var(--text-muted)]">
                {COPY.showcase.footer.workspaceHeading}
              </p>
              <div className="mt-2.5 flex flex-wrap gap-x-3 gap-y-1.5 text-[13.5px] text-[var(--text-secondary)]">
                <Link to="/katalog" className="hover:text-[var(--brand-primary)] hover:underline">
                  Katalog Barang
                </Link>
                <span aria-hidden="true">·</span>
                <Link to="/lapor" className="hover:text-[var(--brand-primary)] hover:underline">
                  Lapor Barang
                </Link>
                <span aria-hidden="true">·</span>
                <Link to="/klaim" className="hover:text-[var(--brand-primary)] hover:underline">
                  Antrean Klaim
                </Link>
              </div>
              <div className="mt-1.5 flex flex-wrap gap-x-3 gap-y-1.5 text-[13.5px] text-[var(--text-secondary)]">
                <Link to="/lab/bab4" className="hover:text-[var(--brand-primary)] hover:underline">
                  Lab Bab 4
                </Link>
                <span aria-hidden="true">·</span>
                <Link to="/lab/bab5-7" className="hover:text-[var(--brand-primary)] hover:underline">
                  Lab Bab 5–7
                </Link>
                <span aria-hidden="true">·</span>
                <Link to="/lab/bab13" className="hover:text-[var(--brand-primary)] hover:underline">
                  Lab Bab 13
                </Link>
                <span aria-hidden="true">·</span>
                <Link to="/lab/bab8-12" className="hover:text-[var(--brand-primary)] hover:underline">
                  Lab Bab 8–12
                </Link>
              </div>
            </div>

            <div>
              <p className="font-mono-data text-[11px] font-semibold tracking-[0.07em] uppercase text-[var(--text-muted)]">
                {COPY.showcase.footer.infraHeading}
              </p>
              <p className="mt-2.5 text-[13.5px] text-[var(--text-secondary)]">
                {COPY.showcase.footer.infraLine1}
              </p>
              <p className="mt-1 text-[13px] text-[var(--text-muted)]">
                {COPY.showcase.footer.infraLine2}
              </p>
            </div>
          </div>

          <div className="mt-8 flex flex-col gap-2 border-t border-[var(--border-hairline)] pt-5 font-mono-data text-[11px] tracking-[0.06em] uppercase text-[var(--text-muted)] sm:flex-row sm:items-center sm:justify-between">
            <span>{COPY.showcase.footer.legalLeft}</span>
            <span>{COPY.showcase.footer.syntheticDisclosure}</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
