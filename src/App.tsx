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
  Route,
  Routes,
  useLocation,
  useNavigate,
} from "react-router-dom";
import { Compass } from "lucide-react";
import { AuthModal } from "./components/auth/AuthModal";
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
import CatalogPage from "./pages/CatalogPage";
import ClaimsQueuePage from "./pages/ClaimsQueuePage";
import ReportPage from "./pages/ReportPage";
import ShowcasePage from "./pages/ShowcasePage";

// Lazy-load 4 modul Lab Basis Data Lanjut agar bundle Beranda & Portal tetap ringan
const LabBab4Page = lazy(() => import("./pages/labs/LabBab4Page"));
const LabBab57Page = lazy(() => import("./pages/labs/LabBab57Page"));
const LabBab13Page = lazy(() => import("./pages/labs/LabBab13Page"));
const LabBab812Page = lazy(() => import("./pages/labs/LabBab812Page"));

/* ==========================================================================
 * Error Boundary Modular untuk Rute Lazy Lab
 * ========================================================================== */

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
      message: error.message || "Terjadi kendala saat memuat modul ini.",
    };
  }

  componentDidCatch(_error: Error, _info: ErrorInfo): void {
    // Error sudah ditampilkan aman melalui InlineErrorBanner
  }

  componentDidUpdate(prevProps: { resetKey: string }): void {
    if (prevProps.resetKey !== this.props.resetKey && this.state.hasError) {
      this.setState({ hasError: false, message: "" });
    }
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="py-6">
          <InlineErrorBanner
            title="Modul gagal dimuat"
            message={this.state.message}
            onRetry={() => this.setState({ hasError: false, message: "" })}
          />
        </div>
      );
    }
    return this.props.children;
  }
}

/* ==========================================================================
 * Reset Posisi Scroll Cerdas Saat Berpindah Halaman Utama
 * (Mempertahankan posisi scroll saat membuka/menutup drawer `/katalog/:id`)
 * ========================================================================== */

function ScrollManager() {
  const location = useLocation();
  const { scrollTo, refreshScrollTrigger } = useSmoothScroll();
  const prevPathRef = useRef<string>(location.pathname);

  useEffect(() => {
    const prev = prevPathRef.current;
    const curr = location.pathname;
    prevPathRef.current = curr;

    const stayInsideCatalog =
      (prev === "/katalog" && curr.startsWith("/katalog/")) ||
      (prev.startsWith("/katalog/") && curr === "/katalog") ||
      (prev.startsWith("/katalog/") && curr.startsWith("/katalog/"));

    if (!stayInsideCatalog && prev !== curr) {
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
    <div className="py-10">
      <EmptyState
        icon={<Compass className="h-5 w-5" />}
        title="Halaman tidak ditemukan"
        description="Tautan yang Anda buka tidak terdaftar pada Portal FindIt UPNVJT maupun kurikulum Lab Basis Data IF221114."
        actionLabel="Kembali ke Beranda"
        onAction={() => navigate("/")}
        secondaryActionLabel="Buka Katalog Barang"
        onSecondaryAction={() => navigate("/katalog")}
      />
    </div>
  );
}

/* ==========================================================================
 * Shell Router Terintegrasi
 * ========================================================================== */

function AppRoutesShell() {
  const location = useLocation();
  const { user, dbMode, openAuthModal, logout } = useAuth();
  const [pendingClaimsCount, setPendingClaimsCount] = useState<
    number | undefined
  >(undefined);

  useEffect(() => {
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
  }, [location.pathname]);

  const labFallback = (
    <div className="space-y-4 py-2">
      <SkeletonCardGrid count={4} />
    </div>
  );

  return (
    <>
      <ScrollManager />
      <AppShell
        user={user}
        dbMode={dbMode}
        pendingClaimsCount={pendingClaimsCount}
        onOpenAuth={() => openAuthModal(user ? "profile" : "login")}
        onLogout={() => void logout()}
      >
        <RouteErrorBoundary resetKey={location.pathname}>
          <Suspense fallback={labFallback}>
            <Routes>
              <Route path="/" element={<ShowcasePage />} />
              <Route path="/katalog" element={<CatalogPage />} />
              <Route path="/katalog/:id" element={<CatalogPage />} />
              <Route path="/lapor" element={<ReportPage />} />
              <Route path="/klaim" element={<ClaimsQueuePage />} />
              <Route path="/lab" element={<LabBab4Page />} />
              <Route path="/lab/bab4" element={<LabBab4Page />} />
              <Route path="/lab/bab5-7" element={<LabBab57Page />} />
              <Route path="/lab/bab13" element={<LabBab13Page />} />
              <Route path="/lab/bab8-12" element={<LabBab812Page />} />
              <Route path="*" element={<NotFoundPage />} />
            </Routes>
          </Suspense>
        </RouteErrorBoundary>
      </AppShell>
      <AuthModal />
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
