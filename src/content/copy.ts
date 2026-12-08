// Kamus copy produk operasional FindIt UPNVJT (Bahasa Indonesia jernih, natural, zero jargon)

export const COPY = {
  brand: {
    name: "FindIt",
    fullName: "FindIt UPNVJT",
    campus: 'UPN "Veteran" Jawa Timur',
    address:
      'Sistem arsip kehilangan dan temuan barang operasional kampus UPNVJT, Jl. Raya Rungkut Madya, Gunung Anyar, Surabaya.',
    phone: "+62 896-4630-7518",
    email: "findit@student.upnjatim.ac.id",
    copyright: '© 2026 FindIt UPNVJT · Portal Lost & Found Kampus UPN "Veteran" Jawa Timur',
    privacyNote: "Keamanan Data · UU PDP No. 27/2022",
  },

  nav: {
    home: "Beranda",
    catalog: "Katalog Barang",
    claims: "Antrean Klaim",
    about: "Tentang Kami",
    login: "Masuk",
    reportCta: "+ Lapor Barang",
  },

  home: {
    heroTitleLine1: "Temukan Barang",
    heroTitleLine2: "Kampus UPNVJT.",
    heroSubtitle:
      'Laporkan, temukan, dan verifikasi kepemilikan barang hilang di seluruh gedung dan fakultas UPN "Veteran" Jawa Timur secara aman dengan pertanyaan rahasia.',
    searchPlaceholder: "Cari barang hilang atau temuan (Charger, KTM, Kunci)...",
    searchCta: "Telusuri Katalog",
    zonesHeading: "Zona Kampus UPNVJT",
    latestHeading: "Barang Hilang & Temuan Terbaru",
    latestLink: "Buka Katalog Lengkap",
    workflowHeading: "Empat Langkah Mudah Mengembalikan Barang",
    workflowSteps: [
      {
        tag: "Langkah 1 · Lapor & Foto",
        title: "Catat Lokasi & Ciri Umum",
        body: "Pilih salah satu dari 9 gedung UPNVJT, unggah foto barang 4:3, dan simpan pertanyaan verifikasi rahasia untuk melindungi kepemilikan.",
      },
      {
        tag: "Langkah 2 · Cocokkan Otomatis",
        title: "Pencocokan Laporan Otomatis",
        body: "Sistem otomatis membandingkan kategori, gedung, dan kata kunci antara laporan Hilang dan Temuan agar pemilik lebih cepat menemukannya.",
      },
      {
        tag: "Langkah 3 · Verifikasi Aman",
        title: "Cek Jawaban Anti-Klaim Palsu",
        body: "Pengklaim menjawab pertanyaan verifikasi yang jawabannya terenkripsi di server; pelapor atau petugas melihat kecocokan tanpa kebocoran data.",
        highlight: true,
      },
      {
        tag: "Langkah 4 · Serah Terima",
        title: "Status Dikembalikan & Tercatat",
        body: "Begitu klaim disetujui di Antrean Klaim, kontak serah terima dibuka dan status barang otomatis berubah menjadi Dikembalikan.",
      },
    ],
  },

  catalog: {
    title: "Katalog Barang Kampus",
    subtitle:
      'Telusuri barang hilang dan temuan aktif di 9 gedung UPN "Veteran" Jawa Timur dengan filter di bawah.',
    searchPlaceholder: "Cari charger, KTM, tumbler, kunci...",
    emptyTitle: "Belum ada laporan yang cocok",
    emptyDesc:
      "Coba longgarkan pilihan gedung, kategori, atau kata kunci pencarian, atau buat laporan baru agar civitas lain dapat membantu.",
  },

  report: {
    title: "Laporkan Barang Hilang atau Temuan",
    tipsTitle: "Tips Pelaporan & Privasi",
    tips: [
      {
        title: "Sensor Data Identitas di Foto",
        body: "Jika menemukan KTM, KTP, atau kartu ATM, tutup sebagian nomor identitas sebelum memotret.",
      },
      {
        title: "Simpan Ciri Unik untuk Verifikasi",
        body: "Jangan tulis stiker khusus, wallpaper kunci layar, atau isi dompet pada deskripsi publik.",
      },
      {
        title: "Serah Terima di Area Terbuka Kampus",
        body: "Lakukan serah terima di lobi gedung fakultas, pos keamanan, atau Perpustakaan Pusat.",
      },
    ],
  },

  claims: {
    title: "Antrean Klaim Barang",
    subtitle:
      "Tinjau bukti kepemilikan dan hasil kecocokan jawaban rahasia sebelum menyetujui serah terima kepada pemilik.",
    emptyTitle: "Tidak ada pengajuan klaim di filter ini",
    emptyDesc:
      "Semua klaim kepemilikan yang diajukan dari halaman detail barang akan muncul di antrean ini untuk ditinjau.",
  },

  about: {
    heroTitle: "Mengembalikan Barang Hilang Kampus dengan Verifikasi Terpercaya.",
    heroSubtitle:
      "FindIt UPNVJT menyatukan laporan barang hilang dan temuan yang sebelumnya tersebar di berbagai grup pesan menjadi satu arsip terstruktur untuk seluruh 9 gedung kampus di Rungkut Madya, Surabaya.",
    pillars: [
      {
        title: "Satu Arsip 9 Gedung Kampus",
        body: "FIK, GKB, FT, FEB, Perpustakaan, FISIP, Kantin, Parkiran & Masjid Istiqomah.",
      },
      {
        title: "Verifikasi Rahasia SHA-256",
        body: "Ciri khusus barang dienkripsi agar klaim hanya disetujui bagi pemilik sah.",
      },
      {
        title: "Privasi Kontak Terlindungi",
        body: "WhatsApp pelapor dan pengklaim tertutup hingga verifikasi disetujui.",
      },
    ],
    teamTitle: "Tim di Balik FindIt UPNVJT",
    teamSubtitle:
      "Dikembangkan secara kolaboratif untuk mendukung layanan penemuan barang yang rapi, aman, dan transparan di kampus.",
    teamMembers: [
      {
        code: "01",
        role: "Product & System Architect",
        name: "Anggota Tim 01 (Ketua Tim)",
        bio: "Perancangan alur verifikasi kepemilikan, arsitektur API, dan integrasi sistem kampus.",
      },
      {
        code: "02",
        role: "UI/UX & Visual Designer",
        name: "Anggota Tim 02 (Desain)",
        bio: "Sistem desain produk, tipografi modern, tata letak responsif, dan aksesibilitas antarmuka.",
      },
      {
        code: "03",
        role: "Frontend Engineer",
        name: "Anggota Tim 03 (Frontend)",
        bio: "Implementasi katalog pencarian 9 gedung, formulir pelaporan, dan antrean klaim.",
      },
      {
        code: "04",
        role: "Backend & Security Engineer",
        name: "Anggota Tim 04 (Backend)",
        bio: "Autentikasi akun civitas, enkripsi jawaban rahasia SHA-256, dan proteksi privasi.",
      },
      {
        code: "05",
        role: "Database & Matching Engineer",
        name: "Anggota Tim 05 (Basis Data)",
        bio: "Pengindeksan pencarian cepat dan algoritma rekomendasi kecocokan barang otomatis.",
      },
      {
        code: "06",
        role: "QA & Campus Operations",
        name: "Anggota Tim 06 (Operasional)",
        bio: "Pengujian alur pengguna menyeluruh, moderasi laporan, dan koordinasi pos kampus.",
      },
    ],
    helpdeskTitle: "Pos Koordinasi FindIt — Gedung FIK UPNVJT Lt. 1",
    helpdeskAddress:
      "Jl. Raya Rungkut Madya, Gunung Anyar, Surabaya 60294 · Layanan tatap muka Senin–Jumat, 08.00–16.00 WIB.",
  },

  auth: {
    supabaseNotConfiguredNote:
      "Login Google UPNVJT memerlukan konfigurasi Supabase OAuth pada environment produksi. Gunakan email kampus/NPM atau akun demo untuk masuk.",
  },

  toast: {
    loggedIn: {
      title: "Berhasil masuk",
    },
    registered: {
      title: "Akun berhasil dibuat",
      description: "Selamat datang di Portal FindIt UPNVJT.",
    },
    profileSaved: {
      title: "Profil diperbarui",
      description: "Perubahan identitas dan kontak WhatsApp Anda telah disimpan.",
    },
    loggedOut: {
      title: "Sesi diakhiri",
      description: "Anda telah keluar dari akun FindIt UPNVJT.",
    },
  },
} as const;
