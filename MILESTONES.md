# Milestone Progress — FindIt UPNVJT (v2 Product)

Dokumen pelacakan progres pembangunan **FindIt UPNVJT (Portal Lost & Found Digital Kampus UPN "Veteran" Jawa Timur)** berdasarkan [PRODUCT.md](./PRODUCT.md) dan [implementation_plan.md](./implementation_plan.md), selaras dengan **10 layar desain FigCraft v2** (`design/findit-v2-product.figcraft` & `design/findit-v2-product.fig`), berjalan di atas **Supabase (PostgreSQL & Auth)** + **Vercel** dengan **Motion (`motion/react`) + GSAP + Lenis**.

> [!NOTE]
> **Status Proyek Saat Ini:** Implementasi produk v2 (10 layar desktop & mobile responsif, tipografi **Poppins + Plus Jakarta Sans**, API operasional + privasi UU PDP, tanpa materi/simulasi kuliah) **telah selesai diverifikasi secara lokal**. Hanya tersisa langkah deploy produksi **4.4** menggunakan kredensial Supabase & Vercel milik pengguna.

---

## Ringkasan Progres Milestone

| Kode | Milestone | Fokus Utama | Status | Progres |
| :--- | :--- | :--- | :--- | :--- |
| **M0** | Kontrak Produk, Desain 10 Layar FigCraft v2 & Fondasi | `PRODUCT.md`, 10 layar FigCraft v2 + `.fig`, token tema **Poppins + Plus Jakarta Sans**, Motion/GSAP/Lenis | **Selesai** | `5 / 5` |
| **M1** | Skema Database Supabase, Indeks & Seed Data | Skema OLTP (`users` + `jenis_kelamin`, `locations`, `items`, `claims`, `item_logs`), B-Tree/GIN index, seed 9 gedung & foto 4:3 | **Selesai** | `4 / 4` |
| **M2** | Autentikasi, Registrasi, Profil & API Portal OLTP | Register/Login/Profile API, Supabase Auth + Demo Quick-Login, transaksi ACID, auto-match & proteksi kontak UU PDP | **Selesai** | `5 / 5` |
| **M3** | 10 Layar Frontend Produk (Beranda s.d. Tentang Kami) | Top Nav Rail seragam, Beranda, Katalog 9 Gedung, Detail & Suggested Matches, Modal Klaim, Antrean Klaim, Login, Register, Lapor, Profil, Tentang Kami | **Selesai** | `6 / 6` |
| **M4** | Verifikasi E2E, Audit Visual & Kesiapan Deploy Vercel | Typecheck, production build, uji API/UI E2E, verifikasi visual browser nyata, kesiapan deploy Vercel + Supabase | **Siap Deploy** | `3 / 4` |

---

## Daftar Rinci Milestone

### Milestone 0 (M0) — Kontrak Produk, Desain 10 Layar FigCraft v2 & Fondasi
- [x] **0.1 Sinkronisasi `PRODUCT.md` & `implementation_plan.md`**: Fokus penuh ke implementasi produk Lost & Found operasional kampus (tanpa materi/lab kuliah).
- [x] **0.2 Desain 10 Layar Desktop `1440px` di FigCraft v2**: Seluruh 10 layar (Beranda, Katalog & Filter 9 Gedung, Detail & Suggested Matches, Modal Klaim, Antrean Klaim, Masuk, Registrasi, Lapor Hilang/Temuan, Profil Pengguna, Tentang Kami) selesai dan diekspor ke `design/findit-v2-product.figcraft`, `design/findit-v2-product.fig`, serta `design/exports/v2/*.png`.
- [x] **0.3 Sistem Token Tema Modern (`Poppins + Plus Jakarta Sans`)**: Radius lembut (`12px` kartu, `8px` kontrol, `16px` modal), 3 preset tema (`UPNVJT`, `Netral`, `Gelap`), dan bebas teks eyebrow/header dekoratif yang kaku.
- [x] **0.4 Toolchain Vercel + Supabase + Vite + Drizzle**: Adapter Express serverless (`api/index.ts`, `vercel.json`), Vite proxy `/api`, TypeScript strict, dan Drizzle ORM.
- [x] **0.5 Engine Motion & Smooth Scroll Terpusat**: `SmoothScrollProvider` (Lenis + GSAP ScrollTrigger + `prefers-reduced-motion`) dan preset kurva `motion/react`.

### Milestone 1 (M1) — Skema Database Supabase, Indeks & Seed Data
- [x] **1.1 Skema OLTP Inti & Indeks Kinerja PostgreSQL**: Tabel `users`, `locations`, `items`, `claims`, `item_logs` lengkap dengan Composite B-Tree & GIN Index.
- [x] **1.2 Kolom `jenis_kelamin` & Pembersihan Skema Produk**: Kolom `jenis_kelamin` ditambahkan pada `users` (selaras layar Registrasi & Profil) dan seluruh tabel khusus praktikum dibersihkan.
- [x] **1.3 Dataset 9 Gedung UPNVJT & Seed Idempoten**: 9 lokasi resmi kampus (FIK, GKB, FT, FEB, Perpustakaan, FISIP, Kantin, Parkiran, Masjid) + seed idempoten tanpa teks mata kuliah.
- [x] **1.4 Aset Foto Dokumenter `4:3`**: 4 foto barang kampus di `public/assets/items/` + fallback arsip tanpa foto.

### Milestone 2 (M2) — Autentikasi, Registrasi, Profil & API Portal OLTP
- [x] **2.1 Supabase Auth JWT & Demo Quick-Login**: Middleware verifikasi token, upsert pengguna otomatis, dan mode demo terkontrol via `ENABLE_DEMO_AUTH`.
- [x] **2.2 Endpoint Registrasi, Login & Profil Lengkap**: `POST /api/auth/register`, `POST /api/auth/login` (email kampus/NPM), dan `jenisKelamin` pada `PATCH /api/auth/profile`.
- [x] **2.3 API Katalog, Detail Barang & Suggested Matches**: Filter gedung/kategori/tipe/kata kunci + auto-matching skor persentase & jaminan nol kebocoran `jawaban_rahasia_hash`.
- [x] **2.4 Proteksi Privasi Kontak WhatsApp (UU PDP) & Filter Laporan Saya**: Nomor WhatsApp serah terima pada `GET /api/claims` & `PATCH /api/claims/:id` hanya dibuka server saat `APPROVED`, serta filter `mine=true` pada `GET /api/items`.
- [x] **2.5 Pembersihan Rute Backend Khusus Kuliah**: Seluruh rute `/api/lab/*` dihapus (`404`).

### Milestone 3 (M3) — Implementasi 10 Layar Frontend Produk
- [x] **3.1 Top Nav Rail Seragam & Footer Institusional (`AppShell`)**: Navigasi seragam (`Beranda · Katalog Barang · Antrean Klaim · Tentang Kami · Masuk/Profil · + Lapor Barang`) tanpa sidebar lab atau tag mata kuliah.
- [x] **3.2 Beranda (`/` — `ShowcasePage`)**: Headline `Temukan Barang Kampus UPNVJT.`, bilah pencarian + 9 gedung, 4 metrik operasional, peta zona kampus interaktif + pratinjau spesimen 4:3, laporan terbaru, dan 4 langkah pengembalian.
- [x] **3.3 Katalog (`/katalog`) & Detail + Modal Klaim (`/katalog/:id`)**: Filter 9 gedung, kartu foto 4:3 + fallback tanpa foto, halaman Detail penuh dengan linimasa 4 tahap, Suggested Matches, dan Modal Ajukan Klaim terpusat.
- [x] **3.4 Antrean Klaim (`/klaim`)**: Baris tinjauan klaim berfoto 4:3 + paginasi, indikator kecocokan hash SHA-256 (`Cocok` / `Tidak Cocok`), tombol Setujui/Tolak atomik, dan panel kontak WhatsApp serah terima saat disetujui.
- [x] **3.5 Masuk (`/login`), Registrasi (`/register`) & Lapor (`/lapor`)**: Autentikasi kontras tinggi + Google UPNVJT, formulir registrasi 2 kolom lengkap, serta formulir Lapor Temuan/Hilang dengan pratinjau langsung katalog & unggah foto crop 4:3.
- [x] **3.6 Profil Pengguna (`/profil`) & Tentang Kami (`/tentang`)**: Kartu identitas civitas + edit profil inline + tab `Laporan Saya / Riwayat Klaim Saya / Privasi`, serta halaman Tentang Kami dengan misi kampus, 6 slot tim, dan Pos Koordinasi FIK.

### Milestone 4 (M4) — Verifikasi E2E, Audit Visual & Kesiapan Deploy Vercel
- [x] **4.1 Typecheck & Build Produksi Bersih**: `npm run typecheck` dan `npm run build` lulus tanpa error (0 chunk > 300 kB).
- [x] **4.2 Uji API & Alur Produk E2E**: 11/11 pengujian otomatis lulus (`health`, `locations`, `metrics`, `404 /api/lab/*`, `register`, `login`, `profile`, `create item`, zero hash leak + `?mine=true`, `create claim` dengan WA terkunci `null`, `approve claim` → `RETURNED` + WA terbuka).
- [x] **4.3 Verifikasi Visual & Kebersihan Copy**: Seluruh 10 layar desktop `1440px` + mobile `390px` terverifikasi di browser nyata (0 console errors, 0 horizontal overflow, 0 sisa materi kuliah).
- [ ] **4.4 Deploy Produksi Vercel + Supabase**: Menunggu koneksi variabel environment Supabase & Vercel akun pengguna (`DATABASE_URL`, `DIRECT_URL`, `npm run db:push`, `npm run db:seed`).
