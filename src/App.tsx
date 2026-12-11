import {
  Component,
  lazy,
  Suspense,
  useEffect,
  useRef,
  useState,
  type ErrorInfo,
  type ReactNode,
} from "react";
import {
  BrowserRouter,
  Navigate,
  Route,
  Routes,
  useLocation,
  useNavigate,
} from "react-router-dom";
import { Compass } from "lucide-react";
import { AppShell } from "./components/layout/AppShell";
import {
  EmptyState,
  InlineErrorBanner,
  SkeletonCardGrid,
  ToastProvider,
} from "./components/ui/FeedbackStates";
import { AuthProvider, useAuth } from "./context/AuthContext";
import { ThemeProvider } from "./context/ThemeContext";
import { api } from "./lib/api";
import {
  SmoothScrollProvider,
  useSmoothScroll,
} from "./motion/SmoothScrollProvider";
import ShowcasePage from "./pages/ShowcasePage";

// Lazy-load halaman sekunder agar bundle awal Beranda tetap cepat & ringkas
const CatalogPage = lazy(() => import("./pages/CatalogPage"));
const ItemDetailPage = lazy(() => import("./pages/ItemDetailPage"));
const ReportPage = lazy(() => import("./pages/ReportPage"));
const ClaimsQueuePage = lazy(() => import("./pages/ClaimsQueuePage"));
const LoginPage = lazy(() => import("./pages/LoginPage"));
const RegisterPage = lazy(() => import("./pages/RegisterPage"));
const ProfilePage = lazy(() => import("./pages/ProfilePage"));
const AboutPage = lazy(() => import("./pages/AboutPage"));

// Lazy-load Dasbor Admin secara terpisah agar bundle web utama tetap ringan & bersih
const AdminShell = lazy(() =>
  import("./components/layout/AdminShell").then((m) => ({ default: m.AdminShell })),
);
const AdminOverviewPage = lazy(() => import("./pages/admin/AdminOverviewPage"));
const AdminReportsPage = lazy(() => import("./pages/admin/AdminReportsPage"));
const AdminAuditPage = lazy(() => import("./pages/admin/AdminAuditPage"));
const AdminExportPage = lazy(() => import("./pages/admin/AdminExportPage"));
const AdminDiagnosticsPage = lazy(() => import("./pages/admin/AdminDiagnosticsPage"));

interface RouteErrorBoundaryState {
  hasError: boolean;
  message: string;
}

class RouteErrorBoundary extends Component<
  { children: ReactNode; resetKey: string },
  RouteErrorBoundaryState
> {
  state: RouteErrorBoundaryState = { hasError: false, message: "" };

  static getDerivedStateFromError(error: Error): RouteErrorBoundaryState {
    return {
      hasError: true,
      message: error.message || "Terjadi kendala saat memuat halaman ini.",
    };
  }

  componentDidCatch(_error: Error, _info: ErrorInfo): void {
    // Error ditampilkan aman melalui InlineErrorBanner
  }

  componentDidUpdate(prevProps: { resetKey: string }): void {
    if (prevProps.resetKey !== this.props.resetKey && this.state.hasError) {
      this.setState({ hasError: false, message: "" });
    }
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="mx-auto max-w-[1440px] px-4 py-10 sm:px-6 lg:px-10">
          <InlineErrorBanner
            title="Halaman gagal dimuat"
            message={this.state.message}
            onRetry={() => this.setState({ hasError: false, message: "" })}
          />
        </div>
      );
    }
    return this.props.children;
  }
}

function ScrollManager() {
  const location = useLocation();
  const { scrollTo, refreshScrollTrigger } = useSmoothScroll();
  const prevPathRef = useRef<string>(location.pathname);

  useEffect(() => {
    const prev = prevPathRef.current;
    const curr = location.pathname;
    prevPathRef.current = curr;

    if (prev !== curr) {
      scrollTo(0, { immediate: true });
    }

    const frame = window.requestAnimationFrame(() => {
      refreshScrollTrigger();
    });
    return () => window.cancelAnimationFrame(frame);
  }, [location.pathname, scrollTo, refreshScrollTrigger]);

  return null;
}

function NotFoundPage() {
  const navigate = useNavigate();
  return (
    <div className="mx-auto max-w-[780px] px-4 py-16 sm:px-6">
      <EmptyState
        icon={<Compass className="h-5 w-5" />}
        title="Halaman tidak ditemukan"
        description="Tautan yang Anda buka tidak tersedia di Portal FindIt UPNVJT."
        actionLabel="Kembali ke Beranda"
        onAction={() => navigate("/")}
        secondaryActionLabel="Buka Katalog Barang"
        onSecondaryAction={() => navigate("/katalog")}
      />
    </div>
  );
}

function AppRoutesShell() {
  const location = useLocation();
  const { user, logout } = useAuth();
  const isAdminRoute =
    location.pathname === "/admin" || location.pathname.startsWith("/admin/");
  const [pendingClaimsCount, setPendingClaimsCount] = useState<
    number | undefined
  >(undefined);

  useEffect(() => {
    if (isAdminRoute) return;
    let active = true;
    void api
      .getMetrics()
      .then((res) => {
        if (active) setPendingClaimsCount(res.totalClaimsPending);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [location.pathname, isAdminRoute]);

  const pageFallback = (
    <div className="mx-auto max-w-[1440px] px-4 py-10 sm:px-6 lg:px-10">
      <SkeletonCardGrid count={4} />
    </div>
  );

  if (isAdminRoute) {
    return (
      <>
        <ScrollManager />
        <RouteErrorBoundary resetKey={location.pathname}>
          <Suspense fallback={pageFallback}>
            <AdminShell>
              <Suspense fallback={pageFallback}>
                <Routes>
                  <Route path="/admin" element={<AdminOverviewPage />} />
                  <Route path="/admin/laporan" element={<AdminReportsPage />} />
                  <Route path="/admin/audit" element={<AdminAuditPage />} />
                  <Route path="/admin/ekspor" element={<AdminExportPage />} />
                  <Route path="/admin/performa" element={<AdminDiagnosticsPage />} />
                  <Route path="/admin/*" element={<Navigate to="/admin" replace />} />
                </Routes>
              </Suspense>
            </AdminShell>
          </Suspense>
        </RouteErrorBoundary>
      </>
    );
  }

  return (
    <>
      <ScrollManager />
      <AppShell
        user={user}
        pendingClaimsCount={pendingClaimsCount}
        onLogout={() => void logout()}
      >
        <RouteErrorBoundary resetKey={location.pathname}>
          <Suspense fallback={pageFallback}>
            <Routes>
              <Route path="/" element={<ShowcasePage />} />
              <Route path="/katalog" element={<CatalogPage />} />
              <Route path="/katalog/:id" element={<ItemDetailPage />} />
              <Route path="/lapor" element={<ReportPage />} />
              <Route path="/klaim" element={<ClaimsQueuePage />} />
              <Route path="/login" element={<LoginPage />} />
              <Route path="/register" element={<RegisterPage />} />
              <Route path="/profil" element={<ProfilePage />} />
              <Route path="/tentang" element={<AboutPage />} />
              <Route path="*" element={<NotFoundPage />} />
            </Routes>
          </Suspense>
        </RouteErrorBoundary>
      </AppShell>
    </>
  );
}

export default function App() {
  return (
    <ThemeProvider>
      <SmoothScrollProvider>
        <ToastProvider>
          <AuthProvider>
            <BrowserRouter>
              <AppRoutesShell />
            </BrowserRouter>
          </AuthProvider>
        </ToastProvider>
      </SmoothScrollProvider>
    </ThemeProvider>
  );
}
