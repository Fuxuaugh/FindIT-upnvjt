import { useEffect, useState, type FormEvent, type ReactNode } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { AnimatePresence, motion } from "motion/react";
import {
  ArrowLeft,
  BarChart3,
  ClipboardCheck,
  ClipboardList,
  Database,
  ExternalLink,
  FileCode2,
  Lock,
  LogOut,
  Menu,
  ScrollText,
  ShieldAlert,
  ShieldCheck,
  X,
} from "lucide-react";
import { useAuth } from "../../context/AuthContext";
import { getInitials } from "../../lib/api";
import { DURATION_EXIT_VIEW, DURATION_VIEW, EASE_DECEL, EASE_EXIT } from "../../motion/presets";
import { useSmoothScroll } from "../../motion/SmoothScrollProvider";
import { Button } from "../ui/Button";
import { InlineErrorBanner, SkeletonRows } from "../ui/FeedbackStates";
import { ThemeSwitcher } from "../ui/ThemeSwitcher";
import { SurveyorEmblem } from "./AppShell";

const ADMIN_NAV_ITEMS = [
  {
    id: "overview",
    label: "Ringkasan & OLAP",
    caption: "ROLLUP, CUBE & tren",
    to: "/admin",
    icon: BarChart3,
    match: (p: string) => p === "/admin" || p === "/admin/",
  },
  {
    id: "laporan",
    label: "Laporan Dinamis",
    caption: "Filter SQL & periode",
    to: "/admin/laporan",
    icon: ClipboardList,
    match: (p: string) => p.startsWith("/admin/laporan"),
  },
  {
    id: "audit",
    label: "Log Transaksi",
    caption: "Audit WAL & LSN",
    to: "/admin/audit",
    icon: ScrollText,
    match: (p: string) => p.startsWith("/admin/audit"),
  },
  {
    id: "ekspor",
    label: "Ekspor Laporan",
    caption: "SQL/XML, CSV & JSON",
    to: "/admin/ekspor",
    icon: FileCode2,
    match: (p: string) => p.startsWith("/admin/ekspor"),
  },
  {
    id: "performa",
    label: "Indeks & Query",
    caption: "ANALYZE & EXPLAIN",
    to: "/admin/performa",
    icon: Database,
    match: (p: string) => p.startsWith("/admin/performa"),
  },
] as const;

function AdminLoginGate() {
  const navigate = useNavigate();
  const { loginWithCredentials, loginWithDemo, demoAuthEnabled, dbMode } = useAuth();
  const [identifier, setIdentifier] = useState("findit@student.upnjatim.ac.id");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [demoLoading, setDemoLoading] = useState<"ADMIN" | "PETUGAS" | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      await loginWithCredentials(identifier, password, true);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Gagal masuk ke Dasbor Admin FindIt UPNVJT.",
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleDemo = async (role: "ADMIN" | "PETUGAS") => {
    setError(null);
    setDemoLoading(role);
    try {
      await loginWithDemo(role);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal masuk mode demo.");
    } finally {
      setDemoLoading(null);
    }
  };

  return (
    <div className="min-h-dvh bg-[var(--bg-canvas)] px-4 py-10 sm:px-6 flex flex-col items-center justify-center">
      <div className="w-full max-w-[460px] overflow-hidden rounded-[var(--radius-modal)] border border-[var(--border-hairline)] bg-[var(--bg-surface)] shadow-[var(--shadow-popover)]">
        <div className="bg-[var(--bg-ink-slab)] px-6 py-6 text-[var(--text-on-ink)]">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <SurveyorEmblem size={36} />
              <div>
                <p className="font-display text-[17px] font-bold leading-tight">
                  FindIt Admin Console
                </p>
                <p className="text-[12px] text-[var(--text-on-ink-muted)]">
                  Back-Office Layanan Kampus UPNVJT
                </p>
              </div>
            </div>
            <ThemeSwitcher />
          </div>
          <p className="mt-4 text-[13px] leading-relaxed text-[var(--text-on-ink-muted)]">
            Akses terpisah khusus <strong className="text-[var(--text-on-ink)]">Admin Layanan</strong> dan{" "}
            <strong className="text-[var(--text-on-ink)]">Petugas Kampus</strong> untuk analitik OLAP, audit transaksi, ekspor SQL/XML, serta pemantauan indeks database.
          </p>
        </div>

        <div className="p-6">
          {error && (
            <div className="mb-4">
              <InlineErrorBanner
                title="Autentikasi gagal"
                message={error}
                onDismiss={() => setError(null)}
              />
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label
                htmlFor="admin-identifier"
                className="block text-[12.5px] font-semibold text-[var(--text-secondary)]"
              >
                Email Kampus / NIP Petugas
              </label>
              <input
                id="admin-identifier"
                type="text"
                required
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
                placeholder="findit@student.upnjatim.ac.id"
                className="mt-1.5 h-10 w-full rounded-[var(--radius-control)] border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 text-[13.5px] text-[var(--text-primary)]"
              />
            </div>

            <div>
              <label
                htmlFor="admin-password"
                className="block text-[12.5px] font-semibold text-[var(--text-secondary)]"
              >
                Kata Sandi
              </label>
              <input
                id="admin-password"
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Masukkan kata sandi akun admin"
                className="mt-1.5 h-10 w-full rounded-[var(--radius-control)] border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 text-[13.5px] text-[var(--text-primary)]"
              />
            </div>

            <Button
              type="submit"
              variant="primary"
              size="md"
              fullWidth
              loading={submitting}
              loadingText="Memverifikasi akses..."
              leftIcon={<Lock className="h-4 w-4" />}
            >
              Masuk ke Dasbor Admin
            </Button>
          </form>

          {demoAuthEnabled && (
            <div className="mt-5 border-t border-[var(--border-hairline)] pt-5">
              <p className="text-[12px] font-semibold text-[var(--text-muted)]">
                Akses Cepat Pengujian (Demo Auth Aktif · Mode{" "}
                {dbMode === "postgres" ? "PostgreSQL" : "In-Memory"})
              </p>
              <div className="mt-2.5 grid grid-cols-1 gap-2 sm:grid-cols-2">
                <Button
                  variant="accent"
                  size="sm"
                  loading={demoLoading === "ADMIN"}
                  onClick={() => void handleDemo("ADMIN")}
                >
                  Masuk Admin
                </Button>
                <Button
                  variant="secondary"
                  size="sm"
                  loading={demoLoading === "PETUGAS"}
                  onClick={() => void handleDemo("PETUGAS")}
                >
                  Masuk Petugas
                </Button>
              </div>
            </div>
          )}

          <div className="mt-5 flex items-center justify-between border-t border-[var(--border-hairline)] pt-4 text-[12.5px]">
            <button
              type="button"
              onClick={() => navigate("/")}
              className="inline-flex items-center gap-1.5 font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>Kembali ke Portal Publik</span>
            </button>
            <span className="text-[var(--text-muted)]">RBAC · UU PDP</span>
          </div>
        </div>
      </div>
    </div>
  );
}

function AdminForbiddenGate() {
  const navigate = useNavigate();
  const { user, logout, demoAuthEnabled, loginWithDemo } = useAuth();
  const [switching, setSwitching] = useState(false);

  return (
    <div className="min-h-dvh bg-[var(--bg-canvas)] px-4 py-12 sm:px-6 flex items-center justify-center">
      <div className="w-full max-w-[520px] rounded-[var(--radius-modal)] border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-7 shadow-[var(--shadow-popover)]">
        <div className="inline-flex h-12 w-12 items-center justify-center rounded-[var(--radius-control)] border border-[var(--status-lost-border)] bg-[var(--status-lost-bg)] text-[var(--status-lost)]">
          <ShieldAlert className="h-6 w-6" />
        </div>
        <h1 className="mt-4 font-display text-[22px] font-bold text-[var(--text-primary)]">
          Akses Terbatas — Khusus Admin &amp; Petugas (403)
        </h1>
        <p className="mt-2 text-[14px] leading-relaxed text-[var(--text-secondary)]">
          Anda sedang masuk sebagai <strong className="text-[var(--text-primary)]">{user?.nama}</strong>{" "}
          dengan peran <strong className="text-[var(--text-primary)]">{user?.role}</strong>. Sesuai kontrol akses berbasis peran (RBAC) dan perlindungan data pribadi, Dasbor Admin hanya dapat dibuka oleh akun{" "}
          <strong className="text-[var(--text-primary)]">PETUGAS</strong> atau{" "}
          <strong className="text-[var(--text-primary)]">ADMIN</strong>.
        </p>

        <div className="mt-6 flex flex-wrap gap-2.5">
          <Button
            variant="primary"
            size="md"
            leftIcon={<ArrowLeft className="h-4 w-4" />}
            onClick={() => navigate("/")}
          >
            Kembali ke Web Utama
          </Button>
          {demoAuthEnabled && (
            <Button
              variant="accent"
              size="md"
              loading={switching}
              onClick={async () => {
                setSwitching(true);
                try {
                  await loginWithDemo("ADMIN");
                } finally {
                  setSwitching(false);
                }
              }}
            >
              Beralih ke Admin (Demo)
            </Button>
          )}
          <Button
            variant="secondary"
            size="md"
            leftIcon={<LogOut className="h-4 w-4" />}
            onClick={() => void logout()}
          >
            Keluar Akun
          </Button>
        </div>
      </div>
    </div>
  );
}

export function AdminShell({ children }: { children: ReactNode }) {
  const location = useLocation();
  const navigate = useNavigate();
  const { user, loading, dbMode, logout } = useAuth();
  const { stop, start } = useSmoothScroll();
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    setMobileOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    if (!mobileOpen) return;
    stop();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMobileOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      start();
    };
  }, [mobileOpen, stop, start]);

  if (loading) {
    return (
      <div className="min-h-dvh bg-[var(--bg-canvas)] px-6 py-12">
        <div className="mx-auto max-w-[1160px]">
          <SkeletonRows rows={5} columns={4} label="Memverifikasi sesi Dasbor Admin..." />
        </div>
      </div>
    );
  }

  if (!user) {
    return <AdminLoginGate />;
  }

  if (user.role !== "ADMIN" && user.role !== "PETUGAS") {
    return <AdminForbiddenGate />;
  }

  const activeNav =
    ADMIN_NAV_ITEMS.find((item) => item.match(location.pathname)) ?? ADMIN_NAV_ITEMS[0];

  const renderSidebarContent = () => (
    <div className="flex h-full flex-col bg-[var(--bg-ink-slab)] text-[var(--text-on-ink)]">
      {/* Header Sidebar */}
      <div className="flex items-center justify-between gap-3 border-b border-[var(--border-ink)] px-5 py-5">
        <Link to="/admin" className="flex items-center gap-3 focus-visible:outline-2">
          <SurveyorEmblem size={34} />
          <div className="min-w-0">
            <p className="font-display text-[15.5px] font-bold leading-tight text-[var(--text-on-ink)]">
              FindIt Admin
            </p>
            <p className="text-[11.5px] text-[var(--text-on-ink-muted)]">
              Operasional &amp; Basis Data
            </p>
          </div>
        </Link>
        <button
          type="button"
          onClick={() => setMobileOpen(false)}
          className="inline-flex h-8 w-8 items-center justify-center rounded-[var(--radius-control)] text-[var(--text-on-ink-muted)] hover:bg-[var(--bg-ink-elevated)] lg:hidden cursor-pointer"
          aria-label="Tutup menu admin"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* Status Engine DB */}
      <div className="px-4 pt-4">
        <div className="rounded-[var(--radius-control)] border border-[var(--border-ink)] bg-[var(--bg-ink-card)] px-3.5 py-2.5">
          <div className="flex items-center justify-between gap-2 text-[11.5px]">
            <span className="text-[var(--text-on-ink-muted)]">Mesin Basis Data</span>
            <span
              className={[
                "inline-flex items-center gap-1.5 font-semibold",
                dbMode === "postgres"
                  ? "text-[#6EE7B7]"
                  : "text-[var(--brand-accent-bright)]",
              ].join(" ")}
            >
              <span className="h-1.5 w-1.5 rounded-full bg-current" aria-hidden="true" />
              {dbMode === "postgres" ? "PostgreSQL" : "In-Memory"}
            </span>
          </div>
        </div>
      </div>

      {/* Menu Navigasi Admin */}
      <nav aria-label="Navigasi Dasbor Admin" className="flex-1 space-y-1 px-3 py-4">
        {ADMIN_NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = item.match(location.pathname);
          return (
            <Link
              key={item.id}
              to={item.to}
              className={[
                "flex items-center gap-3 rounded-[var(--radius-control)] px-3.5 py-2.5 transition-colors duration-150",
                active
                  ? "bg-[var(--bg-ink-elevated)] text-[var(--text-on-ink)] border border-[var(--border-ink)]"
                  : "text-[var(--text-on-ink-muted)] hover:bg-[var(--bg-ink-card)] hover:text-[var(--text-on-ink)] border border-transparent",
              ].join(" ")}
            >
              <Icon
                className={[
                  "h-4.5 w-4.5 shrink-0",
                  active ? "text-[var(--brand-accent-bright)]" : "text-current",
                ].join(" ")}
              />
              <div className="min-w-0">
                <p className="text-[13.5px] font-semibold leading-tight">{item.label}</p>
                <p className="mt-0.5 text-[11.5px] opacity-80">{item.caption}</p>
              </div>
            </Link>
          );
        })}

        <div className="pt-4 mt-4 border-t border-[var(--border-ink)] space-y-1">
          <a
            href="/"
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center justify-between gap-2 rounded-[var(--radius-control)] px-3.5 py-2 text-[13px] font-medium text-[var(--text-on-ink-muted)] hover:bg-[var(--bg-ink-card)] hover:text-[var(--text-on-ink)]"
          >
            <span>Portal Utama (Tab Baru)</span>
            <ExternalLink className="h-3.5 w-3.5 shrink-0" />
          </a>
          <Link
            to="/klaim"
            className="flex items-center justify-between gap-2 rounded-[var(--radius-control)] px-3.5 py-2 text-[13px] font-medium text-[var(--text-on-ink-muted)] hover:bg-[var(--bg-ink-card)] hover:text-[var(--text-on-ink)]"
          >
            <span>Buka Antrean Klaim</span>
            <ClipboardCheck className="h-3.5 w-3.5 shrink-0" />
          </Link>
        </div>
      </nav>

      {/* Kartu Identitas Admin & Logout */}
      <div className="border-t border-[var(--border-ink)] p-4">
        <div className="flex items-center gap-3">
          <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-[var(--radius-control)] bg-[var(--bg-ink-card)] border border-[var(--border-ink)] font-display text-[13px] font-bold text-[var(--brand-accent-bright)]">
            {getInitials(user.nama)}
          </span>
          <div className="min-w-0 flex-1">
            <p className="truncate text-[13px] font-semibold text-[var(--text-on-ink)]">
              {user.nama}
            </p>
            <p className="inline-flex items-center gap-1 text-[11px] text-[var(--brand-accent-bright)]">
              <ShieldCheck className="h-3 w-3" />
              <span>{user.role === "ADMIN" ? "Admin Layanan" : "Petugas Kampus"}</span>
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={async () => {
            await logout();
            navigate("/admin");
          }}
          className="mt-3 flex w-full items-center justify-center gap-1.5 rounded-[var(--radius-control)] border border-[var(--border-ink)] bg-[var(--bg-ink-card)] px-3 py-2 text-[12.5px] font-medium text-[var(--text-on-ink-muted)] hover:bg-[var(--bg-ink-elevated)] hover:text-[var(--text-on-ink)] transition-colors cursor-pointer"
        >
          <LogOut className="h-3.5 w-3.5" />
          <span>Keluar Sesi Admin</span>
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-dvh bg-[var(--bg-canvas)] text-[var(--text-primary)] lg:flex">
      {/* Sidebar Desktop */}
      <aside className="hidden lg:block lg:w-[264px] lg:shrink-0 lg:sticky lg:top-0 lg:h-dvh print:hidden">
        {renderSidebarContent()}
      </aside>

      {/* Mobile Drawer */}
      <AnimatePresence>
        {mobileOpen && (
          <div
            className="fixed inset-0 z-50 lg:hidden"
            role="dialog"
            aria-modal="true"
            aria-label="Navigasi Dasbor Admin"
          >
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1, transition: { duration: DURATION_VIEW * 0.6, ease: EASE_DECEL } }}
              exit={{ opacity: 0, transition: { duration: DURATION_EXIT_VIEW, ease: EASE_EXIT } }}
              onClick={() => setMobileOpen(false)}
              className="fixed inset-0 bg-black/50 backdrop-blur-[2px]"
            />
            <motion.div
              data-lenis-prevent
              initial={{ x: "-100%" }}
              animate={{ x: 0, transition: { duration: DURATION_VIEW, ease: EASE_DECEL } }}
              exit={{ x: "-100%", transition: { duration: DURATION_EXIT_VIEW, ease: EASE_EXIT } }}
              className="fixed inset-y-0 left-0 w-[276px] max-w-[85vw] overflow-y-auto shadow-[var(--shadow-popover)]"
            >
              {renderSidebarContent()}
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Kolom Konten Utama Admin */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-3 border-b border-[var(--border-hairline)] bg-[var(--bg-surface)]/95 px-4 backdrop-blur sm:px-6 lg:px-8 print:hidden">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="inline-flex h-9 w-9 items-center justify-center rounded-[var(--radius-control)] border border-[var(--border-hairline)] bg-[var(--bg-subtle)] text-[var(--text-primary)] lg:hidden cursor-pointer"
              aria-label="Buka menu dasbor admin"
            >
              <Menu className="h-4.5 w-4.5" />
            </button>
            <div className="min-w-0">
              <p className="truncate font-display text-[16px] font-bold text-[var(--text-primary)]">
                {activeNav.label}
              </p>
              <p className="hidden text-[12px] text-[var(--text-muted)] sm:block">
                Console Administrasi FindIt UPNVJT · Terisolasi dari Portal Publik
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <ThemeSwitcher />
            <a
              href="/"
              target="_blank"
              rel="noopener noreferrer"
              className="hidden sm:inline-flex items-center gap-1.5 rounded-[var(--radius-control)] border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 py-1.5 text-[12.5px] font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-subtle)] transition-colors"
            >
              <span>Web Utama</span>
              <ExternalLink className="h-3.5 w-3.5 text-[var(--text-muted)]" />
            </a>
          </div>
        </header>

        <main className="mx-auto w-full max-w-[1280px] flex-1 px-4 py-7 sm:px-6 lg:px-8 lg:py-8">
          {children}
        </main>
      </div>
    </div>
  );
}
