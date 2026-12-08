import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import gsap from "gsap";
import { useGSAP } from "@gsap/react";
import { ArrowRight, Search } from "lucide-react";
import type { ItemPublic, Location, MetricsResponse } from "../../shared/types";
import { COPY } from "../content/copy";
import { api, formatRelativeTimeId } from "../lib/api";
import { GSAP_EASE_DECEL, usePrefersReducedMotion } from "../motion/presets";
import { Button } from "../components/ui/Button";
import {
  InlineErrorBanner,
  SkeletonCardGrid,
} from "../components/ui/FeedbackStates";
import { ItemPhotoPlate } from "../components/ui/ItemPhotoPlate";
import { StatusLabel } from "../components/ui/StatusLabel";

gsap.registerPlugin(useGSAP);

interface CampusZoneCard {
  id: string;
  tag: string;
  title: string;
  buildingCodes: string[];
  subtitle: string;
}

const CAMPUS_ZONES: CampusZoneCard[] = [
  {
    id: "fik",
    tag: "FIK-01 · Aktif",
    title: "Gedung FIK",
    buildingCodes: ["FIK-01"],
    subtitle: "Fakultas Ilmu Komputer",
  },
  {
    id: "gkb",
    tag: "GKB-02 · Zona Pusat",
    title: "Gedung Kuliah Bersama",
    buildingCodes: ["GKB-02"],
    subtitle: "Zona Akademik Pusat",
  },
  {
    id: "perpus",
    tag: "PERPUS-05 · Arsip",
    title: "Perpustakaan Pusat",
    buildingCodes: ["PERPUS-05"],
    subtitle: "Ruang Baca & Layanan",
  },
  {
    id: "teknik-bisnis",
    tag: "FT · FEB · Kantin",
    title: "Zona Teknik & Bisnis",
    buildingCodes: ["FT-03", "FEB-04", "KANTIN-07", "PARKIR-08", "MASJID-09", "FISIP-06"],
    subtitle: "Parkir, Kantin & Masjid",
  },
];

function padTwo(n: number): string {
  return String(Math.max(0, n)).padStart(2, "0");
}

export default function ShowcasePage() {
  const navigate = useNavigate();
  const prefersReduced = usePrefersReducedMotion();
  const containerRef = useRef<HTMLDivElement | null>(null);

  const [metrics, setMetrics] = useState<MetricsResponse | null>(null);
  const [locations, setLocations] = useState<Location[]>([]);
  const [items, setItems] = useState<ItemPublic[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [searchQuery, setSearchQuery] = useState("");
  const [selectedBuilding, setSelectedBuilding] = useState("");
  const [activeZoneId, setActiveZoneId] = useState<string>("fik");

  const loadShowcase = async () => {
    setLoading(true);
    setError(null);
    try {
      const [metricsRes, locRes, itemsRes] = await Promise.all([
        api.getMetrics(),
        api.getLocations(),
        api.getItems({ limit: 36 }),
      ]);
      setMetrics(metricsRes);
      setLocations(locRes.locations);
      setItems(itemsRes.items);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Gagal memuat data beranda FindIt UPNVJT.",
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadShowcase();
  }, []);

  useGSAP(
    () => {
      if (prefersReduced) return;
      gsap.from(".hero-reveal", {
        y: 16,
        opacity: 0,
        duration: 0.62,
        stagger: 0.08,
        ease: GSAP_EASE_DECEL,
        clearProps: "transform,opacity",
      });
    },
    { scope: containerRef, dependencies: [prefersReduced] },
  );

  // Hitung kasus per kode gedung
  const countsByCode = useMemo(() => {
    const map = new Map<string, number>();
    if (metrics?.byLocation) {
      for (const loc of metrics.byLocation) {
        map.set(loc.kodeGedung, loc.jumlah);
      }
    }
    return map;
  }, [metrics]);

  // Item sorotan sesuai zona kampus yang dipilih (prioritaskan item berfoto 4:3)
  const activeZone =
    CAMPUS_ZONES.find((z) => z.id === activeZoneId) ?? CAMPUS_ZONES[0];

  const featuredItem = useMemo(() => {
    const inZone = items.filter((item) =>
      activeZone.buildingCodes.includes(item.location?.kodeGedung ?? ""),
    );
    const inZonePhoto = inZone.find((i) => Boolean(i.fotoUrl));
    if (inZonePhoto) return inZonePhoto;
    if (inZone[0]) return inZone[0];
    return items.find((i) => Boolean(i.fotoUrl)) ?? items[0] ?? null;
  }, [items, activeZone]);

  // 4 kartu terbaru di bawah hero — prioritaskan 4 laporan dokumenter berfoto agar katalog tampil hidup
  const latestItems = useMemo(() => {
    const withPhotos = items.filter((i) => Boolean(i.fotoUrl));
    const withoutPhotos = items.filter((i) => !i.fotoUrl);
    return [...withPhotos, ...withoutPhotos].slice(0, 4);
  }, [items]);

  // Sektor populer untuk shortcut pencarian
  const popularBuildings = useMemo(() => {
    const order = ["FIK-01", "GKB-02", "PERPUS-05", "FT-03", "FEB-04", "KANTIN-07"];
    const shortLabels: Record<string, string> = {
      "FIK-01": "Gedung FIK",
      "GKB-02": "GKB",
      "PERPUS-05": "Perpus",
      "FT-03": "FT",
      "FEB-04": "FEB",
      "KANTIN-07": "Kantin",
    };
    return order.map((code) => ({
      code,
      label: shortLabels[code] ?? code,
      count: countsByCode.get(code) ?? 0,
    }));
  }, [countsByCode]);

  const handleHeroSearch = (event: FormEvent) => {
    event.preventDefault();
    const params = new URLSearchParams();
    if (searchQuery.trim()) params.set("q", searchQuery.trim());
    if (selectedBuilding) params.set("kodeGedung", selectedBuilding);
    const qs = params.toString();
    navigate(qs ? `/katalog?${qs}` : "/katalog");
  };

  return (
    <div ref={containerRef} className="w-full">
      {/* ====================================================================
       * 1. HERO SECTION — Split Alabaster & Deep Olive Campus Zone Board
       * ==================================================================== */}
      <section className="border-b border-[var(--border-hairline)] bg-[var(--bg-canvas)]">
        <div className="mx-auto grid max-w-[1440px] grid-cols-1 lg:grid-cols-12">
          {/* Kolom Kiri: Headline, Search Bar & 4 Metrik Operasional */}
          <div className="flex flex-col justify-between px-4 py-10 sm:px-6 lg:col-span-7 lg:px-10 lg:py-14">
            <div>
              <h1 className="hero-reveal font-display text-[36px] font-bold leading-[1.12] tracking-[-0.03em] text-[var(--text-primary)] sm:text-[46px] lg:text-[52px]">
                {COPY.home.heroTitleLine1}
                <br />
                {COPY.home.heroTitleLine2}
              </h1>

              <p className="hero-reveal mt-5 max-w-[54ch] text-[15.5px] leading-relaxed text-[var(--text-secondary)] sm:text-[16px]">
                {COPY.home.heroSubtitle}
              </p>

              {/* Bilah Pencarian Utama */}
              <form
                onSubmit={handleHeroSearch}
                className="hero-reveal mt-7 flex flex-col gap-2 rounded-[var(--radius-card)] border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-2 shadow-[var(--shadow-card)] sm:flex-row sm:items-center"
              >
                <div className="relative flex flex-1 items-center">
                  <Search
                    className="pointer-events-none absolute left-3 h-4 w-4 text-[var(--text-muted)]"
                    aria-hidden="true"
                  />
                  <input
                    type="search"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder={COPY.home.searchPlaceholder}
                    aria-label="Cari barang hilang atau temuan"
                    className="h-11 w-full rounded-[var(--radius-control)] bg-transparent pl-9 pr-3 text-[14px] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none"
                  />
                </div>

                <span
                  aria-hidden="true"
                  className="hidden h-7 w-px bg-[var(--border-hairline)] sm:inline-block"
                />

                <select
                  value={selectedBuilding}
                  onChange={(e) => setSelectedBuilding(e.target.value)}
                  aria-label="Filter gedung kampus"
                  className="h-11 rounded-[var(--radius-control)] bg-[var(--bg-subtle)] px-3 text-[13.5px] font-medium text-[var(--text-primary)] sm:w-[175px] sm:bg-transparent focus:outline-none cursor-pointer"
                >
                  <option value="">Semua Gedung</option>
                  {locations.map((loc) => (
                    <option key={loc.id} value={loc.kodeGedung}>
                      {loc.kodeGedung} — {loc.namaGedung.split("—")[0].trim()}
                    </option>
                  ))}
                </select>

                <Button type="submit" variant="primary" size="lg" className="sm:px-6 font-semibold">
                  {COPY.home.searchCta}
                </Button>
              </form>

              {/* Pintasan Sektor Populer */}
              <div className="hero-reveal mt-4 flex flex-wrap items-center gap-x-2 gap-y-1 text-[12.5px] text-[var(--text-muted)]">
                <span className="font-medium text-[var(--text-secondary)]">Populer:</span>
                {popularBuildings.map((b, idx) => (
                  <span key={b.code} className="inline-flex items-center gap-2">
                    <Link
                      to={`/katalog?kodeGedung=${encodeURIComponent(b.code)}`}
                      className="hover:text-[var(--brand-primary)] hover:underline transition-colors tabular-nums"
                    >
                      {b.label} ({b.count})
                    </Link>
                    {idx < popularBuildings.length - 1 && (
                      <span aria-hidden="true">·</span>
                    )}
                  </span>
                ))}
              </div>
            </div>

            {/* 4 Metrik Operasional Kampus */}
            <div className="hero-reveal mt-10 grid grid-cols-2 gap-y-6 border-t border-[var(--border-hairline)] pt-7 sm:grid-cols-4">
              <div className="pr-4 sm:border-r sm:border-[var(--border-hairline)]">
                <p className="font-display text-[30px] font-bold leading-none tabular-nums text-[var(--text-primary)]">
                  {metrics ? padTwo(metrics.hilangAktif) : "--"}
                </p>
                <p className="mt-2 text-[13px] font-semibold text-[var(--text-primary)]">
                  Hilang Aktif
                </p>
                <p className="mt-0.5 text-[12px] text-[var(--text-muted)]">
                  9 gedung terpantau
                </p>
              </div>

              <div className="pl-4 sm:border-r sm:border-[var(--border-hairline)] sm:px-5">
                <p className="font-display text-[30px] font-bold leading-none tabular-nums text-[var(--text-primary)]">
                  {metrics ? padTwo(metrics.temuanMenunggu) : "--"}
                </p>
                <p className="mt-2 text-[13px] font-semibold text-[var(--text-primary)]">
                  Temuan Menunggu
                </p>
                <p className="mt-0.5 text-[12px] text-[var(--text-muted)]">
                  siap verifikasi klaim
                </p>
              </div>

              <div className="pr-4 sm:border-r sm:border-[var(--border-hairline)] sm:px-5">
                <p className="font-display text-[30px] font-bold leading-none tabular-nums text-[var(--status-returned)]">
                  {metrics ? `${metrics.tingkatPengembalianPersen.toFixed(1)}%` : "--"}
                </p>
                <p className="mt-2 text-[13px] font-semibold text-[var(--text-primary)]">
                  Kembali ke Pemilik
                </p>
                <p className="mt-0.5 text-[12px] text-[var(--text-muted)]">
                  tercatat terverifikasi
                </p>
              </div>

              <div className="pl-4 sm:pl-5">
                <p className="font-display text-[30px] font-bold leading-none tabular-nums text-[var(--brand-accent-text)]">
                  {metrics ? `${metrics.rataDurasiKembaliJam.toFixed(1)} jam` : "--"}
                </p>
                <p className="mt-2 text-[13px] font-semibold text-[var(--text-primary)]">
                  Rata-Rata Kembali
                </p>
                <p className="mt-0.5 text-[12px] text-[var(--text-muted)]">
                  laporan ke serah terima
                </p>
              </div>
            </div>
          </div>

          {/* Kolom Kanan: Panel Zona Kampus Olive + Kartu Pratinjau Spesimen */}
          <div className="bg-[var(--bg-ink-slab)] px-4 py-8 text-[var(--text-on-ink)] sm:px-6 lg:col-span-5 lg:px-8 lg:py-10">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-display text-[17px] font-semibold tracking-[-0.01em] text-[var(--text-on-ink)]">
                {COPY.home.zonesHeading}
              </h2>
              <Link
                to="/katalog"
                className="text-[12.5px] font-medium text-[var(--brand-accent-bright)] hover:underline"
              >
                Lihat 9 gedung
              </Link>
            </div>

            {/* Peta Zona Kampus Interaktif 2x2 */}
            <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
              {CAMPUS_ZONES.map((zone) => {
                const isSelected = zone.id === activeZone.id;
                const totalZoneCount = zone.buildingCodes.reduce(
                  (sum, code) => sum + (countsByCode.get(code) ?? 0),
                  0,
                );
                return (
                  <button
                    key={zone.id}
                    type="button"
                    onClick={() => setActiveZoneId(zone.id)}
                    aria-pressed={isSelected}
                    className={[
                      "rounded-[var(--radius-card)] border p-4 text-left transition-all duration-150 cursor-pointer",
                      "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--brand-accent-bright)]",
                      isSelected
                        ? "border-[var(--brand-accent-bright)] bg-[var(--bg-ink-elevated)]"
                        : "border-[var(--border-ink)] bg-[var(--bg-ink-card)] hover:border-[var(--brand-accent)]/60",
                    ].join(" ")}
                  >
                    <p
                      className={[
                        "text-[11.5px] font-semibold",
                        isSelected
                          ? "text-[var(--brand-accent-bright)]"
                          : "text-[var(--text-on-ink-muted)]",
                      ].join(" ")}
                    >
                      {zone.tag}
                    </p>
                    <p className="mt-1.5 font-display text-[15.5px] font-semibold leading-snug text-[var(--text-on-ink)]">
                      {zone.title}
                    </p>
                    <p className="mt-2.5 text-[12px] tabular-nums text-[var(--text-on-ink-muted)]">
                      {padTwo(totalZoneCount)} kasus · {zone.subtitle}
                    </p>
                  </button>
                );
              })}
            </div>

            {/* Kartu Pratinjau Barang Sorotan di Zona Aktif */}
            {featuredItem && (
              <div className="mt-5 rounded-[var(--radius-card)] border border-[var(--border-ink)] bg-[var(--bg-ink-card)] p-4">
                <div className="flex items-center justify-between gap-2 text-[11.5px] text-[var(--text-on-ink-muted)]">
                  <span className="font-semibold text-[var(--brand-accent-bright)]">
                    {featuredItem.tipe === "TEMUAN" ? "Temuan Terbaru" : "Hilang Terbaru"} ·{" "}
                    {featuredItem.location?.kodeGedung ?? "UPNVJT"} ·{" "}
                    {formatRelativeTimeId(featuredItem.waktuKejadian)}
                  </span>
                  <span className="tabular-nums">ID #{featuredItem.id}</span>
                </div>

                <div className="mt-3.5 grid grid-cols-1 gap-4 sm:grid-cols-12 sm:items-center">
                  <div className="sm:col-span-5">
                    <ItemPhotoPlate
                      src={featuredItem.fotoUrl}
                      alt={featuredItem.namaBarang}
                      category={featuredItem.kategori}
                      buildingCode={featuredItem.location?.kodeGedung}
                      onInk
                      priority
                    />
                  </div>
                  <div className="sm:col-span-7">
                    <h3 className="font-display text-[16.5px] font-bold leading-snug text-[var(--text-on-ink)]">
                      {featuredItem.namaBarang}
                    </h3>
                    <p className="mt-1.5 line-clamp-2 text-[13px] leading-relaxed text-[var(--text-on-ink-muted)]">
                      {featuredItem.deskripsiPublik}
                    </p>
                    <p className="mt-2 text-[11.5px] text-[var(--text-on-ink-muted)]">
                      Pertanyaan verifikasi rahasia aktif
                    </p>
                  </div>
                </div>

                <div className="mt-4 flex items-center justify-between border-t border-[var(--border-ink)] pt-3 text-[12.5px]">
                  <span className="text-[var(--text-on-ink-muted)]">
                    {featuredItem.kategori} · {featuredItem.location?.namaGedung.split("—")[0].trim()}
                  </span>
                  <Link
                    to={`/katalog/${featuredItem.id}`}
                    className="inline-flex items-center gap-1 font-semibold text-[var(--brand-accent-bright)] hover:underline"
                  >
                    <span>Detail & Ajukan Klaim</span>
                    <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </Link>
                </div>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* ====================================================================
       * 2. BARANG HILANG & TEMUAN TERBARU (4-Column Grid)
       * ==================================================================== */}
      <section className="mx-auto max-w-[1440px] px-4 py-12 sm:px-6 lg:px-10 lg:py-14">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
          <h2 className="font-display text-[26px] font-bold tracking-[-0.02em] text-[var(--text-primary)] sm:text-[28px]">
            {COPY.home.latestHeading}
          </h2>
          <Link
            to="/katalog"
            className="inline-flex items-center gap-1.5 text-[14px] font-semibold text-[var(--brand-primary)] hover:underline"
          >
            <span>{COPY.home.latestLink}</span>
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </div>

        {error && (
          <div className="mt-6">
            <InlineErrorBanner
              message={error}
              onRetry={() => void loadShowcase()}
            />
          </div>
        )}

        {loading ? (
          <div className="mt-6">
            <SkeletonCardGrid count={4} />
          </div>
        ) : (
          <div className="mt-6 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {latestItems.map((item) => {
              const statusKey =
                item.status === "RETURNED"
                  ? "DIKEMBALIKAN"
                  : item.status === "CLAIMED"
                    ? "VERIFIKASI"
                    : item.tipe;
              return (
                <Link
                  key={item.id}
                  to={`/katalog/${item.id}`}
                  className="card-interactive group block rounded-[var(--radius-card)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--focus-ring)]"
                >
                  <article className="card-surface flex h-full flex-col overflow-hidden rounded-[var(--radius-card)] border border-[var(--border-hairline)] bg-[var(--bg-surface)] shadow-[var(--shadow-card)]">
                    <ItemPhotoPlate
                      src={item.fotoUrl}
                      alt={item.namaBarang}
                      category={item.kategori}
                      buildingCode={item.location?.kodeGedung}
                      framed={false}
                      priority
                      className="border-b border-[var(--border-hairline)]"
                    />
                    <div className="flex flex-1 flex-col p-4">
                      <div className="flex items-center gap-1.5 text-[11.5px] text-[var(--text-muted)]">
                        <StatusLabel status={statusKey} showMarker={false} />
                        <span>·</span>
                        <span className="font-medium tabular-nums">
                          {item.location?.kodeGedung ?? "UPNVJT"}
                        </span>
                        <span>·</span>
                        <span className="truncate">
                          {formatRelativeTimeId(item.waktuKejadian)}
                        </span>
                      </div>

                      <h3 className="mt-2 line-clamp-2 font-display text-[15.5px] font-bold leading-snug text-[var(--text-primary)] group-hover:text-[var(--brand-primary)] transition-colors">
                        {item.namaBarang}
                      </h3>

                      <p className="mt-1.5 text-[13px] text-[var(--text-secondary)]">
                        {item.kategori} · {item.location?.namaGedung.split("—")[0].trim()}
                      </p>

                      <div className="mt-auto flex items-center justify-between border-t border-[var(--border-hairline)] pt-3 text-[12px] text-[var(--text-muted)]">
                        <span className="truncate">
                          {item.status === "CLAIMED"
                            ? "Klaim sedang diverifikasi"
                            : item.status === "RETURNED"
                              ? "Serah terima selesai"
                              : "Verifikasi rahasia aktif"}
                        </span>
                        <span className="shrink-0 font-semibold tabular-nums text-[var(--text-secondary)]">
                          ID #{item.id}
                        </span>
                      </div>
                    </div>
                  </article>
                </Link>
              );
            })}
          </div>
        )}
      </section>

      {/* ====================================================================
       * 3. EMPAT LANGKAH MUDAH MENGEMBALIKAN BARANG (Deep Olive Band)
       * ==================================================================== */}
      <section className="bg-[var(--bg-ink-slab)] py-14 text-[var(--text-on-ink)]">
        <div className="mx-auto max-w-[1440px] px-4 sm:px-6 lg:px-10">
          <h2 className="font-display text-[26px] font-bold tracking-[-0.02em] text-[var(--text-on-ink)] sm:text-[28px]">
            {COPY.home.workflowHeading}
          </h2>

          <div className="mt-7 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {COPY.home.workflowSteps.map((step) => {
              const highlighted = "highlight" in step && step.highlight;
              return (
                <div
                  key={step.tag}
                  className={[
                    "rounded-[var(--radius-card)] border p-6",
                    highlighted
                      ? "border-[var(--brand-accent-bright)] bg-[var(--bg-ink-elevated)]"
                      : "border-[var(--border-ink)] bg-[var(--bg-ink-card)]",
                  ].join(" ")}
                >
                  <p className="text-[12px] font-semibold text-[var(--brand-accent-bright)]">
                    {step.tag}
                  </p>
                  <h3 className="mt-2 font-display text-[17px] font-bold leading-snug text-[var(--text-on-ink)]">
                    {step.title}
                  </h3>
                  <p className="mt-3 text-[13.5px] leading-relaxed text-[var(--text-on-ink-muted)]">
                    {step.body}
                  </p>
                </div>
              );
            })}
          </div>
        </div>
      </section>
    </div>
  );
}
