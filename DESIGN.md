# FindIt UPNVJT — Sistem Desain Produk (v2)

Dokumen acuan desain visual dan interaksi **FindIt UPNVJT**, portal Lost & Found operasional kampus **UPN "Veteran" Jawa Timur**. Seluruh 10 layar desktop (`1440px`) tersimpan sebagai sumber desain di [findit-v2-product.figcraft](./design/findit-v2-product.figcraft) dan [findit-v2-product.fig](./design/findit-v2-product.fig).

---

## 1. Identitas Visual & Palet Warna (3 Preset Tema)

Semua warna direferensikan lewat CSS custom properties di [src/styles/tokens.css](./src/styles/tokens.css) dengan dukungan perpindahan tema langsung (`data-theme="upnvjt" | "neutral" | "dark"`):

| Peran Token | UPNVJT Bela Negara (Default) | Akademik Netral | Mode Gelap |
| :--- | :--- | :--- | :--- |
| `--bg-canvas` | `#F4F5F0` (Alabaster Mineral) | `#F7F7F7` | `#0E1410` |
| `--bg-surface` | `#FFFFFF` | `#FFFFFF` | `#161F1A` |
| `--bg-subtle` | `#EAECE4` | `#EFEFEF` | `#1D2922` |
| `--bg-ink-slab` | `#1E3A28` (Hijau Zaitun Veteran) | `#1B2430` | `#122119` |
| `--brand-primary` | `#244732` | `#1F3A5F` | `#3B7A54` |
| `--brand-accent` | `#B3871E` (Kuningan Kampus) | `#B45309` | `#D4A73C` |
| `--brand-accent-bright` | `#D4A73C` (Di atas bidang gelap) | `#F59E0B` | `#E3BA58` |
| `--status-returned` | `#157347` | `#157347` | `#4ADE80` |
| `--status-pending` | `#B45309` | `#B45309` | `#FBBF24` |
| `--status-lost` | `#B91C1C` | `#B91C1C` | `#F87171` |

---

## 2. Tipografi & Sudut Komponen

- **Display & Judul Utama (`--font-display`)**: **Poppins** (`600 SemiBold`, `700 Bold`) — ramah, modern, tegas tanpa kesan kaku.
- **UI, Paragraf, Label & Angka (`--font-body`)**: **Plus Jakarta Sans** (`400`, `500`, `600`, `700`, `500 Italic`) dengan utilitas `.tabular-nums` untuk statistik, ID arsip, tanggal, dan nomor WhatsApp.
- **Radius Sudut Lembut**:
  - Kartu utama & panel: `--radius-card: 12px`
  - Tombol, input, badge, bingkai foto: `--radius-control: 8px`
  - Modal terpusat: `--radius-modal: 16px`
- **Kebersihan Header**: Tanpa eyebrow/kicker huruf kapital dekoratif maupun koordinat geografis palsu. Setiap halaman langsung menuju judul utama, subjudul singkat, dan konten operasional.

---

## 3. Daftar 10 Layar Produk Terpadu

Seluruh layar berbagi **Top Navigation Rail seragam** (`72px` desktop / `56px` mobile) dan **Institutional Footer**:

1. **Beranda (`/`)**: Hero pencarian + 9 gedung, 4 metrik operasional, peta zona kampus interaktif, 4 laporan terbaru, 4 langkah pengembalian.
2. **Katalog Barang (`/katalog`)**: Bilah filter gedung, kategori, tipe (`Semua/Temuan/Hilang`), urutan, chip filter aktif, grid 4 kolom foto `4:3` & fallback tanpa foto, paginasi.
3. **Detail Barang (`/katalog/:id`)**: Foto `4:3`, linimasa status 4 tahap, spesifikasi 2×2, blok Pertanyaan Verifikasi Pemilik (olive), dan **Suggested Matches** otomatis.
4. **Modal Ajukan Klaim** (dipicu dari `/katalog/:id`): Modal terpusat `16px`, ringkasan barang, pertanyaan rahasia, jawaban & kronologi bukti, unggah lampiran, jaminan UU PDP.
5. **Antrean Klaim (`/klaim`)**: Baris verifikasi horizontal berfoto `4:3`, indikator kecocokan hash server (`Cocok` / `Tidak Cocok`), tombol Setujui/Tolak atomik, panel kontak WhatsApp saat disetujui.
6. **Masuk (`/login`)**: Panel kepercayaan institusional olive + form email kampus/NPM & kata sandi + Google UPNVJT + akses demo lokal opsional.
7. **Registrasi Akun (`/register`)**: Formulir 2 kolom lengkap (Nama, NPM/NIM/NIP, Email Kampus, Fakultas, Jenis Kelamin, WhatsApp, Kata Sandi, persetujuan UU PDP) + panel manfaat & kontak Pos Layanan FIK.
8. **Lapor Barang (`/lapor`)**: Switcher `Temuan / Hilang`, formulir lengkap dengan unggah & crop otomatis `4:3`, blok Pertanyaan & Jawaban Rahasia SHA-256, serta pratinjau kartu katalog langsung.
9. **Profil Pengguna (`/profil`)**: Kartu identitas civitas + edit profil inline, 3 kartu ringkasan, dan tab `Laporan Saya / Riwayat Klaim Saya / Pengaturan Privasi & Notifikasi`.
10. **Tentang Kami (`/tentang`)**: Hero misi kampus, grid 6 anggota tim, dan strip layanan Pos Koordinasi Gedung FIK Lt. 1.

---

## 4. Aksesibilitas & Motion

- **Kontras WCAG AA** di seluruh 3 preset tema, label status eksplisit ramah buta warna, dan fokus keyboard `:focus-visible`.
- **Motion Terukur**: `motion/react` (`layoutId` tab & overlay modal), GSAP (`useGSAP` hero entrance), dan Lenis smooth scroll (`data-lenis-prevent` pada modal/drawer), menghormati `prefers-reduced-motion: reduce`.
