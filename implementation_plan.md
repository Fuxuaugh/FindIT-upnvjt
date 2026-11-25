# FindIt UPNVJT — Portal Lost & Found Digital & Lab Basis Data Lanjut

Website operasional Lost & Found khusus lingkungan kampus UPN "Veteran" Jawa Timur yang dipadukan dengan laboratorium interaktif **Basis Data Lanjut (IF221114)** berbasis **PostgreSQL (Supabase)** dan di-deploy di **Vercel**. Aplikasi ini menyelesaikan kebutuhan nyata mahasiswa dalam melaporkan, mencocokkan, dan memverifikasi klaim barang hilang/temuan, sekaligus menjadi media demo langsung materi Bab 4–13 di hadapan dosen penguji.

---

## Tinjauan Pengguna & Keputusan Kritis

> [!IMPORTANT]
> Keputusan utama di bawah ini telah dikonfirmasi bersama Anda: database **Supabase (PostgreSQL)**, target deployment **Vercel**, standar desain **Impeccable** dengan **comp-first Beranda Showcase dibuat di FigCraft**, serta arsitektur motion **Motion + GSAP + Lenis**. Penulisan kode baru dimulai setelah kontrak `PRODUCT.md`, comp FigCraft, dan konfigurasi awal disepakati.

- **Fokus Aplikasi (Dikonfirmasi)**: **Portal FindIt + Lab Database Lanjut (Bab 4–13)** — menggabungkan halaman pembuka kampus yang berkarakter, portal operasional Lost & Found kampus, dan ruang demo teknis Basis Data Lanjut dalam satu antarmuka terpadu.
- **Strategi Database & Hosting (Dikonfirmasi)**: **Supabase PostgreSQL (Drizzle ORM + `pg.Pool`)** dengan target deployment **Vercel** (Frontend SPA React 19 + Vite di CDN Edge + Backend API lewat **Vercel Serverless Functions `/api/*`**). Memakai `DATABASE_URL` (Supabase Pooler) untuk runtime serverless dan `DIRECT_URL` untuk migrasi `drizzle-kit` serta seeding. Menjalankan OLTP nyata, Index nyata, `EXPLAIN ANALYZE`, transaksi WAL/Audit Log, serta Star Schema & Analytical SQL `ROLLUP`/`CUBE`, dilengkapi modul simulasi interaktif untuk konsep NoSQL, Distribusi/Paralel, dan OODB/XML.
- **Modul Demo Wajib (Dikonfirmasi)**:
  1. **Bab 4 — Recovery WAL & Audit Log Klaim** (Audit trail transaksi nyata + simulator Crash Recovery ARIES/Undo-Redo & Checkpoint).
  2. **Bab 5–7 — Indexing, Query Optimizer & EXPLAIN** (Eksekusi langsung `EXPLAIN (ANALYZE, BUFFERS)` di PostgreSQL untuk membandingkan Sequential Scan vs Index Scan/Bitmap Scan, visualisasi Query Tree, serta kalkulator biaya Join).
  3. **Bab 13 — Data Warehouse, Star Schema & OLAP** (Skema Bintang FindIt, sinkronisasi ETL dari OLTP ke tabel Fakta/Dimensi, operasi Roll-up/Drill-down/Slice/Dice, dan query PostgreSQL `ROLLUP`/`CUBE`/`GROUPING SETS`).
  4. **Ikhtisar Lab Bab 8–12 (Pendukung Kelengkapan Silabus)**: Panel interaktif ringan untuk Fragmentasi per Fakultas & Quorum/2PC (Bab 8–9), Pemodelan Polyglot NoSQL & Consistent Hashing (Bab 10–11), serta Ekspor XML/XPath & Pewarisan Kategori ORDBMS (Bab 12).
- **Arah Visual, Comp-First FigCraft, Motion & Standar Impeccable (Dikonfirmasi)**:
  - Identitas kampus **UPNVJT** (hijau zaitun Bela Negara + emas kuningan terukur di atas kanvas terang bersih) yang tidak terasa *plain*/datar, dirancang mengikuti metodologi **Impeccable** (`PRODUCT.md` → **comp-first di FigCraft** untuk Beranda Showcase → implementasi terukur → `DESIGN.md` & verifikasi visual/motion).
  - Memisahkan ritme **Halaman Beranda Showcase (*Persuade + Experience Mode*)** yang ekspresif dari **Portal & Lab (*Operate Mode*)** yang presisi dan cepat.
  - Menggunakan kombinasi terarah **Motion (`motion/react`)** untuk kontinuitas UI/layout React, **GSAP (`gsap` + `ScrollTrigger` + `@gsap/react`)** untuk koreografi pembuka & animasi diagram/SVG DBMS, serta **Lenis (`lenis`)** untuk *smooth scroll* inersia yang terkontrol dan menghormati `prefers-reduced-motion`.
  - Tetap dibangun dengan **sistem token tema CSS terpusat** sehingga tim 10 mahasiswa dapat mengganti palet warna, tipografi, atau preset tampilan dari satu lokasi tanpa merombak komponen.
- **Autentikasi Terintegrasi (Penyesuaian ke Supabase Auth + Demo Mode)**: Karena proyek memakai **Supabase** dan Firebase Auth belum dibuat, autentikasi disederhanakan menjadi **Supabase Auth** (mendukung Google OAuth & Email/Password langsung dari satu dashboard Supabase, verifikasi JWT di server + upsert otomatis ke tabel `users` PostgreSQL untuk profil NIM/NPM, fakultas, dan peran *Mahasiswa* / *Petugas Kampus*), dilengkapi **Mode Dev/Demo Quick-Login** (terkontrol via env `ENABLE_DEMO_AUTH`) agar tim 10 mahasiswa & demo kelas berjalan lancar tanpa terhambat setup OAuth. Penjelajahan beranda, katalog barang, & lab tetap terbuka dalam mode baca publik sebelum masuk.

---

## 1. Gambaran Umum & Konsep Inti

### Apa yang Dibangun
**FindIt UPNVJT** terdiri atas dua ruang kerja yang saling terhubung pada data PostgreSQL yang sama:
1. **Portal Lost & Found Kampus (Sisi Operasional / OLTP)**: Mahasiswa dan petugas kampus dapat menelusuri barang hilang maupun temuan berdasarkan gedung (GKB, FIK, FT, FEB, FISIP, Perpustakaan, Kantin, Parkiran), memfilter status, melaporkan barang baru lengkap dengan pertanyaan verifikasi rahasia, melihat *Suggested Matches* otomatis, mengajukan klaim kepemilikan, serta memantau linimasa status transparan (`Dilaporkan → Menunggu Verifikasi → Terverifikasi → Dikembalikan`).
2. **Lab Basis Data Lanjut (Sisi Akademik / Demo Kuliah)**: Ruang eksplorasi interaktif yang menarik data langsung dari tabel PostgreSQL FindIt untuk mendemonstrasikan mekanisme internal DBMS—mulai dari Write-Ahead Logging & pemulihan transaksi (Bab 4), B+ Tree/Bitmap Indexing & rencana eksekusi `EXPLAIN ANALYZE` nyata (Bab 5–7), Data Warehouse Star Schema & OLAP Cube (Bab 13), hingga laboratorium konsep Bab 8–12.

### Target Pengguna & Pembagian Peran Tim (10 Mahasiswa)
- **Pengguna Akhir**: Mahasiswa UPNVJT (pelapor barang hilang/penemu/pengklaim), Petugas Keamanan/Kemahasiswaan (verifikator serah terima), dan Dosen Penguji Mata Kuliah Basis Data Lanjut.
- **Struktur Kolaborasi 10 Mahasiswa Informatika**: Arsitektur dirancang modular agar mudah dibagi rata saat presentasi & pengembangan lanjutan:
  - *Tim 1–2 (Frontend & Sistem Tema)*: Antarmuka Portal Katalog, Form Laporan, dan Token Tema Identitas Kampus.
  - *Tim 3–4 (OLTP & Verifikasi Klaim)*: Skema Relasional, Auto-Matching, Alur Klaim Rahasia, dan Autentikasi.
  - *Tim 5 (Bab 4 — Recovery & Logging)*: Audit Log LSN & Simulator Crash Recovery ARIES/WAL.
  - *Tim 6–7 (Bab 5–7 — Storage, Indexing & Optimizer)*: B-Tree/GIN Index, Visualisasi Query Tree, Cost Model Join, dan Live `EXPLAIN ANALYZE`.
  - *Tim 8 (Bab 13 — Data Warehouse & OLAP)*: ETL Pipeline, Star Schema, dan Dashboard OLAP (`ROLLUP`/`CUBE`).
  - *Tim 9–10 (Bab 8–12 — Distribusi, NoSQL & OODB/XML)*: Simulasi Fragmentasi per Fakultas/2PC, Polyglot Document/Graph, serta Ekspor XML/XPath.

### Nilai Utama
Menghapus kesenjangan antara "aplikasi CRUD sederhana" dan "materi Basis Data Lanjut": setiap aksi nyata di portal (melapor barang, menyetujui klaim) langsung memicu jejak transaksi WAL, memengaruhi statistik katalog/index PostgreSQL, dan dapat ditarik ke Data Warehouse OLAP secara real-time saat demo di kelas.

---

## 2. Pengalaman Pengguna & Desain Visual

### Alur Pengguna Utama & Pembagian Mode Permukaan (Impeccable)
Agar web terasa berkarakter dan tidak *plain* namun tetap gesit saat dipakai operasional harian, antarmuka dibagi menurut **mode permukaan Impeccable**:

1. **Beranda Showcase Kampus (*Persuade + Experience Mode*)**:
   - Pengunjung pertama kali disambut halaman pembuka berkarakter editorial kampus UPNVJT dengan *authored focal entrance* (**GSAP Timeline**), ringkasan telemetri langsung dari PostgreSQL (kasus aktif, tingkat pengembalian, total LSN tercatat), pratinjau kartu barang temuan terbaru bergaya dokumenter taktil, serta segmen *scroll-driven* (**Lenis + GSAP ScrollTrigger**) berjudul **"Anatomi Satu Laporan FindIt"** yang memvisualisasikan bagaimana satu aksi mahasiswa mengalir menembus **OLTP → WAL (Bab 4) → Index & EXPLAIN (Bab 5–7) → Star Schema OLAP (Bab 13)**.
   - Dua jalur aksi instan tanpa hambatan: **Jelajah Katalog Kampus** atau **Buka Lab Basis Data**.
2. **Jelajah & Pencarian Katalog (*Operate Mode*)**:
   - Pengguna masuk ke **Portal Katalog FindIt UPNVJT** dengan 4 metrik operasional presisi (Barang Hilang Aktif, Temuan Menunggu Pemilik, Tingkat Pengembalian, Gedung Teraktif) dan bilah pencarian + filter tersegmentasi (*Semua / Hilang / Temuan*, Kategori, Gedung Kampus, Status) dengan indikator aktif *shared-element* (`motion/react` `layoutId`).
   - Klik kartu barang bertransisi mulus membuka panel detail yang menampilkan informasi publik, foto barang `4:3`, linimasa status (diambil dari `item_logs`), daftar *Suggested Matches* (kecocokan otomatis antar laporan hilang & temuan), dan tombol **Ajukan Klaim Kepemilikan**.
3. **Pelaporan & Verifikasi Klaim Aman (*Operate Mode*)**:
   - Pengguna masuk melalui **Supabase Auth** (Google / Email) atau *Dev/Demo Quick-Login*, lalu membuka form **Lapor Barang** (Hilang/Temuan, kategori, gedung UPNVJT, waktu kejadian, deskripsi publik, atribut khusus `jsonb`, serta **pertanyaan & jawaban verifikasi rahasia** yang hanya dipakai saat pencocokan klaim dan tidak pernah diekspos ke publik).
   - Saat pemilik mengajukan klaim, sistem mencatat bukti kepemilikan dan jawaban verifikasi dalam satu transaksi ACID PostgreSQL (`BEGIN → INSERT claim → UPDATE item status → INSERT item_logs WAL → COMMIT`). Pelapor/Petugas dapat meninjau klaim di tab **Antrean Klaim** untuk menyetujui atau menolak secara atomik dengan umpan balik konfirmasi bermakna (*delight* terukur saat serah terima selesai).
4. **Eksplorasi Lab Basis Data Lanjut (*Operate + Interactive Explanation Mode*)**:
   - Melalui navigasi sidebar, pengguna berpindah ke **Lab Bab 4 (WAL & Recovery)**, **Lab Bab 5–7 (Index & EXPLAIN)**, **Lab Bab 13 (DW & OLAP)**, atau **Lab Bab 8–12 (Distribusi, NoSQL & XML)**.
   - Setiap lab menerapkan tata letak **Two-Zone Sandbox**: kanvas visual interaktif (60–70% lebar) di sisi kiri/atas dan dek kontrol langkah-demi-langkah (*Run, Step Forward, Simulate Crash, Reset, Filter Dimensi*) di sisi kanan/bawah, diperkaya animasi penjelas mekanisme DBMS (**GSAP SVG** untuk aliran paket/pohon query/ETL & **Motion** untuk perpindahan baris/state tabel).

### Identitas Visual, Standar Impeccable & Arsitektur Tema Mudah Diubah
- **Arah Estetika**: *Editorial Academic Utility* khas UPN "Veteran" Jawa Timur — tegas, taktil, presisi, berwibawa, dan jauh dari kesan template CRUD datar ("plain") maupun "AI slop". Tetap bebas dari gradasi ungu-neon, kartu bersarang (*cards-within-cards*), garis tepi kiri tebal (`border-l-4`), titik berkedip (*pulsing dots*), dan teks header gaya kode seperti `// 01_MODULE`.
- **Kedalaman & Karakter Permukaan (Anti-Plain)**:
  - **Hierarki Lapisan Permukaan**: Menggunakan lapisan kanvas (`--bg-canvas`), permukaan utama (`--bg-surface`), dan lapisan neutral sekunder (`--bg-subtle`) untuk sidebar, toolbar, dan dek kontrol lab agar kedalaman ruang terbaca tanpa bergantung pada bayangan berat.
  - **Motif Struktural Terukur**: Aksen garis arsitektural hairline presisi, grid koordinat halus khusus pada area hero showcase & kanvas diagram lab, serta skala tipografi display penuh pada halaman Beranda yang kontras dengan skala kompak (`1.125–1.2`) pada area *Operate*.
  - **Kontrak Desain Terdokumentasi**: Disusun dan dikunci dalam `PRODUCT.md` dan `DESIGN.md` melalui workflow **Impeccable** sebelum komponen UI dibangun, lengkap dengan kelengkapan 7 state komponen interaktif (`default, hover, focus, active, disabled, loading, error`).
- **Sistem Token Tema Terpusat (Mudah Dimodifikasi Tim)**:
  - Seluruh tampilan dikendalikan lewat satu lapisan token CSS semantik (`--bg-canvas`, `--bg-surface`, `--bg-subtle`, `--border-hairline`, `--text-primary`, `--text-secondary`, `--brand-primary`, `--brand-primary-hover`, `--brand-accent`, `--radius-card`, `--font-display`, `--font-body`, `--font-mono`).
  - Disediakan panel **Preset Tampilan** ringan di pengaturan tampilan (*UPNVJT Bela Negara [Default]*, *Akademik Netral*, dan *Mode Gelap Kontras Tinggi* dengan `@custom-variant dark` penuh) sekaligus terdokumentasi rapi di CSS global dan `DESIGN.md` agar tim mudah mengubah warna atau jenis huruf kapan saja.
- **Palet Warna Default — Identitas UPNVJT (Disiplin 60-30-10)**:
  - **60% Kanvas Netral**: Alabaster netral sejuk `#F7F8F6` (Mode Gelap: `#0F1411`).
  - **30% Permukaan Struktural**: Putih bersih `#FFFFFF` + lapisan neutral sekunder `#EFF2EC` untuk sidebar/toolbar dengan batas hairline 1px `#E2E6E0` (Mode Gelap: `#171F1A` & `#121814` dengan batas `#27332C`).
  - **10% Aksen Kampus**: Hijau Zaitun Veteran `#2D4F38` (primer untuk tombol utama & indikator navigasi aktif) dipadukan dengan Emas Kuningan `#B3871E` (aksen terukur untuk sorotan data, alur SVG aktif, & garis grafik).
  - **Status Semantik Terbaca**: Hijau `#15803D` (*Dikembalikan / Commit*), Amber `#B45309` (*Menunggu Verifikasi / Active Tx*), Merah `#B91C1C` (*Hilang / Aborted-Crash*) — selalu disertai label teks eksplisit agar ramah buta warna.
- **Tipografi & Hierarki Editorial (Aturan 2+1 Font — Non-Generik Impeccable)**:
  - *Display & Editorial*: `Source Serif 4` (SemiBold 600 + *Italic* ekspresif untuk kata kunci utama, `text-wrap: balance` tanpa kata yatim; skala ekspresif `62px` di Beranda Showcase dan skala `rem` tetap yang ketat di permukaan *Operate*).
  - *Teks Isi, Navigasi & Tabel*: `Public Sans` (Regular 400 / Medium 500 / SemiBold 600, 13.5px–16.5px, panjang baris prose 65–75ch, kejelasan setingkat standar instansi publik).
  - *Angka, SQL, LSN, Koordinat & EXPLAIN Plan*: `JetBrains Mono` dengan `tabular-nums` (`tnum`) agar seluruh angka biaya I/O, durasi milidetik, nomor LSN, dan tabel OLAP sejajar sempurna secara vertikal.
- **Tata Letak & Disiplin Zero-Pill**:
  - Struktur *Desktop Workspace* (baseline 1440px, responsif struktural ke mobile dengan batas elemen sticky ≤15% tinggi layar): Sidebar navigasi kiri (`256px`) memisahkan grup **Beranda**, **Portal Kampus**, dan **Lab Basis Data**, dipadukan dengan Top Bar bersih 3 zona (Breadcrumb kontekstual · Status Akun & Preset Tema · 1 tombol CTA utama `Lapor Barang`).
  - **Zero-Pill Metadata**: Kategori, nama gedung, waktu kejadian, dan jumlah baris ditampilkan sebagai teks tenang dengan pemisah tipografi `·` atau `/` (contoh: `Elektronik · Gedung FIK · 2 jam lalu`), bukan tumpukan kapsul/pill warna-warni.
- **Aset Visual**: Foto ilustratif barang temuan/hilang kampus (KTM/dompet, charger laptop, tumbler, kunci motor, kacamata) akan dibuat dengan rasio `4:3` bergaya fotografi dokumenter rapi di permukaan meja kampus, lengkap dengan container fallback agar tidak pernah muncul gambar rusak.

### Tesis Gerakan & Smooth Scroll (`Motion` + `GSAP` + `Lenis` · Standar Impeccable)
Gerakan dirancang untuk **menjelaskan state, hubungan spasial, dan mekanisme DBMS** serta menghadirkan satu momen koreografi yang bermakna—bukan dekorasi acak yang memperlambat pengguna:

- **Pembagian Peran Library (Tanpa Tumpang Tindih)**:
  1. **Motion (`motion/react`) — Kontinuitas UI & State React**:
     - *Shared-element* (`layoutId`) untuk indikator tab aktif, filter tersegmentasi, dan item sidebar aktif.
     - `AnimatePresence` + `layout` untuk transisi halus daftar katalog saat difilter (dengan *stagger* pendek berbatas durasi total saat daftar muncul), pembukaan drawer/panel detail barang, toast notifikasi, serta perpindahan baris & sorotan status di **Lab Bab 4 (ARIES)** dan **Lab Bab 13 (OLAP Pivot/Grafik)**.
  2. **GSAP (`gsap` + `ScrollTrigger` + `@gsap/react` `useGSAP`) — Koreografi Focal & Diagram SVG DBMS**:
     - *Authored focal entrance* (`500–800ms`) pada Beranda Showcase (masked headline reveal + masuknya kartu unggulan + telemetri).
     - Segmen *scroll-scrubbed* **"Anatomi Transaksi FindIt"** (menggerakkan visual paket data dari OLTP ke WAL, Index, dan Star Schema mengikuti progres scroll).
     - Animasi jalur & node SVG pada **Query Tree & B+ Tree (Bab 5–7)**, **aliran ETL Star Schema (Bab 13)**, **paket protokol 2PC (Bab 8–9)**, dan **cincin Consistent Hashing (Bab 10–11)**.
  3. **Lenis (`lenis`) — Smooth Scroll Terkontrol**:
     - Mengelola inersia scroll halus di dokumen utama dan disinkronkan langsung ke `GSAP ScrollTrigger` via `gsap.ticker`.
     - Kontainer scroll internal yang padat (tabel `item_logs`, hasil `EXPLAIN` JSON, tabel pivot OLAP, drawer, modal) wajib memakai atribut `data-lenis-prevent` agar scroll data tetap presisi dan responsif.
- **Disiplin Timing, Kurva & Hover (Impeccable `animate.md`)**:
  - `100–150ms` untuk umpan balik instan (klik, toggle, validasi).
  - `150–300ms` untuk transisi state rutin di permukaan *Operate* (pengguna tidak pernah disuruh menunggu koreografi saat melapor atau memfilter barang).
  - `300–500ms` untuk perubahan layout, drawer, atau pergantian view.
  - `500–800ms` khusus untuk *authored focal entrance* di Beranda Showcase.
  - *Exit* selalu lebih cepat dari *entrance*; kurva utama menggunakan deselerasi alami `cubic-bezier(0.16, 1, 0.3, 1)` tanpa *bounce/elastic* refleks.
  - **Aturan Hover Anti-Flicker**: Elemen luar tetap diam agar hitbox pointer stabil; hanya lapisan anak di dalam (`.card:hover .card-surface { transform: translateY(-2px); }`) yang bergerak.
- **Aksesibilitas, Fallback & Verifikasi Motion**:
  - Konten selalu terlihat secara default (tidak tersembunyi permanen jika skrip gagal).
  - Dukungan penuh `prefers-reduced-motion`: `<MotionConfig reducedMotion="user">`, `gsap.matchMedia()`, dan penonaktifan otomatis Lenis saat *reduced motion* aktif — gerakan spasial dikurangi/dihapus, tetapi transisi warna dan opacity yang menandakan perubahan state tetap terbaca.
  - Setiap tabel dan panel lab memiliki empat kondisi lengkap (*Populated*, *Empty State* dengan ajakan aksi, *Skeleton Loading* seukuran baris tabel, serta *Inline Error Banner*, tanpa `window.alert`).
  - Semua interaksi kunci diverifikasi di browser nyata menggunakan `impeccable shot` (desktop & mobile) dan `impeccable motion-capture` (mode normal & `reduced-motion`).

---

## 3. Keputusan Produk & Trade-Off Utama

### Keputusan 1: PostgreSQL Nyata (Supabase) untuk OLTP + Bab 4, 5–7, 13 & Simulasi Terikat Data untuk Bab 8–12
- **Pendekatan Terpilih**: Menggunakan **Supabase PostgreSQL (Drizzle ORM)** yang terhubung ke backend **Vercel Serverless Functions** untuk menjalankan seluruh transaksi FindIt, audit WAL `item_logs`, indeks nyata + `EXPLAIN (ANALYZE, BUFFERS, FORMAT JSON)`, serta tabel Star Schema + Analytical SQL (`ROLLUP`, `CUBE`, `GROUPING SETS`). Sementara konsep lintas-engine (Consistent Hashing, Cypher Graph/MongoDB Document, Fragmentasi Node & 2PC, XPath/XML) dijalankan oleh modul transformasi & simulator interaktif yang membaca dataset nyata dari PostgreSQL FindIt.
- **Alasan**: Sesuai persis dengan materi slide Dr. Ani Dijah yang memang memakai PostgreSQL untuk Bab 7 (`EXPLAIN`/`ANALYZE`), Bab 12 (`SQL/XML` & `INHERITS`), dan Bab 13 (`ROLLUP`/`CUBE`), sangat mudah di-deploy gratis/murah bersama Vercel, dan menghindari beban operasional banyak cluster database terpisah.
- **Alternatif yang Dipertimbangkan**: Menyediakan banyak mesin database terpisah (MongoDB + Neo4j + Cassandra + Postgres) akan terlalu rumit untuk lingkungan prototipe kuliah dan rawan gagal saat demo.

### Keputusan 2: Isolasi Query Lab Aman (Whitelisted Preset & Parameterized Drizzle — Kompatibel Supabase Pooler)
- **Pendekatan Terpilih**: Seluruh operasi CRUD portal memakai API type-safe Drizzle ORM. Untuk **Lab Bab 5–7 (`EXPLAIN ANALYZE`)** dan **Lab Bab 13 (OLAP Cube)**, pengguna memilih skenario query, filter gedung/kategori, mode index (dengan/tanpa index scan melalui `SET LOCAL enable_indexscan = off` di dalam transaksi `BEGIN READ ONLY ... ROLLBACK` agar 100% aman pada Supabase Supavisor Transaction Pooler maupun koneksi langsung), serta dimensi OLAP (`ROLLUP`/`CUBE`/`GROUPING SETS`) yang dipetakan ke query terparameterisasi di server.
- **Alasan**: Menghindari risiko SQL Injection dari input SQL mentah sekaligus menjaga kompatibilitas penuh dengan pooling serverless Vercel + Supabase sambil tetap menghasilkan *execution plan*, *actual time*, *shared buffer hits*, dan hasil agregasi OLAP asli dari engine PostgreSQL.
- **Alternatif yang Dipertimbangkan**: Kotak input SQL bebas ke database produksi terlalu berisiko merusak skema atau mengekspos data rahasia klaim.

### Keputusan 3: Privasi Data Verifikasi Barang (Anti-Klaim Palsu)
- **Pendekatan Terpilih**: Setiap laporan temuan memisahkan `deskripsi_publik` (tampil di katalog) dari `pertanyaan_verifikasi` dan `jawaban_rahasia` (disimpan ter-hash / terisolasi di server, tidak pernah dikirim pada endpoint daftar katalog publik). Pengklaim harus menjawab pertanyaan verifikasi dan melampirkan deskripsi bukti sebelum pelapor/petugas menyetujui serah terima.
- **Alasan**: Menjaga keaslian kepemilikan barang kampus sesuai usulan awal tim, serta selaras dengan prinsip tata kelola privasi data (UU PDP No. 27/2022 di Bab 11).

### Keputusan 4: Desain Modular Berbasis Token Semantik & Kontrak Impeccable
- **Pendekatan Terpilih**: Semua properti visual (warna kampus, permukaan, radius, ukuran font, spacing) didefinisikan di satu lapisan variabel CSS semantik yang terdokumentasi dalam `PRODUCT.md` dan `DESIGN.md`, dan komponen UI dipisahkan per domain (Beranda Showcase, Portal OLTP, serta masing-masing Modul Lab).
- **Alasan**: Memenuhi kebutuhan agar desain mudah diubah oleh anggota tim di kemudian hari tanpa risiko kontras rusak atau gaya belang antarhalaman, sekaligus menjaga standar kualitas *Impeccable* di setiap iterasi.

### Keputusan 5: Strategi Motion & Smooth Scroll Terukur (`Motion` + `GSAP` + `Lenis`)
- **Pendekatan Terpilih**: Menggunakan **Motion (`motion/react`)** khusus untuk transisi state React, *shared-element* (`layoutId`), dan keluar-masuk panel; **GSAP (`gsap` + `ScrollTrigger` + `@gsap/react`)** khusus untuk koreografi pembuka Beranda Showcase, *scroll-scrubbed* arsitektur, dan animasi diagram SVG DBMS; serta **Lenis (`lenis`)** untuk *smooth scroll* halaman utama dengan isolasi `data-lenis-prevent` pada tabel/modal dan nonaktif otomatis pada `prefers-reduced-motion: reduce`.
- **Alasan**: Menghilangkan kesan web statis/*plain* dengan animasi yang bermakna dan menjelaskan proses basis data, tanpa membebani performa atau memperlambat pekerjaan operasional di mode *Operate*.
- **Alternatif yang Dipertimbangkan**: Hanya memakai transisi CSS polos terlalu kaku untuk visualisasi pohon query/ARIES/2PC dan transisi *shared-element*; sebaliknya, memakai satu library untuk semuanya (atau memasang parallax berlebihan di halaman tabel) berisiko bentrok dengan scroll tabel dan menurunkan keterbacaan.

---

## 4. Arsitektur Teknis & Strategi Data *(Referensi Teknis)*

### Diagram Arsitektur Sistem & Hierarki Komponen

```text
┌──────────────────────────────────────────────────────────────────────────────┐
│                 VERCEL EDGE CDN — KLIEN WEB (React 19 + Vite + TW v4)        │
│  ┌──────────────────────┐   ┌─────────────────────────────────────────────┐  │
│  │  Impeccable System   │   │  Motion & Smooth Scroll Engine              │  │
│  │  PRODUCT + DESIGN.md │   │  • Motion (layoutId, AnimatePresence)       │  │
│  │  FigCraft Comp-First │   │  • GSAP + ScrollTrigger (Focal & SVG DBMS)  │  │
│  │  Token Tema (3 Mode) │   │  • Lenis (Smooth Scroll + Reduced-Motion)   │  │
│  └──────────────────────┘   └──────────────────────┬──────────────────────┘  │
│  ┌──────────────────────┐   ┌──────────────────────▼──────────────────────┐  │
│  │  Auth Context        │   │              Viewport Utama                 │  │
│  │  Supabase Auth /     │   │  ┌───────────────────────────────────────┐  │  │
│  │  Dev Demo Switch     │   │  │ Beranda Showcase (Persuade/Experience)│  │  │
│  │  Bearer JWT Token    │   │  │ • Focal Entrance + Live Telemetry     │  │  │
│  └──────────┬───────────┘   │  │ • Scroll-Scrubbed Anatomi Transaksi   │  │  │
│  ┌──────────▼───────────┐   │  └───────────────────────────────────────┘  │  │
│  │  Sidebar & Top Bar   │──▶│  ┌───────────────────────────────────────┐  │  │
│  │  • Beranda Showcase  │   │  │ Portal Operasional FindIt (Operate)   │  │  │
│  │  • Portal Kampus     │   │  │ • Filter Gedung/Kategori & Search     │  │  │
│  │    - Katalog & Match │   │  │ • Detail Barang + Auto-Match + Klaim  │  │  │
│  │    - Lapor Barang    │   │  └───────────────────────────────────────┘  │  │
│  │    - Antrean Klaim   │   │  ┌───────────────────────────────────────┐  │  │
│  │  • Lab Basis Data    │   │  │ Lab Interaktif Basis Data (2-Zone)    │  │  │
│  │    - Bab 4: WAL/Log  │   │  │ • Bab 4: Audit LSN + Simulasi ARIES   │  │  │
│  │    - Bab 5-7: Index  │   │  │ • Bab 5-7: Live EXPLAIN + Query Tree  │  │  │
│  │    - Bab 13: DW/OLAP │   │  │ • Bab 13: ETL + Star Schema + Cube    │  │  │
│  │    - Bab 8-12: Extra │   │  │ • Bab 8-12: Shard/2PC, NoSQL, XML     │  │  │
│  └──────────────────────┘   │  └───────────────────────────────────────┘  │  │
└─────────────────────────────┴──────────────────────┬──────────────────────┴──┘
                                                     │ REST API (/api/*)
┌────────────────────────────────────────────────────▼─────────────────────────┐
│             VERCEL SERVERLESS FUNCTIONS (api/index.ts · Express)             │
│               (Lokal: Express Dev Server + Vite Proxy /api)                  │
│  ┌──────────────────────┐  ┌──────────────────────┐  ┌────────────────────┐  │
│  │ Middleware Auth      │  │ Router Portal OLTP   │  │ Router Lab DBMS    │  │
│  │ Verifikasi JWT       │  │ • CRUD Items & Match │  │ • Audit WAL & Tx   │  │
│  │ Supabase Auth (+     │  │ • Klaim Transaksional│  │ • Live EXPLAIN Plan│  │
│  │ Demo Guard) + Upsert │  │ • Verifikasi Rahasia │  │ • ETL & OLAP SQL   │  │
│  └──────────┬───────────┘  └──────────┬───────────┘  │ • Export XML/NoSQL │  │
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
│  │ Skema OLTP & Recovery (Bab 4-7)    │  │ Skema Data Warehouse (Bab 13)  │  │
│  │ • users, locations, items, claims  │  │ • dim_waktu, dim_lokasi (SCD2) │  │
│  │ • item_logs (WAL LSN, TxID, Op)    │  │ • dim_kategori                 │  │
│  │ • B-Tree Composite & GIN Indexes   │  │ • fact_lost_found              │  │
│  └────────────────────────────────────┘  └────────────────────────────────┘  │
└──────────────────────────────────────────────────────────────────────────────┘
```

### Model Data & Strategi Penyimpanan
1. **Entitas OLTP Inti (PostgreSQL via Drizzle ORM)**:
   - **`users`**: `id`, `uid` (Supabase Auth User UUID unik), `nama`, `npm_nim`, `email_kampus`, `no_wa`, `fakultas`, `role` (`MAHASISWA` | `PETUGAS` | `ADMIN`), `created_at`.
   - **`locations`**: `id`, `kode_gedung`, `nama_gedung` (contoh: *Gedung FIK — Rungkut Madya*, *Gedung Kuliah Bersama (GKB)*, *Perpustakaan Pusat*, *Kantin Pujasera*, *Parkiran FT*, *Gedung FEB*, *Masjid Istiqomah*), `fakultas_zona`.
   - **`items`**: `id`, `reporter_id` → `users.id`, `location_id` → `locations.id`, `tipe` (`HILANG` | `TEMUAN`), `nama_barang`, `kategori` (`Elektronik` | `Dokumen/KTM` | `Kunci` | `Dompet/Tas` | `Aksesoris` | `Buku/ATK`), `deskripsi_publik`, `pertanyaan_verifikasi`, `jawaban_rahasia_hash`, `atribut_khusus` (`jsonb` untuk variasi properti per kategori seperti merk/warna/seri — jembatan konsep semi-terstruktur), `waktu_kejadian`, `foto_url`, `status` (`OPEN` | `MATCHED` | `CLAIMED` | `RETURNED`), `created_at`.
   - **`claims`**: `id`, `item_id` → `items.id`, `claimant_id` → `users.id`, `bukti_kepemilikan`, `jawaban_verifikasi_user`, `catatan_petugas`, `status_klaim` (`PENDING` | `APPROVED` | `REJECTED`), `created_at`, `resolved_at`.
   - **`item_logs` (Audit Trail + Sumber WAL Bab 4)**: `id`, `lsn` (Log Sequence Number berurutan), `tx_id`, `op_type` (`BEGIN` | `UPDATE` | `COMMIT` | `ABORT` | `CHECKPOINT` | `CLR`), `item_id` → `items.id`, `actor_id` → `users.id`, `status_sebelum`, `status_sesudah`, `catatan`, `created_at`.
2. **Indeks PostgreSQL Nyata (Bab 5–7)**:
   - Composite B-Tree Index pada `(tipe, status, kategori)` untuk penyaringan katalog cepat.
   - B-Tree Index pada `(location_id, waktu_kejadian DESC)` untuk pencarian per gedung dan pengurutan linimasa.
   - Index pada `claims(item_id, status_klaim)` dan `item_logs(item_id, lsn)`.
   - Statistik katalog (`pg_stats` / `pg_class`) diekspos secara terkurasi di Lab Bab 7 untuk menampilkan jumlah baris (`n_r`), jumlah halaman/blok (`b_r`), dan kardinalitas nilai unik (`V(A, r)`).
3. **Skema Bintang Data Warehouse (Bab 13)**:
   - **`dim_waktu`**: `date_key`, `tanggal`, `bulan`, `nama_bulan`, `kuartal`, `tahun`, `semester_akademik`.
   - **`dim_lokasi`**: `location_key`, `location_id`, `kode_gedung`, `nama_gedung`, `fakultas_zona`, `versi_scd`, `is_current` (mendemonstrasikan *Slowly Changing Dimension Type 2*).
   - **`dim_kategori`**: `category_key`, `nama_kategori`, `tingkat_urgensi`.
   - **`fact_lost_found`**: `fact_id`, `item_id`, `date_key`, `location_key`, `category_key`, `tipe`, `jumlah_kasus`, `is_returned` (0/1), `durasi_kembali_jam`.
   - Dataset awal (*seed data*) yang kaya dan realistis (ratusan catatan historis kampus UPNVJT lintas semester & gedung) disiapkan agar perbandingan biaya *Seq Scan vs Index Scan* serta agregasi OLAP `ROLLUP`/`CUBE` terlihat signifikan dan bermakna saat demo.

### Pemetaan Komponen Interaktif & Perubahan State
- **Katalog & Pencarian**: Filter tersegmentasi (Tipe, Kategori, Gedung, Status) + input pencarian memicu fetch terparameterisasi ke `/api/items`; hasil memperbarui grid barang dan panel *Suggested Matches* (algoritma pencocokan kategori + gedung + kemiripan kata kunci antara `HILANG` dan `TEMUAN`).
- **Form Lapor Barang**: Validasi klien & server (judul, kategori, lokasi, deskripsi publik, pertanyaan & jawaban verifikasi) mengirim `POST /api/items` (terautentikasi); server menjalankan transaksi ACID untuk menyimpan barang + mencatat log WAL (`BEGIN`, `UPDATE`, `COMMIT`) di `item_logs` lalu memperbarui katalog dan menampilkan toast sukses.
- **Alur Klaim & Verifikasi**: Pengguna mengajukan klaim via `POST /api/items/:id/claims` (status barang berubah ke `CLAIMED` secara atomik dengan pencatatan LSN). Pelapor/Petugas di panel **Antrean Klaim** menekan *Setujui* atau *Tolak* (`PATCH /api/claims/:id`) yang memperbarui status barang (`RETURNED` / kembali `OPEN`) serta menulis catatan audit WAL baru.
- **Lab Bab 4 (Recovery WAL & Audit Log)**:
  - *Tab Audit Nyata*: Menampilkan tabel `item_logs` langsung dari PostgreSQL dengan LSN, TxID, operasi, sebelum/sesudah, dan filter transaksi.
  - *Tab Simulator ARIES / Crash Recovery*: Pengguna dapat menjalankan skenario transaksi klaim ganda (T1 commit, T2 aktif saat listrik padam, T3 di-abort), memicu **Simulasi Crash**, lalu melangkah per fase (*Analysis → Redo → Undo dengan CLR*) melihat perubahan tabel `Transaction Table`, `Dirty Page Table`, dan `Buffer vs Disk`.
- **Lab Bab 5–7 (Indexing, Query Optimizer & EXPLAIN)**:
  - *Live PostgreSQL EXPLAIN*: Pengguna memilih skenario query FindIt (misal: cari barang hilang per gedung & kategori, atau join `items ⋈ claims ⋈ locations`), beralih antara **Dengan Index** vs **Paksa Seq Scan**, lalu menekan **Jalankan EXPLAIN ANALYZE**. Backend mengeksekusi `EXPLAIN (ANALYZE, BUFFERS, FORMAT JSON)` di transaksi read-only terisolasi dan merender **Visualisasi Pohon Query (Query Tree)**, perbandingan waktu eksekusi (`ms`), biaya planner (*startup/total cost*), dan `shared hit blocks`.
  - *Simulator B+ Tree / Bitmap & Join Cost*: Eksplorasi interaktif struktur B+ Tree kode barang, operasi bitwise Bitmap Index (`kategori='Elektronik' AND status='OPEN'`), dan kalkulator biaya I/O *Nested Loop Join vs Sort-Merge Join vs Hash Join* memakai statistik tabel nyata (`b_r`, `b_s`, buffer `M`).
- **Lab Bab 13 (Data Warehouse, Star Schema & OLAP)**:
  - Tombol **Jalankan Sinkronisasi ETL** (`POST /api/lab/olap/etl`) menyalin & membersihkan data terbaru dari OLTP (`items` + `claims`) ke `fact_lost_found` serta menampilkan log jumlah baris baru yang masuk.
  - *OLAP Cube Explorer*: Pemilih operasi **Roll-up** (Gedung → Fakultas), **Drill-down** (Semester → Bulan), **Slice** (filter tipe Hilang/Temuan), **Dice** (multi-dimensi), serta mode query SQL (`GROUP BY ROLLUP`, `GROUP BY CUBE`, `GROUPING SETS`) yang dieksekusi langsung di PostgreSQL dan divisualisasikan dalam tabel pivot + grafik batang komparatif + cuplikan SQL asli yang berjalan.
- **Lab Bab 8–12 (Ikhtisar Terintegrasi)**:
  - *Bab 8–9 (Distribusi & Paralel)*: Visualisasi fragmentasi horizontal barang berdasarkan zona fakultas (FIK, FT, FEB, Pusat), kalkulator *Quorum* (`N, R, W`) & *Speedup Amdahl*, serta simulasi protokol *Two-Phase Commit (2PC)* saat klaim lintas gedung.
  - *Bab 10–11 (NoSQL & Big Data)*: Pratinjau representasi data FindIt yang sama dalam 4 model (Key-Value cache Redis, Dokumen JSON MongoDB, Graph jejaring relasi barang-gedung-pelapor, dan cincin *Consistent Hashing*) serta simulasi alur *MapReduce* agregasi laporan terbanyak.
  - *Bab 12 (OODB & XML)*: Demo pewarisan atribut kategori barang (`Item → Elektronik / Dokumen / Kunci`) dan tombol **Hasilkan & Query XML** yang memanfaatkan data barang nyata untuk menjalankan filter **XPath** langsung serta unduh laporan XML tervalidasi.

### Safeguard Keamanan & Integrasi Utama
- **Kredensial & Koneksi Terisolasi di Server (Vercel Env + Supabase)**: Seluruh kredensial database (`DATABASE_URL`, `DIRECT_URL`, `SUPABASE_SERVICE_ROLE_KEY`) hanya diakses di sisi server (Vercel Environment Variables) melalui `pg.Pool` SSL dengan batas koneksi ramah serverless dan Drizzle ORM; detail internal database tidak pernah bocor pada pesan error respons API.
- **Verifikasi Autentikasi & Hak Akses**: Semua endpoint mutasi (`POST`/`PATCH`/`DELETE`) mewajibkan token JWT Supabase Auth (`Authorization: Bearer`) yang diverifikasi di server (atau sesi *Demo Quick-Login* bertanda tangan khusus saat `ENABLE_DEMO_AUTH=true`), lengkap dengan pengecekan kepemilikan (hanya pelapor terkait atau petugas/admin yang berhak menyetujui/menolak klaim).
- **Perlindungan Injeksi & Privasi**: Semua query portal memakai Drizzle ORM terparameterisasi, endpoint `EXPLAIN`/OLAP hanya menjalankan skenario ter-whitelist dalam transaksi `BEGIN READ ONLY ... ROLLBACK` (aman di Supabase pooler), dan jawaban verifikasi rahasia barang tidak pernah terekspos ke klien publik.
