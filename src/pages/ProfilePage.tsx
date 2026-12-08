import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  ArrowRight,
  Check,
  Lock,
  LogOut,
  Save,
  ShieldCheck,
  User as UserIcon,
} from "lucide-react";
import {
  UPNVJT_FACULTIES,
  type Claim,
  type ItemPublic,
  type UserGender,
} from "../../shared/types";
import { useAuth } from "../context/AuthContext";
import {
  api,
  formatDateOnlyId,
  formatRelativeTimeId,
  getInitials,
} from "../lib/api";
import { Button } from "../components/ui/Button";
import {
  EmptyState,
  InlineErrorBanner,
  SkeletonRows,
  useToast,
} from "../components/ui/FeedbackStates";
import { ItemPhotoPlate } from "../components/ui/ItemPhotoPlate";
import { SegmentedTabs } from "../components/ui/SegmentedTabs";
import { StatusLabel } from "../components/ui/StatusLabel";

type ProfileTab = "items" | "claims" | "privacy";

const PRIVACY_PREF_KEY = "findit_upnvjt_notif_prefs";

interface NotifPrefs {
  matchAlerts: boolean;
  claimUpdates: boolean;
  handoverReminders: boolean;
}

function readNotifPrefs(): NotifPrefs {
  try {
    const raw = window.localStorage.getItem(PRIVACY_PREF_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<NotifPrefs>;
      return {
        matchAlerts: parsed.matchAlerts ?? true,
        claimUpdates: parsed.claimUpdates ?? true,
        handoverReminders: parsed.handoverReminders ?? true,
      };
    }
  } catch {
    // Abaikan
  }
  return { matchAlerts: true, claimUpdates: true, handoverReminders: true };
}

export default function ProfilePage() {
  const navigate = useNavigate();
  const toast = useToast();
  const { user, loading: authLoading, demoAuthEnabled, loginWithDemo, updateProfile, logout } =
    useAuth();

  const [activeTab, setActiveTab] = useState<ProfileTab>("items");
  const [myItems, setMyItems] = useState<ItemPublic[]>([]);
  const [myClaims, setMyClaims] = useState<Claim[]>([]);
  const [itemsLimit, setItemsLimit] = useState(5);
  const [claimsLimit, setClaimsLimit] = useState(5);
  const [dataLoading, setDataLoading] = useState(false);
  const [dataError, setDataError] = useState<string | null>(null);

  // Edit profil inline
  const [editing, setEditing] = useState(false);
  const [nama, setNama] = useState("");
  const [npmNim, setNpmNim] = useState("");
  const [fakultas, setFakultas] = useState<string>(UPNVJT_FACULTIES[0]);
  const [jenisKelamin, setJenisKelamin] = useState<UserGender>("PEREMPUAN");
  const [noWa, setNoWa] = useState("");
  const [savingProfile, setSavingProfile] = useState(false);
  const [profileError, setProfileError] = useState<string | null>(null);

  // Preferensi notifikasi lokal
  const [prefs, setPrefs] = useState<NotifPrefs>(() => readNotifPrefs());

  useEffect(() => {
    if (!user) return;
    setNama(user.nama);
    setNpmNim(user.npmNim);
    setFakultas(user.fakultas);
    setJenisKelamin(user.jenisKelamin ?? "PEREMPUAN");
    setNoWa(user.noWa ?? "");
  }, [user]);

  const loadMyData = useCallback(async () => {
    if (!user) return;
    setDataLoading(true);
    setDataError(null);
    try {
      const [itemsRes, claimsRes] = await Promise.all([
        api.getItems({ mine: true, limit: 100 }),
        api.getClaims({ mine: true }),
      ]);
      setMyItems(itemsRes.items);
      setMyClaims(claimsRes.claims);
    } catch (err) {
      setDataError(
        err instanceof Error
          ? err.message
          : "Gagal memuat riwayat laporan dan klaim akun Anda.",
      );
    } finally {
      setDataLoading(false);
    }
  }, [user]);

  useEffect(() => {
    if (user) {
      void loadMyData();
    }
  }, [user, loadMyData]);

  const stats = useMemo(() => {
    const hilang = myItems.filter((i) => i.tipe === "HILANG").length;
    const temuan = myItems.filter((i) => i.tipe === "TEMUAN").length;
    const returnedItems = myItems.filter((i) => i.status === "RETURNED").length;
    const approvedClaims = myClaims.filter(
      (c) => c.statusKlaim === "APPROVED",
    ).length;
    const pendingClaims = myClaims.filter(
      (c) => c.statusKlaim === "PENDING",
    ).length;
    return {
      totalItems: myItems.length,
      hilang,
      temuan,
      returnedCount: Math.max(returnedItems, approvedClaims),
      totalClaims: myClaims.length,
      approvedClaims,
      pendingClaims,
    };
  }, [myItems, myClaims]);

  const handleSaveProfile = async (e: FormEvent) => {
    e.preventDefault();
    setProfileError(null);
    setSavingProfile(true);
    try {
      await updateProfile({
        nama: nama.trim(),
        npmNim: npmNim.trim(),
        fakultas,
        jenisKelamin,
        noWa: noWa.trim() || null,
      });
      setEditing(false);
    } catch (err) {
      setProfileError(
        err instanceof Error ? err.message : "Gagal menyimpan perubahan profil.",
      );
    } finally {
      setSavingProfile(false);
    }
  };

  const togglePref = (key: keyof NotifPrefs) => {
    setPrefs((prev) => {
      const next = { ...prev, [key]: !prev[key] };
      try {
        window.localStorage.setItem(PRIVACY_PREF_KEY, JSON.stringify(next));
      } catch {
        // Abaikan
      }
      toast.info("Preferensi disimpan", "Pengaturan notifikasi akun diperbarui.");
      return next;
    });
  };

  if (authLoading) {
    return (
      <div className="mx-auto max-w-[1440px] px-4 py-10 sm:px-6 lg:px-10">
        <SkeletonRows rows={4} columns={3} label="Memuat profil pengguna..." />
      </div>
    );
  }

  if (!user) {
    return (
      <div className="mx-auto max-w-[780px] px-4 py-14 sm:px-6">
        <EmptyState
          icon={<UserIcon className="h-5 w-5" />}
          title="Masuk untuk Melihat Profil Pengguna"
          description="Pantau riwayat laporan barang hilang/temuan Anda, status pengajuan klaim, serta kelola kontak WhatsApp yang terlindungi UU PDP."
          actionLabel="Masuk ke Akun FindIt"
          onAction={() => navigate("/login?next=/profil")}
          secondaryActionLabel="Buat Akun Civitas"
          onSecondaryAction={() => navigate("/register")}
        />
        {demoAuthEnabled && (
          <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
            <Button
              variant="secondary"
              size="sm"
              onClick={() => void loginWithDemo("MAHASISWA")}
            >
              Masuk Cepat sebagai Nadia (Mahasiswa)
            </Button>
            <Button
              variant="secondary"
              size="sm"
              onClick={() => void loginWithDemo("PETUGAS")}
            >
              Masuk Cepat sebagai Petugas Kampus
            </Button>
          </div>
        )}
      </div>
    );
  }

  const roleBadge =
    user.role === "PETUGAS"
      ? "Petugas Kampus · Terverifikasi"
      : user.role === "ADMIN"
        ? "Admin Layanan · Terverifikasi"
        : "Mahasiswa Aktif · Terverifikasi";

  const genderLabel =
    user.jenisKelamin === "PEREMPUAN"
      ? "Perempuan"
      : user.jenisKelamin === "LAKI_LAKI"
        ? "Laki-laki"
        : "Belum diatur";

  return (
    <div className="mx-auto max-w-[1440px] px-4 py-9 sm:px-6 lg:px-10 lg:py-11">
      <h1 className="font-display text-[30px] font-bold tracking-[-0.025em] text-[var(--text-primary)] sm:text-[34px]">
        Profil Pengguna
      </h1>

      <div className="mt-6 grid grid-cols-1 gap-7 lg:grid-cols-12 lg:items-start">
        {/* Kartu Identitas Kiri */}
        <aside className="overflow-hidden rounded-[var(--radius-card)] border border-[var(--border-hairline)] bg-[var(--bg-surface)] shadow-[var(--shadow-card)] lg:col-span-4">
          <div className="h-[92px] bg-[var(--bg-ink-slab)]" />

          <div className="px-6 pb-6">
            <div className="-mt-10 inline-flex h-[74px] w-[74px] items-center justify-center rounded-[var(--radius-card)] border-4 border-[var(--bg-surface)] bg-[var(--bg-ink-slab)] font-display text-[24px] font-bold text-[var(--brand-accent-bright)] shadow-[var(--shadow-subtle)]">
              {getInitials(user.nama)}
            </div>

            <h2 className="mt-3 font-display text-[21px] font-bold text-[var(--text-primary)]">
              {user.nama}
            </h2>

            <div className="mt-1.5 inline-flex items-center gap-1.5 rounded-[6px] bg-[var(--status-returned-bg)] px-2.5 py-1 text-[12px] font-semibold text-[var(--status-returned)]">
              <span className="h-2 w-2 rounded-full bg-current" aria-hidden="true" />
              <span>{roleBadge}</span>
            </div>

            {editing ? (
              <form
                onSubmit={handleSaveProfile}
                className="mt-5 space-y-3.5 border-t border-[var(--border-hairline)] pt-5"
              >
                {profileError && (
                  <InlineErrorBanner
                    title="Gagal menyimpan"
                    message={profileError}
                    onDismiss={() => setProfileError(null)}
                  />
                )}

                <div>
                  <label className="block text-[12px] font-semibold text-[var(--text-secondary)]">
                    Nama Lengkap
                  </label>
                  <input
                    type="text"
                    required
                    value={nama}
                    onChange={(e) => setNama(e.target.value)}
                    className="mt-1 h-10 w-full rounded-[var(--radius-control)] border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 text-[13.5px] text-[var(--text-primary)]"
                  />
                </div>

                <div>
                  <label className="block text-[12px] font-semibold text-[var(--text-secondary)]">
                    NPM / NIM / NIP
                  </label>
                  <input
                    type="text"
                    required
                    value={npmNim}
                    onChange={(e) => setNpmNim(e.target.value)}
                    className="mt-1 h-10 w-full rounded-[var(--radius-control)] border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-3 text-[13.5px] tabular-nums text-[var(--text-primary)]"
                  />
                </div>

                <div>
                  <label className="block text-[12px] font-semibold text-[var(--text-secondary)]">
                    Fakultas / Unit
                  </label>
                  <select
                    value={fakultas}
                    onChange={(e) => setFakultas(e.target.value)}
                    className="mt-1 h-10 w-full rounded-[var(--radius-control)] border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-3 text-[13.5px] text-[var(--text-primary)]"
                  >
                    {UPNVJT_FACULTIES.map((fac) => (
                      <option key={fac} value={fac}>
                        {fac}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-[12px] font-semibold text-[var(--text-secondary)]">
                    Jenis Kelamin
                  </label>
                  <select
                    value={jenisKelamin}
                    onChange={(e) => setJenisKelamin(e.target.value as UserGender)}
                    className="mt-1 h-10 w-full rounded-[var(--radius-control)] border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-3 text-[13.5px] text-[var(--text-primary)]"
                  >
                    <option value="PEREMPUAN">Perempuan</option>
                    <option value="LAKI_LAKI">Laki-laki</option>
                  </select>
                </div>

                <div>
                  <label className="block text-[12px] font-semibold text-[var(--text-secondary)]">
                    WhatsApp (Privat)
                  </label>
                  <input
                    type="tel"
                    value={noWa}
                    onChange={(e) => setNoWa(e.target.value)}
                    placeholder="+62 812-3490-8812"
                    className="mt-1 h-10 w-full rounded-[var(--radius-control)] border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-3 text-[13.5px] tabular-nums text-[var(--text-primary)]"
                  />
                </div>

                <div className="flex items-center gap-2 pt-2">
                  <Button
                    type="submit"
                    variant="primary"
                    size="md"
                    fullWidth
                    loading={savingProfile}
                    leftIcon={<Save className="h-3.5 w-3.5" />}
                  >
                    Simpan Perubahan
                  </Button>
                  <Button
                    type="button"
                    variant="secondary"
                    size="md"
                    onClick={() => setEditing(false)}
                  >
                    Batal
                  </Button>
                </div>
              </form>
            ) : (
              <>
                <dl className="mt-5 space-y-3.5 border-t border-[var(--border-hairline)] pt-5 text-[13.5px]">
                  <div>
                    <dt className="text-[11.5px] text-[var(--text-muted)]">
                      NPM / NIM
                    </dt>
                    <dd className="mt-0.5 font-semibold tabular-nums text-[var(--text-primary)]">
                      {user.npmNim}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[11.5px] text-[var(--text-muted)]">
                      Fakultas / Unit
                    </dt>
                    <dd className="mt-0.5 font-semibold text-[var(--text-primary)]">
                      {user.fakultas}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[11.5px] text-[var(--text-muted)]">
                      Jenis Kelamin
                    </dt>
                    <dd className="mt-0.5 font-medium text-[var(--text-primary)]">
                      {genderLabel}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[11.5px] text-[var(--text-muted)]">
                      Email Kampus
                    </dt>
                    <dd className="mt-0.5 break-all font-medium text-[var(--text-primary)]">
                      {user.emailKampus}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[11.5px] text-[var(--text-muted)]">
                      WhatsApp (Privat)
                    </dt>
                    <dd className="mt-0.5 font-medium tabular-nums text-[var(--text-primary)]">
                      {user.noWa || "Belum ditambahkan"}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[11.5px] text-[var(--text-muted)]">
                      Terdaftar Sejak
                    </dt>
                    <dd className="mt-0.5 font-medium text-[var(--text-primary)]">
                      {formatDateOnlyId(user.createdAt)}
                    </dd>
                  </div>
                </dl>

                <div className="mt-6 space-y-2.5 border-t border-[var(--border-hairline)] pt-5">
                  {(user.role === "ADMIN" || user.role === "PETUGAS") && (
                    <Button
                      variant="accent"
                      size="md"
                      fullWidth
                      leftIcon={<ShieldCheck className="h-4 w-4" />}
                      rightIcon={<ArrowRight className="h-4 w-4" />}
                      onClick={() => navigate("/admin")}
                    >
                      Buka Dasbor Admin
                    </Button>
                  )}
                  <Button
                    variant="primary"
                    size="md"
                    fullWidth
                    onClick={() => setEditing(true)}
                  >
                    Edit Data Profil &amp; Kontak
                  </Button>
                  <Button
                    variant="secondary"
                    size="md"
                    fullWidth
                    leftIcon={<LogOut className="h-4 w-4" />}
                    onClick={async () => {
                      await logout();
                      navigate("/");
                    }}
                    className="border-[var(--status-lost-border)] text-[var(--status-lost)] hover:bg-[var(--status-lost-bg)]"
                  >
                    Keluar dari Akun FindIt
                  </Button>
                </div>
              </>
            )}
          </div>
        </aside>

        {/* Kolom Kanan: 3 Kartu Metrik + Panel Tab Aktivitas */}
        <div className="space-y-6 lg:col-span-8">
          {/* 3 Stat Cards */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div className="rounded-[var(--radius-card)] border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5 shadow-[var(--shadow-subtle)]">
              <p className="font-display text-[30px] font-bold leading-none tabular-nums text-[var(--text-primary)]">
                {String(stats.totalItems).padStart(2, "0")}
              </p>
              <p className="mt-2 text-[13.5px] font-semibold text-[var(--text-primary)]">
                Laporan Saya
              </p>
              <p className="mt-0.5 text-[12px] text-[var(--text-muted)]">
                {stats.hilang} Hilang · {stats.temuan} Temuan
              </p>
            </div>

            <div className="rounded-[var(--radius-card)] border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5 shadow-[var(--shadow-subtle)]">
              <p className="font-display text-[30px] font-bold leading-none tabular-nums text-[var(--brand-accent-text)]">
                {String(stats.totalClaims).padStart(2, "0")}
              </p>
              <p className="mt-2 text-[13.5px] font-semibold text-[var(--brand-accent-text)]">
                Pengajuan Klaim Saya
              </p>
              <p className="mt-0.5 text-[12px] text-[var(--text-muted)]">
                {stats.approvedClaims} Disetujui · {stats.pendingClaims} Menunggu
              </p>
            </div>

            <div className="rounded-[var(--radius-card)] bg-[var(--bg-ink-slab)] p-5 text-[var(--text-on-ink)] shadow-[var(--shadow-subtle)]">
              <p className="font-display text-[30px] font-bold leading-none tabular-nums text-[var(--brand-accent-bright)]">
                {String(stats.returnedCount).padStart(2, "0")}
              </p>
              <p className="mt-2 text-[13.5px] font-semibold text-[var(--text-on-ink)]">
                Barang Dikembalikan
              </p>
              <p className="mt-0.5 text-[12px] text-[var(--text-on-ink-muted)]">
                Serah terima tercatat selesai
              </p>
            </div>
          </div>

          {/* Panel Tab Aktivitas */}
          <div className="rounded-[var(--radius-card)] border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6 shadow-[var(--shadow-card)]">
            <SegmentedTabs<ProfileTab>
              variant="underline"
              layoutId="profile-activity-tabs"
              ariaLabel="Tab aktivitas profil"
              value={activeTab}
              onChange={setActiveTab}
              options={[
                { value: "items", label: "Laporan Saya", count: myItems.length },
                {
                  value: "claims",
                  label: "Riwayat Klaim Saya",
                  count: myClaims.length,
                },
                { value: "privacy", label: "Pengaturan Privasi & Notifikasi" },
              ]}
            />

            {dataError && (
              <div className="mt-5">
                <InlineErrorBanner
                  message={dataError}
                  onRetry={() => void loadMyData()}
                />
              </div>
            )}

            <div className="mt-5">
              {activeTab === "items" && (
                <>
                  {dataLoading ? (
                    <SkeletonRows rows={3} columns={3} />
                  ) : myItems.length === 0 ? (
                    <EmptyState
                      compact
                      title="Belum ada laporan yang Anda buat"
                      description="Laporkan barang yang hilang atau Anda temukan di sekitar kampus UPNVJT agar segera terindeks di katalog."
                      actionLabel="+ Buat Laporan Baru"
                      onAction={() => navigate("/lapor")}
                    />
                  ) : (
                    <div className="space-y-3.5">
                      {myItems.slice(0, itemsLimit).map((item) => {
                        const isReturned = item.status === "RETURNED";
                        const hasPending = (item.pendingClaimCount ?? 0) > 0;
                        return (
                          <div
                            key={item.id}
                            className="flex flex-col gap-4 rounded-[var(--radius-card)] border border-[var(--border-hairline)] bg-[var(--bg-subtle)]/55 p-4 sm:flex-row sm:items-center"
                          >
                            <div className="w-full shrink-0 sm:w-[136px]">
                              <ItemPhotoPlate
                                src={item.fotoUrl}
                                alt={item.namaBarang}
                                category={item.kategori}
                                buildingCode={item.location?.kodeGedung}
                                compact
                              />
                            </div>

                            <div className="min-w-0 flex-1">
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <div className="flex items-center gap-1.5 text-[11.5px] text-[var(--text-muted)]">
                                  <StatusLabel
                                    status={isReturned ? "DIKEMBALIKAN" : item.tipe}
                                  />
                                  <span>·</span>
                                  <span className="tabular-nums">
                                    {item.location?.kodeGedung} ·{" "}
                                    {formatRelativeTimeId(item.waktuKejadian)} · ID #
                                    {item.id}
                                  </span>
                                </div>

                                {hasPending && !isReturned && (
                                  <span className="rounded-[6px] bg-[var(--status-pending-bg)] px-2 py-0.5 text-[11px] font-bold text-[var(--status-pending)]">
                                    {item.pendingClaimCount} Klaim Masuk · Tinjau
                                  </span>
                                )}
                              </div>

                              <h3 className="mt-1.5 font-display text-[16.5px] font-bold text-[var(--text-primary)]">
                                {item.namaBarang}
                              </h3>
                              <p className="mt-1 text-[13px] text-[var(--text-secondary)]">
                                {item.kategori} ·{" "}
                                {item.location?.namaGedung.split("—")[0].trim()} ·{" "}
                                {isReturned
                                  ? "Serah terima selesai · Arsip ditutup"
                                  : "Verifikasi rahasia aktif"}
                              </p>
                            </div>

                            <div className="flex shrink-0 flex-col gap-2 sm:w-[175px]">
                              {isReturned ? (
                                <Link
                                  to={`/katalog/${item.id}`}
                                  className="inline-flex h-9 items-center justify-center gap-1.5 rounded-[var(--radius-control)] border border-[var(--status-returned-border)] bg-[var(--status-returned-bg)] px-3 text-[12.5px] font-bold text-[var(--status-returned)]"
                                >
                                  <Check className="h-3.5 w-3.5" aria-hidden="true" />
                                  <span>Serah Terima Selesai</span>
                                </Link>
                              ) : hasPending ? (
                                <Button
                                  variant="accent"
                                  size="sm"
                                  fullWidth
                                  rightIcon={<ArrowRight className="h-3.5 w-3.5" />}
                                  onClick={() => navigate("/klaim")}
                                >
                                  Tinjau Antrean Klaim
                                </Button>
                              ) : (
                                <Button
                                  variant="primary"
                                  size="sm"
                                  fullWidth
                                  rightIcon={<ArrowRight className="h-3.5 w-3.5" />}
                                  onClick={() => navigate(`/katalog/${item.id}`)}
                                >
                                  Lihat Detail &amp; Cocokan
                                </Button>
                              )}
                            </div>
                          </div>
                        );
                      })}
                      {myItems.length > itemsLimit && (
                        <div className="pt-1 text-center">
                          <Button
                            variant="secondary"
                            size="sm"
                            onClick={() => setItemsLimit((n) => n + 5)}
                          >
                            Tampilkan Lebih Banyak ({myItems.length - itemsLimit} tersisa)
                          </Button>
                        </div>
                      )}
                    </div>
                  )}
                </>
              )}

              {activeTab === "claims" && (
                <>
                  {dataLoading ? (
                    <SkeletonRows rows={3} columns={3} />
                  ) : myClaims.length === 0 ? (
                    <EmptyState
                      compact
                      title="Belum ada riwayat klaim"
                      description="Klaim yang Anda ajukan pada barang temuan atau klaim masuk atas laporan Anda akan muncul di sini."
                      actionLabel="Telusuri Katalog Barang"
                      onAction={() => navigate("/katalog")}
                    />
                  ) : (
                    <div className="space-y-3.5">
                      {myClaims.slice(0, claimsLimit).map((claim) => (
                        <div
                          key={claim.id}
                          className="flex flex-col gap-4 rounded-[var(--radius-card)] border border-[var(--border-hairline)] bg-[var(--bg-subtle)]/55 p-4 sm:flex-row sm:items-center"
                        >
                          <div className="w-full shrink-0 sm:w-[120px]">
                            <ItemPhotoPlate
                              src={claim.item?.fotoUrl}
                              alt={claim.item?.namaBarang ?? `Barang #${claim.itemId}`}
                              category={claim.item?.kategori}
                              buildingCode={claim.item?.location?.kodeGedung}
                              compact
                            />
                          </div>
                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <StatusLabel
                                status={claim.statusKlaim}
                                appearance="framed"
                              />
                              <span className="text-[12px] tabular-nums text-[var(--text-muted)]">
                                #CLM-{claim.id} ·{" "}
                                {formatRelativeTimeId(claim.createdAt)}
                              </span>
                            </div>
                            <h3 className="mt-1.5 font-display text-[16px] font-bold text-[var(--text-primary)]">
                              {claim.item?.namaBarang ?? `Barang #${claim.itemId}`}
                            </h3>
                            <p className="mt-1 line-clamp-2 text-[13px] text-[var(--text-secondary)]">
                              &ldquo;{claim.buktiKepemilikan}&rdquo;
                            </p>
                            {claim.statusKlaim === "APPROVED" && claim.claimantWa && (
                              <p className="mt-1.5 text-[12.5px] font-semibold tabular-nums text-[var(--status-returned)]">
                                Kontak serah terima terbuka: {claim.claimantWa}
                              </p>
                            )}
                          </div>
                          <div className="shrink-0">
                            <Button
                              variant="secondary"
                              size="sm"
                              onClick={() => navigate("/klaim")}
                            >
                              Buka Antrean →
                            </Button>
                          </div>
                        </div>
                      ))}
                      {myClaims.length > claimsLimit && (
                        <div className="pt-1 text-center">
                          <Button
                            variant="secondary"
                            size="sm"
                            onClick={() => setClaimsLimit((n) => n + 5)}
                          >
                            Tampilkan Lebih Banyak ({myClaims.length - claimsLimit} tersisa)
                          </Button>
                        </div>
                      )}
                    </div>
                  )}
                </>
              )}

              {activeTab === "privacy" && (
                <div className="space-y-4">
                  <div className="flex items-start gap-3 rounded-[var(--radius-card)] border border-[var(--status-returned-border)] bg-[var(--status-returned-bg)] p-4">
                    <ShieldCheck
                      className="mt-0.5 h-5 w-5 shrink-0 text-[var(--status-returned)]"
                      aria-hidden="true"
                    />
                    <div>
                      <p className="text-[14px] font-semibold text-[var(--text-primary)]">
                        Perlindungan Kontak Otomatis Aktif (UU PDP No. 27/2022)
                      </p>
                      <p className="mt-1 text-[13px] leading-relaxed text-[var(--text-secondary)]">
                        Nomor WhatsApp Anda ({user.noWa || "belum diisi"}) tidak
                        pernah ditampilkan di Katalog Publik. Kontak hanya
                        dibuka kepada pihak terkait setelah verifikasi klaim
                        disetujui.
                      </p>
                    </div>
                  </div>

                  <div className="divide-y divide-[var(--border-hairline)] rounded-[var(--radius-card)] border border-[var(--border-hairline)]">
                    {(
                      [
                        {
                          key: "matchAlerts" as const,
                          title: "Pemberitahuan Kecocokan Otomatis",
                          desc: "Tampilkan notifikasi saat laporan baru cocok dengan kategori dan gedung laporan Anda.",
                        },
                        {
                          key: "claimUpdates" as const,
                          title: "Pembaruan Status Verifikasi Klaim",
                          desc: "Terima kabar saat klaim masuk, disetujui, atau ditolak oleh pelapor/petugas.",
                        },
                        {
                          key: "handoverReminders" as const,
                          title: "Pengingat Serah Terima Pos Kampus",
                          desc: "Saran titik temu aman di Pos Layanan FIK, GKB, atau Perpustakaan Pusat.",
                        },
                      ] as const
                    ).map((row) => (
                      <div
                        key={row.key}
                        className="flex items-center justify-between gap-4 p-4"
                      >
                        <div>
                          <p className="text-[14px] font-semibold text-[var(--text-primary)]">
                            {row.title}
                          </p>
                          <p className="mt-0.5 text-[12.5px] text-[var(--text-secondary)]">
                            {row.desc}
                          </p>
                        </div>
                        <button
                          type="button"
                          role="switch"
                          aria-checked={prefs[row.key]}
                          onClick={() => togglePref(row.key)}
                          className={[
                            "relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors cursor-pointer",
                            prefs[row.key]
                              ? "bg-[var(--brand-primary)]"
                              : "bg-[var(--border-strong)]",
                          ].join(" ")}
                        >
                          <span
                            className={[
                              "inline-block h-4.5 w-4.5 rounded-full bg-white shadow transition-transform",
                              prefs[row.key] ? "translate-x-5.5" : "translate-x-1",
                            ].join(" ")}
                          />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            <p className="mt-5 flex items-center gap-1.5 border-t border-[var(--border-hairline)] pt-4 text-[12px] text-[var(--text-muted)]">
              <Lock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>
                Data kontak WhatsApp terlindungi otomatis (UU PDP No. 27/2022).
              </span>
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
