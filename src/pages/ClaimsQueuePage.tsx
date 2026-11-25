import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { AnimatePresence, motion } from "motion/react";
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  ClipboardCheck,
  ExternalLink,
  RefreshCw,
  ShieldCheck,
  XCircle,
} from "lucide-react";
import type {
  Claim,
  ClaimStatus,
  ResolveClaimResponse,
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
  DURATION_OPERATE,
  EASE_DECEL,
  EASE_EXIT,
} from "../motion/presets";
import { Button } from "../components/ui/Button";
import {
  EmptyState,
  InlineErrorBanner,
  SkeletonRows,
  useToast,
} from "../components/ui/FeedbackStates";
import { SegmentedTabs } from "../components/ui/SegmentedTabs";
import { StatusLabel } from "../components/ui/StatusLabel";

type ClaimTabFilter = "ALL" | ClaimStatus;

export default function ClaimsQueuePage() {
  const navigate = useNavigate();
  const { user, openAuthModal } = useAuth();
  const toast = useToast();

  const [tab, setTab] = useState<ClaimTabFilter>("PENDING");
  const [claims, setClaims] = useState<Claim[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [staffNotes, setStaffNotes] = useState<Record<number, string>>({});
  const [resolvingId, setResolvingId] = useState<number | null>(null);
  const [lastHandover, setLastHandover] = useState<ResolveClaimResponse | null>(
    null,
  );

  const loadClaims = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const res = await api.getClaims(
        tab === "ALL" ? {} : { status: tab },
      );
      setClaims(res.claims);
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : COPY.states.error.network.description,
      );
    } finally {
      setLoading(false);
    }
  }, [tab]);

  useEffect(() => {
    void loadClaims();
  }, [loadClaims]);

  const counts = useMemo(() => {
    let pending = 0;
    let approved = 0;
    let rejected = 0;
    for (const c of claims) {
      if (c.statusKlaim === "PENDING") pending += 1;
      else if (c.statusKlaim === "APPROVED") approved += 1;
      else if (c.statusKlaim === "REJECTED") rejected += 1;
    }
    return { pending, approved, rejected };
  }, [claims]);

  const canResolveClaim = (claim: Claim): boolean => {
    if (!user || claim.statusKlaim !== "PENDING") return false;
    if (user.role === "PETUGAS" || user.role === "ADMIN") return true;
    return claim.item?.reporterId === user.id;
  };

  const handleResolve = async (
    claim: Claim,
    action: "APPROVE" | "REJECT",
  ) => {
    if (!user) {
      openAuthModal("login");
      return;
    }

    setResolvingId(claim.id);
    try {
      const res = await api.resolveClaim(claim.id, {
        action,
        catatanPetugas: staffNotes[claim.id]?.trim() || undefined,
      });

      const lastLsn = res.walLogs[res.walLogs.length - 1]?.lsn ?? 0;

      if (action === "APPROVE") {
        setLastHandover(res);
        toast.success(
          COPY.states.toast.claimApproved.title,
          `Tx ${res.walTxId} · LSN ${formatLsnHex(lastLsn)} · Status barang: DIKEMBALIKAN.`,
        );
      } else {
        toast.info(
          COPY.states.toast.claimRejected.title,
          `Tx ${res.walTxId} · LSN ${formatLsnHex(lastLsn)} · Status barang kembali TERBUKA.`,
        );
      }

      await loadClaims();
    } catch (err) {
      toast.error(
        "Verifikasi klaim gagal",
        err instanceof Error
          ? err.message
          : COPY.states.error.forbidden.description,
      );
    } finally {
      setResolvingId(null);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header Halaman */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="font-mono-data text-[11px] font-medium tracking-[0.07em] uppercase text-[var(--brand-accent-text)]">
            {COPY.portal.claimsQueue.eyebrow}
          </p>
          <h1 className="mt-1 font-body text-[24px] sm:text-[26px] font-semibold leading-tight tracking-[-0.015em] text-[var(--text-primary)]">
            {COPY.portal.claimsQueue.title}
          </h1>
          <p className="mt-1 max-w-[68ch] text-[14px] text-[var(--text-secondary)]">
            {COPY.portal.claimsQueue.subtitle}
          </p>
        </div>

        <Button
          variant="secondary"
          size="sm"
          leftIcon={<RefreshCw className="h-3.5 w-3.5" />}
          loading={loading}
          onClick={() => void loadClaims()}
        >
          Muat Ulang Antrean
        </Button>
      </div>

      {/* Momen Delight Terukur Saat Serah Terima Disetujui */}
      <AnimatePresence>
        {lastHandover && (
          <motion.section
            initial={{ opacity: 0, y: -8 }}
            animate={{
              opacity: 1,
              y: 0,
              transition: { duration: DURATION_OPERATE, ease: EASE_DECEL },
            }}
            exit={{
              opacity: 0,
              y: -6,
              transition: { duration: DURATION_EXIT_OPERATE, ease: EASE_EXIT },
            }}
            role="status"
            className="flex flex-col gap-3 rounded-[var(--radius-card)] border border-[var(--status-returned-border)] bg-[var(--status-returned-bg)] p-4 sm:flex-row sm:items-center sm:justify-between"
          >
            <div className="flex items-start gap-3">
              <CheckCircle2
                className="mt-0.5 h-5 w-5 shrink-0 text-[var(--status-returned)]"
                aria-hidden="true"
              />
              <div>
                <p className="font-mono-data text-[10.5px] font-semibold tracking-[0.07em] uppercase text-[var(--status-returned)]">
                  SERAH TERIMA TERVERIFIKASI · {lastHandover.walTxId} · LSN{" "}
                  {formatLsnHex(
                    lastHandover.walLogs[lastHandover.walLogs.length - 1]?.lsn ??
                      0,
                  )}
                </p>
                <p className="mt-0.5 text-[13.5px] font-semibold text-[var(--text-primary)]">
                  {lastHandover.item.namaBarang} resmi berstatus Dikembalikan.
                </p>
                <p className="mt-0.5 text-[12.5px] text-[var(--text-secondary)]">
                  {COPY.portal.claimsQueue.handoverSuccessBanner}
                </p>
              </div>
            </div>

            <div className="flex shrink-0 flex-wrap items-center gap-2">
              <Link
                to="/lab/bab4"
                className="inline-flex items-center gap-1 rounded-[var(--radius-control)] border border-[var(--status-returned-border)] bg-[var(--bg-surface)] px-3 py-1.5 text-[12.5px] font-semibold text-[var(--status-returned)] hover:bg-[var(--bg-canvas)]"
              >
                <span>Cek WAL Bab 4</span>
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
              <Link
                to="/lab/bab13"
                className="inline-flex items-center gap-1 rounded-[var(--radius-control)] border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 py-1.5 text-[12.5px] font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-canvas)]"
              >
                <span>Sinkron OLAP Bab 13</span>
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
              <button
                type="button"
                onClick={() => setLastHandover(null)}
                className="px-2 py-1 text-[12px] text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
              >
                Tutup
              </button>
            </div>
          </motion.section>
        )}
      </AnimatePresence>

      {/* Strip Kontrol Tab & Status Hak Akses Verifikator */}
      <div className="flex flex-col gap-3 rounded-[var(--radius-card)] border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-4 lg:flex-row lg:items-center lg:justify-between">
        <SegmentedTabs<ClaimTabFilter>
          layoutId="claims-queue-status-tabs"
          ariaLabel="Filter status antrean klaim"
          value={tab}
          onChange={setTab}
          options={[
            {
              value: "PENDING",
              label: COPY.portal.claimsQueue.tabs.pending,
              count: tab === "PENDING" ? claims.length : undefined,
            },
            {
              value: "APPROVED",
              label: COPY.portal.claimsQueue.tabs.approved,
              count: tab === "APPROVED" ? claims.length : undefined,
            },
            {
              value: "REJECTED",
              label: COPY.portal.claimsQueue.tabs.rejected,
              count: tab === "REJECTED" ? claims.length : undefined,
            },
            {
              value: "ALL",
              label: COPY.portal.claimsQueue.tabs.all,
              count: tab === "ALL" ? claims.length : undefined,
            },
          ]}
        />

        <div className="flex flex-wrap items-center gap-3 text-[12.5px]">
          {user ? (
            <span className="text-[var(--text-secondary)]">
              Peran aktif:{" "}
              <strong className="font-mono-data text-[var(--text-primary)]">
                {user.role}
              </strong>{" "}
              ({user.nama})
            </span>
          ) : (
            <span className="text-[var(--text-muted)]">
              {COPY.portal.claimsQueue.permissionHint}
            </span>
          )}
          {(!user || user.role === "MAHASISWA") && (
            <Button
              variant="secondary"
              size="sm"
              leftIcon={<ShieldCheck className="h-3.5 w-3.5" />}
              onClick={() => openAuthModal(user ? "profile" : "login")}
            >
              {user ? "Ganti ke Petugas Demo" : "Masuk sebagai Petugas"}
            </Button>
          )}
        </div>
      </div>

      {/* 4 State Daftar Klaim */}
      {errorMsg ? (
        <InlineErrorBanner
          title={COPY.states.error.network.title}
          message={errorMsg}
          onRetry={() => void loadClaims()}
          retrying={loading}
        />
      ) : loading ? (
        <SkeletonRows rows={4} columns={4} label="Memuat antrean klaim..." />
      ) : claims.length === 0 ? (
        <EmptyState
          icon={<ClipboardCheck className="h-5 w-5" />}
          title={COPY.states.empty.claimsQueue.title}
          description={COPY.states.empty.claimsQueue.description}
          actionLabel={COPY.states.empty.claimsQueue.actionLabel}
          onAction={() => navigate("/katalog")}
          secondaryActionLabel={tab !== "ALL" ? "Tampilkan Semua Status" : undefined}
          onSecondaryAction={tab !== "ALL" ? () => setTab("ALL") : undefined}
        />
      ) : (
        <div className="space-y-4">
          {tab === "ALL" && (
            <p className="font-mono-data text-[11.5px] text-[var(--text-muted)]">
              Ringkasan: {counts.pending} menunggu · {counts.approved} disetujui ·{" "}
              {counts.rejected} ditolak
            </p>
          )}

          {claims.map((claim) => {
            const resolvable = canResolveClaim(claim);
            const isBusy = resolvingId === claim.id;

            return (
              <article
                key={claim.id}
                className="rounded-[var(--radius-card)] border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5 space-y-4"
              >
                {/* Header Baris Klaim */}
                <div className="flex flex-col gap-2 border-b border-[var(--border-hairline)] pb-3.5 sm:flex-row sm:items-start sm:justify-between">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2 font-mono-data text-[11px] text-[var(--text-muted)]">
                      <StatusLabel
                        status={claim.statusKlaim}
                        appearance="framed"
                      />
                      <span aria-hidden="true">·</span>
                      <span>KLAIM #{claim.id}</span>
                      <span aria-hidden="true">·</span>
                      <span>
                        {claim.item?.location?.kodeGedung ?? "UPNVJT"}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>{formatRelativeTimeId(claim.createdAt)}</span>
                    </div>

                    <div className="mt-1.5 flex flex-wrap items-center gap-2">
                      <h2 className="font-body text-[16.5px] font-semibold text-[var(--text-primary)]">
                        {claim.item?.namaBarang ?? `Barang #${claim.itemId}`}
                      </h2>
                      <Link
                        to={`/katalog/${claim.itemId}`}
                        className="inline-flex items-center gap-1 font-mono-data text-[11px] font-medium text-[var(--brand-primary)] hover:underline"
                      >
                        <span>Detail Barang</span>
                        <ExternalLink className="h-3 w-3" aria-hidden="true" />
                      </Link>
                    </div>
                  </div>

                  {/* Hasil Komparasi Hash Server (Zero Exposure Jawaban Rahasia) */}
                  <div
                    className={[
                      "inline-flex shrink-0 items-center gap-1.5 rounded-[4px] border px-2.5 py-1.5 text-[12px] font-medium",
                      claim.jawabanCocok
                        ? "border-[var(--status-returned-border)] bg-[var(--status-returned-bg)] text-[var(--status-returned)]"
                        : "border-[var(--status-pending-border)] bg-[var(--status-pending-bg)] text-[var(--status-pending)]",
                    ].join(" ")}
                  >
                    {claim.jawabanCocok ? (
                      <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                    ) : (
                      <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
                    )}
                    <span>
                      {claim.jawabanCocok
                        ? COPY.portal.claimsQueue.matchBadgeTrue
                        : COPY.portal.claimsQueue.matchBadgeFalse}
                    </span>
                  </div>
                </div>

                {/* Detail Pengklaim & Bukti Verifikasi */}
                <div className="grid grid-cols-1 gap-4 md:grid-cols-3 text-[13px]">
                  <div>
                    <p className="font-mono-data text-[10.5px] uppercase text-[var(--text-muted)]">
                      {COPY.portal.claimsQueue.claimantLabel}
                    </p>
                    <p className="mt-1 font-semibold text-[var(--text-primary)]">
                      {claim.claimant?.nama ?? `Pengguna #${claim.claimantId}`}
                    </p>
                    <p className="font-mono-data text-[11.5px] text-[var(--text-muted)]">
                      {claim.claimant
                        ? `${claim.claimant.npmNim} · ${claim.claimant.fakultas}`
                        : "-"}
                    </p>
                  </div>

                  <div>
                    <p className="font-mono-data text-[10.5px] uppercase text-[var(--text-muted)]">
                      {COPY.portal.claimsQueue.userAnswerLabel}
                    </p>
                    {claim.item?.pertanyaanVerifikasi && (
                      <p className="mt-1 text-[12px] text-[var(--text-muted)]">
                        Q: {claim.item.pertanyaanVerifikasi}
                      </p>
                    )}
                    <p className="mt-1 font-medium text-[var(--text-primary)]">
                      &ldquo;{claim.jawabanVerifikasiUser}&rdquo;
                    </p>
                  </div>

                  <div>
                    <p className="font-mono-data text-[10.5px] uppercase text-[var(--text-muted)]">
                      {COPY.portal.claimsQueue.evidenceLabel}
                    </p>
                    <p className="mt-1 leading-relaxed text-[var(--text-secondary)]">
                      {claim.buktiKepemilikan}
                    </p>
                  </div>
                </div>

                {/* Footer Aksi Atomik atau Riwayat Keputusan */}
                {claim.statusKlaim === "PENDING" ? (
                  <div className="flex flex-col gap-3 border-t border-[var(--border-hairline)] pt-4 lg:flex-row lg:items-center lg:justify-between">
                    {resolvable ? (
                      <>
                        <input
                          type="text"
                          aria-label={COPY.portal.claimsQueue.staffNoteLabel}
                          placeholder={
                            COPY.portal.claimsQueue.staffNotePlaceholder
                          }
                          value={staffNotes[claim.id] ?? ""}
                          onChange={(e) =>
                            setStaffNotes((prev) => ({
                              ...prev,
                              [claim.id]: e.target.value,
                            }))
                          }
                          className="h-9 flex-1 rounded-[var(--radius-control)] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 text-[13px] text-[var(--text-primary)] focus:border-[var(--brand-primary)] focus:outline-none"
                        />

                        <div className="flex shrink-0 flex-wrap items-center gap-2">
                          <Button
                            variant="secondary"
                            size="sm"
                            disabled={isBusy}
                            leftIcon={<XCircle className="h-3.5 w-3.5" />}
                            onClick={() => void handleResolve(claim, "REJECT")}
                          >
                            {COPY.portal.claimsQueue.rejectLabel}
                          </Button>
                          <Button
                            variant="primary"
                            size="sm"
                            loading={isBusy}
                            loadingText={COPY.portal.claimsQueue.processingLabel}
                            leftIcon={<CheckCircle2 className="h-3.5 w-3.5" />}
                            onClick={() => void handleResolve(claim, "APPROVE")}
                          >
                            {COPY.portal.claimsQueue.approveLabel}
                          </Button>
                        </div>
                      </>
                    ) : (
                      <div className="flex w-full flex-wrap items-center justify-between gap-2 text-[12.5px] text-[var(--text-muted)]">
                        <span>{COPY.portal.claimsQueue.permissionHint}</span>
                        <Button
                          variant="secondary"
                          size="sm"
                          onClick={() =>
                            openAuthModal(user ? "profile" : "login")
                          }
                        >
                          {user
                            ? "Ganti ke Akun Petugas Demo"
                            : "Masuk sebagai Verifikator"}
                        </Button>
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border-hairline)] pt-3 text-[12px] text-[var(--text-muted)]">
                    <span>
                      Catatan verifikator:{" "}
                      <strong className="font-normal text-[var(--text-secondary)]">
                        {claim.catatanPetugas || "Tidak ada catatan tambahan."}
                      </strong>
                    </span>
                    {claim.resolvedAt && (
                      <span className="font-mono-data text-[11px]">
                        Diputuskan: {formatDateTimeId(claim.resolvedAt)}
                      </span>
                    )}
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
