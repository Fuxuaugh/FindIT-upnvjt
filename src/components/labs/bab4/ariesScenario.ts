import type { WalOpType } from "../../../../shared/types";

export type AriesStage = "NORMAL" | "CRASH" | "ANALYSIS" | "REDO" | "UNDO" | "RECOVERED";

export interface AriesWalRecord {
  lsn: number;
  txId: string;
  opType: WalOpType;
  pageId: string | null;
  itemLabel: string;
  detail: string;
  prevLsn: number | null;
  undoNextLsn?: number | null;
  tag?: "checkpoint" | "redo-applied" | "redo-skipped" | "undo-target" | "clr-new";
}

export interface AriesTxEntry {
  txId: string;
  actor: string;
  status: "ACTIVE" | "COMMIT" | "ABORTED";
  lastLsn: number;
  undoNextLsn: number | null;
  note: string;
}

export interface AriesDptEntry {
  pageId: string;
  itemLabel: string;
  recLsn: number;
  dirtyInBuffer: boolean;
}

export interface AriesPageState {
  pageId: string;
  itemLabel: string;
  bufferStatus: string | null; // null = RAM kosong (crash)
  bufferPageLsn: number | null;
  bufferDirty: boolean;
  diskStatus: string;
  diskPageLsn: number;
  consistency: "synced" | "dirty-buffer" | "uncommitted-disk" | "lost-commit" | "recovered";
}

export interface AriesStepSnapshot {
  stepIndex: number;
  stage: AriesStage;
  phaseKey: "ANALYSIS" | "REDO" | "UNDO" | "CLR" | null;
  title: string;
  shortLabel: string;
  narrative: string;
  engineFormula: string;
  scanDirection: "forward" | "backward" | "none";
  activeLsns: number[];
  walTape: AriesWalRecord[];
  txTable: AriesTxEntry[];
  dirtyPageTable: AriesDptEntry[];
  pages: AriesPageState[];
  bufferOnline: boolean;
}

const BASE_WAL: AriesWalRecord[] = [
  {
    lsn: 2001,
    txId: "T1",
    opType: "BEGIN",
    pageId: null,
    itemLabel: "items#1 · Charger FIK",
    detail: "Mulai transaksi serah terima klaim #1",
    prevLsn: null,
  },
  {
    lsn: 2002,
    txId: "T1",
    opType: "UPDATE",
    pageId: "P1",
    itemLabel: "items#1 · Charger FIK",
    detail: "status: OPEN -> CLAIMED",
    prevLsn: 2001,
  },
  {
    lsn: 2003,
    txId: "SYS",
    opType: "CHECKPOINT",
    pageId: null,
    itemLabel: "Fuzzy Checkpoint",
    detail: "Active={T1}, DPT={P1: recLSN=2002}",
    prevLsn: null,
    tag: "checkpoint",
  },
];

const STEP1_WAL: AriesWalRecord[] = [
  ...BASE_WAL,
  {
    lsn: 2004,
    txId: "T2",
    opType: "BEGIN",
    pageId: null,
    itemLabel: "items#2 · Tumbler GKB",
    detail: "Mulai klaim paralel pada barang #2",
    prevLsn: null,
  },
  {
    lsn: 2005,
    txId: "T2",
    opType: "UPDATE",
    pageId: "P2",
    itemLabel: "items#2 · Tumbler GKB",
    detail: "status: OPEN -> CLAIMED (STEAL flushed to Disk)",
    prevLsn: 2004,
  },
  {
    lsn: 2006,
    txId: "T3",
    opType: "BEGIN",
    pageId: null,
    itemLabel: "items#3 · Kunci FT",
    detail: "Mulai klaim yang akan gagal validasi",
    prevLsn: null,
  },
  {
    lsn: 2007,
    txId: "T3",
    opType: "UPDATE",
    pageId: "P3",
    itemLabel: "items#3 · Kunci FT",
    detail: "status: OPEN -> CLAIMED",
    prevLsn: 2006,
  },
];

const STEP2_WAL: AriesWalRecord[] = [
  ...STEP1_WAL,
  {
    lsn: 2008,
    txId: "T1",
    opType: "UPDATE",
    pageId: "P1",
    itemLabel: "items#1 · Charger FIK",
    detail: "status: CLAIMED -> RETURNED",
    prevLsn: 2002,
  },
  {
    lsn: 2009,
    txId: "T1",
    opType: "COMMIT",
    pageId: null,
    itemLabel: "items#1 · Charger FIK",
    detail: "T1 COMMIT (NO-FORCE: P1 masih di Buffer)",
    prevLsn: 2008,
  },
  {
    lsn: 2010,
    txId: "T3",
    opType: "CLR",
    pageId: "P3",
    itemLabel: "items#3 · Kunci FT",
    detail: "Undo LSN 2007: CLAIMED -> OPEN",
    prevLsn: 2007,
    undoNextLsn: 2006,
  },
  {
    lsn: 2011,
    txId: "T3",
    opType: "ABORT",
    pageId: null,
    itemLabel: "items#3 · Kunci FT",
    detail: "T3 ABORT (verifikasi rahasia tidak cocok)",
    prevLsn: 2010,
  },
  {
    lsn: 2012,
    txId: "T2",
    opType: "UPDATE",
    pageId: "P2",
    itemLabel: "items#2 · Tumbler GKB",
    detail: "status: CLAIMED -> MATCHED (belum commit)",
    prevLsn: 2005,
  },
];

export const ARIES_CRASH_STEP_INDEX = 3;

export const ARIES_STEPS: readonly AriesStepSnapshot[] = [
  {
    stepIndex: 0,
    stage: "NORMAL",
    phaseKey: null,
    title: "Operasi Normal & Fuzzy Checkpoint",
    shortLabel: "0 · Checkpoint",
    narrative:
      "Transaksi T1 memperbarui status Charger FIK (P1) di Buffer Pool. Sistem menulis Fuzzy Checkpoint pada LSN 2003 yang mencatat T1 aktif dan P1 kotor (recLSN 2002).",
    engineFormula: "CHECKPOINT @ LSN 2003 | ActiveTx = {T1} | DPT = {P1 -> 2002}",
    scanDirection: "forward",
    activeLsns: [2002, 2003],
    walTape: BASE_WAL,
    txTable: [
      {
        txId: "T1",
        actor: "Klaim Charger #1",
        status: "ACTIVE",
        lastLsn: 2002,
        undoNextLsn: 2002,
        note: "Tercatat pada Checkpoint LSN 2003",
      },
    ],
    dirtyPageTable: [
      {
        pageId: "P1",
        itemLabel: "items#1 · Charger FIK",
        recLsn: 2002,
        dirtyInBuffer: true,
      },
    ],
    pages: [
      {
        pageId: "P1",
        itemLabel: "items#1 · Charger FIK",
        bufferStatus: "CLAIMED",
        bufferPageLsn: 2002,
        bufferDirty: true,
        diskStatus: "OPEN",
        diskPageLsn: 1990,
        consistency: "dirty-buffer",
      },
      {
        pageId: "P2",
        itemLabel: "items#2 · Tumbler GKB",
        bufferStatus: "OPEN",
        bufferPageLsn: 1992,
        bufferDirty: false,
        diskStatus: "OPEN",
        diskPageLsn: 1992,
        consistency: "synced",
      },
      {
        pageId: "P3",
        itemLabel: "items#3 · Kunci FT",
        bufferStatus: "OPEN",
        bufferPageLsn: 1995,
        bufferDirty: false,
        diskStatus: "OPEN",
        diskPageLsn: 1995,
        consistency: "synced",
      },
    ],
    bufferOnline: true,
  },
  {
    stepIndex: 1,
    stage: "NORMAL",
    phaseKey: null,
    title: "Transaksi Paralel T2 & T3 + Kebijakan STEAL",
    shortLabel: "1 · STEAL P2",
    narrative:
      "T2 (Tumbler GKB) dan T3 (Kunci FT) mulai berjalan bersamaan. Karena tekanan memori Buffer Pool, halaman kotor P2 milik T2 yang BELUM commit dipaksa turun ke Disk (kebijakan STEAL).",
    engineFormula: "STEAL(P2): Disk.P2.pageLSN <- 2005 (status='CLAIMED', T2 belum COMMIT)",
    scanDirection: "forward",
    activeLsns: [2004, 2005, 2006, 2007],
    walTape: STEP1_WAL,
    txTable: [
      {
        txId: "T1",
        actor: "Klaim Charger #1",
        status: "ACTIVE",
        lastLsn: 2002,
        undoNextLsn: 2002,
        note: "Menunggu persetujuan petugas",
      },
      {
        txId: "T2",
        actor: "Klaim Tumbler #2",
        status: "ACTIVE",
        lastLsn: 2005,
        undoNextLsn: 2005,
        note: "P2 sudah ter-flush ke Disk (STEAL)",
      },
      {
        txId: "T3",
        actor: "Klaim Kunci #3",
        status: "ACTIVE",
        lastLsn: 2007,
        undoNextLsn: 2007,
        note: "Sedang verifikasi jawaban rahasia",
      },
    ],
    dirtyPageTable: [
      {
        pageId: "P1",
        itemLabel: "items#1 · Charger FIK",
        recLsn: 2002,
        dirtyInBuffer: true,
      },
      {
        pageId: "P2",
        itemLabel: "items#2 · Tumbler GKB",
        recLsn: 2005,
        dirtyInBuffer: false,
      },
      {
        pageId: "P3",
        itemLabel: "items#3 · Kunci FT",
        recLsn: 2007,
        dirtyInBuffer: true,
      },
    ],
    pages: [
      {
        pageId: "P1",
        itemLabel: "items#1 · Charger FIK",
        bufferStatus: "CLAIMED",
        bufferPageLsn: 2002,
        bufferDirty: true,
        diskStatus: "OPEN",
        diskPageLsn: 1990,
        consistency: "dirty-buffer",
      },
      {
        pageId: "P2",
        itemLabel: "items#2 · Tumbler GKB",
        bufferStatus: "CLAIMED",
        bufferPageLsn: 2005,
        bufferDirty: false,
        diskStatus: "CLAIMED",
        diskPageLsn: 2005,
        consistency: "uncommitted-disk",
      },
      {
        pageId: "P3",
        itemLabel: "items#3 · Kunci FT",
        bufferStatus: "CLAIMED",
        bufferPageLsn: 2007,
        bufferDirty: true,
        diskStatus: "OPEN",
        diskPageLsn: 1995,
        consistency: "dirty-buffer",
      },
    ],
    bufferOnline: true,
  },
  {
    stepIndex: 2,
    stage: "NORMAL",
    phaseKey: null,
    title: "T1 Commit (NO-FORCE), T3 Abort, T2 Masih Aktif",
    shortLabel: "2 · Pra-Crash",
    narrative:
      "T1 menuntaskan serah terima dan COMMIT (LSN 2009), namun P1 masih di Buffer (NO-FORCE). T3 gagal verifikasi lalu menulis CLR (LSN 2010) & ABORT (LSN 2011). T2 memperbarui P2 lagi (LSN 2012) dan masih ACTIVE.",
    engineFormula: "T1=COMMIT (P1 belum di Disk) | T3=ABORT | T2=ACTIVE (Loser kandidat)",
    scanDirection: "forward",
    activeLsns: [2008, 2009, 2010, 2011, 2012],
    walTape: STEP2_WAL,
    txTable: [
      {
        txId: "T1",
        actor: "Klaim Charger #1",
        status: "COMMIT",
        lastLsn: 2009,
        undoNextLsn: null,
        note: "Committed; WAL sudah di disk, P1 masih di RAM",
      },
      {
        txId: "T2",
        actor: "Klaim Tumbler #2",
        status: "ACTIVE",
        lastLsn: 2012,
        undoNextLsn: 2012,
        note: "Masih berjalan tanpa COMMIT",
      },
      {
        txId: "T3",
        actor: "Klaim Kunci #3",
        status: "ABORTED",
        lastLsn: 2011,
        undoNextLsn: null,
        note: "Sudah dibatalkan rapi dengan CLR LSN 2010",
      },
    ],
    dirtyPageTable: [
      {
        pageId: "P1",
        itemLabel: "items#1 · Charger FIK",
        recLsn: 2002,
        dirtyInBuffer: true,
      },
      {
        pageId: "P2",
        itemLabel: "items#2 · Tumbler GKB",
        recLsn: 2005,
        dirtyInBuffer: true,
      },
    ],
    pages: [
      {
        pageId: "P1",
        itemLabel: "items#1 · Charger FIK",
        bufferStatus: "RETURNED",
        bufferPageLsn: 2008,
        bufferDirty: true,
        diskStatus: "OPEN",
        diskPageLsn: 1990,
        consistency: "dirty-buffer",
      },
      {
        pageId: "P2",
        itemLabel: "items#2 · Tumbler GKB",
        bufferStatus: "MATCHED",
        bufferPageLsn: 2012,
        bufferDirty: true,
        diskStatus: "CLAIMED",
        diskPageLsn: 2005,
        consistency: "uncommitted-disk",
      },
      {
        pageId: "P3",
        itemLabel: "items#3 · Kunci FT",
        bufferStatus: "OPEN",
        bufferPageLsn: 2010,
        bufferDirty: false,
        diskStatus: "OPEN",
        diskPageLsn: 2010,
        consistency: "synced",
      },
    ],
    bufferOnline: true,
  },
  {
    stepIndex: 3,
    stage: "CRASH",
    phaseKey: null,
    title: "Listrik Padam — Memori Buffer Hilang Seketika",
    shortLabel: "3 · Crash",
    narrative:
      "Server mati mendadak. Seluruh Buffer Pool, Transaction Table, dan Dirty Page Table di RAM lenyap. Disk tidak konsisten: P1 kehilangan status RETURNED milik T1 (Durability rusak), sementara P2 menyimpan status CLAIMED milik T2 yang belum commit (Atomicity rusak). Hanya WAL di storage permanen yang selamat.",
    engineFormula: "POWER LOSS -> RAM = EMPTY | Disk.P1=OPEN (hilang commit!) | Disk.P2=CLAIMED (kotor!)",
    scanDirection: "none",
    activeLsns: [],
    walTape: STEP2_WAL,
    txTable: [],
    dirtyPageTable: [],
    pages: [
      {
        pageId: "P1",
        itemLabel: "items#1 · Charger FIK",
        bufferStatus: null,
        bufferPageLsn: null,
        bufferDirty: false,
        diskStatus: "OPEN",
        diskPageLsn: 1990,
        consistency: "lost-commit",
      },
      {
        pageId: "P2",
        itemLabel: "items#2 · Tumbler GKB",
        bufferStatus: null,
        bufferPageLsn: null,
        bufferDirty: false,
        diskStatus: "CLAIMED",
        diskPageLsn: 2005,
        consistency: "uncommitted-disk",
      },
      {
        pageId: "P3",
        itemLabel: "items#3 · Kunci FT",
        bufferStatus: null,
        bufferPageLsn: null,
        bufferDirty: false,
        diskStatus: "OPEN",
        diskPageLsn: 2010,
        consistency: "synced",
      },
    ],
    bufferOnline: false,
  },
  {
    stepIndex: 4,
    stage: "ANALYSIS",
    phaseKey: "ANALYSIS",
    title: "Fase 1 · Analysis (Pindai Maju dari Checkpoint)",
    shortLabel: "4 · Analysis",
    narrative:
      "Saat PostgreSQL menyala kembali, ARIES memindai WAL maju dari CHECKPOINT LSN 2003 hingga akhir log (LSN 2012). T1 (COMMIT) dan T3 (ABORT) ditandai selesai, sedangkan T2 teridentifikasi sebagai transaksi Loser (lastLSN=2012). RecLSN terkecil di DPT adalah 2002.",
    engineFormula: "Analysis(LSN 2003 -> 2012) => LoserTx = {T2} | min(RecLSN) = 2002",
    scanDirection: "forward",
    activeLsns: [2003, 2004, 2005, 2008, 2009, 2011, 2012],
    walTape: STEP2_WAL,
    txTable: [
      {
        txId: "T1",
        actor: "Klaim Charger #1",
        status: "COMMIT",
        lastLsn: 2009,
        undoNextLsn: null,
        note: "Winner — tidak masuk daftar Undo",
      },
      {
        txId: "T2",
        actor: "Klaim Tumbler #2",
        status: "ACTIVE",
        lastLsn: 2012,
        undoNextLsn: 2012,
        note: "Loser — wajib di-Undo pada Fase 3",
      },
      {
        txId: "T3",
        actor: "Klaim Kunci #3",
        status: "ABORTED",
        lastLsn: 2011,
        undoNextLsn: null,
        note: "Selesai di-abort sebelum crash",
      },
    ],
    dirtyPageTable: [
      {
        pageId: "P1",
        itemLabel: "items#1 · Charger FIK",
        recLsn: 2002,
        dirtyInBuffer: true,
      },
      {
        pageId: "P2",
        itemLabel: "items#2 · Tumbler GKB",
        recLsn: 2005,
        dirtyInBuffer: true,
      },
    ],
    pages: [
      {
        pageId: "P1",
        itemLabel: "items#1 · Charger FIK",
        bufferStatus: "OPEN",
        bufferPageLsn: 1990,
        bufferDirty: false,
        diskStatus: "OPEN",
        diskPageLsn: 1990,
        consistency: "lost-commit",
      },
      {
        pageId: "P2",
        itemLabel: "items#2 · Tumbler GKB",
        bufferStatus: "CLAIMED",
        bufferPageLsn: 2005,
        bufferDirty: false,
        diskStatus: "CLAIMED",
        diskPageLsn: 2005,
        consistency: "uncommitted-disk",
      },
      {
        pageId: "P3",
        itemLabel: "items#3 · Kunci FT",
        bufferStatus: "OPEN",
        bufferPageLsn: 2010,
        bufferDirty: false,
        diskStatus: "OPEN",
        diskPageLsn: 2010,
        consistency: "synced",
      },
    ],
    bufferOnline: true,
  },
  {
    stepIndex: 5,
    stage: "REDO",
    phaseKey: "REDO",
    title: "Fase 2 · Redo (Repeating History dari LSN 2002)",
    shortLabel: "5 · Redo",
    narrative:
      "ARIES memutar ulang semua pembaruan mulai min(RecLSN)=2002 bila pageLSN < LSN. P1 diperbarui ulang lewat LSN 2002 & 2008 menjadi RETURNED (T1 selamat!). LSN 2005 & 2010 dilewati karena pageLSN Disk sudah >= LSN. LSN 2012 (T2) turut diputar ulang untuk mengembalikan sejarah persis sebelum crash.",
    engineFormula: "Redo(2002 -> 2012): Apply {2002, 2008, 2012} | Skip {2005, 2007, 2010}",
    scanDirection: "forward",
    activeLsns: [2002, 2008, 2012],
    walTape: STEP2_WAL.map((entry) => {
      if (entry.lsn === 2002 || entry.lsn === 2008 || entry.lsn === 2012) {
        return { ...entry, tag: "redo-applied" };
      }
      if (entry.lsn === 2005 || entry.lsn === 2007 || entry.lsn === 2010) {
        return { ...entry, tag: "redo-skipped" };
      }
      return entry;
    }),
    txTable: [
      {
        txId: "T2",
        actor: "Klaim Tumbler #2",
        status: "ACTIVE",
        lastLsn: 2012,
        undoNextLsn: 2012,
        note: "Menunggu pembatalan mundur pada Fase Undo",
      },
    ],
    dirtyPageTable: [
      {
        pageId: "P1",
        itemLabel: "items#1 · Charger FIK",
        recLsn: 2002,
        dirtyInBuffer: true,
      },
      {
        pageId: "P2",
        itemLabel: "items#2 · Tumbler GKB",
        recLsn: 2005,
        dirtyInBuffer: true,
      },
    ],
    pages: [
      {
        pageId: "P1",
        itemLabel: "items#1 · Charger FIK",
        bufferStatus: "RETURNED",
        bufferPageLsn: 2008,
        bufferDirty: true,
        diskStatus: "RETURNED",
        diskPageLsn: 2008,
        consistency: "recovered",
      },
      {
        pageId: "P2",
        itemLabel: "items#2 · Tumbler GKB",
        bufferStatus: "MATCHED",
        bufferPageLsn: 2012,
        bufferDirty: true,
        diskStatus: "MATCHED",
        diskPageLsn: 2012,
        consistency: "uncommitted-disk",
      },
      {
        pageId: "P3",
        itemLabel: "items#3 · Kunci FT",
        bufferStatus: "OPEN",
        bufferPageLsn: 2010,
        bufferDirty: false,
        diskStatus: "OPEN",
        diskPageLsn: 2010,
        consistency: "synced",
      },
    ],
    bufferOnline: true,
  },
  {
    stepIndex: 6,
    stage: "UNDO",
    phaseKey: "CLR",
    title: "Fase 3 · Undo Langkah 1 & Tulis CLR LSN 2013",
    shortLabel: "6 · Undo + CLR",
    narrative:
      "ARIES bergerak mundur pada Loser T2 mulai LSN 2012. Perubahan P2 (CLAIMED -> MATCHED) dibatalkan kembali ke CLAIMED dan dicatat sebagai Compensation Log Record (CLR LSN 2013) dengan undoNextLSN = 2005 agar tahan crash berulang.",
    engineFormula: "Undo(LSN 2012) -> Write CLR LSN 2013 [P2: MATCHED -> CLAIMED, undoNextLSN=2005]",
    scanDirection: "backward",
    activeLsns: [2012, 2013],
    walTape: [
      ...STEP2_WAL.map((e) => (e.lsn === 2012 ? { ...e, tag: "undo-target" as const } : e)),
      {
        lsn: 2013,
        txId: "T2",
        opType: "CLR",
        pageId: "P2",
        itemLabel: "items#2 · Tumbler GKB",
        detail: "Undo LSN 2012: MATCHED -> CLAIMED",
        prevLsn: 2012,
        undoNextLsn: 2005,
        tag: "clr-new",
      },
    ],
    txTable: [
      {
        txId: "T2",
        actor: "Klaim Tumbler #2",
        status: "ACTIVE",
        lastLsn: 2013,
        undoNextLsn: 2005,
        note: "Melanjutkan Undo mundur ke LSN 2005",
      },
    ],
    dirtyPageTable: [
      {
        pageId: "P2",
        itemLabel: "items#2 · Tumbler GKB",
        recLsn: 2005,
        dirtyInBuffer: true,
      },
    ],
    pages: [
      {
        pageId: "P1",
        itemLabel: "items#1 · Charger FIK",
        bufferStatus: "RETURNED",
        bufferPageLsn: 2008,
        bufferDirty: false,
        diskStatus: "RETURNED",
        diskPageLsn: 2008,
        consistency: "recovered",
      },
      {
        pageId: "P2",
        itemLabel: "items#2 · Tumbler GKB",
        bufferStatus: "CLAIMED",
        bufferPageLsn: 2013,
        bufferDirty: true,
        diskStatus: "CLAIMED",
        diskPageLsn: 2013,
        consistency: "uncommitted-disk",
      },
      {
        pageId: "P3",
        itemLabel: "items#3 · Kunci FT",
        bufferStatus: "OPEN",
        bufferPageLsn: 2010,
        bufferDirty: false,
        diskStatus: "OPEN",
        diskPageLsn: 2010,
        consistency: "synced",
      },
    ],
    bufferOnline: true,
  },
  {
    stepIndex: 7,
    stage: "RECOVERED",
    phaseKey: "UNDO",
    title: "Pemulihan Tuntas — CLR LSN 2014 & T2 ABORT",
    shortLabel: "7 · Pulih ACID",
    narrative:
      "ARIES membatalkan LSN 2005 milik T2 sehingga P2 kembali ke status OPEN via CLR LSN 2014 (undoNextLSN=2004), lalu menulis T2 ABORT di LSN 2015. Seluruh halaman kini konsisten antara Buffer dan Disk: T1 durable (RETURNED), T2 & T3 bersih (OPEN).",
    engineFormula: "CLR LSN 2014 [P2: CLAIMED -> OPEN] -> LSN 2015 T2 ABORT | ACID Pulih 100%",
    scanDirection: "backward",
    activeLsns: [2005, 2014, 2015],
    walTape: [
      ...STEP2_WAL.map((e) => (e.lsn === 2005 ? { ...e, tag: "undo-target" as const } : e)),
      {
        lsn: 2013,
        txId: "T2",
        opType: "CLR",
        pageId: "P2",
        itemLabel: "items#2 · Tumbler GKB",
        detail: "Undo LSN 2012: MATCHED -> CLAIMED",
        prevLsn: 2012,
        undoNextLsn: 2005,
      },
      {
        lsn: 2014,
        txId: "T2",
        opType: "CLR",
        pageId: "P2",
        itemLabel: "items#2 · Tumbler GKB",
        detail: "Undo LSN 2005: CLAIMED -> OPEN",
        prevLsn: 2013,
        undoNextLsn: 2004,
        tag: "clr-new",
      },
      {
        lsn: 2015,
        txId: "T2",
        opType: "ABORT",
        pageId: null,
        itemLabel: "items#2 · Tumbler GKB",
        detail: "T2 ABORT (End of Undo — Database Konsisten)",
        prevLsn: 2014,
        tag: "clr-new",
      },
    ],
    txTable: [
      {
        txId: "T1",
        actor: "Klaim Charger #1",
        status: "COMMIT",
        lastLsn: 2009,
        undoNextLsn: null,
        note: "Durable — status RETURNED tersimpan permanen",
      },
      {
        txId: "T2",
        actor: "Klaim Tumbler #2",
        status: "ABORTED",
        lastLsn: 2015,
        undoNextLsn: null,
        note: "Rolled back tuntas via CLR 2013 & 2014",
      },
      {
        txId: "T3",
        actor: "Klaim Kunci #3",
        status: "ABORTED",
        lastLsn: 2011,
        undoNextLsn: null,
        note: "Tetap dibatalkan secara konsisten",
      },
    ],
    dirtyPageTable: [],
    pages: [
      {
        pageId: "P1",
        itemLabel: "items#1 · Charger FIK",
        bufferStatus: "RETURNED",
        bufferPageLsn: 2008,
        bufferDirty: false,
        diskStatus: "RETURNED",
        diskPageLsn: 2008,
        consistency: "recovered",
      },
      {
        pageId: "P2",
        itemLabel: "items#2 · Tumbler GKB",
        bufferStatus: "OPEN",
        bufferPageLsn: 2014,
        bufferDirty: false,
        diskStatus: "OPEN",
        diskPageLsn: 2014,
        consistency: "recovered",
      },
      {
        pageId: "P3",
        itemLabel: "items#3 · Kunci FT",
        bufferStatus: "OPEN",
        bufferPageLsn: 2010,
        bufferDirty: false,
        diskStatus: "OPEN",
        diskPageLsn: 2010,
        consistency: "recovered",
      },
    ],
    bufferOnline: true,
  },
];
