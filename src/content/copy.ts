// Kamus copy terstruktur dan strongly-typed untuk FindIt UPNVJT.
// TypeScript murni tanpa impor eksternal agar bebas dipakai klien maupun server.

export type ThemePresetId = "upnvjt" | "neutral" | "dark";

export interface NavItemCopy {
  readonly id: string;
  readonly label: string;
  readonly shortLabel: string;
  readonly path: string;
  readonly group: "beranda" | "portal" | "lab";
  readonly badge?: string;
}

export interface ThemePresetCopy {
  readonly id: ThemePresetId;
  readonly label: string;
  readonly shortLabel: string;
  readonly description: string;
}

export interface TelemetrySlotCopy {
  readonly id: "hilangAktif" | "temuanMenunggu" | "tingkatKembali" | "walLsnTerakhir";
  readonly label: string;
  readonly mobileLabel: string;
  readonly sublabel: string;
}

export interface AnatomyStageCopy {
  readonly stepNumber: string;
  readonly eyebrow: string;
  readonly title: string;
  readonly description: string;
  readonly monoCaption: string;
  readonly targetPath: string;
}

export interface LabCardCopy {
  readonly id: "bab4" | "bab57" | "bab13" | "bab812";
  readonly eyebrow: string;
  readonly title: string;
  readonly mobileTitle: string;
  readonly description: string;
  readonly ctaLabel: string;
  readonly path: string;
  readonly teamOwner: string;
}

export interface EmptyStateCopy {
  readonly title: string;
  readonly description: string;
  readonly actionLabel: string;
}

export interface ErrorBannerCopy {
  readonly title: string;
  readonly description: string;
  readonly retryLabel: string;
}

export interface ToastMessageCopy {
  readonly title: string;
  readonly description: string;
}

export interface AriesPhaseCopy {
  readonly id: "ANALYSIS" | "REDO" | "UNDO" | "CLR";
  readonly title: string;
  readonly shortGoal: string;
  readonly explanation: string;
}

export interface ExplainScenarioCopy {
  readonly id: "catalog_filter" | "location_timeline" | "items_claims_join" | "jsonb_attribute";
  readonly title: string;
  readonly indexUsed: string;
  readonly summary: string;
  readonly experimentHint: string;
}

export interface OlapOperationCopy {
  readonly id: "rollup" | "drilldown" | "slice" | "dice";
  readonly label: string;
  readonly description: string;
}

export interface OlapClauseCopy {
  readonly id: "ROLLUP" | "CUBE" | "GROUPING_SETS";
  readonly label: string;
  readonly description: string;
}

export const COPY = {
  brand: {
    name: "FindIt",
    fullName: "FindIt UPNVJT",
    institutionUpper: 'UPN "VETERAN" JAWA TIMUR',
    institutionFull: 'Universitas Pembangunan Nasional "Veteran" Jawa Timur',
    faculty: "Fakultas Ilmu Komputer",
    courseCode: "IF221114",
    courseName: "Basis Data Lanjut",
    statusLive: "IF221114 · PG LIVE",
    statusMemory: "IF221114 · DEMO MEMORI",
    tagline: "Portal Lost & Found Digital dan Laboratorium Basis Data Lanjut",
  },

  navigation: {
    topRail: [
      {
        id: "home",
        label: "Beranda",
        shortLabel: "Beranda",
        path: "/",
        group: "beranda",
      },
      {
        id: "catalog",
        label: "Katalog Barang",
        shortLabel: "Katalog",
        path: "/katalog",
        group: "portal",
      },
      {
        id: "claims",
        label: "Antrean Klaim",
        shortLabel: "Klaim",
        path: "/klaim",
        group: "portal",
      },
      {
        id: "labs",
        label: "Lab Basis Data",
        shortLabel: "Lab DB",
        path: "/lab/bab4",
        group: "lab",
      },
    ] as readonly NavItemCopy[],
    sidebarGroups: {
      beranda: "Beranda",
      portal: "Portal Kampus",
      lab: "Lab Basis Data",
    },
    sidebarItems: [
      {
        id: "home",
        label: "Beranda Showcase",
        shortLabel: "Beranda",
        path: "/",
        group: "beranda",
      },
      {
        id: "catalog",
        label: "Katalog & Pencocokan",
        shortLabel: "Katalog",
        path: "/katalog",
        group: "portal",
      },
      {
        id: "report",
        label: "Lapor Barang",
        shortLabel: "Lapor",
        path: "/lapor",
        group: "portal",
      },
      {
        id: "claims",
        label: "Antrean Klaim",
        shortLabel: "Klaim",
        path: "/klaim",
        group: "portal",
      },
      {
        id: "lab-bab4",
        label: "Bab 4 · WAL & Recovery",
        shortLabel: "Bab 4",
        path: "/lab/bab4",
        group: "lab",
        badge: "Tim 5",
      },
      {
        id: "lab-bab57",
        label: "Bab 5-7 · Index & EXPLAIN",
        shortLabel: "Bab 5-7",
        path: "/lab/bab5-7",
        group: "lab",
        badge: "Tim 6-7",
      },
      {
        id: "lab-bab13",
        label: "Bab 13 · DW & OLAP Cube",
        shortLabel: "Bab 13",
        path: "/lab/bab13",
        group: "lab",
        badge: "Tim 8",
      },
      {
        id: "lab-bab812",
        label: "Bab 8-12 · Distribusi & XML",
        shortLabel: "Bab 8-12",
        path: "/lab/bab8-12",
        group: "lab",
        badge: "Tim 9-10",
      },
    ] as readonly NavItemCopy[],
    actions: {
      login: "Masuk",
      profile: "Profil",
      reportCta: "Lapor Barang",
      reportCtaPlus: "+ Lapor Barang",
      openMenu: "Buka menu navigasi",
      closeMenu: "Tutup menu navigasi",
    },
  },

  themes: [
    {
      id: "upnvjt",
      label: "UPNVJT Bela Negara",
      shortLabel: "UPNVJT",
      description: "Kanvas alabaster terang dengan aksen hijau zaitun dan kuningan kampus.",
    },
    {
      id: "neutral",
      label: "Akademik Netral",
      shortLabel: "Netral",
      description: "Latar abu netral dengan aksen biru tulis untuk pembacaan tabel padat.",
    },
    {
      id: "dark",
      label: "Mode Gelap",
      shortLabel: "Gelap",
      description: "Kontras tinggi di latar gelap untuk ruang proyektor redup.",
    },
  ] as readonly ThemePresetCopy[],

  showcase: {
    coordinates: '07°20\'00"S · 112°47\'18"E · RUNGKUT MADYA, SURABAYA',
    mobileCoordinates: "RUNGKUT MADYA · IF221114 PG LIVE",
    archiveSemester: "ARSIP KAMPUS · GANJIL 2026/2027",
    headline: {
      line1: "Arsip Kehilangan",
      line2Italic: "Kampus & Laboratorium",
      line2MobileItalic: "Kampus & Lab",
      line3: "Basis Data Lanjut.",
    },
    subcopyDesktop:
      "Laporkan dan verifikasi kepemilikan barang hilang di seluruh gedung UPNVJT memakai pertanyaan rahasia. Setiap laporan dan klaim menulis catatan WAL, menguji EXPLAIN ANALYZE, lalu mengalir ke Data Warehouse OLAP di PostgreSQL.",
    subcopyMobile:
      "Cari dan verifikasi barang hilang di gedung UPNVJT sambil memeriksa WAL, EXPLAIN ANALYZE, dan OLAP di PostgreSQL.",
    search: {
      placeholder: "Cari barang hilang atau temuan (Charger, KTM, Kunci)...",
      mobilePlaceholder: "Cari barang hilang atau temuan...",
      allBuildingsOption: "Semua Gedung",
      submitLabel: "Telusuri Katalog",
      mobileSubmitLabel: "Telusuri Katalog Kampus",
      activeSectorsLabel: "SEKTOR AKTIF:",
      labJumpLabel: "Langsung ke Lab Basis Data (Bab 4-13)",
    },
    sectorMap: {
      eyebrowLeft: "PETA SEKTOR KAMPUS UPNVJT",
      eyebrowRight: "9 ZONA · SHARD BAB 8",
      mobileEyebrow: "PETA SEKTOR KAMPUS UPNVJT · 9 ZONA",
      helperCaption: "KLIK SEKTOR UNTUK FILTER KATALOG · DATA SINTETIS DEMO",
      featuredZones: [
        {
          kodeGedung: "FIK-01",
          tag: "SEKTOR FIK-01 · AKTIF",
          title: "Gedung FIK",
          fallbackNote: "Lab praktikum & ruang kelas Informatika",
        },
        {
          kodeGedung: "GKB-02",
          tag: "GKB-02 · ZONA PUSAT",
          title: "Gedung Kuliah Bersama",
          fallbackNote: "Ruang kuliah lintas fakultas",
        },
        {
          kodeGedung: "PERPUS-05",
          tag: "PERPUS-05 · ARSIP",
          title: "Perpustakaan Pusat",
          fallbackNote: "Ruang baca & loker referensi",
        },
        {
          kodeGedung: "FT-03",
          tag: "FT-03 · FEB-04 · PARKIR",
          title: "Zona Teknik & Bisnis",
          fallbackNote: "FT, FEB, Kantin Pujasera, dan Masjid",
        },
      ],
      specimen: {
        headerPrefix: "TEMUAN TERBARU",
        privacyBadge: "Pertanyaan verifikasi rahasia aktif",
        matchSuffix: "kecocokan otomatis dengan laporan Hilang",
        detailCta: "Detail & Ajukan Klaim",
      },
    },
    telemetry: [
      {
        id: "hilangAktif",
        label: "HILANG AKTIF",
        mobileLabel: "HILANG AKTIF",
        sublabel: "9 gedung terpantau",
      },
      {
        id: "temuanMenunggu",
        label: "TEMUAN MENUNGGU",
        mobileLabel: "TEMUAN MENUNGGU",
        sublabel: "siap verifikasi klaim",
      },
      {
        id: "tingkatKembali",
        label: "KEMBALI KE PEMILIK",
        mobileLabel: "TINGKAT KEMBALI",
        sublabel: "tercatat terverifikasi",
      },
      {
        id: "walLsnTerakhir",
        label: "WAL LSN TERAKHIR",
        mobileLabel: "WAL LSN TERAKHIR",
        sublabel: "Supabase PG · Bab 4",
      },
    ] as readonly TelemetrySlotCopy[],
    recentSection: {
      eyebrow: "01 / KATALOG OPERASIONAL OLTP · DATA REAL-TIME SUPABASE",
      mobileEyebrow: "01 / KATALOG OPERASIONAL OLTP",
      heading: "Laporan Terbaru di Lingkungan Kampus",
      mobileHeading: "Laporan Terbaru Kampus",
      tabs: {
        all: "Semua",
        found: "Temuan",
        lost: "Hilang",
      },
      openCatalogCta: "Buka Katalog Lengkap",
    },
    anatomySection: {
      eyebrow: "02 / ARSITEKTUR BASIS DATA LANJUT · LENIS + GSAP SCROLLTRIGGER",
      mobileEyebrow: "02 / ANATOMI TRANSAKSI POSTGRESQL",
      heading: "Satu Aksi Mahasiswa, Empat Lapisan PostgreSQL Nyata.",
      mobileHeading: "Satu Aksi, Empat Lapisan DBMS Nyata.",
      choreographyLabel: "ALUR TRANSAKSI",
      stagePrefix: "TAHAP",
      stages: [
        {
          stepNumber: "01",
          eyebrow: "01 · PORTAL OLTP (ACID)",
          title: "Transaksi Lapor & Klaim Atomik",
          description:
            "Drizzle ORM menjalankan form laporan dan klaim dalam satu transaksi. Server meng-hash jawaban rahasia agar nilainya tidak bocor ke endpoint publik.",
          monoCaption: "BEGIN -> INSERT items -> COMMIT",
          targetPath: "/lapor",
        },
        {
          stepNumber: "02",
          eyebrow: "02 · BAB 4 WAL & ARIES",
          title: "Audit Trail LSN & Crash Recovery",
          description:
            "Setiap perubahan status menulis nomor urut LSN ke tabel item_logs. Anda bisa mengujinya pada simulasi crash fase Analysis, Redo, dan Undo (CLR).",
          monoCaption: "LSN BERURUTAN · ITEM_LOGS · UPDATE",
          targetPath: "/lab/bab4",
        },
        {
          stepNumber: "03",
          eyebrow: "03 · BAB 5-7 INDEX & EXPLAIN",
          title: "Query Tree & Rencana Eksekusi Nyata",
          description:
            "Bandingkan Composite B-Tree dan GIN Index melawan Sequential Scan langsung di PostgreSQL memakai EXPLAIN (ANALYZE, BUFFERS).",
          monoCaption: "INDEX SCAN VS SEQ SCAN · SHARED HIT",
          targetPath: "/lab/bab5-7",
        },
        {
          stepNumber: "04",
          eyebrow: "04 · BAB 13 DW & OLAP CUBE",
          title: "Sinkronisasi ETL & Analitik ROLLUP/CUBE",
          description:
            "Tarik laporan baru ke fact_lost_found dan dimensi SCD Type 2, lalu jalankan Roll-up, Drill-down, Slice, dan Dice.",
          monoCaption: "GROUP BY CUBE (GEDUNG, KATEGORI)",
          targetPath: "/lab/bab13",
        },
      ] as readonly AnatomyStageCopy[],
      querySnapshot: {
        eyebrow: "LIVE QUERY PLAN SNAPSHOT · READ ONLY TRANSACTION (SUPABASE POOLER SAFE)",
        sqlLine1: "BEGIN READ ONLY; SET LOCAL enable_indexscan = on;",
        sqlLine2:
          "EXPLAIN (ANALYZE, BUFFERS, FORMAT JSON) SELECT * FROM items WHERE tipe = 'TEMUAN' AND location_id = 1;",
        actualTimeLabel: "ACTUAL TIME",
        sharedHitLabel: "SHARED HIT",
        ctaLabel: "Uji EXPLAIN di Lab",
        mobileCtaLabel: "Buka 4 Lab Basis Data (Bab 4-13)",
      },
    },
    labsSection: {
      eyebrow: "03 / KURIKULUM PRAKTIKUM IF221114 · TWO-ZONE INTERACTIVE SANDBOX",
      heading: "Empat Laboratorium Terhubung Data Nyata",
      mobileHeading: "Kurikulum Lab IF221114",
      cards: [
        {
          id: "bab4",
          eyebrow: "BAB 04 · RECOVERY & LOGGING · TIM 5",
          title: "Recovery WAL & Crash Simulator ARIES",
          mobileTitle: "Bab 04 · Recovery WAL & ARIES Simulator",
          description:
            "Tabel audit item_logs langsung dari PostgreSQL berdampingan dengan simulasi crash fase Analysis, Redo, dan Undo dengan CLR serta kondisi Buffer vs Disk.",
          ctaLabel: "Buka Lab Bab 4",
          path: "/lab/bab4",
          teamOwner: "Tim 5",
        },
        {
          id: "bab57",
          eyebrow: "BAB 05-07 · STORAGE, INDEX & OPTIMIZER · TIM 6-7",
          title: "Live EXPLAIN ANALYZE, Query Tree & B+ Tree",
          mobileTitle: "Bab 05-07 · Live EXPLAIN & Query Tree",
          description:
            "Bandingkan Index Scan melawan Seq Scan langsung di PostgreSQL, periksa statistik katalog pg_stats, operasi Bitmap Index, dan kalkulator biaya Join.",
          ctaLabel: "Buka Lab Bab 5-7",
          path: "/lab/bab5-7",
          teamOwner: "Tim 6-7",
        },
        {
          id: "bab13",
          eyebrow: "BAB 13 · DATA WAREHOUSE & OLAP · TIM 8",
          title: "Star Schema, ETL Pipeline & OLAP Cube",
          mobileTitle: "Bab 13 · Star Schema, ETL & OLAP Cube",
          description:
            "Sinkronisasi ETL satu klik ke fact_lost_found dan dim_lokasi (SCD Type 2), lalu jalankan Roll-up, Drill-down, Slice, Dice, serta query ROLLUP dan CUBE.",
          ctaLabel: "Buka Lab Bab 13",
          path: "/lab/bab13",
          teamOwner: "Tim 8",
        },
        {
          id: "bab812",
          eyebrow: "BAB 08-12 · DISTRIBUSI, NOSQL & XML · TIM 9-10",
          title: "Fragmentasi Fakultas, Polyglot & XPath XML",
          mobileTitle: "Bab 08-12 · Distribusi, NoSQL & XPath",
          description:
            "Simulasi Quorum, Amdahl, dan protokol 2PC lintas gedung, pratinjau Redis, MongoDB, Graph, dan Consistent Hashing, pewarisan kategori, serta ekspor XML/XPath.",
          ctaLabel: "Buka Lab Bab 8-12",
          path: "/lab/bab8-12",
          teamOwner: "Tim 9-10",
        },
      ] as readonly LabCardCopy[],
    },
    footer: {
      description:
        'Portal Lost & Found Digital dan Laboratorium Basis Data Lanjut (IF221114), Fakultas Ilmu Komputer, UPN "Veteran" Jawa Timur.',
      workspaceHeading: "RUANG KERJA",
      infraHeading: "INFRASTRUKTUR & TEMA",
      infraLine1: "Supabase PostgreSQL · Drizzle ORM · Vercel",
      infraLine2: "Token Tema: UPNVJT Bela Negara / Netral / Gelap",
      legalLeft: "TIM 10 MAHASISWA INFORMATIKA · PRIVASI VERIFIKASI SELARAS UU PDP NO. 27/2022",
      syntheticDisclosure: "DATA AWAL BERSIFAT SINTETIS UNTUK DEMONSTRASI KULIAH",
    },
  },

  portal: {
    statusLabels: {
      HILANG: "Hilang",
      TEMUAN: "Temuan",
      OPEN: "Terbuka",
      MATCHED: "Cocok Terdeteksi",
      CLAIMED: "Menunggu Verifikasi",
      RETURNED: "Dikembalikan",
      PENDING: "Menunggu",
      APPROVED: "Disetujui",
      REJECTED: "Ditolak",
      BEGIN: "BEGIN",
      UPDATE: "UPDATE",
      COMMIT: "COMMIT",
      ABORT: "ABORT",
      CHECKPOINT: "CHECKPOINT",
      CLR: "CLR",
    },

    catalog: {
      eyebrow: "PORTAL OPERASIONAL OLTP · UPNVJT",
      title: "Katalog Barang Kampus",
      subtitle:
        "Telusuri laporan barang hilang dan temuan di 9 lokasi UPNVJT. Setiap filter menjalankan query terindeks pada PostgreSQL.",
      metrics: {
        hilangAktif: {
          label: "Barang Hilang Aktif",
          hint: "Belum kembali ke pemilik",
        },
        temuanMenunggu: {
          label: "Temuan Menunggu Pemilik",
          hint: "Siap diajukan klaim",
        },
        tingkatPengembalian: {
          label: "Tingkat Pengembalian",
          hint: "Dari seluruh laporan tercatat",
        },
        gedungTeraktif: {
          label: "Gedung Teraktif",
          hint: "Laporan terbanyak saat ini",
        },
      },
      filters: {
        searchPlaceholder: "Cari nama barang, ciri fisik, merek, atau ruang...",
        typeAll: "Semua",
        typeLost: "Hilang",
        typeFound: "Temuan",
        categoryAll: "Semua Kategori",
        locationAll: "Semua Gedung",
        statusAll: "Semua Status",
        resetLabel: "Atur Ulang Filter",
        resultCountPrefix: "Menampilkan",
        resultCountSuffix: "laporan",
      },
      card: {
        privacyActive: "Verifikasi rahasia aktif",
        claimPendingNote: "Klaim sedang diverifikasi",
        returnedNote: "Telah kembali ke pemilik",
        waitingMatchNote: "Menunggu laporan cocok",
        openDetailLabel: "Lihat Detail",
      },
    },

    detail: {
      backToCatalog: "Kembali ke Katalog",
      closePanel: "Tutup panel detail",
      publicInfoHeading: "Deskripsi Publik",
      attributesHeading: "Atribut Khusus (JSONB)",
      locationLabel: "Lokasi Kampus",
      incidentTimeLabel: "Waktu Kejadian",
      reporterLabel: "Pelapor",
      verificationHeading: "Proteksi Verifikasi Kepemilikan",
      verificationQuestionLabel: "Pertanyaan Verifikasi dari Pelapor",
      verificationPrivacyNote:
        "Server menyimpan jawaban rahasia dalam bentuk hash dan tidak mengirimkannya ke klien publik. Hanya pemilik asli yang mengetahui detail jawaban ini.",
      timelineHeading: "Linimasa Status & Jejak WAL",
      timelineSteps: [
        { key: "OPEN", label: "Dilaporkan" },
        { key: "MATCHED", label: "Cocok Terdeteksi" },
        { key: "CLAIMED", label: "Menunggu Verifikasi" },
        { key: "RETURNED", label: "Dikembalikan" },
      ],
      suggestedMatchesHeading: "Suggested Matches Otomatis",
      suggestedMatchesHint:
        "Server mencocokkan laporan Hilang dan Temuan berdasarkan kesamaan kategori, gedung, dan kata kunci judul atau deskripsi.",
      matchScoreLabel: "Skor kecocokan",
      compareAction: "Buka Laporan Ini",
      claimAction: "Ajukan Klaim Kepemilikan",
      claimLoginPrompt: "Masuk dengan akun kampus atau akun demo untuk mengajukan klaim.",
      alreadyReturnedNote: "Petugas telah mencatat barang ini kembali kepada pemiliknya.",
      inspectWalLink: "Lihat jejak LSN di Lab Bab 4",
    },

    reportForm: {
      eyebrow: "TRANSAKSI ACID · POST /API/ITEMS",
      title: "Lapor Barang Hilang atau Temuan",
      subtitle:
        "Server menyimpan laporan dalam satu transaksi bersama catatan WAL di item_logs, lalu mengindeksnya untuk pencarian dan Suggested Matches.",
      authRequiredTitle: "Masuk Terlebih Dahulu untuk Melapor",
      authRequiredBody:
        "Anda bisa menelusuri katalog tanpa akun. Pembuatan laporan mewajibkan identitas mahasiswa atau petugas agar pelapor dan verifikator bisa mempertanggungjawabkan serah terima.",
      fields: {
        tipeLabel: "Jenis Laporan",
        tipeLost: "Saya Kehilangan Barang (HILANG)",
        tipeFound: "Saya Menemukan Barang (TEMUAN)",
        namaBarangLabel: "Nama Barang",
        namaBarangPlaceholder: "Contoh: Charger Laptop USB-C 65W putih di Lab 302",
        kategoriLabel: "Kategori Barang",
        locationLabel: "Lokasi Gedung Kampus",
        waktuKejadianLabel: "Perkiraan Waktu Kejadian",
        deskripsiPublikLabel: "Deskripsi Publik",
        deskripsiPublikPlaceholder:
          "Tuliskan ciri umum yang aman tampil di katalog (warna, ukuran, ruang). Simpan satu ciri khas untuk pertanyaan verifikasi di bawah.",
        deskripsiPublikHint:
          "Jangan menuliskan NIK, nomor rekening, atau informasi pribadi di kolom deskripsi publik.",
        atributKhususLabel: "Atribut Khusus Kategori (JSONB)",
        atributKhususHint:
          "PostgreSQL mengindeks data terstruktur ini dengan GIN Index (Bab 5-7), dan Lab Bab 12 memakainya untuk contoh pewarisan subkelas.",
        fotoUrlLabel: "URL Foto Barang (Opsional)",
        fotoUrlPlaceholder: "/assets/items/item-charger-fik.jpg atau URL foto 4:3",
        fotoSampleHint: "Saat demo kelas, Anda bisa memilih salah satu foto spesimen kampus yang tersedia.",
        pertanyaanVerifikasiLabel: "Pertanyaan Verifikasi Rahasia",
        pertanyaanVerifikasiPlaceholder:
          "Contoh: Stiker warna apa yang menempel di sisi bawah adaptor?",
        jawabanRahasiaLabel: "Jawaban Rahasia (Khusus Verifikasi Server)",
        jawabanRahasiaPlaceholder: "Isi jawaban singkat yang hanya diketahui pemilik asli",
      },
      privacyNotice: {
        title: "Perlindungan Data Pribadi (UU PDP No. 27/2022)",
        body: "Sistem memisahkan deskripsi publik dari jawaban verifikasi. Server meng-hash jawaban rahasia dengan SHA-256 + salt ke kolom jawaban_rahasia_hash dan tidak mengirimkannya pada respons katalog publik.",
      },
      validation: {
        namaRequired: "Tuliskan nama barang minimal 4 karakter agar mudah dicari.",
        deskripsiRequired: "Tambahkan deskripsi publik minimal 12 karakter.",
        pertanyaanRequired: "Buat pertanyaan verifikasi untuk mencegah klaim palsu.",
        jawabanRequired: "Isi jawaban rahasia minimal 2 karakter.",
        locationRequired: "Pilih gedung kampus tempat barang hilang atau ditemukan.",
      },
      submitLabel: "Simpan Laporan & Tulis WAL",
      submittingLabel: "Menyimpan Transaksi...",
      cancelLabel: "Batal",
    },

    claimModal: {
      title: "Ajukan Klaim Kepemilikan",
      subtitle:
        "Server menjalankan pengajuan klaim dalam satu transaksi PostgreSQL: menyimpan bukti, mengubah status barang menjadi Menunggu Verifikasi, dan menulis LSN baru.",
      questionHeading: "Jawab Pertanyaan Verifikasi Pelapor",
      answerLabel: "Jawaban Anda",
      answerPlaceholder: "Tuliskan jawaban sesuai ciri asli barang",
      evidenceLabel: "Bukti Kepemilikan Tambahan",
      evidencePlaceholder:
        "Jelaskan kronologi kehilangan, isi barang, nomor seri, atau tanda khusus yang menguatkan kepemilikan Anda.",
      privacyHint:
        "Server membandingkan hash jawaban Anda dengan hash tersimpan, lalu hanya menampilkan status cocok atau belum cocok kepada verifikator.",
      submitLabel: "Kirim Klaim Kepemilikan",
      submittingLabel: "Mencatat Klaim...",
      cancelLabel: "Batal",
    },

    claimsQueue: {
      eyebrow: "VERIFIKASI SERAH TERIMA · PATCH /API/CLAIMS",
      title: "Antrean Verifikasi Klaim",
      subtitle:
        "Pelapor barang terkait atau Petugas Kampus meninjau kecocokan verifikasi lalu menyetujui atau menolak klaim dalam satu transaksi.",
      tabs: {
        all: "Semua",
        pending: "Menunggu",
        approved: "Disetujui",
        rejected: "Ditolak",
      },
      matchBadgeTrue: "Jawaban cocok dengan hash server",
      matchBadgeFalse: "Jawaban belum cocok dengan hash server",
      claimantLabel: "Pengklaim",
      evidenceLabel: "Bukti Kepemilikan",
      userAnswerLabel: "Jawaban Pengklaim",
      staffNoteLabel: "Catatan Verifikator (Opsional)",
      staffNotePlaceholder: "Contoh: KTM dicocokkan saat serah terima di pos keamanan FIK.",
      approveLabel: "Setujui Serah Terima",
      rejectLabel: "Tolak Klaim",
      processingLabel: "Memproses...",
      permissionHint:
        "Tombol persetujuan aktif bagi pelapor barang terkait atau akun dengan peran Petugas Kampus.",
      handoverSuccessBanner:
        "Serah terima selesai. Status barang berubah menjadi Dikembalikan dan audit WAL mencatat transaksi ini.",
    },

    auth: {
      modalTitle: "Masuk ke FindIt UPNVJT",
      modalSubtitle:
        "Katalog dan seluruh Lab Basis Data terbuka untuk publik. Anda perlu masuk saat membuat laporan, mengajukan klaim, atau memverifikasi serah terima.",
      demoSectionTitle: "Mode Demo Cepat (Presentasi Kelas & Pengembangan)",
      demoSectionNote:
        "Pakai akun demo bertanda tangan server agar seluruh alur OLTP hingga Lab Bab 4-13 bisa diuji tanpa menyiapkan OAuth eksternal.",
      demoStudentLabel: "Masuk sebagai Mahasiswa Demo",
      demoStudentHint: "Pelapor & pengklaim (FIK Informatika)",
      demoStaffLabel: "Masuk sebagai Petugas Kampus Demo",
      demoStaffHint: "Verifikator penuh Antrean Klaim",
      supabaseSectionTitle: "Supabase Auth (Akun Kampus)",
      emailLabel: "Email Kampus",
      emailPlaceholder: "npm@student.upnjatim.ac.id",
      passwordLabel: "Kata Sandi",
      passwordPlaceholder: "Masukkan kata sandi akun Supabase",
      signInEmailLabel: "Masuk dengan Email",
      signInGoogleLabel: "Masuk dengan Google (Supabase)",
      supabaseNotConfiguredNote:
        "Pengelola belum mengatur kredensial Supabase Auth klien di lingkungan ini. Pakai Mode Demo Cepat di atas.",
      profileTitle: "Kelengkapan Profil Kampus",
      profileSubtitle:
        "Server menyimpan data ini di tabel users PostgreSQL untuk koordinasi pengembalian barang.",
      fields: {
        nama: "Nama Lengkap",
        npmNim: "NPM / NIP",
        fakultas: "Fakultas / Unit",
        noWa: "Nomor WhatsApp (Opsional)",
      },
      saveProfileLabel: "Simpan Profil",
      logoutLabel: "Keluar",
    },
  },

  states: {
    empty: {
      catalog: {
        title: "Belum ada laporan barang tercatat",
        description:
          "Basis data belum memiliki entri laporan. Buat laporan pertama agar katalog dan modul Lab Basis Data terisi.",
        actionLabel: "Buat Laporan Pertama",
      },
      catalogFiltered: {
        title: "Tidak ada barang yang cocok dengan filter ini",
        description:
          "Longgarkan pilihan gedung, kategori, atau kata kunci pencarian, atau buat laporan baru jika barang Anda belum terdaftar.",
        actionLabel: "Atur Ulang Filter",
      },
      suggestedMatches: {
        title: "Belum ada pasangan laporan otomatis",
        description:
          "Sistem belum menemukan laporan berlawanan tipe dengan kategori dan gedung serupa. Periksa kembali nanti atau pantau di Katalog Barang.",
        actionLabel: "Jelajahi Semua Laporan",
      },
      claimsQueue: {
        title: "Antrean klaim pada filter ini kosong",
        description:
          "Belum ada pengajuan klaim yang memerlukan tinjauan. Pilih barang temuan di katalog untuk mencoba alur pengajuan klaim.",
        actionLabel: "Buka Katalog Barang",
      },
      walLogs: {
        title: "Belum ada entri WAL untuk filter ini",
        description:
          "Ubah filter jenis operasi atau buat laporan baru di Portal agar transaksi menulis LSN baru ke tabel item_logs.",
        actionLabel: "Tampilkan Semua Log WAL",
      },
      olapRows: {
        title: "Tabel fakta belum memiliki baris untuk irisan ini",
        description:
          "Jalankan Sinkronisasi ETL untuk menyalin data OLTP terbaru ke Star Schema atau longgarkan filter Slice dan Dice.",
        actionLabel: "Jalankan Sinkronisasi ETL",
      },
      xmlMatches: {
        title: "Ekspresi XPath tidak mengenai simpul barang",
        description:
          "Pilih salah satu preset XPath di sisi kanan atau periksa kembali huruf besar-kecil nilai atribut kategori dan status.",
        actionLabel: "Gunakan Preset XPath Default",
      },
    } as Record<string, EmptyStateCopy>,

    error: {
      network: {
        title: "Koneksi ke server FindIt terputus",
        description:
          "Periksa apakah server API lokal atau layanan Vercel aktif, lalu muat ulang permintaan.",
        retryLabel: "Coba Lagi",
      },
      unauthorized: {
        title: "Sesi masuk diperlukan",
        description:
          "Aksi ini mengubah data transaksi di PostgreSQL. Silakan masuk terlebih dahulu dengan akun kampus atau Demo Quick-Login.",
        retryLabel: "Buka Dialog Masuk",
      },
      forbidden: {
        title: "Anda tidak memiliki izin verifikasi pada klaim ini",
        description:
          "Hanya pelapor barang terkait atau Petugas Kampus yang boleh menyetujui maupun menolak klaim.",
        retryLabel: "Ganti ke Akun Petugas Demo",
      },
      notFound: {
        title: "Laporan barang tidak ditemukan",
        description:
          "Basis data tidak memuat barang dengan ID tersebut. Kembali ke katalog untuk memilih laporan aktif.",
        retryLabel: "Kembali ke Katalog",
      },
      validation: {
        title: "Periksa kembali isian formulir",
        description:
          "Beberapa kolom wajib masih kosong atau format isiannya belum cocok dengan aturan server.",
        retryLabel: "Tinjau Kolom",
      },
      server: {
        title: "Server gagal memproses permintaan",
        description:
          "Server menahan detail teknis internal demi keamanan. Ulangi permintaan beberapa saat lagi.",
        retryLabel: "Muat Ulang",
      },
      explain: {
        title: "Eksekusi EXPLAIN ANALYZE gagal",
        description:
          "Transaksi read-only gagal menyusun rencana query. Pastikan koneksi database aktif lalu jalankan ulang skenario.",
        retryLabel: "Jalankan Ulang EXPLAIN",
      },
      etl: {
        title: "Sinkronisasi ETL belum selesai",
        description:
          "Salinan data dari tabel OLTP ke Skema Bintang terhenti. Jalankan sinkronisasi sekali lagi.",
        retryLabel: "Ulangi Sinkronisasi ETL",
      },
    } as Record<string, ErrorBannerCopy>,

    loading: {
      catalog: "Memuat katalog barang kampus...",
      detail: "Mengambil detail barang, linimasa WAL, dan kecocokan otomatis...",
      submitReport: "Menyimpan laporan dan menulis catatan WAL...",
      submitClaim: "Mengirim klaim dan memverifikasi hash jawaban...",
      resolveClaim: "Memperbarui status klaim dalam satu transaksi...",
      walLogs: "Membaca urutan LSN dari tabel item_logs...",
      explain: "Menjalankan EXPLAIN (ANALYZE, BUFFERS) dalam transaksi read-only...",
      etl: "Menjalankan pipeline Extract, Transform, Load ke Star Schema...",
      olap: "Menghitung agregasi OLAP di PostgreSQL...",
      xml: "Membangun dokumen XML dan mengevaluasi ekspresi XPath...",
    },

    toast: {
      reportCreated: {
        title: "Laporan tersimpan ke PostgreSQL",
        description: "PostgreSQL meng-commit transaksi dan menulis nomor LSN baru di Lab Bab 4.",
      },
      claimSubmitted: {
        title: "Klaim kepemilikan terkirim",
        description: "Status barang berubah menjadi Menunggu Verifikasi sambil menunggu peninjauan.",
      },
      claimApproved: {
        title: "Serah terima disetujui",
        description: "Status barang berubah menjadi Dikembalikan. Audit WAL mencatat transaksi ini.",
      },
      claimRejected: {
        title: "Klaim ditolak",
        description: "Status barang kembali Terbuka agar pemilik asli tetap bisa mengajukan klaim.",
      },
      profileSaved: {
        title: "Profil kampus diperbarui",
        description: "Server telah menyimpan perubahan identitas Anda di tabel users.",
      },
      demoLoggedIn: {
        title: "Masuk dalam mode demo",
        description: "Anda kini bisa membuat laporan, mengajukan klaim, dan menguji verifikasi.",
      },
      loggedOut: {
        title: "Sesi berakhir",
        description: "Anda kembali ke mode baca publik untuk katalog dan laboratorium.",
      },
      etlSynced: {
        title: "Sinkronisasi ETL selesai",
        description: "Pipeline ETL memperbarui fact_lost_found dan dimensi lokasi dari data OLTP terkini.",
      },
      explainCompleted: {
        title: "Rencana eksekusi diperbarui",
        description: "Bandingkan waktu aktual, planner cost, dan shared buffer hits pada pohon query.",
      },
      xmlDownloaded: {
        title: "Berkas XML diunduh",
        description: "Laporan XML terstruktur dari data barang FindIt siap dibuka atau divalidasi.",
      },
      crashSimulated: {
        title: "Simulasi crash listrik aktif",
        description: "Isi memori buffer hilang. Lanjutkan ke fase Analysis, Redo, dan Undo untuk memulihkan tabel.",
      },
      recoveryCompleted: {
        title: "Pemulihan ARIES tuntas",
        description: "ARIES mempertahankan transaksi commit di disk dan membatalkan transaksi belum commit dengan CLR.",
      },
    } as Record<string, ToastMessageCopy>,
  },

  labs: {
    shared: {
      twoZoneHint: "Kanvas visual di kiri menampilkan keadaan DBMS; dek kontrol di kanan mengatur eksperimen.",
      liveDbBadge: "TERHUBUNG POSTGRESQL NYATA",
      memoryDbBadge: "MODE MEMORI LOKAL (DATA SINTETIS)",
      readOnlyGuarantee: "Transaksi READ ONLY ter-whitelist (aman pada Supabase Supavisor Pooler)",
    },

    bab4: {
      eyebrow: "LAB BAB 4 · RECOVERY & LOGGING · TIM 5",
      title: "Recovery Write-Ahead Logging (WAL) & Simulator ARIES",
      subtitle:
        "Periksa jejak transaksi nyata dari Portal FindIt pada tabel item_logs, lalu uji cara algoritma ARIES memulihkan database setelah listrik padam.",
      experimentGuide:
        "Langkah demo: buat satu laporan atau klaim di Portal, lalu tekan Muat Ulang Audit untuk melihat LSN baru muncul di urutan paling atas. Setelah itu pindah ke tab Simulator ARIES dan tekan Simulasi Crash.",
      tabs: {
        audit: "Audit Log Nyata (item_logs)",
        aries: "Simulator Crash ARIES",
      },
      auditControls: {
        filterOpLabel: "Jenis Operasi WAL",
        filterTxLabel: "Filter Transaction ID",
        allOps: "Semua Operasi",
        allTx: "Semua Transaksi",
        refreshLabel: "Muat Ulang Audit",
      },
      ariesControls: {
        runAll: "Jalankan Penuh",
        stepForward: "Langkah Berikutnya",
        simulateCrash: "Simulasi Crash",
        reset: "Reset Skenario",
      },
      ariesScenarioSummary:
        "Skenario melibatkan 3 transaksi klaim bersamaan: T1 berhasil COMMIT sebelum crash, T2 masih ACTIVE saat server mati mendadak, dan T3 sempat ABORT sebelum crash.",
      ariesPhases: [
        {
          id: "ANALYSIS",
          title: "Fase 1 · Analysis",
          shortGoal: "Memetakan transaksi aktif dan halaman kotor saat crash",
          explanation:
            "ARIES memindai log maju dari record CHECKPOINT terakhir untuk membangun ulang Transaction Table (menemukan T2 sebagai transaksi yang belum tuntas) dan Dirty Page Table beserta RecLSN terkecil.",
        },
        {
          id: "REDO",
          title: "Fase 2 · Redo (Repeating History)",
          shortGoal: "Mengembalikan isi buffer tepat seperti sebelum crash",
          explanation:
            "Engine memutar ulang semua operasi pembaruan sejak RecLSN terkecil di Dirty Page Table, termasuk milik T2 yang belum commit, agar kondisi halaman disk identik dengan titik sesaat sebelum mati listrik.",
        },
        {
          id: "UNDO",
          title: "Fase 3 · Undo",
          shortGoal: "Membatalkan transaksi yang belum commit",
          explanation:
            "ARIES memindai log mundur khusus untuk transaksi berstatus loser (T2), mengembalikan nilai status barang ke kondisi sebelum transaksi dimulai agar atomisitas ACID terjaga.",
        },
        {
          id: "CLR",
          title: "Compensation Log Record (CLR)",
          shortGoal: "Mencegah pengulangan undo saat crash berulang",
          explanation:
            "Setiap langkah pembatalan pada fase Undo menulis record CLR dengan penunjuk UndoNextLSN. Jika server kembali padam di tengah pemulihan, proses undo langsung melompati langkah yang sudah dibatalkan.",
        },
      ] as readonly AriesPhaseCopy[],
      panels: {
        txTable: "Transaction Table",
        dirtyPageTable: "Dirty Page Table (DPT)",
        bufferVsDisk: "Perbandingan Buffer Pool vs Disk",
        walTimeline: "Urutan Record WAL (LSN)",
      },
    },

    bab57: {
      eyebrow: "LAB BAB 5-7 · STORAGE, INDEXING & QUERY OPTIMIZER · TIM 6-7",
      title: "Live EXPLAIN ANALYZE, Query Tree, B+ Tree & Cost Model",
      subtitle:
        "Uji langsung rencana eksekusi PostgreSQL pada skema FindIt dan bandingkan biaya I/O antara Index Scan dan Sequential Scan.",
      experimentGuide:
        "Langkah demo: pilih skenario Filter Katalog Terindeks, jalankan dalam mode Dengan Index, lalu aktifkan Paksa Sequential Scan untuk membandingkan actual time, total cost, dan jumlah shared buffer hits.",
      tabs: {
        explain: "Live EXPLAIN & Query Tree",
        indexSim: "Simulator B+ Tree & Bitmap",
        joinCost: "Kalkulator Biaya Join & pg_stats",
      },
      scenarios: [
        {
          id: "catalog_filter",
          title: "Filter Katalog (Composite B-Tree)",
          indexUsed: "idx_items_tipe_status_kategori",
          summary: "Menyaring tabel items berdasarkan tipe, status, dan kategori sekaligus.",
          experimentHint:
            "Memperlihatkan selektivitas Composite B-Tree terhadap pemindaian penuh seluruh tabel.",
        },
        {
          id: "location_timeline",
          title: "Linimasa Gedung (B-Tree + Sort DESC)",
          indexUsed: "idx_items_location_waktu_desc",
          summary: "Mengambil laporan pada satu gedung terurut dari waktu kejadian paling baru.",
          experimentHint:
            "B-Tree berurutan menghilangkan langkah Sort terpisah saat indeks aktif.",
        },
        {
          id: "items_claims_join",
          title: "Join Transaksi (items ⋈ claims ⋈ locations)",
          indexUsed: "idx_claims_item_status + PK Index",
          summary: "Menggabungkan tiga tabel operasional untuk melihat klaim per gedung.",
          experimentHint:
            "Menampilkan pilihan algoritma Hash Join atau Nested Loop oleh optimizer PostgreSQL.",
        },
        {
          id: "jsonb_attribute",
          title: "Pencarian Atribut JSONB (GIN Index)",
          indexUsed: "idx_items_atribut_khusus_gin",
          summary: "Mencocokkan operator containment @> pada kolom semi-terstruktur atribut_khusus.",
          experimentHint:
            "Menunjukkan Bitmap Index Scan dari GIN Index saat mencari warna atau merek di JSONB.",
        },
      ] as readonly ExplainScenarioCopy[],
      controls: {
        scenarioLabel: "Skenario Query Ter-whitelist",
        modeWithIndex: "Dengan Index PostgreSQL",
        modeForceSeq: "Paksa Sequential Scan (enable_indexscan = off)",
        runExplain: "Jalankan EXPLAIN ANALYZE",
        runningExplain: "Menjalankan EXPLAIN...",
        compareSideBySide: "Bandingkan Index vs Seq Scan",
      },
      concepts: {
        indexVsSeq:
          "Sequential Scan membaca seluruh halaman tabel dari awal hingga akhir, cocok untuk tabel kecil atau query yang mengambil mayoritas baris. Index Scan dan Bitmap Heap Scan menelusuri pohon B-Tree atau GIN agar PostgreSQL hanya membaca blok halaman yang relevan.",
        costFormula:
          "Optimizer PostgreSQL menghitung biaya berdasarkan jumlah bacaan halaman disk (b_r), pemrosesan tuple CPU, dan selektivitas kolom dari pg_stats (V(A, r)).",
        btreeExplanation:
          "B+ Tree menyimpan penunjuk data pada node daun yang saling tertaut sehingga pencarian tepat maupun rentang nilai selesai dalam O(log n) bacaan halaman.",
        bitmapExplanation:
          "Bitmap Index mengubah setiap nilai kategori dan status menjadi vektor bit 0/1. CPU mengeksekusi operasi AND atau OR antar kondisi sebelum PostgreSQL membaca blok baris yang cocok.",
        joinExplanation:
          "Kalkulator ini membandingkan estimasi transfer blok I/O antara Nested Loop Join (b_r + n_r * b_s atau block nested loop), Sort-Merge Join, dan Hash Join memakai jumlah blok aktual tabel FindIt dan kapasitas buffer M.",
      },
    },

    bab13: {
      eyebrow: "LAB BAB 13 · DATA WAREHOUSE, STAR SCHEMA & OLAP · TIM 8",
      title: "Star Schema, ETL Pipeline & OLAP Cube Explorer",
      subtitle:
        "Tarik data operasional terbaru ke Skema Bintang FindIt lalu analisis pola kehilangan lintas gedung, semester, dan kategori memakai ROLLUP, CUBE, dan GROUPING SETS.",
      experimentGuide:
        "Langkah demo: tekan Jalankan Sinkronisasi ETL untuk memuat laporan baru dari OLTP ke fact_lost_found, lalu uji perubahan agregasi lewat Roll-up, Drill-down, Slice, Dice, dan mode CUBE.",
      etl: {
        buttonLabel: "Jalankan Sinkronisasi ETL",
        runningLabel: "Menyinkronkan ETL...",
        scdDemoButton: "Simulasikan Pembaruan SCD Type 2",
        extractNote: "Extract: membaca entri terbaru dari tabel items, claims, dan locations.",
        transformNote:
          "Transform: memetakan tanggal ke semester akademik, menghitung durasi kembali dalam jam, dan mendeteksi perubahan zona untuk SCD Type 2.",
        loadNote: "Load: memperbarui dim_waktu, dim_lokasi, dim_kategori, dan fact_lost_found.",
        scd2Explanation:
          "Slowly Changing Dimension (SCD) Type 2 pada dim_lokasi menutup baris versi lama (is_current = false) dan menambahkan versi baru saat nama atau zona gedung berubah, sehingga fakta historis tetap menunjuk ke struktur zona pada waktunya.",
      },
      operations: [
        {
          id: "rollup",
          label: "Roll-up Lokasi",
          description: "Menaikkan granularitas dari 9 gedung spesifik menjadi ringkasan per zona fakultas.",
        },
        {
          id: "drilldown",
          label: "Drill-down Waktu",
          description: "Memecah agregasi semester akademik menjadi rincian per bulan.",
        },
        {
          id: "slice",
          label: "Slice Tipe Laporan",
          description: "Memotong kubus OLAP pada satu nilai dimensi tipe: Semua, Hilang, atau Temuan.",
        },
        {
          id: "dice",
          label: "Dice Multi-Dimensi",
          description: "Menyaring kombinasi kategori barang dan tipe laporan sekaligus.",
        },
      ] as readonly OlapOperationCopy[],
      clauses: [
        {
          id: "ROLLUP",
          label: "GROUP BY ROLLUP",
          description:
            "Menghasilkan subtotal hierarkis dari dimensi paling rinci hingga grand total.",
        },
        {
          id: "CUBE",
          label: "GROUP BY CUBE",
          description:
            "Menghasilkan seluruh kombinasi subtotal lintas dimensi lokasi, waktu, dan kategori.",
        },
        {
          id: "GROUPING_SETS",
          label: "GROUPING SETS",
          description:
            "Memilih himpunan subtotal tertentu (per lokasi, per kategori, dan grand total) tanpa menghitung kombinasi penuh.",
        },
      ] as readonly OlapClauseCopy[],
      tableHeaders: {
        lokasi: "Dimensi Lokasi",
        waktu: "Dimensi Waktu",
        kategori: "Kategori",
        jumlahKasus: "Kasus",
        dikembalikan: "Kembali",
        tingkatKembali: "Rasio Kembali",
        rataDurasi: "Rata Durasi (Jam)",
        subtotalTag: "SUBTOTAL",
        grandTotalTag: "GRAND TOTAL",
      },
    },

    bab812: {
      eyebrow: "LAB BAB 8-12 · DISTRIBUSI, NOSQL & OODB/XML · TIM 9-10",
      title: "Fragmentasi Fakultas, Polyglot NoSQL & XPath XML",
      subtitle:
        "Seluruh simulasi dan transformasi di halaman ini membaca dataset FindIt langsung dari PostgreSQL.",
      experimentGuide:
        "Langkah demo: buka tab Bab 8-9 untuk menjalankan protokol 2PC lintas gedung, pindah ke Bab 10-11 untuk melihat 4 representasi Polyglot & Consistent Hashing, lalu uji filter XPath dan unduh berkas XML pada tab Bab 12.",
      tabs: {
        distribution: "Bab 8-9 · Distribusi & Paralel",
        nosql: "Bab 10-11 · Polyglot NoSQL & Big Data",
        oodbXml: "Bab 12 · Pewarisan OODB & XML/XPath",
      },
      distribution: {
        fragmentHeading: "Fragmentasi Horizontal Berdasarkan Zona Fakultas",
        fragmentExplanation:
          "Skema distribusi mempartisi baris tabel items secara horizontal ke shard kampus (FIK, Teknik, Ekonomi & Bisnis, Sosial, Zona Pusat) agar query lokal gedung lebih cepat.",
        quorumHeading: "Kalkulator Quorum Replikasi (N, R, W)",
        quorumExplanation:
          "Konsistensi baca-tulis terjaga jika R + W > N (setiap pembacaan bertemu salinan tulis terbaru) dan W > N / 2 (mencegah konflik tulis bersamaan).",
        amdahlHeading: "Hukum Amdahl (Speedup Paralel)",
        amdahlExplanation:
          "Fraksi pekerjaan serial s membatasi percepatan maksimum query paralel lewat rumus Speedup = 1 / (s + (1 - s) / P).",
        twoPcHeading: "Simulator Two-Phase Commit (2PC) Klaim Lintas Gedung",
        twoPcExplanation:
          "Koordinator mengirim pesan PREPARE ke shard asal barang dan shard verifikator. Transaksi berlanjut ke COMMIT hanya jika seluruh partisipan membalas VOTE_COMMIT; satu VOTE_ABORT memicu GLOBAL_ABORT.",
        twoPcActions: {
          runCommit: "Jalankan 2PC (Semua Vote Commit)",
          runAbort: "Simulasikan Node Gagal (Vote Abort)",
          reset: "Reset Protokol",
        },
      },
      nosql: {
        polyglotHeading: "Satu Dataset FindIt dalam Empat Model Data",
        kvExplanation:
          "Key-Value (Redis): menyimpan ringkasan barang aktif dengan TTL untuk akses cepat lewat kunci item:<id>.",
        docExplanation:
          "Dokumen (MongoDB): menyimpan barang beserta objek atribut_khusus dan daftar klaim tertanam dalam satu dokumen JSON tanpa join.",
        graphExplanation:
          "Graph (Neo4j/Cypher): memodelkan mahasiswa, barang, dan gedung sebagai simpul (node) dengan relasi MELAPORKAN, DITEMUKAN_DI, dan MENGKLAIM.",
        hashingHeading: "Cincin Consistent Hashing",
        hashingExplanation:
          "Algoritma ini menempatkan node server dan kunci barang pada ruang hash melingkar 0-359 derajat. Saat satu node ditambah atau gagal, hanya kunci pada busur tetangganya yang berpindah.",
        mapReduceHeading: "Simulasi MapReduce Agregasi Laporan",
        mapReduceExplanation:
          "Tahap Map memetakan tiap barang menjadi pasangan (lokasi_atau_kategori, 1), tahap Shuffle mengelompokkan kunci identik, dan tahap Reduce menjumlahkan total kasus per kelompok.",
      },
      oodbXml: {
        inheritanceHeading: "Pewarisan Kategori Barang (Konsep ORDBMS INHERITS)",
        inheritanceExplanation:
          "Kelas induk Item mewariskan atribut dasar (nama, lokasi, status) ke subkelas Elektronik, Dokumen/KTM, Kunci, Dompet/Tas, Aksesoris, dan Buku/ATK dengan atribut khusus di kolom JSONB.",
        xmlHeading: "Generator XML & Evaluator XPath Langsung",
        xmlExplanation:
          "Server mengubah daftar barang menjadi dokumen XML terstruktur. Pilih preset atau ketik ekspresi XPath untuk menyaring simpul barang di halaman ini.",
        xpathLabel: "Ekspresi XPath",
        runXpathLabel: "Evaluasi XPath",
        downloadXmlLabel: "Unduh Laporan .xml",
        presets: [
          {
            label: "Semua barang Elektronik",
            expr: "//item[kategori='Elektronik']",
          },
          {
            label: "Temuan di Gedung FIK",
            expr: "//item[@tipe='TEMUAN' and lokasi='FIK-01']",
          },
          {
            label: "Barang berstatus Hilang & Terbuka",
            expr: "//item[@tipe='HILANG' and @status='OPEN']",
          },
          {
            label: "Seluruh barang sudah Dikembalikan",
            expr: "//item[@status='RETURNED']",
          },
        ],
      },
    },
  },
} as const;

export type AppCopy = typeof COPY;
