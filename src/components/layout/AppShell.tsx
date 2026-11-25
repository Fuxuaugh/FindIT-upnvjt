import {
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { AnimatePresence, motion } from "motion/react";
import {
  Activity,
  ChevronRight,
  ClipboardCheck,
  Compass,
  Database,
  FilePlus2,
  GitBranch,
  Layers,
  LogIn,
  LogOut,
  Menu,
  Network,
  PackageSearch,
  Plus,
  User as UserIcon,
  X,
} from "lucide-react";
import type { DbMode, User } from "../../../shared/types";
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
 * Emblem Geometris Surveyor FindIt UPNVJT (SVG konsisten, zero emoji)
 * ========================================================================== */

export function SurveyorEmblem({ size = 30 }: { size?: number }) {
  return (
    <span
      aria-hidden="true"
      style={{ width: size, height: size }}
      className="inline-flex shrink-0 items-center justify-center rounded-[var(--radius-control)] bg-[var(--bg-ink-slab)] border border-[var(--border-ink)] shadow-[var(--shadow-subtle)]"
    >
      <svg
        width={Math.round(size * 0.62)}
        height={Math.round(size * 0.62)}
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
          strokeWidth="1.4"
        />
        <line
          x1="2"
          y1="10"
          x2="18"
          y2="10"
          stroke="var(--brand-accent-bright)"
          strokeWidth="1.4"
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
 * Struktur Navigasi & Breadcrumb Kontekstual
 * ========================================================================== */

interface NavItemDef {
  id: string;
  label: string;
  to: string;
  icon: typeof Compass;
  match: (pathname: string) => boolean;
  meta?: string;
}

interface NavGroupDef {
  id: string;
  label: string;
  items: readonly NavItemDef[];
}

export const SHOWCASE_NAV_ITEMS: ReadonlyArray<{
  id: string;
  label: string;
  to: string;
  match: (pathname: string) => boolean;
}> = [
  {
    id: "home",
    label: "Beranda",
    to: "/",
    match: (p) => p === "/",
  },
  {
    id: "katalog",
    label: "Katalog Barang",
    to: "/katalog",
    match: (p) => p === "/katalog" || p.startsWith("/katalog/") || p === "/lapor",
  },
  {
    id: "klaim",
    label: "Antrean Klaim",
    to: "/klaim",
    match: (p) => p === "/klaim" || p.startsWith("/klaim/"),
  },
  {
    id: "lab",
    label: "Lab Basis Data",
    to: "/lab/bab4",
    match: (p) => p === "/lab" || p.startsWith("/lab/"),
  },
] as const;

export const WORKSPACE_NAV_GROUPS: readonly NavGroupDef[] = [
  {
    id: "beranda",
    label: "Beranda",
    items: [
      {
        id: "home",
        label: "Beranda Showcase",
        to: "/",
        icon: Compass,
        match: (p) => p === "/",
      },
    ],
  },
  {
    id: "portal",
    label: "Portal Kampus",
    items: [
      {
        id: "katalog",
        label: "Katalog Barang",
        to: "/katalog",
        icon: PackageSearch,
        match: (p) => p === "/katalog" || p.startsWith("/katalog/"),
      },
      {
        id: "lapor",
        label: "Lapor Barang",
        to: "/lapor",
        icon: FilePlus2,
        match: (p) => p === "/lapor",
      },
      {
        id: "klaim",
        label: "Antrean Klaim",
        to: "/klaim",
        icon: ClipboardCheck,
        match: (p) => p === "/klaim" || p.startsWith("/klaim/"),
      },
    ],
  },
  {
    id: "lab",
    label: "Lab Basis Data",
    items: [
      {
        id: "bab4",
        label: "Recovery WAL & ARIES",
        to: "/lab/bab4",
        icon: Activity,
        meta: "Bab 4",
        match: (p) => p === "/lab" || p === "/lab/bab4" || p.startsWith("/lab/bab4/"),
      },
      {
        id: "bab5-7",
        label: "Index & EXPLAIN",
        to: "/lab/bab5-7",
        icon: Database,
        meta: "Bab 5–7",
        match: (p) => p === "/lab/bab5-7" || p.startsWith("/lab/bab5-7/"),
      },
      {
        id: "bab13",
        label: "DW & OLAP Cube",
        to: "/lab/bab13",
        icon: Layers,
        meta: "Bab 13",
        match: (p) => p === "/lab/bab13" || p.startsWith("/lab/bab13/"),
      },
      {
        id: "bab8-12",
        label: "Distribusi, NoSQL & XML",
        to: "/lab/bab8-12",
        icon: Network,
        meta: "Bab 8–12",
        match: (p) => p === "/lab/bab8-12" || p.startsWith("/lab/bab8-12/"),
      },
    ],
  },
] as const;

export interface BreadcrumbSegment {
  label: string;
  to?: string;
}

function resolveBreadcrumbs(pathname: string): BreadcrumbSegment[] {
  if (pathname === "/") {
    return [{ label: "Beranda Showcase" }];
  }
  if (pathname === "/katalog") {
    return [
      { label: "Portal Kampus", to: "/katalog" },
      { label: "Katalog Barang" },
    ];
  }
  if (pathname.startsWith("/katalog/")) {
    return [
      { label: "Portal Kampus", to: "/katalog" },
      { label: "Katalog Barang", to: "/katalog" },
      { label: "Detail Barang" },
    ];
  }
  if (pathname === "/lapor") {
    return [
      { label: "Portal Kampus", to: "/katalog" },
      { label: "Lapor Barang" },
    ];
  }
  if (pathname === "/klaim" || pathname.startsWith("/klaim/")) {
    return [
      { label: "Portal Kampus", to: "/katalog" },
      { label: "Antrean Klaim" },
    ];
  }
  if (pathname === "/lab" || pathname.startsWith("/lab/bab4")) {
    return [
      { label: "Lab Basis Data", to: "/lab/bab4" },
      { label: "Bab 4 · Recovery WAL & ARIES" },
    ];
  }
  if (pathname.startsWith("/lab/bab5-7")) {
    return [
      { label: "Lab Basis Data", to: "/lab/bab4" },
      { label: "Bab 5–7 · Index & EXPLAIN" },
    ];
  }
  if (pathname.startsWith("/lab/bab13")) {
    return [
      { label: "Lab Basis Data", to: "/lab/bab4" },
      { label: "Bab 13 · Data Warehouse & OLAP" },
    ];
  }
  if (pathname.startsWith("/lab/bab8-12")) {
    return [
      { label: "Lab Basis Data", to: "/lab/bab4" },
      { label: "Bab 8–12 · Distribusi, NoSQL & XML" },
    ];
  }
  return [{ label: "FindIt UPNVJT" }];
}

/* ==========================================================================
 * Props & Komponen Pembantu Akun / Status PG
 * ========================================================================== */

export interface AppShellProps {
  children: ReactNode;
  user?: User | null;
  dbMode?: DbMode;
  pendingClaimsCount?: number;
  onOpenAuth?: () => void;
  onLogout?: () => void;
  breadcrumbOverride?: BreadcrumbSegment[];
  layoutMode?: "auto" | "showcase" | "workspace";
}

function PgStatusIndicator({ dbMode = "postgres" }: { dbMode?: DbMode }) {
  const isPostgres = dbMode === "postgres";
  return (
    <span
      title={
        isPostgres
          ? "Terhubung ke PostgreSQL Supabase aktif"
          : "Berjalan dengan penyimpanan in-memory lokal (dataset demo UPNVJT)"
      }
      className="inline-flex items-center gap-1.5 font-mono-data text-[11px] font-medium tracking-[0.06em] text-[var(--text-muted)] whitespace-nowrap"
    >
      <span
        aria-hidden="true"
        className={[
          "inline-block h-[7px] w-[7px] shrink-0 rounded-full",
          isPostgres
            ? "bg-[var(--status-returned)]"
            : "bg-[var(--brand-accent)]",
        ].join(" ")}
      />
      <span>{isPostgres ? "IF221114 · PG LIVE" : "IF221114 · PG DEMO"}</span>
    </span>
  );
}

function AccountAction({
  user,
  onOpenAuth,
  onLogout,
  compact = false,
}: {
  user?: User | null;
  onOpenAuth?: () => void;
  onLogout?: () => void;
  compact?: boolean;
}) {
  if (!user) {
    return (
      <button
        type="button"
        onClick={onOpenAuth}
        className="inline-flex h-9 items-center gap-1.5 rounded-[var(--radius-control)] px-2.5 text-[13.5px] font-medium text-[var(--text-primary)] hover:bg-[var(--bg-subtle)] transition-colors duration-150 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--focus-ring)]"
      >
        <LogIn className="h-3.5 w-3.5 text-[var(--text-muted)]" aria-hidden="true" />
        <span>Masuk</span>
      </button>
    );
  }

  const firstName = user.nama.split(" ")[0] || user.nama;
  const roleLabel =
    user.role === "PETUGAS"
      ? "Petugas"
      : user.role === "ADMIN"
        ? "Admin"
        : "Mahasiswa";

  return (
    <div className="inline-flex items-center gap-1.5">
      <button
        type="button"
        onClick={onOpenAuth}
        title={`${user.nama} (${roleLabel} · ${user.fakultas})`}
        className="inline-flex h-9 items-center gap-2 rounded-[var(--radius-control)] border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2.5 text-[13px] font-medium text-[var(--text-primary)] hover:border-[var(--border-strong)] hover:bg-[var(--bg-subtle)] transition-colors duration-150 cursor-pointer"
      >
        <UserIcon className="h-3.5 w-3.5 shrink-0 text-[var(--brand-primary)]" aria-hidden="true" />
        <span className="max-w-[120px] truncate">{firstName}</span>
        {!compact && (
          <span className="hidden sm:inline font-mono-data text-[11px] uppercase text-[var(--text-muted)]">
            · {roleLabel}
          </span>
        )}
      </button>
      {onLogout && (
        <button
          type="button"
          onClick={onLogout}
          aria-label="Keluar dari akun"
          title="Keluar"
          className="inline-flex h-9 w-9 items-center justify-center rounded-[var(--radius-control)] text-[var(--text-muted)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)] transition-colors duration-150 cursor-pointer"
        >
          <LogOut className="h-4 w-4" />
        </button>
      )}
    </div>
  );
}

/* ==========================================================================
 * Daftar Navigasi Sidebar / Mobile Drawer Bersama
 * ========================================================================== */

function WorkspaceNavList({
  pathname,
  layoutPrefix,
  pendingClaimsCount,
  onNavigate,
}: {
  pathname: string;
  layoutPrefix: string;
  pendingClaimsCount?: number;
  onNavigate?: () => void;
}) {
  return (
    <nav aria-label="Navigasi utama FindIt" className="space-y-5">
      {WORKSPACE_NAV_GROUPS.map((group) => (
        <div key={group.id}>
          <p className="mb-1.5 px-2.5 font-mono-data text-[11px] font-semibold tracking-[0.07em] uppercase text-[var(--text-muted)]">
            {group.label}
          </p>
          <ul className="space-y-0.5">
            {group.items.map((item) => {
              const active = item.match(pathname);
              const Icon = item.icon;
              return (
                <li key={item.id}>
                  <Link
                    to={item.to}
                    onClick={onNavigate}
                    aria-current={active ? "page" : undefined}
                    className={[
                      "relative flex items-center gap-2.5 rounded-[var(--radius-control)] px-2.5 py-2 text-[13.5px] font-medium transition-colors duration-150",
                      "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--focus-ring)]",
                      active
                        ? "text-[var(--text-primary)]"
                        : "text-[var(--text-secondary)] hover:bg-[var(--bg-subtle-hover)] hover:text-[var(--text-primary)]",
                    ].join(" ")}
                  >
                    {active && (
                      <motion.span
                        layoutId={`${layoutPrefix}-active-bg`}
                        transition={TRANSITION_SHARED_LAYOUT}
                        aria-hidden="true"
                        className="pointer-events-none absolute inset-0 rounded-[var(--radius-control)] border border-[var(--border-hairline)] bg-[var(--bg-surface)] shadow-[var(--shadow-subtle)]"
                      />
                    )}

                    <Icon
                      className={[
                        "relative z-10 h-4 w-4 shrink-0",
                        active
                          ? "text-[var(--brand-primary)]"
                          : "text-[var(--text-muted)]",
                      ].join(" ")}
                      aria-hidden="true"
                    />

                    <span className="relative z-10 min-w-0 flex-1 truncate">
                      {item.label}
                    </span>

                    {item.id === "klaim" &&
                      typeof pendingClaimsCount === "number" &&
                      pendingClaimsCount > 0 && (
                        <span className="relative z-10 font-mono-data text-[11px] font-semibold text-[var(--status-pending)]">
                          {pendingClaimsCount}
                        </span>
                      )}

                    {item.meta && (
                      <span className="relative z-10 font-mono-data text-[11px] text-[var(--text-muted)]">
                        {item.meta}
                      </span>
                    )}
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </nav>
  );
}

/* ==========================================================================
 * Mobile Navigation Drawer (`data-lenis-prevent` + sinkron stop/start Lenis)
 * ========================================================================== */

function MobileDrawer({
  open,
  onClose,
  pathname,
  user,
  dbMode,
  pendingClaimsCount,
  onOpenAuth,
  onLogout,
}: {
  open: boolean;
  onClose: () => void;
  pathname: string;
  user?: User | null;
  dbMode?: DbMode;
  pendingClaimsCount?: number;
  onOpenAuth?: () => void;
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
            className="fixed inset-0 bg-black/45"
          />

          {/* Slide-over drawer panel */}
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
            className="fixed inset-y-0 left-0 flex w-[292px] max-w-[85vw] flex-col border-r border-[var(--border-hairline)] bg-[var(--bg-subtle)] shadow-[var(--shadow-popover)]"
          >
            <div className="flex h-14 shrink-0 items-center justify-between border-b border-[var(--border-hairline)] px-4">
              <Link
                to="/"
                onClick={onClose}
                className="flex items-center gap-2.5"
              >
                <SurveyorEmblem size={28} />
                <div className="leading-tight">
                  <span className="font-display text-[17px] font-semibold tracking-[-0.02em] text-[var(--text-primary)]">
                    FindIt UPNVJT
                  </span>
                </div>
              </Link>
              <button
                type="button"
                onClick={onClose}
                aria-label="Tutup menu navigasi"
                className="inline-flex h-9 w-9 items-center justify-center rounded-[var(--radius-control)] text-[var(--text-secondary)] hover:bg-[var(--bg-subtle-hover)] hover:text-[var(--text-primary)] cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div
              data-lenis-prevent
              className="flex-1 overflow-y-auto px-3 py-4"
            >
              <WorkspaceNavList
                pathname={pathname}
                layoutPrefix="mobile-drawer"
                pendingClaimsCount={pendingClaimsCount}
                onNavigate={onClose}
              />

              <div className="mt-6 border-t border-[var(--border-hairline)] pt-4">
                <p className="mb-2 px-1 font-mono-data text-[11px] font-semibold tracking-[0.07em] uppercase text-[var(--text-muted)]">
                  Preset Tema
                </p>
                <ThemeSwitcher variant="segmented" />
              </div>
            </div>

            <div className="shrink-0 space-y-3 border-t border-[var(--border-hairline)] bg-[var(--bg-surface)] px-4 py-3.5">
              <div className="flex items-center justify-between gap-2">
                <AccountAction
                  user={user}
                  onOpenAuth={() => {
                    onClose();
                    onOpenAuth?.();
                  }}
                  onLogout={() => {
                    onClose();
                    onLogout?.();
                  }}
                  compact
                />
                <PgStatusIndicator dbMode={dbMode} />
              </div>
            </div>
          </motion.aside>
        </div>
      )}
    </AnimatePresence>
  );
}

/* ==========================================================================
 * AppShell — Shell Ganda Cerdas (Beranda Showcase vs Workspace Portal & Lab)
 * ========================================================================== */

export function AppShell({
  children,
  user = null,
  dbMode = "postgres",
  pendingClaimsCount,
  onOpenAuth,
  onLogout,
  breadcrumbOverride,
  layoutMode = "auto",
}: AppShellProps) {
  const location = useLocation();
  const navigate = useNavigate();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // Tutup mobile drawer otomatis saat rute berpindah
  useEffect(() => {
    setMobileMenuOpen(false);
  }, [location.pathname]);

  const isShowcase =
    layoutMode === "showcase" ||
    (layoutMode === "auto" && location.pathname === "/");

  const breadcrumbs = useMemo(
    () => breadcrumbOverride ?? resolveBreadcrumbs(location.pathname),
    [breadcrumbOverride, location.pathname],
  );

  const isOnLaporRoute = location.pathname === "/lapor";

  /* ------------------------------------------------------------------------
   * MODE 1: Beranda Showcase (`/`) — Top Navigation Rail 72px (Desktop) / 56px (Mobile)
   * ------------------------------------------------------------------------ */
  if (isShowcase) {
    return (
      <div className="flex min-h-dvh flex-col bg-[var(--bg-canvas)] text-[var(--text-primary)]">
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-[60] focus:rounded-[var(--radius-control)] focus:bg-[var(--brand-primary)] focus:px-3.5 focus:py-2 focus:text-[13px] focus:font-medium focus:text-[var(--text-on-brand)]"
        >
          Langsung ke konten utama
        </a>

        <header className="sticky top-0 z-40 h-14 lg:h-[72px] w-full border-b border-[var(--border-hairline)] bg-[var(--bg-canvas)]/95 backdrop-blur-[6px]">
          <div className="mx-auto flex h-full max-w-[1440px] items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
            {/* Kiri: Menu mobile + Emblem Surveyor + Identitas UPNVJT */}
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
                className="inline-flex items-center gap-2.5 whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[var(--focus-ring)] rounded-[4px]"
              >
                <SurveyorEmblem size={30} />
                <span className="font-display text-[19px] sm:text-[20px] font-semibold leading-none tracking-[-0.02em] text-[var(--text-primary)] whitespace-nowrap">
                  FindIt
                  <span className="sm:hidden"> UPNVJT</span>
                </span>
                <span
                  aria-hidden="true"
                  className="hidden sm:inline-block h-4 w-px bg-[var(--border-strong)]"
                />
                <span className="hidden sm:inline font-mono-data text-[11px] font-medium tracking-[0.08em] uppercase text-[var(--text-muted)]">
                  UPN &ldquo;VETERAN&rdquo; JAWA TIMUR
                </span>
              </Link>
            </div>

            {/* Tengah: Navigasi Showcase Desktop dengan garis bawah kuningan layoutId */}
            <nav
              aria-label="Navigasi utama Beranda"
              className="hidden lg:flex h-full items-center gap-7"
            >
              {SHOWCASE_NAV_ITEMS.map((item) => {
                const active = item.match(location.pathname);
                return (
                  <Link
                    key={item.id}
                    to={item.to}
                    aria-current={active ? "page" : undefined}
                    className={[
                      "relative inline-flex h-full items-center text-[14px] font-medium transition-colors duration-150",
                      "focus-visible:outline-2 focus-visible:outline-offset-[-4px] focus-visible:outline-[var(--focus-ring)]",
                      active
                        ? "text-[var(--text-primary)]"
                        : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]",
                    ].join(" ")}
                  >
                    <span>{item.label}</span>
                    {active && (
                      <motion.span
                        layoutId="showcase-nav-active-underline"
                        transition={TRANSITION_SHARED_LAYOUT}
                        aria-hidden="true"
                        className="pointer-events-none absolute inset-x-0 bottom-0 h-[2px] bg-[var(--brand-accent)]"
                      />
                    )}
                  </Link>
                );
              })}
            </nav>

            {/* Kanan: Status PG + ThemeSwitcher + Akun + 1 CTA Utama */}
            <div className="flex items-center gap-2 sm:gap-3">
              <div className="hidden xl:flex items-center">
                <PgStatusIndicator dbMode={dbMode} />
              </div>

              <span
                aria-hidden="true"
                className="hidden xl:inline-block h-4 w-px bg-[var(--border-hairline)]"
              />

              <div className="hidden md:flex items-center">
                <ThemeSwitcher variant="popover" compact />
              </div>

              <div className="hidden lg:flex items-center">
                <AccountAction
                  user={user}
                  onOpenAuth={onOpenAuth}
                  onLogout={onLogout}
                  compact
                />
              </div>

              <Button
                variant="primary"
                size="sm"
                leftIcon={<Plus className="h-3.5 w-3.5" />}
                onClick={() => navigate("/lapor")}
                className="lg:h-10 lg:px-4 lg:text-[13.5px]"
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

        <MobileDrawer
          open={mobileMenuOpen}
          onClose={() => setMobileMenuOpen(false)}
          pathname={location.pathname}
          user={user}
          dbMode={dbMode}
          pendingClaimsCount={pendingClaimsCount}
          onOpenAuth={onOpenAuth}
          onLogout={onLogout}
        />
      </div>
    );
  }

  /* ------------------------------------------------------------------------
   * MODE 2: Portal & Lab Workspace (`/katalog`, `/lapor`, `/klaim`, `/lab/*`)
   * Desktop Workspace 1440px: Sidebar kiri 256px + Top Bar 3 zona + Mobile Drawer
   * ------------------------------------------------------------------------ */
  return (
    <div className="flex min-h-dvh bg-[var(--bg-canvas)] text-[var(--text-primary)]">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-[60] focus:rounded-[var(--radius-control)] focus:bg-[var(--brand-primary)] focus:px-3.5 focus:py-2 focus:text-[13px] focus:font-medium focus:text-[var(--text-on-brand)]"
      >
        Langsung ke konten utama
      </a>

      {/* Sidebar Kiri Tetap 256px (Desktop lg+) */}
      <aside
        aria-label="Sidebar navigasi workspace"
        className="hidden lg:flex lg:w-[256px] lg:shrink-0 lg:flex-col sticky top-0 h-dvh border-r border-[var(--border-hairline)] bg-[var(--bg-subtle)]"
      >
        {/* Header Brand Sidebar */}
        <div className="flex h-16 shrink-0 items-center border-b border-[var(--border-hairline)] px-4">
          <Link
            to="/"
            className="flex items-center gap-2.5 rounded-[4px] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[var(--focus-ring)]"
          >
            <SurveyorEmblem size={28} />
            <div className="min-w-0 leading-tight">
              <div className="font-display text-[17.5px] font-semibold tracking-[-0.02em] text-[var(--text-primary)]">
                FindIt
              </div>
              <div className="font-mono-data text-[11px] tracking-[0.07em] uppercase text-[var(--text-muted)]">
                UPNVJT · IF221114
              </div>
            </div>
          </Link>
        </div>

        {/* Grup Navigasi (Beranda · Portal Kampus · Lab Basis Data) */}
        <div
          data-lenis-prevent
          className="flex-1 overflow-y-auto px-3 py-4"
        >
          <WorkspaceNavList
            pathname={location.pathname}
            layoutPrefix="workspace-sidebar"
            pendingClaimsCount={pendingClaimsCount}
          />
        </div>

        {/* Footer Telemetri Sidebar */}
        <div className="shrink-0 border-t border-[var(--border-hairline)] bg-[var(--bg-surface)]/75 px-4 py-3">
          <div className="flex items-center justify-between gap-2">
            <PgStatusIndicator dbMode={dbMode} />
            <GitBranch
              className="h-3.5 w-3.5 text-[var(--text-muted)]"
              aria-hidden="true"
            />
          </div>
          <p className="mt-1 font-mono-data text-[11px] text-[var(--text-muted)]">
            Portal OLTP &amp; Lab Bab 4–13
          </p>
        </div>
      </aside>

      {/* Kolom Kanan: Top Bar 3 Zona + Konten Utama */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 h-14 lg:h-16 w-full border-b border-[var(--border-hairline)] bg-[var(--bg-canvas)]/95 backdrop-blur-[6px]">
          <div className="mx-auto flex h-full max-w-[1280px] items-center justify-between gap-3 px-4 sm:px-6 lg:px-8">
            {/* Zona 1: Mobile Menu Trigger + Breadcrumb Kontekstual */}
            <div className="flex min-w-0 items-center gap-2.5">
              <button
                type="button"
                onClick={() => setMobileMenuOpen(true)}
                aria-label="Buka menu navigasi"
                className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-[var(--radius-control)] border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-primary)] hover:bg-[var(--bg-subtle)] lg:hidden cursor-pointer"
              >
                <Menu className="h-4 w-4" />
              </button>

              <Link
                to="/"
                className="inline-flex shrink-0 items-center lg:hidden"
                aria-label="Kembali ke Beranda FindIt"
              >
                <SurveyorEmblem size={26} />
              </Link>

              <nav
                aria-label="Breadcrumb lokasi halaman"
                className="min-w-0 flex items-center gap-1.5 text-[13px]"
              >
                {breadcrumbs.map((crumb, idx) => {
                  const isLast = idx === breadcrumbs.length - 1;
                  return (
                    <span
                      key={`${crumb.label}-${idx}`}
                      className={[
                        "inline-flex min-w-0 items-center gap-1.5",
                        !isLast ? "hidden sm:inline-flex" : "inline-flex",
                      ].join(" ")}
                    >
                      {idx > 0 && (
                        <ChevronRight
                          className="hidden sm:inline h-3.5 w-3.5 shrink-0 text-[var(--text-muted)]"
                          aria-hidden="true"
                        />
                      )}
                      {crumb.to && !isLast ? (
                        <Link
                          to={crumb.to}
                          className="truncate text-[var(--text-muted)] hover:text-[var(--text-primary)] transition-colors"
                        >
                          {crumb.label}
                        </Link>
                      ) : (
                        <span
                          aria-current={isLast ? "page" : undefined}
                          className="truncate font-semibold text-[var(--text-primary)]"
                        >
                          {crumb.label}
                        </span>
                      )}
                    </span>
                  );
                })}
              </nav>
            </div>

            {/* Zona 2 & 3: Status Akun & Preset Tema + CTA Utama Lapor Barang */}
            <div className="flex shrink-0 items-center gap-2 sm:gap-2.5">
              <div className="hidden sm:flex items-center">
                <ThemeSwitcher variant="popover" compact />
              </div>

              <div className="hidden md:flex items-center">
                <AccountAction
                  user={user}
                  onOpenAuth={onOpenAuth}
                  onLogout={onLogout}
                />
              </div>

              <Button
                variant={isOnLaporRoute ? "secondary" : "primary"}
                size="sm"
                leftIcon={<Plus className="h-3.5 w-3.5" />}
                onClick={() => navigate("/lapor")}
                aria-current={isOnLaporRoute ? "page" : undefined}
                className="lg:h-9 lg:px-3.5"
              >
                <span className="hidden sm:inline">Lapor Barang</span>
                <span className="sm:hidden">Lapor</span>
              </Button>
            </div>
          </div>
        </header>

        <main
          id="main-content"
          className="mx-auto w-full max-w-[1280px] flex-1 min-w-0 px-4 py-6 sm:px-6 lg:px-8"
        >
          {children}
        </main>
      </div>

      <MobileDrawer
        open={mobileMenuOpen}
        onClose={() => setMobileMenuOpen(false)}
        pathname={location.pathname}
        user={user}
        dbMode={dbMode}
        pendingClaimsCount={pendingClaimsCount}
        onOpenAuth={onOpenAuth}
        onLogout={onLogout}
      />
    </div>
  );
}
