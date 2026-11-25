import { useEffect, useMemo, useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import { AnimatePresence, motion } from "motion/react";
import {
  ArrowRight,
  CheckCircle2,
  Eye,
  EyeOff,
  FilePlus2,
  Lock,
  ShieldCheck,
} from "lucide-react";
import {
  ITEM_CATEGORIES,
  type CreateItemResponse,
  type ItemAttributes,
  type ItemCategory,
  type ItemType,
  type Location,
} from "../../shared/types";
import { COPY } from "../content/copy";
import { useAuth } from "../context/AuthContext";
import { api, formatLsnHex } from "../lib/api";
import { DURATION_OPERATE, EASE_DECEL } from "../motion/presets";
import { Button } from "../components/ui/Button";
import {
  InlineErrorBanner,
  useToast,
} from "../components/ui/FeedbackStates";
import { ItemPhotoPlate } from "../components/ui/ItemPhotoPlate";
import { SegmentedTabs } from "../components/ui/SegmentedTabs";
import { StatusLabel } from "../components/ui/StatusLabel";

interface AttributeFieldDef {
  key: string;
  label: string;
  placeholder: string;
}

const CATEGORY_ATTRIBUTE_FIELDS: Record<ItemCategory, readonly AttributeFieldDef[]> = {
  Elektronik: [
    { key: "merk", label: "Merek", placeholder: "Lenovo / Apple / Anker" },
    { key: "warna", label: "Warna Utama", placeholder: "Putih / Hitam Doff" },
    { key: "spesifikasi", label: "Spesifikasi / Daya", placeholder: "USB-C 65W / 128GB" },
  ],
  "Dokumen/KTM": [
    { key: "jenis_dokumen", label: "Jenis Dokumen", placeholder: "KTM / SIM / STNK" },
    { key: "fakultas", label: "Fakultas / Instansi", placeholder: "FIK / FT / FEB" },
    { key: "wadah", label: "Wadah / Lanyard", placeholder: "Card holder kulit cokelat" },
  ],
  Kunci: [
    { key: "jenis_kunci", label: "Jenis Kunci", placeholder: "Motor Honda / Kos / Gembok" },
    { key: "gantungan", label: "Ciri Gantungan", placeholder: "Kulit cokelat / ring besi" },
    { key: "jumlah_anak_kunci", label: "Jumlah Anak Kunci", placeholder: "2" },
  ],
  "Dompet/Tas": [
    { key: "merk", label: "Merek", placeholder: "Eiger / Exsport / Polos" },
    { key: "warna", label: "Warna", placeholder: "Cokelat tua / Hitam" },
    { key: "bahan", label: "Bahan", placeholder: "Kulit / Kanvas / Nilon" },
  ],
  Aksesoris: [
    { key: "jenis", label: "Jenis Barang", placeholder: "Tumbler / Kacamata / Jam" },
    { key: "warna", label: "Warna", placeholder: "Hijau zaitun / Perak" },
    { key: "ukuran_kapasitas", label: "Ukuran / Kapasitas", placeholder: "500ml / Frame tipis" },
  ],
  "Buku/ATK": [
    { key: "jenis", label: "Jenis Buku / ATK", placeholder: "Buku teks / Kalkulator / Binder" },
    { key: "warna_sampul", label: "Warna Sampul", placeholder: "Biru tua / Abu-abu" },
    { key: "catatan_khusus", label: "Tanda Umum", placeholder: "Ada pembatas halaman" },
  ],
};

const SPECIMEN_PHOTOS = [
  {
    label: "Charger USB-C",
    url: "/assets/items/item-charger-fik.jpg",
    category: "Elektronik" as ItemCategory,
  },
  {
    label: "Tumbler Zaitun",
    url: "/assets/items/item-tumbler-gkb.jpg",
    category: "Aksesoris" as ItemCategory,
  },
  {
    label: "Kunci Motor",
    url: "/assets/items/item-kunci-ft.jpg",
    category: "Kunci" as ItemCategory,
  },
  {
    label: "Dompet & KTM",
    url: "/assets/items/item-dompet-perpus.jpg",
    category: "Dompet/Tas" as ItemCategory,
  },
] as const;

function getDefaultLocalDateTime(): string {
  const now = new Date();
  const offsetMs = now.getTimezoneOffset() * 60_000;
  return new Date(now.getTime() - offsetMs).toISOString().slice(0, 16);
}

export default function ReportPage() {
  const navigate = useNavigate();
  const { user, openAuthModal } = useAuth();
  const toast = useToast();

  const [locations, setLocations] = useState<Location[]>([]);
  const [tipe, setTipe] = useState<ItemType>("TEMUAN");
  const [namaBarang, setNamaBarang] = useState("");
  const [kategori, setKategori] = useState<ItemCategory>("Elektronik");
  const [locationId, setLocationId] = useState<number>(1);
  const [waktuKejadian, setWaktuKejadian] = useState<string>(() =>
    getDefaultLocalDateTime(),
  );
  const [deskripsiPublik, setDeskripsiPublik] = useState("");
  const [fotoUrl, setFotoUrl] = useState("");
  const [attrValues, setAttrValues] = useState<Record<string, string>>({});
  const [pertanyaanVerifikasi, setPertanyaanVerifikasi] = useState("");
  const [jawabanRahasia, setJawabanRahasia] = useState("");
  const [showSecret, setShowSecret] = useState(false);

  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [createdResult, setCreatedResult] = useState<CreateItemResponse | null>(
    null,
  );

  useEffect(() => {
    void api
      .getLocations()
      .then((res) => {
        setLocations(res.locations);
        if (res.locations.length > 0) {
          setLocationId((curr) =>
            res.locations.some((l) => l.id === curr) ? curr : res.locations[0].id,
          );
        }
      })
      .catch(() => {});
  }, []);

  // Bersihkan nilai atribut ketika kategori berubah
  const activeAttrFields = useMemo(
    () => CATEGORY_ATTRIBUTE_FIELDS[kategori],
    [kategori],
  );

  const selectedLocation = useMemo(
    () => locations.find((l) => l.id === locationId),
    [locations, locationId],
  );

  const resetForm = () => {
    setNamaBarang("");
    setDeskripsiPublik("");
    setFotoUrl("");
    setAttrValues({});
    setPertanyaanVerifikasi("");
    setJawabanRahasia("");
    setWaktuKejadian(getDefaultLocalDateTime());
    setFieldErrors({});
    setSubmitError(null);
    setCreatedResult(null);
  };

  const validate = (): boolean => {
    const errors: Record<string, string> = {};
    if (namaBarang.trim().length < 4) {
      errors.namaBarang = COPY.portal.reportForm.validation.namaRequired;
    }
    if (!locationId || locationId <= 0) {
      errors.locationId = COPY.portal.reportForm.validation.locationRequired;
    }
    if (deskripsiPublik.trim().length < 12) {
      errors.deskripsiPublik =
        COPY.portal.reportForm.validation.deskripsiRequired;
    }
    if (pertanyaanVerifikasi.trim().length < 6) {
      errors.pertanyaanVerifikasi =
        COPY.portal.reportForm.validation.pertanyaanRequired;
    }
    if (jawabanRahasia.trim().length < 2) {
      errors.jawabanRahasia = COPY.portal.reportForm.validation.jawabanRequired;
    }
    setFieldErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setSubmitError(null);
    if (!validate()) return;

    const atributKhusus: ItemAttributes = {};
    for (const field of activeAttrFields) {
      const val = attrValues[field.key]?.trim();
      if (val) atributKhusus[field.key] = val;
    }

    const isoTime = waktuKejadian
      ? new Date(waktuKejadian).toISOString()
      : new Date().toISOString();

    setSubmitting(true);
    try {
      const res = await api.createItem({
        tipe,
        namaBarang: namaBarang.trim(),
        kategori,
        locationId,
        deskripsiPublik: deskripsiPublik.trim(),
        pertanyaanVerifikasi: pertanyaanVerifikasi.trim(),
        jawabanRahasia: jawabanRahasia.trim(),
        atributKhusus,
        waktuKejadian: isoTime,
        fotoUrl: fotoUrl.trim() ? fotoUrl.trim() : null,
      });

      setCreatedResult(res);
      const lastLsn = res.walLogs[res.walLogs.length - 1]?.lsn ?? 0;
      toast.success(
        COPY.states.toast.reportCreated.title,
        `Tx ${res.walTxId} · LSN ${formatLsnHex(lastLsn)} berhasil di-commit.`,
      );
    } catch (err) {
      setSubmitError(
        err instanceof Error
          ? err.message
          : COPY.states.error.server.description,
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header Halaman */}
      <div>
        <p className="font-mono-data text-[11px] font-medium tracking-[0.07em] uppercase text-[var(--brand-accent-text)]">
          {COPY.portal.reportForm.eyebrow}
        </p>
        <h1 className="mt-1 font-body text-[24px] sm:text-[26px] font-semibold leading-tight tracking-[-0.015em] text-[var(--text-primary)]">
          {COPY.portal.reportForm.title}
        </h1>
        <p className="mt-1 max-w-[70ch] text-[14px] text-[var(--text-secondary)]">
          {COPY.portal.reportForm.subtitle}
        </p>
      </div>

      {/* Auth Gate ketika pengguna belum login */}
      {!user ? (
        <section className="rounded-[var(--radius-card)] border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6 sm:p-8">
          <div className="flex max-w-[58ch] flex-col items-start">
            <div className="inline-flex h-11 w-11 items-center justify-center rounded-[var(--radius-control)] border border-[var(--border-hairline)] bg-[var(--bg-subtle)] text-[var(--brand-primary)]">
              <FilePlus2 className="h-5 w-5" aria-hidden="true" />
            </div>
            <h2 className="mt-4 font-display text-[22px] font-semibold text-[var(--text-primary)]">
              {COPY.portal.reportForm.authRequiredTitle}
            </h2>
            <p className="mt-2 text-[14px] leading-relaxed text-[var(--text-secondary)]">
              {COPY.portal.reportForm.authRequiredBody}
            </p>
            <div className="mt-5 flex flex-wrap items-center gap-3">
              <Button
                variant="primary"
                size="md"
                onClick={() => openAuthModal("login")}
              >
                Masuk / Demo Quick-Login
              </Button>
              <Button
                variant="secondary"
                size="md"
                onClick={() => navigate("/katalog")}
              >
                Kembali ke Katalog
              </Button>
            </div>
          </div>
        </section>
      ) : (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
          {/* KOLOM KIRI: Form Transaksi Laporan */}
          <div className="space-y-5">
            <AnimatePresence mode="wait">
              {createdResult ? (
                <motion.section
                  key="report-success"
                  initial={{ opacity: 0, y: 8 }}
                  animate={{
                    opacity: 1,
                    y: 0,
                    transition: { duration: DURATION_OPERATE, ease: EASE_DECEL },
                  }}
                  className="rounded-[var(--radius-card)] border border-[var(--status-returned-border)] bg-[var(--bg-surface)] p-6 space-y-5"
                >
                  <div className="flex items-start gap-3">
                    <CheckCircle2
                      className="mt-0.5 h-6 w-6 shrink-0 text-[var(--status-returned)]"
                      aria-hidden="true"
                    />
                    <div>
                      <p className="font-mono-data text-[11px] font-semibold tracking-[0.07em] uppercase text-[var(--status-returned)]">
                        TRANSAKSI ACID COMMITTED · {createdResult.walTxId}
                      </p>
                      <h2 className="mt-1 font-display text-[22px] font-semibold text-[var(--text-primary)]">
                        Laporan &ldquo;{createdResult.item.namaBarang}&rdquo; Tersimpan
                      </h2>
                      <p className="mt-1 text-[13.5px] text-[var(--text-secondary)]">
                        Jawaban rahasia telah di-hash di server dan tidak dikirim
                        pada respons katalog publik. Jejak transaksi sudah tercatat
                        pada tabel <code className="font-mono-data">item_logs</code>.
                      </p>
                    </div>
                  </div>

                  {/* Tabel Ringkas LSN WAL yang Baru Ditulis */}
                  <div className="overflow-hidden rounded-[var(--radius-control)] border border-[var(--border-hairline)] bg-[var(--bg-canvas)]">
                    <div className="border-b border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-3.5 py-2 font-mono-data text-[10.5px] font-semibold tracking-[0.07em] uppercase text-[var(--text-muted)]">
                      Entri WAL Baru (Bab 4 · item_logs)
                    </div>
                    <div className="divide-y divide-[var(--border-hairline)]">
                      {createdResult.walLogs.map((log) => (
                        <div
                          key={log.id}
                          className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5 text-[12px]"
                        >
                          <div className="flex items-center gap-2">
                            <span className="font-mono-data font-semibold text-[var(--brand-accent-text)]">
                              LSN {formatLsnHex(log.lsn)}
                            </span>
                            <StatusLabel
                              status={log.opType}
                              appearance="framed"
                              showMarker={false}
                            />
                          </div>
                          <span className="text-[var(--text-secondary)]">
                            {log.catatan}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2.5 pt-1">
                    <Button
                      variant="primary"
                      size="md"
                      rightIcon={<ArrowRight className="h-4 w-4" />}
                      onClick={() =>
                        navigate(`/katalog/${createdResult.item.id}`)
                      }
                    >
                      Lihat Detail &amp; Suggested Matches
                    </Button>
                    <Button
                      variant="secondary"
                      size="md"
                      onClick={() => navigate("/lab/bab4")}
                    >
                      Periksa LSN di Lab Bab 4
                    </Button>
                    <Button variant="ghost" size="md" onClick={resetForm}>
                      Buat Laporan Lain
                    </Button>
                  </div>
                </motion.section>
              ) : (
                <motion.form
                  key="report-form"
                  initial={{ opacity: 0.95 }}
                  animate={{ opacity: 1 }}
                  onSubmit={handleSubmit}
                  noValidate
                  className="space-y-6 rounded-[var(--radius-card)] border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5 sm:p-6"
                >
                  {submitError && (
                    <InlineErrorBanner
                      title={COPY.states.error.validation.title}
                      message={submitError}
                      onDismiss={() => setSubmitError(null)}
                    />
                  )}

                  {/* 1. Jenis Laporan */}
                  <div className="space-y-2">
                    <span className="block text-[13px] font-semibold text-[var(--text-primary)]">
                      {COPY.portal.reportForm.fields.tipeLabel}
                    </span>
                    <SegmentedTabs<ItemType>
                      layoutId="report-item-type"
                      ariaLabel="Pilih jenis laporan barang"
                      value={tipe}
                      onChange={setTipe}
                      options={[
                        {
                          value: "TEMUAN",
                          label: COPY.portal.reportForm.fields.tipeFound,
                        },
                        {
                          value: "HILANG",
                          label: COPY.portal.reportForm.fields.tipeLost,
                        },
                      ]}
                    />
                  </div>

                  {/* 2. Identitas & Lokasi Barang */}
                  <div className="space-y-4 border-t border-[var(--border-hairline)] pt-5">
                    <div>
                      <label
                        htmlFor="report-nama"
                        className="mb-1 block text-[13px] font-medium text-[var(--text-primary)]"
                      >
                        {COPY.portal.reportForm.fields.namaBarangLabel}{" "}
                        <span className="text-[var(--status-lost)]">*</span>
                      </label>
                      <input
                        id="report-nama"
                        type="text"
                        required
                        value={namaBarang}
                        onChange={(e) => {
                          setNamaBarang(e.target.value);
                          setFieldErrors((p) => ({ ...p, namaBarang: "" }));
                        }}
                        placeholder={
                          COPY.portal.reportForm.fields.namaBarangPlaceholder
                        }
                        aria-invalid={Boolean(fieldErrors.namaBarang)}
                        className="h-10 w-full rounded-[var(--radius-control)] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 text-[13.5px] text-[var(--text-primary)] focus:border-[var(--brand-primary)] focus:outline-none"
                      />
                      {fieldErrors.namaBarang && (
                        <p className="mt-1 text-[12px] text-[var(--status-lost)]">
                          {fieldErrors.namaBarang}
                        </p>
                      )}
                    </div>

                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                      <div>
                        <label
                          htmlFor="report-kategori"
                          className="mb-1 block text-[13px] font-medium text-[var(--text-primary)]"
                        >
                          {COPY.portal.reportForm.fields.kategoriLabel}
                        </label>
                        <select
                          id="report-kategori"
                          value={kategori}
                          onChange={(e) => {
                            setKategori(e.target.value as ItemCategory);
                            setAttrValues({});
                          }}
                          className="h-10 w-full rounded-[var(--radius-control)] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 text-[13.5px] text-[var(--text-primary)] focus:border-[var(--brand-primary)] focus:outline-none cursor-pointer"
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
                          htmlFor="report-location"
                          className="mb-1 block text-[13px] font-medium text-[var(--text-primary)]"
                        >
                          {COPY.portal.reportForm.fields.locationLabel}
                        </label>
                        <select
                          id="report-location"
                          value={locationId}
                          onChange={(e) => setLocationId(Number(e.target.value))}
                          className="h-10 w-full rounded-[var(--radius-control)] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 text-[13.5px] text-[var(--text-primary)] focus:border-[var(--brand-primary)] focus:outline-none cursor-pointer"
                        >
                          {locations.map((loc) => (
                            <option key={loc.id} value={loc.id}>
                              {loc.kodeGedung} · {loc.namaGedung}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div>
                        <label
                          htmlFor="report-time"
                          className="mb-1 block text-[13px] font-medium text-[var(--text-primary)]"
                        >
                          {COPY.portal.reportForm.fields.waktuKejadianLabel}
                        </label>
                        <input
                          id="report-time"
                          type="datetime-local"
                          value={waktuKejadian}
                          onChange={(e) => setWaktuKejadian(e.target.value)}
                          className="h-10 w-full rounded-[var(--radius-control)] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 font-mono-data text-[12.5px] text-[var(--text-primary)] focus:border-[var(--brand-primary)] focus:outline-none"
                        />
                      </div>
                    </div>

                    <div>
                      <label
                        htmlFor="report-desc"
                        className="mb-1 block text-[13px] font-medium text-[var(--text-primary)]"
                      >
                        {COPY.portal.reportForm.fields.deskripsiPublikLabel}{" "}
                        <span className="text-[var(--status-lost)]">*</span>
                      </label>
                      <textarea
                        id="report-desc"
                        rows={3}
                        required
                        value={deskripsiPublik}
                        onChange={(e) => {
                          setDeskripsiPublik(e.target.value);
                          setFieldErrors((p) => ({ ...p, deskripsiPublik: "" }));
                        }}
                        placeholder={
                          COPY.portal.reportForm.fields.deskripsiPublikPlaceholder
                        }
                        aria-invalid={Boolean(fieldErrors.deskripsiPublik)}
                        className="w-full rounded-[var(--radius-control)] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-2 text-[13.5px] text-[var(--text-primary)] focus:border-[var(--brand-primary)] focus:outline-none"
                      />
                      <p className="mt-1 text-[12px] text-[var(--text-muted)]">
                        {COPY.portal.reportForm.fields.deskripsiPublikHint}
                      </p>
                      {fieldErrors.deskripsiPublik && (
                        <p className="mt-1 text-[12px] text-[var(--status-lost)]">
                          {fieldErrors.deskripsiPublik}
                        </p>
                      )}
                    </div>
                  </div>

                  {/* 3. Atribut Khusus Dinamis (JSONB untuk GIN Index Bab 5-7 & OODB Bab 12) */}
                  <div className="space-y-3 border-t border-[var(--border-hairline)] pt-5">
                    <div>
                      <p className="text-[13px] font-semibold text-[var(--text-primary)]">
                        {COPY.portal.reportForm.fields.atributKhususLabel} —{" "}
                        <span className="font-mono-data text-[12px] text-[var(--brand-primary)]">
                          {kategori}
                        </span>
                      </p>
                      <p className="mt-0.5 text-[12px] text-[var(--text-muted)]">
                        {COPY.portal.reportForm.fields.atributKhususHint}
                      </p>
                    </div>

                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                      {activeAttrFields.map((field) => (
                        <div key={field.key}>
                          <label
                            htmlFor={`attr-${field.key}`}
                            className="mb-1 block font-mono-data text-[11px] text-[var(--text-secondary)]"
                          >
                            {field.label}
                          </label>
                          <input
                            id={`attr-${field.key}`}
                            type="text"
                            value={attrValues[field.key] ?? ""}
                            onChange={(e) =>
                              setAttrValues((prev) => ({
                                ...prev,
                                [field.key]: e.target.value,
                              }))
                            }
                            placeholder={field.placeholder}
                            className="h-9 w-full rounded-[var(--radius-control)] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-2.5 text-[13px] text-[var(--text-primary)] focus:border-[var(--brand-primary)] focus:outline-none"
                          />
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* 4. Foto Spesimen / URL Foto Opsional */}
                  <div className="space-y-2.5 border-t border-[var(--border-hairline)] pt-5">
                    <label
                      htmlFor="report-foto"
                      className="block text-[13px] font-medium text-[var(--text-primary)]"
                    >
                      {COPY.portal.reportForm.fields.fotoUrlLabel}
                    </label>
                    <input
                      id="report-foto"
                      type="text"
                      value={fotoUrl}
                      onChange={(e) => setFotoUrl(e.target.value)}
                      placeholder={COPY.portal.reportForm.fields.fotoUrlPlaceholder}
                      className="h-10 w-full rounded-[var(--radius-control)] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 font-mono-data text-[12.5px] text-[var(--text-primary)] focus:border-[var(--brand-primary)] focus:outline-none"
                    />
                    <div className="flex flex-wrap items-center gap-2 pt-0.5">
                      <span className="text-[11.5px] text-[var(--text-muted)]">
                        Pilih foto spesimen demo:
                      </span>
                      {SPECIMEN_PHOTOS.map((sample) => (
                        <button
                          key={sample.url}
                          type="button"
                          onClick={() => setFotoUrl(sample.url)}
                          className={[
                            "rounded-[4px] border px-2 py-1 text-[11.5px] font-medium transition-colors cursor-pointer",
                            fotoUrl === sample.url
                              ? "border-[var(--brand-primary)] bg-[var(--brand-primary-soft)] text-[var(--brand-primary)]"
                              : "border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--text-secondary)] hover:border-[var(--border-strong)]",
                          ].join(" ")}
                        >
                          {sample.label}
                        </button>
                      ))}
                      {fotoUrl && (
                        <button
                          type="button"
                          onClick={() => setFotoUrl("")}
                          className="text-[11.5px] text-[var(--text-muted)] underline hover:text-[var(--text-primary)] cursor-pointer"
                        >
                          Kosongkan
                        </button>
                      )}
                    </div>
                  </div>

                  {/* 5. Blok Privasi Verifikasi Rahasia (UU PDP No. 27/2022) */}
                  <div className="space-y-4 rounded-[var(--radius-card)] border border-[var(--border-strong)] bg-[var(--bg-subtle)] p-4 sm:p-5">
                    <div className="flex items-start gap-2.5">
                      <Lock
                        className="mt-0.5 h-4 w-4 shrink-0 text-[var(--brand-primary)]"
                        aria-hidden="true"
                      />
                      <div>
                        <h2 className="text-[13.5px] font-semibold text-[var(--text-primary)]">
                          {COPY.portal.reportForm.privacyNotice.title}
                        </h2>
                        <p className="mt-1 text-[12.5px] leading-relaxed text-[var(--text-secondary)]">
                          {COPY.portal.reportForm.privacyNotice.body}
                        </p>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                      <div>
                        <label
                          htmlFor="report-question"
                          className="mb-1 block text-[12.5px] font-medium text-[var(--text-primary)]"
                        >
                          {
                            COPY.portal.reportForm.fields
                              .pertanyaanVerifikasiLabel
                          }{" "}
                          <span className="text-[var(--status-lost)]">*</span>
                        </label>
                        <input
                          id="report-question"
                          type="text"
                          required
                          value={pertanyaanVerifikasi}
                          onChange={(e) => {
                            setPertanyaanVerifikasi(e.target.value);
                            setFieldErrors((p) => ({
                              ...p,
                              pertanyaanVerifikasi: "",
                            }));
                          }}
                          placeholder={
                            COPY.portal.reportForm.fields
                              .pertanyaanVerifikasiPlaceholder
                          }
                          aria-invalid={Boolean(
                            fieldErrors.pertanyaanVerifikasi,
                          )}
                          className="h-10 w-full rounded-[var(--radius-control)] border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 text-[13px] text-[var(--text-primary)] focus:border-[var(--brand-primary)] focus:outline-none"
                        />
                        {fieldErrors.pertanyaanVerifikasi && (
                          <p className="mt-1 text-[12px] text-[var(--status-lost)]">
                            {fieldErrors.pertanyaanVerifikasi}
                          </p>
                        )}
                      </div>

                      <div>
                        <label
                          htmlFor="report-secret"
                          className="mb-1 block text-[12.5px] font-medium text-[var(--text-primary)]"
                        >
                          {COPY.portal.reportForm.fields.jawabanRahasiaLabel}{" "}
                          <span className="text-[var(--status-lost)]">*</span>
                        </label>
                        <div className="relative">
                          <input
                            id="report-secret"
                            type={showSecret ? "text" : "password"}
                            required
                            value={jawabanRahasia}
                            onChange={(e) => {
                              setJawabanRahasia(e.target.value);
                              setFieldErrors((p) => ({
                                ...p,
                                jawabanRahasia: "",
                              }));
                            }}
                            placeholder={
                              COPY.portal.reportForm.fields
                                .jawabanRahasiaPlaceholder
                            }
                            aria-invalid={Boolean(fieldErrors.jawabanRahasia)}
                            className="h-10 w-full rounded-[var(--radius-control)] border border-[var(--border-hairline)] bg-[var(--bg-surface)] pr-10 pl-3 text-[13px] text-[var(--text-primary)] focus:border-[var(--brand-primary)] focus:outline-none"
                          />
                          <button
                            type="button"
                            onClick={() => setShowSecret((prev) => !prev)}
                            aria-label={
                              showSecret
                                ? "Sembunyikan jawaban rahasia"
                                : "Tampilkan jawaban rahasia"
                            }
                            className="absolute top-1/2 right-2.5 -translate-y-1/2 rounded-[4px] p-1 text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
                          >
                            {showSecret ? (
                              <EyeOff className="h-4 w-4" />
                            ) : (
                              <Eye className="h-4 w-4" />
                            )}
                          </button>
                        </div>
                        {fieldErrors.jawabanRahasia && (
                          <p className="mt-1 text-[12px] text-[var(--status-lost)]">
                            {fieldErrors.jawabanRahasia}
                          </p>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Aksi Submit */}
                  <div className="flex flex-wrap items-center justify-end gap-2.5 border-t border-[var(--border-hairline)] pt-4">
                    <Button
                      type="button"
                      variant="secondary"
                      onClick={() => navigate("/katalog")}
                    >
                      {COPY.portal.reportForm.cancelLabel}
                    </Button>
                    <Button
                      type="submit"
                      variant="primary"
                      loading={submitting}
                      loadingText={COPY.portal.reportForm.submittingLabel}
                      leftIcon={<ShieldCheck className="h-4 w-4" />}
                    >
                      {COPY.portal.reportForm.submitLabel}
                    </Button>
                  </div>
                </motion.form>
              )}
            </AnimatePresence>
          </div>

          {/* KOLOM KANAN: Pratinjau Kartu Katalog & Penjelasan Transaksi ACID */}
          <aside className="space-y-4">
            <div className="rounded-[var(--radius-card)] border border-[var(--border-hairline)] bg-[var(--bg-surface)] overflow-hidden">
              <div className="border-b border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-4 py-2.5 font-mono-data text-[10.5px] font-semibold tracking-[0.07em] uppercase text-[var(--text-muted)]">
                Pratinjau Kartu Publik
              </div>

              <ItemPhotoPlate
                src={fotoUrl || null}
                alt={namaBarang || "Pratinjau barang"}
                category={kategori}
                buildingCode={selectedLocation?.kodeGedung}
                framed={false}
              />

              <div className="p-4">
                <div className="flex items-center gap-1.5 font-mono-data text-[11px] text-[var(--text-muted)]">
                  <StatusLabel status={tipe} showMarker={false} />
                  <span aria-hidden="true">·</span>
                  <span>{selectedLocation?.kodeGedung ?? "UPNVJT"}</span>
                  <span aria-hidden="true">·</span>
                  <span>baru saja</span>
                </div>
                <p className="mt-2 font-body text-[15px] font-semibold text-[var(--text-primary)]">
                  {namaBarang.trim() || "Nama barang akan tampil di sini"}
                </p>
                <p className="mt-1 text-[12.5px] text-[var(--text-secondary)]">
                  {kategori} · {selectedLocation?.namaGedung ?? "Gedung UPNVJT"}
                </p>
                <p className="mt-2 line-clamp-3 text-[12.5px] leading-relaxed text-[var(--text-muted)]">
                  {deskripsiPublik.trim() ||
                    "Deskripsi publik yang aman dibaca mahasiswa tampil di bagian ini."}
                </p>
                <div className="mt-3.5 border-t border-[var(--border-hairline)] pt-2.5 text-[11.5px] text-[var(--text-muted)]">
                  Pelapor: <strong className="text-[var(--text-primary)]">{user.nama}</strong>
                </div>
              </div>
            </div>

            <div className="rounded-[var(--radius-card)] border border-[var(--border-hairline)] bg-[var(--bg-subtle)] p-4 text-[12.5px] leading-relaxed text-[var(--text-secondary)]">
              <p className="font-mono-data text-[10.5px] font-semibold tracking-[0.07em] uppercase text-[var(--text-primary)]">
                Alur Transaksi PostgreSQL
              </p>
              <ol className="mt-2 space-y-1.5 font-mono-data text-[11.5px]">
                <li>1. BEGIN TRANSACTION</li>
                <li>2. SHA-256 + salt jawaban rahasia</li>
                <li>3. INSERT INTO items (atribut_khusus JSONB)</li>
                <li>4. INSERT INTO item_logs (BEGIN, UPDATE, COMMIT)</li>
                <li>5. COMMIT &amp; perbarui indeks B-Tree / GIN</li>
              </ol>
              <Link
                to="/lab/bab4"
                className="mt-3 inline-flex items-center gap-1 font-body text-[12.5px] font-semibold text-[var(--brand-primary)] hover:underline"
              >
                <span>Buka Lab Bab 4 (WAL)</span>
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            </div>
          </aside>
        </div>
      )}
    </div>
  );
}
