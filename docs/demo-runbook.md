# Panduan Uji & Demo Produk — FindIt UPNVJT

Panduan singkat untuk menguji seluruh alur operasional **FindIt UPNVJT** dari awal hingga serah terima barang.

---

## 1. Menjalankan Aplikasi

```bash
npm run dev
```

Buka `http://localhost:5173`. Server API berjalan pada `http://localhost:3001` dan diproksi otomatis lewat `/api/*`.

---

## 2. Skenario Pengujian End-to-End

1. **Beranda (`/`)**:
   - Uji bilah pencarian + pilih gedung `Gedung FIK`, klik **Telusuri Katalog**.
   - Klik 4 kartu **Zona Kampus UPNVJT** pada panel hijau zaitun kanan untuk melihat kartu pratinjau barang berubah dinamis.
2. **Katalog Barang (`/katalog`)**:
   - Saring berdasarkan gedung, kategori, tipe (`Temuan` / `Hilang`), dan urutan (`Terbaru` / `Terlama` / `Nama A–Z`).
   - Klik salah satu barang untuk masuk ke halaman Detail Barang.
3. **Registrasi & Profil (`/register` → `/profil`)**:
   - Buat akun civitas baru (lengkapi Nama, NPM, Email Kampus, Fakultas, Jenis Kelamin, WhatsApp, Kata Sandi).
   - Pada `/profil`, uji **Edit Data Profil & Kontak** dan pastikan perubahan tersimpan.
4. **Lapor Barang (`/lapor`)**:
   - Pilih mode **Lapor Barang Temuan** atau **Hilang**, isi nama barang, kategori, gedung, foto 4:3, serta **Pertanyaan & Jawaban Verifikasi Rahasia**.
   - Amati kartu **Pratinjau di Katalog** di sebelah kanan yang terbarui seketika, lalu publikasikan laporan.
5. **Detail Barang & Pengajuan Klaim (`/katalog/:id`)**:
   - Periksa linimasa 4 tahap dan daftar **Suggested Matches** otomatis.
   - Klik **Ajukan Klaim Kepemilikan Barang Ini**, isi jawaban rahasia + bukti kepemilikan pada Modal Klaim, lalu kirim.
6. **Verifikasi di Antrean Klaim (`/klaim`)**:
   - Masuk sebagai **Petugas Kampus** (atau pelapor barang terkait).
   - Tinjau badge kecocokan hash server (`Jawaban Verifikasi Cocok` / `Tidak Cocok`).
   - Klik **Setujui & Buka Kontak** pada klaim yang valid → status barang otomatis berubah menjadi **Dikembalikan** dan nomor WhatsApp pengklaim terbuka pada panel serah terima.
7. **Tentang Kami (`/tentang`) & Pengganti Tema**:
   - Cek informasi layanan Pos Koordinasi Gedung FIK Lt. 1 dan uji perpindahan 3 preset tema (`UPNVJT`, `Netral`, `Gelap`) dari tombol swatch di kanan atas navigasi.
