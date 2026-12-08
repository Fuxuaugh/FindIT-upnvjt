# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Stack

React 19 + Vite + Tailwind CSS v4 + Motion (`motion/react`) + GSAP (`ScrollTrigger`, `@gsap/react`) + Lenis di sisi klien; Express yang diekspor sebagai Vercel Serverless Functions (`/api/*`) + Drizzle ORM + `pg.Pool` di sisi server; **Supabase** (PostgreSQL & Auth) sebagai lapisan database dan autentikasi; target deployment **Vercel**.

## Users

- **Mahasiswa & Sivitas UPN "Veteran" Jawa Timur**: pelapor barang hilang, penemu barang, dan pemilik yang mengajukan klaim; membutuhkan pencarian cepat per gedung kampus, pencocokan otomatis, serta alur klaim yang terlindungi dari klaim palsu.
- **Petugas Kampus (Keamanan / Kemahasiswaan)**: verifikator serah terima barang melalui Antrean Klaim serta pemantau riwayat aktivitas dan rekap kehilangan di lingkungan kampus.
- **Admin Operasional**: pengelola data lokasi/gedung kampus, peran pengguna, audit aktivitas, dan ekspor laporan berkala.
- **Tim Pengembang (10 Anggota)**: mengembangkan modul produk secara paralel (Beranda, Katalog & Klaim, Backend/Database, Analitik Operasional, QA/Deploy) dengan sistem token tema terpusat yang mudah disesuaikan tanpa merombak komponen.

## Product Purpose

Menyediakan portal Lost & Found digital operasional bagi lingkungan kampus UPN "Veteran" Jawa Timur untuk mempercepat penemuan kembali barang hilang/temuan, mencegah klaim palsu melalui verifikasi kepemilikan rahasia, mencatat riwayat status secara transparan, serta menyajikan ringkasan statistik operasional bagi pengelola kampus.

## Positioning

Portal barang hilang dan temuan yang dirancang khusus untuk geografi gedung kampus UPNVJT (bukan grup chat yang tenggelam atau papan pengumuman manual): memadukan pemetaan 9 zona gedung kampus, pencocokan otomatis (*Suggested Matches*) antara laporan hilang dan temuan, verifikasi kepemilikan rahasia berbasis hash di server, transaksi atomik untuk mencegah klaim ganda, serta dasbor statistik dan rekap pengembalian kampus secara real-time.

## Operating Context

- Mencakup 9 lokasi utama kampus UPN "Veteran" Jawa Timur: Gedung FIK (Rungkut Madya), Gedung Kuliah Bersama (GKB), Fakultas Teknik (FT), FEB, Perpustakaan Pusat, FISIP, Kantin Pujasera, Parkiran Timur FT, dan Masjid Istiqomah.
- Diakses dari desktop (baseline `1440px`) oleh petugas maupun mahasiswa, serta perangkat mobile (`390px`) saat mahasiswa langsung melapor atau mencari barang di lapangan.
- Dikembangkan secara kolaboratif oleh tim dan di-deploy ke **Vercel** dengan database serta autentikasi **Supabase**.

## Capabilities and Constraints

- **Akses Publik vs Terautentikasi**: Penjelajahan Beranda, Peta Sektor Kampus, Katalog Barang (termasuk filter gedung & detail publik), dan Tentang Kami terbuka untuk umum (mode baca); aksi mutasi (membuat laporan barang hilang/temuan, mengajukan klaim, menyetujui/menolak serah terima, mengelola profil akun, serta mengakses statistik/audit internal) memerlukan autentikasi dan pengecekan hak akses.
- **Peta Halaman Produk (Selaras Figma `findit-bdl`)**:
  - Publik & Operasional Utama: **Beranda (`/`)**, **Katalog Barang (`/katalog` + Detail Barang & Modal Ajukan Klaim)**, **Lapor Barang (`/lapor` — mode Hilang & Temuan)**, **Antrean Klaim (`/klaim`)**, dan **Tentang Kami (`/tentang`)**.
  - Akun & Autentikasi: **Masuk (`/login`)**, **Registrasi (`/register` — Nama, NPM/NIM, Email Kampus, Jenis Kelamin, Fakultas, Nomor HP/WA, Password)**, dan **Profil Pengguna (`/profil` — data akun, daftar laporan saya, & status klaim saya)**.
  - Operasional Petugas/Admin: **Statistik & Riwayat Audit (`/statistik`)** untuk pemantauan tren kehilangan kampus & ekspor laporan.
- **Autentikasi**: Menggunakan **Supabase Auth** (Email/Password & Google OAuth melalui halaman Masuk/Registrasi) + opsi **Dev/Demo Quick-Login** (*Mahasiswa* / *Petugas Kampus* terkontrol via `ENABLE_DEMO_AUTH`) untuk pengujian lokal tanpa menghambat setup OAuth.
- **Privasi Verifikasi Anti-Klaim Palsu**: Deskripsi publik dipisahkan secara ketat dari pertanyaan verifikasi dan jawaban rahasia (`jawaban_rahasia_hash` disimpan ter-hash di server dan tidak pernah terekspos pada respons API publik; selaras prinsip perlindungan data pribadi UU PDP No. 27/2022).
- **Integritas Transaksi & Performa Database**: Pelaporan barang, pengajuan klaim, dan persetujuan/penolakan serah terima dijalankan dalam transaksi ACID PostgreSQL beserta pencatatan audit aktivitas (`item_logs`); pencarian katalog didukung Composite B-Tree & GIN Index PostgreSQL.
- **Arsitektur Serverless Vercel + Supabase**: Kredensial database hanya di server (Vercel Environment Variables), seluruh query memakai Drizzle ORM terparameterisasi, serta pemisahan `DATABASE_URL` (Supabase Pooler) untuk runtime serverless dan `DIRECT_URL` untuk migrasi `drizzle-kit` dan seeding.

## Brand Commitments

- Identitas resmi kampus **UPN "Veteran" Jawa Timur (UPNVJT)** — tenang, tepercaya, berwibawa, tidak terasa *plain*/datar, dan bebas desain generik ("anti-slop").
- Sistem token tema CSS terpusat dengan 3 preset tampilan yang mudah dimodifikasi tim (*UPNVJT Bela Negara [Default]*, *Akademik Netral*, dan *Mode Gelap Kontras Tinggi*).
- Disiplin metadata tenang (*zero-pill*, tanpa tumpukan kapsul warna-warni, tanpa kartu bersarang, tanpa `window.alert`).
- Arsitektur interaksi memakai **Motion (`motion/react`)**, **GSAP (`ScrollTrigger`)**, dan **Lenis** secara terarah serta menghormati aksesibilitas.
- Proses desain **comp-first di FigCraft** untuk permukaan Beranda sebelum penyesuaian implementasi UI.

## Evidence on Hand

- Dokumen rencana implementasi di `implementation_plan.md`, pelacak milestone di `MILESTONES.md`, kontrak desain di `DESIGN.md`, dan comp FigCraft di `design/findit-showcase.figcraft`.
- Data contoh kampus awal (160 catatan lintas gedung & periode) beserta 4 foto dokumenter `4:3` di `public/assets/items/` bersifat sintetis sebagai data awal sebelum data produksi kampus terisi; klaim komersial atau testimoni fiktif tidak boleh dibuat.

## Product Principles

1. **Cepat Ditemukan, Aman Diklaim**: Pencarian per gedung harus instan dan serah terima barang selalu tervalidasi lewat pertanyaan rahasia serta riwayat status yang jelas.
2. **Privasi & Keamanan Sejak Awal**: Jawaban verifikasi rahasia tidak pernah keluar dari server, hak kepemilikan diperiksa pada setiap mutasi, dan tidak ada detail error internal yang bocor ke klien.
3. **Gerakan Bermakna, Bukan Hambatan**: Animasi dan *smooth scroll* memperjelas navigasi, filter, peta sektor, dan alur verifikasi tanpa memperlambat tugas operasional rutin.
4. **Modular & Mudah Dikustomisasi Tim**: Token tema terpusat dan batas domain fitur yang jelas memudahkan 10 anggota tim merawat dan mengembangkan aplikasi secara paralel.
5. **Siap Produksi di Vercel + Supabase**: Koneksi database, autentikasi, bundel frontend, dan routing sejak awal dirancang untuk lingkungan serverless Vercel dan pooling Supabase.

## Accessibility & Inclusion

- Setiap indikator status semantik wajib disertai label teks eksplisit (ramah buta warna).
- Dukungan penuh `prefers-reduced-motion` (mengurangi/menghapus gerakan spasial dan menonaktifkan inersia Lenis sambil mempertahankan perubahan opacity/warna status yang bermakna).
- Dukungan navigasi keyboard, kontras WCAG AA pada ketiga preset tema, 7 state kontrol interaktif, serta 4 kondisi halaman lengkap (*Populated, Empty State, Skeleton Loading, Inline Error*).
