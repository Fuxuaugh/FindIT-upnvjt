# Runbook demo presentasi kelas FindIt UPNVJT (IF221114)

Panduan ini mengatur demonstrasi FindIt UPNVJT selama 13 menit untuk 10 mahasiswa berurutan, dari Beranda Showcase hingga Lab Bab 8-12, dengan sisa 2 menit untuk tanya jawab dosen penguji.

Seluruh data awal di basis data bersifat sintetis untuk keperluan kuliah. Setiap laporan, klaim, dan persetujuan yang Anda jalankan selama demo masuk langsung ke PostgreSQL dan terbaca pada modul laboratorium berikutnya.

## Alokasi waktu Tim 1-10

| Waktu | Durasi | Penanggung jawab | Rute | Bukti yang ditunjukkan |
| :--- | :--- | :--- | :--- | :--- |
| 00:00 - 02:00 | 2 menit | Tim 1-2 | `/` | Beranda Showcase, telemetri live, Peta Sektor, alur scroll, 3 preset tema |
| 02:00 - 04:30 | 2,5 menit | Tim 3-4 | `/katalog`, `/lapor`, `/klaim` | Filter katalog, Suggested Matches, privasi UU PDP, transaksi ACID laporan dan klaim |
| 04:30 - 06:30 | 2 menit | Tim 5 | `/lab/bab4` | Audit trail LSN dari transaksi Tim 3-4 dan simulator crash ARIES |
| 06:30 - 09:00 | 2,5 menit | Tim 6-7 | `/lab/bab5-7` | Live `EXPLAIN (ANALYZE, BUFFERS)` Index vs Seq Scan, Query Tree, B+ Tree, Join Cost |
| 09:00 - 11:00 | 2 menit | Tim 8 | `/lab/bab13` | Sinkronisasi ETL laporan baru ke Star Schema, SCD Type 2, `ROLLUP` dan `CUBE` |
| 11:00 - 13:00 | 2 menit | Tim 9-10 | `/lab/bab8-12` | Fragmentasi zona, Quorum dan 2PC, Polyglot NoSQL, MapReduce, pewarisan, XPath XML |
| 13:00 - 15:00 | 2 menit | Seluruh tim | Sesuai pertanyaan | Tanya jawab dosen penguji |

## Persiapan 5 menit sebelum tampil

1. Buka `/api/health` pada URL produksi Vercel (atau `http://localhost:3001/api/health` untuk demo lokal). Pastikan `status` bernilai `"ok"`, `dbMode` bernilai `"postgres"`, dan `stats.items` memuat sekitar 160 baris awal.
2. Siapkan dua tab browser pada resolusi proyektor `1440x900` dengan zoom 100%. Tab pertama membuka Beranda `/`, sedangkan tab kedua membuka DevTools Network pada `/api/items` untuk memperlihatkan bahwa field `jawabanRahasiaHash` tidak keluar ke klien.
3. Pastikan sesi akun sedang keluar (*logged out*) agar Tim 1-2 dan Tim 3-4 bisa menunjukkan akses baca publik sebelum masuk.
4. Catat dua angka awal sebelum mulai: `WAL LSN TERAKHIR` di Beranda dan jumlah baris `fact_lost_found` di `/lab/bab13`.

## Urutan demo

### 00:00 - 02:00 · Tim 1-2: Beranda Showcase dan sistem tema

Tim 1-2 membuka presentasi untuk menunjukkan identitas kampus UPN "Veteran" Jawa Timur, telemetri PostgreSQL yang aktif, dan kendali tema dari satu berkas CSS.

1. Mulai dari Beranda (`/`). Tunjukkan koordinat Rungkut Madya, Peta Sektor Kampus UPNVJT (9 gedung), kartu spesimen `Charger Laptop USB-C 65W (Lab 302)`, serta empat slot telemetri (`HILANG AKTIF`, `TEMUAN MENUNGGU`, `KEMBALI KE PEMILIK`, `WAL LSN TERAKHIR`).
2. Gulir perlahan melewati bagian `02 / Arsitektur Basis Data Lanjut` untuk memperlihatkan alur scroll 4 tahap (Portal OLTP, Bab 4 WAL, Bab 5-7 Index & EXPLAIN, Bab 13 DW & OLAP).
3. Ganti preset tema di bilah atas dari `UPNVJT Bela Negara` ke `Akademik Netral`, lanjut ke `Mode Gelap`, lalu kembalikan ke `UPNVJT Bela Negara`.
4. Jelaskan bahwa satu berkas variabel semantik di `src/styles/tokens.css` mengendalikan warna, permukaan, dan huruf, sehingga anggota tim bisa mengubah tema tanpa menyentuh komponen satu per satu.

Klik `Buka Katalog Lengkap` ke `/katalog`, lalu serahkan layar ke Tim 3-4.

### 02:00 - 04:30 · Tim 3-4: Portal OLTP, Suggested Matches, dan klaim rahasia

Tim 3-4 membuktikan pemisahan akses publik dan terautentikasi, pencocokan otomatis laporan hilang-temuan, proteksi privasi verifikasi, serta transaksi ACID yang menulis WAL.

1. Pada `/katalog` tanpa login, pilih filter tipe `Temuan` dan gedung `Gedung FIK (Rungkut Madya)`, lalu buka `Charger Laptop USB-C 65W (Lab 302)`.
2. Tunjukkan bahwa panel detail hanya menampilkan deskripsi publik dan pertanyaan verifikasi. Jawaban rahasia tidak muncul di UI maupun respons `/api/items`. Tunjukkan pula dua laporan `HILANG` yang muncul pada daftar `Suggested Matches Otomatis`.
3. Klik `Masuk`, lalu pilih `Masuk sebagai Mahasiswa Demo` (`Raka Pratama Wijaya`, FIK Informatika).
4. Buka `/lapor` dan isi satu laporan baru:
   - Jenis laporan: `TEMUAN`
   - Nama barang: `Flashdisk 128GB Metal Demo IF221114`
   - Kategori: `Elektronik`
   - Lokasi gedung: `Gedung FIK (Rungkut Madya)`
   - Deskripsi publik: `Flashdisk logam perak ditemukan di meja depan Lab 302 saat sesi presentasi.`
   - Atribut khusus JSONB: merek `SanDisk`, warna `Perak`
   - Pertanyaan verifikasi: `Apa warna gantungan tali kecil pada ujung flashdisk ini?`
   - Jawaban rahasia: `Kuning kuningan`
5. Klik `Simpan Laporan & Tulis WAL`. Server meng-hash jawaban rahasia dengan SHA-256 + salt lalu menulis `items` dan `item_logs` dalam satu transaksi.
6. Kembali ke `/katalog`, buka `Charger Laptop USB-C 65W (Lab 302)`, lalu klik `Ajukan Klaim Kepemilikan`. Isi jawaban `Anker stiker hijau` dan bukti `Adaptor saya tertinggal setelah praktikum sore di Lab 302.` lalu kirim. Server mengubah status barang menjadi `Menunggu Verifikasi` (`CLAIMED`).
7. Keluar dari akun mahasiswa, lalu pilih `Masuk sebagai Petugas Kampus Demo` (`Budi Santoso, S.Kom.`).
8. Buka `/klaim` (`Antrean Klaim`). Bandingkan dua baris klaim: klaim pada `Dompet Kulit & KTM Mahasiswa` atau `Charger Laptop USB-C 65W` menampilkan `Jawaban cocok dengan hash server`, sedangkan klaim pada `Earphone TWS Putih` menampilkan `Jawaban belum cocok dengan hash server`.
9. Ketik catatan `Verifikasi KTM selesai di pos keamanan FIK.` lalu tekan `Setujui Serah Terima` pada klaim yang cocok. Status barang berubah menjadi `Dikembalikan` (`RETURNED`).

Buka menu sidebar `Bab 4 · WAL & Recovery` (`/lab/bab4`), lalu serahkan kendali ke Tim 5.

### 04:30 - 06:30 · Tim 5: Lab Bab 4 (Recovery WAL dan ARIES)

Tim 5 menghubungkan aksi portal Tim 3-4 dengan baris LSN baru di `item_logs`, kemudian memeragakan cara ARIES memulihkan database setelah mati listrik.

1. Pada tab `Audit Log Nyata (item_logs)`, klik `Muat Ulang Audit`. Tunjukkan baris LSN teratas dari laporan `Flashdisk 128GB Metal Demo IF221114` dan persetujuan klaim Tim 3-4 (`BEGIN`, `UPDATE`, `COMMIT`).
2. Saring kolom jenis operasi untuk memperlihatkan record `CHECKPOINT`, `ABORT`, dan `CLR` yang tersimpan pada riwayat audit.
3. Pindah ke tab `Simulator Crash ARIES`. Jelaskan tiga transaksi pada skenario: T1 selesai `COMMIT`, T2 masih `ACTIVE` saat server padam, dan T3 sempat `ABORT`.
4. Klik `Simulasi Crash` untuk mengosongkan Buffer Pool, lalu jalankan `Langkah Berikutnya` satu per satu. Pada fase Analysis, ARIES memindai maju dari checkpoint untuk menyusun `Transaction Table` (menandai T2) dan `Dirty Page Table`. Pada fase Redo, engine mengulang semua pembaruan sejak `RecLSN` terkecil hingga halaman kembali seperti sesaat sebelum crash. Pada fase Undo, ARIES membalikkan perubahan T2 dari belakang ke depan sambil menulis `CLR` agar crash kedua tidak mengulang pembatalan yang sudah tuntas.

Buka menu sidebar `Bab 5-7 · Index & EXPLAIN` (`/lab/bab5-7`), lalu serahkan ke Tim 6-7.

### 06:30 - 09:00 · Tim 6-7: Lab Bab 5-7 (Indexing, Live EXPLAIN, dan Cost Model)

Tim 6-7 menjalankan rencana eksekusi PostgreSQL langsung di Supabase Pooler dan membandingkan biaya akses data dengan dan tanpa indeks.

1. Pada tab `Live EXPLAIN & Query Tree`, pilih skenario `Filter Katalog (Composite B-Tree)` (`idx_items_tipe_status_kategori`).
2. Klik `Bandingkan Index vs Seq Scan` (atau jalankan mode `Dengan Index PostgreSQL` diikuti `Paksa Sequential Scan`). Jelaskan bahwa server membungkus `SET LOCAL enable_indexscan = off` dalam transaksi `BEGIN READ ONLY ... ROLLBACK` agar koneksi lain di pooler Supabase tidak ikut berubah.
3. Bandingkan tiga metrik pada diagram Query Tree SVG: waktu eksekusi aktual (`ms`), estimasi total cost planner, dan jumlah `shared hit blocks`.
4. Pindah ke skenario `Pencarian Atribut JSONB (GIN Index)` (`atribut_khusus @> '{"warna":"Perak"}'`). Jalankan kembali untuk memperlihatkan `idx_items_atribut_khusus_gin` menemukan flashdisk yang baru dilaporkan Tim 3-4.
5. Buka singkat tab `Simulator B+ Tree & Bitmap` (tunjukkan operasi bitwise `AND` untuk `Elektronik` dan `OPEN`), lalu pindah ke `Kalkulator Biaya Join & pg_stats`. Tunjukkan statistik katalog (`n_r`, `b_r`, `V(A, r)`) dan geser slider buffer `M` untuk memperlihatkan perubahan biaya I/O `Nested Loop`, `Sort-Merge`, dan `Hash Join`.

Buka menu sidebar `Bab 13 · DW & OLAP Cube` (`/lab/bab13`), lalu serahkan ke Tim 8.

### 09:00 - 11:00 · Tim 8: Lab Bab 13 (Data Warehouse, ETL, dan OLAP)

Tim 8 menarik data transaksi baru dari OLTP ke Skema Bintang lalu menjalankan agregasi analitik PostgreSQL.

1. Tunjukkan skema bintang (`fact_lost_found`, `dim_waktu`, `dim_lokasi`, `dim_kategori`) beserta jumlah baris fakta sebelum sinkronisasi.
2. Klik `Jalankan Sinkronisasi ETL`. Tunjukkan animasi aliran data menuju tabel fakta dan periksa log hasil ETL yang melaporkan baris baru dari laporan Tim 3-4 serta pembaruan status pengembalian.
3. Tunjukkan kolom `versi_scd` dan `is_current` pada `dim_lokasi` (jalankan simulasi SCD Type 2 jika diminta dosen) untuk memperlihatkan cara menyimpan perubahan zona gedung tanpa menimpa fakta semester lama.
4. Uji kontrol `OLAP Cube Explorer`: naikkan granularitas lokasi dari `Nama Gedung` ke `Fakultas/Zona` (Roll-up), pecah waktu dari `Semester Akademik` ke `Bulan` (Drill-down), pilih Slice `TEMUAN`, lalu bandingkan hasil `GROUP BY ROLLUP`, `GROUP BY CUBE`, dan `GROUPING SETS`.
5. Tunjukkan cuplikan SQL PostgreSQL yang berjalan serta baris `SUBTOTAL` dan `GRAND TOTAL` di tabel pivot.

Buka menu sidebar `Bab 8-12 · Distribusi & XML` (`/lab/bab8-12`), lalu serahkan ke Tim 9-10.

### 11:00 - 13:00 · Tim 9-10: Lab Bab 8-12 (Distribusi, NoSQL, dan OODB/XML)

Tim 9-10 menutup demo dengan modul distribusi, Polyglot NoSQL, dan ekspor XML yang membaca dataset FindIt yang sama.

1. Pada tab `Bab 8-9 · Distribusi & Paralel`, tunjukkan pembagian baris aktual pada 5 shard zona kampus (Fragmentasi Horizontal). Uji Kalkulator Quorum dengan `N=5, R=3, W=3` (konsisten) lalu `R=2, W=2` (rawan konflik), dan jalankan simulator Two-Phase Commit (2PC) pada mode `Commit` serta mode `Abort` saat satu shard gagal.
2. Pindah ke tab `Bab 10-11 · Polyglot NoSQL & Big Data`. Tunjukkan satu data barang FindIt dalam tiga bentuk: Key-Value (Redis), Dokumen JSON (MongoDB), dan Graph (relasi mahasiswa, barang, gedung). Tunjukkan juga cincin Consistent Hashing dan ringkasan tahap `Map -> Shuffle -> Reduce`.
3. Pindah ke tab `Bab 12 · Pewarisan OODB & XML/XPath`. Tunjukkan pengelompokan subkelas dari kelas induk `Item` lewat kolom `atribut_khusus`, pilih preset XPath `//item[@tipe='TEMUAN' and lokasi='FIK-01']`, tekan `Evaluasi XPath` (pastikan flashdisk Tim 3-4 ikut terjaring), lalu klik `Unduh Laporan .xml`.

## Pertanyaan dosen yang sering muncul

1. **Mengapa endpoint EXPLAIN tidak menyediakan kotak input SQL bebas?**
   Kotak SQL bebas membuka celah SQL Injection dan risiko perintah perusak pada database bersama. FindIt membatasi eksekusi ke skenario ter-whitelist dan terparameterisasi di dalam transaksi `BEGIN READ ONLY ... ROLLBACK`.
2. **Apakah `SET LOCAL enable_indexscan = off` aman pada Supabase Transaction Pooler?**
   Aman. Karena `SET LOCAL` berjalan di dalam `BEGIN READ ONLY ... ROLLBACK`, setelan planner hanya berlaku untuk satu transaksi itu dan kembali ke bawaan sebelum koneksi pulang ke pooler Supavisor.
3. **Bagaimana sistem mencegah klaim palsu dan mematuhi UU PDP No. 27/2022?**
   Aplikasi memisahkan deskripsi publik dari pertanyaan dan jawaban verifikasi. Server meng-hash jawaban rahasia memakai SHA-256 + salt ke kolom `jawaban_rahasia_hash` dan menyaringnya dari kontrak respons publik (`ItemPublic`). Pada Antrean Klaim, server hanya mengirim boolean `jawabanCocok` tanpa membocorkan teks rahasia mentah.
4. **Mengapa `DATABASE_URL` dan `DIRECT_URL` perlu dipisah di Supabase?**
   Serverless Function Vercel membuka banyak koneksi singkat sehingga runtime wajib memakai Supavisor Transaction Pooler (`DATABASE_URL`). Sebaliknya, migrasi `drizzle-kit` dan seeding membutuhkan koneksi langsung tingkat sesi (`DIRECT_URL`).
5. **Apa bedanya `item_logs` dengan WAL biner internal PostgreSQL (`pg_wal`)?**
   PostgreSQL mengelola `pg_wal` di level sistem file yang tidak bisa diakses langsung pada managed database seperti Supabase. Tabel `item_logs` memodelkan struktur record WAL logis (`lsn`, `tx_id`, `op_type`, nilai sebelum dan sesudah) di tingkat aplikasi agar mahasiswa dan dosen bisa memeriksa jejak ACID tiap transaksi FindIt.

## Cadangan saat jaringan kampus terganggu

Jika koneksi proyektor lambat, jalankan server lokal (`npm run dev`) di laptop presenter. Aplikasi berjalan identik melalui Vite proxy `/api` menuju Express lokal.

Jika koneksi ke Supabase PostgreSQL terputus di tengah demo, server otomatis beralih ke mode memori lokal (`dbMode: "memory"`) yang memuat 160 data sintetis UPNVJT, pencatatan WAL LSN, Suggested Matches, Star Schema ETL, dan seluruh modul Lab. Sampaikan kepada dosen bila indikator `IF221114 · DEMO MEMORI` aktif di bilah atas.
