# FindIt UPNVJT — PRD & Rencana Implementasi Portal Lost & Found Digital Kampus

Website operasional Lost & Found khusus lingkungan kampus **UPN "Veteran" Jawa Timur** berbasis **PostgreSQL (Supabase)** dan di-deploy di **Vercel**. Aplikasi ini menyelesaikan kebutuhan nyata mahasiswa dan petugas kampus dalam melaporkan, mencari, mencocokkan, memverifikasi klaim, serta memantau rekap pengembalian barang hilang dan temuan secara cepat, aman, dan transparan.

---

## Tinjauan Produk & Keputusan Utama

> [!IMPORTANT]
> Dokumen ini berfokus **penuh pada implementasi produk operasional FindIt UPNVJT** (tanpa materi atau halaman simulator mata kuliah). Seluruh kapabilitas teknis database (transaksi ACID, indeks PostgreSQL, audit trail, dan agregasi analitik) bekerja langsung di balik layar untuk mendukung performa, keandalan, dan pelaporan operasional kampus.

- **Fokus Aplikasi**: **Portal Lost & Found Digital Kampus UPNVJT** — menggabungkan halaman beranda kampus interaktif, katalog pencarian cepat per gedung, pelaporan & pencocokan otomatis, verifikasi klaim rahasia, riwayat audit serah terima, serta dasbor statistik operasional kampus.
- **Strategi Database & Hosting**: **Supabase PostgreSQL (Drizzle ORM + `pg.Pool`)** dengan target deployment **Vercel** (Frontend SPA React 19 + Vite di Edge CDN + Backend API melalui **Vercel Serverless Functions `/api/*`**). Memakai `DATABASE_URL` (Supabase Pooler) untuk runtime serverless dan `DIRECT_URL` untuk migrasi `drizzle-kit` serta seeding.
- **Ruang Fitur & Peta Halaman Utama (Selaras Figma `findit-bdl`)**:
  1. **Beranda Kampus & Peta Sektor UPNVJT (`/`)** — Pencarian barang langsung di hero, peta interaktif 9 zona gedung kampus dengan pratinjau temuan terbaru, metrik operasional real-time, piringan laporan terbaru, serta panduan visual alur penemuan & verifikasi aman.
  2. **Katalog Barang, Detail & Ajukan Klaim (`/katalog`)** — Pencarian cepat berbasis indeks PostgreSQL, dropdown filter 9 gedung UPNVJT (`FIK`, `GKB`, `FT`, `FEB`, `Perpustakaan`, `Kantin`, dll.), tab `Semua / Temuan / Hilang`, filter kategori, panel **Detail Barang** dengan linimasa status & *Suggested Matches*, serta modal **Ajukan Klaim Kepemilikan**.
  3. **Pelaporan Barang Hilang & Temuan (`/lapor`)** — Mendukung laporan **Barang Hilang** dan **Barang Temuan** lengkap dengan Kategori, dropdown 9 Gedung UPNVJT, Tanggal kejadian, Deskripsi, Foto opsional (`4:3`), atribut khusus (`jsonb`), serta **Pertanyaan & Jawaban Verifikasi Rahasia** (di-hash di server agar anti-klaim palsu).
  4. **Antrean Klaim (`/klaim`)** — Daftar klaim masuk & status verifikasi (*Sudah Terverifikasi*, *Sedang Diverifikasi*, *Verifikasi Ditolak*) dilengkapi bukti kepemilikan pengklaim, indikator kecocokan jawaban rahasia, dan aksi atomik **Setujui / Tolak** bagi pelapor atau petugas kampus.
  5. **Tentang Kami (`/tentang`)** — Profil tim pengembang FindIt UPNVJT, misi layanan kampus, dan informasi kontak bantuan (`findit@student.upnjatim.ac.id`).
  6. **Akun & Autentikasi (`/login`, `/register`, `/profil`)** — Halaman Masuk & Registrasi mandiri (Nama, NPM/NIM, Email Kampus, Jenis Kelamin, Fakultas, Nomor HP/WA, Password) menggunakan **Supabase Auth**, serta halaman **Profil Pengguna** yang menampilkan data akun, daftar laporan milik sendiri, dan status klaim saya.
  7. **Dasbor Statistik & Audit Operasional (`/statistik`, Petugas/Admin)** — Rekap kasus per gedung/fakultas, kategori terbanyak, tingkat & rata-rata durasi pengembalian, riwayat audit perubahan status (`item_logs`), serta ekspor laporan (CSV/JSON/XML).
- **Arah Visual, Motion & Standar Impeccable**:
  - Identitas kampus **UPNVJT** (kanvas terang Alabaster, bidang struktural Hijau Zaitun Veteran `#1E3A28`/`#244732`, aksen Emas Kuningan `#B3871E`) yang berkarakter (*Cartographic Campus Atlas*), bukan template CRUD polos atau "AI slop".
  - Menggunakan **Motion (`motion/react`)** untuk kontinuitas UI/layout React, **GSAP (`ScrollTrigger` + `@gsap/react`)** untuk koreografi pembuka & alur scroll interaktif, serta **Lenis (`lenis`)** untuk *smooth scroll* inersia yang terkontrol dan menghormati `prefers-reduced-motion`.
  - Dibangun dengan **sistem token tema CSS terpusat** (3 preset tampilan) agar tim mudah mengganti palet warna atau tipografi dari satu tempat tanpa merombak komponen.
- **Autentikasi & Hak Akses**: **Supabase Auth** (Google OAuth & Email/Password, verifikasi JWT di server + upsert otomatis ke tabel `users` untuk profil NIM/NPM, fakultas, kontak WA, dan peran *Mahasiswa* / *Petugas* / *Admin*), dilengkapi opsi **Dev/Demo Quick-Login** (terkontrol via `ENABLE_DEMO_AUTH`) khusus pengembangan & pengujian lokal. Penjelajahan Beranda dan Katalog tetap terbuka dalam mode baca publik sebelum masuk.

---

## 1. Gambaran Umum & Cakupan Implementasi

### Masalah yang Diselesaikan
Di lingkungan kampus yang luas (9 gedung/zona utama), informasi barang hilang dan temuan biasanya tersebar di berbagai grup pesan sehingga cepat tenggelam, sulit dicari berdasarkan gedung, rawan diklaim oleh pihak yang tidak berhak, dan tidak memiliki catatan serah terima maupun rekap pengembalian bagi pihak kemahasiswaan/keamanan.

### Solusi yang Dibangun
**FindIt UPNVJT** menghadirkan satu sistem terpadu di atas PostgreSQL:
1. **Penemuan & Pencarian Terstruktur**: Mahasiswa dan petugas langsung menyaring barang hilang/temuan berdasarkan 9 lokasi resmi kampus (Gedung FIK, GKB, FT, FEB, Perpustakaan Pusat, FISIP, Kantin Pujasera, Parkiran Timur FT, Masjid Istiqomah), kategori, status, dan kata kunci.
2. **Pencocokan & Verifikasi Anti-Klaim Palsu**: Sistem memunculkan *Suggested Matches* antara laporan `HILANG` dan `TEMUAN` yang relevan, sementara kepemilikan asli dibuktikan lewat pertanyaan verifikasi rahasia yang jawabannya hanya disimpan dalam bentuk hash di server.
3. **Alur Status Transparan & Transaksional**: Setiap perpindahan status (`OPEN → CLAIMED → RETURNED` atau kembali `OPEN` jika klaim ditolak) dijalankan secara atomik (ACID) agar tidak terjadi klaim ganda, sekaligus tercatat otomatis di riwayat aktivitas (`item_logs`).
4. **Pemantauan & Rekap Kampus**: Petugas dan admin dapat memantau tren kehilangan per gedung, kategori paling rawan, persentase & rata-rata durasi pengembalian per periode, memeriksa log aktivitas serah terima, dan mengunduh rekap laporan.

### Target Pengguna & Pembagian Peran Tim (10 Anggota)
- **Pengguna Akhir**:
  - **Mahasiswa & Sivitas UPNVJT**: mencari barang, membuat laporan hilang/temuan, mengajukan klaim, dan meninjau klaim atas barang yang ia temukan.
  - **Petugas Kampus (Keamanan / Kemahasiswaan)**: memverifikasi serah terima barang pada Antrean Klaim, memantau statistik kehilangan kampus, dan mengekspor laporan rekap.
  - **Admin Operasional**: mengelola daftar lokasi kampus, peran petugas, serta meninjau riwayat audit aktivitas.
- **Pembagian Kerja Tim Pengembang (Berbasis Modul Implementasi)**:
  - *Tim 1–2 (UI, Sistem Tema & Motion)*: Token tema 3 preset, komponen dasar, Beranda Showcase (Peta Sektor & alur scroll), dan responsivitas desktop/mobile.
  - *Tim 3–4 (Katalog, Pencarian & Detail Barang)*: Halaman Katalog, filter tersegmentasi, Detail Drawer, linimasa status, dan tampilan *Suggested Matches*.
  - *Tim 5–6 (Pelaporan, Klaim & Autentikasi)*: Form Lapor Barang, hashing verifikasi rahasia, Antrean Klaim, Supabase Auth, dan manajemen profil kampus.
  - *Tim 7–8 (Database, Backend API & Audit Trail)*: Skema PostgreSQL Drizzle, Composite B-Tree & GIN Index, transaksi ACID, logging `item_logs`, dan adapter Vercel Serverless.
  - *Tim 9–10 (Statistik Operasional, Ekspor, QA & Deployment)*: Dasbor Statistik & Rekap Kampus, ekspor laporan, uji keamanan/E2E, audit visual/aksesibilitas, dan deployment Vercel + Supabase.

---

## 2. Pengalaman Pengguna & Desain Visual

### Alur Pengguna Utama & Mode Permukaan (Impeccable)
Antarmuka memisahkan ritme permukaan pembuka yang berkarakter dari ruang kerja operasional yang cepat dan presisi:

1. **Beranda Showcase Kampus (*Persuade + Experience Mode*)**:
   - **First Viewport (`1440 × 900`)**: Bidang kiri menyajikan koordinat kampus Rungkut Madya, judul editorial tegas, **kolom pencarian barang aktif + pemilih 9 gedung langsung di hero**, pintasan cepat sektor gedung, serta **4 metrik operasional real-time** (*Barang Hilang Aktif*, *Temuan Menunggu Klaim*, *Tingkat Pengembalian*, *Rata-Rata Durasi Kembali*). Bidang kanan berwarna Hijau Zaitun Veteran menampilkan **Peta Sektor Kampus UPNVJT interaktif** (klik gedung menampilkan pratinjau barang temuan terbaru lengkap dengan foto `4:3`).
   - **Laporan Terbaru Kampus**: 4 kartu foto dokumenter `4:3` terbaru dengan filter cepat (`Semua / Temuan / Hilang`) dan tautan langsung ke Katalog Lengkap.
   - **Alur Penemuan & Verifikasi Aman (*Scroll-Scrubbed* Lenis + GSAP ScrollTrigger)**: 4 langkah operasional nyata yang bergerak selaras dengan scroll — **01 Lapor Cepat & Unggah Foto → 02 Pencocokan Otomatis (Suggested Matches) → 03 Verifikasi Pertanyaan Rahasia → 04 Serah Terima Tercatat** — sehingga pengunjung langsung memahami jaminan keamanan platform.
   - **Cakupan Zona Kampus & Akses Cepat**: Ringkasan 9 titik lokasi kampus UPNVJT dan akses langsung ke Katalog, Form Lapor Barang, Antrean Klaim, dan Dasbor Statistik.
2. **Katalog & Pencarian Cepat (*Operate Mode*)**:
   - 4 ringkasan metrik operasional datar, bilah pencarian ter-debounce, serta filter tersegmentasi (*Semua / Hilang / Temuan*, Kategori, Gedung Kampus, Status) dengan indikator aktif *shared-element* (`motion/react` `layoutId`).
   - Klik kartu membuka Detail Drawer berisi foto `4:3`, metadata publik & atribut barang (`jsonb`), linimasa riwayat status (`Dilaporkan → Menunggu Verifikasi → Terverifikasi → Dikembalikan`), daftar *Suggested Matches*, dan tombol **Ajukan Klaim Kepemilikan**.
3. **Pelaporan & Verifikasi Klaim Aman (*Operate Mode*)**:
   - Pengguna masuk melalui **Supabase Auth** (Google / Email) atau *Dev/Demo Quick-Login*, lalu mengisi form **Lapor Barang** (Hilang/Temuan, kategori, gedung UPNVJT, waktu kejadian, foto, deskripsi publik, atribut khusus per kategori, serta **pertanyaan & jawaban verifikasi rahasia**).
   - Pengklaim mengisi bukti kepemilikan dan menjawab pertanyaan verifikasi; sistem menyimpannya secara atomik (`BEGIN → INSERT claim → UPDATE item status = CLAIMED → INSERT item_logs → COMMIT`). Pelapor barang atau Petugas Kampus meninjau klaim di **Antrean Klaim** (melihat indikator kecocokan jawaban hasil komparasi hash di server tanpa mengekspos jawaban rahasia mentah) lalu menekan **Setujui Serah Terima** (`RETURNED`) atau **Tolak Klaim** (`OPEN`).
4. **Dasbor Statistik, Rekap & Audit Aktivitas (*Operate Mode*)**:
   - Halaman **Statistik & Rekap Kampus**: Menampilkan tren kasus per gedung/fakultas, distribusi per kategori, tingkat pengembalian & rata-rata durasi kembali lintas bulan/semester, filter periode & tipe barang, grafik batang komparatif, tabel rekap (`tabular-nums`), serta tombol **Unduh Laporan** (CSV/JSON/XML).
   - Tab **Riwayat Aktivitas (`item_logs`)**: Daftar kronologis perubahan status barang & klaim yang dapat difilter berdasarkan jenis aksi, gedung, atau nomor barang untuk kebutuhan audit petugas/admin.

### Identitas Visual, Standar Impeccable & Sistem Tema Terpusat
- **Arah Estetika**: *Cartographic Campus Atlas* khas UPN "Veteran" Jawa Timur — tegas, taktil, akademis, bersih, dan jauh dari kesan template CRUD datar maupun "AI slop". Bebas gradasi neon, kartu bersarang (*cards-within-cards*), garis tepi kiri tebal (`border-l-4`), titik berkedip (*pulsing dots*), dan header gaya kode seperti `// 01_MODULE`.
- **Hierarki 3 Lapisan Permukaan**: Kanvas utama (`--bg-canvas`), permukaan konten (`--bg-surface`), dan lapisan neutral sekunder (`--bg-subtle`) untuk sidebar/toolbar, dipadukan bidang struktural Hijau Zaitun (`--bg-ink-slab`) pada area Peta Sektor & alur verifikasi.
- **Sistem Token Tema CSS Terpusat (`src/styles/tokens.css`)**:
  - Seluruh warna, radius, dan font dikendalikan lewat variabel CSS semantik (`--bg-canvas`, `--bg-surface`, `--bg-subtle`, `--bg-ink-slab`, `--border-hairline`, `--text-primary`, `--text-secondary`, `--brand-primary`, `--brand-accent`, `--status-*`, `--font-*`).
  - Menyediakan **3 Preset Tampilan** siap ganti di Top Bar/pengaturan: *UPNVJT Bela Negara [Default]*, *Akademik Netral*, dan *Mode Gelap Kontras Tinggi* (`@custom-variant dark`).
- **Palet Default — Identitas UPNVJT (Disiplin 60-30-10)**:
  - **60% Kanvas Netral**: Mineral Alabaster `#F4F5F0` (Mode Gelap: `#0E1410`).
  - **30% Permukaan Struktural**: Putih `#FFFFFF` + lapisan neutral sekunder `#EAECE4` dengan garis hairline 1px `#D7DCD2` (Mode Gelap: `#161F1A` & `#111914`, batas `#26342B`).
  - **10% Aksen Kampus**: Hijau Zaitun Veteran `#244732` / `#1E3A28` (primer & bidang struktural) dipadukan Emas Kuningan `#B3871E` / `#D4A73C` (sorotan data, pin sektor aktif, dan indikator fokus).
  - **Status Semantik Terbaca (WCAG AA)**: Hijau `#15803D` (*Temuan / Dikembalikan*), Amber `#9A4407` (*Menunggu Verifikasi*), Merah `#B91C1C` (*Hilang / Ditolak*) — selalu disertai label teks eksplisit agar ramah buta warna.
- **Tipografi Editorial 2+1**:
  - *Display & Editorial*: `Source Serif 4` (SemiBold 600 + *Italic* ekspresif untuk penekanan kata kunci pada Beranda; skala kompak tetap pada halaman *Operate*).
  - *Teks Isi, Navigasi & Tabel*: `Public Sans` (Regular 400 / Medium 500 / SemiBold 600, 13.5px–16.5px, panjang baris prose 65–75ch).
  - *Angka, Kode Gedung, Timestamp & Rekap Tabel*: `JetBrains Mono` dengan `tabular-nums` (`tnum`) agar seluruh metrik, kode lokasi (`FIK-01`), dan tabel statistik sejajar vertikal.
- **Tata Letak & Disiplin Zero-Pill**:
  - *Navigasi Utama Top Rail (`72px`, mobile sticky `<= 56px`)*: Konsisten di seluruh halaman utama dengan 4 tautan inti (**Beranda · Katalog Barang · Antrean Klaim · Tentang Kami**), status akun / tombol **Masuk** (atau tautan **Profil** saat login), pemilih 3 preset tema, dan 1 CTA utama **`+ Lapor Barang`**.
  - *Ruang Kerja Operasional (`/katalog`, `/lapor`, `/klaim`, `/profil`, `/statistik`)*: Menjaga kontinuitas identitas visual *Cartographic Campus Atlas* (kanvas `#F4F5F0`, kartu `#FFFFFF` dengan border hairline `#D7DCD2`, radius `6px`, input bersih, tombol primer Hijau Zaitun `#244732`), serta rute operasional `/statistik` bagi Petugas/Admin untuk memantau statistik kampus dan riwayat audit.
  - **Zero-Pill Metadata**: Kategori, gedung, dan waktu tampil sebagai teks tenang dengan pemisah tipografi `·` (contoh: `Elektronik · Gedung FIK · 2 jam lalu`), bukan tumpukan pill warna-warni.
- **Aset Foto**: Foto barang kampus rasio ketat `4:3` bergaya fotografi dokumenter rapi di meja kampus, lengkap dengan container fallback arsitektural agar tidak pernah muncul gambar rusak.

### Strategi Motion & Smooth Scroll (`Motion` + `GSAP` + `Lenis`)
Gerakan dipakai untuk memperjelas transisi state, relasi spasial, dan alur kerja produk tanpa memperlambat tugas operasional:

- **Pembagian Peran Library**:
  1. **Motion (`motion/react`)**: Kontinuitas UI React — *shared-element* (`layoutId`) untuk tab/filter/sidebar aktif, `AnimatePresence` saat penyaringan katalog, pembukaan Detail Drawer/modal klaim, toast konfirmasi, serta transisi grafik statistik.
  2. **GSAP (`gsap` + `ScrollTrigger` + `@gsap/react`)**: *Authored focal entrance* Beranda (`500–800ms`), segmen *scroll-scrubbed* **"Alur Penemuan & Verifikasi Aman"**, dan sorotan transisi pada Peta Sektor Kampus.
  3. **Lenis (`lenis`)**: *Smooth scroll* dokumen utama tersinkron ke `GSAP ScrollTrigger` via `gsap.ticker`. Seluruh kontainer scroll internal (tabel rekap, tabel riwayat aktivitas, Detail Drawer, modal) wajib memakai `data-lenis-prevent`.
- **Disiplin Timing, Hover & Aksesibilitas**:
  - `100–150ms` umpan balik instan; `150–300ms` transisi rutin *Operate*; `300–500ms` drawer/overlay; `500–800ms` focal entrance Beranda; kurva `cubic-bezier(0.16, 1, 0.3, 1)` tanpa *bounce* refleks.
  - **Hover Anti-Flicker**: Wadah luar tetap diam, lapisan anak bergerak (`.card-interactive:hover .card-surface { transform: translateY(-2px); }`).
  - **Fallback & Reduced Motion**: Konten selalu terlihat default bila skrip gagal; `<MotionConfig reducedMotion="user">`, `gsap.matchMedia()`, dan nonaktif otomatis Lenis saat `prefers-reduced-motion: reduce`.
  - **4 Kondisi Halaman & 7 State Kontrol**: Setiap daftar/tabel menyediakan *Populated*, *Empty State* yang membimbing aksi, *Skeleton Loading*, dan *Inline Error Banner* (tanpa `window.alert`).

---

## 3. Keputusan Produk & Trade-Off Utama

### Keputusan 1: Satu Mesin PostgreSQL (Supabase) + Vercel Serverless
- **Pendekatan Terpilih**: Menggunakan **Supabase PostgreSQL (Drizzle ORM)** untuk seluruh data operasional, indeks pencarian, audit log aktivitas, dan agregasi statistik kampus, disajikan melalui **Vercel Serverless Functions (`/api/*`)** bersama frontend SPA React 19 + Vite di Edge CDN.
- **Alasan**: Arsitektur ringkas, biaya operasional rendah, mudah di-deploy dan dikelola tim mahasiswa, serta mendukung transaksi ACID dan agregasi SQL yang cepat tanpa perlu memelihara banyak layanan database terpisah.
- **Alternatif yang Dipertimbangkan**: Memisahkan mesin pencarian/analitik ke layanan tambahan (seperti Elasticsearch atau database NoSQL terpisah) menambah kompleksitas infrastruktur yang belum dibutuhkan untuk skala satu kampus.

### Keputusan 2: Privasi Verifikasi Kepemilikan (Anti-Klaim Palsu)
- **Pendekatan Terpilih**: Memisahkan `deskripsi_publik` (tampil di katalog) dari `pertanyaan_verifikasi` dan `jawaban_rahasia` (di-hash dengan SHA-256 + salt di server dan tidak pernah dikirim pada endpoint katalog publik). Saat pengklaim menjawab, server membandingkan kecocokan secara aman dan menampilkan indikator hasil kepada pelapor/petugas di Antrean Klaim.
- **Alasan**: Mencegah penyalahgunaan informasi barang hilang untuk klaim palsu sekaligus memenuhi prinsip perlindungan data pribadi (UU PDP No. 27/2022).

### Keputusan 3: Transaksi ACID & Pencegahan Klaim Ganda
- **Pendekatan Terpilih**: Operasi pembuatan laporan, pengajuan klaim, serta persetujuan/penolakan serah terima dibungkus transaksi database atomik bersama pencatatan ke `item_logs`. Validasi hak akses memastikan hanya pelapor barang terkait, Petugas, atau Admin yang dapat menyetujui/menolak klaim.
- **Alasan**: Menjamin konsistensi status barang (`OPEN` / `CLAIMED` / `RETURNED`) ketika beberapa pengguna mengakses barang yang sama secara bersamaan.

### Keputusan 4: Supabase Auth + Opsi Demo Quick-Login Terkontrol
- **Pendekatan Terpilih**: Memakai **Supabase Auth** (Google OAuth / Email) sebagai autentikasi utama yang langsung terintegrasi dengan proyek database Supabase, disertai opsi *Dev/Demo Quick-Login* berbasis token HMAC yang dapat dinyalakan/dimatikan lewat variabel lingkungan `ENABLE_DEMO_AUTH`.
- **Alasan**: Satu vendor untuk database & autentikasi mempercepat deployment Vercel, sementara mode demo lokal memungkinkan seluruh anggota tim menguji peran *Mahasiswa* dan *Petugas* tanpa hambatan konfigurasi OAuth.

### Keputusan 5: Sistem Token Semantik & Strategi Motion Terukur
- **Pendekatan Terpilih**: Memusatkan seluruh token warna/tipografi di `src/styles/tokens.css` (3 preset) serta membagi peran `Motion` (UI state), `GSAP` (Beranda & scroll choreography), dan `Lenis` (smooth scroll dengan `data-lenis-prevent`).
- **Alasan**: Memberikan tampilan modern yang tidak datar (*plain*) namun tetap ringan, mudah dimodifikasi tim, dan tidak mengganggu kecepatan kerja di halaman operasional.

---

## 4. Arsitektur Teknis & Strategi Data

### Diagram Arsitektur Sistem

```text
┌──────────────────────────────────────────────────────────────────────────────┐
│                 VERCEL EDGE CDN — KLIEN WEB (React 19 + Vite + TW v4)        │
│  ┌──────────────────────┐   ┌─────────────────────────────────────────────┐  │
│  │  Sistem Desain       │   │  Motion & Smooth Scroll Engine              │  │
│  │  Token Tema (3 Mode) │   │  • Motion (layoutId, AnimatePresence)       │  │
│  │  Komponen Anti-Slop  │   │  • GSAP + ScrollTrigger (Hero & Alur Scroll)│  │
│  └──────────────────────┘   │  • Lenis (Smooth Scroll + Reduced-Motion)   │  │
│                             └──────────────────────┬──────────────────────┘  │
│  ┌──────────────────────┐   ┌──────────────────────▼──────────────────────┐  │
│  │  Auth Context        │   │              Viewport Utama                 │  │
│  │  Supabase Auth /     │   │  ┌───────────────────────────────────────┐  │  │
│  │  Demo Switch (Dev)   │   │  │ Beranda Showcase (Persuade/Experience)│  │  │
│  │  Bearer JWT Token    │   │  │ • Search Hero + Peta Sektor UPNVJT    │  │  │
│  └──────────┬───────────┘   │  │ • Laporan Terbaru + Alur Verifikasi   │  │  │
│  ┌──────────▼───────────┐   │  └───────────────────────────────────────┘  │  │
│  │  Navigasi & Shell    │──▶│  ┌───────────────────────────────────────┐  │  │
│  │  • Beranda           │   │  │ Portal Operasional FindIt (Operate)   │  │  │
│  │  • Portal Kampus     │   │  │ • Katalog, Filter & Detail Drawer     │  │  │
│  │    - Katalog & Match │   │  │ • Form Lapor + Suggested Matches      │  │  │
│  │    - Lapor Barang    │   │  │ • Pengajuan & Antrean Verifikasi Klaim│  │  │
│  │    - Antrean Klaim   │   │  └───────────────────────────────────────┘  │  │
│  │  • Operasional       │   │  ┌───────────────────────────────────────┐  │  │
│  │    - Statistik       │   │  │ Dasbor Statistik & Audit Operasional  │  │  │
│  │    - Riwayat Audit   │   │  │ • Tren Gedung/Kategori/Periode        │  │  │
│  └──────────────────────┘   │  │ • Log Aktivitas & Ekspor Laporan      │  │  │
│                             │  └───────────────────────────────────────┘  │  │
└─────────────────────────────┴──────────────────────┬──────────────────────┴──┘
                                                     │ REST API (/api/*)
┌────────────────────────────────────────────────────▼─────────────────────────┐
│             VERCEL SERVERLESS FUNCTIONS (api/index.ts · Express)             │
│               (Lokal: Express Dev Server + Vite Proxy /api)                  │
│  ┌──────────────────────┐  ┌──────────────────────┐  ┌────────────────────┐  │
│  │ Middleware Auth      │  │ Router Portal OLTP   │  │ Router Analitik    │  │
│  │ Verifikasi JWT       │  │ • CRUD Items & Match │  │ • Statistik Kampus │  │
│  │ Supabase Auth (+     │  │ • Klaim Transaksional│  │ • Rekap Periode    │  │
│  │ Demo Guard) + Upsert │  │ • Verifikasi Rahasia │  │ • Riwayat Audit    │  │
│  └──────────┬───────────┘  └──────────┬───────────┘  │ • Ekspor Laporan   │  │
│             └─────────────────────────┼──────────────┴─────────┬──────────┘  │
│                                       ▼                        ▼             │
│               ┌───────────────────────────────────────────────────┐          │
│               │  Lapisan Akses Data (Drizzle ORM + pg.Pool SSL)   │          │
│               │  Serverless-Safe Pool + Parameterized Queries     │          │
│               └────────────────────────┬──────────────────────────┘          │
└────────────────────────────────────────┼─────────────────────────────────────┘
                                         │ Supabase Supavisor Pooler (DATABASE_URL)
                                         │ (Migrasi & Seed via DIRECT_URL)
┌────────────────────────────────────────▼─────────────────────────────────────┐
│                          SUPABASE — POSTGRESQL & AUTH                        │
│  ┌────────────────────────────────────┐  ┌────────────────────────────────┐  │
│  │ Tabel Operasional Inti             │  │ Tabel Rekap & Analitik         │  │
│  │ • users, locations, items, claims  │  │ • Ringkasan periode & lokasi   │  │
│  │ • item_logs (audit aktivitas)      │  │ • Agregasi tren pengembalian   │  │
│  │ • Composite B-Tree & GIN Indexes   │  │ • Data ekspor laporan kampus   │  │
│  └────────────────────────────────────┘  └────────────────────────────────┘  │
└──────────────────────────────────────────────────────────────────────────────┘
```

### Model Data & Indeks PostgreSQL
1. **Entitas Operasional Inti (Drizzle ORM)**:
   - **`users`**: `id`, `uid` (Supabase Auth User UUID unik), `nama`, `npm_nim`, `email_kampus`, `jenis_kelamin`, `no_wa`, `fakultas`, `role` (`MAHASISWA` | `PETUGAS` | `ADMIN`), `created_at`.
   - **`locations`**: `id`, `kode_gedung` (`FIK-01` s.d. `MASJID-09`), `nama_gedung`, `fakultas_zona`.
   - **`items`**: `id`, `reporter_id` → `users.id`, `location_id` → `locations.id`, `tipe` (`HILANG` | `TEMUAN`), `nama_barang`, `kategori` (`Elektronik` | `Dokumen/KTM` | `Kunci` | `Dompet/Tas` | `Aksesoris` | `Buku/ATK`), `deskripsi_publik`, `pertanyaan_verifikasi`, `jawaban_rahasia_hash`, `atribut_khusus` (`jsonb` untuk variasi detail barang seperti merek/warna/seri), `waktu_kejadian`, `foto_url`, `status` (`OPEN` | `MATCHED` | `CLAIMED` | `RETURNED`), `created_at`.
   - **`claims`**: `id`, `item_id` → `items.id`, `claimant_id` → `users.id`, `bukti_kepemilikan`, `jawaban_verifikasi_user`, `catatan_petugas`, `status_klaim` (`PENDING` | `APPROVED` | `REJECTED`), `created_at`, `resolved_at`.
   - **`item_logs` (Audit Trail Aktivitas)**: `id`, `tx_id`, `op_type`, `item_id` → `items.id`, `actor_id` → `users.id`, `status_sebelum`, `status_sesudah`, `catatan`, `created_at`.
2. **Indeks Performa PostgreSQL**:
   - Composite B-Tree Index pada `items(tipe, status, kategori)` untuk penyaringan katalog cepat.
   - B-Tree Index pada `items(location_id, waktu_kejadian DESC)` untuk pencarian per gedung dan pengurutan linimasa terbaru.
   - GIN Index pada `items(atribut_khusus)` untuk pencarian atribut spesifik barang.
   - Index pada `claims(item_id, status_klaim)` dan `item_logs(item_id, created_at DESC)` untuk percepatan Antrean Klaim dan linimasa barang.
3. **Lapisan Agregasi & Pelaporan Operasional**:
   - Query agregasi PostgreSQL terparameterisasi (serta tabel ringkasan/dimensi pendukung bila diperlukan untuk pelaporan volume besar) untuk menghitung total kasus, rasio pengembalian, dan rata-rata durasi kembali per gedung, kategori, dan periode bulan/semester.
   - Dataset awal (*seed data*) realistis lintas 9 gedung dan beberapa periode disiapkan untuk pengujian performa pencarian, pencocokan otomatis, dan tampilan dasbor statistik.

### Kontrak API Utama (`/api/*`)
- **Kesehatan & Autentikasi**:
  - `GET /api/health` — status layanan & koneksi database.
  - `GET /api/auth/me`, `PATCH /api/auth/profile`, `POST /api/auth/demo-login` (aktif hanya saat `ENABLE_DEMO_AUTH=true`).
- **Portal Operasional**:
  - `GET /api/metrics` — metrik ringkas Beranda & Katalog (barang hilang aktif, temuan menunggu, tingkat pengembalian, rata-rata durasi kembali, gedung teraktif).
  - `GET /api/locations` — daftar 9 lokasi kampus beserta jumlah kasus aktif per gedung untuk Peta Sektor & dropdown filter.
  - `GET /api/items` — katalog terfilter (`tipe`, `kategori`, `locationId`/`kodeGedung`, `status`, `q`), selalu menyaring `jawaban_rahasia_hash`.
  - `GET /api/items/:id` — detail publik, linimasa status dari `item_logs`, dan daftar *Suggested Matches*.
  - `POST /api/items` — membuat laporan barang baru (wajib login; validasi Zod; hash jawaban rahasia; transaksi ACID + pencatatan `item_logs`).
  - `POST /api/items/:id/claims` — mengajukan klaim kepemilikan (wajib login; transaksi ACID + ubah status ke `CLAIMED` + catat `item_logs`).
  - `GET /api/claims` — daftar Antrean Klaim beserta indikator kecocokan verifikasi dari server (tanpa membocorkan jawaban rahasia mentah).
  - `PATCH /api/claims/:id` — menyetujui (`RETURNED`) atau menolak (`OPEN`) klaim secara atomik dengan verifikasi kepemilikan pelapor/petugas/admin.
- **Statistik, Audit & Ekspor Operasional**:
  - `GET /api/analytics/summary` — agregasi tren kasus & pengembalian berdasarkan gedung/fakultas, kategori, tipe, dan rentang waktu/semester.
  - `GET /api/audit/logs` — riwayat aktivitas perubahan status & klaim terfilter untuk akuntabilitas petugas/admin.
  - `GET /api/reports/export` — ekspor arsip laporan terfilter dalam format CSV, JSON, atau XML untuk dokumentasi kemahasiswaan.

### Safeguard Keamanan & Privasi
- **Kredensial Terisolasi di Server**: `DATABASE_URL`, `DIRECT_URL`, dan `SUPABASE_SERVICE_ROLE_KEY` hanya dibaca di sisi server (Vercel Environment Variables) dengan batas koneksi `pg.Pool` ramah serverless; error internal database disanitasi agar tidak pernah bocor ke respons klien.
- **Verifikasi Autentikasi & Otorisasi**: Seluruh endpoint mutasi mewajibkan token JWT Supabase Auth (`Authorization: Bearer`) yang diverifikasi di server, lengkap dengan pengecekan kepemilikan dan peran (`MAHASISWA` / `PETUGAS` / `ADMIN`).
- **Perlindungan Injeksi & Data Pribadi**: Seluruh query memakai Drizzle ORM terparameterisasi dengan validasi Zod, dan jawaban verifikasi rahasia barang tidak pernah terekspos ke klien publik.
