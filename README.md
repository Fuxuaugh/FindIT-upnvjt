# FindIt UPNVJT — Portal Lost & Found Digital Kampus

Portal pelaporan, pencarian, pencocokan otomatis, dan verifikasi serah terima barang hilang & temuan di **9 gedung operasional UPN "Veteran" Jawa Timur** dengan perlindungan privasi **UU PDP No. 27/2022**.

---

## Fitur Utama

- **10 Layar Produk Terpadu**: Beranda, Katalog Barang & Filter 9 Gedung, Detail Barang + Suggested Matches, Modal Ajukan Klaim, Antrean Klaim, Masuk, Registrasi Akun, Lapor Hilang/Temuan, Profil Pengguna, dan Tentang Kami.
- **Dasbor Admin Terpisah (`/admin/*`)**: Console back-office khusus peran `PETUGAS` / `ADMIN` (terisolasi dari navbar publik) berisi Analitik OLAP (`GROUP BY ROLLUP`, `CUBE`, Window Functions), Log Transaksi (`item_logs` berpola WAL/LSN), Ekspor Laporan SQL/XML (`XMLELEMENT`/`XMLAGG`, CSV, JSON), serta Diagnostik Indeks & `EXPLAIN ANALYZE` read-only.
- **Pencarian Cepat & Pencocokan Otomatis**: Indeks Composite B-Tree & GIN JSONB pada PostgreSQL/Supabase serta skor kecocokan otomatis (`% Cocok`) antara laporan Hilang dan Temuan.
- **Verifikasi Anti-Klaim Palsu (SHA-256)**: Jawaban pertanyaan rahasia disimpan dalam bentuk hash tersalt di server dan **tidak pernah** dikirim ke klien publik.
- **Perlindungan Privasi Kontak (UU PDP No. 27/2022)**: Nomor WhatsApp pengklaim disembunyikan di semua endpoint publik dan baru dibuka oleh server setelah klaim berstatus `APPROVED`.
- **3 Preset Tema Aksesibel**: `UPNVJT Bela Negara`, `Akademik Netral`, dan `Mode Gelap` dengan tipografi **Poppins + Plus Jakarta Sans**.

---

## Arsitektur & Stack

| Lapisan | Teknologi |
| :--- | :--- |
| Frontend | React 19, TypeScript, Vite 6, Tailwind CSS v4, React Router 7 |
| Motion & Scroll | Motion (`motion/react`), GSAP (`@gsap/react`), Lenis |
| Backend API | Express 4 + Vercel Serverless (`api/index.ts`), Zod |
| Database & Auth | Supabase PostgreSQL, Drizzle ORM, Supabase Auth (JWT + Google OAuth) + fallback in-memory lokal |
| Desain Sumber | FigCraft v2 (`design/findit-v2-product.figcraft` & `design/findit-v2-product.fig`) |

---

## Menjalankan Secara Lokal

```bash
# 1. Instal dependensi
npm install

# 2. Salin konfigurasi environment (opsional untuk koneksi Supabase)
cp .env.example .env

# 3. Jalankan backend Express (:3001) + frontend Vite (:5173) bersamaan
npm run dev
```

Tanpa `DATABASE_URL`, aplikasi otomatis berjalan menggunakan penyimpanan transaksional in-memory lengkap dengan 160 sampel laporan di 9 gedung UPNVJT.

### Koneksi ke Supabase PostgreSQL

Isi `DATABASE_URL`, `DIRECT_URL`, `VITE_SUPABASE_URL`, dan `VITE_SUPABASE_ANON_KEY` pada `.env`, lalu jalankan:

```bash
npm run db:push
npm run db:seed
```

### Validasi Build & Tipe

```bash
npm run typecheck
npm run build
```

---

## Akun Pengujian Lokal (Saat `ENABLE_DEMO_AUTH=true`)

- **Mahasiswa**: `23081010042@student.upnjatim.ac.id` (atau NPM `23081010042`) · Sandi: `findit1234`
- **Petugas Kampus**: `budi.santoso@upnjatim.ac.id` · Sandi: `findit1234`
- **Admin Layanan (`/admin`)**: `findit@student.upnjatim.ac.id` · Sandi: `findit1234`
- Atau daftar akun civitas baru langsung melalui halaman `/register`.
