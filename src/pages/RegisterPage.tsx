import { useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ArrowRight, Eye, EyeOff } from "lucide-react";
import { UPNVJT_FACULTIES, type UserGender } from "../../shared/types";
import { COPY } from "../content/copy";
import { useAuth } from "../context/AuthContext";
import { Button } from "../components/ui/Button";
import { InlineErrorBanner, useToast } from "../components/ui/FeedbackStates";

const BENEFITS = [
  {
    title: "Lapor Hilang & Temuan Cepat",
    body: "Catat barang dengan foto 4:3, lokasi gedung spesifik, dan pertanyaan verifikasi rahasia.",
  },
  {
    title: "Rekomendasi Kecocokan Otomatis",
    body: "Sistem mencocokkan laporan Hilang dan Temuan di 9 zona gedung secara otomatis.",
  },
  {
    title: "Serah Terima Aman & Tercatat",
    body: "Nomor WhatsApp baru dibuka setelah penemu menyetujui klaim dan bukti kepemilikan.",
  },
  {
    title: "Riwayat Lengkap di Profil Saya",
    body: "Pantau semua laporan yang Anda buat dan status klaim yang sedang ditinjau kapan saja.",
  },
];

export default function RegisterPage() {
  const navigate = useNavigate();
  const toast = useToast();
  const { registerAccount, loginWithSupabaseGoogle } = useAuth();

  const [nama, setNama] = useState("");
  const [npmNim, setNpmNim] = useState("");
  const [emailKampus, setEmailKampus] = useState("");
  const [fakultas, setFakultas] = useState<string>(UPNVJT_FACULTIES[0]);
  const [jenisKelamin, setJenisKelamin] = useState<UserGender>("PEREMPUAN");
  const [noWa, setNoWa] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPass, setShowPass] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [consentChecked, setConsentChecked] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);

    if (password.length < 8) {
      setError("Kata sandi minimal 8 karakter.");
      return;
    }
    if (password !== confirmPassword) {
      setError("Konfirmasi kata sandi tidak cocok.");
      return;
    }
    if (!consentChecked) {
      setError(
        "Anda wajib menyetujui Ketentuan Penggunaan & Perlindungan Data Pribadi (UU PDP No. 27/2022).",
      );
      return;
    }

    setSubmitting(true);
    try {
      await registerAccount({
        nama: nama.trim(),
        npmNim: npmNim.trim(),
        emailKampus: emailKampus.trim(),
        fakultas,
        jenisKelamin,
        noWa: noWa.trim(),
        password,
      });
      navigate("/profil", { replace: true });
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Gagal membuat akun baru.",
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleGoogle = async () => {
    try {
      await loginWithSupabaseGoogle();
    } catch (err) {
      toast.info(
        "Daftar dengan Google UPNVJT",
        err instanceof Error
          ? err.message
          : "Silakan lengkapi formulir pendaftaran akun civitas di sebelah kiri.",
      );
    }
  };

  return (
    <div className="mx-auto max-w-[1440px] px-4 py-10 sm:px-6 lg:px-10 lg:py-12">
      <div className="grid grid-cols-1 gap-7 lg:grid-cols-12 lg:items-stretch">
        {/* Form Registrasi Kiri */}
        <div className="rounded-[var(--radius-card)] border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-7 shadow-[var(--shadow-card)] sm:p-9 lg:col-span-8">
          <h1 className="font-display text-[28px] font-bold tracking-[-0.025em] text-[var(--text-primary)] sm:text-[32px]">
            Buat Akun FindIt UPNVJT
          </h1>
          <p className="mt-1.5 text-[14.5px] text-[var(--text-secondary)]">
            Lengkapi identitas civitas Anda untuk melapor barang hilang/temuan
            dan mengajukan klaim dengan aman.
          </p>

          {error && (
            <div className="mt-5">
              <InlineErrorBanner
                title="Pendaftaran belum berhasil"
                message={error}
                onDismiss={() => setError(null)}
              />
            </div>
          )}

          <form onSubmit={handleSubmit} className="mt-6 space-y-5">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="reg-nama"
                  className="block text-[13px] font-semibold text-[var(--text-primary)]"
                >
                  Nama Lengkap *
                </label>
                <input
                  id="reg-nama"
                  type="text"
                  required
                  value={nama}
                  onChange={(e) => setNama(e.target.value)}
                  placeholder="Nadia Kusuma Putri"
                  className="mt-1.5 h-11 w-full rounded-[var(--radius-control)] border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3.5 text-[14px] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--brand-primary)] focus:outline-none"
                />
              </div>

              <div>
                <label
                  htmlFor="reg-npm"
                  className="block text-[13px] font-semibold text-[var(--text-primary)]"
                >
                  NPM / NIM / NIP *
                </label>
                <input
                  id="reg-npm"
                  type="text"
                  required
                  value={npmNim}
                  onChange={(e) => setNpmNim(e.target.value)}
                  placeholder="23081010042"
                  className="mt-1.5 h-11 w-full rounded-[var(--radius-control)] border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-3.5 text-[14px] tabular-nums text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--brand-primary)] focus:bg-[var(--bg-surface)] focus:outline-none"
                />
              </div>

              <div>
                <label
                  htmlFor="reg-email"
                  className="block text-[13px] font-semibold text-[var(--text-primary)]"
                >
                  Email Kampus *
                </label>
                <input
                  id="reg-email"
                  type="email"
                  required
                  value={emailKampus}
                  onChange={(e) => setEmailKampus(e.target.value)}
                  placeholder="23081010042@student.upnjatim.ac.id"
                  className="mt-1.5 h-11 w-full rounded-[var(--radius-control)] border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-3.5 text-[14px] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--brand-primary)] focus:bg-[var(--bg-surface)] focus:outline-none"
                />
              </div>

              <div>
                <label
                  htmlFor="reg-fakultas"
                  className="block text-[13px] font-semibold text-[var(--text-primary)]"
                >
                  Fakultas / Unit Kerja *
                </label>
                <select
                  id="reg-fakultas"
                  value={fakultas}
                  onChange={(e) => setFakultas(e.target.value)}
                  className="mt-1.5 h-11 w-full rounded-[var(--radius-control)] border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-3.5 text-[14px] text-[var(--text-primary)] focus:border-[var(--brand-primary)] focus:bg-[var(--bg-surface)] focus:outline-none cursor-pointer"
                >
                  {UPNVJT_FACULTIES.map((fac) => (
                    <option key={fac} value={fac}>
                      {fac}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <span className="block text-[13px] font-semibold text-[var(--text-primary)]">
                  Jenis Kelamin *
                </span>
                <div
                  role="radiogroup"
                  aria-label="Jenis Kelamin"
                  className="mt-1.5 grid grid-cols-2 gap-2.5"
                >
                  {(
                    [
                      { value: "PEREMPUAN", label: "Perempuan" },
                      { value: "LAKI_LAKI", label: "Laki-laki" },
                    ] as const
                  ).map((opt) => {
                    const checked = jenisKelamin === opt.value;
                    return (
                      <button
                        key={opt.value}
                        type="button"
                        role="radio"
                        aria-checked={checked}
                        onClick={() => setJenisKelamin(opt.value)}
                        className={[
                          "flex h-11 items-center gap-2 rounded-[var(--radius-control)] border px-3.5 text-[13.5px] font-medium transition-colors cursor-pointer",
                          checked
                            ? "border-[var(--brand-primary)] bg-[var(--bg-subtle)] font-semibold text-[var(--text-primary)]"
                            : "border-[var(--border-hairline)] bg-[var(--bg-subtle)]/50 text-[var(--text-secondary)] hover:border-[var(--border-strong)]",
                        ].join(" ")}
                      >
                        <span
                          aria-hidden="true"
                          className={[
                            "inline-block h-3.5 w-3.5 rounded-full border",
                            checked
                              ? "border-[var(--brand-primary)] bg-[var(--brand-primary)] shadow-[inset_0_0_0_2.5px_white]"
                              : "border-[var(--border-strong)]",
                          ].join(" ")}
                        />
                        <span>{opt.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <label
                  htmlFor="reg-wa"
                  className="block text-[13px] font-semibold text-[var(--text-primary)]"
                >
                  Nomor WhatsApp Aktif *
                </label>
                <input
                  id="reg-wa"
                  type="tel"
                  required
                  value={noWa}
                  onChange={(e) => setNoWa(e.target.value)}
                  placeholder="+62 812-3490-8812"
                  className="mt-1.5 h-11 w-full rounded-[var(--radius-control)] border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-3.5 text-[14px] tabular-nums text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--brand-primary)] focus:bg-[var(--bg-surface)] focus:outline-none"
                />
              </div>

              <div>
                <label
                  htmlFor="reg-pass"
                  className="block text-[13px] font-semibold text-[var(--text-primary)]"
                >
                  Kata Sandi * (Min. 8 karakter)
                </label>
                <div className="relative mt-1.5">
                  <input
                    id="reg-pass"
                    type={showPass ? "text" : "password"}
                    required
                    minLength={8}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Minimal 8 karakter"
                    className="h-11 w-full rounded-[var(--radius-control)] border border-[var(--border-hairline)] bg-[var(--bg-subtle)] pl-3.5 pr-16 text-[14px] text-[var(--text-primary)] focus:border-[var(--brand-primary)] focus:bg-[var(--bg-surface)] focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPass((p) => !p)}
                    className="absolute right-2.5 top-1/2 inline-flex -translate-y-1/2 items-center gap-1 px-1.5 py-1 text-[12px] font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
                  >
                    {showPass ? (
                      <EyeOff className="h-3.5 w-3.5" aria-hidden="true" />
                    ) : (
                      <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                    )}
                    <span>{showPass ? "Tutup" : "Lihat"}</span>
                  </button>
                </div>
              </div>

              <div>
                <label
                  htmlFor="reg-confirm"
                  className="block text-[13px] font-semibold text-[var(--text-primary)]"
                >
                  Konfirmasi Kata Sandi *
                </label>
                <div className="relative mt-1.5">
                  <input
                    id="reg-confirm"
                    type={showConfirm ? "text" : "password"}
                    required
                    minLength={8}
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Ulangi kata sandi"
                    className="h-11 w-full rounded-[var(--radius-control)] border border-[var(--border-hairline)] bg-[var(--bg-subtle)] pl-3.5 pr-16 text-[14px] text-[var(--text-primary)] focus:border-[var(--brand-primary)] focus:bg-[var(--bg-surface)] focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setShowConfirm((p) => !p)}
                    className="absolute right-2.5 top-1/2 inline-flex -translate-y-1/2 items-center gap-1 px-1.5 py-1 text-[12px] font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
                  >
                    {showConfirm ? (
                      <EyeOff className="h-3.5 w-3.5" aria-hidden="true" />
                    ) : (
                      <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                    )}
                    <span>{showConfirm ? "Tutup" : "Lihat"}</span>
                  </button>
                </div>
              </div>
            </div>

            <label className="flex items-start gap-2.5 text-[13px] leading-relaxed text-[var(--text-secondary)] cursor-pointer">
              <input
                type="checkbox"
                checked={consentChecked}
                onChange={(e) => setConsentChecked(e.target.checked)}
                className="mt-0.5 h-4 w-4 rounded accent-[var(--brand-primary)]"
              />
              <span>
                Saya menyetujui Ketentuan Penggunaan &amp; Perlindungan Data
                Pribadi (UU PDP No. 27/2022) FindIt UPNVJT.
              </span>
            </label>

            <div className="space-y-3 pt-1">
              <Button
                type="submit"
                variant="primary"
                size="lg"
                fullWidth
                loading={submitting}
                loadingText="Mendaftarkan Akun..."
                rightIcon={<ArrowRight className="h-4 w-4" />}
                className="h-12 font-semibold"
              >
                Buat Akun Civitas FindIt
              </Button>

              <Button
                type="button"
                variant="secondary"
                size="lg"
                fullWidth
                onClick={() => void handleGoogle()}
                className="h-11 font-semibold"
              >
                Daftar Cepat dengan Akun Google UPNVJT (@student.upnjatim.ac.id)
              </Button>
            </div>
          </form>

          <div className="mt-6 border-t border-[var(--border-hairline)] pt-5 text-center text-[13.5px] text-[var(--text-secondary)]">
            Sudah memiliki akun FindIt terdaftar?{" "}
            <Link
              to="/login"
              className="font-semibold text-[var(--brand-primary)] hover:underline"
            >
              Masuk ke Akun →
            </Link>
          </div>
        </div>

        {/* Panel Kanan Olive: Manfaat & Bantuan */}
        <aside className="flex flex-col justify-between rounded-[var(--radius-card)] bg-[var(--bg-ink-slab)] p-7 text-[var(--text-on-ink)] sm:p-8 lg:col-span-4">
          <div>
            <h2 className="font-display text-[24px] font-bold leading-snug tracking-[-0.02em] text-[var(--text-on-ink)]">
              Satu Akun untuk Seluruh Zona Kampus.
            </h2>
            <p className="mt-3 text-[13.5px] leading-relaxed text-[var(--text-on-ink-muted)]">
              Dirancang khusus bagi mahasiswa, dosen, dan tenaga kependidikan
              UPN &ldquo;Veteran&rdquo; Jawa Timur.
            </p>

            <div className="mt-6 space-y-3">
              {BENEFITS.map((b) => (
                <div
                  key={b.title}
                  className="rounded-[var(--radius-card)] border border-[var(--border-ink)] bg-[var(--bg-ink-card)] p-4"
                >
                  <p className="text-[13px] font-semibold text-[var(--brand-accent-bright)]">
                    {b.title}
                  </p>
                  <p className="mt-1 text-[12.5px] leading-relaxed text-[var(--text-on-ink-muted)]">
                    {b.body}
                  </p>
                </div>
              ))}
            </div>
          </div>

          <div className="mt-6 rounded-[var(--radius-card)] border border-[var(--border-ink)] bg-[var(--bg-ink-elevated)] p-4 text-[12.5px]">
            <p className="font-semibold text-[var(--brand-accent-bright)]">
              Butuh bantuan aktivasi akun?
            </p>
            <p className="mt-1 font-semibold text-[var(--text-on-ink)]">
              Pos Layanan FindIt · Gedung FIK UPNVJT
            </p>
            <p className="mt-1 tabular-nums text-[var(--text-on-ink-muted)]">
              WA: {COPY.brand.phone}
            </p>
            <p className="text-[var(--text-on-ink-muted)]">
              Email: {COPY.brand.email}
            </p>
          </div>
        </aside>
      </div>
    </div>
  );
}
