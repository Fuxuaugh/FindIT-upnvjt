import { useState, type FormEvent } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { ArrowRight, Eye, EyeOff, Lock, ShieldCheck, UserCheck } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { Button } from "../components/ui/Button";
import { InlineErrorBanner, useToast } from "../components/ui/FeedbackStates";

const TRUST_PILLARS = [
  {
    title: "Identitas Kampus Terverifikasi",
    body: "Terhubung dengan NPM dan email resmi @student.upnjatim.ac.id untuk mencegah klaim palsu.",
    icon: UserCheck,
  },
  {
    title: "Verifikasi Pertanyaan Rahasia",
    body: "Jawaban ciri khusus barang disimpan dalam bentuk hash SHA-256 yang tidak dapat dilihat publik.",
    icon: ShieldCheck,
  },
  {
    title: "Privasi Kontak UU PDP No. 27/2022",
    body: "Nomor WhatsApp disembunyikan secara bawaan dan baru terbuka setelah klaim disetujui.",
    icon: Lock,
  },
];

export default function LoginPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const toast = useToast();
  const {
    demoAuthEnabled,
    loginWithCredentials,
    loginWithDemo,
    loginWithSupabaseGoogle,
  } = useAuth();

  const redirectTo = searchParams.get("next") || "/profil";

  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [demoLoading, setDemoLoading] = useState<"MAHASISWA" | "PETUGAS" | null>(
    null,
  );
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      await loginWithCredentials(identifier, password, rememberMe);
      navigate(redirectTo, { replace: true });
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Gagal masuk ke akun FindIt. Periksa kembali kredensial Anda.",
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleGoogleLogin = async () => {
    setError(null);
    try {
      await loginWithSupabaseGoogle();
    } catch (err) {
      toast.info(
        "Login Google UPNVJT",
        err instanceof Error
          ? err.message
          : "Gunakan email kampus/NPM atau akun demo di bawah ini.",
      );
    }
  };

  const handleDemo = async (role: "MAHASISWA" | "PETUGAS") => {
    setError(null);
    setDemoLoading(role);
    try {
      await loginWithDemo(role);
      navigate(redirectTo, { replace: true });
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Gagal masuk menggunakan akun demo.",
      );
    } finally {
      setDemoLoading(null);
    }
  };

  return (
    <div className="mx-auto max-w-[1440px] px-4 py-10 sm:px-6 lg:px-10 lg:py-12">
      <div className="grid grid-cols-1 gap-7 lg:grid-cols-12 lg:items-stretch">
        {/* Panel Kiri: Deep Olive Institutional Trust */}
        <div className="flex flex-col justify-between rounded-[var(--radius-card)] bg-[var(--bg-ink-slab)] p-7 text-[var(--text-on-ink)] sm:p-10 lg:col-span-6">
          <div>
            <h1 className="font-display text-[30px] font-bold leading-[1.18] tracking-[-0.025em] text-[var(--text-on-ink)] sm:text-[36px]">
              Masuk ke Portal Lost &amp; Found Kampus.
            </h1>
            <p className="mt-4 max-w-[46ch] text-[15px] leading-relaxed text-[var(--text-on-ink-muted)]">
              Satu akun civitas untuk melaporkan barang hilang atau temuan,
              menerima kecocokan otomatis, serta memverifikasi serah terima di 9
              gedung UPN &ldquo;Veteran&rdquo; Jawa Timur.
            </p>

            <div className="mt-8 space-y-3.5">
              {TRUST_PILLARS.map((item) => (
                <div
                  key={item.title}
                  className="rounded-[var(--radius-card)] border border-[var(--border-ink)] bg-[var(--bg-ink-card)] p-4.5"
                >
                  <p className="text-[13.5px] font-semibold text-[var(--brand-accent-bright)]">
                    {item.title}
                  </p>
                  <p className="mt-1.5 text-[13.5px] leading-relaxed text-[var(--text-on-ink-muted)]">
                    {item.body}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Panel Kanan: Form Masuk */}
        <div className="rounded-[var(--radius-card)] border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-7 shadow-[var(--shadow-card)] sm:p-10 lg:col-span-6">
          <h2 className="font-display text-[28px] font-bold tracking-[-0.02em] text-[var(--text-primary)]">
            Masuk ke Akun Anda
          </h2>
          <p className="mt-1.5 text-[14.5px] text-[var(--text-secondary)]">
            Gunakan email kampus (@student.upnjatim.ac.id) atau NPM yang
            terdaftar untuk melanjutkan.
          </p>

          {error && (
            <div className="mt-5">
              <InlineErrorBanner
                title="Gagal masuk"
                message={error}
                onDismiss={() => setError(null)}
              />
            </div>
          )}

          <form onSubmit={handleSubmit} className="mt-6 space-y-5">
            <div>
              <label
                htmlFor="login-identifier"
                className="block text-[13px] font-semibold text-[var(--text-primary)]"
              >
                Email Kampus atau NPM *
              </label>
              <input
                id="login-identifier"
                type="text"
                autoComplete="username"
                required
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
                placeholder="23081010042@student.upnjatim.ac.id"
                className="mt-1.5 h-11 w-full rounded-[var(--radius-control)] border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3.5 text-[14px] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--brand-primary)] focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="login-password"
                className="block text-[13px] font-semibold text-[var(--text-primary)]"
              >
                Kata Sandi *
              </label>
              <div className="relative mt-1.5">
                <input
                  id="login-password"
                  type={showPassword ? "text" : "password"}
                  autoComplete="current-password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Masukkan kata sandi akun"
                  className="h-11 w-full rounded-[var(--radius-control)] border border-[var(--border-hairline)] bg-[var(--bg-subtle)] pl-3.5 pr-24 text-[14px] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--brand-primary)] focus:bg-[var(--bg-surface)] focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  className="absolute right-2.5 top-1/2 inline-flex -translate-y-1/2 items-center gap-1 rounded-[6px] px-2 py-1 text-[12px] font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
                >
                  {showPassword ? (
                    <>
                      <EyeOff className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Tutup</span>
                    </>
                  ) : (
                    <>
                      <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Tampilkan</span>
                    </>
                  )}
                </button>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 text-[13px]">
              <label className="inline-flex items-center gap-2 text-[var(--text-secondary)] cursor-pointer">
                <input
                  type="checkbox"
                  checked={rememberMe}
                  onChange={(e) => setRememberMe(e.target.checked)}
                  className="h-4 w-4 rounded accent-[var(--brand-primary)]"
                />
                <span>Ingat sesi saya di perangkat ini</span>
              </label>

              <button
                type="button"
                onClick={() =>
                  toast.info(
                    "Pemulihan kata sandi",
                    "Hubungi Pos Layanan FindIt FIK Lt. 1 atau kirim email ke findit@student.upnjatim.ac.id dari email kampus Anda.",
                  )
                }
                className="font-semibold text-[var(--text-primary)] hover:text-[var(--brand-primary)] hover:underline cursor-pointer"
              >
                Lupa kata sandi?
              </button>
            </div>

            <Button
              type="submit"
              variant="primary"
              size="lg"
              fullWidth
              loading={submitting}
              loadingText="Memeriksa Akun..."
              rightIcon={<ArrowRight className="h-4 w-4" />}
              className="h-12 font-semibold"
            >
              Masuk ke Portal FindIt
            </Button>
          </form>

          <div className="my-5 flex items-center gap-3">
            <span className="h-px flex-1 bg-[var(--border-hairline)]" />
            <span className="text-[12px] text-[var(--text-muted)]">
              atau masuk cepat
            </span>
            <span className="h-px flex-1 bg-[var(--border-hairline)]" />
          </div>

          <Button
            type="button"
            variant="secondary"
            size="lg"
            fullWidth
            onClick={() => void handleGoogleLogin()}
            className="h-11 font-semibold"
          >
            Masuk dengan Akun Google UPNVJT (@student.upnjatim.ac.id)
          </Button>

          {demoAuthEnabled && (
            <div className="mt-5 rounded-[var(--radius-control)] border border-[var(--border-hairline)] bg-[var(--bg-subtle)] p-3.5">
              <p className="text-[12px] font-semibold text-[var(--text-secondary)]">
                Akses Cepat Pengujian Lokal (sandi bawaan: <code className="font-semibold text-[var(--text-primary)]">findit1234</code>)
              </p>
              <div className="mt-2.5 grid grid-cols-1 gap-2 sm:grid-cols-2">
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  loading={demoLoading === "MAHASISWA"}
                  onClick={() => void handleDemo("MAHASISWA")}
                >
                  Masuk Mahasiswa (Nadia)
                </Button>
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  loading={demoLoading === "PETUGAS"}
                  onClick={() => void handleDemo("PETUGAS")}
                >
                  Masuk Petugas Kampus
                </Button>
              </div>
            </div>
          )}

          <div className="mt-7 border-t border-[var(--border-hairline)] pt-5 text-center text-[13.5px] text-[var(--text-secondary)]">
            Belum memiliki akun FindIt?{" "}
            <Link
              to="/register"
              className="font-semibold text-[var(--brand-primary)] hover:underline"
            >
              Daftar Akun Civitas →
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
