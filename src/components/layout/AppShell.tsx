import { useEffect, useState, type ReactNode } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { AnimatePresence, motion } from "motion/react";
import {
  ClipboardCheck,
  Compass,
  FilePlus2,
  Info,
  LogIn,
  LogOut,
  Menu,
  PackageSearch,
  Plus,
  User as UserIcon,
  X,
} from "lucide-react";
import type { User } from "../../../shared/types";
import { COPY } from "../../content/copy";
import { getInitials } from "../../lib/api";
import {
  DURATION_EXIT_VIEW,
  DURATION_VIEW,
  EASE_DECEL,
  EASE_EXIT,
  TRANSITION_SHARED_LAYOUT,
} from "../../motion/presets";
import { useSmoothScroll } from "../../motion/SmoothScrollProvider";
import { Button } from "../ui/Button";
import { ThemeSwitcher } from "../ui/ThemeSwitcher";

/* ==========================================================================
 * Emblem Geometris Surveyor FindIt UPNVJT (SVG bersih, zero emoji)
 * ========================================================================== */

export function SurveyorEmblem({ size = 32 }: { size?: number }) {
  return (
    <span
      aria-hidden="true"
      style={{ width: size, height: size }}
      className="inline-flex shrink-0 items-center justify-center rounded-[var(--radius-control)] bg-[var(--bg-ink-slab)] border border-[var(--border-ink)] shadow-[var(--shadow-subtle)]"
    >
      <svg
        width={Math.round(size * 0.6)}
        height={Math.round(size * 0.6)}
        viewBox="0 0 20 20"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
      >
        <line
          x1="10"
          y1="2"
          x2="10"
          y2="18"
          stroke="var(--brand-accent-bright)"
          strokeWidth="1.5"
        />
        <line
          x1="2"
          y1="10"
          x2="18"
          y2="10"
          stroke="var(--brand-accent-bright)"
          strokeWidth="1.5"
        />
        <circle
          cx="10"
          cy="10"
          r="5"
          stroke="var(--brand-accent-bright)"
          strokeWidth="1.2"
          strokeOpacity="0.65"
        />
        <rect
          x="8.2"
          y="8.2"
          width="3.6"
          height="3.6"
          transform="rotate(45 10 10)"
          fill="var(--brand-accent-bright)"
        />
      </svg>
    </span>
  );
}

/* ==========================================================================
 * Item Navigasi Utama (4 rute pusat + CTA Lapor + Akun/Masuk)
 * ========================================================================== */

export const TOP_NAV_ITEMS = [
  {
    id: "home",
    label: COPY.nav.home,
    to: "/",
    icon: Compass,
    match: (p: string) => p === "/",
  },
  {
    id: "katalog",
    label: COPY.nav.catalog,
    to: "/katalog",
    icon: PackageSearch,
    match: (p: string) => p === "/katalog" || p.startsWith("/katalog/"),
  },
  {
    id: "klaim",
    label: COPY.nav.claims,
    to: "/klaim",
    icon: ClipboardCheck,
    match: (p: string) => p === "/klaim" || p.startsWith("/klaim/"),
  },
  {
    id: "tentang",
    label: COPY.nav.about,
    to: "/tentang",
    icon: Info,
    match: (p: string) => p === "/tentang",
  },
] as const;

export interface AppShellProps {
  children: ReactNode;
  user?: User | null;
  pendingClaimsCount?: number;
  onLogout?: () => void;
}

/* ==========================================================================
 * Mobile Navigation Drawer (`data-lenis-prevent` + stop/start Lenis)
 * ========================================================================== */

function MobileDrawer({
  open,
  onClose,
  pathname,
  user,
  pendingClaimsCount,
  onLogout,
}: {
  open: boolean;
  onClose: () => void;
  pathname: string;
  user?: User | null;
  pendingClaimsCount?: number;
  onLogout?: () => void;
}) {
  const { stop, start } = useSmoothScroll();

  useEffect(() => {
    if (!open) return;
    stop();

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);

    return () => {
      window.removeEventListener("keydown", onKeyDown);
      start();
    };
  }, [open, onClose, stop, start]);

  return (
    <AnimatePresence>
      {open && (
        <div
          className="fixed inset-0 z-50 lg:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="Menu navigasi FindIt UPNVJT"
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
            onClick={onClose}
            className="fixed inset-0 bg-black/45"
          />

          <motion.aside
            data-lenis-prevent
            initial={{ x: "-100%" }}
            animate={{
              x: 0,
              transition: { duration: DURATION_VIEW, ease: EASE_DECEL },
            }}
            exit={{
              x: "-100%",
              transition: { duration: DURATION_EXIT_VIEW, ease: EASE_EXIT },
            }}
            className="fixed inset-y-0 left-0 flex w-[296px] max-w-[85vw] flex-col border-r border-[var(--border-hairline)] bg-[var(--bg-surface)] shadow-[var(--shadow-popover)]"
          >
            <div className="flex h-14 shrink-0 items-center justify-between border-b border-[var(--border-hairline)] px-4">
              <Link to="/" onClick={onClose} className="flex items-center gap-2.5">
                <SurveyorEmblem size={28} />
                <span className="font-display text-[18px] font-bold tracking-[-0.02em] text-[var(--text-primary)]">
                  FindIt
                </span>
              </Link>
              <button
                type="button"
                onClick={onClose}
                aria-label="Tutup menu navigasi"
                className="inline-flex h-9 w-9 items-center justify-center rounded-[var(--radius-control)] text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)] cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div data-lenis-prevent className="flex-1 overflow-y-auto px-3 py-4">
              <nav aria-label="Navigasi seluler" className="space-y-1">
                {TOP_NAV_ITEMS.map((item) => {
                  const active = item.match(pathname);
                  const Icon = item.icon;
                  return (
                    <Link
                      key={item.id}
                      to={item.to}
                      onClick={onClose}
                      aria-current={active ? "page" : undefined}
                      className={[
                        "flex items-center gap-3 rounded-[var(--radius-control)] px-3 py-2.5 text-[14px] font-medium transition-colors",
                        active
                          ? "bg-[var(--brand-primary-soft)] text-[var(--brand-primary)] font-semibold"
                          : "text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]",
                      ].join(" ")}
                    >
                      <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                      <span className="flex-1">{item.label}</span>
                      {item.id === "klaim" &&
                        typeof pendingClaimsCount === "number" &&
                        pendingClaimsCount > 0 && (
                          <span className="rounded-full bg-[var(--status-pending-bg)] px-2 py-0.5 text-[11px] font-semibold tabular-nums text-[var(--status-pending)]">
                            {pendingClaimsCount}
                          </span>
                        )}
                    </Link>
                  );
                })}

                <Link
                  to="/lapor"
                  onClick={onClose}
                  className={[
                    "flex items-center gap-3 rounded-[var(--radius-control)] px-3 py-2.5 text-[14px] font-medium transition-colors",
                    pathname === "/lapor"
                      ? "bg-[var(--brand-primary-soft)] text-[var(--brand-primary)] font-semibold"
                      : "text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]",
                  ].join(" ")}
                >
                  <FilePlus2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>Lapor Barang</span>
                </Link>
              </nav>

              <div className="mt-6 border-t border-[var(--border-hairline)] pt-4">
                <p className="mb-2 px-1 text-[12px] font-semibold text-[var(--text-muted)]">
                  Tema Tampilan
                </p>
                <ThemeSwitcher variant="segmented" />
              </div>
            </div>

            <div className="shrink-0 space-y-2.5 border-t border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-4 py-3.5">
              {user ? (
                <div className="space-y-2">
                  <Link
                    to="/profil"
                    onClick={onClose}
                    className="flex items-center gap-2.5 rounded-[var(--radius-control)] border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 py-2 text-[13.5px] font-medium text-[var(--text-primary)]"
                  >
                    <span className="inline-flex h-7 w-7 items-center justify-center rounded-[6px] bg-[var(--bg-ink-slab)] text-[11px] font-bold text-[var(--brand-accent-bright)]">
                      {getInitials(user.nama)}
                    </span>
                    <span className="min-w-0 flex-1 truncate">{user.nama}</span>
                    <UserIcon className="h-3.5 w-3.5 text-[var(--text-muted)]" />
                  </Link>
                  {onLogout && (
                    <Button
                      variant="ghost"
                      size="sm"
                      fullWidth
                      leftIcon={<LogOut className="h-3.5 w-3.5" />}
                      onClick={() => {
                        onClose();
                        onLogout();
                      }}
                    >
                      Keluar dari Akun
                    </Button>
                  )}
                </div>
              ) : (
                <div className="grid grid-cols-2 gap-2">
                  <Link
                    to="/login"
                    onClick={onClose}
                    className="inline-flex h-9 items-center justify-center gap-1.5 rounded-[var(--radius-control)] border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[13px] font-semibold text-[var(--text-primary)]"
                  >
                    <LogIn className="h-3.5 w-3.5" />
                    Masuk
                  </Link>
                  <Link
                    to="/register"
                    onClick={onClose}
                    className="inline-flex h-9 items-center justify-center rounded-[var(--radius-control)] bg-[var(--brand-primary)] text-[13px] font-semibold text-[var(--text-on-brand)]"
                  >
                    Daftar
                  </Link>
                </div>
              )}
            </div>
          </motion.aside>
        </div>
      )}
    </AnimatePresence>
  );
}

/* ==========================================================================
 * Unified Institutional Footer (Hadir konsisten di seluruh 10 layar)
 * ========================================================================== */

function InstitutionalFooter() {
  return (
    <footer className="mt-auto border-t border-[var(--border-hairline)] bg-[var(--bg-subtle)] text-[var(--text-secondary)]">
      <div className="mx-auto max-w-[1440px] px-4 py-10 sm:px-6 lg:px-10">
        <div className="grid grid-cols-1 gap-8 md:grid-cols-12">
          <div className="md:col-span-5">
            <div className="flex items-center gap-2">
              <span className="font-display text-[17px] font-bold tracking-[-0.02em] text-[var(--text-primary)]">
                FindIt · {COPY.brand.campus}
              </span>
            </div>
            <p className="mt-2.5 max-w-[44ch] text-[13.5px] leading-relaxed text-[var(--text-secondary)]">
              {COPY.brand.address}
            </p>
          </div>

          <div className="md:col-span-4">
            <h2 className="text-[13px] font-semibold text-[var(--text-primary)]">
              Navigasi
            </h2>
            <nav
              aria-label="Navigasi footer"
              className="mt-2.5 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[13.5px]"
            >
              <Link to="/" className="hover:text-[var(--text-primary)] transition-colors">
                Beranda
              </Link>
              <Link to="/katalog" className="hover:text-[var(--text-primary)] transition-colors">
                Katalog Barang
              </Link>
              <Link to="/lapor" className="hover:text-[var(--text-primary)] transition-colors">
                Lapor Barang
              </Link>
              <Link to="/klaim" className="hover:text-[var(--text-primary)] transition-colors">
                Antrean Klaim
              </Link>
              <Link to="/profil" className="hover:text-[var(--text-primary)] transition-colors">
                Profil Akun
              </Link>
              <Link to="/tentang" className="hover:text-[var(--text-primary)] transition-colors">
                Tentang Kami
              </Link>
            </nav>
          </div>

          <div className="md:col-span-3">
            <h2 className="text-[13px] font-semibold text-[var(--text-primary)]">
              Kontak & Bantuan Kampus
            </h2>
            <div className="mt-2.5 space-y-1 text-[13.5px] tabular-nums">
              <p>Tel: {COPY.brand.phone}</p>
              <p>Email: {COPY.brand.email}</p>
            </div>
          </div>
        </div>

        <div className="mt-8 flex flex-col gap-2 border-t border-[var(--border-hairline)] pt-5 text-[12px] text-[var(--text-muted)] sm:flex-row sm:items-center sm:justify-between">
          <p>{COPY.brand.copyright}</p>
          <p>{COPY.brand.privacyNote}</p>
        </div>
      </div>
    </footer>
  );
}

/* ==========================================================================
 * AppShell — Unified Top Navigation Rail (72px Desktop / 56px Mobile)
 * ========================================================================== */

export function AppShell({
  children,
  user = null,
  pendingClaimsCount,
  onLogout,
}: AppShellProps) {
  const location = useLocation();
  const navigate = useNavigate();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  useEffect(() => {
    setMobileMenuOpen(false);
  }, [location.pathname]);

  const isAuthPage =
    location.pathname === "/login" || location.pathname === "/register";
  const isProfilePage = location.pathname === "/profil";
  const isReportPage = location.pathname === "/lapor";

  const shortName = user
    ? user.nama
        .split(" ")
        .slice(0, 2)
        .join(" ")
        .replace(/,+$/, "")
    : "";

  return (
    <div className="flex min-h-dvh flex-col bg-[var(--bg-canvas)] text-[var(--text-primary)]">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-[60] focus:rounded-[var(--radius-control)] focus:bg-[var(--brand-primary)] focus:px-3.5 focus:py-2 focus:text-[13px] focus:font-medium focus:text-[var(--text-on-brand)]"
      >
        Langsung ke konten utama
      </a>

      <header className="sticky top-0 z-40 h-14 lg:h-[72px] w-full border-b border-[var(--border-hairline)] bg-[var(--bg-canvas)]/95 backdrop-blur-[6px]">
        <div className="mx-auto flex h-full max-w-[1440px] items-center justify-between gap-4 px-4 sm:px-6 lg:px-10">
          {/* Kiri: Menu mobile + Brand FindIt */}
          <div className="flex items-center gap-2.5 sm:gap-3">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Buka menu navigasi"
              className="inline-flex h-9 w-9 items-center justify-center rounded-[var(--radius-control)] border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-primary)] hover:bg-[var(--bg-subtle)] lg:hidden cursor-pointer"
            >
              <Menu className="h-4 w-4" />
            </button>

            <Link
              to="/"
              className="inline-flex items-center gap-2.5 whitespace-nowrap rounded-[6px] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[var(--focus-ring)]"
            >
              <SurveyorEmblem size={30} />
              <span className="font-display text-[20px] font-bold leading-none tracking-[-0.02em] text-[var(--text-primary)]">
                FindIt
              </span>
              <span
                aria-hidden="true"
                className="hidden sm:inline-block h-4 w-px bg-[var(--border-strong)]"
              />
              <span className="hidden sm:inline text-[12.5px] font-medium text-[var(--text-muted)]">
                {COPY.brand.campus}
              </span>
            </Link>
          </div>

          {/* Tengah: 4 Link Navigasi Utama */}
          <nav
            aria-label="Navigasi utama FindIt"
            className="hidden lg:flex h-full items-center gap-8"
          >
            {TOP_NAV_ITEMS.map((item) => {
              const active = item.match(location.pathname);
              return (
                <Link
                  key={item.id}
                  to={item.to}
                  aria-current={active ? "page" : undefined}
                  className={[
                    "relative inline-flex h-full items-center gap-1.5 text-[14px] transition-colors duration-150",
                    active
                      ? "font-semibold text-[var(--text-primary)]"
                      : "font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)]",
                  ].join(" ")}
                >
                  <span>{item.label}</span>
                  {item.id === "klaim" &&
                    typeof pendingClaimsCount === "number" &&
                    pendingClaimsCount > 0 && (
                      <span className="rounded-full bg-[var(--status-pending-bg)] px-1.5 py-0.5 text-[11px] font-semibold leading-none tabular-nums text-[var(--status-pending)]">
                        {pendingClaimsCount}
                      </span>
                    )}
                  {active && (
                    <motion.span
                      layoutId="top-nav-active-underline"
                      transition={TRANSITION_SHARED_LAYOUT}
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-x-0 bottom-0 h-[2.5px] rounded-t-full bg-[var(--brand-accent)]"
                    />
                  )}
                </Link>
              );
            })}
          </nav>

          {/* Kanan: ThemeSwitcher + Masuk/Profil + Lapor Barang */}
          <div className="flex items-center gap-2 sm:gap-3">
            <div className="hidden md:flex items-center">
              <ThemeSwitcher variant="popover" compact />
            </div>

            {user ? (
              <Link
                to="/profil"
                aria-current={isProfilePage ? "page" : undefined}
                title={`Profil ${user.nama}`}
                className={[
                  "hidden lg:inline-flex h-10 items-center gap-2 rounded-[var(--radius-control)] border px-3 text-[13.5px] font-semibold transition-colors duration-150",
                  isProfilePage
                    ? "border-[var(--brand-primary)] bg-[var(--bg-surface)] text-[var(--text-primary)]"
                    : "border-[var(--border-hairline)] bg-[var(--bg-subtle)] text-[var(--text-primary)] hover:border-[var(--border-strong)] hover:bg-[var(--bg-surface)]",
                ].join(" ")}
              >
                <span className="text-[12px] font-bold text-[var(--brand-primary)]">
                  {getInitials(user.nama)}
                </span>
                <span aria-hidden="true" className="text-[var(--text-muted)]">
                  ·
                </span>
                <span className="max-w-[130px] truncate">{shortName}</span>
              </Link>
            ) : (
              <Link
                to="/login"
                aria-current={isAuthPage ? "page" : undefined}
                className={[
                  "relative hidden lg:inline-flex h-[72px] items-center px-1.5 text-[14px] transition-colors duration-150",
                  isAuthPage
                    ? "font-semibold text-[var(--text-primary)]"
                    : "font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)]",
                ].join(" ")}
              >
                <span>{COPY.nav.login}</span>
                {isAuthPage && (
                  <motion.span
                    layoutId="top-nav-active-underline"
                    transition={TRANSITION_SHARED_LAYOUT}
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-x-0 bottom-0 h-[2.5px] rounded-t-full bg-[var(--brand-accent)]"
                  />
                )}
              </Link>
            )}

            <Button
              variant="primary"
              size="sm"
              leftIcon={<Plus className="h-3.5 w-3.5" />}
              onClick={() => navigate("/lapor")}
              className={[
                "lg:h-10 lg:px-4 lg:text-[13.5px] font-semibold",
                isReportPage ? "ring-2 ring-[var(--brand-accent)] ring-offset-1" : "",
              ].join(" ")}
            >
              <span className="hidden sm:inline">Lapor Barang</span>
              <span className="sm:hidden">Lapor</span>
            </Button>
          </div>
        </div>
      </header>

      <main id="main-content" className="flex-1 min-w-0">
        {children}
      </main>

      <InstitutionalFooter />

      <MobileDrawer
        open={mobileMenuOpen}
        onClose={() => setMobileMenuOpen(false)}
        pathname={location.pathname}
        user={user}
        pendingClaimsCount={pendingClaimsCount}
        onLogout={onLogout}
      />
    </div>
  );
}
