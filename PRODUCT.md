# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Stack

React 19 + Vite + Tailwind CSS v4 + Motion (`motion/react`) + GSAP (`ScrollTrigger`, `@gsap/react`) + Lenis di sisi klien; Express yang diekspor sebagai Vercel Serverless Functions (`/api/*`) + Drizzle ORM + `pg.Pool` di sisi server; **Supabase** (PostgreSQL & Auth) sebagai lapisan database dan autentikasi; target deployment **Vercel**.

## Users

- **Mahasiswa UPN "Veteran" Jawa Timur**: pelapor barang hilang, penemu barang, dan pengklaim kepemilikan yang membutuhkan alur pelaporan cepat, pencarian terfilter per gedung, serta proses klaim yang aman dari klaim palsu.
- **Petugas Kampus (Keamanan / Kemahasiswaan)**: verifikator serah terima barang melalui Antrean Klaim.
- **Dosen Penguji Mata Kuliah Basis Data Lanjut (IF221114)**: mengevaluasi penerapan nyata materi Bab 4–13 secara langsung pada database PostgreSQL yang aktif saat presentasi kelas.
- **Tim Pengembang (10 Mahasiswa Informatika)**: bekerja paralel pada modul terpisah (Beranda/Portal, OLTP, Bab 4, Bab 5–7, Bab 13, Bab 8–12) dan membutuhkan sistem tema yang mudah dikustomisasi tanpa merombak komponen.

## Product Purpose

Menyediakan portal Lost & Found digital operasional bagi lingkungan kampus UPN "Veteran" Jawa Timur sekaligus laboratorium interaktif Basis Data Lanjut (Bab 4–13) yang berjalan di atas satu database PostgreSQL nyata. Keberhasilan berarti aksi operasional di portal benar-benar tercatat dan dapat dibuktikan langsung pada seluruh modul lab saat demo kuliah maupun penggunaan nyata di Vercel.

## Positioning

Bukan sekadar aplikasi CRUD Lost & Found biasa atau simulasi slide terpisah: setiap transaksi nyata di portal (melapor barang, mengajukan klaim, menyetujui/menolak serah terima) langsung menuliskan log WAL/LSN (Bab 4), memengaruhi statistik katalog dan rencana eksekusi `EXPLAIN (ANALYZE, BUFFERS)` nyata (Bab 5–7), serta dapat disinkronkan melalui ETL ke Skema Bintang Data Warehouse dan dianalisis dengan `ROLLUP`/`CUBE`/`GROUPING SETS` (Bab 13) secara real-time, dilengkapi transformasi terikat data untuk Bab 8–12.

## Operating Context

- Konteks lokasi kampus nyata UPN "Veteran" Jawa Timur: GKB, Gedung FIK (Rungkut Madya), FT, FEB, FISIP, Perpustakaan Pusat, Kantin Pujasera, Parkiran FT, Masjid Istiqomah.
- Digunakan di layar desktop kelas/proyektor (baseline `1440px`) dan perangkat mobile mahasiswa.
- Dijalankan lokal selama pengembangan oleh 10 mahasiswa dan di-deploy ke **Vercel** dengan database **Supabase PostgreSQL**.
- Presentasi akhir di kelas berlangsung terstruktur (10–15 menit) melintasi alur Beranda → Portal OLTP → Lab Bab 4 → Lab Bab 5–7 → Lab Bab 13 → Lab Bab 8–12.

## Capabilities and Constraints

- **Akses Publik vs Terautentikasi**: Penjelajahan Beranda Showcase, Katalog Barang, dan seluruh Lab Basis Data dapat diakses publik (mode baca); mutasi data (lapor barang, ajukan klaim, setujui/tolak klaim) mewajibkan autentikasi dan pengecekan kepemilikan.
- **Autentikasi (Dikonfirmasi)**: Menggunakan **Supabase Auth** (Google OAuth / Email dari satu dashboard Supabase yang sama) + opsi **Dev/Demo Quick-Login** (*Mahasiswa* / *Petugas Kampus* terkontrol via `ENABLE_DEMO_AUTH`) agar pengembangan tim 10 mahasiswa dan demo kelas berjalan mulus tanpa terhambat setup OAuth eksternal.
- **Privasi Verifikasi Anti-Klaim Palsu**: Deskripsi publik dipisahkan dari pertanyaan verifikasi & jawaban rahasia (`jawaban_rahasia_hash` terisolasi di server, tidak pernah terekspos ke endpoint publik; selaras prinsip privasi UU PDP No. 27/2022).
- **Keamanan & Kompatibilitas Serverless Supabase**: Kredensial DB hanya di server (Vercel Environment Variables), seluruh query portal terparameterisasi via Drizzle ORM, dan endpoint `EXPLAIN`/OLAP hanya menjalankan skenario ter-whitelist dalam transaksi `BEGIN READ ONLY ... ROLLBACK` (sehingga `SET LOCAL enable_indexscan = off` tetap aman pada Supabase Supavisor Transaction Pooler).
- **Pemisahan Koneksi Migrasi vs Runtime**: `DATABASE_URL` (Supabase Pooler) untuk runtime serverless Vercel, `DIRECT_URL` untuk migrasi `drizzle-kit` dan seeding.
- **Tahapan Proyek Saat Ini**: Masih pada tahap perencanaan & desain (belum menulis kode aplikasi sampai comp FigCraft dan fondasi M0 siap).

## Brand Commitments

- Identitas resmi kampus **UPN "Veteran" Jawa Timur (UPNVJT)** — nuansa *Bela Negara* yang tenang, akademis, dan berwibawa, tidak generik ("anti-slop") dan tidak terasa *plain*/datar.
- Sistem token tema CSS terpusat dengan preset yang mudah dimodifikasi oleh tim 10 mahasiswa (*UPNVJT Bela Negara [Default]*, *Akademik Netral*, dan *Mode Gelap Kontras Tinggi*).
- Disiplin metadata tenang (*zero-pill*, tanpa tumpukan kapsul warna-warni, tanpa kartu bersarang, tanpa `window.alert`).
- Arsitektur interaksi menggunakan **Motion (`motion/react`)**, **GSAP (`ScrollTrigger`)**, dan **Lenis** secara terarah dan menghormati aksesibilitas.
- Proses desain **comp-first di FigCraft** untuk permukaan Beranda Showcase sebelum implementasi kode.

## Evidence on Hand

- Spesifikasi & arsitektur lengkap di `implementation_plan.md` dan daftar progres 47 tugas di `MILESTONES.md`.
- Belum ada kode aplikasi, foto barang nyata, maupun kredensial proyek Supabase `.env` di repositori saat ini.
- Data historis kampus (ratusan baris lintas semester/gedung) dan foto dokumenter `4:3` barang kampus akan disusun sebagai dataset demonstrasi sintetis yang dilabeli jelas; klaim komersial atau testimoni fiktif tidak boleh dibuat.

## Product Principles

1. **Satu Sumber Kebenaran Data**: Setiap aksi di Portal OLTP harus terlihat dampaknya secara nyata di modul Lab Basis Data.
2. **Privasi & Keamanan Sejak Awal**: Jawaban verifikasi rahasia tidak pernah keluar dari server, dan seluruh eksplorasi query lab bersifat read-only ter-whitelist.
3. **Gerakan Bermakna, Bukan Hambatan**: Animasi dan *smooth scroll* memvisualisasikan aliran transaksi dan mekanisme DBMS tanpa memperlambat tugas operasional rutin.
4. **Kejelasan Akademis untuk 10 Kontributor**: Arsitektur domain dan token tema harus bersih dan modular agar 10 mahasiswa dapat berbagi pekerjaan paralel tanpa merusak konsistensi.
5. **Siap Produksi di Vercel + Supabase**: Desain koneksi database, autentikasi, dan routing sejak awal mengikuti pola serverless Vercel dan pooling Supabase.

## Accessibility & Inclusion

- Setiap indikator status semantik wajib disertai label teks eksplisit (ramah buta warna).
- Dukungan penuh `prefers-reduced-motion` (mengurangi/menghapus gerakan spasial dan menonaktifkan inersia Lenis sambil menjaga perubahan opacity/warna status tetap terbaca).
- Dukungan navigasi keyboard, kontras memadai pada mode terang maupun gelap, serta 4 kondisi UI lengkap (*Populated, Empty State, Skeleton Loading, Inline Error*).
