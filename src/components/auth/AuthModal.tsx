import { useEffect, useState, type FormEvent } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion } from "motion/react";
import {
  CheckCircle2,
  GraduationCap,
  KeyRound,
  LogOut,
  Mail,
  ShieldCheck,
  UserCheck,
  X,
} from "lucide-react";
import { COPY } from "../../content/copy";
import { useAuth } from "../../context/AuthContext";
import {
  DURATION_EXIT_VIEW,
  DURATION_VIEW,
  EASE_DECEL,
  EASE_EXIT,
} from "../../motion/presets";
import { useSmoothScroll } from "../../motion/SmoothScrollProvider";
import { SurveyorEmblem } from "../layout/AppShell";
import { Button } from "../ui/Button";
import { InlineErrorBanner } from "../ui/FeedbackStates";

const UPNVJT_FACULTIES = [
  "Fakultas Ilmu Komputer",
  "Fakultas Teknik",
  "Fakultas Ekonomi dan Bisnis",
  "Fakultas Ilmu Sosial dan Ilmu Politik",
  "Fakultas Pertanian",
  "Fakultas Arsitektur dan Desain",
  "Fakultas Hukum",
  "Fakultas Kedokteran",
  "Unit Keamanan Kampus",
] as const;

export function AuthModal() {
  const {
    user,
    provider,
    demoAuthEnabled,
    supabaseConfigured,
    authModalOpen,
    authModalMode,
    closeAuthModal,
    loginWithDemo,
    loginWithSupabaseEmail,
    loginWithSupabaseGoogle,
    updateProfile,
    logout,
  } = useAuth();
  const { stop, start } = useSmoothScroll();

  const [demoLoadingRole, setDemoLoadingRole] = useState<
    "MAHASISWA" | "PETUGAS" | null
  >(null);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [emailLoading, setEmailLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // State profil kampus
  const [nama, setNama] = useState("");
  const [npmNim, setNpmNim] = useState("");
  const [fakultas, setFakultas] = useState("");
  const [noWa, setNoWa] = useState("");
  const [savingProfile, setSavingProfile] = useState(false);
  const [profileSavedFlag, setProfileSavedFlag] = useState(false);

  useEffect(() => {
    if (!authModalOpen) return;
    setErrorMsg(null);
    setProfileSavedFlag(false);
    if (user) {
      setNama(user.nama);
      setNpmNim(user.npmNim);
      setFakultas(user.fakultas);
      setNoWa(user.noWa ?? "");
    }
  }, [authModalOpen, user]);

  useEffect(() => {
    if (!authModalOpen) return;
    stop();
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") closeAuthModal();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      start();
    };
  }, [authModalOpen, closeAuthModal, stop, start]);

  const handleDemoLogin = async (role: "MAHASISWA" | "PETUGAS") => {
    setErrorMsg(null);
    setDemoLoadingRole(role);
    try {
      await loginWithDemo(role);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "Gagal masuk menggunakan mode demo.",
      );
    } finally {
      setDemoLoadingRole(null);
    }
  };

  const handleEmailSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setErrorMsg(null);
    if (!email.trim() || !password) {
      setErrorMsg("Masukkan email kampus dan kata sandi terlebih dahulu.");
      return;
    }
    setEmailLoading(true);
    try {
      await loginWithSupabaseEmail(email.trim(), password);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "Gagal masuk dengan email.",
      );
    } finally {
      setEmailLoading(false);
    }
  };

  const handleGoogleLogin = async () => {
    setErrorMsg(null);
    setGoogleLoading(true);
    try {
      await loginWithSupabaseGoogle();
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "Gagal memulai autentikasi Google.",
      );
      setGoogleLoading(false);
    }
  };

  const handleProfileSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setErrorMsg(null);
    setProfileSavedFlag(false);
    if (nama.trim().length < 2 || npmNim.trim().length < 5) {
      setErrorMsg("Nama minimal 2 karakter dan NPM/NIP minimal 5 karakter.");
      return;
    }
    setSavingProfile(true);
    try {
      await updateProfile({
        nama: nama.trim(),
        npmNim: npmNim.trim(),
        fakultas: fakultas.trim() || "Fakultas Ilmu Komputer",
        noWa: noWa.trim() ? noWa.trim() : null,
      });
      setProfileSavedFlag(true);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "Gagal menyimpan profil kampus.",
      );
    } finally {
      setSavingProfile(false);
    }
  };

  const isProfileView = Boolean(user && authModalMode === "profile");

  const modalContent = (
    <AnimatePresence>
      {authModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="findit-auth-modal-title"
        >
          {/* Backdrop */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{
              opacity: 1,
              transition: { duration: DURATION_VIEW * 0.65, ease: EASE_DECEL },
            }}
            exit={{
              opacity: 0,
              transition: { duration: DURATION_EXIT_VIEW, ease: EASE_EXIT },
            }}
            onClick={closeAuthModal}
            className="fixed inset-0 bg-black/50 backdrop-blur-[2px]"
          />

          {/* Dialog Panel */}
          <motion.div
            data-lenis-prevent
            initial={{ opacity: 0, y: 12, scale: 0.985 }}
            animate={{
              opacity: 1,
              y: 0,
              scale: 1,
              transition: { duration: DURATION_VIEW * 0.75, ease: EASE_DECEL },
            }}
            exit={{
              opacity: 0,
              y: 8,
              scale: 0.985,
              transition: { duration: DURATION_EXIT_VIEW, ease: EASE_EXIT },
            }}
            className="relative z-10 max-h-[90dvh] w-full max-w-[520px] overflow-y-auto rounded-[var(--radius-card)] border border-[var(--border-strong)] bg-[var(--bg-surface)] shadow-[var(--shadow-popover)]"
          >
            {/* Header */}
            <div className="flex items-start justify-between gap-4 border-b border-[var(--border-hairline)] px-5 py-4">
              <div className="flex items-start gap-3">
                <SurveyorEmblem size={32} />
                <div>
                  <h2
                    id="findit-auth-modal-title"
                    className="font-display text-[20px] font-semibold leading-tight text-[var(--text-primary)]"
                  >
                    {isProfileView
                      ? COPY.portal.auth.profileTitle
                      : COPY.portal.auth.modalTitle}
                  </h2>
                  <p className="mt-1 text-[13px] leading-snug text-[var(--text-secondary)]">
                    {isProfileView
                      ? COPY.portal.auth.profileSubtitle
                      : COPY.portal.auth.modalSubtitle}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={closeAuthModal}
                aria-label="Tutup dialog akun"
                className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-[var(--radius-control)] text-[var(--text-muted)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)] cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-5 p-5">
              {errorMsg && (
                <InlineErrorBanner
                  title="Autentikasi gagal"
                  message={errorMsg}
                  onDismiss={() => setErrorMsg(null)}
                />
              )}

              {isProfileView && user ? (
                <>
                  {/* Ringkasan Akun Aktif */}
                  <div className="rounded-[var(--radius-card)] border border-[var(--border-hairline)] bg-[var(--bg-subtle)] p-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <p className="font-mono-data text-[10.5px] font-semibold tracking-[0.08em] uppercase text-[var(--text-muted)]">
                          SESI AKTIF ·{" "}
                          {provider === "supabase" ? "SUPABASE AUTH" : "DEMO QUICK-LOGIN"}
                        </p>
                        <p className="mt-1 text-[15px] font-semibold text-[var(--text-primary)]">
                          {user.nama}
                        </p>
                        <p className="font-mono-data text-[12px] text-[var(--text-secondary)]">
                          {user.emailKampus} · {user.role}
                        </p>
                      </div>
                      <Button
                        variant="secondary"
                        size="sm"
                        leftIcon={<LogOut className="h-3.5 w-3.5" />}
                        onClick={() => void logout()}
                      >
                        {COPY.portal.auth.logoutLabel}
                      </Button>
                    </div>

                    {demoAuthEnabled && (
                      <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-[var(--border-hairline)] pt-3">
                        <span className="font-mono-data text-[10.5px] uppercase text-[var(--text-muted)]">
                          Ganti peran demo:
                        </span>
                        <Button
                          variant={user.role === "MAHASISWA" ? "primary" : "secondary"}
                          size="sm"
                          loading={demoLoadingRole === "MAHASISWA"}
                          onClick={() => void handleDemoLogin("MAHASISWA")}
                        >
                          Mahasiswa
                        </Button>
                        <Button
                          variant={user.role === "PETUGAS" ? "primary" : "secondary"}
                          size="sm"
                          loading={demoLoadingRole === "PETUGAS"}
                          onClick={() => void handleDemoLogin("PETUGAS")}
                        >
                          Petugas Kampus
                        </Button>
                      </div>
                    )}
                  </div>

                  {/* Form Kelengkapan Profil Kampus */}
                  <form onSubmit={handleProfileSubmit} className="space-y-3.5">
                    <div>
                      <label
                        htmlFor="profile-nama"
                        className="mb-1 block text-[12.5px] font-medium text-[var(--text-secondary)]"
                      >
                        {COPY.portal.auth.fields.nama}
                      </label>
                      <input
                        id="profile-nama"
                        type="text"
                        required
                        value={nama}
                        onChange={(e) => setNama(e.target.value)}
                        className="h-10 w-full rounded-[var(--radius-control)] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 text-[13.5px] text-[var(--text-primary)] focus:border-[var(--brand-primary)] focus:outline-none"
                      />
                    </div>

                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      <div>
                        <label
                          htmlFor="profile-npm"
                          className="mb-1 block text-[12.5px] font-medium text-[var(--text-secondary)]"
                        >
                          {COPY.portal.auth.fields.npmNim}
                        </label>
                        <input
                          id="profile-npm"
                          type="text"
                          required
                          value={npmNim}
                          onChange={(e) => setNpmNim(e.target.value)}
                          className="h-10 w-full rounded-[var(--radius-control)] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 font-mono-data text-[13px] text-[var(--text-primary)] focus:border-[var(--brand-primary)] focus:outline-none"
                        />
                      </div>

                      <div>
                        <label
                          htmlFor="profile-wa"
                          className="mb-1 block text-[12.5px] font-medium text-[var(--text-secondary)]"
                        >
                          {COPY.portal.auth.fields.noWa}
                        </label>
                        <input
                          id="profile-wa"
                          type="tel"
                          placeholder="0812xxxxxxxx"
                          value={noWa}
                          onChange={(e) => setNoWa(e.target.value)}
                          className="h-10 w-full rounded-[var(--radius-control)] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 font-mono-data text-[13px] text-[var(--text-primary)] focus:border-[var(--brand-primary)] focus:outline-none"
                        />
                      </div>
                    </div>

                    <div>
                      <label
                        htmlFor="profile-fakultas"
                        className="mb-1 block text-[12.5px] font-medium text-[var(--text-secondary)]"
                      >
                        {COPY.portal.auth.fields.fakultas}
                      </label>
                      <select
                        id="profile-fakultas"
                        value={fakultas}
                        onChange={(e) => setFakultas(e.target.value)}
                        className="h-10 w-full rounded-[var(--radius-control)] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 text-[13.5px] text-[var(--text-primary)] focus:border-[var(--brand-primary)] focus:outline-none"
                      >
                        {!UPNVJT_FACULTIES.includes(
                          fakultas as (typeof UPNVJT_FACULTIES)[number],
                        ) &&
                          fakultas && <option value={fakultas}>{fakultas}</option>}
                        {UPNVJT_FACULTIES.map((fac) => (
                          <option key={fac} value={fac}>
                            {fac}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="flex items-center justify-between gap-3 pt-2">
                      {profileSavedFlag ? (
                        <span className="inline-flex items-center gap-1.5 text-[12.5px] font-medium text-[var(--status-returned)]">
                          <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                          Profil tersimpan di PostgreSQL
                        </span>
                      ) : (
                        <span className="text-[12px] text-[var(--text-muted)]">
                          Terhubung ke tabel <code className="font-mono-data">users</code>
                        </span>
                      )}

                      <Button
                        type="submit"
                        variant="primary"
                        loading={savingProfile}
                        loadingText="Menyimpan..."
                        leftIcon={<UserCheck className="h-4 w-4" />}
                      >
                        {COPY.portal.auth.saveProfileLabel}
                      </Button>
                    </div>
                  </form>
                </>
              ) : (
                <>
                  {/* Bagian 1: Mode Demo Quick-Login */}
                  {demoAuthEnabled && (
                    <section className="rounded-[var(--radius-card)] border border-[var(--border-hairline)] bg-[var(--bg-subtle)] p-4">
                      <div className="flex items-center gap-2">
                        <KeyRound
                          className="h-4 w-4 text-[var(--brand-primary)]"
                          aria-hidden="true"
                        />
                        <h3 className="text-[13.5px] font-semibold text-[var(--text-primary)]">
                          {COPY.portal.auth.demoSectionTitle}
                        </h3>
                      </div>
                      <p className="mt-1 text-[12.5px] leading-relaxed text-[var(--text-secondary)]">
                        {COPY.portal.auth.demoSectionNote}
                      </p>

                      <div className="mt-3.5 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                        <button
                          type="button"
                          disabled={demoLoadingRole !== null}
                          onClick={() => void handleDemoLogin("MAHASISWA")}
                          className="flex flex-col items-start rounded-[var(--radius-control)] border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-3.5 text-left hover:border-[var(--brand-primary)] hover:bg-[var(--brand-primary-soft)] transition-colors cursor-pointer disabled:opacity-60"
                        >
                          <div className="flex w-full items-center justify-between">
                            <GraduationCap
                              className="h-4 w-4 text-[var(--brand-primary)]"
                              aria-hidden="true"
                            />
                            <span className="font-mono-data text-[10px] font-semibold uppercase text-[var(--text-muted)]">
                              MAHASISWA
                            </span>
                          </div>
                          <span className="mt-2 text-[13.5px] font-semibold text-[var(--text-primary)]">
                            {demoLoadingRole === "MAHASISWA"
                              ? "Memproses sesi..."
                              : COPY.portal.auth.demoStudentLabel}
                          </span>
                          <span className="mt-0.5 text-[12px] text-[var(--text-muted)]">
                            {COPY.portal.auth.demoStudentHint}
                          </span>
                        </button>

                        <button
                          type="button"
                          disabled={demoLoadingRole !== null}
                          onClick={() => void handleDemoLogin("PETUGAS")}
                          className="flex flex-col items-start rounded-[var(--radius-control)] border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-3.5 text-left hover:border-[var(--brand-primary)] hover:bg-[var(--brand-primary-soft)] transition-colors cursor-pointer disabled:opacity-60"
                        >
                          <div className="flex w-full items-center justify-between">
                            <ShieldCheck
                              className="h-4 w-4 text-[var(--brand-accent-text)]"
                              aria-hidden="true"
                            />
                            <span className="font-mono-data text-[10px] font-semibold uppercase text-[var(--text-muted)]">
                              PETUGAS
                            </span>
                          </div>
                          <span className="mt-2 text-[13.5px] font-semibold text-[var(--text-primary)]">
                            {demoLoadingRole === "PETUGAS"
                              ? "Memproses sesi..."
                              : COPY.portal.auth.demoStaffLabel}
                          </span>
                          <span className="mt-0.5 text-[12px] text-[var(--text-muted)]">
                            {COPY.portal.auth.demoStaffHint}
                          </span>
                        </button>
                      </div>
                    </section>
                  )}

                  {/* Bagian 2: Supabase Auth (Akun Kampus) */}
                  <section className="space-y-3 border-t border-[var(--border-hairline)] pt-4">
                    <div className="flex items-center gap-2">
                      <Mail
                        className="h-4 w-4 text-[var(--text-muted)]"
                        aria-hidden="true"
                      />
                      <h3 className="text-[13.5px] font-semibold text-[var(--text-primary)]">
                        {COPY.portal.auth.supabaseSectionTitle}
                      </h3>
                    </div>

                    {supabaseConfigured ? (
                      <form onSubmit={handleEmailSubmit} className="space-y-3">
                        <div>
                          <label
                            htmlFor="auth-email"
                            className="mb-1 block text-[12.5px] font-medium text-[var(--text-secondary)]"
                          >
                            {COPY.portal.auth.emailLabel}
                          </label>
                          <input
                            id="auth-email"
                            type="email"
                            autoComplete="email"
                            placeholder={COPY.portal.auth.emailPlaceholder}
                            value={email}
                            onChange={(e) => setEmail(e.target.value)}
                            className="h-10 w-full rounded-[var(--radius-control)] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 text-[13.5px] text-[var(--text-primary)] focus:border-[var(--brand-primary)] focus:outline-none"
                          />
                        </div>

                        <div>
                          <label
                            htmlFor="auth-password"
                            className="mb-1 block text-[12.5px] font-medium text-[var(--text-secondary)]"
                          >
                            {COPY.portal.auth.passwordLabel}
                          </label>
                          <input
                            id="auth-password"
                            type="password"
                            autoComplete="current-password"
                            placeholder={COPY.portal.auth.passwordPlaceholder}
                            value={password}
                            onChange={(e) => setPassword(e.target.value)}
                            className="h-10 w-full rounded-[var(--radius-control)] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 text-[13.5px] text-[var(--text-primary)] focus:border-[var(--brand-primary)] focus:outline-none"
                          />
                        </div>

                        <div className="flex flex-col gap-2 pt-1 sm:flex-row">
                          <Button
                            type="submit"
                            variant="primary"
                            fullWidth
                            loading={emailLoading}
                          >
                            {COPY.portal.auth.signInEmailLabel}
                          </Button>
                          <Button
                            type="button"
                            variant="secondary"
                            fullWidth
                            loading={googleLoading}
                            onClick={() => void handleGoogleLogin()}
                          >
                            {COPY.portal.auth.signInGoogleLabel}
                          </Button>
                        </div>
                      </form>
                    ) : (
                      <p className="rounded-[var(--radius-control)] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3.5 py-2.5 text-[12.5px] leading-relaxed text-[var(--text-muted)]">
                        {COPY.portal.auth.supabaseNotConfiguredNote}
                      </p>
                    )}
                  </section>
                </>
              )}
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );

  if (typeof document === "undefined") return null;
  return createPortal(modalContent, document.body);
}
