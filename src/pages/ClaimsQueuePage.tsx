import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  ExternalLink,
  Lock,
  MessageCircle,
  Search,
  X,
} from "lucide-react";
import type { Claim, ClaimStatus } from "../../shared/types";
import { COPY } from "../content/copy";
import { useAuth } from "../context/AuthContext";
import { api, formatRelativeTimeId } from "../lib/api";
import { Button } from "../components/ui/Button";
import {
  EmptyState,
  InlineErrorBanner,
  SkeletonRows,
  useToast,
} from "../components/ui/FeedbackStates";
import { ItemPhotoPlate } from "../components/ui/ItemPhotoPlate";
import { SegmentedTabs } from "../components/ui/SegmentedTabs";
import { StatusLabel } from "../components/ui/StatusLabel";

type StatusTab = "ALL" | ClaimStatus;

const CLAIMS_PER_PAGE = 6;

export default function ClaimsQueuePage() {
  const navigate = useNavigate();
  const toast = useToast();
  const { user, demoAuthEnabled, loginWithDemo } = useAuth();

  const [claims, setClaims] = useState<Claim[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<StatusTab>("ALL");
  const [searchQuery, setSearchQuery] = useState("");
  const [page, setPage] = useState(1);
  const [processingId, setProcessingId] = useState<number | null>(null);
  const [switchingRole, setSwitchingRole] = useState(false);

  const loadClaims = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.getClaims();
      setClaims(res.claims);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Gagal memuat antrean klaim.",
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadClaims();
  }, [loadClaims]);

  const counts = useMemo(() => {
    return {
      all: claims.length,
      pending: claims.filter((c) => c.statusKlaim === "PENDING").length,
      approved: claims.filter((c) => c.statusKlaim === "APPROVED").length,
      rejected: claims.filter((c) => c.statusKlaim === "REJECTED").length,
    };
  }, [claims]);

  const filteredClaims = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return claims.filter((c) => {
      if (activeTab !== "ALL" && c.statusKlaim !== activeTab) return false;
      if (!q) return true;
      const code = `#clm-${c.id}`;
      const hay = [
        code,
        c.item?.namaBarang ?? "",
        c.claimant?.nama ?? "",
        c.claimant?.npmNim ?? "",
        c.item?.location?.kodeGedung ?? "",
      ]
        .join(" ")
        .toLowerCase();
      return hay.includes(q);
    });
  }, [claims, activeTab, searchQuery]);

  const totalPages = Math.max(1, Math.ceil(filteredClaims.length / CLAIMS_PER_PAGE));
  const safePage = Math.min(page, totalPages);
  const visibleClaims = useMemo(() => {
    const start = (safePage - 1) * CLAIMS_PER_PAGE;
    return filteredClaims.slice(start, start + CLAIMS_PER_PAGE);
  }, [filteredClaims, safePage]);

  const handleResolve = async (claim: Claim, action: "APPROVE" | "REJECT") => {
    setProcessingId(claim.id);
    try {
      const res = await api.resolveClaim(claim.id, { action });
      setClaims((prev) =>
        prev.map((c) => (c.id === claim.id ? res.claim : c)),
      );
      if (action === "APPROVE") {
        toast.success(
          "Klaim disetujui & kontak dibuka",
          `Barang "${claim.item?.namaBarang ?? `#${claim.itemId}`}" kini berstatus Dikembalikan.`,
        );
      } else {
        toast.info(
          "Klaim ditolak",
          "Barang kembali tersedia di katalog aktif untuk pengklaim sah lainnya.",
        );
      }
      void loadClaims();
    } catch (err) {
      toast.error(
        "Verifikasi klaim gagal",
        err instanceof Error ? err.message : "Silakan coba kembali.",
      );
    } finally {
      setProcessingId(null);
    }
  };

  const handleQuickPetugasDemo = async () => {
    setSwitchingRole(true);
    try {
      await loginWithDemo("PETUGAS");
    } catch (err) {
      toast.error(
        "Gagal masuk akun petugas",
        err instanceof Error ? err.message : "Coba masuk melalui halaman Login.",
      );
    } finally {
      setSwitchingRole(false);
    }
  };

  return (
    <div className="mx-auto max-w-[1440px] px-4 py-9 sm:px-6 lg:px-10 lg:py-11">
      {/* Header & Ringkasan 3 Status */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-display text-[30px] font-bold tracking-[-0.025em] text-[var(--text-primary)] sm:text-[34px]">
            {COPY.claims.title}
          </h1>
          <p className="mt-1.5 text-[14.5px] text-[var(--text-secondary)]">
            {COPY.claims.subtitle}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex h-9 items-center rounded-[var(--radius-control)] border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3.5 text-[13px] font-semibold tabular-nums text-[var(--status-pending)]">
            {counts.pending} Menunggu
          </span>
          <span className="inline-flex h-9 items-center rounded-[var(--radius-control)] border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3.5 text-[13px] font-semibold tabular-nums text-[var(--status-returned)]">
            {counts.approved} Disetujui
          </span>
          <span className="inline-flex h-9 items-center rounded-[var(--radius-control)] border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3.5 text-[13px] font-semibold tabular-nums text-[var(--status-lost)]">
            {counts.rejected} Ditolak
          </span>
        </div>
      </div>

      {/* Bar Tab Status & Pencarian */}
      <div className="mt-6 flex flex-col gap-4 border-b border-[var(--border-hairline)] pb-1 md:flex-row md:items-center md:justify-between">
        <SegmentedTabs<StatusTab>
          variant="underline"
          layoutId="claims-status-tabs"
          ariaLabel="Filter status antrean klaim"
          value={activeTab}
          onChange={(next) => {
            setActiveTab(next);
            setPage(1);
          }}
          className="border-b-0"
          options={[
            { value: "ALL", label: "Semua Klaim", count: counts.all },
            { value: "PENDING", label: "Menunggu Verifikasi", count: counts.pending },
            { value: "APPROVED", label: "Disetujui", count: counts.approved },
            { value: "REJECTED", label: "Ditolak", count: counts.rejected },
          ]}
        />

        <div className="relative mb-2 w-full md:mb-1.5 md:w-[300px]">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]"
            aria-hidden="true"
          />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => {
              setSearchQuery(e.target.value);
              setPage(1);
            }}
            placeholder="Cari kode klaim (#CLM) atau nama pengklaim..."
            aria-label="Cari pengajuan klaim"
            className="h-9 w-full rounded-[var(--radius-control)] border border-[var(--border-hairline)] bg-[var(--bg-surface)] pl-9 pr-3 text-[13px] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--brand-primary)] focus:outline-none"
          />
        </div>
      </div>

      {/* Daftar Baris Antrean Klaim */}
      {error && (
        <div className="mt-6">
          <InlineErrorBanner message={error} onRetry={() => void loadClaims()} />
        </div>
      )}

      {loading ? (
        <div className="mt-6">
          <SkeletonRows rows={4} columns={4} label="Memuat antrean klaim..." />
        </div>
      ) : filteredClaims.length === 0 ? (
        <div className="mt-8">
          <EmptyState
            title={COPY.claims.emptyTitle}
            description={COPY.claims.emptyDesc}
            actionLabel="Telusuri Katalog Barang"
            onAction={() => navigate("/katalog")}
          />
        </div>
      ) : (
        <div className="mt-6 space-y-4">
          {visibleClaims.map((claim) => {
            const canVerify = Boolean(
              user &&
                (user.role === "PETUGAS" ||
                  user.role === "ADMIN" ||
                  claim.item?.reporterId === user.id),
            );
            const isPending = claim.statusKlaim === "PENDING";
            const isApproved = claim.statusKlaim === "APPROVED";
            const isBusy = processingId === claim.id;

            const waDigits = claim.claimantWa
              ? claim.claimantWa.replace(/[^0-9]/g, "")
              : "";

            return (
              <article
                key={claim.id}
                className="grid grid-cols-1 gap-5 rounded-[var(--radius-card)] border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5 shadow-[var(--shadow-card)] lg:grid-cols-12 lg:items-stretch"
              >
                {/* Foto 4:3 */}
                <div className="lg:col-span-3 xl:col-span-2">
                  <Link to={`/katalog/${claim.itemId}`} className="block">
                    <ItemPhotoPlate
                      src={claim.item?.fotoUrl}
                      alt={claim.item?.namaBarang ?? `Barang #${claim.itemId}`}
                      category={claim.item?.kategori}
                      buildingCode={claim.item?.location?.kodeGedung}
                    />
                  </Link>
                </div>

                {/* Info Pengklaim & Bukti */}
                <div className="flex flex-col justify-between lg:col-span-6 xl:col-span-7">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <StatusLabel
                        status={claim.statusKlaim}
                        label={
                          isApproved
                            ? "Disetujui · Kontak Dibuka"
                            : isPending
                              ? "Menunggu Verifikasi"
                              : "Ditolak"
                        }
                        appearance="framed"
                      />

                      <span
                        className={[
                          "inline-flex items-center gap-1 rounded-[6px] border px-2.5 py-1 text-[11.5px] font-semibold",
                          claim.jawabanCocok
                            ? "border-[var(--status-returned-border)] bg-[var(--status-returned-bg)] text-[var(--status-returned)]"
                            : "border-[var(--status-lost-border)] bg-[var(--status-lost-bg)] text-[var(--status-lost)]",
                        ].join(" ")}
                      >
                        {claim.jawabanCocok ? (
                          <Check className="h-3 w-3" aria-hidden="true" />
                        ) : (
                          <X className="h-3 w-3" aria-hidden="true" />
                        )}
                        <span>
                          {claim.jawabanCocok
                            ? "Jawaban Verifikasi Cocok"
                            : "Jawaban Verifikasi Tidak Cocok"}
                        </span>
                      </span>

                      <span className="text-[12px] tabular-nums text-[var(--text-muted)]">
                        #CLM-{claim.id} · {claim.item?.location?.kodeGedung ?? "UPNVJT"} ·{" "}
                        {formatRelativeTimeId(claim.createdAt)}
                      </span>
                    </div>

                    <h2 className="mt-2.5 font-display text-[19px] font-bold leading-snug text-[var(--text-primary)]">
                      <Link
                        to={`/katalog/${claim.itemId}`}
                        className="hover:text-[var(--brand-primary)] transition-colors"
                      >
                        {claim.item?.namaBarang ?? `Barang #${claim.itemId}`}
                      </Link>
                    </h2>

                    <p className="mt-1 text-[13px] text-[var(--text-secondary)]">
                      {isApproved ? "Pemilik Terverifikasi" : "Pengklaim"}:{" "}
                      <strong className="font-semibold text-[var(--text-primary)]">
                        {claim.claimant?.nama ?? "Civitas UPNVJT"}
                      </strong>{" "}
                      · NPM{" "}
                      <span className="tabular-nums">
                        {claim.claimant?.npmNim ?? "-"}
                      </span>{" "}
                      · {claim.claimant?.fakultas ?? "UPNVJT"}
                    </p>
                  </div>

                  <div className="mt-3.5 rounded-[var(--radius-control)] border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-4 py-3">
                    <p
                      className={[
                        "text-[11.5px] font-semibold",
                        isApproved
                          ? "text-[var(--status-returned)]"
                          : !claim.jawabanCocok && isPending
                            ? "text-[var(--status-pending)]"
                            : "text-[var(--text-secondary)]",
                      ].join(" ")}
                    >
                      {isApproved
                        ? "Bukti Kepemilikan Terverifikasi"
                        : !claim.jawabanCocok && isPending
                          ? "Bukti Kepemilikan (Perlu Cek Fisik)"
                          : "Bukti Kepemilikan Pengklaim"}
                    </p>
                    <p className="mt-1 text-[13px] leading-relaxed text-[var(--text-primary)]">
                      &ldquo;{claim.buktiKepemilikan}&rdquo;
                    </p>
                    {claim.catatanPetugas && (
                      <p className="mt-2 border-t border-[var(--border-hairline)] pt-2 text-[12px] text-[var(--text-muted)]">
                        Catatan verifikator: {claim.catatanPetugas}
                      </p>
                    )}
                  </div>
                </div>

                {/* Kolom Aksi Verifikasi / Kontak Terbuka */}
                <div className="flex flex-col justify-between border-t border-[var(--border-hairline)] pt-4 lg:col-span-3 lg:border-t-0 lg:border-l lg:pt-0 lg:pl-5">
                  {isApproved ? (
                    <div className="flex h-full flex-col justify-between rounded-[var(--radius-card)] bg-[var(--bg-ink-slab)] p-4 text-[var(--text-on-ink)]">
                      <div>
                        <p className="text-[11.5px] font-semibold text-[var(--brand-accent-bright)]">
                          Kontak Serah Terima Terbuka
                        </p>
                        <p className="mt-1.5 font-display text-[16px] font-bold tabular-nums text-[var(--text-on-ink)]">
                          WA: {claim.claimantWa ?? "+62 896-4630-7518"}
                        </p>
                        <p className="mt-1.5 text-[12px] leading-relaxed text-[var(--text-on-ink-muted)]">
                          Titik temu: Pos Layanan{" "}
                          {claim.item?.location?.kodeGedung ?? "FIK"} Lt. 1 · Jam
                          operasional 08.00–16.00 WIB.
                        </p>
                      </div>

                      <div className="mt-4">
                        {waDigits ? (
                          <a
                            href={`https://wa.me/${waDigits}`}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-[var(--radius-control)] bg-[var(--brand-accent-bright)] px-3 text-[13px] font-bold text-[#141C16] hover:brightness-95 transition-all"
                          >
                            <MessageCircle className="h-4 w-4" aria-hidden="true" />
                            <span>Hubungi via WhatsApp</span>
                            <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                          </a>
                        ) : (
                          <div className="inline-flex h-10 w-full items-center justify-center gap-1.5 rounded-[var(--radius-control)] bg-[var(--brand-accent-bright)] px-3 text-[13px] font-bold text-[#141C16]">
                            <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                            <span>Serah Terima Terverifikasi</span>
                          </div>
                        )}
                      </div>
                    </div>
                  ) : isPending ? (
                    <div className="flex h-full flex-col justify-between gap-3">
                      {canVerify ? (
                        <>
                          <div>
                            {claim.jawabanCocok ? (
                              <>
                                <p className="text-[11.5px] text-[var(--text-muted)]">
                                  Titik Serah Terima Disarankan
                                </p>
                                <p className="mt-0.5 text-[13.5px] font-semibold text-[var(--text-primary)]">
                                  Pos Layanan{" "}
                                  {claim.item?.location?.namaGedung.split("—")[0].trim() ??
                                    "Kampus"}
                                </p>
                              </>
                            ) : (
                              <>
                                <p className="text-[11.5px] font-semibold text-[var(--status-lost)]">
                                  Peringatan Verifikasi Hash
                                </p>
                                <p className="mt-0.5 text-[12px] leading-relaxed text-[var(--text-secondary)]">
                                  Jawaban tidak cocok dengan hash penemu. Tolak
                                  atau minta bukti fisik tambahan.
                                </p>
                              </>
                            )}
                          </div>

                          <div className="space-y-2">
                            {claim.jawabanCocok ? (
                              <>
                                <Button
                                  variant="primary"
                                  size="md"
                                  fullWidth
                                  loading={isBusy}
                                  leftIcon={<Check className="h-4 w-4" />}
                                  onClick={() => void handleResolve(claim, "APPROVE")}
                                >
                                  Setujui & Buka Kontak
                                </Button>
                                <Button
                                  variant="secondary"
                                  size="md"
                                  fullWidth
                                  disabled={isBusy}
                                  onClick={() => void handleResolve(claim, "REJECT")}
                                  className="border-[var(--status-lost-border)] text-[var(--status-lost)] hover:bg-[var(--status-lost-bg)]"
                                >
                                  Tolak Klaim Ini
                                </Button>
                              </>
                            ) : (
                              <>
                                <Button
                                  variant="danger"
                                  size="md"
                                  fullWidth
                                  loading={isBusy}
                                  leftIcon={<X className="h-4 w-4" />}
                                  onClick={() => void handleResolve(claim, "REJECT")}
                                >
                                  Tolak Klaim Tidak Cocok
                                </Button>
                                <Button
                                  variant="secondary"
                                  size="md"
                                  fullWidth
                                  disabled={isBusy}
                                  onClick={() => void handleResolve(claim, "APPROVE")}
                                >
                                  Setujui Manual (Cek Fisik)
                                </Button>
                              </>
                            )}
                          </div>
                        </>
                      ) : (
                        <div className="space-y-3 rounded-[var(--radius-control)] border border-[var(--border-hairline)] bg-[var(--bg-subtle)] p-3.5">
                          <div className="flex items-start gap-2 text-[12px] leading-relaxed text-[var(--text-secondary)]">
                            <Lock
                              className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--text-muted)]"
                              aria-hidden="true"
                            />
                            <p>
                              Keputusan verifikasi hanya dapat dilakukan oleh{" "}
                              <strong className="text-[var(--text-primary)]">
                                pelapor barang
                              </strong>{" "}
                              atau{" "}
                              <strong className="text-[var(--text-primary)]">
                                Petugas Kampus
                              </strong>
                              .
                            </p>
                          </div>
                          {demoAuthEnabled ? (
                            <Button
                              variant="secondary"
                              size="sm"
                              fullWidth
                              loading={switchingRole}
                              onClick={() => void handleQuickPetugasDemo()}
                            >
                              Masuk sebagai Petugas Kampus
                            </Button>
                          ) : (
                            <Button
                              variant="secondary"
                              size="sm"
                              fullWidth
                              onClick={() => navigate("/login?next=/klaim")}
                            >
                              Masuk Akun Verifikator
                            </Button>
                          )}
                        </div>
                      )}

                      <Link
                        to={`/katalog/${claim.itemId}`}
                        className="text-[12.5px] font-semibold text-[var(--text-secondary)] hover:text-[var(--brand-primary)] transition-colors"
                      >
                        Lihat Detail Barang #{claim.itemId} →
                      </Link>
                    </div>
                  ) : (
                    <div className="flex h-full flex-col justify-between gap-3">
                      <div className="rounded-[var(--radius-control)] border border-[var(--status-lost-border)] bg-[var(--status-lost-bg)] p-3.5">
                        <p className="text-[12px] font-semibold text-[var(--status-lost)]">
                          Pengajuan Klaim Ditolak
                        </p>
                        <p className="mt-1 text-[12px] leading-relaxed text-[var(--text-secondary)]">
                          Kontak pelapor tetap terlindungi. Barang kembali aktif
                          di katalog publik.
                        </p>
                      </div>
                      <Link
                        to={`/katalog/${claim.itemId}`}
                        className="text-[12.5px] font-semibold text-[var(--text-secondary)] hover:text-[var(--brand-primary)] transition-colors"
                      >
                        Lihat Detail Barang #{claim.itemId} →
                      </Link>
                    </div>
                  )}
                </div>
              </article>
            );
          })}

          {totalPages > 1 && (
            <div className="flex flex-col items-center justify-between gap-3 border-t border-[var(--border-hairline)] pt-5 sm:flex-row">
              <p className="text-[13px] tabular-nums text-[var(--text-muted)]">
                Menampilkan {(safePage - 1) * CLAIMS_PER_PAGE + 1}–
                {Math.min(safePage * CLAIMS_PER_PAGE, filteredClaims.length)} dari{" "}
                {filteredClaims.length} pengajuan klaim
              </p>
              <div className="flex items-center gap-2">
                <Button
                  variant="secondary"
                  size="sm"
                  disabled={safePage <= 1}
                  leftIcon={<ArrowLeft className="h-3.5 w-3.5" />}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                >
                  Sebelumnya
                </Button>
                <span className="px-2 text-[13px] font-semibold tabular-nums text-[var(--text-secondary)]">
                  Hal {safePage} / {totalPages}
                </span>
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
            </div>
          )}
        </div>
      )}
    </div>
  );
}
