// Dataset sintetis kampus UPN "Veteran" Jawa Timur yang deterministik.
// TypeScript murni tanpa impor eksternal, selaras struktur skema Drizzle & shared/types.ts.
// Catatan jujur: seluruh profil, laporan, klaim, dan log di bawah ini adalah data demonstrasi sintetis.

export type SeedUserRole = "MAHASISWA" | "PETUGAS" | "ADMIN";
export type SeedItemType = "HILANG" | "TEMUAN";
export type SeedItemCategory =
  | "Elektronik"
  | "Dokumen/KTM"
  | "Kunci"
  | "Dompet/Tas"
  | "Aksesoris"
  | "Buku/ATK";
export type SeedItemStatus = "OPEN" | "MATCHED" | "CLAIMED" | "RETURNED";
export type SeedClaimStatus = "PENDING" | "APPROVED" | "REJECTED";
export type SeedWalOpType = "BEGIN" | "UPDATE" | "COMMIT" | "ABORT" | "CHECKPOINT" | "CLR";
export type SeedUrgencyLevel = "TINGGI" | "SEDANG" | "RENDAH";
export type SeedItemAttributes = Record<string, string | number | boolean | null>;

export interface SeedLocation {
  readonly id: number;
  readonly kodeGedung: string;
  readonly namaGedung: string;
  readonly shortName: string;
  readonly fakultasZona: string;
  readonly deskripsiZona: string;
}

export interface SeedCategoryMeta {
  readonly id: number;
  readonly namaKategori: SeedItemCategory;
  readonly tingkatUrgensi: SeedUrgencyLevel;
  readonly subclassName: string;
  readonly atributKeys: readonly string[];
  readonly deskripsi: string;
}

export interface SeedUser {
  readonly id: number;
  readonly uid: string;
  readonly nama: string;
  readonly npmNim: string;
  readonly emailKampus: string;
  readonly noWa: string | null;
  readonly fakultas: string;
  readonly role: SeedUserRole;
  readonly createdAt: string;
}

export interface SeedItem {
  readonly id: number;
  readonly reporterId: number;
  readonly locationId: number;
  readonly tipe: SeedItemType;
  readonly namaBarang: string;
  readonly kategori: SeedItemCategory;
  readonly deskripsiPublik: string;
  readonly pertanyaanVerifikasi: string;
  /** Disimpan sementara di seed; backend wajib mengonversinya ke jawabanRahasiaHash (SHA-256 + salt). */
  readonly jawabanRahasiaPlain: string;
  readonly atributKhusus: SeedItemAttributes;
  readonly waktuKejadian: string;
  readonly fotoUrl: string | null;
  readonly status: SeedItemStatus;
  readonly createdAt: string;
  readonly featured: boolean;
}

export interface SeedClaim {
  readonly id: number;
  readonly itemId: number;
  readonly claimantId: number;
  readonly buktiKepemilikan: string;
  readonly jawabanVerifikasiUser: string;
  readonly catatanPetugas: string | null;
  readonly statusKlaim: SeedClaimStatus;
  readonly createdAt: string;
  readonly resolvedAt: string | null;
}

export interface SeedWalLog {
  readonly id: number;
  readonly lsn: number;
  readonly txId: string;
  readonly opType: SeedWalOpType;
  readonly itemId: number | null;
  readonly actorId: number | null;
  readonly statusSebelum: string | null;
  readonly statusSesudah: string | null;
  readonly catatan: string;
  readonly createdAt: string;
}

export interface AcademicSemesterMeta {
  readonly kode: string;
  readonly label: string;
  readonly startDate: string;
  readonly endDate: string;
}

export interface SeedDataset {
  readonly locations: readonly SeedLocation[];
  readonly categories: readonly SeedCategoryMeta[];
  readonly users: readonly SeedUser[];
  readonly items: readonly SeedItem[];
  readonly claims: readonly SeedClaim[];
  readonly walLogs: readonly SeedWalLog[];
}

export const ACADEMIC_SEMESTERS: readonly AcademicSemesterMeta[] = [
  {
    kode: "2025-1",
    label: "Ganjil 2025/2026",
    startDate: "2025-09-01",
    endDate: "2026-01-31",
  },
  {
    kode: "2025-2",
    label: "Genap 2025/2026",
    startDate: "2026-02-01",
    endDate: "2026-07-31",
  },
  {
    kode: "2026-1",
    label: "Ganjil 2026/2027",
    startDate: "2026-08-01",
    endDate: "2026-11-30",
  },
] as const;

export const SEED_LOCATIONS: readonly SeedLocation[] = [
  {
    id: 1,
    kodeGedung: "FIK-01",
    namaGedung: "Gedung FIK (Rungkut Madya)",
    shortName: "FIK",
    fakultasZona: "Fakultas Ilmu Komputer",
    deskripsiZona: "Laboratorium praktikum, ruang kuliah Informatika, Sistem Informasi, dan Sains Data.",
  },
  {
    id: 2,
    kodeGedung: "GKB-02",
    namaGedung: "Gedung Kuliah Bersama (GKB)",
    shortName: "GKB",
    fakultasZona: "Zona Pusat",
    deskripsiZona: "Ruang kelas lintas fakultas lantai 1 sampai lantai 5 dan selasar utama.",
  },
  {
    id: 3,
    kodeGedung: "FT-03",
    namaGedung: "Gedung Fakultas Teknik",
    shortName: "FT",
    fakultasZona: "Fakultas Teknik",
    deskripsiZona: "Ruang kelas, bengkel praktikum, dan koridor Teknik Industri serta Teknik Kimia.",
  },
  {
    id: 4,
    kodeGedung: "FEB-04",
    namaGedung: "Gedung FEB",
    shortName: "FEB",
    fakultasZona: "Fakultas Ekonomi & Bisnis",
    deskripsiZona: "Ruang kuliah Manajemen, Akuntansi, Ekonomi Pembangunan, dan aula seminar.",
  },
  {
    id: 5,
    kodeGedung: "PERPUS-05",
    namaGedung: "Perpustakaan Pusat",
    shortName: "PERPUS",
    fakultasZona: "Zona Pusat",
    deskripsiZona: "Meja baca lantai 1 dan 2, ruang koleksi referensi, serta area loker penitipan tas.",
  },
  {
    id: 6,
    kodeGedung: "FISIP-06",
    namaGedung: "Gedung FISIP",
    shortName: "FISIP",
    fakultasZona: "Fakultas Ilmu Sosial & Politik",
    deskripsiZona: "Ruang kuliah Ilmu Komunikasi, Administrasi Publik, dan gazebo diskusi.",
  },
  {
    id: 7,
    kodeGedung: "KANTIN-07",
    namaGedung: "Kantin Pujasera",
    shortName: "KANTIN",
    fakultasZona: "Zona Fasilitas Umum",
    deskripsiZona: "Area makan mahasiswa, selasar stan minuman, dan meja kerja kelompok.",
  },
  {
    id: 8,
    kodeGedung: "PARKIR-08",
    namaGedung: "Parkiran Timur FT",
    shortName: "PARKIR",
    fakultasZona: "Fakultas Teknik",
    deskripsiZona: "Lahan parkir sepeda motor sisi timur dekat gerbang akses Fakultas Teknik.",
  },
  {
    id: 9,
    kodeGedung: "MASJID-09",
    namaGedung: "Masjid Istiqomah",
    shortName: "MASJID",
    fakultasZona: "Zona Fasilitas Umum",
    deskripsiZona: "Area tempat wudu, serambi masjid, dan rak sepatu jamaah kampus.",
  },
] as const;

export const SEED_CATEGORIES: readonly SeedCategoryMeta[] = [
  {
    id: 1,
    namaKategori: "Elektronik",
    tingkatUrgensi: "TINGGI",
    subclassName: "ItemElektronik",
    atributKeys: ["merek", "warna", "dayaWatt", "ruang"],
    deskripsi: "Adaptor laptop, earphone, flashdisk, powerbank, tetikus, dan perangkat komputasi.",
  },
  {
    id: 2,
    namaKategori: "Dokumen/KTM",
    tingkatUrgensi: "TINGGI",
    subclassName: "ItemDokumen",
    atributKeys: ["jenisDokumen", "warna", "bahan", "ruang"],
    deskripsi: "Kartu Tanda Mahasiswa (KTM), SIM, STNK, map praktikum, dan kartu akses parkir.",
  },
  {
    id: 3,
    namaKategori: "Kunci",
    tingkatUrgensi: "TINGGI",
    subclassName: "ItemKunci",
    atributKeys: ["jenisKunci", "warna", "bahanGantungan", "jumlahAnakKunci"],
    deskripsi: "Kunci motor keyless, kunci kontak biasa, kunci kos, dan gantungan penanda.",
  },
  {
    id: 4,
    namaKategori: "Dompet/Tas",
    tingkatUrgensi: "TINGGI",
    subclassName: "ItemDompetTas",
    atributKeys: ["merek", "warna", "bahan", "ukuranInci"],
    deskripsi: "Dompet kartu, dompet lipat, tas laptop, pouch kabel, dan ransel harian.",
  },
  {
    id: 5,
    namaKategori: "Aksesoris",
    tingkatUrgensi: "SEDANG",
    subclassName: "ItemAksesoris",
    atributKeys: ["merek", "warna", "bahan", "kapasitasMl"],
    deskripsi: "Tumbler minum, kacamata, jam tangan, payung lipat, dan topi kampus.",
  },
  {
    id: 6,
    namaKategori: "Buku/ATK",
    tingkatUrgensi: "RENDAH",
    subclassName: "ItemBukuAtk",
    atributKeys: ["merek", "warna", "judulAtauSeri", "ruang"],
    deskripsi: "Kalkulator ilmiah, modul praktikum, buku catatan kuliah, dan kotak alat tulis.",
  },
] as const;

export const SEED_USERS: readonly SeedUser[] = [
  {
    id: 1,
    uid: "demo-mahasiswa-upnvjt",
    nama: "Raka Pratama Wijaya",
    npmNim: "24081010042",
    emailKampus: "24081010042@student.upnjatim.ac.id",
    noWa: "0812-0000-0101",
    fakultas: "Fakultas Ilmu Komputer",
    role: "MAHASISWA",
    createdAt: "2025-08-20T02:00:00.000Z",
  },
  {
    id: 2,
    uid: "demo-petugas-upnvjt",
    nama: "Budi Santoso, S.Kom.",
    npmNim: "198604122015041002",
    emailKampus: "budi.santoso@upnjatim.ac.id",
    noWa: "0812-0000-0102",
    fakultas: "Bagian Keamanan & Kemahasiswaan",
    role: "PETUGAS",
    createdAt: "2025-08-18T01:30:00.000Z",
  },
  {
    id: 3,
    uid: "seed-mhs-nadia-fik",
    nama: "Nadia Kusuma Putri",
    npmNim: "24081010118",
    emailKampus: "24081010118@student.upnjatim.ac.id",
    noWa: "0812-0000-0103",
    fakultas: "Fakultas Ilmu Komputer",
    role: "MAHASISWA",
    createdAt: "2025-08-21T03:15:00.000Z",
  },
  {
    id: 4,
    uid: "seed-mhs-dimas-ft",
    nama: "Dimas Arya Nugroho",
    npmNim: "23032010087",
    emailKampus: "23032010087@student.upnjatim.ac.id",
    noWa: "0812-0000-0104",
    fakultas: "Fakultas Teknik",
    role: "MAHASISWA",
    createdAt: "2025-08-22T04:00:00.000Z",
  },
  {
    id: 5,
    uid: "seed-mhs-farah-feb",
    nama: "Farah Aulia Rahmawati",
    npmNim: "24012010154",
    emailKampus: "24012010154@student.upnjatim.ac.id",
    noWa: "0812-0000-0105",
    fakultas: "Fakultas Ekonomi & Bisnis",
    role: "MAHASISWA",
    createdAt: "2025-08-23T02:45:00.000Z",
  },
  {
    id: 6,
    uid: "seed-mhs-bagas-si",
    nama: "Bagas Mahendra Saputra",
    npmNim: "23082010063",
    emailKampus: "23082010063@student.upnjatim.ac.id",
    noWa: "0812-0000-0106",
    fakultas: "Fakultas Ilmu Komputer",
    role: "MAHASISWA",
    createdAt: "2025-08-24T05:10:00.000Z",
  },
  {
    id: 7,
    uid: "seed-mhs-salsa-fisip",
    nama: "Salsabila Dwi Anggraini",
    npmNim: "24043010091",
    emailKampus: "24043010091@student.upnjatim.ac.id",
    noWa: "0812-0000-0107",
    fakultas: "Fakultas Ilmu Sosial & Politik",
    role: "MAHASISWA",
    createdAt: "2025-08-25T06:20:00.000Z",
  },
  {
    id: 8,
    uid: "seed-mhs-fajar-sada",
    nama: "Fajar Hidayatullah",
    npmNim: "24083010029",
    emailKampus: "24083010029@student.upnjatim.ac.id",
    noWa: "0812-0000-0108",
    fakultas: "Fakultas Ilmu Komputer",
    role: "MAHASISWA",
    createdAt: "2025-08-26T02:30:00.000Z",
  },
  {
    id: 9,
    uid: "seed-mhs-keisha-ft",
    nama: "Keisha Maharani Putri",
    npmNim: "23031010142",
    emailKampus: "23031010142@student.upnjatim.ac.id",
    noWa: "0812-0000-0109",
    fakultas: "Fakultas Teknik",
    role: "MAHASISWA",
    createdAt: "2025-08-27T07:05:00.000Z",
  },
  {
    id: 10,
    uid: "seed-admin-kemahasiswaan",
    nama: "Dra. Retno Wulandari",
    npmNim: "197909152008012011",
    emailKampus: "retno.wulandari@upnjatim.ac.id",
    noWa: "0812-0000-0110",
    fakultas: "Biro Akademik & Kemahasiswaan",
    role: "ADMIN",
    createdAt: "2025-08-15T01:00:00.000Z",
  },
] as const;

export const SAMPLE_PHOTO_PATHS: readonly string[] = [
  "/assets/items/item-charger-fik.jpg",
  "/assets/items/item-tumbler-gkb.jpg",
  "/assets/items/item-kunci-ft.jpg",
  "/assets/items/item-dompet-perpus.jpg",
] as const;

export const FEATURED_ITEMS: readonly SeedItem[] = [
  {
    id: 1,
    reporterId: 3,
    locationId: 1, // FIK-01
    tipe: "TEMUAN",
    namaBarang: "Charger Laptop USB-C 65W (Lab 302)",
    kategori: "Elektronik",
    deskripsiPublik:
      "Adaptor pengisi daya warna putih satu port USB-C dengan kabel braided putih tergulung rapi. Ditemukan di meja praktikum baris tengah Gedung FIK Lab 302 setelah sesi praktikum sore.",
    pertanyaanVerifikasi:
      "Sebutkan merek adaptor pada sisi bawah bodi dan warna stiker inisial di dekat konektor kabel.",
    jawabanRahasiaPlain: "Anker stiker hijau",
    atributKhusus: {
      merek: "Anker",
      warna: "Putih",
      dayaWatt: 65,
      jenisKabel: "USB-C Braided",
      ruang: "Lab 302",
    },
    waktuKejadian: "2026-11-25T09:42:00.000Z",
    fotoUrl: "/assets/items/item-charger-fik.jpg",
    status: "OPEN",
    createdAt: "2026-11-25T09:45:00.000Z",
    featured: true,
  },
  {
    id: 2,
    reporterId: 6,
    locationId: 2, // GKB-02
    tipe: "TEMUAN",
    namaBarang: "Tumbler Insulated Zaitun 500ml",
    kategori: "Aksesoris",
    deskripsiPublik:
      "Tumbler stainless steel warna hijau zaitun matte dengan bibir logam perak dan tutup bening. Tertinggal di meja kuliah lantai 3 ruang 304 GKB seusai kelas siang.",
    pertanyaanVerifikasi: "Tuliskan inisial grafir kecil yang berada di alas bawah tumbler.",
    jawabanRahasiaPlain: "R.P 2024",
    atributKhusus: {
      merek: "Corkcicle",
      warna: "Hijau Zaitun",
      bahan: "Stainless Steel",
      kapasitasMl: 500,
      ruang: "GKB 304",
    },
    waktuKejadian: "2026-11-25T08:50:00.000Z",
    fotoUrl: "/assets/items/item-tumbler-gkb.jpg",
    status: "OPEN",
    createdAt: "2026-11-25T08:55:00.000Z",
    featured: true,
  },
  {
    id: 3,
    reporterId: 4,
    locationId: 8, // PARKIR-08
    tipe: "HILANG",
    namaBarang: "Kunci Motor + Gantungan Kulit",
    kategori: "Kunci",
    deskripsiPublik:
      "Remote keyless hitam polos dengan gantungan kulit cokelat berjahitan krem serta satu anak kunci kuningan di ring logam bulat. Terjatuh di jalur Parkiran Timur FT menuju selasar kantin.",
    pertanyaanVerifikasi:
      "Sebutkan tipe sepeda motor dan dua huruf akhir pelat nomor yang terhubung ke remote ini.",
    jawabanRahasiaPlain: "Vario 160 XZ",
    atributKhusus: {
      jenisKunci: "Keyless Remote",
      warna: "Hitam Cokelat",
      bahanGantungan: "Kulit",
      jumlahAnakKunci: 1,
      ruang: "Blok B Parkiran Timur FT",
    },
    waktuKejadian: "2026-11-25T07:10:00.000Z",
    fotoUrl: "/assets/items/item-kunci-ft.jpg",
    status: "OPEN",
    createdAt: "2026-11-25T07:20:00.000Z",
    featured: true,
  },
  {
    id: 4,
    reporterId: 2,
    locationId: 5, // PERPUS-05
    tipe: "TEMUAN",
    namaBarang: "Dompet Kulit & KTM Mahasiswa",
    kategori: "Dokumen/KTM",
    deskripsiPublik:
      "Dompet kartu tipis berbahan kulit cokelat tua dengan satu kartu warna hijau zaitun terselip di slot depan. Ditemukan di meja baca lantai 2 Perpustakaan Pusat dekat rak koleksi referensi.",
    pertanyaanVerifikasi:
      "Sebutkan 4 digit terakhir NPM dan program studi yang tercetak pada KTM di dalam dompet.",
    jawabanRahasiaPlain: "0142 Teknik Kimia",
    atributKhusus: {
      jenisDokumen: "KTM UPNVJT",
      warna: "Cokelat Tua",
      bahan: "Kulit",
      jumlahSlot: 4,
      ruang: "Perpustakaan Lt. 2",
    },
    waktuKejadian: "2026-11-25T05:15:00.000Z",
    fotoUrl: "/assets/items/item-dompet-perpus.jpg",
    status: "CLAIMED",
    createdAt: "2026-11-25T05:25:00.000Z",
    featured: true,
  },
  {
    id: 5,
    reporterId: 1,
    locationId: 1, // FIK-01 (Pasangan cocok untuk Item #1 Charger)
    tipe: "HILANG",
    namaBarang: "Charger Laptop USB-C 65W Putih Kabel Braided",
    kategori: "Elektronik",
    deskripsiPublik:
      "Adaptor charger laptop warna putih dengan kabel braided USB-C panjang 2 meter tertinggal di meja tengah Lab 302 Gedung FIK setelah kelas Basis Data Lanjut.",
    pertanyaanVerifikasi: "Merek apa yang tercetak di adaptor dan stiker apa yang ada di pangkal kabel?",
    jawabanRahasiaPlain: "Anker stiker hijau",
    atributKhusus: {
      merek: "Anker",
      warna: "Putih",
      dayaWatt: 65,
      jenisKabel: "USB-C Braided",
      ruang: "Lab 302",
    },
    waktuKejadian: "2026-11-25T09:10:00.000Z",
    fotoUrl: null,
    status: "MATCHED",
    createdAt: "2026-11-25T09:50:00.000Z",
    featured: true,
  },
  {
    id: 6,
    reporterId: 5,
    locationId: 2, // GKB-02 (Pasangan cocok untuk Item #2 Tumbler)
    tipe: "HILANG",
    namaBarang: "Tumbler Insulated Hijau Zaitun 500ml",
    kategori: "Aksesoris",
    deskripsiPublik:
      "Botol minum tumbler stainless warna hijau zaitun tutup bening tertinggal di ruang 304 GKB lantai 3 dekat jendela sisi barat.",
    pertanyaanVerifikasi: "Inisial dan tahun apa yang digrafir di bagian bawah botol?",
    jawabanRahasiaPlain: "R.P 2024",
    atributKhusus: {
      merek: "Corkcicle",
      warna: "Hijau Zaitun",
      bahan: "Stainless Steel",
      kapasitasMl: 500,
      ruang: "GKB 304",
    },
    waktuKejadian: "2026-11-25T08:15:00.000Z",
    fotoUrl: null,
    status: "MATCHED",
    createdAt: "2026-11-25T09:05:00.000Z",
    featured: true,
  },
  {
    id: 7,
    reporterId: 2,
    locationId: 3, // FT-03 (Pasangan cocok zona & kata kunci untuk Item #3 Kunci)
    tipe: "TEMUAN",
    namaBarang: "Remote Kunci Motor Keyless + Gantungan Kulit Cokelat",
    kategori: "Kunci",
    deskripsiPublik:
      "Ditemukan remote keyless hitam dengan gantungan kulit cokelat dan satu kunci tambahan di trotoar gerbang timur Fakultas Teknik. Saat ini diamankan di pos satpam FT.",
    pertanyaanVerifikasi: "Jenis sepeda motor dan huruf akhir pelat kendaraan pemilik kunci ini?",
    jawabanRahasiaPlain: "Vario 160 XZ",
    atributKhusus: {
      jenisKunci: "Keyless Remote",
      warna: "Hitam Cokelat",
      bahanGantungan: "Kulit",
      jumlahAnakKunci: 1,
      ruang: "Pos Keamanan FT",
    },
    waktuKejadian: "2026-11-25T07:35:00.000Z",
    fotoUrl: null,
    status: "OPEN",
    createdAt: "2026-11-25T07:40:00.000Z",
    featured: true,
  },
  {
    id: 8,
    reporterId: 8,
    locationId: 1, // FIK-01 (Pasangan kedua untuk Item #1 Charger)
    tipe: "HILANG",
    namaBarang: "Adaptor Charger Laptop USB-C 65W FIK",
    kategori: "Elektronik",
    deskripsiPublik:
      "Kehilangan kepala adaptor charger USB-C 65W warna putih bersama kabel braided saat berpindah dari Lab 302 ke ruang baca lantai 2 Gedung FIK.",
    pertanyaanVerifikasi: "Sebutkan goresan atau tanda stiker di sisi adaptor.",
    jawabanRahasiaPlain: "Stiker lingkaran biru",
    atributKhusus: {
      merek: "UGREEN",
      warna: "Putih",
      dayaWatt: 65,
      ruang: "Lab 302",
    },
    waktuKejadian: "2026-11-24T10:30:00.000Z",
    fotoUrl: null,
    status: "OPEN",
    createdAt: "2026-11-24T11:00:00.000Z",
    featured: true,
  },
  {
    id: 9,
    reporterId: 5,
    locationId: 4, // FEB-04
    tipe: "TEMUAN",
    namaBarang: "Tas Laptop Kanvas Abu-Abu 14 Inci",
    kategori: "Dompet/Tas",
    deskripsiPublik:
      "Sleeve tas laptop bahan kanvas warna abu-abu gelap ukuran 14 inci ditemukan di kursi ruang seminar lantai 2 Gedung FEB. Terdapat saku resleting depan.",
    pertanyaanVerifikasi: "Barang kecil apa yang tersimpan di dalam saku resleting depan tas?",
    jawabanRahasiaPlain: "Flashdisk Sandisk 32GB merah",
    atributKhusus: {
      merek: "Bodypack",
      warna: "Abu-Abu",
      bahan: "Kanvas",
      ukuranInci: 14,
      ruang: "Ruang Seminar FEB Lt. 2",
    },
    waktuKejadian: "2026-11-24T08:20:00.000Z",
    fotoUrl: null,
    status: "OPEN",
    createdAt: "2026-11-24T08:45:00.000Z",
    featured: true,
  },
  {
    id: 10,
    reporterId: 7,
    locationId: 6, // FISIP-06
    tipe: "HILANG",
    namaBarang: "Kalkulator Ilmiah Casio fx-991EX & Kotak Pensil",
    kategori: "Buku/ATK",
    deskripsiPublik:
      "Kalkulator ilmiah hitam dengan tutup geser berada di dalam kotak pensil kain warna biru dongker. Tertinggal di bangku deret belakang ruang FISIP 203 usai kuis statistika.",
    pertanyaanVerifikasi: "Nama panggilan atau stiker apa yang ditempel di balik tutup geser kalkulator?",
    jawabanRahasiaPlain: "Stiker kucing oranye Salsa",
    atributKhusus: {
      merek: "Casio",
      warna: "Hitam",
      judulAtauSeri: "fx-991EX ClassWiz",
      ruang: "FISIP 203",
    },
    waktuKejadian: "2026-11-24T06:00:00.000Z",
    fotoUrl: null,
    status: "OPEN",
    createdAt: "2026-11-24T06:30:00.000Z",
    featured: true,
  },
  {
    id: 11,
    reporterId: 6,
    locationId: 7, // KANTIN-07
    tipe: "TEMUAN",
    namaBarang: "Earphone TWS Putih Casing Silikon Hitam",
    kategori: "Elektronik",
    deskripsiPublik:
      "Wadah pengisi daya earphone TWS putih terbungkus casing silikon hitam polos dengan pengait carabiner kecil. Ditemukan di meja tengah Kantin Pujasera dekat stan jus.",
    pertanyaanVerifikasi: "Sebutkan merek TWS dan nama perangkat Bluetooth yang muncul saat dipasangkan.",
    jawabanRahasiaPlain: "Soundcore R50i Bagas",
    atributKhusus: {
      merek: "Soundcore",
      warna: "Hitam",
      ruang: "Meja Tengah Pujasera",
    },
    waktuKejadian: "2026-11-23T06:40:00.000Z",
    fotoUrl: null,
    status: "CLAIMED",
    createdAt: "2026-11-23T07:05:00.000Z",
    featured: true,
  },
  {
    id: 12,
    reporterId: 2,
    locationId: 9, // MASJID-09
    tipe: "TEMUAN",
    namaBarang: "Kacamata Frame Titanium Persegi & Hardcase",
    kategori: "Aksesoris",
    deskripsiPublik:
      "Kacamata minus dengan gagang logam tipis abu-abu tersimpan di dalam hardcase kain hitam. Ditemukan di rak samping tempat wudu putra Masjid Istiqomah.",
    pertanyaanVerifikasi: "Warna kain pembersih lensa dan nama optik di sisi dalam hardcase?",
    jawabanRahasiaPlain: "Kain kuning Optik Melawai",
    atributKhusus: {
      merek: "Optik Melawai",
      warna: "Abu-Abu",
      bahan: "Titanium",
      ruang: "Serambi Masjid Istiqomah",
    },
    waktuKejadian: "2026-11-22T05:30:00.000Z",
    fotoUrl: null,
    status: "RETURNED",
    createdAt: "2026-11-22T05:50:00.000Z",
    featured: true,
  },
] as const;

// ============================================================================
// Fungsi Utilitas Waktu & Semester Akademik (Untuk ETL & Dimensi Waktu Bab 13)
// ============================================================================

const INDONESIAN_MONTHS: readonly string[] = [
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
];

export function getIndonesianMonthName(month1To12: number): string {
  const index = Math.max(0, Math.min(11, Math.floor(month1To12) - 1));
  return INDONESIAN_MONTHS[index];
}

export function getAcademicSemester(isoDate: string): string {
  const d = new Date(isoDate);
  const year = d.getUTCFullYear();
  const month = d.getUTCMonth() + 1;
  if (month >= 8) {
    return `Ganjil ${year}/${year + 1}`;
  }
  if (month === 1) {
    return `Ganjil ${year - 1}/${year}`;
  }
  return `Genap ${year - 1}/${year}`;
}

// ============================================================================
// Generator Deterministik ~160 Catatan Historis (Lintas 3 Semester & 9 Gedung)
// ============================================================================

function createMulberry32(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

interface ItemTemplate {
  readonly kategori: SeedItemCategory;
  readonly nama: string;
  readonly deskripsi: string;
  readonly pertanyaan: string;
  readonly jawabanPrefix: string;
  readonly attrs: SeedItemAttributes;
}

const HISTORICAL_TEMPLATES: readonly ItemTemplate[] = [
  {
    kategori: "Elektronik",
    nama: "Flashdisk USB 3.2 64GB Metal",
    deskripsi: "Flashdisk bodi logam perak tanpa tutup tertinggal di port komputer meja praktikum.",
    pertanyaan: "Sebutkan nama folder utama yang tersimpan di root flashdisk ini.",
    jawabanPrefix: "Folder Praktikum",
    attrs: { merek: "SanDisk", warna: "Perak", kapasitasGb: 64 },
  },
  {
    kategori: "Elektronik",
    nama: "Mouse Wireless Silent Hitam",
    deskripsi: "Tetikus nirkabel warna hitam matte lengkap dengan dongle USB tersimpan di kompartemen baterai.",
    pertanyaan: "Merek baterai yang terpasang di dalam mouse dan warna stiker di bagian bawah?",
    jawabanPrefix: "Alkaline stiker",
    attrs: { merek: "Logitech", warna: "Hitam", konektivitas: "2.4GHz" },
  },
  {
    kategori: "Elektronik",
    nama: "Powerbank 10000mAh Fast Charging",
    deskripsi: "Powerbank persegi tipis warna hitam dengan indikator LED persentase daya di sudut atas.",
    pertanyaan: "Sebutkan merek powerbank dan kapasitas port output USB-C.",
    jawabanPrefix: "Baseus 20W",
    attrs: { merek: "Baseus", warna: "Hitam", dayaWatt: 20 },
  },
  {
    kategori: "Elektronik",
    nama: "Adaptor Charger Laptop 45W USB-C",
    deskripsi: "Adaptor daya laptop hitam dengan kabel terikat velcro di dekat stopkontak dinding kelas.",
    pertanyaan: "Merek laptop asal adaptor ini dan inisial pada label kabel?",
    jawabanPrefix: "Lenovo label",
    attrs: { merek: "Lenovo", warna: "Hitam", dayaWatt: 45 },
  },
  {
    kategori: "Elektronik",
    nama: "Headset Kabel Over-Ear Hitam",
    deskripsi: "Headset kabel jack 3.5mm warna hitam dengan bantalan telinga empuk tertinggal di meja diskusi.",
    pertanyaan: "Merek headset dan ciri lecet kecil pada sisi headband?",
    jawabanPrefix: "Audio-Technica sisi",
    attrs: { merek: "Audio-Technica", warna: "Hitam", konektivitas: "Jack 3.5mm" },
  },
  {
    kategori: "Dokumen/KTM",
    nama: "KTM Mahasiswa UPNVJT",
    deskripsi: "Kartu Tanda Mahasiswa UPNVJT terjatuh di selasar tanpa tempat kartu.",
    pertanyaan: "Sebutkan 4 digit terakhir NPM dan tahun angkatan pada KTM tersebut.",
    jawabanPrefix: "NPM akhir",
    attrs: { jenisDokumen: "KTM UPNVJT", warna: "Hijau Kuning", bahan: "PVC" },
  },
  {
    kategori: "Dokumen/KTM",
    nama: "Map Kancing Transparan Berisi Berkas KRS",
    deskripsi: "Map plastik kancing warna biru bening berisi lembaran KRS dan fotokopi transkrip nilai.",
    pertanyaan: "Tuliskan nama dosen wali yang tertera di lembar KRS paling atas.",
    jawabanPrefix: "Dosen wali",
    attrs: { jenisDokumen: "Berkas Akademik", warna: "Biru Bening", bahan: "Plastik" },
  },
  {
    kategori: "Dokumen/KTM",
    nama: "Card Holder Lanyard Kampus & Kartu E-Money",
    deskripsi: "Tempat kartu gantung dengan tali lanyard warna hijau tua berisi satu kartu uang elektronik.",
    pertanyaan: "Sebutkan nama bank penerbit kartu di balik slot utama.",
    jawabanPrefix: "Mandiri desain",
    attrs: { jenisDokumen: "Kartu Akses", warna: "Hijau Tua", bahan: "Kulit Sintetis" },
  },
  {
    kategori: "Kunci",
    nama: "Kunci Motor Honda Gantungan Akrilik",
    deskripsi: "Satu anak kunci motor konvensional terpasang pada gantungan akrilik bening dan ring besi.",
    pertanyaan: "Gambar atau tulisan apa yang tercetak pada gantungan akrilik?",
    jawabanPrefix: "Logo himpunan",
    attrs: { jenisKunci: "Kunci Kontak", warna: "Hitam Perak", bahanGantungan: "Akrilik", jumlahAnakKunci: 1 },
  },
  {
    kategori: "Kunci",
    nama: "Gantungan Kunci Kos 3 Anak Kunci",
    deskripsi: "Rangkaian tiga anak kunci kamar dan gembok terikat pada gantungan tali paracord hijau zaitun.",
    pertanyaan: "Nomor kamar yang tertulis pada penanda plastik kecil di ring kunci?",
    jawabanPrefix: "Kamar nomor",
    attrs: { jenisKunci: "Kunci Gembok", warna: "Hijau Zaitun", bahanGantungan: "Paracord", jumlahAnakKunci: 3 },
  },
  {
    kategori: "Kunci",
    nama: "Remote Keyless Yamaha & Sarung Silikon",
    deskripsi: "Remote keyless motor dibungkus sarung silikon biru dongker ditemukan dekat tangga akses.",
    pertanyaan: "Tipe motor dan warna pengait logam pada ujung sarung kunci?",
    jawabanPrefix: "NMAX pengait",
    attrs: { jenisKunci: "Keyless Remote", warna: "Biru Dongker", bahanGantungan: "Silikon", jumlahAnakKunci: 1 },
  },
  {
    kategori: "Dompet/Tas",
    nama: "Dompet Lipat Kanvas Hitam",
    deskripsi: "Dompet lipat dua bahan kanvas hitam dengan perekat velcro tertinggal di kursi ruang tunggu.",
    pertanyaan: "Sebutkan kartu keanggotaan atau struk khusus di dalam kompartemen tengah.",
    jawabanPrefix: "Kartu perpus",
    attrs: { merek: "Eiger", warna: "Hitam", bahan: "Kanvas" },
  },
  {
    kategori: "Dompet/Tas",
    nama: "Pouch Kabel & Adaptor Bahan Nylon",
    deskripsi: "Tas organizer kecil warna abu-abu berisi beberapa kabel pengisi daya dan adapter USB.",
    pertanyaan: "Sebutkan jumlah kabel di dalam pouch dan warna kepala colokan paling besar.",
    jawabanPrefix: "Tiga kabel",
    attrs: { merek: "UGREEN", warna: "Abu-Abu", bahan: "Nylon" },
  },
  {
    kategori: "Dompet/Tas",
    nama: "Tote Bag Kanvas Krem Bermotif Tipografi",
    deskripsi: "Tas jinjing kain kanvas warna krem berisi buku tulis dan botol minum kecil.",
    pertanyaan: "Judul buku atau warna map yang ada di dalam tote bag tersebut?",
    jawabanPrefix: "Buku Basis Data",
    attrs: { merek: "Lokal Kampus", warna: "Krem", bahan: "Kanvas" },
  },
  {
    kategori: "Aksesoris",
    nama: "Tumbler Stainless Hitam Matte 600ml",
    deskripsi: "Botol minum vakum warna hitam doff dengan tutup ulir pegangan karet tertinggal di meja pojok.",
    pertanyaan: "Sebutkan merek tumbler dan tanda stiker kecil di bagian samping bawah.",
    jawabanPrefix: "LocknLock stiker",
    attrs: { merek: "LocknLock", warna: "Hitam", bahan: "Stainless Steel", kapasitasMl: 600 },
  },
  {
    kategori: "Aksesoris",
    nama: "Payung Lipat Otomatis Biru Dongker",
    deskripsi: "Payung lipat tiga warna biru dongker beserta sarung kainnya tertinggal di rak payung pintu masuk.",
    pertanyaan: "Warna tombol buka-tutup pada gagang payung dan inisial di tali pergelangan?",
    jawabanPrefix: "Tombol perak",
    attrs: { merek: "Sakura", warna: "Biru Dongker", bahan: "Poliester" },
  },
  {
    kategori: "Aksesoris",
    nama: "Jam Tangan Digital Strap Resin Hitam",
    deskripsi: "Jam tangan digital klasik bertali resin hitam ditemukan di tepi wastafel gedung.",
    pertanyaan: "Sebutkan kode seri kecil di sisi atas layar jam tangan tersebut.",
    jawabanPrefix: "F-91W seri",
    attrs: { merek: "Casio", warna: "Hitam", bahan: "Resin" },
  },
  {
    kategori: "Aksesoris",
    nama: "Kacamata Baca Frame Bulat Cokelat",
    deskripsi: "Kacamata berlensa antiradiasi dengan bingkai plastik cokelat kura-kura tanpa wadah.",
    pertanyaan: "Perkiraan ukuran minus dan warna bantalan hidung pada bingkai?",
    jawabanPrefix: "Minus 1.50",
    attrs: { merek: "Optik Seis", warna: "Cokelat", bahan: "Asetat" },
  },
  {
    kategori: "Buku/ATK",
    nama: "Modul Praktikum Basis Data Lanjut Jilid Spiral",
    deskripsi: "Diktat praktikum berjilid spiral hitam dengan sampul plastik bening dan catatan pena stabilo.",
    pertanyaan: "Tuliskan nama lengkap dan kelas yang tertulis di pojok kanan halaman pertama.",
    jawabanPrefix: "Kelas IF-B",
    attrs: { merek: "Cetakan FIK", warna: "Putih Hitam", judulAtauSeri: "Modul IF221114" },
  },
  {
    kategori: "Buku/ATK",
    nama: "Binder Kulit Sintetis A5 Hijau Tua",
    deskripsi: "Binder ring 20 ukuran A5 warna hijau tua berisi kertas catatan bergaris dan pembatas warna.",
    pertanyaan: "Mata kuliah apa yang tertulis pada pembatas tab pertama di dalam binder?",
    jawabanPrefix: "Tab Struktur Data",
    attrs: { merek: "Bantex", warna: "Hijau Tua", judulAtauSeri: "Binder A5" },
  },
  {
    kategori: "Buku/ATK",
    nama: "Kotak Pensil Kanvas Krem & Spidol Papan Tulis",
    deskripsi: "Kotak alat tulis resleting warna krem berisi pena gel, penggaris besi 15cm, dan penghapus.",
    pertanyaan: "Merek pena utama dan warna stabilo yang ada di dalam kotak pensil?",
    jawabanPrefix: "Zebra Sarasa",
    attrs: { merek: "Joyko", warna: "Krem", judulAtauSeri: "Set ATK Kuliah" },
  },
];

// Bobot lokasi agar Gedung FIK, GKB, Perpus, FT, dan FEB memiliki densitas lebih realistis
const WEIGHTED_LOCATION_IDS: readonly number[] = [
  1, 1, 1, 1, // FIK-01
  2, 2, 2, 2, // GKB-02
  3, 3, 3,    // FT-03
  4, 4, 4,    // FEB-04
  5, 5, 5,    // PERPUS-05
  6, 6,       // FISIP-06
  7, 7, 7,    // KANTIN-07
  8, 8,       // PARKIR-08
  9, 9,       // MASJID-09
];

const ROOM_HINTS_BY_LOCATION: Record<number, readonly string[]> = {
  1: ["Lab 301", "Lab 302", "Lab 204", "Ruang FIK 102", "Selasar FIK Lt. 2"],
  2: ["GKB 201", "GKB 304", "GKB 405", "Selasar GKB Lt. 1", "Tangga Barat GKB"],
  3: ["FT 104", "Lab Proses FT", "Koridor FT Lt. 2", "Ruang Gambar FT"],
  4: ["FEB 202", "Aula FEB", "Ruang Baca FEB", "Koridor Akuntansi"],
  5: ["Perpus Lt. 1", "Perpus Lt. 2", "Area Loker Perpus", "Meja Referensi"],
  6: ["FISIP 105", "FISIP 203", "Gazebo FISIP", "Selasar Komunikasi"],
  7: ["Meja Tengah Pujasera", "Stan Kopi Pujasera", "Selasar Barat Kantin"],
  8: ["Blok A Parkiran FT", "Blok B Parkiran FT", "Pintu Keluar Parkir"],
  9: ["Serambi Masjid", "Area Wudu Putra", "Area Wudu Putri", "Rak Sepatu"],
};

const REJECT_REASONS: readonly string[] = [
  "Jawaban verifikasi belum sesuai dengan ciri fisik barang yang tercatat pelapor.",
  "Kronologi waktu kehilangan tidak cocok dengan waktu penemuan di lokasi gedung.",
  "Detail merek dan tanda khusus pada bukti kepemilikan berbeda dengan barang fisik.",
];

const APPROVE_NOTES: readonly string[] = [
  "KTM dan jawaban verifikasi cocok. Barang diserahkan langsung di pos keamanan gedung.",
  "Pelapor mengonfirmasi kecocokan ciri khusus. Serah terima selesai dengan tanda terima.",
  "Verifikasi oleh Petugas Kampus tuntas. Pemilik menunjukkan bukti pendukung yang sah.",
];

/**
 * Menghasilkan dataset deterministik lengkap (~160 barang lintas 3 semester, klaim, dan log WAL berurutan).
 * Nilai seed default (20261114) menjamin hasil identik di seluruh lingkungan lokal dan Supabase.
 */
export function generateSeedDataset(options?: {
  historicalCount?: number;
  seed?: number;
}): SeedDataset {
  const historicalCount = options?.historicalCount ?? 148;
  const rng = createMulberry32(options?.seed ?? 20261114);

  const items: SeedItem[] = [...FEATURED_ITEMS];
  const claims: SeedClaim[] = [];
  const walLogs: SeedWalLog[] = [];

  // Rentang waktu historis lintas 3 semester akademik:
  // 2025-09-02 sampai 2026-11-21 (sebelum 12 barang unggulan pada 22-25 Nov 2026)
  const semesterRanges: readonly { startMs: number; endMs: number; share: number }[] = [
    {
      // Ganjil 2025/2026
      startMs: Date.parse("2025-09-02T01:00:00.000Z"),
      endMs: Date.parse("2026-01-28T10:00:00.000Z"),
      share: 0.32,
    },
    {
      // Genap 2025/2026
      startMs: Date.parse("2026-02-03T01:00:00.000Z"),
      endMs: Date.parse("2026-07-24T10:00:00.000Z"),
      share: 0.36,
    },
    {
      // Ganjil 2026/2027 (sebelum 22 Nov 2026)
      startMs: Date.parse("2026-08-18T01:00:00.000Z"),
      endMs: Date.parse("2026-11-21T11:00:00.000Z"),
      share: 0.32,
    },
  ];

  const studentIds = [1, 3, 4, 5, 6, 7, 8, 9];
  const staffIds = [2, 10];

  for (let i = 0; i < historicalCount; i++) {
    const id = FEATURED_ITEMS.length + i + 1;
    const template = HISTORICAL_TEMPLATES[Math.floor(rng() * HISTORICAL_TEMPLATES.length)];
    const locationId = WEIGHTED_LOCATION_IDS[Math.floor(rng() * WEIGHTED_LOCATION_IDS.length)];
    const rooms = ROOM_HINTS_BY_LOCATION[locationId] ?? ["Area Gedung"];
    const ruang = rooms[Math.floor(rng() * rooms.length)];

    // Tentukan semester secara proporsional
    const semRoll = rng();
    const semIndex =
      semRoll < semesterRanges[0].share
        ? 0
        : semRoll < semesterRanges[0].share + semesterRanges[1].share
          ? 1
          : 2;
    const range = semesterRanges[semIndex];
    const eventMs = Math.floor(range.startMs + rng() * (range.endMs - range.startMs));
    const createdMs = eventMs + Math.floor((15 + rng() * 90) * 60 * 1000);

    const tipe: SeedItemType = rng() < 0.52 ? "TEMUAN" : "HILANG";
    const reporterPool = tipe === "TEMUAN" && rng() < 0.2 ? staffIds : studentIds;
    const reporterId = reporterPool[Math.floor(rng() * reporterPool.length)];

    // Distribusi status realistis: semester lama mayoritas RETURNED, semester berjalan punya OPEN/MATCHED/CLAIMED
    let status: SeedItemStatus;
    const statusRoll = rng();
    if (semIndex < 2) {
      if (statusRoll < 0.78) {
        status = "RETURNED";
      } else if (statusRoll < 0.92) {
        status = "OPEN";
      } else {
        status = "MATCHED";
      }
    } else {
      if (statusRoll < 0.42) {
        status = "RETURNED";
      } else if (statusRoll < 0.76) {
        status = "OPEN";
      } else if (statusRoll < 0.9) {
        status = "MATCHED";
      } else {
        status = "CLAIMED";
      }
    }

    const locMeta = SEED_LOCATIONS.find((l) => l.id === locationId)!;
    const codeTag = String(100 + id);
    const jawabanRahasiaPlain = `${template.jawabanPrefix} ${codeTag}`;

    items.push({
      id,
      reporterId,
      locationId,
      tipe,
      namaBarang: `${template.nama} (${locMeta.shortName})`,
      kategori: template.kategori,
      deskripsiPublik: `${template.deskripsi} Tercatat di area ${ruang}, ${locMeta.namaGedung}.`,
      pertanyaanVerifikasi: template.pertanyaan,
      jawabanRahasiaPlain,
      atributKhusus: {
        ...template.attrs,
        ruang,
      },
      waktuKejadian: new Date(eventMs).toISOString(),
      fotoUrl: null,
      status,
      createdAt: new Date(createdMs).toISOString(),
      featured: false,
    });
  }

  // ============================================================================
  // Klaim Unggulan & Klaim Historis (untuk Antrean Klaim & durasi kembali OLAP)
  // ============================================================================
  let nextClaimId = 1;

  // Klaim PENDING #1: Item #4 (Dompet Kulit & KTM) dengan jawaban COCOK (siap demo Setujui!)
  claims.push({
    id: nextClaimId++,
    itemId: 4,
    claimantId: 9, // Keisha (NPM 23031010142)
    buktiKepemilikan:
      "KTM di slot depan atas nama saya sendiri dengan NPM akhir 0142 program studi Teknik Kimia. Terakhir saya belajar di meja dekat rak referensi lantai 2 pagi ini.",
    jawabanVerifikasiUser: "0142 Teknik Kimia",
    catatanPetugas: null,
    statusKlaim: "PENDING",
    createdAt: "2026-11-25T06:40:00.000Z",
    resolvedAt: null,
  });

  // Klaim PENDING #2: Item #11 (Earphone TWS) dengan jawaban BELUM COCOK (siap demo Tolak!)
  claims.push({
    id: nextClaimId++,
    itemId: 11,
    claimantId: 4,
    buktiKepemilikan:
      "Saya sempat kehilangan TWS putih di sekitar Kantin Pujasera dua hari lalu, kemungkinan milik saya.",
    jawabanVerifikasiUser: "Xiaomi Buds Dimas",
    catatanPetugas: null,
    statusKlaim: "PENDING",
    createdAt: "2026-11-24T04:15:00.000Z",
    resolvedAt: null,
  });

  // Klaim APPROVED #3: Item #12 (Kacamata Masjid Istiqomah)
  claims.push({
    id: nextClaimId++,
    itemId: 12,
    claimantId: 8,
    buktiKepemilikan:
      "Hardcase hitam dengan kain kuning Optik Melawai. Saya lupa mengambilnya dari rak samping tempat wudu seusai salat Duhur.",
    jawabanVerifikasiUser: "Kain kuning Optik Melawai",
    catatanPetugas: "Jawaban verifikasi cocok dan pemilik memperlihatkan resep lensa di ponsel.",
    statusKlaim: "APPROVED",
    createdAt: "2026-11-22T07:20:00.000Z",
    resolvedAt: "2026-11-22T09:10:00.000Z",
  });

  // Bangun klaim deterministik untuk item historis
  for (const item of items) {
    if (item.featured) continue;

    const claimantCandidates = studentIds.filter((uid) => uid !== item.reporterId);
    const claimantId = claimantCandidates[Math.floor(rng() * claimantCandidates.length)];
    const baseMs = Date.parse(item.createdAt);

    if (item.status === "RETURNED") {
      // Sesekali tambahkan satu klaim ditolak sebelumnya untuk realisme audit
      if (rng() < 0.14) {
        const wrongClaimant =
          claimantCandidates[(claimantCandidates.indexOf(claimantId) + 1) % claimantCandidates.length];
        const rejCreated = baseMs + Math.floor((1 + rng() * 3) * 3600 * 1000);
        const rejResolved = rejCreated + Math.floor((0.5 + rng() * 2) * 3600 * 1000);
        claims.push({
          id: nextClaimId++,
          itemId: item.id,
          claimantId: wrongClaimant,
          buktiKepemilikan: "Saya merasa kehilangan barang serupa di gedung ini pada minggu yang sama.",
          jawabanVerifikasiUser: "Tidak ingat detail pasti",
          catatanPetugas: REJECT_REASONS[Math.floor(rng() * REJECT_REASONS.length)],
          statusKlaim: "REJECTED",
          createdAt: new Date(rejCreated).toISOString(),
          resolvedAt: new Date(rejResolved).toISOString(),
        });
      }

      const claimCreated = baseMs + Math.floor((1.2 + rng() * 14) * 3600 * 1000);
      const resolveDelayHours = 0.8 + rng() * 10;
      const claimResolved = claimCreated + Math.floor(resolveDelayHours * 3600 * 1000);
      claims.push({
        id: nextClaimId++,
        itemId: item.id,
        claimantId,
        buktiKepemilikan: `Pemilik dapat menyebutkan ciri khusus dan menunjukkan foto/kronologi penggunaan ${item.namaBarang}.`,
        jawabanVerifikasiUser: item.jawabanRahasiaPlain,
        catatanPetugas: APPROVE_NOTES[Math.floor(rng() * APPROVE_NOTES.length)],
        statusKlaim: "APPROVED",
        createdAt: new Date(claimCreated).toISOString(),
        resolvedAt: new Date(claimResolved).toISOString(),
      });
    } else if (item.status === "CLAIMED") {
      const claimCreated = baseMs + Math.floor((1 + rng() * 8) * 3600 * 1000);
      const isMatching = rng() < 0.7;
      claims.push({
        id: nextClaimId++,
        itemId: item.id,
        claimantId,
        buktiKepemilikan: `Saya pemilik ${item.namaBarang} yang tertinggal di lokasi tersebut dan siap mencocokkan fisik di pos keamanan.`,
        jawabanVerifikasiUser: isMatching ? item.jawabanRahasiaPlain : "Ciri berbeda belum pasti",
        catatanPetugas: null,
        statusKlaim: "PENDING",
        createdAt: new Date(claimCreated).toISOString(),
        resolvedAt: null,
      });
    }
  }

  // ============================================================================
  // Log WAL Berurutan (item_logs) untuk Lab Bab 4 (LSN 1001.. kronologis ketat)
  // ============================================================================
  type PendingTxBatch = {
    readonly sortMs: number;
    readonly entries: readonly Omit<SeedWalLog, "id" | "lsn" | "txId">[];
    readonly fixedTxId?: string;
  };

  const pendingBatches: PendingTxBatch[] = [];

  // 1. Checkpoint awal sistem sebelum rentang barang unggulan
  pendingBatches.push({
    sortMs: Date.parse("2026-11-20T00:00:00.000Z"),
    fixedTxId: "TX-SYS-0001",
    entries: [
      {
        opType: "CHECKPOINT",
        itemId: null,
        actorId: 10,
        statusSebelum: null,
        statusSesudah: "SYNCED",
        catatan: "Checkpoint berkala PostgreSQL setelah migrasi arsip semester Genap 2025/2026.",
        createdAt: "2026-11-20T00:00:00.000Z",
      },
    ],
  });

  // 2. Satu transaksi ABORT + CLR historis sebagai contoh nyata pemulihan Bab 4
  pendingBatches.push({
    sortMs: Date.parse("2026-11-21T14:00:00.000Z"),
    entries: [
      {
        opType: "BEGIN",
        itemId: 13,
        actorId: 7,
        statusSebelum: "OPEN",
        statusSesudah: "OPEN",
        catatan: "Memulai transaksi klaim ganda pada laporan historis #13.",
        createdAt: "2026-11-21T14:00:00.000Z",
      },
      {
        opType: "UPDATE",
        itemId: 13,
        actorId: 7,
        statusSebelum: "OPEN",
        statusSesudah: "CLAIMED",
        catatan: "Percobaan ubah status ke CLAIMED sebelum validasi bukti gagal.",
        createdAt: "2026-11-21T14:00:02.000Z",
      },
      {
        opType: "CLR",
        itemId: 13,
        actorId: 7,
        statusSebelum: "CLAIMED",
        statusSesudah: "OPEN",
        catatan:
          "Compensation Log Record mengembalikan status barang #13 ke OPEN (UndoNextLSN tercatat).",
        createdAt: "2026-11-21T14:00:04.000Z",
      },
      {
        opType: "ABORT",
        itemId: 13,
        actorId: 7,
        statusSebelum: "OPEN",
        statusSesudah: "OPEN",
        catatan: "Transaksi klaim dibatalkan atomik; integritas baris tabel items tetap terjaga.",
        createdAt: "2026-11-21T14:00:05.000Z",
      },
    ],
  });

  // 3. Kumpulkan seluruh transaksi barang unggulan & klaimnya
  for (const item of FEATURED_ITEMS) {
    const baseMs = Date.parse(item.createdAt);

    pendingBatches.push({
      sortMs: baseMs,
      entries: [
        {
          opType: "BEGIN",
          itemId: item.id,
          actorId: item.reporterId,
          statusSebelum: null,
          statusSesudah: "OPEN",
          catatan: `Mulai transaksi pelaporan ${item.tipe} untuk ${item.namaBarang}.`,
          createdAt: new Date(baseMs).toISOString(),
        },
        {
          opType: "UPDATE",
          itemId: item.id,
          actorId: item.reporterId,
          statusSebelum: null,
          statusSesudah: "OPEN",
          catatan: `INSERT items #${item.id} lengkap dengan hash jawaban rahasia dan atribut JSONB.`,
          createdAt: new Date(baseMs + 1000).toISOString(),
        },
        {
          opType: "COMMIT",
          itemId: item.id,
          actorId: item.reporterId,
          statusSebelum: "OPEN",
          statusSesudah: "OPEN",
          catatan: `Commit laporan #${item.id} (${item.kategori}) di lokasi ID ${item.locationId}.`,
          createdAt: new Date(baseMs + 2000).toISOString(),
        },
      ],
    });

    if (item.status === "MATCHED") {
      const matchMs = baseMs + 120_000;
      pendingBatches.push({
        sortMs: matchMs,
        entries: [
          {
            opType: "BEGIN",
            itemId: item.id,
            actorId: item.reporterId,
            statusSebelum: "OPEN",
            statusSesudah: "MATCHED",
            catatan: `Pencocokan otomatis mendeteksi kandidat pasangan untuk barang #${item.id}.`,
            createdAt: new Date(matchMs).toISOString(),
          },
          {
            opType: "UPDATE",
            itemId: item.id,
            actorId: item.reporterId,
            statusSebelum: "OPEN",
            statusSesudah: "MATCHED",
            catatan: `Status barang #${item.id} diperbarui menjadi MATCHED.`,
            createdAt: new Date(matchMs + 1000).toISOString(),
          },
          {
            opType: "COMMIT",
            itemId: item.id,
            actorId: item.reporterId,
            statusSebelum: "OPEN",
            statusSesudah: "MATCHED",
            catatan: `Commit status MATCHED pada barang #${item.id}.`,
            createdAt: new Date(matchMs + 2000).toISOString(),
          },
        ],
      });
    }

    const itemClaims = claims.filter((c) => c.itemId === item.id);
    for (const claim of itemClaims) {
      const cMs = Date.parse(claim.createdAt);
      pendingBatches.push({
        sortMs: cMs,
        entries: [
          {
            opType: "BEGIN",
            itemId: item.id,
            actorId: claim.claimantId,
            statusSebelum: "OPEN",
            statusSesudah: "CLAIMED",
            catatan: `Pengajuan klaim #${claim.id} pada barang #${item.id}.`,
            createdAt: new Date(cMs).toISOString(),
          },
          {
            opType: "UPDATE",
            itemId: item.id,
            actorId: claim.claimantId,
            statusSebelum: "OPEN",
            statusSesudah: "CLAIMED",
            catatan: `INSERT claims #${claim.id} dan ubah status barang #${item.id} menjadi CLAIMED.`,
            createdAt: new Date(cMs + 1000).toISOString(),
          },
          {
            opType: "COMMIT",
            itemId: item.id,
            actorId: claim.claimantId,
            statusSebelum: "OPEN",
            statusSesudah: "CLAIMED",
            catatan: `Commit klaim #${claim.id}; menunggu verifikasi pelapor atau petugas.`,
            createdAt: new Date(cMs + 2000).toISOString(),
          },
        ],
      });

      if (claim.statusKlaim === "APPROVED" && claim.resolvedAt) {
        const rMs = Date.parse(claim.resolvedAt);
        pendingBatches.push({
          sortMs: rMs,
          entries: [
            {
              opType: "BEGIN",
              itemId: item.id,
              actorId: 2,
              statusSebelum: "CLAIMED",
              statusSesudah: "RETURNED",
              catatan: `Petugas memverifikasi serah terima klaim #${claim.id} untuk barang #${item.id}.`,
              createdAt: new Date(rMs).toISOString(),
            },
            {
              opType: "UPDATE",
              itemId: item.id,
              actorId: 2,
              statusSebelum: "CLAIMED",
              statusSesudah: "RETURNED",
              catatan: `UPDATE claims #${claim.id} = APPROVED dan items #${item.id} = RETURNED.`,
              createdAt: new Date(rMs + 1000).toISOString(),
            },
            {
              opType: "COMMIT",
              itemId: item.id,
              actorId: 2,
              statusSebelum: "CLAIMED",
              statusSesudah: "RETURNED",
              catatan: `Commit serah terima barang #${item.id} selesai.`,
              createdAt: new Date(rMs + 2000).toISOString(),
            },
          ],
        });
      }
    }
  }

  // 4. Checkpoint terakhir setelah seluruh transaksi unggulan
  pendingBatches.push({
    sortMs: Date.parse("2026-11-25T10:00:00.000Z"),
    fixedTxId: "TX-SYS-0002",
    entries: [
      {
        opType: "CHECKPOINT",
        itemId: null,
        actorId: 2,
        statusSebelum: null,
        statusSesudah: "SYNCED",
        catatan: "Fuzzy checkpoint selesai: seluruh halaman kotor sampai LSN terakhir telah disinkronkan.",
        createdAt: "2026-11-25T10:00:00.000Z",
      },
    ],
  });

  // Urutkan seluruh batch berdasarkan waktu agar LSN dan createdAt naik monoton
  pendingBatches.sort((a, b) => a.sortMs - b.sortMs);

  let nextLogId = 1;
  let nextLsn = 1001;
  let txCounter = 1001;

  for (const batch of pendingBatches) {
    const txId = batch.fixedTxId ?? `TX-${txCounter++}`;
    for (const entry of batch.entries) {
      walLogs.push({
        id: nextLogId++,
        lsn: nextLsn++,
        txId,
        ...entry,
      });
    }
  }

  return {
    locations: SEED_LOCATIONS,
    categories: SEED_CATEGORIES,
    users: SEED_USERS,
    items,
    claims,
    walLogs,
  };
}

/** Dataset siap pakai (160 barang lintas 3 semester, klaim, dan log WAL berurutan). */
export const DEFAULT_SEED_DATASET: SeedDataset = generateSeedDataset();
