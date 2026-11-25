# FindIt UPNVJT

**Portal Lost & Found Digital & Laboratorium Interaktif Basis Data Lanjut (IF221114)** untuk lingkungan kampus **UPN "Veteran" Jawa Timur**.

Setiap transaksi operasional di Portal FindIt (melapor barang hilang/temuan, mengajukan klaim dengan verifikasi rahasia, menyetujui/menolak serah terima) langsung tercatat di jalur transaksi yang sama dan dapat dibuktikan secara nyata pada empat modul laboratorium DBMS: **Bab 4 (WAL & ARIES)**, **Bab 5–7 (Index, `EXPLAIN ANALYZE`, B+ Tree & Join Cost)**, **Bab 13 (Data Warehouse, ETL, SCD Type 2 & OLAP `ROLLUP`/`CUBE`)**, serta **Bab 8–12 (Fragmentasi, Quorum/2PC, Polyglot NoSQL & XML/XPath)**.

- **Kontrak Produk:** [PRODUCT.md](./PRODUCT.md)
- **Sistem Desain & Token:** [DESIGN.md](./DESIGN.md)
- **Pelacakan Milestone:** [MILESTONES.md](./MILESTONES.md)
- **Runbook Demo Presentasi Kelas (10–15 Menit, Tim 1–10):** [docs/demo-runbook.md](./docs/demo-runbook.md)

---

## 1. Menjalankan Lokal (Langsung Jalan Tanpa Setup Rumit)

Prasyarat: **Node.js 20+** dan `npm`.

```bash
npm install
npm run dev
```

Aplikasi berjalan serentak melalui `concurrently`:
- **Frontend (Vite):** `http://localhost:5173` (otomatis meneruskan `/api/*` ke backend)
- **Backend API (Express):** `http://localhost:3001` (cek status di `http://localhost:3001/api/health`)

> **Dua Mode Penyimpanan Otomatis:**
> - **Mode Memori Lokal (`dbMode: "memory"`):** Jika `.env` belum dikonfigurasi, server otomatis memuat 160 catatan sintetis kampus UPNVJT (9 gedung, 6 kategori, riwayat WAL LSN, Suggested Matches, Star Schema ETL, dan seluruh Lab Bab 4–13) sehingga semua anggota tim bisa langsung mengembangkan dan menguji UI tanpa menunggu kredensial database.
> - **Mode Supabase PostgreSQL (`dbMode: "postgres"`):** Begitu `DATABASE_URL` diisi di `.env`, server otomatis terhubung ke PostgreSQL nyata di Supabase untuk seluruh CRUD ACID, `EXPLAIN (ANALYZE, BUFFERS)`, `pg_stats`, dan query OLAP `ROLLUP`/`CUBE`/`GROUPING SETS`.

### Perintah NPM Utama

| Perintah | Fungsi |
| :--- | :--- |
| `npm run dev` | Menjalankan API lokal (`:3001`) + Vite client (`:5173`) bersamaan |
| `npm run typecheck` | Verifikasi TypeScript penuh klien (`tsconfig.json`) dan server (`tsconfig.server.json`) |
| `npm run build` | Build produksi Vite ke folder `dist/` dengan pemecahan chunk vendor |
| `npm run db:push` | Mendorong skema OLTP, indeks B-Tree/GIN, dan Star Schema ke Supabase (`DIRECT_URL`) |
| `npm run db:seed` | Menjalankan seed dataset kampus UPNVJT secara idempoten (`DIRECT_URL`) |
| `npm run db:studio` | Membuka Drizzle Studio untuk inspeksi tabel PostgreSQL |

---

## 2. Setup Supabase PostgreSQL & Auth

1. Buat proyek baru di [Supabase Dashboard](https://supabase.com/dashboard) (disarankan region `ap-southeast-1` Singapore).
2. Salin templat lingkungan:
   ```bash
   cp .env.example .env
   ```
3. Ambil dua string koneksi dari **Project Settings → Database → Connection String**:
   - `DATABASE_URL` — pilih **Transaction Pooler (Supavisor, port `6543`, `?pgbouncer=true`)** untuk runtime Vercel Serverless Functions.
   - `DIRECT_URL` — pilih **Direct Connection (port `5432`)** khusus untuk migrasi `drizzle-kit` dan seeding.
4. Dorong skema dan isi data awal kampus UPNVJT:
   ```bash
   npm run db:push
   npm run db:seed
   ```
5. Verifikasi `GET http://localhost:3001/api/health` menampilkan `"dbMode": "postgres"`, `"databaseConnected": true`, dan statistik baris terisi.

> **Keamanan Pooler & Privasi:**
> - Endpoint `POST /api/lab/explain` menjalankan skenario ter-whitelist dalam transaksi `BEGIN READ ONLY ... SET LOCAL ... ROLLBACK` sehingga aman pada Supabase Supavisor Transaction Pooler dan bebas SQL Injection.
> - Jawaban pertanyaan verifikasi barang di-hash di server (`SHA-256 + salt`) ke kolom `jawaban_rahasia_hash` dan **tidak pernah dikirim** ke endpoint publik (`/api/items`, `/api/claims`, `/api/lab/*`), selaras prinsip privasi UU PDP No. 27/2022.

---

## 3. Panduan Deploy ke Vercel

Repositori sudah dikonfigurasi untuk **Vercel** melalui [vercel.json](./vercel.json) dan adapter serverless [api/index.ts](./api/index.ts):
- Seluruh rute `/api/*` diarahkan ke Vercel Serverless Function `api/index.ts` (`maxDuration: 15`).
- Seluruh rute SPA React Router (`/`, `/katalog`, `/lapor`, `/klaim`, `/lab/*`) diarahkan ke `dist/index.html`.

### Langkah Deploy
1. Impor repositori ke Vercel (**Framework Preset: Vite**, **Build Command:** `npm run build`, **Output Directory:** `dist`).
2. Tambahkan **Environment Variables** berikut di **Vercel Project Settings → Environment Variables**:

| Variabel | Wajib | Keterangan |
| :--- | :---: | :--- |
| `DATABASE_URL` | Ya (Prod PG) | Connection string **Supavisor Transaction Pooler** (`port 6543`) |
| `DIRECT_URL` | Opsional di Vercel | Cukup di lokal/CI saat menjalankan `npm run db:push` & `npm run db:seed` |
| `SUPABASE_URL` | Opsional (Auth) | URL proyek Supabase (`https://<project-ref>.supabase.co`) |
| `SUPABASE_ANON_KEY` | Opsional (Auth) | Public anon key untuk verifikasi sisi server |
| `SUPABASE_SERVICE_ROLE_KEY` | Opsional (Auth) | Service role key (**khusus server**, jangan pernah pakai prefix `VITE_`) |
| `VITE_SUPABASE_URL` | Opsional (Auth) | URL proyek Supabase untuk login Google/Email di browser |
| `VITE_SUPABASE_ANON_KEY` | Opsional (Auth) | Public anon key untuk `@supabase/supabase-js` di browser |
| `ENABLE_DEMO_AUTH` | Disarankan | `"true"` untuk demo presentasi kelas (*Mahasiswa / Petugas Demo*); `"false"` untuk produksi murni |
| `DEMO_JWT_SECRET` | Jika demo aktif | String acak panjang untuk menandatangani token sesi demo HMAC |

3. **Konfigurasi OAuth Redirect URL (jika mengaktifkan Supabase Auth Google/Email):**
   Di **Supabase Dashboard → Authentication → URL Configuration**, tambahkan domain produksi Vercel Anda pada **Site URL** (`https://<nama-app>.vercel.app`) dan **Redirect URLs** (`https://<nama-app>.vercel.app/**`, `http://localhost:5173/**`).

---

## 4. Mengganti Warna, Tipografi & Preset Tema

Seluruh warna, permukaan, garis hairline, radius, bayangan, dan stack huruf dikendalikan dari **satu file CSS**: [src/styles/tokens.css](./src/styles/tokens.css).

- **Mengubah tema bawaan UPNVJT:** Edit variabel pada blok `:root, [data-theme="upnvjt"]` di `src/styles/tokens.css` (misalnya `--bg-canvas`, `--bg-ink-slab`, `--brand-primary`, `--brand-accent`, `--font-display`, `--font-body`, `--font-mono`).
- **Tiga preset siap pakai** (dapat diganti langsung dari tombol *Theme Switcher* di bilah atas):
  1. `upnvjt` — *UPNVJT Bela Negara* (Alabaster `#F4F5F0` + Zaitun Veteran `#1E3A28`/`#244732` + Kuningan `#B3871E`)
  2. `neutral` — *Akademik Netral* (Abu Terang `#F7F7F7` + Biru Arsip `#1F3A5F` + Amber `#9A4407`)
  3. `dark` — *Mode Gelap Kontras Tinggi* (Obsidian Zaitun `#0E1410` + Hijau Hutan `#3B7A54` + Kuningan Cerah `#D4A73C`)
- **Menambah preset baru:** Tambahkan blok `[data-theme="nama-baru"]` di `src/styles/tokens.css`, lalu daftarkan pada `THEME_PRESETS` di [src/context/ThemeContext.tsx](./src/context/ThemeContext.tsx).
- Baca aturan lengkap tipografi, kontras, zero-pill, dan motion di [DESIGN.md](./DESIGN.md).

---

## 5. Peta Folder & Pembagian Tim (10 Mahasiswa)

```text
findit/
├── api/index.ts                  # Entrypoint Vercel Serverless Functions (/api/*)
├── db/                           # Skema Drizzle, hashing SHA-256, matching, seed & memory store
│   ├── schema.ts                 # Tabel OLTP (users, locations, items, claims, item_logs) + Star Schema Bab 13
│   ├── seed.ts / seed-data.ts    # Generator deterministik 160 data kampus UPNVJT lintas 3 semester
│   └── memory-store.ts           # Fallback in-memory transaksional (ACID + WAL + OLAP)
├── server/                       # Backend Express (dipakai lokal oleh dev.ts & produksi oleh api/index.ts)
│   ├── middleware/               # Auth JWT/Demo (auth.ts) & Two-Layer Error Handler (error.ts)
│   └── routes/                   # auth.ts, portal.ts, lab-core.ts (Bab 4 & 5–7), lab-analytics.ts (Bab 13 & 8–12)
├── shared/types.ts               # Kontrak tipe TypeScript bersama Frontend & Backend (ItemPublic bebas hash)
├── src/
│   ├── styles/                   # tokens.css (3 preset tema) & index.css (Tailwind v4 + utilitas)
│   ├── motion/                   # presets.ts & SmoothScrollProvider.tsx (Motion + GSAP + Lenis)
│   ├── content/                  # copy.ts (kamus UI Indonesia) & seed-catalog.ts
│   ├── components/
│   │   ├── layout/AppShell.tsx   # Shell ganda: Beranda Showcase & Workspace 256px
│   │   ├── ui/                   # Button, StatusLabel, SegmentedTabs, ItemPhotoPlate, ThemeSwitcher, FeedbackStates
│   │   └── labs/                 # Komponen visualisasi bab4/, bab57/, bab13/, bab812/
│   └── pages/                    # ShowcasePage, CatalogPage, ReportPage, ClaimsQueuePage & pages/labs/*
├── public/assets/items/          # Foto dokumenter barang kampus rasio 4:3
└── docs/demo-runbook.md          # Skrip presentasi kelas 10–15 menit berurutan Tim 1–10
```

| Tim | Area Kepemilikan | File & Rute Utama |
| :--- | :--- | :--- |
| **Tim 1–2** | Beranda Showcase, Tema & Shell Motion | `src/styles/tokens.css`, `src/motion/*`, `src/components/layout/AppShell.tsx`, `src/pages/ShowcasePage.tsx` (`/`) |
| **Tim 3–4** | Portal OLTP, Auth, Privasi & Antrean Klaim | `db/schema.ts`, `server/routes/portal.ts`, `server/routes/auth.ts`, `src/pages/CatalogPage.tsx`, `ReportPage.tsx`, `ClaimsQueuePage.tsx` |
| **Tim 5** | Lab Bab 4 — WAL Audit & ARIES Simulator | `server/routes/lab-core.ts` (`/wal/logs`), `src/pages/labs/LabBab4Page.tsx`, `src/components/labs/bab4/*` |
| **Tim 6–7** | Lab Bab 5–7 — Index, Live EXPLAIN & Cost Model | `server/routes/lab-core.ts` (`/explain`, `/stats`), `src/pages/labs/LabBab57Page.tsx`, `src/components/labs/bab57/*` |
| **Tim 8** | Lab Bab 13 — Star Schema, ETL, SCD2 & OLAP | `server/routes/lab-analytics.ts` (`/olap/*`), `src/pages/labs/LabBab13Page.tsx`, `src/components/labs/bab13/*` |
| **Tim 9–10** | Lab Bab 8–12 — Distribusi, NoSQL & OODB/XML | `server/routes/lab-analytics.ts` (`/advanced/*`), `src/pages/labs/LabBab812Page.tsx`, `src/components/labs/bab812/*` |
