import { performance } from "node:perf_hooks";
import { desc, eq, sql } from "drizzle-orm";
import { Router } from "express";
import { z } from "zod";
import { getDb, getPool, isPostgresActive, schema } from "../../db/index";
import { getMemoryStore, type DimLokasiRecord } from "../../db/memory-store";
import { buildDimWaktuFromDate, SEED_CATEGORIES } from "../../db/seed-data";
import {
  ITEM_CATEGORIES,
  type ItemAttributes,
  type ItemCategory,
  type ItemPublic,
  type ItemStatus,
  type ItemType,
  type LabDistributionResponse,
  type LabFragmentSummary,
  type LabPolyglotResponse,
  type LabXmlResponse,
  type Location,
  type OlapEtlResponse,
  type OlapGroupingMode,
  type OlapLocationGrain,
  type OlapQueryResponse,
  type OlapQueryRow,
  type OlapTimeGrain,
  type UserRole,
  type UserSummary,
} from "../../shared/types";
import { AppError, asyncHandler } from "../middleware/error";

// ============================================================================
// Tipe Respons Diperluas (100% kompatibel dengan kontrak shared/types.ts)
// ============================================================================

export interface ScdLocationVersion {
  locationKey: number;
  locationId: number;
  kodeGedung: string;
  namaGedung: string;
  fakultasZona: string;
  versiScd: number;
  isCurrent: boolean;
  effectiveFrom: string;
  effectiveTo: string | null;
}

export interface OlapEtlDetailedResponse extends OlapEtlResponse {
  durationMs: number;
  scdVersions: ScdLocationVersion[];
}

export interface OlapQueryDetailedResponse extends OlapQueryResponse {
  diceSemester: string;
  availableSemesters: string[];
  executionMs: number;
  scdVersions: ScdLocationVersion[];
}

export interface LabPolyglotDetailedResponse extends LabPolyglotResponse {
  selectedItemId: number | null;
  sampleItems: Array<{
    id: number;
    namaBarang: string;
    kategori: ItemCategory;
    kodeGedung: string;
    tipe: ItemType;
    status: ItemStatus;
  }>;
  mapReduceByCategory: Array<{
    key: string;
    mappedCounts: number[];
    reducedTotal: number;
  }>;
}

// ============================================================================
// Validasi Input Zod (Strictly Whitelisted)
// ============================================================================

const etlBodySchema = z
  .object({
    simulateScd2: z.boolean().optional().default(false),
    locationCode: z.string().trim().min(2).max(32).optional(),
    newZoneLabel: z.string().trim().min(2).max(120).optional(),
  })
  .optional()
  .default({});

const olapQuerySchema = z.object({
  mode: z.enum(["ROLLUP", "CUBE", "GROUPING_SETS"]).optional().default("ROLLUP"),
  locationGrain: z.enum(["fakultas_zona", "nama_gedung"]).optional(),
  rollupLevel: z.enum(["fakultas", "gedung"]).optional(),
  timeGrain: z.enum(["semester_akademik", "nama_bulan"]).optional(),
  timeGranularity: z.enum(["semester", "bulan"]).optional(),
  sliceTipe: z.enum(["ALL", "HILANG", "TEMUAN"]).optional().default("ALL"),
  diceKategori: z
    .enum([
      "ALL",
      "Elektronik",
      "Dokumen/KTM",
      "Kunci",
      "Dompet/Tas",
      "Aksesoris",
      "Buku/ATK",
    ])
    .optional()
    .default("ALL"),
  diceSemester: z.string().trim().max(48).optional().default("ALL"),
});

const polyglotQuerySchema = z.object({
  itemId: z.coerce.number().int().positive().optional(),
  groupBy: z.enum(["location", "category"]).optional().default("location"),
});

const xmlQuerySchema = z.object({
  xpath: z.string().trim().max(260).optional().default("//item"),
  limit: z.coerce.number().int().min(1).max(200).optional().default(160),
});

// ============================================================================
// Helper Umum & Pengambilan Dataset Aman (Zero Private Data Leak)
// ============================================================================

interface PublicClaimSnapshot {
  id: number;
  itemId: number;
  claimantId: number;
  claimantNama: string;
  claimantFakultas: string;
  statusKlaim: string;
  createdAt: string;
  resolvedAt: string | null;
}

interface AnalyticsDataset {
  dbMode: "postgres" | "memory";
  locations: Location[];
  items: ItemPublic[];
  claims: PublicClaimSnapshot[];
}

function toIso(d: Date | string): string {
  return d instanceof Date ? d.toISOString() : new Date(d).toISOString();
}

async function loadAnalyticsDataset(): Promise<AnalyticsDataset> {
  const pgActive = await isPostgresActive();
  const db = getDb();

  if (pgActive && db) {
    const [locRows, userRows, itemRows, claimRows] = await Promise.all([
      db.select().from(schema.locations),
      db
        .select({
          id: schema.users.id,
          nama: schema.users.nama,
          npmNim: schema.users.npmNim,
          fakultas: schema.users.fakultas,
          role: schema.users.role,
        })
        .from(schema.users),
      db
        .select({
          id: schema.items.id,
          reporterId: schema.items.reporterId,
          locationId: schema.items.locationId,
          tipe: schema.items.tipe,
          namaBarang: schema.items.namaBarang,
          kategori: schema.items.kategori,
          deskripsiPublik: schema.items.deskripsiPublik,
          pertanyaanVerifikasi: schema.items.pertanyaanVerifikasi,
          atributKhusus: schema.items.atributKhusus,
          waktuKejadian: schema.items.waktuKejadian,
          fotoUrl: schema.items.fotoUrl,
          status: schema.items.status,
          createdAt: schema.items.createdAt,
        })
        .from(schema.items)
        .orderBy(desc(schema.items.waktuKejadian), desc(schema.items.id)),
      db
        .select({
          id: schema.claims.id,
          itemId: schema.claims.itemId,
          claimantId: schema.claims.claimantId,
          statusKlaim: schema.claims.statusKlaim,
          createdAt: schema.claims.createdAt,
          resolvedAt: schema.claims.resolvedAt,
        })
        .from(schema.claims)
        .orderBy(desc(schema.claims.createdAt)),
    ]);

    const locations: Location[] = locRows.map((l) => ({
      id: l.id,
      kodeGedung: l.kodeGedung,
      namaGedung: l.namaGedung,
      fakultasZona: l.fakultasZona,
    }));
    const locMap = new Map(locations.map((l) => [l.id, l]));

    const userMap = new Map<number, UserSummary>(
      userRows.map((u) => [
        u.id,
        {
          id: u.id,
          nama: u.nama,
          npmNim: u.npmNim,
          fakultas: u.fakultas,
          role: u.role as UserRole,
        },
      ]),
    );

    const claimCountByItem = new Map<number, { total: number; pending: number }>();
    const claims: PublicClaimSnapshot[] = claimRows.map((c) => {
      const prev = claimCountByItem.get(c.itemId) ?? { total: 0, pending: 0 };
      prev.total += 1;
      if (c.statusKlaim === "PENDING") prev.pending += 1;
      claimCountByItem.set(c.itemId, prev);

      const claimant = userMap.get(c.claimantId);
      return {
        id: c.id,
        itemId: c.itemId,
        claimantId: c.claimantId,
        claimantNama: claimant?.nama ?? `Mahasiswa #${c.claimantId}`,
        claimantFakultas: claimant?.fakultas ?? "UPNVJT",
        statusKlaim: c.statusKlaim,
        createdAt: toIso(c.createdAt),
        resolvedAt: c.resolvedAt ? toIso(c.resolvedAt) : null,
      };
    });

    const items: ItemPublic[] = itemRows.map((row) => {
      const stats = claimCountByItem.get(row.id) ?? { total: 0, pending: 0 };
      return {
        id: row.id,
        reporterId: row.reporterId,
        locationId: row.locationId,
        tipe: row.tipe as ItemType,
        namaBarang: row.namaBarang,
        kategori: row.kategori as ItemCategory,
        deskripsiPublik: row.deskripsiPublik,
        pertanyaanVerifikasi: row.pertanyaanVerifikasi,
        atributKhusus: (row.atributKhusus ?? {}) as ItemAttributes,
        waktuKejadian: toIso(row.waktuKejadian),
        fotoUrl: row.fotoUrl ?? null,
        status: row.status as ItemStatus,
        createdAt: toIso(row.createdAt),
        location: locMap.get(row.locationId),
        reporter: userMap.get(row.reporterId),
        claimCount: stats.total,
        pendingClaimCount: stats.pending,
      };
    });

    return { dbMode: "postgres", locations, items, claims };
  }

  const store = getMemoryStore();
  const locations = store.getLocations();
  const items = store.getAllPublicItems();
  const rawClaims = store.listClaims();
  const claims: PublicClaimSnapshot[] = rawClaims.map((c) => ({
    id: c.id,
    itemId: c.itemId,
    claimantId: c.claimantId,
    claimantNama: c.claimant?.nama ?? `Mahasiswa #${c.claimantId}`,
    claimantFakultas: c.claimant?.fakultas ?? "UPNVJT",
    statusKlaim: c.statusKlaim,
    createdAt: c.createdAt,
    resolvedAt: c.resolvedAt,
  }));

  return { dbMode: "memory", locations, items, claims };
}

function mapDimLokasiRecord(d: DimLokasiRecord): ScdLocationVersion {
  return {
    locationKey: d.locationKey,
    locationId: d.locationId,
    kodeGedung: d.kodeGedung,
    namaGedung: d.namaGedung,
    fakultasZona: d.fakultasZona,
    versiScd: d.versiScd,
    isCurrent: d.isCurrent,
    effectiveFrom: d.effectiveFrom,
    effectiveTo: d.effectiveTo,
  };
}

function mapPgDimLokasi(d: typeof schema.dimLokasi.$inferSelect): ScdLocationVersion {
  return {
    locationKey: d.locationKey,
    locationId: d.locationId,
    kodeGedung: d.kodeGedung,
    namaGedung: d.namaGedung,
    fakultasZona: d.fakultasZona,
    versiScd: d.versiScd,
    isCurrent: d.isCurrent,
    effectiveFrom: toIso(d.effectiveFrom),
    effectiveTo: d.effectiveTo ? toIso(d.effectiveTo) : null,
  };
}

function stripVersionSuffix(namaGedung: string): string {
  return namaGedung.replace(/\s*\[Zona v\d+\]\s*$/i, "").trim();
}

// ============================================================================
// Helper OLAP SQL Builder (Whitelist ketat untuk Bab 13)
// ============================================================================

const ALLOWED_LOCATION_COLS: Record<OlapLocationGrain, string> = {
  fakultas_zona: "dl.fakultas_zona",
  nama_gedung: "dl.nama_gedung",
};

const ALLOWED_TIME_COLS: Record<OlapTimeGrain, string> = {
  semester_akademik: "dw.semester_akademik",
  nama_bulan: "dw.nama_bulan",
};

function buildOlapSqlParts(params: {
  mode: OlapGroupingMode;
  locationGrain: OlapLocationGrain;
  timeGrain: OlapTimeGrain;
  sliceTipe: ItemType | "ALL";
  diceKategori: ItemCategory | "ALL";
  diceSemester: string;
}) {
  const locCol = ALLOWED_LOCATION_COLS[params.locationGrain];
  const timeCol = ALLOWED_TIME_COLS[params.timeGrain];

  const groupExpr =
    params.mode === "ROLLUP"
      ? `ROLLUP (${locCol}, ${timeCol}, dk.nama_kategori)`
      : params.mode === "CUBE"
        ? `CUBE (${locCol}, ${timeCol}, dk.nama_kategori)`
        : `GROUPING SETS ((${locCol}, ${timeCol}), (${locCol}, dk.nama_kategori), (${timeCol}, dk.nama_kategori), ())`;

  const execConditions: string[] = [];
  const execValues: string[] = [];
  const displayConditions: string[] = [];

  if (params.sliceTipe !== "ALL") {
    execValues.push(params.sliceTipe);
    execConditions.push(`f.tipe = $${execValues.length}`);
    displayConditions.push(`f.tipe = '${params.sliceTipe}'`);
  }
  if (params.diceKategori !== "ALL") {
    execValues.push(params.diceKategori);
    execConditions.push(`dk.nama_kategori = $${execValues.length}`);
    displayConditions.push(`dk.nama_kategori = '${params.diceKategori}'`);
  }
  if (params.diceSemester && params.diceSemester !== "ALL") {
    execValues.push(params.diceSemester);
    execConditions.push(`dw.semester_akademik = $${execValues.length}`);
    const safeDisp = params.diceSemester.replace(/'/g, "''");
    displayConditions.push(`dw.semester_akademik = '${safeDisp}'`);
  }

  const execWhere =
    execConditions.length > 0 ? `\nWHERE ${execConditions.join(" AND ")}` : "";
  const displayWhere =
    displayConditions.length > 0 ? `\nWHERE ${displayConditions.join(" AND ")}` : "";

  const selectCore = (whereClause: string) => `SELECT
  ${locCol} AS lokasi,
  ${timeCol} AS waktu,
  dk.nama_kategori AS kategori,
  GROUPING(${locCol}, ${timeCol}, dk.nama_kategori)::int AS grouping_mask,
  SUM(f.jumlah_kasus)::int AS jumlah_kasus,
  SUM(f.is_returned)::int AS jumlah_dikembalikan,
  ROUND(AVG(f.durasi_kembali_jam)::numeric, 1)::float8 AS rata_durasi_jam
FROM fact_lost_found f
JOIN dim_lokasi dl ON f.location_key = dl.location_key
JOIN dim_waktu dw ON f.date_key = dw.date_key
JOIN dim_kategori dk ON f.category_key = dk.category_key${whereClause}
GROUP BY ${groupExpr}
ORDER BY grouping_mask ASC, jumlah_kasus DESC`;

  return {
    executableSql: selectCore(execWhere),
    displaySql: `${selectCore(displayWhere)};`,
    values: execValues,
  };
}

function runMemoryOlapWithSemester(params: {
  mode: OlapGroupingMode;
  locationGrain: OlapLocationGrain;
  timeGrain: OlapTimeGrain;
  sliceTipe: ItemType | "ALL";
  diceKategori: ItemCategory | "ALL";
  diceSemester: string;
}): Omit<OlapQueryDetailedResponse, "executionMs"> {
  const store = getMemoryStore();
  const dims = store.getStarSchemaDimensions();
  const availableSemesters = Array.from(
    new Set(dims.dimWaktu.map((w) => w.semesterAkademik)),
  ).sort();
  const scdVersions = dims.dimLokasi.map(mapDimLokasiRecord);

  // Jika tanpa filter diceSemester, langsung delegasikan ke memoryStore.queryOlap
  if (!params.diceSemester || params.diceSemester === "ALL") {
    const base = store.queryOlap({
      mode: params.mode,
      locationGrain: params.locationGrain,
      timeGrain: params.timeGrain,
      sliceTipe: params.sliceTipe,
      diceKategori: params.diceKategori,
    });
    return {
      ...base,
      diceSemester: "ALL",
      availableSemesters,
      scdVersions,
    };
  }

  // Filter tambahan berdasarkan semester akademik di atas item publik + dimensi saat ini
  const items = store.getAllPublicItems();
  const approvedClaims = store
    .listClaims({ status: "APPROVED" })
    .reduce((acc, c) => {
      acc.set(c.itemId, c);
      return acc;
    }, new Map<number, { resolvedAt: string | null }>());

  const currentDimLocByLocId = new Map(
    dims.dimLokasi.filter((d) => d.isCurrent).map((d) => [d.locationId, d]),
  );

  interface JoinedFact {
    lokasi: string;
    waktu: string;
    kategori: string;
    jumlahKasus: number;
    isReturned: number;
    durasiKembaliJam: number | null;
  }

  const joined: JoinedFact[] = [];
  for (const item of items) {
    if (params.sliceTipe !== "ALL" && item.tipe !== params.sliceTipe) continue;
    if (params.diceKategori !== "ALL" && item.kategori !== params.diceKategori) continue;

    const dw = buildDimWaktuFromDate(new Date(item.waktuKejadian));
    if (dw.semesterAkademik !== params.diceSemester) continue;

    const locDim = currentDimLocByLocId.get(item.locationId);
    const lokasi =
      params.locationGrain === "fakultas_zona"
        ? (locDim?.fakultasZona ?? item.location?.fakultasZona ?? "Zona Lainnya")
        : (locDim?.namaGedung ?? item.location?.namaGedung ?? "Gedung Kampus");
    const waktu =
      params.timeGrain === "semester_akademik" ? dw.semesterAkademik : dw.namaBulan;

    const isReturned = item.status === "RETURNED" ? 1 : 0;
    let durasiKembaliJam: number | null = null;
    if (isReturned === 1) {
      const claim = approvedClaims.get(item.id);
      if (claim?.resolvedAt) {
        const diffHours =
          (new Date(claim.resolvedAt).getTime() - new Date(item.createdAt).getTime()) /
          (1000 * 60 * 60);
        durasiKembaliJam = Math.max(0.5, Math.round(diffHours * 10) / 10);
      } else {
        durasiKembaliJam = 14.5;
      }
    }

    joined.push({
      lokasi,
      waktu,
      kategori: item.kategori,
      jumlahKasus: 1,
      isReturned,
      durasiKembaliJam,
    });
  }

  const combinations: Array<[boolean, boolean, boolean]> =
    params.mode === "ROLLUP"
      ? [
          [true, true, true],
          [true, true, false],
          [true, false, false],
          [false, false, false],
        ]
      : params.mode === "CUBE"
        ? [
            [true, true, true],
            [true, true, false],
            [true, false, true],
            [false, true, true],
            [true, false, false],
            [false, true, false],
            [false, false, true],
            [false, false, false],
          ]
        : [
            [true, true, false],
            [true, false, true],
            [false, true, true],
            [false, false, false],
          ];

  const rows: OlapQueryRow[] = [];
  for (const [useLoc, useTime, useCat] of combinations) {
    const grouped = new Map<
      string,
      {
        lokasi: string | null;
        waktu: string | null;
        kategori: string | null;
        jumlahKasus: number;
        jumlahDikembalikan: number;
        durasiSum: number;
        durasiCount: number;
      }
    >();

    for (const row of joined) {
      const lVal = useLoc ? row.lokasi : null;
      const wVal = useTime ? row.waktu : null;
      const cVal = useCat ? row.kategori : null;
      const key = `${lVal ?? "__ALL__"}|${wVal ?? "__ALL__"}|${cVal ?? "__ALL__"}`;

      let agg = grouped.get(key);
      if (!agg) {
        agg = {
          lokasi: lVal,
          waktu: wVal,
          kategori: cVal,
          jumlahKasus: 0,
          jumlahDikembalikan: 0,
          durasiSum: 0,
          durasiCount: 0,
        };
        grouped.set(key, agg);
      }
      agg.jumlahKasus += row.jumlahKasus;
      agg.jumlahDikembalikan += row.isReturned;
      if (row.durasiKembaliJam !== null) {
        agg.durasiSum += row.durasiKembaliJam;
        agg.durasiCount += 1;
      }
    }

    const mask = (useLoc ? 0 : 4) + (useTime ? 0 : 2) + (useCat ? 0 : 1);
    for (const agg of grouped.values()) {
      rows.push({
        lokasi: agg.lokasi,
        waktu: agg.waktu,
        kategori: agg.kategori,
        groupingMask: mask,
        isSubtotal: mask > 0 && mask < 7,
        isGrandTotal: mask === 7,
        jumlahKasus: agg.jumlahKasus,
        jumlahDikembalikan: agg.jumlahDikembalikan,
        tingkatKembaliPersen:
          agg.jumlahKasus > 0
            ? Math.round((agg.jumlahDikembalikan / agg.jumlahKasus) * 1000) / 10
            : 0,
        rataDurasiJam:
          agg.durasiCount > 0
            ? Math.round((agg.durasiSum / agg.durasiCount) * 10) / 10
            : null,
      });
    }
  }

  rows.sort((a, b) => a.groupingMask - b.groupingMask || b.jumlahKasus - a.jumlahKasus);

  const { displaySql } = buildOlapSqlParts(params);
  return {
    dbMode: "memory",
    mode: params.mode,
    locationGrain: params.locationGrain,
    timeGrain: params.timeGrain,
    sliceTipe: params.sliceTipe,
    diceKategori: params.diceKategori,
    diceSemester: params.diceSemester,
    availableSemesters,
    scdVersions,
    sql: displaySql,
    rows,
    starSchemaCounts: store.getStarSchemaCounts(),
  };
}

// ============================================================================
// Helper Bab 8-12: Fragmentasi, XML Escape & Safe XPath Evaluator
// ============================================================================

function resolveShardId(fakultasZona: string): string {
  const lower = fakultasZona.toLowerCase();
  if (lower.includes("ilmu komputer") || lower.includes("fik")) return "SHARD-FIK";
  if (lower.includes("teknik")) return "SHARD-FT";
  if (lower.includes("ekonomi") || lower.includes("bisnis") || lower.includes("feb")) {
    return "SHARD-FEB";
  }
  if (lower.includes("sosial") || lower.includes("politik") || lower.includes("fisip")) {
    return "SHARD-FISIP";
  }
  if (lower.includes("akademik pusat") || lower.includes("pusat")) return "SHARD-PUSAT";
  if (lower.includes("layanan")) return "SHARD-LAYANAN";
  const slug = fakultasZona
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 14);
  return `SHARD-${slug || "KAMPUS"}`;
}

function escapeXml(value: unknown): string {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function buildItemsXmlDocument(items: ItemPublic[]): string {
  const generatedAt = new Date().toISOString();
  const lines: string[] = [
    `<?xml version="1.0" encoding="UTF-8"?>`,
    `<findit_archive institution="UPN Veteran Jawa Timur" course="IF221114" generated_at="${escapeXml(generatedAt)}" total_items="${items.length}">`,
  ];

  for (const item of items) {
    const kodeGedung = item.location?.kodeGedung ?? "KAMPUS";
    const namaGedung = item.location?.namaGedung ?? "Gedung Kampus UPNVJT";
    const zona = item.location?.fakultasZona ?? "Zona Kampus";

    lines.push(
      `  <item id="${item.id}" tipe="${escapeXml(item.tipe)}" status="${escapeXml(item.status)}">`,
    );
    lines.push(`    <nama_barang>${escapeXml(item.namaBarang)}</nama_barang>`);
    lines.push(`    <kategori>${escapeXml(item.kategori)}</kategori>`);
    lines.push(
      `    <lokasi kode="${escapeXml(kodeGedung)}" zona="${escapeXml(zona)}">${escapeXml(kodeGedung)}</lokasi>`,
    );
    lines.push(`    <gedung_nama>${escapeXml(namaGedung)}</gedung_nama>`);
    lines.push(`    <waktu_kejadian>${escapeXml(item.waktuKejadian)}</waktu_kejadian>`);
    lines.push(`    <deskripsi_publik>${escapeXml(item.deskripsiPublik)}</deskripsi_publik>`);

    const attrEntries = Object.entries(item.atributKhusus ?? {});
    if (attrEntries.length > 0) {
      lines.push(`    <atribut_khusus>`);
      for (const [k, v] of attrEntries) {
        lines.push(`      <attr key="${escapeXml(k)}">${escapeXml(v)}</attr>`);
      }
      lines.push(`    </atribut_khusus>`);
    } else {
      lines.push(`    <atribut_khusus />`);
    }

    lines.push(`  </item>`);
  }

  lines.push(`</findit_archive>`);
  return lines.join("\n");
}

function getFieldValueForXPath(item: ItemPublic, fieldRaw: string): string | null {
  const f = fieldRaw.trim().toLowerCase();
  switch (f) {
    case "@id":
    case "id":
      return String(item.id);
    case "@tipe":
    case "tipe":
      return item.tipe;
    case "@status":
    case "status":
      return item.status;
    case "kategori":
    case "@kategori":
      return item.kategori;
    case "lokasi":
    case "lokasi/@kode":
    case "@lokasi":
    case "kode_gedung":
    case "@kode":
      return item.location?.kodeGedung ?? "";
    case "lokasi/@zona":
    case "zona":
    case "fakultas_zona":
      return item.location?.fakultasZona ?? "";
    case "gedung_nama":
    case "nama_gedung":
      return item.location?.namaGedung ?? "";
    case "nama_barang":
    case "nama":
      return item.namaBarang;
    case "deskripsi_publik":
    case "deskripsi":
      return item.deskripsiPublik;
    default: {
      // Mendukung atribut_khusus/attr[@key='merk'] atau atribut/@merk
      const attrPathMatch = fieldRaw
        .trim()
        .match(/^atribut_khusus\/attr\[@key=['"]([^'"]+)['"]\]$/i);
      if (attrPathMatch) {
        const key = attrPathMatch[1];
        const val = item.atributKhusus?.[key];
        return val === undefined || val === null ? null : String(val);
      }
      const shortAttrMatch = fieldRaw.trim().match(/^atribut\/@([a-zA-Z0-9_]+)$/i);
      if (shortAttrMatch) {
        const key = shortAttrMatch[1];
        const val = item.atributKhusus?.[key];
        return val === undefined || val === null ? null : String(val);
      }
      return null;
    }
  }
}

function findTopLevelComparison(expr: string): {
  left: string;
  op: "=" | "!=";
  right: string;
} | null {
  let depthBracket = 0;
  let depthParen = 0;
  let quote: "'" | '"' | null = null;

  for (let i = 0; i < expr.length; i++) {
    const ch = expr[i];
    if (quote) {
      if (ch === quote) quote = null;
      continue;
    }
    if (ch === "'" || ch === '"') {
      quote = ch;
      continue;
    }
    if (ch === "[") depthBracket++;
    else if (ch === "]") depthBracket = Math.max(0, depthBracket - 1);
    else if (ch === "(") depthParen++;
    else if (ch === ")") depthParen = Math.max(0, depthParen - 1);

    if (depthBracket === 0 && depthParen === 0) {
      if (ch === "!" && expr[i + 1] === "=") {
        return {
          left: expr.slice(0, i).trim(),
          op: "!=",
          right: expr.slice(i + 2).trim(),
        };
      }
      if (ch === "=") {
        return {
          left: expr.slice(0, i).trim(),
          op: "=",
          right: expr.slice(i + 1).trim(),
        };
      }
    }
  }
  return null;
}

function evaluateAtomicCondition(item: ItemPublic, expr: string): boolean {
  const trimmed = expr.trim();
  if (!trimmed) return true;

  // contains(field, 'substring')
  const containsMatch = trimmed.match(
    /^contains\(\s*([^,]+?)\s*,\s*(['"])(.*?)\2\s*\)$/i,
  );
  if (containsMatch) {
    const fieldVal = getFieldValueForXPath(item, containsMatch[1]);
    if (fieldVal === null) return false;
    return fieldVal.toLowerCase().includes(containsMatch[3].toLowerCase());
  }

  // Top-level field = 'val' / field != 'val' / field = 123 (aman untuk predikat bersarang)
  const cmp = findTopLevelComparison(trimmed);
  if (cmp) {
    const strMatch = cmp.right.match(/^(['"])(.*)\1$/);
    const numMatch = cmp.right.match(/^[0-9]+$/);
    if (!strMatch && !numMatch) {
      return false;
    }
    const expected = strMatch ? strMatch[2] : cmp.right;
    const actual = getFieldValueForXPath(item, cmp.left);
    if (actual === null) return cmp.op === "!=";
    const isEqual = actual.toLowerCase() === expected.toLowerCase();
    return cmp.op === "=" ? isEqual : !isEqual;
  }

  // Keberadaan atribut/tag non-kosong: e.g. //item[atribut_khusus/attr[@key='merk']]
  const existsVal = getFieldValueForXPath(item, trimmed);
  return existsVal !== null && existsVal.trim().length > 0;
}

function splitTopLevelLogical(predicate: string, keyword: "and" | "or"): string[] {
  const parts: string[] = [];
  let depthBracket = 0;
  let depthParen = 0;
  let quote: "'" | '"' | null = null;
  let start = 0;

  const lower = predicate.toLowerCase();
  const token = ` ${keyword} `;

  for (let i = 0; i < predicate.length; i++) {
    const ch = predicate[i];
    if (quote) {
      if (ch === quote) quote = null;
      continue;
    }
    if (ch === "'" || ch === '"') {
      quote = ch;
      continue;
    }
    if (ch === "[") depthBracket++;
    else if (ch === "]") depthBracket = Math.max(0, depthBracket - 1);
    else if (ch === "(") depthParen++;
    else if (ch === ")") depthParen = Math.max(0, depthParen - 1);

    if (
      depthBracket === 0 &&
      depthParen === 0 &&
      lower.startsWith(token, i)
    ) {
      parts.push(predicate.slice(start, i).trim());
      i += token.length - 1;
      start = i + 1;
    }
  }
  parts.push(predicate.slice(start).trim());
  return parts.filter(Boolean);
}

function evaluatePredicateGroup(item: ItemPublic, predicate: string): boolean {
  const orBranches = splitTopLevelLogical(predicate, "or");
  return orBranches.some((branch) => {
    const andClauses = splitTopLevelLogical(branch, "and");
    return andClauses.every((clause) => evaluateAtomicCondition(item, clause));
  });
}

function extractTopLevelBrackets(rawTail: string): string[] | null {
  const predicates: string[] = [];
  let i = 0;
  const s = rawTail.trim();
  while (i < s.length) {
    if (s[i] !== "[") return null;
    let depth = 0;
    let quote: "'" | '"' | null = null;
    const start = i + 1;
    let closed = false;
    for (; i < s.length; i++) {
      const ch = s[i];
      if (quote) {
        if (ch === quote) quote = null;
        continue;
      }
      if (ch === "'" || ch === '"') {
        quote = ch;
        continue;
      }
      if (ch === "[") depth++;
      else if (ch === "]") {
        depth--;
        if (depth === 0) {
          predicates.push(s.slice(start, i).trim());
          i++;
          closed = true;
          break;
        }
      }
    }
    if (!closed) return null;
    while (i < s.length && /\s/.test(s[i])) i++;
  }
  return predicates;
}

function evaluateSafeXPath(items: ItemPublic[], rawExpr: string): ItemPublic[] {
  const expr = rawExpr.trim() || "//item";

  // Mendukung //item, /findit_archive/item, dan predikat [...]
  const baseMatch = expr.match(/^(?:\/\/item|\/findit_archive\/item)(.*)$/);
  if (!baseMatch) {
    throw new AppError(
      400,
      "INVALID_XPATH",
      "Ekspresi XPath harus diawali dengan //item atau /findit_archive/item (contoh: //item[@tipe='TEMUAN' and lokasi='FIK-01']).",
    );
  }

  const tail = baseMatch[1].trim();
  if (!tail) {
    return items;
  }

  const predicates = extractTopLevelBrackets(tail);
  if (!predicates || predicates.length === 0) {
    throw new AppError(
      400,
      "INVALID_XPATH",
      "Sintaks kurung predikat XPath tidak seimbang. Contoh valid: //item[kategori='Elektronik'].",
    );
  }

  return items.filter((item) =>
    predicates.every((pred) => evaluatePredicateGroup(item, pred)),
  );
}

// ============================================================================
// Router Lab Analitik (Bab 13 & Bab 8–12)
// ============================================================================

export const labAnalyticsRouter = Router();

// ----------------------------------------------------------------------------
// 1. POST /api/lab/olap/etl — Pipeline ETL Nyata & Demo SCD Type 2 (Bab 13)
// ----------------------------------------------------------------------------
labAnalyticsRouter.post(
  "/olap/etl",
  asyncHandler(async (req, res) => {
    const startedAt = performance.now();
    const body = etlBodySchema.parse(req.body ?? {});

    const pgActive = await isPostgresActive();
    const db = getDb();

    if (pgActive && db) {
      const result = await db.transaction(async (tx) => {
        const logs: string[] = [];
        let scdEvent: string | null = null;

        // Pastikan seluruh kategori referensi ada di dim_kategori
        for (const cat of SEED_CATEGORIES) {
          await tx
            .insert(schema.dimKategori)
            .values(cat)
            .onConflictDoNothing({ target: schema.dimKategori.namaKategori });
        }

        const allLocations = await tx.select().from(schema.locations);
        let allDimLokasi = await tx.select().from(schema.dimLokasi);

        // Pastikan setiap lokasi OLTP memiliki minimal 1 baris is_current=true di dim_lokasi
        for (const loc of allLocations) {
          const hasCurrent = allDimLokasi.some(
            (d) => d.locationId === loc.id && d.isCurrent,
          );
          if (!hasCurrent) {
            const [insertedLoc] = await tx
              .insert(schema.dimLokasi)
              .values({
                locationId: loc.id,
                kodeGedung: loc.kodeGedung,
                namaGedung: loc.namaGedung,
                fakultasZona: loc.fakultasZona,
                versiScd: 1,
                isCurrent: true,
                effectiveFrom: new Date(),
                effectiveTo: null,
              })
              .returning();
            allDimLokasi.push(insertedLoc);
          }
        }

        // Simulasi SCD Type 2 nyata di PostgreSQL bila diminta
        if (body.simulateScd2) {
          const preferredCode = body.locationCode?.toUpperCase() || "GKB-02";
          const targetLoc =
            allLocations.find(
              (l) => l.kodeGedung.toUpperCase() === preferredCode,
            ) ?? allLocations[0];

          if (targetLoc) {
            const currentDim = allDimLokasi.find(
              (d) => d.locationId === targetLoc.id && d.isCurrent,
            );
            if (currentDim) {
              const now = new Date();
              const nextVer = currentDim.versiScd + 1;
              const baseName = stripVersionSuffix(targetLoc.namaGedung);
              const nextZone = body.newZoneLabel || currentDim.fakultasZona;
              const nextBuildingName = body.newZoneLabel
                ? `${baseName} [${body.newZoneLabel}]`
                : `${baseName} [Zona v${nextVer}]`;

              // Tutup versi lama (is_current = false, effective_to = NOW())
              await tx
                .update(schema.dimLokasi)
                .set({
                  isCurrent: false,
                  effectiveTo: now,
                })
                .where(eq(schema.dimLokasi.locationKey, currentDim.locationKey));

              // Sisipkan versi baru (versi_scd + 1, is_current = true)
              await tx.insert(schema.dimLokasi).values({
                locationId: targetLoc.id,
                kodeGedung: targetLoc.kodeGedung,
                namaGedung: nextBuildingName,
                fakultasZona: nextZone,
                versiScd: nextVer,
                isCurrent: true,
                effectiveFrom: now,
                effectiveTo: null,
              });

              scdEvent = `SCD Type 2: ${targetLoc.kodeGedung} ditutup di v${currentDim.versiScd} (is_current=false) & dibuka v${nextVer} (${nextZone}).`;
              logs.push(scdEvent);
            }
          }
        }

        // Refresh dimensi terbaru
        allDimLokasi = await tx.select().from(schema.dimLokasi);
        const dimLocCurrentByLocId = new Map(
          allDimLokasi
            .filter((d) => d.isCurrent)
            .map((d) => [d.locationId, d]),
        );

        const allDimCat = await tx.select().from(schema.dimKategori);
        const dimCatByName = new Map(allDimCat.map((c) => [c.namaKategori, c]));

        // Extract OLTP items & claims approved
        const [allItems, approvedClaims, existingFacts] = await Promise.all([
          tx.select().from(schema.items),
          tx
            .select()
            .from(schema.claims)
            .where(eq(schema.claims.statusKlaim, "APPROVED")),
          tx.select().from(schema.factLostFound),
        ]);

        logs.push(
          `Extract: membaca ${allItems.length} baris dari items & ${approvedClaims.length} klaim disetujui dari PostgreSQL.`,
        );

        const approvedByItem = new Map(approvedClaims.map((c) => [c.itemId, c]));
        const existingFactByItem = new Map(existingFacts.map((f) => [f.itemId, f]));
        const factRowsBefore = existingFacts.length;

        let insertedRows = 0;
        let updatedRows = 0;
        const upsertedDateKeys = new Set<number>();

        for (const item of allItems) {
          const dw = buildDimWaktuFromDate(new Date(item.waktuKejadian));
          if (!upsertedDateKeys.has(dw.dateKey)) {
            await tx
              .insert(schema.dimWaktu)
              .values(dw)
              .onConflictDoNothing({ target: schema.dimWaktu.dateKey });
            upsertedDateKeys.add(dw.dateKey);
          }

          const locDim =
            dimLocCurrentByLocId.get(item.locationId) ?? allDimLokasi[0];
          const catDim = dimCatByName.get(item.kategori) ?? allDimCat[0];
          if (!locDim || !catDim) continue;

          const isReturned = item.status === "RETURNED" ? 1 : 0;
          const approved = approvedByItem.get(item.id);
          let durasiKembaliJam: number | null = null;
          if (isReturned === 1) {
            if (approved?.resolvedAt) {
              const diffHours =
                (new Date(approved.resolvedAt).getTime() -
                  new Date(item.createdAt).getTime()) /
                (1000 * 60 * 60);
              durasiKembaliJam = Math.max(0.5, Math.round(diffHours * 10) / 10);
            } else {
              durasiKembaliJam = 14.5;
            }
          }

          const existing = existingFactByItem.get(item.id);
          if (!existing) {
            await tx.insert(schema.factLostFound).values({
              itemId: item.id,
              dateKey: dw.dateKey,
              locationKey: locDim.locationKey,
              categoryKey: catDim.categoryKey,
              tipe: item.tipe,
              jumlahKasus: 1,
              isReturned,
              durasiKembaliJam,
            });
            insertedRows += 1;
          } else if (
            existing.isReturned !== isReturned ||
            existing.durasiKembaliJam !== durasiKembaliJam ||
            existing.locationKey !== locDim.locationKey ||
            existing.dateKey !== dw.dateKey ||
            existing.categoryKey !== catDim.categoryKey
          ) {
            await tx
              .update(schema.factLostFound)
              .set({
                dateKey: dw.dateKey,
                locationKey: locDim.locationKey,
                categoryKey: catDim.categoryKey,
                isReturned,
                durasiKembaliJam,
              })
              .where(eq(schema.factLostFound.factId, existing.factId));
            updatedRows += 1;
          }
        }

        const [{ count: dimWaktuCount }] = await tx
          .select({ count: sql<number>`count(*)::int` })
          .from(schema.dimWaktu);
        const [{ count: factRowsAfter }] = await tx
          .select({ count: sql<number>`count(*)::int` })
          .from(schema.factLostFound);

        const durationMs = Math.max(1, Math.round(performance.now() - startedAt));
        logs.push(
          `Transform & Load: ${insertedRows} baris fakta baru, ${updatedRows} baris fakta diperbarui (total ${factRowsAfter} baris di fact_lost_found) dalam ${durationMs} ms.`,
        );

        const payload: OlapEtlDetailedResponse = {
          dbMode: "postgres",
          syncedAt: new Date().toISOString(),
          sourceItemsCount: allItems.length,
          dimWaktuCount,
          dimLokasiCount: allDimLokasi.filter((d) => d.isCurrent).length,
          dimLokasiScdVersions: allDimLokasi.length,
          dimKategoriCount: allDimCat.length,
          factRowsBefore,
          factRowsAfter,
          insertedRows,
          updatedRows,
          scdEvent,
          logs,
          durationMs,
          scdVersions: allDimLokasi
            .slice()
            .sort((a, b) => a.kodeGedung.localeCompare(b.kodeGedung) || b.versiScd - a.versiScd)
            .map(mapPgDimLokasi),
        };

        return payload;
      });

      return res.json(result);
    }

    // Fallback in-memory transaksional
    const store = getMemoryStore();
    const baseRes = store.runEtlSync({ simulateScd2: body.simulateScd2 });
    const durationMs = Math.max(1, Math.round(performance.now() - startedAt));
    const dims = store.getStarSchemaDimensions();

    const extraLogs = [...baseRes.logs];
    if (body.simulateScd2 && body.newZoneLabel && baseRes.scdEvent) {
      extraLogs.push(
        `Catatan demo memori: label zona usulan "${body.newZoneLabel}" dicatat pada simulasi SCD Type 2.`,
      );
    }
    extraLogs.push(`Durasi eksekusi ETL: ${durationMs} ms.`);

    const payload: OlapEtlDetailedResponse = {
      ...baseRes,
      logs: extraLogs,
      durationMs,
      scdVersions: dims.dimLokasi
        .slice()
        .sort((a, b) => a.kodeGedung.localeCompare(b.kodeGedung) || b.versiScd - a.versiScd)
        .map(mapDimLokasiRecord),
    };

    return res.json(payload);
  }),
);

// ----------------------------------------------------------------------------
// 2. GET /api/lab/olap/query — ROLLUP / CUBE / GROUPING SETS Asli PostgreSQL
// ----------------------------------------------------------------------------
labAnalyticsRouter.get(
  "/olap/query",
  asyncHandler(async (req, res) => {
    const startedAt = performance.now();
    const parsed = olapQuerySchema.parse(req.query);

    const locationGrain: OlapLocationGrain =
      parsed.locationGrain ??
      (parsed.rollupLevel === "gedung" ? "nama_gedung" : "fakultas_zona");
    const timeGrain: OlapTimeGrain =
      parsed.timeGrain ??
      (parsed.timeGranularity === "bulan" ? "nama_bulan" : "semester_akademik");
    const diceSemester =
      parsed.diceSemester && parsed.diceSemester !== "ALL"
        ? parsed.diceSemester
        : "ALL";

    const pgActive = await isPostgresActive();
    const pool = getPool();
    const db = getDb();

    if (pgActive && pool && db) {
      const { executableSql, displaySql, values } = buildOlapSqlParts({
        mode: parsed.mode,
        locationGrain,
        timeGrain,
        sliceTipe: parsed.sliceTipe,
        diceKategori: parsed.diceKategori,
        diceSemester,
      });

      const client = await pool.connect();
      let pgRows: Array<{
        lokasi: string | null;
        waktu: string | null;
        kategori: string | null;
        grouping_mask: number;
        jumlah_kasus: number;
        jumlah_dikembalikan: number;
        rata_durasi_jam: number | null;
      }> = [];

      try {
        await client.query("BEGIN TRANSACTION READ ONLY");
        await client.query("SET LOCAL statement_timeout = '8000'");
        const queryResult = await client.query(executableSql, values);
        pgRows = queryResult.rows;
        await client.query("COMMIT");
      } catch (err) {
        await client.query("ROLLBACK").catch(() => {});
        throw err;
      } finally {
        client.release();
      }

      const [
        [{ count: dimWaktuCount }],
        [{ count: dimLokasiCount }],
        [{ count: dimKategoriCount }],
        [{ count: factLostFoundCount }],
        semesterRows,
        dimLokasiRows,
      ] = await Promise.all([
        db.select({ count: sql<number>`count(*)::int` }).from(schema.dimWaktu),
        db.select({ count: sql<number>`count(*)::int` }).from(schema.dimLokasi),
        db.select({ count: sql<number>`count(*)::int` }).from(schema.dimKategori),
        db.select({ count: sql<number>`count(*)::int` }).from(schema.factLostFound),
        db
          .selectDistinct({ semester: schema.dimWaktu.semesterAkademik })
          .from(schema.dimWaktu),
        db.select().from(schema.dimLokasi),
      ]);

      const rows: OlapQueryRow[] = pgRows.map((r) => {
        const mask = Number(r.grouping_mask ?? 0);
        const jumlahKasus = Number(r.jumlah_kasus ?? 0);
        const jumlahDikembalikan = Number(r.jumlah_dikembalikan ?? 0);
        return {
          lokasi: r.lokasi ?? null,
          waktu: r.waktu ?? null,
          kategori: r.kategori ?? null,
          groupingMask: mask,
          isSubtotal: mask > 0 && mask < 7,
          isGrandTotal: mask === 7,
          jumlahKasus,
          jumlahDikembalikan,
          tingkatKembaliPersen:
            jumlahKasus > 0
              ? Math.round((jumlahDikembalikan / jumlahKasus) * 1000) / 10
              : 0,
          rataDurasiJam:
            r.rata_durasi_jam !== null && r.rata_durasi_jam !== undefined
              ? Number(r.rata_durasi_jam)
              : null,
        };
      });

      const executionMs = Math.max(1, Math.round((performance.now() - startedAt) * 10) / 10);

      const payload: OlapQueryDetailedResponse = {
        dbMode: "postgres",
        mode: parsed.mode,
        locationGrain,
        timeGrain,
        sliceTipe: parsed.sliceTipe,
        diceKategori: parsed.diceKategori,
        diceSemester,
        availableSemesters: semesterRows.map((s) => s.semester).sort(),
        executionMs,
        scdVersions: dimLokasiRows
          .slice()
          .sort((a, b) => a.kodeGedung.localeCompare(b.kodeGedung) || b.versiScd - a.versiScd)
          .map(mapPgDimLokasi),
        sql: displaySql,
        rows,
        starSchemaCounts: {
          dimWaktu: dimWaktuCount,
          dimLokasi: dimLokasiCount,
          dimKategori: dimKategoriCount,
          factLostFound: factLostFoundCount,
        },
      };

      return res.json(payload);
    }

    const memResult = runMemoryOlapWithSemester({
      mode: parsed.mode,
      locationGrain,
      timeGrain,
      sliceTipe: parsed.sliceTipe,
      diceKategori: parsed.diceKategori,
      diceSemester,
    });
    const executionMs = Math.max(1, Math.round((performance.now() - startedAt) * 10) / 10);

    const payload: OlapQueryDetailedResponse = {
      ...memResult,
      executionMs,
    };
    return res.json(payload);
  }),
);

// ----------------------------------------------------------------------------
// 3. GET /api/lab/advanced/distribution — Fragmentasi Horizontal Bab 8–9
// ----------------------------------------------------------------------------
labAnalyticsRouter.get(
  "/advanced/distribution",
  asyncHandler(async (_req, res) => {
    const dataset = await loadAnalyticsDataset();

    const zoneMap = new Map<
      string,
      {
        fakultasZona: string;
        gedungSet: Set<string>;
        items: ItemPublic[];
      }
    >();

    // Inisialisasi semua zona dari tabel locations agar shard kosong tetap terlihat
    for (const loc of dataset.locations) {
      let bucket = zoneMap.get(loc.fakultasZona);
      if (!bucket) {
        bucket = {
          fakultasZona: loc.fakultasZona,
          gedungSet: new Set<string>(),
          items: [],
        };
        zoneMap.set(loc.fakultasZona, bucket);
      }
      bucket.gedungSet.add(`${loc.kodeGedung} · ${loc.namaGedung}`);
    }

    for (const item of dataset.items) {
      const zona = item.location?.fakultasZona ?? "Zona Kampus Lainnya";
      let bucket = zoneMap.get(zona);
      if (!bucket) {
        bucket = {
          fakultasZona: zona,
          gedungSet: new Set<string>(),
          items: [],
        };
        zoneMap.set(zona, bucket);
      }
      if (item.location) {
        bucket.gedungSet.add(`${item.location.kodeGedung} · ${item.location.namaGedung}`);
      }
      bucket.items.push(item);
    }

    const fragments: LabFragmentSummary[] = Array.from(zoneMap.values())
      .map((b) => ({
        shardId: resolveShardId(b.fakultasZona),
        fakultasZona: b.fakultasZona,
        gedungList: Array.from(b.gedungSet).sort(),
        itemCount: b.items.length,
        hilangCount: b.items.filter((i) => i.tipe === "HILANG").length,
        temuanCount: b.items.filter((i) => i.tipe === "TEMUAN").length,
        returnedCount: b.items.filter((i) => i.status === "RETURNED").length,
        sampleItems: b.items.slice(0, 4).map((i) => ({
          id: i.id,
          namaBarang: i.namaBarang,
          kategori: i.kategori,
          status: i.status,
        })),
      }))
      .sort((a, b) => b.itemCount - a.itemCount);

    const payload: LabDistributionResponse = {
      dbMode: dataset.dbMode,
      totalItems: dataset.items.length,
      fragments,
    };

    return res.json(payload);
  }),
);

// ----------------------------------------------------------------------------
// 4. GET /api/lab/advanced/polyglot — Redis, MongoDB, Graph & MapReduce (Bab 10–11)
// ----------------------------------------------------------------------------
labAnalyticsRouter.get(
  "/advanced/polyglot",
  asyncHandler(async (req, res) => {
    const parsed = polyglotQuerySchema.parse(req.query);
    const dataset = await loadAnalyticsDataset();

    // Pilih 6 sampel representatif (mengutamakan itemId jika dipilih)
    const selectedItem = parsed.itemId
      ? dataset.items.find((i) => i.id === parsed.itemId)
      : undefined;

    const samplePool: ItemPublic[] = [];
    const pickedIds = new Set<number>();
    if (selectedItem) {
      samplePool.push(selectedItem);
      pickedIds.add(selectedItem.id);
    }

    // Ambil keragaman lokasi & kategori pada sampel
    const seenLoc = new Set<number>(selectedItem ? [selectedItem.locationId] : []);
    for (const item of dataset.items) {
      if (samplePool.length >= 6) break;
      if (pickedIds.has(item.id)) continue;
      if (!seenLoc.has(item.locationId)) {
        samplePool.push(item);
        pickedIds.add(item.id);
        seenLoc.add(item.locationId);
      }
    }
    for (const item of dataset.items) {
      if (samplePool.length >= 6) break;
      if (pickedIds.has(item.id)) continue;
      samplePool.push(item);
      pickedIds.add(item.id);
    }

    const claimsByItem = new Map<number, PublicClaimSnapshot[]>();
    for (const c of dataset.claims) {
      const list = claimsByItem.get(c.itemId) ?? [];
      list.push(c);
      claimsByItem.set(c.itemId, list);
    }

    // 1. Key-Value (Redis Cache)
    const keyValueEntries = samplePool.map((item) => ({
      key: `findit:item:${item.id}`,
      ttlSeconds: item.status === "RETURNED" ? 86400 : 1800,
      value: {
        id: item.id,
        tipe: item.tipe,
        namaBarang: item.namaBarang,
        kategori: item.kategori,
        kodeGedung: item.location?.kodeGedung ?? "KAMPUS",
        status: item.status,
        claimCount: item.claimCount ?? 0,
        waktuKejadian: item.waktuKejadian,
      },
    }));

    // 2. Document Store (MongoDB JSON tertanam tanpa JOIN)
    const documentCollection = samplePool.map((item) => {
      const embeddedClaims = (claimsByItem.get(item.id) ?? []).map((c) => ({
        claimId: c.id,
        pengklaim: c.claimantNama,
        fakultas: c.claimantFakultas,
        statusKlaim: c.statusKlaim,
        dibuatPada: c.createdAt,
        selesaiPada: c.resolvedAt,
      }));

      return {
        _id: `findit_item_${item.id}`,
        tipe: item.tipe,
        namaBarang: item.namaBarang,
        kategori: item.kategori,
        status: item.status,
        waktuKejadian: item.waktuKejadian,
        deskripsiPublik: item.deskripsiPublik,
        lokasi: item.location
          ? {
              kodeGedung: item.location.kodeGedung,
              namaGedung: item.location.namaGedung,
              fakultasZona: item.location.fakultasZona,
            }
          : null,
        pelapor: item.reporter
          ? {
              nama: item.reporter.nama,
              fakultas: item.reporter.fakultas,
              role: item.reporter.role,
            }
          : null,
        atributKhusus: item.atributKhusus,
        verifikasiPrivasi: {
          pertanyaan: item.pertanyaanVerifikasi,
          metodePenyimpanan: "SHA-256 + salt (UU PDP No. 27/2022)",
        },
        klaimTertanam: embeddedClaims,
      };
    });

    // 3. Property Graph (Barang – Gedung – Pelapor/Pengklaim)
    const nodeMap = new Map<
      string,
      { id: string; label: string; group: "item" | "location" | "user" }
    >();
    const edges: Array<{ source: string; target: string; relation: string }> = [];
    const edgeDedup = new Set<string>();

    const addEdge = (source: string, target: string, relation: string) => {
      const k = `${source}|${target}|${relation}`;
      if (!edgeDedup.has(k)) {
        edgeDedup.add(k);
        edges.push({ source, target, relation });
      }
    };

    for (const item of samplePool.slice(0, 5)) {
      const itemNodeId = `item:${item.id}`;
      nodeMap.set(itemNodeId, {
        id: itemNodeId,
        label: `#${item.id} ${item.namaBarang.slice(0, 28)}`,
        group: "item",
      });

      if (item.location) {
        const locNodeId = `loc:${item.location.kodeGedung}`;
        nodeMap.set(locNodeId, {
          id: locNodeId,
          label: `${item.location.kodeGedung}`,
          group: "location",
        });
        addEdge(
          itemNodeId,
          locNodeId,
          item.tipe === "TEMUAN" ? "DITEMUKAN_DI" : "HILANG_DI",
        );
      }

      if (item.reporter) {
        const repNodeId = `user:${item.reporter.id}`;
        nodeMap.set(repNodeId, {
          id: repNodeId,
          label: item.reporter.nama.split(" ").slice(0, 2).join(" "),
          group: "user",
        });
        addEdge(repNodeId, itemNodeId, "MELAPORKAN");
      }

      const itemClaims = claimsByItem.get(item.id) ?? [];
      for (const claim of itemClaims.slice(0, 2)) {
        const claimUserNodeId = `user:${claim.claimantId}`;
        if (!nodeMap.has(claimUserNodeId)) {
          nodeMap.set(claimUserNodeId, {
            id: claimUserNodeId,
            label: claim.claimantNama.split(" ").slice(0, 2).join(" "),
            group: "user",
          });
        }
        addEdge(claimUserNodeId, itemNodeId, "MENGKLAIM");
      }
    }

    // 4. MapReduce Agregasi dari SELURUH data nyata (per Gedung & per Kategori)
    const locCountMap = new Map<string, number>();
    const catCountMap = new Map<string, number>();

    for (const item of dataset.items) {
      const locKey = item.location
        ? `${item.location.kodeGedung} (${item.location.fakultasZona.replace("Fakultas ", "F. ")})`
        : "KAMPUS";
      locCountMap.set(locKey, (locCountMap.get(locKey) ?? 0) + 1);
      catCountMap.set(item.kategori, (catCountMap.get(item.kategori) ?? 0) + 1);
    }

    const mapReduceByLocation = Array.from(locCountMap.entries())
      .map(([key, total]) => ({
        key,
        mappedCounts: Array.from({ length: total }, () => 1),
        reducedTotal: total,
      }))
      .sort((a, b) => b.reducedTotal - a.reducedTotal);

    const mapReduceByCategory = Array.from(catCountMap.entries())
      .map(([key, total]) => ({
        key,
        mappedCounts: Array.from({ length: total }, () => 1),
        reducedTotal: total,
      }))
      .sort((a, b) => b.reducedTotal - a.reducedTotal);

    const payload: LabPolyglotDetailedResponse = {
      dbMode: dataset.dbMode,
      totalSourceItems: dataset.items.length,
      selectedItemId: selectedItem?.id ?? samplePool[0]?.id ?? null,
      sampleItems: samplePool.map((item) => ({
        id: item.id,
        namaBarang: item.namaBarang,
        kategori: item.kategori,
        kodeGedung: item.location?.kodeGedung ?? "KAMPUS",
        tipe: item.tipe,
        status: item.status,
      })),
      keyValueEntries,
      documentCollection,
      graph: {
        nodes: Array.from(nodeMap.values()),
        edges,
      },
      mapReduceSummary:
        parsed.groupBy === "category" ? mapReduceByCategory : mapReduceByLocation,
      mapReduceByCategory,
    };

    return res.json(payload);
  }),
);

// ----------------------------------------------------------------------------
// 5. GET /api/lab/advanced/xml — Generator XML, XPath Aman & Pewarisan OODB (Bab 12)
// ----------------------------------------------------------------------------
labAnalyticsRouter.get(
  "/advanced/xml",
  asyncHandler(async (req, res) => {
    const parsed = xmlQuerySchema.parse(req.query);
    const dataset = await loadAnalyticsDataset();

    const scopedItems = dataset.items.slice(0, parsed.limit);
    const matched = evaluateSafeXPath(scopedItems, parsed.xpath);
    const xmlDocument = buildItemsXmlDocument(scopedItems);

    // Kelompokkan pewarisan subkelas ORDBMS dari seluruh dataset nyata
    const byCategory = new Map<ItemCategory, ItemPublic[]>();
    for (const cat of ITEM_CATEGORIES) {
      byCategory.set(cat, []);
    }
    for (const item of dataset.items) {
      const list = byCategory.get(item.kategori) ?? [];
      list.push(item);
      byCategory.set(item.kategori, list);
    }

    const inheritanceGroups = ITEM_CATEGORIES.map((cat) => {
      const list = byCategory.get(cat) ?? [];
      const extraKeys = new Set<string>();
      for (const item of list) {
        for (const k of Object.keys(item.atributKhusus ?? {})) {
          extraKeys.add(k);
        }
      }
      return {
        subclass: cat,
        parentClass: "Item" as const,
        extraFields: Array.from(extraKeys).sort(),
        count: list.length,
        examples: list.slice(0, 3).map((item) => ({
          id: item.id,
          namaBarang: item.namaBarang,
          attributes: item.atributKhusus ?? {},
        })),
      };
    });

    const payload: LabXmlResponse = {
      dbMode: dataset.dbMode,
      xpathExpression: parsed.xpath || "//item",
      matchedCount: matched.length,
      totalCount: scopedItems.length,
      xmlDocument,
      matchedItems: matched.map((item) => ({
        id: item.id,
        tipe: item.tipe,
        namaBarang: item.namaBarang,
        kategori: item.kategori,
        kodeGedung: item.location?.kodeGedung ?? "KAMPUS",
        status: item.status,
        atributKhusus: item.atributKhusus ?? {},
      })),
      inheritanceGroups,
    };

    return res.json(payload);
  }),
);
