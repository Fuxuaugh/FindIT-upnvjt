# Milestone Progress — FindIt UPNVJT

Dokumen pelacakan progres pembangunan **FindIt UPNVJT (Portal Lost & Found Digital & Lab Basis Data Lanjut IF221114)** berdasarkan [implementation_plan.md](./implementation_plan.md) dan [PRODUCT.md](./PRODUCT.md), berjalan di atas **Supabase (PostgreSQL & Auth)** + **Vercel**, dengan standar **Impeccable (comp-first di FigCraft)** serta arsitektur motion **Motion (`motion/react`) + GSAP + Lenis**.

> [!NOTE]
> **Status Proyek Saat Ini:** **M0 sedang berjalan — Comp FigCraft & Kontrak Desain selesai (`2 / 47`), tim Swarm diaktifkan untuk eksekusi paralel.**
> Pembagian kerja dijalankan melalui agen Swarm terkoordinasi: **`copywriter`** (naskah anti-slop & dataset kampus), **`architect`** (scaffold Vercel + Supabase + Drizzle + API OLTP), **`frontend`** (token tema, Motion/GSAP/Lenis, Beranda Showcase & Portal UI), **`lab-core`** (Bab 4 & Bab 5–7), **`lab-analytics`** (Bab 13 & Bab 8–12), dan **`qa-verifier`** (audit Impeccable, keamanan & build Vercel).

---

## Ringkasan Progres Milestone

| Kode | Milestone | Fokus Utama | PIC Tim (10 Mhs) | Dependensi | Status | Progres |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **M0** | Kontrak Impeccable, FigCraft Comp, Fondasi & Motion | `PRODUCT.md`, FigCraft comp-first, stack Vercel+Supabase, tema & Motion+GSAP+Lenis | Tim 1–2 + Lead | — | **Berjalan** | `2 / 7` |
| **M1** | Skema Database Supabase, Indeks & Seed Data | Skema OLTP, B-Tree/GIN Index, Star Schema Bab 13, seed data & aset foto | Tim 3–4, 6–7, 8 | M0 | Belum Mulai | `0 / 5` |
| **M2** | Autentikasi Supabase & API Inti Portal OLTP | Supabase Auth + Demo Login, Vercel `/api/*`, CRUD ACID, auto-match & WAL log | Tim 3–4 | M1 | Belum Mulai | `0 / 5` |
| **M3** | Beranda Showcase & Portal Operasional | Beranda (sesuai comp FigCraft, GSAP+Lenis), katalog, detail (`layoutId`), klaim | Tim 1–2, 3–4 | M0, M2 | Belum Mulai | `0 / 6` |
| **M4** | Lab Bab 4 — Recovery WAL & Audit Log | Tabel `item_logs` live & simulator ARIES beranimasi (`motion/react`) | Tim 5 | M2 | Belum Mulai | `0 / 4` |
| **M5** | Lab Bab 5–7 — Index, Optimizer & EXPLAIN | Live `EXPLAIN ANALYZE` (pooler-safe), Query Tree SVG (GSAP), `pg_stats` & Join | Tim 6–7 | M1, M2 | Belum Mulai | `0 / 5` |
| **M6** | Lab Bab 13 — Data Warehouse & OLAP | Sinkronisasi ETL beranimasi, Star Schema SCD2, OLAP (`ROLLUP`/`CUBE`) | Tim 8 | M1, M2 | Belum Mulai | `0 / 4` |
| **M7** | Lab Bab 8–12 — Distribusi, NoSQL & XML | Fragmentasi/Quorum/2PC SVG, Polyglot/Consistent Hashing, Pewarisan & XML | Tim 9–10 | M2 | Belum Mulai | `0 / 4` |
| **M8** | Audit Impeccable, Keamanan & Deploy Vercel | `impeccable shot`/`motion-capture`, audit, polish, deploy Vercel+Supabase & demo | Tim 1–10 | M3–M7 | Belum Mulai | `0 / 7` |

**Total Keseluruhan:** `2 / 47` tugas selesai (`4%`)

---

## Alur Dependensi & Paralelisasi Tim

Setelah **M0 → M1 → M2** selesai sebagai fondasi bersama, pengembangan **M3 (Beranda Showcase & UI Portal)** serta empat modul lab (**M4, M5, M6, M7**) dapat dikerjakan secara **paralel** oleh masing-masing sub-tim sebelum disatukan, diaudit dengan **Impeccable**, dan di-deploy ke **Vercel** di **M8**.

```mermaid
flowchart LR
    M0["M0: Impeccable, FigCraft Comp & Fondasi"] --> M1["M1: Skema Supabase, Index & Seed"]
    M1 --> M2["M2: Supabase Auth & API OLTP"]
    M2 --> M3["M3: Beranda Showcase & UI Portal"]
    M2 --> M4["M4: Lab Bab 4 (WAL/ARIES)"]
    M2 --> M5["M5: Lab Bab 5-7 (Index/EXPLAIN)"]
    M2 --> M6["M6: Lab Bab 13 (DW/OLAP)"]
    M2 --> M7["M7: Lab Bab 8-12 (Extra)"]
    M3 --> M8["M8: Audit Impeccable & Deploy Vercel"]
    M4 --> M8
    M5 --> M8
    M6 --> M8
    M7 --> M8
```

---

## Daftar Rinci Milestone

### Milestone 0 (M0) — Kontrak Impeccable, FigCraft Comp, Fondasi Proyek & Motion Engine
**PIC:** Tim 1–2 (Frontend & Tema) + Lead Backend  
**Tujuan:** Mengunci kontrak produk & comp visual di FigCraft sebelum menulis kode, menyiapkan struktur Vercel + Supabase + Vite, sistem token tema, serta lapisan terpusat **Motion + GSAP + Lenis**.

- [x] **0.1 Kontrak Produk Impeccable (`PRODUCT.md` & Konfigurasi)**: Selesaikan `PRODUCT.md` (`impeccable init`) dan simpan preferensi `buildPath: "comp"` di `.impeccable/config.json`.
- [x] **0.2 Comp-First Beranda Showcase di FigCraft & Direction Contract**: Jalankan penentuan arah visual Impeccable (`concept-seed` / kontrak arah + *Motion Thesis*), rancang comp resolusi penuh **Beranda Showcase UPNVJT** (Desktop 1440px, Mobile 390px, dan Spec Sistem Tema/Motion) di **FigCraft** (`design/findit-showcase.figcraft`), ekspor PNG ke `.impeccable/mocks/` dan `design/exports/`.
- [ ] **0.3 Inisialisasi Proyek, Vercel Config & Toolchain**: Setup React 19 + Vite + Tailwind v4, Express adapter untuk **Vercel Serverless Functions** (`api/index.ts` + `vercel.json` SPA rewrites + Vite dev proxy `/api`), TypeScript, Drizzle ORM/Kit, **`motion` (`motion/react`)**, **`gsap` + `@gsap/react`**, dan **`lenis`**, dengan struktur folder modular (`showcase/`, `portal/`, `labs/bab4/`, `labs/bab5-7/`, `labs/bab13/`, `labs/bab8-12/`).
- [ ] **0.4 Koneksi Supabase PostgreSQL & Error Handling**: Konfigurasi `pg.Pool` SSL ramah serverless via `DATABASE_URL` (Supabase Supavisor Pooler) + `DIRECT_URL` (migrasi & seed), template `.env.example`, endpoint `GET /api/health`, serta lapisan *two-layer error handling* agar detail internal DB tidak bocor.
- [ ] **0.5 Sistem Token Tema CSS & Primitif Anti-Slop**: Definisikan token semantik terpusat (kanvas, permukaan utama, lapisan neutral sekunder sidebar/toolbar, aksen UPNVJT `#2D4F38` + `#B3871E`, 3 preset tampilan + `@custom-variant dark`), tipografi 2+1 (`tabular-nums` untuk data/SQL/LSN), 7 state komponen (`default, hover, focus, active, disabled, loading, error`), dan 4 state halaman (*Populated, Empty, Skeleton, Inline Error*).
- [ ] **0.6 Engine Motion & Smooth Scroll Terpusat**: Bangun `SmoothScrollProvider` (**Lenis** tersinkron ke `GSAP ScrollTrigger` via `gsap.ticker`, otomatis nonaktif saat `prefers-reduced-motion: reduce`, dukungan `data-lenis-prevent` pada tabel/drawer/modal), bungkus root dengan `<MotionConfig reducedMotion="user">`, dan siapkan preset kurva (`cubic-bezier(0.16, 1, 0.3, 1)`), helper `gsap.matchMedia()`, serta pola hover anti-flicker (`.card:hover .card-surface`).
- [ ] **0.7 Shell Navigasi Workspace**: Implementasi *Desktop Workspace* (baseline `1440px`, responsif struktural ke mobile dengan sticky `<= 15%` tinggi layar) terdiri atas Sidebar kiri `256px` (grup **Beranda**, **Portal Kampus**, **Lab Basis Data** dengan indikator aktif `layoutId`) dan Top Bar 3 zona (Breadcrumb · Status Akun & Preset Tema · CTA `Lapor Barang`).

**Kriteria Selesai (DoD):**
- `PRODUCT.md`, comp **FigCraft** yang disetujui, dan Direction Contract lengkap sebelum kode UI ditulis.
- Aplikasi berjalan lokal (Vite + API Express) dan siap di-build untuk Vercel, `/api/health` terhubung ke Supabase PostgreSQL, dan 3 preset tema berfungsi dengan kontras terjaga.
- Lenis + GSAP ScrollTrigger + Motion aktif tanpa bentrok scroll dan otomatis menghormati `prefers-reduced-motion`.

---

### Milestone 1 (M1) — Skema Database Supabase (OLTP + Index + Star Schema) & Seed Data
**PIC:** Tim 3–4 (OLTP), Tim 6–7 (Indexing), Tim 8 (Data Warehouse)  
**Tujuan:** Membangun seluruh tabel relasional, indeks nyata, skema Data Warehouse, dan dataset kampus UPNVJT di Supabase PostgreSQL agar demo optimasi query & OLAP bermakna.

- [ ] **1.1 Skema OLTP Inti (Drizzle ORM)**: Definisikan tabel `users` (`uid` Supabase Auth), `locations`, `items` (termasuk `pertanyaan_verifikasi`, `jawaban_rahasia_hash`, `atribut_khusus` `jsonb`), `claims`, dan `item_logs` (`lsn`, `tx_id`, `op_type`, status sebelum/sesudah).
- [ ] **1.2 Indeks PostgreSQL Nyata (Bab 5–7)**: Buat Composite B-Tree Index pada `items(tipe, status, kategori)`, B-Tree pada `items(location_id, waktu_kejadian DESC)`, GIN Index pada `items(atribut_khusus)`, serta index pada `claims(item_id, status_klaim)` dan `item_logs(item_id, lsn)`.
- [ ] **1.3 Skema Bintang Data Warehouse (Bab 13)**: Definisikan tabel `dim_waktu`, `dim_lokasi` (dengan kolom `versi_scd`, `is_current` untuk SCD Type 2), `dim_kategori`, dan `fact_lost_found`.
- [ ] **1.4 Migrasi (`DIRECT_URL`) & Seed Data Kaya UPNVJT**: Siapkan script migrasi + seeding idempoten ke Supabase berisi data gedung kampus UPNVJT (GKB, FIK, FT, FEB, FISIP, Perpustakaan, Kantin Pujasera, Parkiran FT, Masjid Istiqomah), akun contoh, dan ratusan data historis barang/klaim/log lintas semester agar perbandingan *Seq Scan vs Index Scan* serta agregasi OLAP terlihat signifikan.
- [ ] **1.5 Aset Foto Dokumenter Barang (`4:3`)**: Siapkan foto ilustratif barang kampus (KTM/dompet, charger laptop, tumbler, kunci motor, kacamata) dengan rasio `4:3` dan container fallback anti-broken-image.

**Kriteria Selesai (DoD):**
- Migrasi dan seeding via `DIRECT_URL` berjalan bersih dan idempoten di Supabase PostgreSQL.
- Verifikasi `pg_indexes` menunjukkan seluruh B-Tree & GIN index aktif, serta statistik `ANALYZE` terisi.
- Ratusan baris data tersebar realistis di lintas gedung, kategori, status, dan periode semester.

---

### Milestone 2 (M2) — Autentikasi Supabase & API Inti Portal OLTP
**PIC:** Tim 3–4 (OLTP & Verifikasi Klaim)  
**Tujuan:** Menghadirkan seluruh backend operasional FindIt yang aman, kompatibel Vercel Serverless, transaksional (ACID), teraudit WAL, dan menjaga privasi data verifikasi barang.

- [ ] **2.1 Supabase Auth, Demo Quick-Login & Upsert Pengguna**: Implementasi **Supabase Auth** (Google OAuth / Email via `@supabase/supabase-js`, JWT di header `Authorization: Bearer`) + verifikasi JWT di server + opsi **Dev/Demo Quick-Login** (*Mahasiswa* & *Petugas Kampus* terkontrol via `ENABLE_DEMO_AUTH`) + upsert otomatis ke tabel `users` (profil NIM/NPM, fakultas, no WA, role `MAHASISWA` / `PETUGAS` / `ADMIN`).
- [ ] **2.2 API Katalog, Telemetri & Privasi Field**: Bangun `GET /api/items`, `GET /api/locations`, dan `GET /api/metrics` (metrik operasional & telemetri beranda) dengan filter terparameterisasi (tipe, kategori, gedung, status, kata kunci) dan jaminan `jawaban_rahasia_hash` tidak pernah dikirim ke publik.
- [ ] **2.3 API Detail Barang & Auto-Matching**: Bangun `GET /api/items/:id` yang mengembalikan info publik, linimasa status dari `item_logs`, dan daftar *Suggested Matches* (algoritma pencocokan kategori + gedung + kemiripan kata kunci antara laporan `HILANG` dan `TEMUAN`).
- [ ] **2.4 API Lapor Barang Transaksional (ACID + WAL)**: Bangun `POST /api/items` (wajib login) dengan validasi input, hashing jawaban verifikasi rahasia, penyimpanan dalam satu transaksi PostgreSQL (`BEGIN → INSERT item → INSERT item_logs WAL → COMMIT`).
- [ ] **2.5 API Alur Klaim & Verifikasi Kepemilikan**: Bangun `POST /api/items/:id/claims` (atomik: insert klaim, ubah status barang ke `CLAIMED`, catat LSN di `item_logs`) serta `PATCH /api/claims/:id` (cek hak akses pelapor/petugas/admin; setujui → `RETURNED` atau tolak → `OPEN` secara atomik + catat WAL baru).

**Kriteria Selesai (DoD):**
- Endpoint publik (`GET`) bisa diakses tanpa login; seluruh endpoint mutasi menolak request tanpa token valid (`401`) atau tanpa hak kepemilikan (`403`).
- Setiap pembuatan laporan, pengajuan klaim, dan persetujuan/penolakan klaim menghasilkan entri berurutan di `item_logs`.
- Pengujian respons JSON publik memastikan `jawaban_rahasia_hash` nol kebocoran.

---

### Milestone 3 (M3) — Beranda Showcase Kampus & Antarmuka Portal Operasional FindIt
**PIC:** Tim 1–2 (Frontend & Tema) & Tim 3–4 (Integrasi OLTP)  
**Tujuan:** Mewujudkan Beranda Showcase sesuai comp **FigCraft** (tidak *plain*) serta alur operasional Portal yang gesit, taktil, dan rapi.

- [ ] **3.1 Beranda Showcase Kampus (*Persuade + Experience Mode*)**: Bangun halaman pembuka editorial UPNVJT mengikuti comp **FigCraft** yang disetujui, lengkap dengan *authored focal entrance* (**GSAP Timeline**, `500–800ms`), telemetri live Supabase, pratinjau kartu barang temuan dokumenter, dan segmen *scroll-scrubbed* (**Lenis + GSAP ScrollTrigger**) **"Anatomi Satu Laporan FindIt"** (OLTP → WAL → Index → OLAP) dengan CTA instan ke Katalog & Lab.
- [ ] **3.2 Katalog Barang & Metrik Operasional (*Operate Mode*)**: Bangun 4 ringkasan metrik datar, bilah pencarian, filter tersegmentasi dengan indikator `layoutId` (`motion/react`), grid kartu barang berdisiplin *zero-pill* (`Elektronik · Gedung FIK · 2 jam lalu`), animasi penyaringan daftar (`AnimatePresence` + stagger terbatas), dan hover aman `.card-surface`.
- [ ] **3.3 Panel/Halaman Detail Barang & Suggested Matches**: Transisi buka-tutup halus (`300–450ms`, `data-lenis-prevent` pada drawer), foto `4:3` dengan fallback, linimasa status (`Dilaporkan → Menunggu Verifikasi → Terverifikasi → Dikembalikan`), daftar *Suggested Matches*, dan tombol **Ajukan Klaim Kepemilikan**.
- [ ] **3.4 Form Lapor Barang**: Form tervalidasi untuk tipe Hilang/Temuan, kategori, gedung UPNVJT, waktu kejadian, deskripsi publik, atribut khusus kategori (`jsonb`), serta pertanyaan & jawaban verifikasi rahasia; tangani 7 state kontrol, error inline, dan toast konfirmasi (`motion/react`, tanpa `window.alert`).
- [ ] **3.5 Modal Klaim & Tab Antrean Klaim**: Form pengajuan klaim (menjawab pertanyaan verifikasi + deskripsi bukti) dan halaman **Antrean Klaim** bagi pelapor/petugas untuk meninjau serta menekan *Setujui* atau *Tolak* secara atomik dengan momen *delight* terukur saat barang resmi terverifikasi/dikembalikan.
- [ ] **3.6 Alur Login & Kelengkapan Profil Kampus**: Integrasikan Supabase Auth (Google / Email) + pemilih peran *Demo Quick-Login* saat mode demo aktif, tampilan status akun di Top Bar, dan modal/halaman kelengkapan profil (NIM/NPM, Fakultas, No WA) tanpa mengganggu mode jelajah baca publik.

**Kriteria Selesai (DoD):**
- Beranda Showcase setia pada comp FigCraft dan mulus di-scroll (Lenis + GSAP), sementara Portal tetap instan (`150–250ms` di mode *Operate*).
- Alur E2E berjalan mulus di browser: Beranda → jelajah publik → login → lapor barang → muncul *Suggested Match* → ajukan klaim → setujui di Antrean Klaim → status `Dikembalikan`.

---

### Milestone 4 (M4) — Lab Bab 4: Recovery WAL & Audit Log Klaim
**PIC:** Tim 5 (Bab 4 — Recovery & Logging)  
**Tujuan:** Menghubungkan jejak transaksi nyata dari portal ke antarmuka lab serta menyediakan simulator interaktif pemulihan crash ARIES/WAL yang mudah diikuti secara visual.

- [ ] **4.1 API Audit Trail WAL Nyata**: Bangun endpoint `GET /api/lab/wal/logs` untuk mengambil catatan `item_logs` PostgreSQL beserta filter `tx_id`, `op_type`, `item_id`, dan ringkasan statistik transaksi (`COMMIT` vs `ABORT` vs `CHECKPOINT`).
- [ ] **4.2 Tab Audit Log Nyata (Two-Zone Sandbox)**: Tabel `item_logs` live (`data-lenis-prevent`, `JetBrains Mono` + `tabular-nums`) menampilkan `LSN`, `TxID`, operasi, barang terkait, status sebelum/sesudah dengan transisi masuk baris baru (`motion/react`) dan label teks status warna semantik.
- [ ] **4.3 Engine Simulator ARIES / Crash Recovery**: Implementasikan state machine skenario transaksi klaim ganda (T1 commit, T2 aktif saat crash, T3 abort) lengkap dengan pemicu **Simulasi Crash** dan kontrol langkah bertahap (*Analysis → Redo → Undo dengan CLR*).
- [ ] **4.4 Visualisasi Tabel Internal ARIES Beranimasi**: Visualisasikan perubahan `Transaction Table`, `Dirty Page Table`, dan perbandingan `Buffer vs Disk` secara sinkron dengan transisi sorotan `motion/react` (termasuk indikator crash & penyisipan record `CLR`) pada dek kontrol kanan (*Run, Step Forward, Simulate Crash, Reset*).

**Kriteria Selesai (DoD):**
- Aksi nyata membuat laporan/klaim di Portal langsung muncul sebagai baris LSN baru di Tab Audit Log Bab 4.
- Simulator ARIES dapat dijalankan penuh atau langkah-demi-langkah hingga seluruh fase *Analysis → Redo → Undo (CLR)* konsisten dan jelas dibaca.

---

### Milestone 5 (M5) — Lab Bab 5–7: Indexing, Query Optimizer & Live EXPLAIN
**PIC:** Tim 6–7 (Bab 5–7 — Storage, Indexing & Optimizer)  
**Tujuan:** Menjalankan `EXPLAIN (ANALYZE, BUFFERS, FORMAT JSON)` asli dari Supabase PostgreSQL secara aman dan memvisualisasikan struktur indeks serta model biaya join secara interaktif.

- [ ] **5.1 API Live EXPLAIN Aman (Whitelisted, Read-Only & Pooler-Safe)**: Bangun endpoint `POST /api/lab/explain` berisi skenario query FindIt ter-whitelist (filter gedung+kategori, join `items ⋈ claims ⋈ locations`, filter atribut JSONB) dalam transaksi `BEGIN READ ONLY ... ROLLBACK` (aman di Supabase Transaction Pooler), dengan opsi toggle `SET LOCAL enable_indexscan = off` / `enable_bitmapscan = off`.
- [ ] **5.2 API Statistik Katalog PostgreSQL**: Bangun endpoint `GET /api/lab/stats` yang membaca `pg_class` & `pg_stats` secara terkurasi untuk mengekspos jumlah baris (`n_r`), jumlah blok/halaman (`b_r`), daftar indeks aktif, dan kardinalitas nilai unik (`V(A, r)`).
- [ ] **5.3 UI Live EXPLAIN & Visualisasi Query Tree SVG (GSAP)**: Render hasil JSON `EXPLAIN ANALYZE` menjadi diagram pohon eksekusi (*Query Tree*) dengan animasi alur node & jalur biaya berbasis **GSAP SVG**, panel perbandingan berdampingan (**Dengan Index** vs **Paksa Seq Scan**), waktu eksekusi (`ms`), planner cost, dan `shared hit blocks`.
- [ ] **5.4 Simulator B+ Tree & Bitmap Index**: Bangun visualisasi interaktif jalur pencarian B+ Tree kode barang (animasi traversal node dengan **GSAP/Motion**) dan operasi bitwise Bitmap Index (`kategori='Elektronik' AND status='OPEN'`) terikat data FindIt.
- [ ] **5.5 Kalkulator Biaya Join (Cost Model)**: Implementasikan komparator biaya I/O *Nested Loop Join vs Sort-Merge Join vs Hash Join* yang otomatis terisi oleh statistik nyata tabel (`b_r`, `b_s`) dengan kontrol ukuran buffer `M` dan batang perbandingan beranimasi halus.

**Kriteria Selesai (DoD):**
- Menjalankan skenario query di UI menghasilkan *execution plan* asli dari Supabase PostgreSQL dan menunjukkan perbedaan terukur antara *Index/Bitmap Scan* dan *Seq Scan*.
- Tidak ada input SQL mentah bebas; seluruh eksekusi dijamin `READ ONLY` dan aman dari SQL Injection.

---

### Milestone 6 (M6) — Lab Bab 13: Data Warehouse, Star Schema & OLAP
**PIC:** Tim 8 (Bab 13 — Data Warehouse & OLAP)  
**Tujuan:** Mendemonstrasikan alur lengkap OLTP → ETL → Star Schema → Query Analitik OLAP nyata di PostgreSQL dengan visualisasi interaktif.

- [ ] **6.1 Pipeline & API Sinkronisasi ETL**: Bangun `POST /api/lab/olap/etl` untuk mengekstrak, membersihkan, dan memuat data terbaru dari `items` + `claims` ke `dim_waktu`, `dim_lokasi` (mendukung simulasi pembaruan SCD Type 2), `dim_kategori`, dan `fact_lost_found`, serta mengembalikan log baris yang masuk/diperbarui.
- [ ] **6.2 API Query OLAP PostgreSQL**: Bangun `GET /api/lab/olap/query` yang mengeksekusi query analitik asli `GROUP BY ROLLUP`, `GROUP BY CUBE`, dan `GROUPING SETS` dengan parameter operasi *Roll-up*, *Drill-down*, *Slice*, dan *Dice*, sekaligus mengembalikan cuplikan SQL asli yang berjalan.
- [ ] **6.3 Visualisasi Star Schema & Aliran ETL (GSAP SVG)**: Bangun diagram interaktif Skema Bintang FindIt (`fact_lost_found` + 3 tabel dimensi + status SCD Type 2) di mana tombol **Jalankan Sinkronisasi ETL** memicu animasi aliran paket data nyata di jalur SVG menuju tabel fakta beserta log hasil ETL.
- [ ] **6.4 OLAP Cube Explorer (Pivot + Grafik + SQL)**: Bangun kontrol *Roll-up* (Gedung → Fakultas), *Drill-down* (Semester → Bulan), *Slice* (Hilang/Temuan), *Dice* (multi-dimensi), serta mode `ROLLUP`/`CUBE`/`GROUPING SETS` yang menampilkan tabel pivot (`data-lenis-prevent`, `tabular-nums`), grafik batang komparatif bertransisi (`motion/react`), dan panel SQL.

**Kriteria Selesai (DoD):**
- Data barang baru yang baru saja dilaporkan di Portal dapat langsung ditarik melalui tombol **Jalankan Sinkronisasi ETL** dan tercermin pada angka agregasi OLAP.
- Ketiga mode analitik (`ROLLUP`, `CUBE`, `GROUPING SETS`) mengembalikan subtotal & grand total asli dari PostgreSQL.

---

### Milestone 7 (M7) — Lab Bab 8–12: Ikhtisar Terintegrasi (Distribusi, NoSQL & OODB/XML)
**PIC:** Tim 9–10 (Bab 8–12 — Distribusi, NoSQL & OODB/XML)  
**Tujuan:** Melengkapi seluruh cakupan silabus Bab 8–12 melalui modul simulasi dan transformasi interaktif yang membaca dataset nyata FindIt dari PostgreSQL.

- [ ] **7.1 API Data Transformasi & Ekspor XML**: Bangun endpoint `/api/lab/advanced/*` untuk ringkasan fragmentasi horizontal per zona fakultas, transformasi data barang nyata ke format Polyglot (KV, JSON Document, Graph nodes/edges), serta generator dokumen XML + evaluasi filter XPath.
- [ ] **7.2 Modul Bab 8–9 (Distribusi & Paralel)**: Visualisasi fragmentasi horizontal barang per zona fakultas (FIK, FT, FEB, Pusat), kalkulator *Quorum* (`N, R, W`) & *Speedup Amdahl*, serta simulator protokol *Two-Phase Commit (2PC)* dengan animasi pesan `PREPARE / VOTE / COMMIT` antar node berbasis **GSAP SVG**.
- [ ] **7.3 Modul Bab 10–11 (NoSQL & Big Data)**: Pratinjau 4 model data FindIt (Key-Value cache Redis, Dokumen JSON MongoDB, Graph jejaring relasi barang–gedung–pelapor, dan cincin *Consistent Hashing* interaktif) serta simulasi alur *MapReduce* agregasi lokasi/kategori terbanyak.
- [ ] **7.4 Modul Bab 12 (OODB & XML)**: Demo pewarisan atribut kategori barang (`Item → Elektronik / Dokumen / Kunci` berbasis `atribut_khusus`), panel **Hasilkan & Query XML** dengan filter **XPath** langsung pada data barang nyata (transisi hasil `motion/react`), dan tombol unduh laporan XML tervalidasi.

**Kriteria Selesai (DoD):**
- Seluruh panel Bab 8–12 membaca data aktual dari database FindIt (bukan sekadar data statis mati).
- Query XPath berjalan langsung dan menghasilkan file `.xml` valid yang dapat diunduh.

---

### Milestone 8 (M8) — Audit Impeccable, Keamanan, Deploy Vercel & Kesiapan Demo Dosen
**PIC:** Seluruh Tim (Tim 1–10)  
**Tujuan:** Memverifikasi kualitas visual, kelancaran motion, keamanan, men-deploy ke **Vercel + Supabase**, dan memastikan seluruh tim siap presentasi.

- [ ] **8.1 Audit Keamanan & Privasi**: Verifikasi kredensial Supabase hanya di server (Vercel Env), pengecekan token & kepemilikan pada semua mutasi, proteksi SQL Injection & `READ ONLY` pada endpoint lab, serta kepatuhan privasi (jawaban rahasia tidak terekspos, selaras UU PDP No. 27/2022).
- [ ] **8.2 Verifikasi Visual Impeccable (`impeccable shot` & `DESIGN.md`)**: Tangkap dan periksa tampilan nyata di desktop (`1440px`) dan mobile pada semua rute & 3 preset tema (UPNVJT / Netral / Dark), cocokkan Beranda Showcase terhadap comp FigCraft, lalu hasilkan `DESIGN.md` & `.impeccable/design.json` dari sistem final.
- [ ] **8.3 Verifikasi Motion Impeccable (`impeccable motion-capture`)**: Rekam dan evaluasi gerakan interaksi kunci (Beranda Showcase, filter/drawer Portal, simulator ARIES/Query Tree/ETL) dalam mode **normal** dan **`prefers-reduced-motion`**, pastikan tidak ada jank, pointer flicker, atau scroll trap dari Lenis.
- [ ] **8.4 Pass Kualitas `/impeccable audit` & `/impeccable polish`**: Jalankan audit teknis (a11y, keyboard navigation, performa, responsivitas) lalu lakukan *polish* akhir untuk menuntaskan seluruh temuan visual maupun interaksi.
- [ ] **8.5 Uji Integrasi End-to-End Lintas Modul**: Jalankan uji alur terhubung: Beranda Showcase → buat laporan & klaim di Portal → cek LSN baru di Bab 4 → jalankan `EXPLAIN ANALYZE` di Bab 5–7 → jalankan ETL & OLAP `ROLLUP`/`CUBE` di Bab 13 → uji XML/XPath & 2PC di Bab 8–12.
- [ ] **8.6 Deploy Produksi Vercel + Supabase**: Konfigurasi Environment Variables di Vercel (`DATABASE_URL`, `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `ENABLE_DEMO_AUTH`), uji cold-start Serverless Functions `/api/*`, SPA rewrites, SSL koneksi Supabase, dan redirect URL OAuth.
- [ ] **8.7 Dokumentasi Tim & Runbook Demo Kuliah**: Dokumentasikan panduan setup lokal, lokasi token CSS & `DESIGN.md` untuk tim 10 mahasiswa, serta skenario demo berurutan (10–15 menit) memetakan giliran presentasi Tim 1–10.

**Kriteria Selesai (DoD):**
- URL produksi Vercel berjalan mulus terhubung ke Supabase tanpa error konsol maupun error `5xx` pada Serverless Functions.
- Seluruh pengecekan `impeccable shot`, `impeccable motion-capture` (normal & reduced motion), dan `/impeccable audit` lulus tanpa isu material.
- Seluruh 10 anggota tim dapat menjalankan proyek secara lokal dan mempresentasikan modul masing-masing.
