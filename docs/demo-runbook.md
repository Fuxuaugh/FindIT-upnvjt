# Runbook Demo Presentasi Kelas FindIt UPNVJT (IF221114)

Skrip ini memandu demonstrasi langsung **FindIt UPNVJT** berdurasi 13 menit (dengan cadangan 2 menit untuk tanya jawab dosen penguji) untuk 10 mahasiswa secara berurutan dari Beranda Showcase hingga Lab Bab 8-12.

Seluruh data awal pada basis data demonstrasi bersifat sintetis untuk keperluan kuliah. Setiap aksi nyata yang dilakukan selama demo (membuat laporan, mengajukan klaim, dan menyetujui serah terima) tercatat langsung pada PostgreSQL dan muncul pada modul laboratorium berikutnya.

## Ringkasan Alokasi Waktu Tim 1-10

| Waktu | Durasi | Penanggung Jawab | Rute Aplikasi | Fokus Pembuktian |
| :--- | :--- | :--- | :--- | :--- |
| 00:00 - 02:00 | 2 menit | Tim 1-2 | `/` | Beranda Showcase, telemetri live, Peta Sektor, alur scroll, 3 preset tema |
| 02:00 - 04:30 | 2,5 menit | Tim 3-4 | `/katalog`, `/lapor`, `/klaim` | Filter katalog, Suggested Matches, privasi UU PDP, transaksi ACID laporan & klaim |
| 04:30 - 06:30 | 2 menit | Tim 5 | `/lab/bab4` | Audit trail LSN nyata dari transaksi Tim 3-4 dan simulator crash ARIES |
| 06:30 - 09:00 | 2,5 menit | Tim 6-7 | `/lab/bab5-7` | Live `EXPLAIN (ANALYZE, BUFFERS)` Index vs Seq Scan, Query Tree, B+ Tree, Join Cost |
| 09:00 - 11:00 | 2 menit | Tim 8 | `/lab/bab13` | Sinkronisasi ETL laporan baru ke Star Schema, SCD Type 2, `ROLLUP`/`CUBE` |
| 11:00 - 13:00 | 2 menit | Tim 9-10 | `/lab/bab8-12` | Fragmentasi zona, Quorum & 2PC, Polyglot NoSQL & MapReduce, pewarisan & XPath XML |
| 13:00 - 15:00 | 2 menit | Seluruh Tim | Sesuai pertanyaan | Sesi tanya jawab dosen penguji |

## Daftar Periksa 5 Menit Sebelum Presentasi

1. Buka endpoint `/api/health` pada URL produksi Vercel (atau `http://localhost:3001/api/health` jika demo lokal) dan pastikan `status` bernilai `"ok"`, `dbMode` bernilai `"postgres"`, dan `stats.items` menampilkan sekitar 160 baris awal.
2. Siapkan dua tab browser pada resolusi proyektor `1440x900` (zoom 100%) dengan tab pertama membuka Beranda `/` dan tab kedua siap membuka `/api/items` di DevTools Network untuk membuktikan tidak ada kebocoran field `jawabanRahasiaHash`.
3. Pastikan posisi akun sedang keluar (*logged out*) pada awal presentasi agar Tim 1-2 dan Tim 3-4 dapat membuktikan mode baca publik sebelum masuk.
4. Catat dua angka awal sebelum mulai: jumlah `WAL LSN TERAKHIR` di Beranda dan jumlah baris `fact_lost_found` di `/lab/bab13`.

## Skenario Demo Berurutan

### Tahap 1 (00:00 - 02:00) · Tim 1-2: Beranda Showcase & Sistem Tema

**Tujuan:** Memperlihatkan identitas kampus UPN "Veteran" Jawa Timur, telemetri hidup dari PostgreSQL, dan arsitektur tema yang mudah diubah oleh tim.

1. Mulai dari halaman Beranda (`/`). Tunjukkan koordinat Rungkut Madya, panel **Peta Sektor Kampus UPNVJT** (9 gedung kampus), kartu spesimen `Charger Laptop USB-C 65W (Lab 302)`, dan strip telemetri (`HILANG AKTIF`, `TEMUAN MENUNGGU`, `KEMBALI KE PEMILIK`, `WAL LSN TERAKHIR`).
2. Klik sektor **Gedung FIK** pada Peta Sektor atau gulir perlahan ke segmen **02 / Arsitektur Basis Data Lanjut** untuk menunjukkan animasi scroll 4 tahapan (Portal OLTP, Bab 4 WAL, Bab 5-7 Index & EXPLAIN, Bab 13 DW & OLAP).
3. Ganti preset tema di bilah atas secara berurutan dari **UPNVJT Bela Negara** ke **Akademik Netral**, lalu ke **Mode Gelap**, kemudian kembalikan ke **UPNVJT Bela Negara**.
4. Jelaskan singkat bahwa seluruh warna, permukaan, dan huruf dikendalikan lewat satu berkas variabel semantik di `src/styles/tokens.css`, sehingga tim dapat menyesuaikan tampilan tanpa mengedit komponen satu per satu.

**Serah terima ke Tim 3-4:** Klik tombol **Buka Katalog Lengkap** menuju `/katalog`.

### Tahap 2 (02:00 - 04:30) · Tim 3-4: Portal OLTP, Auto-Match & Klaim Rahasia

**Tujuan:** Membuktikan pemisahan akses publik dan terautentikasi, algoritma *Suggested Matches*, perlindungan data verifikasi, dan transaksi ACID yang menulis WAL.

1. Pada `/katalog` dalam kondisi belum masuk, uji filter tipe **Temuan** dan gedung **Gedung FIK (Rungkut Madya)**. Klik kartu **Charger Laptop USB-C 65W (Lab 302)**.
2. Pada panel detail barang, tunjukkan bahwa deskripsi publik dan pertanyaan verifikasi terlihat, tetapi jawaban rahasia tidak ada di halaman maupun respons jaringan `/api/items`. Tunjukkan daftar **Suggested Matches Otomatis** yang menampilkan dua laporan `HILANG` cocok di Gedung FIK.
3. Klik **Masuk**, lalu pilih **Masuk sebagai Mahasiswa Demo** (`Raka Pratama Wijaya`, FIK Informatika).
4. Buka `/lapor` dan isi satu laporan demonstrasi baru:
   - Jenis Laporan: `TEMUAN`
   - Nama Barang: `Flashdisk 128GB Metal Demo IF221114`
   - Kategori: `Elektronik`
   - Lokasi Gedung: `Gedung FIK (Rungkut Madya)`
   - Deskripsi Publik: `Flashdisk logam perak ditemukan di meja depan Lab 302 saat sesi presentasi.`
   - Atribut Khusus JSONB: merek `SanDisk`, warna `Perak`
   - Pertanyaan Verifikasi: `Apa warna gantungan tali kecil pada ujung flashdisk ini?`
   - Jawaban Rahasia: `Kuning kuningan`
5. Klik **Simpan Laporan & Tulis WAL**. Tunjukkan toast konfirmasi sukses. Catat bahwa server melakukan hash SHA-256 + salt terhadap jawaban rahasia dan menyimpan `items` serta `item_logs` dalam satu transaksi.
6. Kembali ke `/katalog`, buka **Charger Laptop USB-C 65W (Lab 302)**, lalu klik **Ajukan Klaim Kepemilikan**. Isi jawaban `Anker stiker hijau` dan bukti `Adaptor saya tertinggal setelah praktikum sore di Lab 302.` lalu kirim. Status barang otomatis berubah menjadi **Menunggu Verifikasi** (`CLAIMED`).
7. Buka dialog akun, keluar, lalu pilih **Masuk sebagai Petugas Kampus Demo** (`Budi Santoso, S.Kom.`).
8. Buka `/klaim` (**Antrean Klaim**). Tunjukkan dua contoh berbeda: klaim pada `Dompet Kulit & KTM Mahasiswa` atau `Charger Laptop USB-C 65W` menampilkan indikator **Jawaban cocok dengan hash server**, sedangkan klaim pada `Earphone TWS Putih` menampilkan **Jawaban belum cocok dengan hash server**.
9. Masukkan catatan singkat `Verifikasi KTM selesai di pos keamanan FIK.` lalu tekan **Setujui Serah Terima** pada satu klaim yang cocok. Tunjukkan status berubah menjadi **Dikembalikan** (`RETURNED`).

**Serah terima ke Tim 5:** Buka menu sidebar **Bab 4 · WAL & Recovery** (`/lab/bab4`).

### Tahap 3 (04:30 - 06:30) · Tim 5: Lab Bab 4 (Recovery WAL & ARIES)

**Tujuan:** Membuktikan setiap aksi Tim 3-4 tercatat di `item_logs` dengan LSN berurutan dan memperagakan pemulihan crash ARIES.

1. Pada tab **Audit Log Nyata (item_logs)**, klik **Muat Ulang Audit**. Tunjukkan baris LSN teratas yang berasal dari laporan `Flashdisk 128GB Metal Demo IF221114` dan persetujuan klaim yang baru dijalankan Tim 3-4 (`BEGIN`, `UPDATE`, `COMMIT`).
2. Gunakan filter jenis operasi untuk menampilkan `CHECKPOINT` serta contoh transaksi `ABORT` dan `CLR` yang tercatat sebelumnya.
3. Pindah ke tab **Simulator Crash ARIES**. Jelaskan skenario 3 transaksi: T1 telah `COMMIT`, T2 masih `ACTIVE` saat listrik padam, dan T3 telah `ABORT`.
4. Klik **Simulasi Crash** untuk menghapus isi Buffer Pool, lalu klik **Langkah Berikutnya** secara berurutan melewati tiga fase:
   - **Analysis:** Memindai maju dari checkpoint untuk mengisi `Transaction Table` (T2 aktif) dan `Dirty Page Table`.
   - **Redo:** Mengulang seluruh pembaruan sejak `RecLSN` terkecil agar halaman kembali ke posisi sebelum crash.
   - **Undo + CLR:** Membatalkan perubahan T2 dari belakang ke depan sambil menulis `CLR` sehingga pemulihan tetap aman bila terjadi crash kedua.

**Serah terima ke Tim 6-7:** Buka menu sidebar **Bab 5-7 · Index & EXPLAIN** (`/lab/bab5-7`).

### Tahap 4 (06:30 - 09:00) · Tim 6-7: Lab Bab 5-7 (Indexing, Live EXPLAIN & Cost Model)

**Tujuan:** Memperlihatkan rencana eksekusi PostgreSQL nyata secara aman pada Supabase Transaction Pooler serta perbandingan biaya indeks dan join.

1. Pada tab **Live EXPLAIN & Query Tree**, pilih skenario **Filter Katalog (Composite B-Tree)** (`idx_items_tipe_status_kategori`).
2. Klik **Bandingkan Index vs Seq Scan** (atau jalankan mode **Dengan Index PostgreSQL** lalu **Paksa Sequential Scan**). Jelaskan bahwa server membungkus perintah `SET LOCAL enable_indexscan = off` di dalam transaksi `BEGIN READ ONLY ... ROLLBACK` sehingga tidak memengaruhi koneksi lain pada pooler Supabase.
3. Tunjuk tiga angka pembanding pada **Query Tree SVG**: waktu eksekusi aktual (`ms`), estimasi total cost planner, dan jumlah `shared hit blocks`.
4. Ganti skenario ke **Pencarian Atribut JSONB (GIN Index)** (`atribut_khusus @> '{"warna":"Perak"}'`), jalankan kembali untuk menunjukkan peran `idx_items_atribut_khusus_gin` menangkap flashdisk yang baru dilaporkan Tim 3-4.
5. Pindah singkat ke tab **Simulator B+ Tree & Bitmap** (tunjukkan operasi bitwise `AND` antara `Elektronik` dan `OPEN`), lalu buka **Kalkulator Biaya Join & pg_stats** untuk memperlihatkan `n_r`, `b_r`, dan `V(A, r)` dari katalog PostgreSQL serta perbedaan kurva I/O `Nested Loop`, `Sort-Merge`, dan `Hash Join` saat slider buffer `M` digeser.

**Serah terima ke Tim 8:** Buka menu sidebar **Bab 13 · DW & OLAP Cube** (`/lab/bab13`).

### Tahap 5 (09:00 - 11:00) · Tim 8: Lab Bab 13 (Data Warehouse, ETL & OLAP)

**Tujuan:** Membuktikan aliran sinkronisasi dari OLTP ke Star Schema serta eksekusi query analitik `ROLLUP`, `CUBE`, dan `GROUPING SETS`.

1. Tunjukkan diagram **Star Schema** (`fact_lost_found`, `dim_waktu`, `dim_lokasi`, `dim_kategori`) beserta jumlah baris fakta saat ini.
2. Klik **Jalankan Sinkronisasi ETL**. Amati animasi aliran paket ke tabel fakta dan perhatikan log hasil ETL yang melaporkan bertambahnya baris baru (termasuk flashdisk dari Tim 3-4 dan status pengembalian terbaru).
3. Jelaskan singkat kolom `versi_scd` dan `is_current` pada `dim_lokasi` (atau jalankan simulasi SCD Type 2 jika tersedia) untuk memperlihatkan cara menyimpan riwayat perubahan zona gedung tanpa merusak angka laporan semester lama.
4. Uji kontrol **OLAP Cube Explorer**:
   - Ubah granularitas lokasi dari **Nama Gedung** ke **Fakultas/Zona** (*Roll-up*).
   - Ubah granularitas waktu dari **Semester Akademik** ke **Bulan** (*Drill-down*).
   - Terapkan filter **Slice** (`TEMUAN`) dan ganti mode klausa dari `GROUP BY ROLLUP` ke `GROUP BY CUBE` lalu `GROUPING SETS`.
5. Tunjukkan cuplikan SQL PostgreSQL yang dieksekusi serta baris `SUBTOTAL` dan `GRAND TOTAL` pada tabel pivot.

**Serah terima ke Tim 9-10:** Buka menu sidebar **Bab 8-12 · Distribusi & XML** (`/lab/bab8-12`).

### Tahap 6 (11:00 - 13:00) · Tim 9-10: Lab Bab 8-12 (Distribusi, NoSQL & OODB/XML)

**Tujuan:** Menutup cakupan silabus Bab 8-12 menggunakan dataset aktual FindIt yang sama.

1. Pada tab **Bab 8-9 · Distribusi & Paralel**, tunjukkan pembagian jumlah barang nyata pada 5 shard zona kampus (Fragmentasi Horizontal). Ubah parameter **Kalkulator Quorum** (misal `N=5, R=3, W=3` untuk kondisi konsisten dan `R=2, W=2` untuk kondisi konflik) serta peragakan simulasi **Two-Phase Commit (2PC)** dalam mode `Commit` dan mode `Abort` saat salah satu shard gagal merespons.
2. Pindah ke tab **Bab 10-11 · Polyglot NoSQL & Big Data**. Tunjukkan satu barang nyata FindIt yang disajikan serentak dalam format **Key-Value (Redis)**, **Dokumen JSON (MongoDB)**, dan **Graph** (relasi mahasiswa, barang, gedung). Tunjukkan pula cincin **Consistent Hashing** dan hasil agregasi tahap `Map -> Shuffle -> Reduce`.
3. Pindah ke tab **Bab 12 · Pewarisan OODB & XML/XPath**. Tunjukkan pengelompokan subkelas dari kelas induk `Item` berdasarkan kolom `atribut_khusus`, pilih preset XPath `//item[@tipe='TEMUAN' and lokasi='FIK-01']`, klik **Evaluasi XPath** untuk melihat hasil saringan (termasuk laporan baru dari Tim 3-4), lalu klik **Unduh Laporan .xml** sebagai bukti keluaran XML valid.

## Panduan Tanya Jawab Dosen Penguji

Pertanyaan yang paling sering muncul saat evaluasi kelas beserta jawaban singkat yang mengacu pada implementasi aktual:

1. **Mengapa endpoint EXPLAIN tidak menyediakan kotak input SQL bebas?**
   Kotak SQL bebas berisiko membuka celah SQL Injection dan eksekusi perintah perusak pada database bersama. FindIt memakai skenario query ter-whitelist dan terparameterisasi yang selalu dieksekusi dalam transaksi `BEGIN READ ONLY ... ROLLBACK`.
2. **Apakah perintah `SET LOCAL enable_indexscan = off` aman pada Supabase Transaction Pooler?**
   Aman. Karena memakai `SET LOCAL` di dalam blok transaksi `BEGIN READ ONLY ... ROLLBACK`, perubahan konfigurasi planner hanya berlaku untuk satu transaksi tersebut dan otomatis kembali ke bawaan begitu transaksi berakhir sebelum koneksi dikembalikan ke pooler Supavisor.
3. **Bagaimana sistem mencegah klaim palsu dan menjaga privasi sesuai UU PDP No. 27/2022?**
   Deskripsi publik dipisahkan dari pertanyaan dan jawaban verifikasi. Jawaban rahasia di-hash di server menggunakan SHA-256 + salt ke kolom `jawaban_rahasia_hash` dan disaring dari seluruh kontrak respons publik (`ItemPublic`). Pada Antrean Klaim, server hanya mengirimkan boolean `jawabanCocok` tanpa membocorkan teks rahasia mentah.
4. **Mengapa perlu memisahkan `DATABASE_URL` dan `DIRECT_URL` di Supabase?**
   Serverless Function di Vercel membuka dan menutup banyak koneksi singkat, sehingga runtime aplikasi wajib melewati Supavisor Transaction Pooler (`DATABASE_URL`). Sementara migrasi skema `drizzle-kit` dan script seeding membutuhkan koneksi langsung session-level (`DIRECT_URL`).
5. **Apa beda peran `item_logs` dengan WAL biner internal PostgreSQL (`pg_wal`)?**
   PostgreSQL mengelola berkas biner `pg_wal` pada tingkat sistem file yang tidak boleh diakses langsung dari lingkungan managed database seperti Supabase. Tabel `item_logs` memodelkan struktur record WAL logis (`lsn`, `tx_id`, `op_type`, nilai sebelum/sesudah) di tingkat aplikasi agar jejak ACID setiap transaksi FindIt dapat diaudit dan dipelajari secara transparan.

## Rencana Cadangan Jika Jaringan Kampus Terganggu

- **Jika koneksi internet proyektor lambat:** Jalankan server lokal (`npm run dev`) di laptop presenter. Aplikasi tetap berjalan identik melalui Vite proxy `/api` ke Express lokal.
- **Jika koneksi ke Supabase PostgreSQL terputus mendadak:** Aplikasi secara otomatis beralih ke mode memori lokal (`dbMode: "memory"`) yang memuat 160 data sintetis UPNVJT yang sama, lengkap dengan pencatatan WAL LSN, Auto-Match, Star Schema ETL, dan seluruh modul Lab. Sampaikan secara jujur indikator `IF221114 · DEMO MEMORI` di bilah atas bila mode cadangan sedang aktif.
