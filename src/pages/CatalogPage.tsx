import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type FormEvent,
} from "react";
import { createPortal } from "react-dom";
import {
  Link,
  useNavigate,
  useParams,
  useSearchParams,
} from "react-router-dom";
import { AnimatePresence, motion } from "motion/react";
import {
  ArrowRight,
  Calendar,
  CheckCircle2,
  ExternalLink,
  Filter,
  GitCompareArrows,
  Lock,
  MapPin,
  RotateCcw,
  Search,
  ShieldCheck,
  User as UserIcon,
  X,
} from "lucide-react";
import {
  ITEM_CATEGORIES,
  ITEM_STATUSES,
  type ItemCategory,
  type ItemDetail,
  type ItemPublic,
  type ItemStatus,
  type ItemType,
  type Location,
  type MetricsResponse,
} from "../../shared/types";
import { COPY } from "../content/copy";
import { useAuth } from "../context/AuthContext";
import {
  api,
  formatDateTimeId,
  formatLsnHex,
  formatRelativeTimeId,
} from "../lib/api";
import {
  DURATION_EXIT_OPERATE,
  DURATION_EXIT_VIEW,
  DURATION_OPERATE,
  DURATION_VIEW,
  EASE_DECEL,
  EASE_EXIT,
  getStaggerDelay,
  usePrefersReducedMotion,
} from "../motion/presets";
import { useSmoothScroll } from "../motion/SmoothScrollProvider";
import { Button } from "../components/ui/Button";
import {
  EmptyState,
  InlineErrorBanner,
  SkeletonBlock,
  SkeletonCardGrid,
  useToast,
} from "../components/ui/FeedbackStates";
import { ItemPhotoPlate } from "../components/ui/ItemPhotoPlate";
import { SegmentedTabs } from "../components/ui/SegmentedTabs";
import { StatusLabel } from "../components/ui/StatusLabel";

type TypeFilter = "ALL" | ItemType;

const STATUS_STEP_ORDER: readonly ItemStatus[] = [
  "OPEN",
  "MATCHED",
  "CLAIMED",
  "RETURNED",
];

const PAGE_SIZE = 18;

/* ==========================================================================
 * Detail Drawer Barang + Suggested Matches + Form Pengajuan Klaim
 * ========================================================================== */

interface ItemDetailDrawerProps {
  itemId: number | null;
  onClose: () => void;
  onSelectItem: (nextId: number) => void;
  onDataMutated: () => void;
}

function ItemDetailDrawer({
  itemId,
  onClose,
  onSelectItem,
  onDataMutated,
}: ItemDetailDrawerProps) {
  const { user, openAuthModal } = useAuth();
  const { stop, start } = useSmoothScroll();
  const toast = useToast();

  const [detail, setDetail] = useState<ItemDetail | null>(null);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // State form klaim progresif (inline di dalam drawer)
  const [claimFormOpen, setClaimFormOpen] = useState(false);
  const [answerInput, setAnswerInput] = useState("");
  const [evidenceInput, setEvidenceInput] = useState("");
  const [claimError, setClaimError] = useState<string | null>(null);
  const [submittingClaim, setSubmittingClaim] = useState(false);

  const fetchDetail = useCallback(async (id: number) => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const data = await api.getItemDetail(id);
      setDetail(data);
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : COPY.states.error.notFound.description,
      );
      setDetail(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (itemId === null) {
      setDetail(null);
      setClaimFormOpen(false);
      return;
    }
    setClaimFormOpen(false);
    setAnswerInput("");
    setEvidenceInput("");
    setClaimError(null);
    void fetchDetail(itemId);
  }, [itemId, fetchDetail]);

  useEffect(() => {
    if (itemId === null) return;
    stop();
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      start();
    };
  }, [itemId, onClose, stop, start]);

  const handleClaimSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (!detail) return;
    setClaimError(null);

    if (answerInput.trim().length < 1) {
      setClaimError("Isi jawaban untuk pertanyaan verifikasi pelapor.");
      return;
    }
    if (evidenceInput.trim().length < 8) {
      setClaimError("Jelaskan bukti kepemilikan tambahan minimal 8 karakter.");
      return;
    }

    setSubmittingClaim(true);
    try {
      const res = await api.createClaim(detail.id, {
        jawabanVerifikasiUser: answerInput.trim(),
        buktiKepemilikan: evidenceInput.trim(),
      });
      const latestLsn =
        res.walLogs[res.walLogs.length - 1]?.lsn ?? 0;

      toast.show({
        variant: "success",
        title: COPY.states.toast.claimSubmitted.title,
        description: `Tx ${res.walTxId} · LSN ${formatLsnHex(latestLsn)} tercatat di WAL. Menunggu tinjauan verifikator.`,
      });

      setClaimFormOpen(false);
      setAnswerInput("");
      setEvidenceInput("");
      await fetchDetail(detail.id);
      onDataMutated();
    } catch (err) {
      setClaimError(
        err instanceof Error
          ? err.message
          : "Gagal mengirim pengajuan klaim.",
      );
    } finally {
      setSubmittingClaim(false);
    }
  };

  const currentStepIndex = detail
    ? STATUS_STEP_ORDER.indexOf(detail.status)
    : 0;

  const attributeEntries = detail
    ? Object.entries(detail.atributKhusus ?? {}).filter(
        ([, val]) => val !== null && val !== undefined && String(val).trim() !== "",
      )
    : [];

  const drawerNode = (
    <AnimatePresence>
      {itemId !== null && (
        <div
          className="fixed inset-0 z-50 flex justify-end"
          role="dialog"
          aria-modal="true"
          aria-label="Detail laporan barang FindIt"
        >
          {/* Backdrop */}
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
            onClick={onClose}
            className="fixed inset-0 bg-black/45 backdrop-blur-[1px]"
          />

          {/* Slide-over panel */}
          <motion.aside
            data-lenis-prevent
            initial={{ x: "100%" }}
            animate={{
              x: 0,
              transition: { duration: DURATION_VIEW, ease: EASE_DECEL },
            }}
            exit={{
              x: "100%",
              transition: { duration: DURATION_EXIT_VIEW, ease: EASE_EXIT },
            }}
            className="relative z-10 flex h-dvh w-full max-w-[600px] flex-col border-l border-[var(--border-strong)] bg-[var(--bg-surface)] shadow-[var(--shadow-popover)]"
          >
            {/* Header Drawer */}
            <div className="flex shrink-0 items-start justify-between gap-4 border-b border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-5 py-4">
              <div className="min-w-0">
                {detail ? (
                  <>
                    <div className="flex flex-wrap items-center gap-2 font-mono-data text-[11px] text-[var(--text-muted)]">
                      <StatusLabel status={detail.tipe} />
                      <span aria-hidden="true">·</span>
                      <StatusLabel status={detail.status} appearance="framed" />
                      <span aria-hidden="true">·</span>
                      <span>ITEM #{detail.id}</span>
                    </div>
                    <h2 className="mt-1.5 font-display text-[22px] font-semibold leading-snug text-[var(--text-primary)]">
                      {detail.namaBarang}
                    </h2>
                  </>
                ) : (
                  <div className="space-y-2">
                    <SkeletonBlock className="h-3.5 w-40" />
                    <SkeletonBlock className="h-6 w-64" />
                  </div>
                )}
              </div>

              <button
                type="button"
                onClick={onClose}
                aria-label={COPY.portal.detail.closePanel}
                className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-[var(--radius-control)] border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)] cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Body Scrollable Drawer */}
            <div
              data-lenis-prevent
              className="flex-1 overflow-y-auto px-5 py-5 space-y-6"
            >
              {loading ? (
                <div className="space-y-4">
                  <SkeletonBlock className="aspect-[4/3] w-full" />
                  <SkeletonBlock className="h-4 w-3/4" />
                  <SkeletonBlock className="h-4 w-full" />
                  <SkeletonBlock className="h-24 w-full" />
                </div>
              ) : errorMsg ? (
                <InlineErrorBanner
                  title={COPY.states.error.notFound.title}
                  message={errorMsg}
                  onRetry={() => void fetchDetail(itemId)}
                />
              ) : detail ? (
                <>
                  {/* Foto Dokumenter 4:3 + Metadata Terstruktur */}
                  <div className="space-y-4">
                    <ItemPhotoPlate
                      src={detail.fotoUrl}
                      alt={detail.namaBarang}
                      category={detail.kategori}
                      buildingCode={detail.location?.kodeGedung}
                      priority
                    />

                    <dl className="grid grid-cols-1 gap-3 border-y border-[var(--border-hairline)] py-3.5 text-[13px] sm:grid-cols-2">
                      <div className="flex items-start gap-2">
                        <MapPin
                          className="mt-0.5 h-4 w-4 shrink-0 text-[var(--brand-primary)]"
                          aria-hidden="true"
                        />
                        <div>
                          <dt className="font-mono-data text-[10.5px] uppercase text-[var(--text-muted)]">
                            {COPY.portal.detail.locationLabel}
                          </dt>
                          <dd className="font-medium text-[var(--text-primary)]">
                            {detail.location
                              ? `${detail.location.kodeGedung} · ${detail.location.namaGedung}`
                              : "Kampus UPNVJT"}
                          </dd>
                        </div>
                      </div>

                      <div className="flex items-start gap-2">
                        <Calendar
                          className="mt-0.5 h-4 w-4 shrink-0 text-[var(--brand-primary)]"
                          aria-hidden="true"
                        />
                        <div>
                          <dt className="font-mono-data text-[10.5px] uppercase text-[var(--text-muted)]">
                            {COPY.portal.detail.incidentTimeLabel}
                          </dt>
                          <dd className="font-mono-data text-[12.5px] text-[var(--text-primary)]">
                            {formatDateTimeId(detail.waktuKejadian)}
                          </dd>
                        </div>
                      </div>

                      <div className="flex items-start gap-2">
                        <UserIcon
                          className="mt-0.5 h-4 w-4 shrink-0 text-[var(--brand-primary)]"
                          aria-hidden="true"
                        />
                        <div>
                          <dt className="font-mono-data text-[10.5px] uppercase text-[var(--text-muted)]">
                            {COPY.portal.detail.reporterLabel}
                          </dt>
                          <dd className="text-[var(--text-primary)]">
                            {detail.reporter
                              ? `${detail.reporter.nama} · ${detail.reporter.fakultas}`
                              : "Pengguna Terdaftar"}
                          </dd>
                        </div>
                      </div>

                      <div className="flex items-start gap-2">
                        <Filter
                          className="mt-0.5 h-4 w-4 shrink-0 text-[var(--brand-primary)]"
                          aria-hidden="true"
                        />
                        <div>
                          <dt className="font-mono-data text-[10.5px] uppercase text-[var(--text-muted)]">
                            Kategori &amp; Klaim
                          </dt>
                          <dd className="text-[var(--text-primary)]">
                            {detail.kategori} · {detail.claimsSummary.total} klaim
                            ({detail.claimsSummary.pending} menunggu)
                          </dd>
                        </div>
                      </div>
                    </dl>
                  </div>

                  {/* Deskripsi Publik & Atribut JSONB */}
                  <section className="space-y-3">
                    <h3 className="text-[13.5px] font-semibold text-[var(--text-primary)]">
                      {COPY.portal.detail.publicInfoHeading}
                    </h3>
                    <p className="prose-measure text-[14px] leading-relaxed text-[var(--text-secondary)]">
                      {detail.deskripsiPublik}
                    </p>

                    {attributeEntries.length > 0 && (
                      <div className="pt-2">
                        <p className="font-mono-data text-[10.5px] font-semibold tracking-[0.07em] uppercase text-[var(--text-muted)]">
                          {COPY.portal.detail.attributesHeading}
                        </p>
                        <dl className="mt-2 grid grid-cols-2 gap-x-4 gap-y-2 rounded-[var(--radius-control)] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-3 text-[12.5px]">
                          {attributeEntries.map(([key, val]) => (
                            <div key={key} className="min-w-0">
                              <dt className="font-mono-data text-[10.5px] text-[var(--text-muted)]">
                                {key}
                              </dt>
                              <dd className="truncate font-medium text-[var(--text-primary)]">
                                {String(val)}
                              </dd>
                            </div>
                          ))}
                        </dl>
                      </div>
                    )}
                  </section>

                  {/* Proteksi Privasi Verifikasi */}
                  <section className="rounded-[var(--radius-card)] border border-[var(--border-hairline)] bg-[var(--bg-subtle)] p-4">
                    <div className="flex items-center gap-2">
                      <Lock
                        className="h-4 w-4 text-[var(--brand-primary)]"
                        aria-hidden="true"
                      />
                      <h3 className="text-[13.5px] font-semibold text-[var(--text-primary)]">
                        {COPY.portal.detail.verificationHeading}
                      </h3>
                    </div>
                    <p className="mt-2 font-mono-data text-[10.5px] uppercase text-[var(--text-muted)]">
                      {COPY.portal.detail.verificationQuestionLabel}
                    </p>
                    <p className="mt-1 text-[14px] font-medium text-[var(--text-primary)]">
                      &ldquo;{detail.pertanyaanVerifikasi}&rdquo;
                    </p>
                    <p className="mt-2 text-[12px] leading-relaxed text-[var(--text-secondary)]">
                      {COPY.portal.detail.verificationPrivacyNote}
                    </p>
                  </section>

                  {/* Form Klaim Progresif (Inline di Drawer) */}
                  <AnimatePresence>
                    {claimFormOpen && detail.status !== "RETURNED" && (
                      <motion.section
                        initial={{ opacity: 0, y: 8 }}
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
                        className="rounded-[var(--radius-card)] border border-[var(--brand-primary)] bg-[var(--bg-canvas)] p-4"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <h3 className="text-[14.5px] font-semibold text-[var(--text-primary)]">
                            {COPY.portal.claimModal.title}
                          </h3>
                          <button
                            type="button"
                            onClick={() => setClaimFormOpen(false)}
                            className="text-[12px] font-medium text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
                          >
                            {COPY.portal.claimModal.cancelLabel}
                          </button>
                        </div>
                        <p className="mt-1 text-[12.5px] leading-relaxed text-[var(--text-secondary)]">
                          {COPY.portal.claimModal.subtitle}
                        </p>

                        {claimError && (
                          <div className="mt-3">
                            <InlineErrorBanner
                              title="Pengajuan klaim gagal"
                              message={claimError}
                              onDismiss={() => setClaimError(null)}
                            />
                          </div>
                        )}

                        <form onSubmit={handleClaimSubmit} className="mt-3.5 space-y-3">
                          <div>
                            <label
                              htmlFor="claim-answer"
                              className="mb-1 block text-[12.5px] font-medium text-[var(--text-primary)]"
                            >
                              {COPY.portal.claimModal.answerLabel}
                            </label>
                            <input
                              id="claim-answer"
                              type="text"
                              required
                              value={answerInput}
                              onChange={(e) => setAnswerInput(e.target.value)}
                              placeholder={COPY.portal.claimModal.answerPlaceholder}
                              className="h-10 w-full rounded-[var(--radius-control)] border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 text-[13.5px] text-[var(--text-primary)] focus:border-[var(--brand-primary)] focus:outline-none"
                            />
                          </div>

                          <div>
                            <label
                              htmlFor="claim-evidence"
                              className="mb-1 block text-[12.5px] font-medium text-[var(--text-primary)]"
                            >
                              {COPY.portal.claimModal.evidenceLabel}
                            </label>
                            <textarea
                              id="claim-evidence"
                              rows={3}
                              required
                              value={evidenceInput}
                              onChange={(e) => setEvidenceInput(e.target.value)}
                              placeholder={COPY.portal.claimModal.evidencePlaceholder}
                              className="w-full rounded-[var(--radius-control)] border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 py-2 text-[13.5px] text-[var(--text-primary)] focus:border-[var(--brand-primary)] focus:outline-none"
                            />
                          </div>

                          <p className="text-[11.5px] leading-relaxed text-[var(--text-muted)]">
                            {COPY.portal.claimModal.privacyHint}
                          </p>

                          <div className="flex items-center justify-end gap-2 pt-1">
                            <Button
                              type="button"
                              variant="secondary"
                              size="sm"
                              onClick={() => setClaimFormOpen(false)}
                            >
                              {COPY.portal.claimModal.cancelLabel}
                            </Button>
                            <Button
                              type="submit"
                              variant="primary"
                              size="sm"
                              loading={submittingClaim}
                              loadingText={COPY.portal.claimModal.submittingLabel}
                              leftIcon={<ShieldCheck className="h-3.5 w-3.5" />}
                            >
                              {COPY.portal.claimModal.submitLabel}
                            </Button>
                          </div>
                        </form>
                      </motion.section>
                    )}
                  </AnimatePresence>

                  {/* Linimasa Status & Jejak WAL item_logs */}
                  <section className="space-y-3 border-t border-[var(--border-hairline)] pt-5">
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="text-[13.5px] font-semibold text-[var(--text-primary)]">
                        {COPY.portal.detail.timelineHeading}
                      </h3>
                      <Link
                        to="/lab/bab4"
                        onClick={onClose}
                        className="inline-flex items-center gap-1 font-mono-data text-[11px] font-medium text-[var(--brand-primary)] hover:underline"
                      >
                        <span>{COPY.portal.detail.inspectWalLink}</span>
                        <ExternalLink className="h-3 w-3" aria-hidden="true" />
                      </Link>
                    </div>

                    {/* Stepper 4 Tahap Status */}
                    <ol className="grid grid-cols-4 gap-1.5">
                      {COPY.portal.detail.timelineSteps.map((step, idx) => {
                        const reached = idx <= currentStepIndex;
                        const isCurrent = idx === currentStepIndex;
                        return (
                          <li
                            key={step.key}
                            className={[
                              "rounded-[4px] border px-2 py-2 text-center",
                              isCurrent
                                ? "border-[var(--brand-primary)] bg-[var(--brand-primary-soft)]"
                                : reached
                                  ? "border-[var(--border-strong)] bg-[var(--bg-subtle)]"
                                  : "border-[var(--border-hairline)] bg-[var(--bg-canvas)] opacity-60",
                            ].join(" ")}
                          >
                            <p className="font-mono-data text-[10px] text-[var(--text-muted)]">
                              0{idx + 1}
                            </p>
                            <p className="mt-0.5 text-[11px] font-semibold leading-tight text-[var(--text-primary)]">
                              {step.label}
                            </p>
                          </li>
                        );
                      })}
                    </ol>

                    {/* Daftar Entri WAL PostgreSQL */}
                    {detail.logs.length > 0 && (
                      <div className="divide-y divide-[var(--border-hairline)] rounded-[var(--radius-control)] border border-[var(--border-hairline)] bg-[var(--bg-canvas)]">
                        {detail.logs.map((log) => (
                          <div
                            key={log.id}
                            className="flex flex-col gap-1 px-3.5 py-2.5 text-[12px]"
                          >
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <div className="flex items-center gap-2">
                                <span className="font-mono-data text-[11px] font-semibold text-[var(--brand-accent-text)]">
                                  LSN {formatLsnHex(log.lsn)}
                                </span>
                                <StatusLabel
                                  status={log.opType}
                                  appearance="framed"
                                  showMarker={false}
                                />
                                <span className="font-mono-data text-[11px] text-[var(--text-muted)]">
                                  {log.txId}
                                </span>
                              </div>
                              <span className="font-mono-data text-[10.5px] text-[var(--text-muted)]">
                                {formatRelativeTimeId(log.createdAt)}
                              </span>
                            </div>
                            <p className="text-[12.5px] text-[var(--text-secondary)]">
                              {log.catatan}
                            </p>
                          </div>
                        ))}
                      </div>
                    )}
                  </section>

                  {/* Suggested Matches Otomatis */}
                  <section className="space-y-3 border-t border-[var(--border-hairline)] pt-5">
                    <div className="flex items-center gap-2">
                      <GitCompareArrows
                        className="h-4 w-4 text-[var(--brand-primary)]"
                        aria-hidden="true"
                      />
                      <h3 className="text-[13.5px] font-semibold text-[var(--text-primary)]">
                        {COPY.portal.detail.suggestedMatchesHeading}
                      </h3>
                    </div>
                    <p className="text-[12.5px] text-[var(--text-secondary)]">
                      {COPY.portal.detail.suggestedMatchesHint}
                    </p>

                    {detail.suggestedMatches.length === 0 ? (
                      <EmptyState
                        compact
                        title={COPY.states.empty.suggestedMatches.title}
                        description={
                          COPY.states.empty.suggestedMatches.description
                        }
                      />
                    ) : (
                      <div className="divide-y divide-[var(--border-hairline)] rounded-[var(--radius-control)] border border-[var(--border-hairline)] bg-[var(--bg-canvas)]">
                        {detail.suggestedMatches.map((match) => (
                          <div
                            key={match.item.id}
                            className="flex flex-col gap-2 p-3.5 sm:flex-row sm:items-center sm:justify-between"
                          >
                            <div className="min-w-0">
                              <div className="flex flex-wrap items-center gap-1.5 font-mono-data text-[11px] text-[var(--text-muted)]">
                                <StatusLabel
                                  status={match.item.tipe}
                                  showMarker={false}
                                />
                                <span aria-hidden="true">·</span>
                                <span className="font-semibold text-[var(--status-returned)]">
                                  {COPY.portal.detail.matchScoreLabel}:{" "}
                                  {match.score}%
                                </span>
                                <span aria-hidden="true">·</span>
                                <span>
                                  {match.item.location?.kodeGedung ?? "UPNVJT"}
                                </span>
                              </div>
                              <p className="mt-1 truncate text-[13.5px] font-semibold text-[var(--text-primary)]">
                                {match.item.namaBarang}
                              </p>
                              <p className="mt-0.5 text-[12px] text-[var(--text-muted)]">
                                {match.reasons.join(" · ")}
                              </p>
                            </div>

                            <Button
                              variant="secondary"
                              size="sm"
                              onClick={() => onSelectItem(match.item.id)}
                              rightIcon={<ArrowRight className="h-3.5 w-3.5" />}
                            >
                              {COPY.portal.detail.compareAction}
                            </Button>
                          </div>
                        ))}
                      </div>
                    )}
                  </section>
                </>
              ) : null}
            </div>

            {/* Footer Aksi Sticky Drawer */}
            {detail && (
              <div className="shrink-0 border-t border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-5 py-3.5">
                {detail.status === "RETURNED" ? (
                  <div className="flex flex-wrap items-center justify-between gap-2 text-[13px]">
                    <span className="inline-flex items-center gap-1.5 font-medium text-[var(--status-returned)]">
                      <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                      {COPY.portal.detail.alreadyReturnedNote}
                    </span>
                    <Link
                      to="/klaim"
                      onClick={onClose}
                      className="font-semibold text-[var(--brand-primary)] hover:underline"
                    >
                      Lihat Antrean Klaim
                    </Link>
                  </div>
                ) : user ? (
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <span className="text-[12.5px] text-[var(--text-secondary)]">
                      Masuk sebagai{" "}
                      <strong className="text-[var(--text-primary)]">
                        {user.nama}
                      </strong>
                    </span>
                    <Button
                      variant={claimFormOpen ? "secondary" : "primary"}
                      size="md"
                      leftIcon={<ShieldCheck className="h-4 w-4" />}
                      onClick={() => setClaimFormOpen((prev) => !prev)}
                    >
                      {claimFormOpen
                        ? "Tutup Form Klaim"
                        : COPY.portal.detail.claimAction}
                    </Button>
                  </div>
                ) : (
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <span className="text-[12.5px] text-[var(--text-secondary)]">
                      {COPY.portal.detail.claimLoginPrompt}
                    </span>
                    <Button
                      variant="primary"
                      size="md"
                      onClick={() => openAuthModal("login")}
                    >
                      Masuk untuk Klaim
                    </Button>
                  </div>
                )}
              </div>
            )}
          </motion.aside>
        </div>
      )}
    </AnimatePresence>
  );

  if (typeof document === "undefined") return null;
  return createPortal(drawerNode, document.body);
}

/* ==========================================================================
 * CatalogPage — Portal Operasional Katalog (Operate Mode)
 * ========================================================================== */

export default function CatalogPage() {
  const { id: routeItemId } = useParams<{ id?: string }>();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const reducedMotion = usePrefersReducedMotion();

  const initialQ = searchParams.get("q") ?? "";
  const initialGedung = searchParams.get("gedung") ?? "";
  const initialTipe = (searchParams.get("tipe") as TypeFilter) || "ALL";
  const initialKategori = (searchParams.get("kategori") as ItemCategory | "") || "";
  const initialStatus = (searchParams.get("status") as ItemStatus | "") || "";

  const [searchInput, setSearchInput] = useState(initialQ);
  const [debouncedQ, setDebouncedQ] = useState(initialQ);
  const [tipeFilter, setTipeFilter] = useState<TypeFilter>(
    initialTipe === "HILANG" || initialTipe === "TEMUAN" ? initialTipe : "ALL",
  );
  const [kategoriFilter, setKategoriFilter] = useState<ItemCategory | "">(
    initialKategori,
  );
  const [gedungFilter, setGedungFilter] = useState<string>(initialGedung);
  const [statusFilter, setStatusFilter] = useState<ItemStatus | "">(
    initialStatus,
  );
  const [visibleLimit, setVisibleLimit] = useState<number>(PAGE_SIZE);

  const [metrics, setMetrics] = useState<MetricsResponse | null>(null);
  const [locations, setLocations] = useState<Location[]>([]);
  const [items, setItems] = useState<ItemPublic[]>([]);
  const [totalItems, setTotalItems] = useState<number>(0);
  const [loading, setLoading] = useState<boolean>(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const selectedItemId = useMemo(() => {
    if (!routeItemId) return null;
    const parsed = Number(routeItemId);
    return Number.isInteger(parsed) && parsed > 0 ? parsed : null;
  }, [routeItemId]);

  // Debounce pencarian agar responsif tanpa membebani server
  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedQ(searchInput.trim());
    }, 220);
    return () => window.clearTimeout(timer);
  }, [searchInput]);

  // Sinkronkan filter ke query string URL
  useEffect(() => {
    const next = new URLSearchParams();
    if (debouncedQ) next.set("q", debouncedQ);
    if (tipeFilter !== "ALL") next.set("tipe", tipeFilter);
    if (kategoriFilter) next.set("kategori", kategoriFilter);
    if (gedungFilter) next.set("gedung", gedungFilter);
    if (statusFilter) next.set("status", statusFilter);
    setSearchParams(next, { replace: true });
    setVisibleLimit(PAGE_SIZE);
  }, [
    debouncedQ,
    tipeFilter,
    kategoriFilter,
    gedungFilter,
    statusFilter,
    setSearchParams,
  ]);

  const loadMeta = useCallback(async () => {
    try {
      const [metricsRes, locationsRes] = await Promise.all([
        api.getMetrics(),
        api.getLocations(),
      ]);
      setMetrics(metricsRes);
      setLocations(locationsRes.locations);
    } catch {
      // Metrik opsional; error utama ditangani loadItems
    }
  }, []);

  const loadItems = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const res = await api.getItems({
        tipe: tipeFilter === "ALL" ? undefined : tipeFilter,
        kategori: kategoriFilter || undefined,
        kodeGedung: gedungFilter || undefined,
        status: statusFilter || undefined,
        q: debouncedQ || undefined,
        limit: 200,
      });
      setItems(res.items);
      setTotalItems(res.total);
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : COPY.states.error.network.description,
      );
    } finally {
      setLoading(false);
    }
  }, [tipeFilter, kategoriFilter, gedungFilter, statusFilter, debouncedQ]);

  useEffect(() => {
    void loadMeta();
  }, [loadMeta]);

  useEffect(() => {
    void loadItems();
  }, [loadItems]);

  const hasActiveFilters = Boolean(
    debouncedQ ||
      tipeFilter !== "ALL" ||
      kategoriFilter ||
      gedungFilter ||
      statusFilter,
  );

  const resetFilters = () => {
    setSearchInput("");
    setDebouncedQ("");
    setTipeFilter("ALL");
    setKategoriFilter("");
    setGedungFilter("");
    setStatusFilter("");
  };

  const handleOpenDetail = (id: number) => {
    const qs = searchParams.toString();
    navigate(qs ? `/katalog/${id}?${qs}` : `/katalog/${id}`);
  };

  const handleCloseDetail = () => {
    const qs = searchParams.toString();
    navigate(qs ? `/katalog?${qs}` : "/katalog");
  };

  const handleDataMutated = () => {
    void loadItems();
    void loadMeta();
  };

  const visibleItems = useMemo(
    () => items.slice(0, visibleLimit),
    [items, visibleLimit],
  );

  return (
    <div className="space-y-6">
      {/* Header Halaman (Skala Operate Presisi) */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-body text-[24px] sm:text-[26px] font-semibold leading-tight tracking-[-0.015em] text-[var(--text-primary)]">
            {COPY.portal.catalog.title}
          </h1>
          <p className="mt-1 max-w-[68ch] text-[14px] text-[var(--text-secondary)]">
            {COPY.portal.catalog.subtitle}
          </p>
        </div>

        <Link
          to="/lab/bab5-7"
          className="inline-flex shrink-0 items-center gap-1.5 font-mono-data text-[11.5px] font-medium text-[var(--brand-primary)] hover:underline"
        >
          <span>Uji EXPLAIN Index Katalog</span>
          <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
        </Link>
      </div>

      {/* 4 Metrik Operasional Datar */}
      <section
        aria-label="Ringkasan metrik operasional FindIt"
        className="grid grid-cols-2 lg:grid-cols-4 overflow-hidden rounded-[var(--radius-card)] border border-[var(--border-hairline)] bg-[var(--bg-surface)] divide-y lg:divide-y-0 divide-x divide-[var(--border-hairline)]"
      >
        <div className="p-4">
          <p className="text-[12px] font-medium text-[var(--text-secondary)]">
            {COPY.portal.catalog.metrics.hilangAktif.label}
          </p>
          <p className="mt-1.5 font-mono-data text-[24px] font-semibold leading-none text-[var(--text-primary)]">
            {metrics ? metrics.hilangAktif : "—"}
          </p>
          <p className="mt-1 text-[12px] text-[var(--text-muted)]">
            {COPY.portal.catalog.metrics.hilangAktif.hint}
          </p>
        </div>

        <div className="p-4">
          <p className="text-[12px] font-medium text-[var(--text-secondary)]">
            {COPY.portal.catalog.metrics.temuanMenunggu.label}
          </p>
          <p className="mt-1.5 font-mono-data text-[24px] font-semibold leading-none text-[var(--text-primary)]">
            {metrics ? metrics.temuanMenunggu : "—"}
          </p>
          <p className="mt-1 text-[12px] text-[var(--text-muted)]">
            {COPY.portal.catalog.metrics.temuanMenunggu.hint}
          </p>
        </div>

        <div className="p-4">
          <p className="text-[12px] font-medium text-[var(--text-secondary)]">
            {COPY.portal.catalog.metrics.tingkatPengembalian.label}
          </p>
          <p className="mt-1.5 font-mono-data text-[24px] font-semibold leading-none text-[var(--status-returned)]">
            {metrics ? `${metrics.tingkatPengembalianPersen.toFixed(1)}%` : "—"}
          </p>
          <p className="mt-1 text-[12px] text-[var(--text-muted)]">
            {metrics
              ? `${metrics.dikembalikan} dari ${metrics.totalItems} laporan`
              : COPY.portal.catalog.metrics.tingkatPengembalian.hint}
          </p>
        </div>

        <div className="p-4">
          <p className="text-[12px] font-medium text-[var(--text-secondary)]">
            {COPY.portal.catalog.metrics.gedungTeraktif.label}
          </p>
          <p className="mt-1.5 truncate font-mono-data text-[20px] font-semibold leading-tight text-[var(--brand-accent-text)]">
            {metrics?.gedungTeraktif?.kodeGedung ?? "—"}
          </p>
          <p className="mt-1 truncate text-[12px] text-[var(--text-muted)]">
            {metrics?.gedungTeraktif
              ? `${metrics.gedungTeraktif.namaGedung} (${metrics.gedungTeraktif.jumlahKasus})`
              : COPY.portal.catalog.metrics.gedungTeraktif.hint}
          </p>
        </div>
      </section>

      {/* Toolbar Pencarian & Filter Tersegmentasi */}
      <section
        aria-label="Filter dan pencarian katalog"
        className="space-y-3 rounded-[var(--radius-card)] border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-4"
      >
        <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
          <SegmentedTabs<TypeFilter>
            layoutId="catalog-type-tabs"
            ariaLabel="Filter jenis laporan"
            value={tipeFilter}
            onChange={setTipeFilter}
            options={[
              { value: "ALL", label: COPY.portal.catalog.filters.typeAll },
              { value: "HILANG", label: COPY.portal.catalog.filters.typeLost },
              { value: "TEMUAN", label: COPY.portal.catalog.filters.typeFound },
            ]}
          />

          <div className="relative flex-1 md:max-w-[420px]">
            <Search
              className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]"
              aria-hidden="true"
            />
            <input
              type="search"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder={COPY.portal.catalog.filters.searchPlaceholder}
              aria-label="Cari barang di katalog"
              className="h-10 w-full rounded-[var(--radius-control)] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] pr-9 pl-9 text-[13.5px] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--brand-primary)] focus:outline-none"
            />
            {searchInput && (
              <button
                type="button"
                onClick={() => setSearchInput("")}
                aria-label="Hapus kata kunci pencarian"
                className="absolute top-1/2 right-2.5 -translate-y-1/2 rounded-[4px] p-1 text-[var(--text-muted)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)] cursor-pointer"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 border-t border-[var(--border-hairline)] pt-3">
          <select
            aria-label="Filter kategori barang"
            value={kategoriFilter}
            onChange={(e) =>
              setKategoriFilter(e.target.value as ItemCategory | "")
            }
            className="h-9 w-full min-w-0 max-w-full sm:w-auto rounded-[var(--radius-control)] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 text-[13px] text-[var(--text-primary)] focus:border-[var(--brand-primary)] focus:outline-none cursor-pointer"
          >
            <option value="">{COPY.portal.catalog.filters.categoryAll}</option>
            {ITEM_CATEGORIES.map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter gedung kampus"
            value={gedungFilter}
            onChange={(e) => setGedungFilter(e.target.value)}
            className="h-9 w-full min-w-0 max-w-full sm:w-auto sm:max-w-[260px] rounded-[var(--radius-control)] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 text-[13px] text-[var(--text-primary)] focus:border-[var(--brand-primary)] focus:outline-none cursor-pointer"
          >
            <option value="">{COPY.portal.catalog.filters.locationAll}</option>
            {locations.map((loc) => (
              <option key={loc.id} value={loc.kodeGedung}>
                {loc.kodeGedung} · {loc.namaGedung}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter status laporan"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as ItemStatus | "")}
            className="h-9 w-full min-w-0 max-w-full sm:w-auto rounded-[var(--radius-control)] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 text-[13px] text-[var(--text-primary)] focus:border-[var(--brand-primary)] focus:outline-none cursor-pointer"
          >
            <option value="">{COPY.portal.catalog.filters.statusAll}</option>
            {ITEM_STATUSES.map((st) => (
              <option key={st} value={st}>
                {COPY.portal.statusLabels[st]}
              </option>
            ))}
          </select>

          <div className="ml-auto flex items-center gap-3">
            {hasActiveFilters && (
              <Button
                variant="ghost"
                size="sm"
                leftIcon={<RotateCcw className="h-3.5 w-3.5" />}
                onClick={resetFilters}
              >
                {COPY.portal.catalog.filters.resetLabel}
              </Button>
            )}
            <span className="font-mono-data text-[12px] text-[var(--text-muted)]">
              {COPY.portal.catalog.filters.resultCountPrefix}{" "}
              <strong className="text-[var(--text-primary)]">
                {totalItems}
              </strong>{" "}
              {COPY.portal.catalog.filters.resultCountSuffix}
            </span>
          </div>
        </div>
      </section>

      {/* 4 State Daftar Katalog (Error / Loading / Empty / Populated) */}
      {errorMsg ? (
        <InlineErrorBanner
          title={COPY.states.error.network.title}
          message={errorMsg}
          onRetry={() => void loadItems()}
          retrying={loading}
        />
      ) : loading ? (
        <SkeletonCardGrid count={8} />
      ) : items.length === 0 ? (
        <EmptyState
          title={
            hasActiveFilters
              ? COPY.states.empty.catalogFiltered.title
              : COPY.states.empty.catalog.title
          }
          description={
            hasActiveFilters
              ? COPY.states.empty.catalogFiltered.description
              : COPY.states.empty.catalog.description
          }
          actionLabel={
            hasActiveFilters
              ? COPY.states.empty.catalogFiltered.actionLabel
              : COPY.states.empty.catalog.actionLabel
          }
          onAction={
            hasActiveFilters ? resetFilters : () => navigate("/lapor")
          }
          secondaryActionLabel={hasActiveFilters ? "Buat Laporan Baru" : undefined}
          onSecondaryAction={
            hasActiveFilters ? () => navigate("/lapor") : undefined
          }
        />
      ) : (
        <>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
            <AnimatePresence mode="popLayout">
              {visibleItems.map((item, idx) => {
                const displayStatus =
                  item.status === "RETURNED"
                    ? "DIKEMBALIKAN"
                    : item.status === "CLAIMED"
                      ? "VERIFIKASI"
                      : item.tipe;

                const note =
                  item.status === "RETURNED"
                    ? COPY.portal.catalog.card.returnedNote
                    : item.status === "CLAIMED"
                      ? COPY.portal.catalog.card.claimPendingNote
                      : item.tipe === "TEMUAN"
                        ? COPY.portal.catalog.card.privacyActive
                        : COPY.portal.catalog.card.waitingMatchNote;

                return (
                  <motion.div
                    key={item.id}
                    layout={!reducedMotion}
                    initial={{ opacity: 0, y: reducedMotion ? 0 : 6 }}
                    animate={{
                      opacity: 1,
                      y: 0,
                      transition: {
                        duration: DURATION_OPERATE,
                        delay: reducedMotion
                          ? 0
                          : getStaggerDelay(idx, Math.min(visibleItems.length, 9)),
                        ease: EASE_DECEL,
                      },
                    }}
                    exit={{
                      opacity: 0,
                      transition: {
                        duration: DURATION_EXIT_OPERATE,
                        ease: EASE_EXIT,
                      },
                    }}
                    className="card-interactive"
                  >
                    <button
                      type="button"
                      onClick={() => handleOpenDetail(item.id)}
                      className="card-surface flex h-full w-full flex-col overflow-hidden rounded-[var(--radius-card)] border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-left cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--focus-ring)]"
                    >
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

                        <h2 className="mt-2 line-clamp-1 font-body text-[15.5px] font-semibold text-[var(--text-primary)]">
                          {item.namaBarang}
                        </h2>

                        <p className="mt-1 text-[12.5px] font-medium text-[var(--text-secondary)]">
                          {item.kategori} ·{" "}
                          {item.location?.namaGedung ?? "Kampus UPNVJT"}
                        </p>

                        <p className="mt-2 line-clamp-2 text-[13px] leading-relaxed text-[var(--text-muted)]">
                          {item.deskripsiPublik}
                        </p>

                        <div className="mt-auto flex items-center justify-between gap-2 border-t border-[var(--border-hairline)] pt-3 mt-4 text-[12px]">
                          <span
                            className={
                              item.status === "CLAIMED"
                                ? "font-medium text-[var(--status-pending)]"
                                : item.status === "RETURNED"
                                  ? "font-medium text-[var(--status-returned)]"
                                  : "text-[var(--text-secondary)]"
                            }
                          >
                            {note}
                          </span>
                          <span className="font-mono-data text-[11px] text-[var(--text-muted)]">
                            #{item.id}
                          </span>
                        </div>
                      </div>
                    </button>
                  </motion.div>
                );
              })}
            </AnimatePresence>
          </div>

          {visibleItems.length < items.length && (
            <div className="flex justify-center pt-2">
              <Button
                variant="secondary"
                size="md"
                onClick={() => setVisibleLimit((prev) => prev + PAGE_SIZE)}
              >
                Muat Lebih Banyak ({items.length - visibleItems.length} tersisa)
              </Button>
            </div>
          )}
        </>
      )}

      {/* Detail Drawer + Suggested Matches + Ajukan Klaim */}
      <ItemDetailDrawer
        itemId={selectedItemId}
        onClose={handleCloseDetail}
        onSelectItem={handleOpenDetail}
        onDataMutated={handleDataMutated}
      />
    </div>
  );
}
