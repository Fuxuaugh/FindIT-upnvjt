import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { ArrowLeft, ArrowRight, Search, X } from "lucide-react";
import {
  ITEM_CATEGORIES,
  type ItemCategory,
  type ItemPublic,
  type ItemType,
  type Location,
  type MetricsResponse,
} from "../../shared/types";
import { COPY } from "../content/copy";
import { api, formatRelativeTimeId } from "../lib/api";
import { Button } from "../components/ui/Button";
import {
  EmptyState,
  InlineErrorBanner,
  SkeletonCardGrid,
} from "../components/ui/FeedbackStates";
import { ItemPhotoPlate } from "../components/ui/ItemPhotoPlate";
import { SegmentedTabs } from "../components/ui/SegmentedTabs";
import { StatusLabel } from "../components/ui/StatusLabel";

type TypeFilter = "ALL" | ItemType;
type SortMode = "newest" | "oldest" | "name";

const PAGE_SIZE = 12;

export default function CatalogPage() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

  const initialQ = searchParams.get("q") ?? "";
  const initialKode = searchParams.get("kodeGedung") ?? "";
  const initialKategori = (searchParams.get("kategori") as ItemCategory | "") ?? "";
  const initialTipe = (searchParams.get("tipe") as TypeFilter) || "ALL";

  const [queryText, setQueryText] = useState(initialQ);
  const [debouncedQ, setDebouncedQ] = useState(initialQ);
  const [kodeGedung, setKodeGedung] = useState(initialKode);
  const [kategori, setKategori] = useState<ItemCategory | "">(initialKategori);
  const [tipe, setTipe] = useState<TypeFilter>(
    initialTipe === "HILANG" || initialTipe === "TEMUAN" ? initialTipe : "ALL",
  );
  const [sortMode, setSortMode] = useState<SortMode>("newest");
  const [page, setPage] = useState(1);

  const [locations, setLocations] = useState<Location[]>([]);
  const [metrics, setMetrics] = useState<MetricsResponse | null>(null);
  const [items, setItems] = useState<ItemPublic[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Sinkronisasi debounce kata kunci
  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedQ(queryText.trim());
      setPage(1);
    }, 220);
    return () => window.clearTimeout(timer);
  }, [queryText]);

  // Sinkronisasi URL query params
  useEffect(() => {
    const next = new URLSearchParams();
    if (debouncedQ) next.set("q", debouncedQ);
    if (kodeGedung) next.set("kodeGedung", kodeGedung);
    if (kategori) next.set("kategori", kategori);
    if (tipe !== "ALL") next.set("tipe", tipe);
    setSearchParams(next, { replace: true });
  }, [debouncedQ, kodeGedung, kategori, tipe, setSearchParams]);

  // Muat daftar lokasi & metrik sekali
  useEffect(() => {
    let active = true;
    void Promise.all([api.getLocations(), api.getMetrics()])
      .then(([locRes, metRes]) => {
        if (!active) return;
        setLocations(locRes.locations);
        setMetrics(metRes);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const loadItems = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.getItems({
        q: debouncedQ || undefined,
        kodeGedung: kodeGedung || undefined,
        kategori: kategori || undefined,
        tipe: tipe === "ALL" ? undefined : tipe,
        limit: 200,
      });
      setItems(res.items);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Gagal memuat katalog barang.",
      );
    } finally {
      setLoading(false);
    }
  }, [debouncedQ, kodeGedung, kategori, tipe]);

  useEffect(() => {
    void loadItems();
  }, [loadItems]);

  const countByBuilding = useMemo(() => {
    const map = new Map<string, number>();
    if (metrics?.byLocation) {
      for (const b of metrics.byLocation) {
        map.set(b.kodeGedung, b.jumlah);
      }
    }
    return map;
  }, [metrics]);

  const sortedItems = useMemo(() => {
    const list = [...items];
    if (sortMode === "oldest") {
      list.sort(
        (a, b) =>
          new Date(a.waktuKejadian).getTime() - new Date(b.waktuKejadian).getTime(),
      );
    } else if (sortMode === "name") {
      list.sort((a, b) => a.namaBarang.localeCompare(b.namaBarang, "id-ID"));
    } else {
      list.sort(
        (a, b) =>
          new Date(b.waktuKejadian).getTime() - new Date(a.waktuKejadian).getTime(),
      );
    }
    return list;
  }, [items, sortMode]);

  const totalPages = Math.max(1, Math.ceil(sortedItems.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const visibleItems = useMemo(() => {
    const start = (safePage - 1) * PAGE_SIZE;
    return sortedItems.slice(start, start + PAGE_SIZE);
  }, [sortedItems, safePage]);

  const temuanCount = useMemo(
    () => items.filter((i) => i.tipe === "TEMUAN").length,
    [items],
  );
  const hilangCount = useMemo(
    () => items.filter((i) => i.tipe === "HILANG").length,
    [items],
  );

  const selectedLocationObj = locations.find((l) => l.kodeGedung === kodeGedung);
  const hasActiveFilter = Boolean(
    debouncedQ || kodeGedung || kategori || tipe !== "ALL",
  );

  const resetAllFilters = () => {
    setQueryText("");
    setDebouncedQ("");
    setKodeGedung("");
    setKategori("");
    setTipe("ALL");
    setSortMode("newest");
    setPage(1);
  };

  return (
    <div className="mx-auto max-w-[1440px] px-4 py-9 sm:px-6 lg:px-10 lg:py-11">
      {/* Header Judul & Pil Ringkasan */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-display text-[30px] font-bold tracking-[-0.025em] text-[var(--text-primary)] sm:text-[34px]">
            {COPY.catalog.title}
          </h1>
          <p className="mt-1.5 text-[14.5px] text-[var(--text-secondary)]">
            {COPY.catalog.subtitle}
          </p>
        </div>
        <div className="inline-flex h-9 items-center self-start rounded-[var(--radius-control)] border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3.5 text-[13px] font-semibold tabular-nums text-[var(--text-secondary)] sm:self-auto">
          {visibleItems.length} dari {sortedItems.length} laporan
        </div>
      </div>

      {/* Bilah Filter Terpadu */}
      <div className="mt-6 flex flex-col gap-3 rounded-[var(--radius-card)] border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-3.5 shadow-[var(--shadow-subtle)] lg:flex-row lg:items-center">
        <div className="relative flex-1">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]"
            aria-hidden="true"
          />
          <input
            type="search"
            value={queryText}
            onChange={(e) => setQueryText(e.target.value)}
            placeholder={COPY.catalog.searchPlaceholder}
            aria-label="Cari barang di katalog"
            className="h-10 w-full rounded-[var(--radius-control)] border border-[var(--border-hairline)] bg-[var(--bg-subtle)] pl-9 pr-3 text-[13.5px] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--brand-primary)] focus:bg-[var(--bg-surface)] focus:outline-none"
          />
        </div>

        <select
          value={kodeGedung}
          onChange={(e) => {
            setKodeGedung(e.target.value);
            setPage(1);
          }}
          aria-label="Filter gedung"
          className="h-10 rounded-[var(--radius-control)] border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 text-[13.5px] font-medium text-[var(--text-primary)] focus:border-[var(--brand-primary)] focus:outline-none cursor-pointer lg:w-[225px]"
        >
          <option value="">
            Semua Gedung Kampus ({metrics?.totalItems ?? sortedItems.length})
          </option>
          {locations.map((loc) => (
            <option key={loc.id} value={loc.kodeGedung}>
              {loc.namaGedung.split("—")[0].trim()} — {loc.kodeGedung} (
              {countByBuilding.get(loc.kodeGedung) ?? 0})
            </option>
          ))}
        </select>

        <select
          value={kategori}
          onChange={(e) => {
            setKategori(e.target.value as ItemCategory | "");
            setPage(1);
          }}
          aria-label="Filter kategori barang"
          className="h-10 rounded-[var(--radius-control)] border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 text-[13.5px] font-medium text-[var(--text-primary)] focus:border-[var(--brand-primary)] focus:outline-none cursor-pointer lg:w-[175px]"
        >
          <option value="">Semua Kategori</option>
          {ITEM_CATEGORIES.map((cat) => (
            <option key={cat} value={cat}>
              {cat}
            </option>
          ))}
        </select>

        <SegmentedTabs<TypeFilter>
          layoutId="catalog-type-tabs"
          size="sm"
          ariaLabel="Filter tipe laporan"
          value={tipe}
          onChange={(next) => {
            setTipe(next);
            setPage(1);
          }}
          options={[
            { value: "ALL", label: "Semua", count: items.length },
            { value: "TEMUAN", label: "Temuan", count: temuanCount },
            { value: "HILANG", label: "Hilang", count: hilangCount },
          ]}
        />

        <select
          value={sortMode}
          onChange={(e) => setSortMode(e.target.value as SortMode)}
          aria-label="Urutkan katalog"
          className="h-10 rounded-[var(--radius-control)] border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 text-[13.5px] font-medium text-[var(--text-primary)] focus:border-[var(--brand-primary)] focus:outline-none cursor-pointer lg:w-[155px]"
        >
          <option value="newest">Urut: Terbaru</option>
          <option value="oldest">Urut: Terlama</option>
          <option value="name">Urut: Nama A–Z</option>
        </select>
      </div>

      {/* Bar Chip Filter Aktif & Legenda Status */}
      <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          {selectedLocationObj && (
            <button
              type="button"
              onClick={() => setKodeGedung("")}
              className="inline-flex h-8 items-center gap-1.5 rounded-[var(--radius-control)] bg-[var(--brand-primary)] px-3 text-[12.5px] font-semibold text-[var(--text-on-brand)] cursor-pointer hover:bg-[var(--brand-primary-hover)] transition-colors"
            >
              <span>
                {selectedLocationObj.namaGedung.split("—")[0].trim()} (
                {countByBuilding.get(selectedLocationObj.kodeGedung) ?? 0})
              </span>
              <X className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          )}
          {kategori && (
            <button
              type="button"
              onClick={() => setKategori("")}
              className="inline-flex h-8 items-center gap-1.5 rounded-[var(--radius-control)] bg-[var(--brand-primary)] px-3 text-[12.5px] font-semibold text-[var(--text-on-brand)] cursor-pointer hover:bg-[var(--brand-primary-hover)] transition-colors"
            >
              <span>{kategori}</span>
              <X className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          )}
          {debouncedQ && (
            <button
              type="button"
              onClick={() => {
                setQueryText("");
                setDebouncedQ("");
              }}
              className="inline-flex h-8 items-center gap-1.5 rounded-[var(--radius-control)] border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 text-[12.5px] font-medium text-[var(--text-primary)] cursor-pointer"
            >
              <span>&ldquo;{debouncedQ}&rdquo;</span>
              <X className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          )}
          {hasActiveFilter && (
            <button
              type="button"
              onClick={resetAllFilters}
              className="text-[12.5px] font-medium text-[var(--text-secondary)] hover:text-[var(--brand-primary)] hover:underline cursor-pointer px-1"
            >
              Reset semua filter
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-4 text-[12.5px] font-medium">
          <StatusLabel status="TEMUAN" />
          <StatusLabel status="HILANG" />
          <StatusLabel status="VERIFIKASI" label="Verifikasi Klaim" />
        </div>
      </div>

      {/* Konten Katalog */}
      {error && (
        <div className="mt-6">
          <InlineErrorBanner message={error} onRetry={() => void loadItems()} />
        </div>
      )}

      {loading ? (
        <div className="mt-6">
          <SkeletonCardGrid count={8} />
        </div>
      ) : visibleItems.length === 0 ? (
        <div className="mt-8">
          <EmptyState
            title={COPY.catalog.emptyTitle}
            description={COPY.catalog.emptyDesc}
            actionLabel={hasActiveFilter ? "Reset Semua Filter" : "Buat Laporan Barang"}
            onAction={
              hasActiveFilter ? resetAllFilters : () => navigate("/lapor")
            }
            secondaryActionLabel={hasActiveFilter ? "Buat Laporan Baru" : undefined}
            onSecondaryAction={
              hasActiveFilter ? () => navigate("/lapor") : undefined
            }
          />
        </div>
      ) : (
        <>
          <div className="mt-6 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {visibleItems.map((item) => {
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

                      <h2 className="mt-2 line-clamp-2 font-display text-[15.5px] font-bold leading-snug text-[var(--text-primary)] group-hover:text-[var(--brand-primary)] transition-colors">
                        {item.namaBarang}
                      </h2>

                      <p className="mt-1.5 text-[13px] text-[var(--text-secondary)]">
                        {item.kategori} · {item.location?.namaGedung.split("—")[0].trim()}
                      </p>

                      <div className="mt-auto flex items-center justify-between border-t border-[var(--border-hairline)] pt-3 text-[12px]">
                        <span
                          className={
                            item.status === "CLAIMED"
                              ? "font-medium text-[var(--status-pending)]"
                              : "text-[var(--text-muted)]"
                          }
                        >
                          {item.status === "CLAIMED"
                            ? `${item.pendingClaimCount || 1} klaim sedang ditinjau`
                            : item.status === "RETURNED"
                              ? "Serah terima selesai"
                              : "Verifikasi rahasia aktif"}
                        </span>
                        <span className="shrink-0 font-semibold tabular-nums text-[var(--text-secondary)] group-hover:text-[var(--brand-primary)]">
                          ID #{item.id} →
                        </span>
                      </div>
                    </div>
                  </article>
                </Link>
              );
            })}
          </div>

          {/* Paginasi */}
          <div className="mt-8 flex flex-col items-center justify-between gap-4 border-t border-[var(--border-hairline)] pt-6 sm:flex-row">
            <p className="text-[13px] tabular-nums text-[var(--text-muted)]">
              Menampilkan {(safePage - 1) * PAGE_SIZE + 1}–
              {Math.min(safePage * PAGE_SIZE, sortedItems.length)} dari{" "}
              {sortedItems.length} laporan di kampus UPNVJT
            </p>

            {totalPages > 1 && (
              <div className="flex items-center gap-1.5">
                <Button
                  variant="secondary"
                  size="sm"
                  disabled={safePage <= 1}
                  leftIcon={<ArrowLeft className="h-3.5 w-3.5" />}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                >
                  Sebelumnya
                </Button>

                {Array.from({ length: Math.min(totalPages, 5) }).map((_, i) => {
                  const startPage = Math.max(
                    1,
                    Math.min(safePage - 2, totalPages - 4),
                  );
                  const pageNum = startPage + i;
                  if (pageNum > totalPages) return null;
                  const active = pageNum === safePage;
                  return (
                    <button
                      key={pageNum}
                      type="button"
                      onClick={() => setPage(pageNum)}
                      aria-current={active ? "page" : undefined}
                      className={[
                        "inline-flex h-8 w-8 items-center justify-center rounded-[var(--radius-control)] text-[13px] font-semibold tabular-nums transition-colors cursor-pointer",
                        active
                          ? "bg-[var(--brand-primary)] text-[var(--text-on-brand)]"
                          : "border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)]",
                      ].join(" ")}
                    >
                      {pageNum}
                    </button>
                  );
                })}

                <Button
                  variant="secondary"
                  size="sm"
                  disabled={safePage >= totalPages}
                  rightIcon={<ArrowRight className="h-3.5 w-3.5" />}
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                >
                  Berikutnya
                </Button>
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}
