import { useCallback, useEffect, useState, type FormEvent } from "react";
import { createPortal } from "react-dom";
import { Link, useNavigate, useParams } from "react-router-dom";
import { AnimatePresence, motion } from "motion/react";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Copy,
  Flag,
  Lock,
  ShieldCheck,
  Upload,
  X,
} from "lucide-react";
import type { ItemDetail } from "../../shared/types";
import { useAuth } from "../context/AuthContext";
import { api, formatDateTimeId, formatRelativeTimeId } from "../lib/api";
import {
  DURATION_EXIT_VIEW,
  DURATION_VIEW,
  EASE_DECEL,
  EASE_EXIT,
} from "../motion/presets";
import { useSmoothScroll } from "../motion/SmoothScrollProvider";
import { Button } from "../components/ui/Button";
import {
  EmptyState,
  InlineErrorBanner,
  SkeletonBlock,
  useToast,
} from "../components/ui/FeedbackStates";
import { ItemPhotoPlate } from "../components/ui/ItemPhotoPlate";
import { StatusLabel } from "../components/ui/StatusLabel";

/* ==========================================================================
 * Layar 04 — Modal Ajukan Klaim Kepemilikan (Centered Overlay 16px Radius)
 * ========================================================================== */

function ClaimModal({
  open,
  item,
  onClose,
  onSuccess,
}: {
  open: boolean;
  item: ItemDetail;
  onClose: () => void;
  onSuccess: () => Promise<void>;
}) {
  const navigate = useNavigate();
  const toast = useToast();
  const { stop, start } = useSmoothScroll();

  const [jawaban, setJawaban] = useState("");
  const [bukti, setBukti] = useState("");
  const [attachmentName, setAttachmentName] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    stop();
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !submitting) onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      start();
    };
  }, [open, submitting, onClose, stop, start]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSubmitError(null);

    if (jawaban.trim().length < 1) {
      setSubmitError("Jawaban pertanyaan verifikasi wajib diisi.");
      return;
    }
    if (bukti.trim().length < 8) {
      setSubmitError("Tuliskan bukti & kronologi kepemilikan minimal 8 karakter.");
      return;
    }

    setSubmitting(true);
    try {
      const fullEvidence = attachmentName
        ? `${bukti.trim()} (Lampiran bukti: ${attachmentName})`
        : bukti.trim();

      await api.createClaim(item.id, {
        jawabanVerifikasiUser: jawaban.trim(),
        buktiKepemilikan: fullEvidence,
      });

      setJawaban("");
      setBukti("");
      setAttachmentName(null);
      await onSuccess();
      onClose();

      toast.show({
        variant: "success",
        title: "Pengajuan klaim berhasil dikirim",
        description:
          "Pelapor atau Petugas Kampus akan meninjau kecocokan jawaban rahasia dan bukti kepemilikan Anda.",
        action: {
          label: "Lihat di Antrean Klaim",
          onClick: () => navigate("/klaim"),
        },
      });
    } catch (err) {
      setSubmitError(
        err instanceof Error ? err.message : "Gagal mengirim pengajuan klaim.",
      );
    } finally {
      setSubmitting(false);
    }
  };

  if (typeof document === "undefined") return null;

  return createPortal(
    <AnimatePresence>
      {open && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="claim-modal-title"
        >
          <motion.div
            initial={{ opacity: 0 }}
            animate={{
              opacity: 1,
              transition: { duration: DURATION_VIEW * 0.7, ease: EASE_DECEL },
            }}
            exit={{
              opacity: 0,
              transition: { duration: DURATION_EXIT_VIEW, ease: EASE_EXIT },
            }}
            onClick={() => !submitting && onClose()}
            className="fixed inset-0 bg-black/55 backdrop-blur-[2px]"
          />

          <motion.div
            data-lenis-prevent
            initial={{ opacity: 0, y: 14, scale: 0.985 }}
            animate={{
              opacity: 1,
              y: 0,
              scale: 1,
              transition: { duration: DURATION_VIEW, ease: EASE_DECEL },
            }}
            exit={{
              opacity: 0,
              y: 8,
              scale: 0.985,
              transition: { duration: DURATION_EXIT_VIEW, ease: EASE_EXIT },
            }}
            className="relative z-10 max-h-[92dvh] w-full max-w-[650px] overflow-y-auto rounded-[var(--radius-modal)] border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5 shadow-[var(--shadow-popover)] sm:p-6"
          >
            {/* Header Modal */}
            <div className="flex items-start justify-between gap-4">
              <h2
                id="claim-modal-title"
                className="font-display text-[21px] font-bold tracking-[-0.02em] text-[var(--text-primary)]"
              >
                Ajukan Klaim Kepemilikan
              </h2>
              <button
                type="button"
                onClick={onClose}
                disabled={submitting}
                aria-label="Tutup modal pengajuan klaim"
                className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-[var(--radius-control)] border border-[var(--border-hairline)] bg-[var(--bg-subtle)] text-[var(--text-secondary)] hover:bg-[var(--bg-subtle-hover)] hover:text-[var(--text-primary)] cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Ringkasan Barang */}
            <div className="mt-3.5 flex items-center gap-3.5 rounded-[var(--radius-card)] border border-[var(--border-hairline)] bg-[var(--bg-subtle)] p-2.5">
              <div className="w-[76px] shrink-0">
                <ItemPhotoPlate
                  src={item.fotoUrl}
                  alt={item.namaBarang}
                  category={item.kategori}
                  buildingCode={item.location?.kodeGedung}
                  compact
                />
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-[11.5px] font-semibold text-[var(--status-returned)]">
                  {item.tipe === "TEMUAN" ? "Temuan" : "Hilang"} ·{" "}
                  {item.location?.namaGedung.split("—")[0].trim()} (
                  {item.location?.kodeGedung})
                </p>
                <p className="mt-0.5 truncate font-display text-[14.5px] font-bold text-[var(--text-primary)]">
                  {item.namaBarang}
                </p>
                <p className="mt-0.5 text-[11.5px] text-[var(--text-muted)]">
                  Dilaporkan oleh {item.reporter?.nama ?? "Civitas UPNVJT"} ·{" "}
                  {formatDateTimeId(item.waktuKejadian)}
                </p>
              </div>
            </div>

            {/* Kotak Pertanyaan Verifikasi Olive */}
            <div className="mt-3.5 rounded-[var(--radius-card)] bg-[var(--bg-ink-slab)] p-3.5 text-[var(--text-on-ink)]">
              <p className="text-[11.5px] font-semibold text-[var(--brand-accent-bright)]">
                Pertanyaan Verifikasi dari Penemu
              </p>
              <p className="mt-1 text-[14.5px] font-medium italic leading-snug text-[var(--text-on-ink)]">
                &ldquo;{item.pertanyaanVerifikasi}&rdquo;
              </p>
              <p className="mt-1.5 text-[11.5px] text-[var(--text-on-ink-muted)]">
                Dicocokkan otomatis dengan hash SHA-256 server saat klaim dikirim.
              </p>
            </div>

            {submitError && (
              <div className="mt-3.5">
                <InlineErrorBanner
                  title="Pengajuan belum dapat dikirim"
                  message={submitError}
                  onDismiss={() => setSubmitError(null)}
                />
              </div>
            )}

            <form onSubmit={handleSubmit} className="mt-4 space-y-3.5">
              <div>
                <label
                  htmlFor="claim-answer"
                  className="block text-[12.5px] font-semibold text-[var(--text-primary)]"
                >
                  Jawaban Verifikasi Rahasia *
                </label>
                <input
                  id="claim-answer"
                  type="text"
                  required
                  value={jawaban}
                  onChange={(e) => setJawaban(e.target.value)}
                  placeholder="Tulis ciri khusus sesuai pertanyaan di atas"
                  className="mt-1 h-10 w-full rounded-[var(--radius-control)] border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3.5 text-[13.5px] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--brand-primary)] focus:outline-none"
                />
                <p className="mt-1 text-[11.5px] text-[var(--text-muted)]">
                  Tidak membedakan huruf besar/kecil. Tulis ciri fisik secara spesifik.
                </p>
              </div>

              <div>
                <label
                  htmlFor="claim-evidence"
                  className="block text-[12.5px] font-semibold text-[var(--text-primary)]"
                >
                  Bukti & Kronologi Kepemilikan *
                </label>
                <textarea
                  id="claim-evidence"
                  required
                  rows={2}
                  value={bukti}
                  onChange={(e) => setBukti(e.target.value)}
                  placeholder="Jelaskan kronologi kehilangan, ruang/jam terakhir terlihat, atau bukti kepemilikan yang bisa ditunjukkan saat serah terima."
                  className="mt-1 w-full rounded-[var(--radius-control)] border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3.5 py-2 text-[13.5px] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--brand-primary)] focus:outline-none"
                />
              </div>

              {/* Lampiran Bukti Tambahan Opsional */}
              <div>
                <span className="block text-[12.5px] font-semibold text-[var(--text-primary)]">
                  Foto Bukti Tambahan — Nota / Foto Barang Sebelumnya (Opsional)
                </span>
                <label className="mt-1 flex cursor-pointer items-center justify-between gap-3 rounded-[var(--radius-control)] border border-dashed border-[var(--border-strong)] bg-[var(--bg-subtle)] px-3.5 py-2.5 hover:border-[var(--brand-primary)] transition-colors">
                  <div className="min-w-0">
                    <p className="truncate text-[12.5px] font-medium text-[var(--text-primary)]">
                      {attachmentName
                        ? `Berkas dipilih: ${attachmentName}`
                        : "Pilih foto bukti (JPG/PNG, maks. 5 MB)"}
                    </p>
                    <p className="text-[11px] text-[var(--text-muted)]">
                      Membantu penemu dan petugas kampus mempercepat verifikasi serah terima.
                    </p>
                  </div>
                  <span className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-[var(--radius-control)] border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 text-[12px] font-semibold text-[var(--text-primary)]">
                    <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                    Pilih Berkas
                  </span>
                  <input
                    type="file"
                    accept="image/*"
                    className="sr-only"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      setAttachmentName(file ? file.name : null);
                    }}
                  />
                </label>
              </div>

              {/* Strip Privasi UU PDP */}
              <div className="flex items-start gap-2.5 rounded-[var(--radius-control)] bg-[var(--bg-subtle)] px-3 py-2.5 text-[11.5px] leading-relaxed text-[var(--text-secondary)]">
                <Lock
                  className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--brand-primary)]"
                  aria-hidden="true"
                />
                <p>
                  <strong className="font-semibold text-[var(--text-primary)]">
                    Privasi Terlindungi (UU PDP No. 27/2022):
                  </strong>{" "}
                  Nomor WhatsApp Anda tidak ditampilkan publik dan hanya dibuka kepada
                  penemu setelah klaim disetujui.
                </p>
              </div>

              {/* Footer Modal */}
              <div className="flex flex-col-reverse gap-3 border-t border-[var(--border-hairline)] pt-3.5 sm:flex-row sm:items-center sm:justify-between">
                <span className="text-[12.5px] text-[var(--text-muted)]">
                  Status awal: Menunggu verifikasi
                </span>
                <div className="flex items-center justify-end gap-2.5">
                  <Button
                    type="button"
                    variant="secondary"
                    onClick={onClose}
                    disabled={submitting}
                  >
                    Batal
                  </Button>
                  <Button
                    type="submit"
                    variant="primary"
                    loading={submitting}
                    loadingText="Mengirim Klaim..."
                    rightIcon={<ArrowRight className="h-4 w-4" />}
                  >
                    Kirim Pengajuan Klaim
                  </Button>
                </div>
              </div>
            </form>
          </motion.div>
        </div>
      )}
    </AnimatePresence>,
    document.body,
  );
}

/* ==========================================================================
 * Layar 03 — Detail Barang & Suggested Matches (`/katalog/:id`)
 * ========================================================================== */

export default function ItemDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const toast = useToast();
  const { user } = useAuth();

  const [detail, setDetail] = useState<ItemDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [claimModalOpen, setClaimModalOpen] = useState(false);

  const numericId = Number(id);

  const fetchDetail = useCallback(async () => {
    if (!Number.isInteger(numericId) || numericId <= 0) {
      setError("Nomor ID laporan barang tidak valid.");
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const data = await api.getItemDetail(numericId);
      setDetail(data);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Gagal memuat detail barang.",
      );
    } finally {
      setLoading(false);
    }
  }, [numericId]);

  useEffect(() => {
    void fetchDetail();
  }, [fetchDetail]);

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      toast.success(
        "Tautan arsip disalin",
        `Tautan barang #${numericId} siap dibagikan.`,
      );
    } catch {
      toast.info("Salin tautan", window.location.href);
    }
  };

  const handleOpenClaim = () => {
    if (!user) {
      toast.info(
        "Masuk diperlukan",
        "Silakan masuk ke akun civitas UPNVJT untuk mengajukan klaim kepemilikan.",
      );
      navigate(`/login?next=${encodeURIComponent(`/katalog/${numericId}`)}`);
      return;
    }
    setClaimModalOpen(true);
  };

  if (loading) {
    return (
      <div className="mx-auto max-w-[1440px] px-4 py-10 sm:px-6 lg:px-10">
        <SkeletonBlock className="h-5 w-64" />
        <div className="mt-6 grid grid-cols-1 gap-8 lg:grid-cols-12">
          <div className="lg:col-span-7">
            <SkeletonBlock className="aspect-[4/3] w-full rounded-[var(--radius-card)]" />
          </div>
          <div className="space-y-4 lg:col-span-5">
            <SkeletonBlock className="h-8 w-4/5" />
            <SkeletonBlock className="h-20 w-full" />
            <SkeletonBlock className="h-36 w-full" />
            <SkeletonBlock className="h-12 w-full" />
          </div>
        </div>
      </div>
    );
  }

  if (error || !detail) {
    return (
      <div className="mx-auto max-w-[1440px] px-4 py-12 sm:px-6 lg:px-10">
        <EmptyState
          title="Laporan barang tidak ditemukan"
          description={
            error ??
            "Data barang mungkin sudah dipindahkan atau nomor arsip tidak tersedia."
          }
          actionLabel="Kembali ke Katalog Barang"
          onAction={() => navigate("/katalog")}
        />
      </div>
    );
  }

  const isReturned = detail.status === "RETURNED";
  const isClaimed = detail.status === "CLAIMED";
  const statusStep = isReturned ? 4 : isClaimed ? 3 : 2;

  const badgeStatus = isReturned
    ? "DIKEMBALIKAN"
    : isClaimed
      ? "VERIFIKASI"
      : detail.tipe;
  const badgeLabel = isReturned
    ? "Sudah Dikembalikan"
    : isClaimed
      ? "Menunggu Verifikasi Klaim"
      : detail.tipe === "TEMUAN"
        ? "Temuan Aktif"
        : "Hilang Aktif";

  const extraAttrs = Object.entries(detail.atributKhusus ?? {}).filter(
    ([, val]) => val !== null && val !== "" && typeof val !== "boolean",
  );

  const timelineSteps = [
    {
      num: "01 Dilaporkan",
      desc: `${formatRelativeTimeId(detail.createdAt)} · Tercatat`,
      done: true,
      current: false,
    },
    {
      num: "02 Terindeks Katalog",
      desc:
        detail.suggestedMatches.length > 0
          ? `${detail.suggestedMatches.length} kecocokan aktif`
          : "Tersedia di pencarian",
      done: statusStep >= 2,
      current: statusStep === 2,
    },
    {
      num: "03 Verifikasi Klaim",
      desc: isClaimed
        ? `${detail.claimsSummary.pending} klaim ditinjau`
        : isReturned
          ? "Jawaban cocok"
          : "Menunggu klaim pemilik",
      done: statusStep >= 4,
      current: statusStep === 3,
    },
    {
      num: "04 Serah Terima",
      desc: isReturned ? "Barang dikembalikan" : "Belum selesai",
      done: isReturned,
      current: isReturned,
    },
  ];

  return (
    <div className="mx-auto max-w-[1440px] px-4 py-8 sm:px-6 lg:px-10 lg:py-10">
      {/* Breadcrumb & Tombol Kembali */}
      <div className="flex flex-wrap items-center justify-between gap-3 text-[13px]">
        <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-1.5 text-[var(--text-muted)]">
          <Link to="/" className="hover:text-[var(--text-primary)]">
            Beranda
          </Link>
          <span>/</span>
          <Link to="/katalog" className="hover:text-[var(--text-primary)]">
            Katalog Barang
          </Link>
          <span>/</span>
          <Link
            to={`/katalog?kodeGedung=${encodeURIComponent(detail.location?.kodeGedung ?? "")}`}
            className="hover:text-[var(--text-primary)]"
          >
            {detail.location?.namaGedung.split("—")[0].trim() ?? "Kampus"}
          </Link>
          <span>/</span>
          <span className="font-semibold tabular-nums text-[var(--text-primary)]">
            #{detail.id}
          </span>
        </nav>

        <Link
          to="/katalog"
          className="inline-flex items-center gap-1.5 font-semibold text-[var(--text-secondary)] hover:text-[var(--brand-primary)] transition-colors"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          <span>Kembali ke Katalog Barang</span>
        </Link>
      </div>

      {/* Layout Utama 2 Kolom */}
      <div className="mt-6 grid grid-cols-1 gap-7 lg:grid-cols-12 lg:items-start">
        {/* Kolom Kiri: Foto Besar 4:3 + Timeline Status 4 Langkah */}
        <div className="space-y-4 lg:col-span-7">
          <div className="overflow-hidden rounded-[var(--radius-card)] border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-2.5 shadow-[var(--shadow-card)]">
            <ItemPhotoPlate
              src={detail.fotoUrl}
              alt={detail.namaBarang}
              category={detail.kategori}
              buildingCode={detail.location?.kodeGedung}
              priority
            />
          </div>

          {/* 4-Step Progress Timeline */}
          <div className="rounded-[var(--radius-card)] border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5 shadow-[var(--shadow-subtle)]">
            <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
              {timelineSteps.map((step, idx) => (
                <div key={step.num} className="relative">
                  <div className="flex items-center gap-2">
                    <span
                      className={[
                        "inline-block h-2.5 w-2.5 shrink-0 rounded-full",
                        step.done
                          ? "bg-[var(--status-returned)]"
                          : step.current
                            ? "bg-[var(--brand-accent)] ring-4 ring-[var(--brand-accent-soft)]"
                            : "bg-[var(--border-strong)]",
                      ].join(" ")}
                    />
                    {idx < timelineSteps.length - 1 && (
                      <span
                        aria-hidden="true"
                        className={[
                          "hidden h-[2px] flex-1 sm:inline-block",
                          step.done
                            ? "bg-[var(--status-returned)]"
                            : "bg-[var(--border-hairline)]",
                        ].join(" ")}
                      />
                    )}
                  </div>
                  <p
                    className={[
                      "mt-2.5 text-[12.5px] font-semibold",
                      step.current
                        ? "text-[var(--brand-accent-text)]"
                        : step.done
                          ? "text-[var(--text-primary)]"
                          : "text-[var(--text-muted)]",
                    ].join(" ")}
                  >
                    {step.num}
                  </p>
                  <p className="mt-0.5 text-[11.5px] text-[var(--text-muted)]">
                    {step.desc}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Kolom Kanan: Kartu Info, Spesifikasi, Pertanyaan Verifikasi & CTA Klaim */}
        <div className="rounded-[var(--radius-card)] border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6 shadow-[var(--shadow-card)] lg:col-span-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <StatusLabel
              status={badgeStatus}
              label={badgeLabel}
              appearance="framed"
            />
            <span className="text-[12.5px] tabular-nums text-[var(--text-muted)]">
              {detail.location?.kodeGedung} · #{detail.id} ·{" "}
              {formatRelativeTimeId(detail.waktuKejadian)}
            </span>
          </div>

          <h1 className="mt-4 font-display text-[26px] font-bold leading-tight tracking-[-0.02em] text-[var(--text-primary)]">
            {detail.namaBarang}
          </h1>

          <p className="mt-3 text-[14.5px] leading-relaxed text-[var(--text-secondary)]">
            {detail.deskripsiPublik}
          </p>

          {/* Grid Spesifikasi 2x2 */}
          <dl className="mt-5 grid grid-cols-1 overflow-hidden rounded-[var(--radius-control)] border border-[var(--border-hairline)] bg-[var(--bg-subtle)] sm:grid-cols-2">
            <div className="border-b border-[var(--border-hairline)] p-3.5 sm:border-r">
              <dt className="text-[11.5px] text-[var(--text-muted)]">
                Kategori Barang
              </dt>
              <dd className="mt-1 text-[13.5px] font-semibold text-[var(--text-primary)]">
                {detail.kategori}
              </dd>
            </div>
            <div className="border-b border-[var(--border-hairline)] p-3.5">
              <dt className="text-[11.5px] text-[var(--text-muted)]">
                Lokasi {detail.tipe === "TEMUAN" ? "Penemuan" : "Kehilangan"}
              </dt>
              <dd className="mt-1 text-[13.5px] font-semibold text-[var(--text-primary)]">
                {detail.location?.namaGedung ?? "Kampus UPNVJT"}
              </dd>
            </div>
            <div className="border-b border-[var(--border-hairline)] p-3.5 sm:border-b-0 sm:border-r">
              <dt className="text-[11.5px] text-[var(--text-muted)]">
                Waktu {detail.tipe === "TEMUAN" ? "Ditemukan" : "Kejadian"}
              </dt>
              <dd className="mt-1 text-[13.5px] font-semibold tabular-nums text-[var(--text-primary)]">
                {formatDateTimeId(detail.waktuKejadian)}
              </dd>
            </div>
            <div className="p-3.5">
              <dt className="text-[11.5px] text-[var(--text-muted)]">
                Pelapor ({detail.tipe === "TEMUAN" ? "Penemu" : "Pemilik"})
              </dt>
              <dd className="mt-1 text-[13.5px] font-semibold text-[var(--text-primary)]">
                {detail.reporter?.nama ?? "Civitas UPNVJT"}
              </dd>
            </div>
          </dl>

          {/* Atribut Tambahan (bila ada) */}
          {extraAttrs.length > 0 && (
            <div className="mt-3.5 flex flex-wrap gap-2">
              {extraAttrs.slice(0, 5).map(([k, v]) => (
                <span
                  key={k}
                  className="inline-flex items-center gap-1 rounded-[6px] border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-2.5 py-1 text-[12px] text-[var(--text-secondary)]"
                >
                  <span className="capitalize text-[var(--text-muted)]">{k}:</span>
                  <span className="font-semibold text-[var(--text-primary)]">
                    {String(v)}
                  </span>
                </span>
              ))}
            </div>
          )}

          {/* Kotak Pertanyaan Verifikasi Pemilik (Deep Olive) */}
          <div className="mt-5 rounded-[var(--radius-card)] bg-[var(--bg-ink-slab)] p-4.5 text-[var(--text-on-ink)]">
            <div className="flex items-center gap-1.5 text-[12px] font-semibold text-[var(--brand-accent-bright)]">
              <ShieldCheck className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Pertanyaan Verifikasi Pemilik</span>
            </div>
            <p className="mt-2 text-[15px] font-medium italic leading-relaxed text-[var(--text-on-ink)]">
              &ldquo;{detail.pertanyaanVerifikasi}&rdquo;
            </p>
            <p className="mt-2.5 text-[12px] leading-relaxed text-[var(--text-on-ink-muted)]">
              Jawaban rahasia disimpan terenkripsi (SHA-256). Hanya pemilik sah
              yang dapat mencocokkan ciri khusus saat pengajuan klaim.
            </p>
          </div>

          {/* Aksi Utama Klaim */}
          <div className="mt-5 space-y-2.5">
            {isReturned ? (
              <div className="flex items-center justify-center gap-2 rounded-[var(--radius-control)] border border-[var(--status-returned-border)] bg-[var(--status-returned-bg)] px-4 py-3 text-[13.5px] font-semibold text-[var(--status-returned)]">
                <Check className="h-4 w-4" aria-hidden="true" />
                <span>Barang ini sudah dikembalikan ke pemiliknya</span>
              </div>
            ) : (
              <Button
                variant="primary"
                size="lg"
                fullWidth
                rightIcon={<ArrowRight className="h-4 w-4" />}
                onClick={handleOpenClaim}
                className="font-semibold"
              >
                Ajukan Klaim Kepemilikan Barang Ini
              </Button>
            )}

            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              <Button
                variant="secondary"
                size="md"
                leftIcon={<Copy className="h-3.5 w-3.5" />}
                onClick={() => void handleCopyLink()}
              >
                Salin Tautan Arsip (#{detail.id})
              </Button>
              <Button
                variant="secondary"
                size="md"
                leftIcon={<Flag className="h-3.5 w-3.5" />}
                onClick={() =>
                  toast.info(
                    "Laporan ketidaksesuaian diterima",
                    "Petugas Pos Layanan FIK akan meninjau arsip ini. Terima kasih atas bantuannya.",
                  )
                }
              >
                Laporkan Ketidaksesuaian
              </Button>
            </div>
          </div>
        </div>
      </div>

      {/* Rekomendasi Kecocokan Otomatis (Suggested Matches) */}
      <section className="mt-12">
        <h2 className="font-display text-[22px] font-bold tracking-[-0.02em] text-[var(--text-primary)]">
          Laporan Barang {detail.tipe === "TEMUAN" ? "Hilang" : "Temuan"} yang Cocok (
          {detail.suggestedMatches.length})
        </h2>

        {detail.suggestedMatches.length === 0 ? (
          <div className="mt-4 rounded-[var(--radius-card)] border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6 text-[14px] text-[var(--text-secondary)]">
            Belum ditemukan laporan pasangan yang mirip untuk kategori{" "}
            <strong className="text-[var(--text-primary)]">{detail.kategori}</strong>{" "}
            saat ini. Sistem akan otomatis mencocokkan jika laporan baru masuk.
          </div>
        ) : (
          <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2">
            {detail.suggestedMatches.map((match, idx) => (
              <Link
                key={match.item.id}
                to={`/katalog/${match.item.id}`}
                className="card-interactive group block rounded-[var(--radius-card)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--focus-ring)]"
              >
                <article className="card-surface flex h-full flex-col rounded-[var(--radius-card)] border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5 shadow-[var(--shadow-subtle)]">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <span
                      className={[
                        "inline-flex items-center rounded-[6px] px-2.5 py-1 text-[12px] font-bold tabular-nums",
                        idx === 0
                          ? "bg-[var(--brand-primary)] text-[var(--text-on-brand)]"
                          : "bg-[var(--bg-subtle)] text-[var(--text-primary)]",
                      ].join(" ")}
                    >
                      {match.score}% Cocok
                    </span>
                    <span className="text-[12px] font-medium text-[var(--status-lost)]">
                      {match.item.tipe === "HILANG" ? "Hilang" : "Temuan"} ·{" "}
                      {match.item.location?.kodeGedung} ·{" "}
                      {formatRelativeTimeId(match.item.waktuKejadian)} · ID #
                      {match.item.id}
                    </span>
                  </div>

                  <h3 className="mt-3 font-display text-[17px] font-bold text-[var(--text-primary)] group-hover:text-[var(--brand-primary)] transition-colors">
                    {match.item.namaBarang}
                  </h3>

                  <p className="mt-1 text-[13px] text-[var(--text-secondary)]">
                    Dilaporkan oleh {match.item.reporter?.nama ?? "Civitas UPNVJT"} (
                    {match.item.reporter?.fakultas ?? "UPNVJT"}) ·{" "}
                    {match.item.location?.namaGedung.split("—")[0].trim()}
                  </p>

                  <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border-hairline)] pt-3 text-[12px]">
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[var(--status-returned)]">
                      {match.reasons.slice(0, 3).map((reason) => (
                        <span key={reason} className="inline-flex items-center gap-1">
                          <Check className="h-3 w-3" aria-hidden="true" />
                          <span>{reason}</span>
                        </span>
                      ))}
                    </div>
                    <span className="font-semibold text-[var(--text-primary)] group-hover:text-[var(--brand-primary)]">
                      Buka Laporan →
                    </span>
                  </div>
                </article>
              </Link>
            ))}
          </div>
        )}
      </section>

      <ClaimModal
        open={claimModalOpen}
        item={detail}
        onClose={() => setClaimModalOpen(false)}
        onSuccess={fetchDetail}
      />
    </div>
  );
}
