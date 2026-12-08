import { useEffect, useState, type ChangeEvent, type FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  ArrowRight,
  Check,
  Eye,
  EyeOff,
  Lock,
  Upload,
} from "lucide-react";
import {
  ITEM_CATEGORIES,
  type ItemCategory,
  type ItemType,
  type Location,
} from "../../shared/types";
import { COPY } from "../content/copy";
import { useAuth } from "../context/AuthContext";
import { api } from "../lib/api";
import { Button } from "../components/ui/Button";
import { InlineErrorBanner, useToast } from "../components/ui/FeedbackStates";
import { ItemPhotoPlate } from "../components/ui/ItemPhotoPlate";

const SAMPLE_PHOTOS = [
  { label: "Charger FIK", url: "/assets/items/item-charger-fik.jpg" },
  { label: "Tumbler GKB", url: "/assets/items/item-tumbler-gkb.jpg" },
  { label: "Kunci FT", url: "/assets/items/item-kunci-ft.jpg" },
  { label: "Dompet Perpus", url: "/assets/items/item-dompet-perpus.jpg" },
];

function formatLocalDateTimeValue(d: Date): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(
    d.getHours(),
  )}:${pad(d.getMinutes())}`;
}

async function compressImageToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Gagal membaca berkas foto."));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error("Format gambar tidak dapat dibaca."));
      img.onload = () => {
        const targetW = 720;
        const targetH = 540;
        const canvas = document.createElement("canvas");
        canvas.width = targetW;
        canvas.height = targetH;
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          resolve(String(reader.result));
          return;
        }
        // Center-crop 4:3
        const srcRatio = img.width / img.height;
        const dstRatio = targetW / targetH;
        let sx = 0;
        let sy = 0;
        let sw = img.width;
        let sh = img.height;
        if (srcRatio > dstRatio) {
          sw = img.height * dstRatio;
          sx = (img.width - sw) / 2;
        } else {
          sh = img.width / dstRatio;
          sy = (img.height - sh) / 2;
        }
        ctx.drawImage(img, sx, sy, sw, sh, 0, 0, targetW, targetH);
        resolve(canvas.toDataURL("image/jpeg", 0.82));
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

export default function ReportPage() {
  const navigate = useNavigate();
  const toast = useToast();
  const { user, demoAuthEnabled, loginWithDemo } = useAuth();

  const [locations, setLocations] = useState<Location[]>([]);
  const [tipe, setTipe] = useState<ItemType>("TEMUAN");
  const [namaBarang, setNamaBarang] = useState("");
  const [kategori, setKategori] = useState<ItemCategory>("Elektronik");
  const [locationId, setLocationId] = useState<number>(1);
  const [detailRuang, setDetailRuang] = useState("");
  const [waktuKejadian, setWaktuKejadian] = useState(() =>
    formatLocalDateTimeValue(new Date()),
  );
  const [posisiSimpan, setPosisiSimpan] = useState(
    "Diamankan Pelapor (Siap Serah Terima di Pos Kampus)",
  );
  const [deskripsiPublik, setDeskripsiPublik] = useState("");
  const [fotoUrl, setFotoUrl] = useState<string>("");
  const [fotoLabel, setFotoLabel] = useState<string>("");
  const [pertanyaanVerifikasi, setPertanyaanVerifikasi] = useState("");
  const [jawabanRahasia, setJawabanRahasia] = useState("");
  const [showSecret, setShowSecret] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [demoLoading, setDemoLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    void api
      .getLocations()
      .then((res) => {
        if (!active) return;
        setLocations(res.locations);
        if (res.locations[0]) setLocationId(res.locations[0].id);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const selectedLocation =
    locations.find((l) => l.id === locationId) ?? locations[0];

  const handlePhotoFile = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) {
      toast.error("Ukuran foto terlalu besar", "Maksimal ukuran berkas foto adalah 5 MB.");
      return;
    }
    try {
      const dataUrl = await compressImageToDataUrl(file);
      setFotoUrl(dataUrl);
      setFotoLabel(`${file.name} · ${(file.size / 1024).toFixed(0)} KB`);
    } catch (err) {
      toast.error(
        "Gagal memproses foto",
        err instanceof Error ? err.message : "Pilih berkas JPG atau PNG yang valid.",
      );
    }
  };

  const handleReset = () => {
    setNamaBarang("");
    setKategori("Elektronik");
    if (locations[0]) setLocationId(locations[0].id);
    setDetailRuang("");
    setWaktuKejadian(formatLocalDateTimeValue(new Date()));
    setPosisiSimpan("Diamankan Pelapor (Siap Serah Terima di Pos Kampus)");
    setDeskripsiPublik("");
    setFotoUrl("");
    setFotoLabel("");
    setPertanyaanVerifikasi("");
    setJawabanRahasia("");
    setError(null);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!user) {
      toast.info(
        "Masuk diperlukan",
        "Silakan masuk ke akun civitas Anda terlebih dahulu untuk mempublikasikan laporan.",
      );
      navigate("/login?next=/lapor");
      return;
    }

    setSubmitting(true);
    try {
      const isoWaktu = waktuKejadian
        ? new Date(waktuKejadian).toISOString()
        : new Date().toISOString();

      const res = await api.createItem({
        tipe,
        namaBarang: namaBarang.trim(),
        kategori,
        locationId,
        deskripsiPublik: deskripsiPublik.trim(),
        pertanyaanVerifikasi: pertanyaanVerifikasi.trim(),
        jawabanRahasia: jawabanRahasia.trim(),
        waktuKejadian: isoWaktu,
        fotoUrl: fotoUrl || null,
        atributKhusus: {
          ...(detailRuang.trim() ? { ruangan: detailRuang.trim() } : {}),
          ...(posisiSimpan.trim() ? { posisiSimpan: posisiSimpan.trim() } : {}),
        },
      });

      toast.success(
        "Laporan berhasil dipublikasikan",
        `Laporan "${res.item.namaBarang}" kini tampil di Katalog Barang (ID #${res.item.id}).`,
      );
      navigate(`/katalog/${res.item.id}`);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Gagal mempublikasikan laporan.",
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto max-w-[1440px] px-4 py-9 sm:px-6 lg:px-10 lg:py-11">
      {/* Header Judul + Switcher Tipe Laporan */}
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <h1 className="font-display text-[30px] font-bold tracking-[-0.025em] text-[var(--text-primary)] sm:text-[34px]">
          {COPY.report.title}
        </h1>

        <div
          role="radiogroup"
          aria-label="Jenis laporan barang"
          className="inline-flex flex-col gap-1.5 rounded-[var(--radius-control)] border border-[var(--border-hairline)] bg-[var(--bg-subtle)] p-1 sm:flex-row"
        >
          {(
            [
              {
                value: "TEMUAN" as const,
                label: "Lapor Barang Temuan (Saya Menemukan)",
              },
              {
                value: "HILANG" as const,
                label: "Lapor Barang Hilang (Saya Kehilangan)",
              },
            ] as const
          ).map((opt) => {
            const active = tipe === opt.value;
            return (
              <button
                key={opt.value}
                type="button"
                role="radio"
                aria-checked={active}
                onClick={() => setTipe(opt.value)}
                className={[
                  "inline-flex items-center gap-2 rounded-[6px] px-4 py-2 text-[13px] font-semibold transition-colors cursor-pointer",
                  active
                    ? "bg-[var(--brand-primary)] text-[var(--text-on-brand)] shadow-[var(--shadow-subtle)]"
                    : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]",
                ].join(" ")}
              >
                <span
                  aria-hidden="true"
                  className={[
                    "inline-block h-2.5 w-2.5 rounded-full",
                    active
                      ? "bg-white"
                      : "border border-[var(--border-strong)]",
                  ].join(" ")}
                />
                <span>{opt.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Pemberitahuan login bila masih tamu */}
      {!user && (
        <div className="mt-5 flex flex-col gap-3 rounded-[var(--radius-card)] border border-[var(--status-pending-border)] bg-[var(--status-pending-bg)] px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-2.5 text-[13.5px] text-[var(--text-primary)]">
            <Lock
              className="mt-0.5 h-4 w-4 shrink-0 text-[var(--status-pending)]"
              aria-hidden="true"
            />
            <p>
              Anda perlu masuk ke akun civitas UPNVJT sebelum mengirim laporan
              agar status dan antrean klaim tercatat pada profil Anda.
            </p>
          </div>
          <div className="flex shrink-0 flex-wrap items-center gap-2">
            {demoAuthEnabled && (
              <Button
                variant="secondary"
                size="sm"
                loading={demoLoading}
                onClick={async () => {
                  setDemoLoading(true);
                  try {
                    await loginWithDemo("MAHASISWA");
                  } finally {
                    setDemoLoading(false);
                  }
                }}
              >
                Masuk Cepat (Nadia)
              </Button>
            )}
            <Link
              to="/login?next=/lapor"
              className="inline-flex h-8 items-center rounded-[var(--radius-control)] bg-[var(--brand-primary)] px-3.5 text-[13px] font-semibold text-[var(--text-on-brand)] hover:bg-[var(--brand-primary-hover)]"
            >
              Masuk Akun →
            </Link>
          </div>
        </div>
      )}

      {/* Grid Utama 2 Kolom */}
      <div className="mt-6 grid grid-cols-1 gap-7 lg:grid-cols-12 lg:items-start">
        {/* Formulir Pelaporan Kiri */}
        <form
          onSubmit={handleSubmit}
          className="space-y-5 rounded-[var(--radius-card)] border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6 shadow-[var(--shadow-card)] sm:p-7 lg:col-span-8"
        >
          {error && (
            <InlineErrorBanner
              title="Laporan belum dapat disimpan"
              message={error}
              onDismiss={() => setError(null)}
            />
          )}

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="rpt-nama"
                className="block text-[13px] font-semibold text-[var(--text-primary)]"
              >
                Nama Barang *
              </label>
              <input
                id="rpt-nama"
                type="text"
                required
                minLength={3}
                value={namaBarang}
                onChange={(e) => setNamaBarang(e.target.value)}
                placeholder="Contoh: Charger Laptop USB-C 65W — Lab 302"
                className="mt-1.5 h-11 w-full rounded-[var(--radius-control)] border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3.5 text-[14px] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--brand-primary)] focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="rpt-kategori"
                className="block text-[13px] font-semibold text-[var(--text-primary)]"
              >
                Kategori Barang *
              </label>
              <select
                id="rpt-kategori"
                value={kategori}
                onChange={(e) => setKategori(e.target.value as ItemCategory)}
                className="mt-1.5 h-11 w-full rounded-[var(--radius-control)] border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-3.5 text-[14px] text-[var(--text-primary)] focus:border-[var(--brand-primary)] focus:bg-[var(--bg-surface)] focus:outline-none cursor-pointer"
              >
                {ITEM_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="rpt-gedung"
                className="block text-[13px] font-semibold text-[var(--text-primary)]"
              >
                Lokasi Gedung Kampus (9 Zona) *
              </label>
              <select
                id="rpt-gedung"
                value={locationId}
                onChange={(e) => setLocationId(Number(e.target.value))}
                className="mt-1.5 h-11 w-full rounded-[var(--radius-control)] border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-3.5 text-[14px] text-[var(--text-primary)] focus:border-[var(--brand-primary)] focus:bg-[var(--bg-surface)] focus:outline-none cursor-pointer"
              >
                {locations.map((loc) => (
                  <option key={loc.id} value={loc.id}>
                    {loc.namaGedung} ({loc.kodeGedung})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="rpt-ruang"
                className="block text-[13px] font-semibold text-[var(--text-primary)]"
              >
                Detail Ruang / Titik {tipe === "TEMUAN" ? "Temuan" : "Kehilangan"} *
              </label>
              <input
                id="rpt-ruang"
                type="text"
                required
                value={detailRuang}
                onChange={(e) => setDetailRuang(e.target.value)}
                placeholder="Contoh: Lab 302 Lantai 3 · Meja Baris Tengah"
                className="mt-1.5 h-11 w-full rounded-[var(--radius-control)] border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-3.5 text-[14px] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--brand-primary)] focus:bg-[var(--bg-surface)] focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="rpt-waktu"
                className="block text-[13px] font-semibold text-[var(--text-primary)]"
              >
                Tanggal &amp; Jam {tipe === "TEMUAN" ? "Ditemukan" : "Hilang"} *
              </label>
              <input
                id="rpt-waktu"
                type="datetime-local"
                required
                value={waktuKejadian}
                onChange={(e) => setWaktuKejadian(e.target.value)}
                className="mt-1.5 h-11 w-full rounded-[var(--radius-control)] border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-3.5 text-[14px] tabular-nums text-[var(--text-primary)] focus:border-[var(--brand-primary)] focus:bg-[var(--bg-surface)] focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="rpt-posisi"
                className="block text-[13px] font-semibold text-[var(--text-primary)]"
              >
                {tipe === "TEMUAN"
                  ? "Posisi Penyimpanan Sementara *"
                  : "Perkiraan Kronologi Singkat *"}
              </label>
              <input
                id="rpt-posisi"
                type="text"
                required
                value={posisiSimpan}
                onChange={(e) => setPosisiSimpan(e.target.value)}
                placeholder="Contoh: Dititipkan di Pos Satpam Gedung FIK"
                className="mt-1.5 h-11 w-full rounded-[var(--radius-control)] border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-3.5 text-[14px] text-[var(--text-primary)] focus:border-[var(--brand-primary)] focus:bg-[var(--bg-surface)] focus:outline-none"
              />
            </div>
          </div>

          {/* Deskripsi Publik */}
          <div>
            <label
              htmlFor="rpt-desc"
              className="block text-[13px] font-semibold text-[var(--text-primary)]"
            >
              Deskripsi Publik Barang * (Jangan tuliskan ciri rahasia di sini)
            </label>
            <textarea
              id="rpt-desc"
              required
              minLength={10}
              rows={3}
              value={deskripsiPublik}
              onChange={(e) => setDeskripsiPublik(e.target.value)}
              placeholder="Tuliskan ciri umum seperti warna, merek, atau kondisi saat ditemukan tanpa membocorkan detail khusus verifikasi."
              className="mt-1.5 w-full rounded-[var(--radius-control)] border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-3.5 py-2.5 text-[14px] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--brand-primary)] focus:bg-[var(--bg-surface)] focus:outline-none"
            />
          </div>

          {/* Foto Dokumentasi 4:3 */}
          <div>
            <span className="block text-[13px] font-semibold text-[var(--text-primary)]">
              Foto Dokumentasi Barang (Disarankan Rasio 4:3, Maks. 5 MB)
            </span>
            <div className="mt-1.5 flex flex-col gap-3 rounded-[var(--radius-control)] border border-[var(--border-hairline)] bg-[var(--bg-subtle)] p-3.5 sm:flex-row sm:items-center">
              <div className="w-[88px] shrink-0">
                <ItemPhotoPlate
                  src={fotoUrl || null}
                  alt={namaBarang || "Pratinjau foto"}
                  category={kategori}
                  buildingCode={selectedLocation?.kodeGedung}
                  compact
                />
              </div>

              <div className="min-w-0 flex-1">
                <p className="truncate text-[13px] font-semibold text-[var(--text-primary)]">
                  {fotoUrl ? (
                    <span className="inline-flex items-center gap-1.5">
                      <span>{fotoLabel || "Foto dokumentasi siap"}</span>
                      <span className="inline-flex items-center gap-0.5 text-[var(--status-returned)]">
                        <Check className="h-3.5 w-3.5" aria-hidden="true" />
                        Terunggah
                      </span>
                    </span>
                  ) : (
                    "Belum ada foto diunggah (opsional)"
                  )}
                </p>
                <p className="mt-0.5 text-[12px] text-[var(--text-muted)]">
                  Otomatis dipotong proporsional 4:3 pada katalog publik.
                  Hindari menampilkan NIM/NIK jelas.
                </p>

                <div className="mt-2 flex flex-wrap items-center gap-1.5">
                  <span className="text-[11.5px] text-[var(--text-muted)]">
                    Atau gunakan foto contoh:
                  </span>
                  {SAMPLE_PHOTOS.map((sp) => (
                    <button
                      key={sp.url}
                      type="button"
                      onClick={() => {
                        setFotoUrl(sp.url);
                        setFotoLabel(`${sp.label} (Foto Dokumenter)`);
                      }}
                      className="rounded-[5px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2 py-0.5 text-[11.5px] font-medium text-[var(--text-secondary)] hover:border-[var(--brand-primary)] hover:text-[var(--brand-primary)] cursor-pointer"
                    >
                      {sp.label}
                    </button>
                  ))}
                  {fotoUrl && (
                    <button
                      type="button"
                      onClick={() => {
                        setFotoUrl("");
                        setFotoLabel("");
                      }}
                      className="px-1.5 text-[11.5px] font-medium text-[var(--status-lost)] hover:underline cursor-pointer"
                    >
                      Hapus foto
                    </button>
                  )}
                </div>
              </div>

              <label className="inline-flex h-9 shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-[var(--radius-control)] border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3.5 text-[13px] font-semibold text-[var(--text-primary)] hover:border-[var(--border-strong)]">
                <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{fotoUrl ? "Ganti Foto" : "Unggah Foto"}</span>
                <input
                  type="file"
                  accept="image/*"
                  className="sr-only"
                  onChange={(e) => void handlePhotoFile(e)}
                />
              </label>
            </div>
          </div>

          {/* Blok Verifikasi Rahasia (Header Olive) */}
          <div className="overflow-hidden rounded-[var(--radius-card)] border border-[var(--brand-primary)]">
            <div className="bg-[var(--bg-ink-slab)] px-4 py-3 text-[13.5px] font-semibold text-[var(--text-on-ink)]">
              Pertanyaan &amp; Jawaban Verifikasi Rahasia
            </div>

            <div className="space-y-4 bg-[var(--bg-surface)] p-4.5">
              <div>
                <label
                  htmlFor="rpt-question"
                  className="block text-[13px] font-semibold text-[var(--text-primary)]"
                >
                  Pertanyaan Verifikasi (Ditampilkan ke Pengklaim) *
                </label>
                <input
                  id="rpt-question"
                  type="text"
                  required
                  minLength={6}
                  value={pertanyaanVerifikasi}
                  onChange={(e) => setPertanyaanVerifikasi(e.target.value)}
                  placeholder="Contoh: Sebutkan stiker kecil atau ciri khusus pada sisi belakang adaptor charger ini."
                  className="mt-1.5 h-11 w-full rounded-[var(--radius-control)] border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-3.5 text-[14px] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--brand-primary)] focus:bg-[var(--bg-surface)] focus:outline-none"
                />
              </div>

              <div>
                <label
                  htmlFor="rpt-secret"
                  className="block text-[13px] font-semibold text-[var(--text-primary)]"
                >
                  Jawaban Rahasia (Disimpan Terenkripsi SHA-256 · Tidak Pernah
                  Tampil Publik) *
                </label>
                <div className="relative mt-1.5">
                  <input
                    id="rpt-secret"
                    type={showSecret ? "text" : "password"}
                    required
                    minLength={2}
                    value={jawabanRahasia}
                    onChange={(e) => setJawabanRahasia(e.target.value)}
                    placeholder="Contoh: stiker bulat penguin linux sudut kiri bawah"
                    className="h-11 w-full rounded-[var(--radius-control)] border border-[var(--border-hairline)] bg-[var(--bg-subtle)] pl-3.5 pr-28 text-[14px] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--brand-primary)] focus:bg-[var(--bg-surface)] focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setShowSecret((prev) => !prev)}
                    className="absolute right-2.5 top-1/2 inline-flex -translate-y-1/2 items-center gap-1 px-2 py-1 text-[12px] font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
                  >
                    {showSecret ? (
                      <>
                        <EyeOff className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Sembunyikan</span>
                      </>
                    ) : (
                      <>
                        <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Tampilkan</span>
                      </>
                    )}
                  </button>
                </div>
                <p className="mt-1.5 text-[12px] text-[var(--text-muted)]">
                  Gunakan detail fisik yang hanya diketahui pemilik asli.
                  Pencocokan dilakukan otomatis di server.
                </p>
              </div>
            </div>
          </div>

          {/* Tombol Aksi Formulir */}
          <div className="flex flex-col-reverse gap-3 pt-2 sm:flex-row sm:items-center sm:justify-between">
            <Button type="button" variant="secondary" onClick={handleReset}>
              Reset Formulir
            </Button>

            <Button
              type="submit"
              variant="primary"
              size="lg"
              loading={submitting}
              loadingText="Mempublikasikan..."
              rightIcon={<ArrowRight className="h-4 w-4" />}
              className="px-7 font-semibold"
            >
              {tipe === "TEMUAN"
                ? "Publikasikan Laporan Temuan"
                : "Publikasikan Laporan Hilang"}
            </Button>
          </div>
        </form>

        {/* Kolom Kanan: Pratinjau Katalog Langsung & Tips Pelaporan Olive */}
        <aside className="space-y-5 lg:sticky lg:top-24 lg:col-span-4">
          <div className="rounded-[var(--radius-card)] border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5 shadow-[var(--shadow-card)]">
            <h2 className="text-[14px] font-semibold text-[var(--text-primary)]">
              Pratinjau di Katalog
            </h2>

            <div className="mt-3.5 overflow-hidden rounded-[var(--radius-card)] border border-[var(--border-hairline)] bg-[var(--bg-canvas)]">
              <ItemPhotoPlate
                src={fotoUrl || null}
                alt={namaBarang || "Pratinjau katalog"}
                category={kategori}
                buildingCode={selectedLocation?.kodeGedung}
                framed={false}
                className="border-b border-[var(--border-hairline)]"
              />
              <div className="bg-[var(--bg-surface)] p-4">
                <p
                  className={[
                    "text-[11.5px] font-semibold",
                    tipe === "TEMUAN"
                      ? "text-[var(--status-returned)]"
                      : "text-[var(--status-lost)]",
                  ].join(" ")}
                >
                  {tipe === "TEMUAN" ? "Temuan" : "Hilang"} ·{" "}
                  {selectedLocation?.kodeGedung ?? "FIK-01"} · Baru saja
                </p>
                <p className="mt-1.5 font-display text-[16px] font-bold leading-snug text-[var(--text-primary)]">
                  {namaBarang.trim() || "Nama barang akan tampil di sini"}
                </p>
                <p className="mt-1 text-[13px] text-[var(--text-secondary)]">
                  {kategori} ·{" "}
                  {detailRuang.trim() ||
                    selectedLocation?.namaGedung.split("—")[0].trim() ||
                    "Kampus UPNVJT"}
                </p>
                <div className="mt-3.5 flex items-center justify-between border-t border-[var(--border-hairline)] pt-3 text-[11.5px]">
                  <span className="font-medium text-[var(--text-secondary)]">
                    ● Verifikasi rahasia aktif
                  </span>
                  <span className="font-semibold text-[var(--text-muted)]">
                    WA Tersembunyi
                  </span>
                </div>
              </div>
            </div>
          </div>

          <div className="rounded-[var(--radius-card)] bg-[var(--bg-ink-slab)] p-6 text-[var(--text-on-ink)]">
            <h2 className="font-display text-[18px] font-bold text-[var(--text-on-ink)]">
              {COPY.report.tipsTitle}
            </h2>
            <div className="mt-4 space-y-3">
              {COPY.report.tips.map((tip) => (
                <div
                  key={tip.title}
                  className="rounded-[var(--radius-card)] border border-[var(--border-ink)] bg-[var(--bg-ink-card)] p-4"
                >
                  <p className="text-[13px] font-semibold text-[var(--brand-accent-bright)]">
                    {tip.title}
                  </p>
                  <p className="mt-1 text-[12.5px] leading-relaxed text-[var(--text-on-ink-muted)]">
                    {tip.body}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}
