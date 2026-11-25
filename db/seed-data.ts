import type {
  ClaimStatus,
  ItemAttributes,
  ItemCategory,
  ItemStatus,
  ItemType,
  UrgencyLevel,
  UserRole,
  WalOpType,
} from "../shared/types";
import { hashSecretAnswer } from "./crypto";

export interface SeedUserInput {
  uid: string;
  nama: string;
  npmNim: string;
  emailKampus: string;
  noWa: string;
  fakultas: string;
  role: UserRole;
}

export interface SeedLocationInput {
  kodeGedung: string;
  namaGedung: string;
  fakultasZona: string;
}

export interface SeedCategoryInput {
  namaKategori: ItemCategory;
  tingkatUrgensi: UrgencyLevel;
}

export interface SeedItemInput {
  key: string;
  reporterUid: string;
  kodeGedung: string;
  tipe: ItemType;
  namaBarang: string;
  kategori: ItemCategory;
  deskripsiPublik: string;
  pertanyaanVerifikasi: string;
  jawabanRahasiaHash: string;
  atributKhusus: ItemAttributes;
  waktuKejadian: Date;
  fotoUrl: string | null;
  status: ItemStatus;
  createdAt: Date;
}

export interface SeedClaimInput {
  itemKey: string;
  claimantUid: string;
  buktiKepemilikan: string;
  jawabanVerifikasiUser: string;
  catatanPetugas: string | null;
  statusKlaim: ClaimStatus;
  createdAt: Date;
  resolvedAt: Date | null;
}

export interface SeedLogInput {
  lsn: number;
  txId: string;
  opType: WalOpType;
  itemKey: string | null;
  actorUid: string | null;
  statusSebelum: string | null;
  statusSesudah: string | null;
  catatan: string;
  createdAt: Date;
}

export const DEMO_USERS = {
  MAHASISWA_UID: "demo-mahasiswa-upnvjt",
  PETUGAS_UID: "demo-petugas-upnvjt",
} as const;

export const SEED_LOCATIONS: SeedLocationInput[] = [
  {
    kodeGedung: "FIK-01",
    namaGedung: "Gedung FIK — Rungkut Madya",
    fakultasZona: "Fakultas Ilmu Komputer",
  },
  {
    kodeGedung: "GKB-02",
    namaGedung: "Gedung Kuliah Bersama (GKB)",
    fakultasZona: "Zona Akademik Pusat",
  },
  {
    kodeGedung: "FT-03",
    namaGedung: "Gedung Fakultas Teknik",
    fakultasZona: "Fakultas Teknik",
  },
  {
    kodeGedung: "FEB-04",
    namaGedung: "Gedung Fakultas Ekonomi & Bisnis (FEB)",
    fakultasZona: "Fakultas Ekonomi & Bisnis",
  },
  {
    kodeGedung: "PERPUS-05",
    namaGedung: "Perpustakaan Pusat UPNVJT",
    fakultasZona: "Zona Akademik Pusat",
  },
  {
    kodeGedung: "FISIP-06",
    namaGedung: "Gedung Fakultas Ilmu Sosial & Politik (FISIP)",
    fakultasZona: "Fakultas Ilmu Sosial & Politik",
  },
  {
    kodeGedung: "KANTIN-07",
    namaGedung: "Kantin Pujasera Kampus",
    fakultasZona: "Zona Layanan Kampus",
  },
  {
    kodeGedung: "PARKIR-08",
    namaGedung: "Parkiran Timur Fakultas Teknik",
    fakultasZona: "Fakultas Teknik",
  },
  {
    kodeGedung: "MASJID-09",
    namaGedung: "Masjid Istiqomah UPNVJT",
    fakultasZona: "Zona Layanan Kampus",
  },
];

export const SEED_CATEGORIES: SeedCategoryInput[] = [
  { namaKategori: "Dokumen/KTM", tingkatUrgensi: "TINGGI" },
  { namaKategori: "Elektronik", tingkatUrgensi: "TINGGI" },
  { namaKategori: "Dompet/Tas", tingkatUrgensi: "TINGGI" },
  { namaKategori: "Kunci", tingkatUrgensi: "SEDANG" },
  { namaKategori: "Aksesoris", tingkatUrgensi: "RENDAH" },
  { namaKategori: "Buku/ATK", tingkatUrgensi: "RENDAH" },
];

export const SEED_USERS: SeedUserInput[] = [
  {
    uid: DEMO_USERS.MAHASISWA_UID,
    nama: "Dimas Pratama Putra",
    npmNim: "23081010042",
    emailKampus: "dimas.pratama@student.upnjatim.ac.id",
    noWa: "081234567801",
    fakultas: "Fakultas Ilmu Komputer",
    role: "MAHASISWA",
  },
  {
    uid: DEMO_USERS.PETUGAS_UID,
    nama: "Budi Santoso, S.Kom.",
    npmNim: "198704152015041002",
    emailKampus: "budi.santoso@upnjatim.ac.id",
    noWa: "081234567800",
    fakultas: "Biro Kemahasiswaan & Keamanan Kampus",
    role: "PETUGAS",
  },
  {
    uid: "seed-mhs-nadia",
    nama: "Nadia Kusuma Wardani",
    npmNim: "23081010089",
    emailKampus: "nadia.wardani@student.upnjatim.ac.id",
    noWa: "081234567802",
    fakultas: "Fakultas Ilmu Komputer",
    role: "MAHASISWA",
  },
  {
    uid: "seed-mhs-raka",
    nama: "Raka Mahendra Wijaya",
    npmNim: "22032010114",
    emailKampus: "raka.wijaya@student.upnjatim.ac.id",
    noWa: "081234567803",
    fakultas: "Fakultas Teknik",
    role: "MAHASISWA",
  },
  {
    uid: "seed-mhs-aisyah",
    nama: "Siti Aisyah Rahmawati",
    npmNim: "23012010055",
    emailKampus: "aisyah.rahmawati@student.upnjatim.ac.id",
    noWa: "081234567804",
    fakultas: "Fakultas Ekonomi & Bisnis",
    role: "MAHASISWA",
  },
  {
    uid: "seed-mhs-fajar",
    nama: "Fajar Nugroho",
    npmNim: "22041010073",
    emailKampus: "fajar.nugroho@student.upnjatim.ac.id",
    noWa: "081234567805",
    fakultas: "Fakultas Ilmu Sosial & Politik",
    role: "MAHASISWA",
  },
  {
    uid: "seed-mhs-putri",
    nama: "Putri Wulandari",
    npmNim: "24081010019",
    emailKampus: "putri.wulandari@student.upnjatim.ac.id",
    noWa: "081234567806",
    fakultas: "Fakultas Ilmu Komputer",
    role: "MAHASISWA",
  },
  {
    uid: "seed-admin-if221114",
    nama: "Koordinator Lab IF221114",
    npmNim: "198105102006042001",
    emailKampus: "lab.basdatlan@upnjatim.ac.id",
    noWa: "081234567899",
    fakultas: "Fakultas Ilmu Komputer",
    role: "ADMIN",
  },
];

const INDONESIAN_MONTHS = [
  "Januari",
  "Februari",
  "Maret",
  "April",
  "Mei",
  "Juni",
  "Juli",
  "Agustus",
  "September",
  "Oktober",
  "November",
  "Desember",
] as const;

export function buildDimWaktuFromDate(d: Date) {
  const year = d.getUTCFullYear();
  const month = d.getUTCMonth() + 1;
  const day = d.getUTCDate();
  const dateKey = year * 10000 + month * 100 + day;
  const tanggal = `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
  const kuartal = `Q${Math.ceil(month / 3)}`;
  const namaBulan = INDONESIAN_MONTHS[month - 1];

  // Semester Akademik UPNVJT: Ganjil (Agustus–Januari), Genap (Februari–Juli)
  let semesterAkademik: string;
  if (month >= 8) {
    semesterAkademik = `Ganjil ${year}/${year + 1}`;
  } else if (month === 1) {
    semesterAkademik = `Ganjil ${year - 1}/${year}`;
  } else {
    semesterAkademik = `Genap ${year - 1}/${year}`;
  }

  return {
    dateKey,
    tanggal,
    bulan: month,
    namaBulan,
    kuartal,
    tahun: year,
    semesterAkademik,
  };
}

// PRNG deterministik Mulberry32 agar dataset ~160 baris konsisten lintas restart & seed
function createRng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

interface ItemTemplate {
  kategori: ItemCategory;
  namaList: string[];
  deskripsiPrefix: string;
  pertanyaan: string;
  jawabanList: string[];
  buildAttrs: (idx: number, warna: string) => ItemAttributes;
}

const COLORS = [
  "Hitam",
  "Silver",
  "Biru Dongker",
  "Hijau Zaitun",
  "Coklat Tua",
  "Abu-abu",
  "Putih",
];

const TEMPLATES: ItemTemplate[] = [
  {
    kategori: "Elektronik",
    namaList: [
      "Charger Laptop USB-C 65W",
      "Mouse Wireless Logitech M331",
      "Powerbank Anker 10000mAh",
      "Flashdisk SanDisk Ultra 64GB",
      "Earphone TWS Baseus Encok",
      "Adaptor HDMI to Type-C Ugreen",
    ],
    deskripsiPrefix: "Perangkat elektronik mahasiswa ditemukan/hilang di area perkuliahan dan meja praktikum.",
    pertanyaan: "Apa stiker, inisial, atau tanda goresan kecil pada bodi perangkat?",
    jawabanList: ["stiker himatif", "inisial dp", "goresan sudut kanan", "tali strap hitam"],
    buildAttrs: (idx, warna) => ({
      merk: ["Lenovo", "Logitech", "Anker", "SanDisk", "Baseus", "Ugreen"][idx % 6],
      warna,
      dayaAtauKapasitas: ["65W", "2.4GHz", "10000mAh", "64GB", "Bluetooth 5.3", "4K60Hz"][idx % 6],
      kondisiFisik: "Baik",
    }),
  },
  {
    kategori: "Dokumen/KTM",
    namaList: [
      "Kartu Tanda Mahasiswa (KTM) UPNVJT",
      "Map Plastik Transparan Berisi Berkas KRS",
      "Kartu Parkir Elektronik & STNK Fotokopi",
      "Buku Tabungan & Kartu Perpustakaan",
      "Sertifikat Seminar & Transkrip Sementara",
    ],
    deskripsiPrefix: "Dokumen akademik kampus dalam kondisi utuh; identitas rinci disamarkan demi privasi UU PDP.",
    pertanyaan: "Sebutkan 4 digit terakhir NPM/NIM atau tanggal lahir yang tertera pada kartu/dokumen.",
    jawabanList: ["0042", "0089", "0114", "0055", "0073", "0019"],
    buildAttrs: (idx, warna) => ({
      jenisDokumen: ["KTM", "Berkas KRS", "Kartu Parkir", "Kartu Perpus", "Sertifikat"][idx % 5],
      warnaMap: warna,
      angkatan: 2022 + (idx % 4),
      privasiDisamarkan: true,
    }),
  },
  {
    kategori: "Kunci",
    namaList: [
      "Kunci Motor Honda Vario dengan Gantungan",
      "Kunci Motor Yamaha NMAX Keyless",
      "Gantungan Kunci Kos & Loker Lab",
      "Kunci Motor Beat dengan Tag Nama",
    ],
    deskripsiPrefix: "Set kunci kendaraan atau kamar kos ditemukan di sekitar koridor dan area parkir kampus.",
    pertanyaan: "Berapa jumlah anak kunci dan apa warna/bentuk gantungan kunci tersebut?",
    jawabanList: ["2 kunci gantungan kulit", "1 remote biru", "3 kunci gantungan logam", "2 kunci gantungan karet"],
    buildAttrs: (idx, warna) => ({
      jenisKunci: ["Motor Honda", "Motor Yamaha", "Kunci Kos", "Kunci Loker"][idx % 4],
      jumlahAnakKunci: 1 + (idx % 3),
      warnaGantungan: warna,
    }),
  },
  {
    kategori: "Dompet/Tas",
    namaList: [
      "Dompet Lipat Kulit Sintetis",
      "Pouch Kabel & Alat Tulis Kanvas",
      "Card Holder Kulit 6 Slot",
      "Totebag Kanvas Seminar Informatika",
    ],
    deskripsiPrefix: "Dompet atau tas kecil diamankan di pos keamanan gedung dengan isi tersegel.",
    pertanyaan: "Apa kartu atau benda khusus yang ada di kompartemen bagian dalam?",
    jawabanList: ["kartu flazz dan ktm", "nota fotokopi gkb", "foto polaroid dan e-toll", "flashdisk cadangan"],
    buildAttrs: (idx, warna) => ({
      bahan: ["Kulit Sintetis", "Kanvas", "Nilon", "Kulit Asli"][idx % 4],
      warna,
      jumlahKompartemen: 2 + (idx % 4),
    }),
  },
  {
    kategori: "Aksesoris",
    namaList: [
      "Tumbler Stainless Vacuum 600ml",
      "Kacamata Minus Frame Bulat Tipis",
      "Jam Tangan Analog Strap Kulit",
      "Payung Lipat Otomatis Anti-UV",
      "Lanyard Panitia Kampus dengan ID Holder",
    ],
    deskripsiPrefix: "Aksesoris harian mahasiswa ditemukan di ruang kuliah bersama atau area ibadah.",
    pertanyaan: "Sebutkan ciri khusus pada tutup, gagang, atau tali aksesoris ini.",
    jawabanList: ["penyok kecil bawah", "lensa anti radiasi", "strap kulit coklat", "stiker bela negara"],
    buildAttrs: (idx, warna) => ({
      material: ["Stainless Steel", "Titanium", "Kulit", "Poliester", "Akrilik"][idx % 5],
      warna,
      ukuran: ["600ml", "Standar", "40mm", "Lipat 3", "90cm"][idx % 5],
    }),
  },
  {
    kategori: "Buku/ATK",
    namaList: [
      "Buku Catatan Ring Basis Data Lanjut",
      "Kalkulator Ilmiah Casio fx-991EX",
      "Buku Teks Database System Concepts Silberschatz",
      "Tempat Pensil Kain Berisi Penggaris & Stabilo",
    ],
    deskripsiPrefix: "Perlengkapan kuliah dan literatur akademik tertinggal di meja baca atau ruang kelas.",
    pertanyaan: "Apa catatan tulisan tangan atau nama yang tertera pada halaman pertama/tutup belakang?",
    jawabanList: ["catatan bab 4 wal", "nama di balik tutup", "pembatas buku hijau", "stabilo kuning halaman 12"],
    buildAttrs: (idx, warna) => ({
      penerbitAtauMerk: ["Bantex", "Casio", "McGraw-Hill", "Joyko"][idx % 4],
      warnaSampul: warna,
      mataKuliah: ["IF221114 Basdatlan", "Kalkulus", "Struktur Data", "Sistem Operasi"][idx % 4],
    }),
  },
];

export interface GeneratedSeedDataset {
  locations: SeedLocationInput[];
  categories: SeedCategoryInput[];
  users: SeedUserInput[];
  items: SeedItemInput[];
  claims: SeedClaimInput[];
  logs: SeedLogInput[];
}

export function buildSeedDataset(): GeneratedSeedDataset {
  const rng = createRng(20261125);
  const items: SeedItemInput[] = [];
  const claims: SeedClaimInput[] = [];
  const logs: SeedLogInput[] = [];

  // Reference timestamp: 2026-11-25 10:00:00 WIB (03:00 UTC)
  const baseNow = new Date("2026-11-25T03:00:00.000Z").getTime();
  const hourMs = 3600 * 1000;
  const dayMs = 24 * hourMs;

  // 12 Barang Unggulan (termasuk 4 foto dokumenter & pasangan HILANG/TEMUAN untuk Suggested Matches)
  const featuredSpecs: Array<{
    key: string;
    reporterUid: string;
    kodeGedung: string;
    tipe: ItemType;
    namaBarang: string;
    kategori: ItemCategory;
    deskripsiPublik: string;
    pertanyaanVerifikasi: string;
    jawabanPlain: string;
    atributKhusus: ItemAttributes;
    hoursAgo: number;
    fotoUrl: string | null;
    status: ItemStatus;
  }> = [
    {
      key: "feat-01-charger-temuan",
      reporterUid: "seed-mhs-nadia",
      kodeGedung: "FIK-01",
      tipe: "TEMUAN",
      namaBarang: "Charger Laptop Lenovo ThinkPad 65W USB-C",
      kategori: "Elektronik",
      deskripsiPublik:
        "Ditemukan tertinggal di stopkontak baris tengah Lab Pemrograman 204 Gedung FIK seusai sesi praktikum Basis Data Lanjut.",
      pertanyaanVerifikasi:
        "Apa warna pengikat kabel (velcro) dan kode label kecil yang menempel pada adaptor?",
      jawabanPlain: "velcro hitam label if23",
      atributKhusus: {
        merk: "Lenovo",
        seri: "ThinkPad 65W",
        konektor: "USB-C",
        warna: "Hitam",
        ruangan: "Lab Pemrograman 204",
      },
      hoursAgo: 3,
      fotoUrl: "/assets/items/item-charger-fik.jpg",
      status: "OPEN",
    },
    {
      key: "feat-02-charger-hilang",
      reporterUid: DEMO_USERS.MAHASISWA_UID,
      kodeGedung: "FIK-01",
      tipe: "HILANG",
      namaBarang: "Adaptor Charger USB-C 65W Lenovo ThinkPad",
      kategori: "Elektronik",
      deskripsiPublik:
        "Tertinggal saat merapikan tas setelah praktikum di Gedung FIK lantai 2 sekitar pukul 11.30 WIB. Kabel tergulung rapi dengan pengikat.",
      pertanyaanVerifikasi:
        "Sebutkan ciri pengikat kabel dan inisial label pada bodi adaptor Lenovo tersebut.",
      jawabanPlain: "velcro hitam label if23",
      atributKhusus: {
        merk: "Lenovo",
        seri: "ThinkPad 65W",
        konektor: "USB-C",
        warna: "Hitam",
        ruangan: "Gedung FIK Lt. 2",
      },
      hoursAgo: 5,
      fotoUrl: null,
      status: "OPEN",
    },
    {
      key: "feat-03-tumbler-temuan",
      reporterUid: DEMO_USERS.PETUGAS_UID,
      kodeGedung: "GKB-02",
      tipe: "TEMUAN",
      namaBarang: "Tumbler Stainless Hijau Olive 600ml",
      kategori: "Aksesoris",
      deskripsiPublik:
        "Ditemukan di bangku koridor lantai 3 Gedung Kuliah Bersama (GKB) dekat ruang kuliah 302. Kini diamankan di loket informasi GKB.",
      pertanyaanVerifikasi:
        "Apa stiker kecil yang menempel di bagian bawah badan tumbler dan warna tutupnya?",
      jawabanPlain: "stiker himatif tutup hitam",
      atributKhusus: {
        material: "Stainless Steel",
        kapasitasMl: 600,
        warna: "Hijau Olive",
        ruangan: "Koridor GKB Lt. 3",
      },
      hoursAgo: 7,
      fotoUrl: "/assets/items/item-tumbler-gkb.jpg",
      status: "OPEN",
    },
    {
      key: "feat-04-tumbler-hilang",
      reporterUid: "seed-mhs-aisyah",
      kodeGedung: "GKB-02",
      tipe: "HILANG",
      namaBarang: "Botol Minum Tumbler Stainless Hijau Olive 600ml",
      kategori: "Aksesoris",
      deskripsiPublik:
        "Ketinggalan di ruang kuliah GKB lantai 3 setelah kelas pengantar manajemen selesai. Tutup model ulir warna gelap.",
      pertanyaanVerifikasi:
        "Apa gambar stiker pada bagian bawah botol minum tersebut?",
      jawabanPlain: "stiker himatif tutup hitam",
      atributKhusus: {
        material: "Stainless Steel",
        kapasitasMl: 600,
        warna: "Hijau Olive",
      },
      hoursAgo: 9,
      fotoUrl: null,
      status: "OPEN",
    },
    {
      key: "feat-05-kunci-temuan",
      reporterUid: "seed-mhs-raka",
      kodeGedung: "FT-03",
      tipe: "TEMUAN",
      namaBarang: "Kunci Motor Honda Vario Gantungan Kulit Coklat",
      kategori: "Kunci",
      deskripsiPublik:
        "Ditemukan di selasar menuju Parkiran Timur Gedung Fakultas Teknik. Terdapat gantungan kulit coklat dan 1 anak kunci tambahan.",
      pertanyaanVerifikasi:
        "Apa inisial huruf yang terukir pada gantungan kulit dan nomor loker pada anak kunci kecil?",
      jawabanPlain: "inisial rm nomor 14",
      atributKhusus: {
        jenisKunci: "Motor Honda",
        jumlahAnakKunci: 2,
        gantungan: "Kulit Coklat",
        lokasiDetail: "Selasar FT",
      },
      hoursAgo: 12,
      fotoUrl: "/assets/items/item-kunci-ft.jpg",
      status: "CLAIMED",
    },
    {
      key: "feat-06-kunci-hilang",
      reporterUid: "seed-mhs-fajar",
      kodeGedung: "PARKIR-08",
      tipe: "HILANG",
      namaBarang: "Kunci Motor Honda Gantungan Kulit Coklat Dekat FT",
      kategori: "Kunci",
      deskripsiPublik:
        "Terjatuh di jalur antara gedung kuliah Fakultas Teknik dan Parkiran Timur FT sekitar jam pulang kuliah sore.",
      pertanyaanVerifikasi:
        "Apa huruf ukiran di gantungan kulit coklat pada kunci motor tersebut?",
      jawabanPlain: "inisial rm nomor 14",
      atributKhusus: {
        jenisKunci: "Motor Honda",
        gantungan: "Kulit Coklat",
      },
      hoursAgo: 14,
      fotoUrl: null,
      status: "OPEN",
    },
    {
      key: "feat-07-dompet-temuan",
      reporterUid: DEMO_USERS.PETUGAS_UID,
      kodeGedung: "PERPUS-05",
      tipe: "TEMUAN",
      namaBarang: "Dompet Kulit Coklat & KTM UPNVJT",
      kategori: "Dompet/Tas",
      deskripsiPublik:
        "Diamankan oleh pustakawan dari meja baca individu lantai 2 Perpustakaan Pusat. Identitas KTM disamarkan sesuai kebijakan privasi kampus.",
      pertanyaanVerifikasi:
        "Sebutkan 4 digit terakhir NPM pada KTM dan nama bank kartu ATM di slot kedua.",
      jawabanPlain: "0019 bank bni",
      atributKhusus: {
        bahan: "Kulit Sintetis",
        warna: "Coklat Tua",
        berisiKTM: true,
        lantai: "Ruang Baca Lt. 2",
      },
      hoursAgo: 18,
      fotoUrl: "/assets/items/item-dompet-perpus.jpg",
      status: "OPEN",
    },
    {
      key: "feat-08-dompet-hilang",
      reporterUid: "seed-mhs-putri",
      kodeGedung: "PERPUS-05",
      tipe: "HILANG",
      namaBarang: "Dompet Kulit Coklat Berisi KTM Informatika",
      kategori: "Dompet/Tas",
      deskripsiPublik:
        "Tertinggal di bilik baca lantai 2 Perpustakaan Pusat saat mencetak referensi skripsi. Berisi KTM dan beberapa kartu transportasi.",
      pertanyaanVerifikasi:
        "Sebutkan 4 digit terakhir NPM pada KTM di dalam dompet tersebut.",
      jawabanPlain: "0019 bank bni",
      atributKhusus: {
        bahan: "Kulit Sintetis",
        warna: "Coklat Tua",
        berisiKTM: true,
      },
      hoursAgo: 20,
      fotoUrl: null,
      status: "OPEN",
    },
    {
      key: "feat-09-ktm-temuan",
      reporterUid: DEMO_USERS.PETUGAS_UID,
      kodeGedung: "FIK-01",
      tipe: "TEMUAN",
      namaBarang: "KTM UPNVJT & Kartu Akses Lab FIK",
      kategori: "Dokumen/KTM",
      deskripsiPublik:
        "Ditemukan di depan mesin presensi lantai 1 Gedung FIK — Rungkut Madya. Disimpan di meja satpam FIK.",
      pertanyaanVerifikasi:
        "Sebutkan prodi, angkatan, dan 4 digit akhir NPM yang tercetak di kartu.",
      jawabanPlain: "informatika 2023 0042",
      atributKhusus: {
        jenisDokumen: "KTM",
        angkatan: 2023,
        fakultas: "FIK",
        privasiDisamarkan: true,
      },
      hoursAgo: 26,
      fotoUrl: null,
      status: "CLAIMED",
    },
    {
      key: "feat-10-kalkulator-returned",
      reporterUid: "seed-mhs-aisyah",
      kodeGedung: "FEB-04",
      tipe: "TEMUAN",
      namaBarang: "Kalkulator Ilmiah Casio fx-991EX ClassWiz",
      kategori: "Buku/ATK",
      deskripsiPublik:
        "Tertinggal di ruang ujian 201 Gedung FEB setelah UTS Statistika Ekonomi. Sudah dikembalikan kepada pemilik resmi.",
      pertanyaanVerifikasi:
        "Apa nama panggilan yang ditulis dengan spidol perak di balik tutup geser kalkulator?",
      jawabanPlain: "fajar feb 22",
      atributKhusus: {
        merk: "Casio",
        seri: "fx-991EX",
        warna: "Hitam",
      },
      hoursAgo: 38,
      fotoUrl: null,
      status: "RETURNED",
    },
    {
      key: "feat-11-powerbank-hilang",
      reporterUid: "seed-mhs-fajar",
      kodeGedung: "KANTIN-07",
      tipe: "HILANG",
      namaBarang: "Powerbank Anker PowerCore 10000mAh Hitam Doff",
      kategori: "Elektronik",
      deskripsiPublik:
        "Diduga tertinggal di meja pojok timur Kantin Pujasera dekat stan minuman saat jam istirahat siang.",
      pertanyaanVerifikasi:
        "Apa panjang dan warna kabel pendek yang terikat di powerbank tersebut?",
      jawabanPlain: "kabel pendek abu 20cm",
      atributKhusus: {
        merk: "Anker",
        kapasitasMah: 10000,
        warna: "Hitam",
      },
      hoursAgo: 44,
      fotoUrl: null,
      status: "OPEN",
    },
    {
      key: "feat-12-kacamata-temuan",
      reporterUid: "seed-mhs-nadia",
      kodeGedung: "MASJID-09",
      tipe: "TEMUAN",
      namaBarang: "Kacamata Frame Titanium Hitam dengan Hardcase",
      kategori: "Aksesoris",
      deskripsiPublik:
        "Ditemukan di rak tempat wudhu sisi selatan Masjid Istiqomah UPNVJT menjelang waktu Ashar.",
      pertanyaanVerifikasi:
        "Apa warna kain pembersih lensa dan merek optik yang tercetak di dalam hardcase?",
      jawabanPlain: "kain biru optik melawai",
      atributKhusus: {
        material: "Titanium",
        warna: "Hitam",
        wadah: "Hardcase Abu-abu",
      },
      hoursAgo: 52,
      fotoUrl: null,
      status: "OPEN",
    },
  ];

  // Generate 148 historical items across 3 academic semesters (Aug 2025 – Nov 2026)
  // Total = 160 items so EXPLAIN Seq Scan vs Index Scan & OLAP ROLLUP/CUBE are rich!
  const startHistorical = new Date("2025-08-18T02:00:00.000Z").getTime();
  const endHistorical = baseNow - 4 * dayMs;
  const spanHistorical = endHistorical - startHistorical;

  const studentUids = SEED_USERS.filter((u) => u.role === "MAHASISWA").map((u) => u.uid);
  const allReporters = [DEMO_USERS.PETUGAS_UID, ...studentUids];

  // Weighted building distribution (FIK-01, GKB-02, PERPUS-05, FT-03 more active like real campus)
  const locationPool = [
    "FIK-01",
    "FIK-01",
    "FIK-01",
    "GKB-02",
    "GKB-02",
    "GKB-02",
    "FT-03",
    "FT-03",
    "PERPUS-05",
    "PERPUS-05",
    "FEB-04",
    "FEB-04",
    "KANTIN-07",
    "KANTIN-07",
    "FISIP-06",
    "PARKIR-08",
    "MASJID-09",
  ];

  const historicalItems: Array<SeedItemInput & { jawabanPlain: string }> = [];
  for (let i = 0; i < 148; i++) {
    const template = TEMPLATES[Math.floor(rng() * TEMPLATES.length)];
    const namaBase = template.namaList[Math.floor(rng() * template.namaList.length)];
    const warna = COLORS[Math.floor(rng() * COLORS.length)];
    const kodeGedung = locationPool[Math.floor(rng() * locationPool.length)];
    const tipe: ItemType = rng() < 0.54 ? "TEMUAN" : "HILANG";
    const reporterUid = allReporters[Math.floor(rng() * allReporters.length)];
    const jawabanPlain = template.jawabanList[Math.floor(rng() * template.jawabanList.length)];

    // Spread chronologically across 3 semesters
    const fraction = (i + rng() * 0.7) / 148;
    const waktuMs = startHistorical + Math.floor(fraction * spanHistorical);
    const waktuKejadian = new Date(waktuMs);
    const createdAt = new Date(waktuMs + Math.floor((1 + rng() * 6) * hourMs));

    // Older items more likely RETURNED, recent items more likely OPEN/CLAIMED
    const statusRoll = rng();
    let status: ItemStatus;
    if (fraction < 0.72) {
      status = statusRoll < 0.62 ? "RETURNED" : statusRoll < 0.8 ? "OPEN" : statusRoll < 0.92 ? "MATCHED" : "CLAIMED";
    } else {
      status = statusRoll < 0.45 ? "OPEN" : statusRoll < 0.75 ? "RETURNED" : statusRoll < 0.9 ? "CLAIMED" : "MATCHED";
    }

    const nomorUrut = String(i + 13).padStart(3, "0");
    const key = `hist-${nomorUrut}`;
    const namaBarang = `${namaBase} (${warna})`;

    historicalItems.push({
      key,
      reporterUid,
      kodeGedung,
      tipe,
      namaBarang,
      kategori: template.kategori,
      deskripsiPublik: `${template.deskripsiPrefix} Dicatat di area ${kodeGedung} (#${nomorUrut}).`,
      pertanyaanVerifikasi: template.pertanyaan,
      jawabanPlain,
      jawabanRahasiaHash: hashSecretAnswer(jawabanPlain, `seed-salt-${key}`),
      atributKhusus: template.buildAttrs(i, warna),
      waktuKejadian,
      fotoUrl: null,
      status,
      createdAt,
    });
  }

  // Push historical items first (oldest -> newest), then featured items (newest)
  for (const h of historicalItems) {
    items.push({
      key: h.key,
      reporterUid: h.reporterUid,
      kodeGedung: h.kodeGedung,
      tipe: h.tipe,
      namaBarang: h.namaBarang,
      kategori: h.kategori,
      deskripsiPublik: h.deskripsiPublik,
      pertanyaanVerifikasi: h.pertanyaanVerifikasi,
      jawabanRahasiaHash: h.jawabanRahasiaHash,
      atributKhusus: h.atributKhusus,
      waktuKejadian: h.waktuKejadian,
      fotoUrl: h.fotoUrl,
      status: h.status,
      createdAt: h.createdAt,
    });
  }

  // Sort featured oldest to newest so featured #1 gets latest ID/timestamp
  const featuredChronological = [...featuredSpecs].sort((a, b) => b.hoursAgo - a.hoursAgo);
  for (const f of featuredChronological) {
    const waktuKejadian = new Date(baseNow - f.hoursAgo * hourMs);
    const createdAt = new Date(waktuKejadian.getTime() + 15 * 60 * 1000);
    items.push({
      key: f.key,
      reporterUid: f.reporterUid,
      kodeGedung: f.kodeGedung,
      tipe: f.tipe,
      namaBarang: f.namaBarang,
      kategori: f.kategori,
      deskripsiPublik: f.deskripsiPublik,
      pertanyaanVerifikasi: f.pertanyaanVerifikasi,
      jawabanRahasiaHash: hashSecretAnswer(f.jawabanPlain, `seed-salt-${f.key}`),
      atributKhusus: f.atributKhusus,
      waktuKejadian,
      fotoUrl: f.fotoUrl,
      status: f.status,
      createdAt,
    });
  }

  // Build claims for RETURNED and CLAIMED items + a few REJECTED claims for realism
  const featuredPlainMap = new Map(featuredSpecs.map((f) => [f.key, f.jawabanPlain]));
  const histPlainMap = new Map(historicalItems.map((h) => [h.key, h.jawabanPlain]));

  let lsn = 1001;
  let txCounter = 101;
  const nextTx = (prefix: string) => `TX-${prefix}-${String(txCounter++).padStart(4, "0")}`;

  // Record WAL logs for selected recent historical items + all featured items + periodic checkpoints & an aborted tx
  const walTrackedStartIdx = Math.max(0, items.length - 28);

  items.forEach((item, index) => {
    const plain = featuredPlainMap.get(item.key) ?? histPlainMap.get(item.key) ?? "verifikasi";
    const claimantUid =
      studentUids.find((u) => u !== item.reporterUid) ?? DEMO_USERS.MAHASISWA_UID;

    // Emit WAL entries for the most recent 28 items so Bab 4 Audit Log is crisp, fast & chronological (~110 WAL rows)
    const shouldLog = index >= walTrackedStartIdx;

    if (shouldLog) {
      const txId = nextTx("RPT");
      logs.push({
        lsn: lsn++,
        txId,
        opType: "BEGIN",
        itemKey: item.key,
        actorUid: item.reporterUid,
        statusSebelum: null,
        statusSesudah: null,
        catatan: `Memulai transaksi laporan ${item.tipe} (${item.kodeGedung})`,
        createdAt: item.createdAt,
      });
      logs.push({
        lsn: lsn++,
        txId,
        opType: "UPDATE",
        itemKey: item.key,
        actorUid: item.reporterUid,
        statusSebelum: null,
        statusSesudah: "OPEN",
        catatan: `INSERT items: "${item.namaBarang}" [${item.kategori}]`,
        createdAt: new Date(item.createdAt.getTime() + 120),
      });
      logs.push({
        lsn: lsn++,
        txId,
        opType: "COMMIT",
        itemKey: item.key,
        actorUid: item.reporterUid,
        statusSebelum: "OPEN",
        statusSesudah: "OPEN",
        catatan: `Transaksi laporan barang berhasil di-commit ke storage`,
        createdAt: new Date(item.createdAt.getTime() + 260),
      });
    }

    // Periodic CHECKPOINT entry in WAL
    if (shouldLog && index === walTrackedStartIdx + 10) {
      logs.push({
        lsn: lsn++,
        txId: "SYS-CKPT-01",
        opType: "CHECKPOINT",
        itemKey: null,
        actorUid: DEMO_USERS.PETUGAS_UID,
        statusSebelum: null,
        statusSesudah: null,
        catatan: "Fuzzy Checkpoint PostgreSQL — flush dirty pages buffer ke disk",
        createdAt: new Date(item.createdAt.getTime() + 45 * 60 * 1000),
      });
    }

    // Demonstrate one ABORT + CLR rollback record in WAL history for Bab 4
    if (shouldLog && index === walTrackedStartIdx + 16) {
      const abortTx = nextTx("CLM");
      const abortTime = new Date(item.createdAt.getTime() + 2 * hourMs);
      logs.push({
        lsn: lsn++,
        txId: abortTx,
        opType: "BEGIN",
        itemKey: item.key,
        actorUid: claimantUid,
        statusSebelum: "OPEN",
        statusSesudah: "OPEN",
        catatan: "Pengajuan klaim duplikat terdeteksi pada verifikasi awal",
        createdAt: abortTime,
      });
      logs.push({
        lsn: lsn++,
        txId: abortTx,
        opType: "CLR",
        itemKey: item.key,
        actorUid: claimantUid,
        statusSebelum: "CLAIMED",
        statusSesudah: "OPEN",
        catatan: "Compensation Log Record (CLR): mengembalikan status barang ke OPEN",
        createdAt: new Date(abortTime.getTime() + 300),
      });
      logs.push({
        lsn: lsn++,
        txId: abortTx,
        opType: "ABORT",
        itemKey: item.key,
        actorUid: claimantUid,
        statusSebelum: "OPEN",
        statusSesudah: "OPEN",
        catatan: "Transaksi klaim dibatalkan secara atomik (ROLLBACK)",
        createdAt: new Date(abortTime.getTime() + 500),
      });
    }

    // Claims generation
    if (item.status === "RETURNED") {
      const claimCreatedAt = new Date(item.createdAt.getTime() + (3 + Math.floor(rng() * 18)) * hourMs);
      const resolvedAt = new Date(claimCreatedAt.getTime() + (2 + Math.floor(rng() * 20)) * hourMs);
      claims.push({
        itemKey: item.key,
        claimantUid,
        buktiKepemilikan: `Menunjukkan KTM aktif dan foto kepemilikan ${item.namaBarang} yang sesuai.`,
        jawabanVerifikasiUser: plain,
        catatanPetugas: "Verifikasi ciri rahasia cocok; serah terima dicatat oleh petugas kampus.",
        statusKlaim: "APPROVED",
        createdAt: claimCreatedAt,
        resolvedAt,
      });

      if (shouldLog) {
        const txClaim = nextTx("CLM");
        logs.push({
          lsn: lsn++,
          txId: txClaim,
          opType: "BEGIN",
          itemKey: item.key,
          actorUid: claimantUid,
          statusSebelum: "OPEN",
          statusSesudah: "OPEN",
          catatan: "Pengajuan klaim kepemilikan oleh mahasiswa",
          createdAt: claimCreatedAt,
        });
        logs.push({
          lsn: lsn++,
          txId: txClaim,
          opType: "UPDATE",
          itemKey: item.key,
          actorUid: claimantUid,
          statusSebelum: "OPEN",
          statusSesudah: "CLAIMED",
          catatan: "Status barang diubah ke CLAIMED menunggu verifikasi",
          createdAt: new Date(claimCreatedAt.getTime() + 180),
        });
        logs.push({
          lsn: lsn++,
          txId: txClaim,
          opType: "COMMIT",
          itemKey: item.key,
          actorUid: claimantUid,
          statusSebelum: "CLAIMED",
          statusSesudah: "CLAIMED",
          catatan: "Klaim tercatat di antrean verifikasi",
          createdAt: new Date(claimCreatedAt.getTime() + 340),
        });

        const txApprove = nextTx("VER");
        logs.push({
          lsn: lsn++,
          txId: txApprove,
          opType: "BEGIN",
          itemKey: item.key,
          actorUid: DEMO_USERS.PETUGAS_UID,
          statusSebelum: "CLAIMED",
          statusSesudah: "CLAIMED",
          catatan: "Petugas memverifikasi kesesuaian hash jawaban rahasia",
          createdAt: resolvedAt,
        });
        logs.push({
          lsn: lsn++,
          txId: txApprove,
          opType: "UPDATE",
          itemKey: item.key,
          actorUid: DEMO_USERS.PETUGAS_UID,
          statusSebelum: "CLAIMED",
          statusSesudah: "RETURNED",
          catatan: "Klaim disetujui; barang resmi berstatus RETURNED",
          createdAt: new Date(resolvedAt.getTime() + 180),
        });
        logs.push({
          lsn: lsn++,
          txId: txApprove,
          opType: "COMMIT",
          itemKey: item.key,
          actorUid: DEMO_USERS.PETUGAS_UID,
          statusSebelum: "RETURNED",
          statusSesudah: "RETURNED",
          catatan: "Serah terima barang berhasil di-commit",
          createdAt: new Date(resolvedAt.getTime() + 340),
        });
      }
    } else if (item.status === "CLAIMED") {
      const claimCreatedAt = new Date(item.createdAt.getTime() + 2 * hourMs);
      const isMatchingAnswer = item.key !== "feat-09-ktm-temuan";
      claims.push({
        itemKey: item.key,
        claimantUid: item.key === "feat-05-kunci-temuan" ? "seed-mhs-fajar" : DEMO_USERS.MAHASISWA_UID,
        buktiKepemilikan:
          item.key === "feat-05-kunci-temuan"
            ? "Membawa STNK Honda Vario asli dan kunci serep dengan bentuk gerigi identik."
            : "Membawa KRS semester berjalan yang mencantumkan NPM sesuai kartu akses.",
        jawabanVerifikasiUser: isMatchingAnswer ? plain : "informatika 2023 0099",
        catatanPetugas: null,
        statusKlaim: "PENDING",
        createdAt: claimCreatedAt,
        resolvedAt: null,
      });

      if (shouldLog) {
        const txClaim = nextTx("CLM");
        logs.push({
          lsn: lsn++,
          txId: txClaim,
          opType: "BEGIN",
          itemKey: item.key,
          actorUid: claimantUid,
          statusSebelum: "OPEN",
          statusSesudah: "OPEN",
          catatan: "Memulai transaksi pengajuan klaim kepemilikan",
          createdAt: claimCreatedAt,
        });
        logs.push({
          lsn: lsn++,
          txId: txClaim,
          opType: "UPDATE",
          itemKey: item.key,
          actorUid: claimantUid,
          statusSebelum: "OPEN",
          statusSesudah: "CLAIMED",
          catatan: "INSERT claims + UPDATE items.status = CLAIMED",
          createdAt: new Date(claimCreatedAt.getTime() + 160),
        });
        logs.push({
          lsn: lsn++,
          txId: txClaim,
          opType: "COMMIT",
          itemKey: item.key,
          actorUid: claimantUid,
          statusSebelum: "CLAIMED",
          statusSesudah: "CLAIMED",
          catatan: "Pengajuan klaim masuk Antrean Klaim untuk verifikasi",
          createdAt: new Date(claimCreatedAt.getTime() + 320),
        });
      }
    } else if (item.key === "feat-07-dompet-temuan") {
      // One rejected claim on featured wallet to demonstrate anti-false-claim protection!
      const rejAt = new Date(item.createdAt.getTime() + 3 * hourMs);
      claims.push({
        itemKey: item.key,
        claimantUid: "seed-mhs-raka",
        buktiKepemilikan: "Mengira dompet warna coklat tersebut tertinggal kemarin sore.",
        jawabanVerifikasiUser: "0114 bank bri",
        catatanPetugas: "Ditolak otomatis setelah pemeriksaan: jawaban verifikasi rahasia tidak cocok.",
        statusKlaim: "REJECTED",
        createdAt: rejAt,
        resolvedAt: new Date(rejAt.getTime() + hourMs),
      });
    }
  });

  // Final checkpoint near the head of WAL
  logs.push({
    lsn: lsn++,
    txId: "SYS-CKPT-02",
    opType: "CHECKPOINT",
    itemKey: null,
    actorUid: DEMO_USERS.PETUGAS_UID,
    statusSebelum: null,
    statusSesudah: null,
    catatan: "Checkpoint berkala PostgreSQL — sinkronisasi WAL LSN & statistik ANALYZE",
    createdAt: new Date(baseNow - 30 * 60 * 1000),
  });

  return {
    locations: SEED_LOCATIONS,
    categories: SEED_CATEGORIES,
    users: SEED_USERS,
    items,
    claims,
    logs,
  };
}
