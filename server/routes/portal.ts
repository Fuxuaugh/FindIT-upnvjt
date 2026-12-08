import crypto from "node:crypto";
import { and, asc, desc, eq, ilike, inArray, or, sql } from "drizzle-orm";
import { Router } from "express";
import { z } from "zod";
import { hashSecretAnswer, verifySecretAnswer } from "../../db/crypto.js";
import { getDb, isPostgresActive, resolveDbMode, schema } from "../../db/index.js";
import { computeSuggestedMatches } from "../../db/matching.js";
import { getMemoryStore } from "../../db/memory-store.js";
import {
  ITEM_CATEGORIES,
  ITEM_STATUSES,
  ITEM_TYPES,
  type AuditOpType,
  type Claim,
  type ClaimsListResponse,
  type ClaimStatus,
  type CreateClaimResponse,
  type CreateItemResponse,
  type HealthResponse,
  type ItemAttributes,
  type ItemCategory,
  type ItemDetail,
  type ItemLog,
  type ItemPublic,
  type ItemsListResponse,
  type ItemStatus,
  type ItemType,
  type Location,
  type MetricsResponse,
  type ResolveClaimResponse,
  type UserRole,
  type UserSummary,
} from "../../shared/types.js";
import {
  attachOptionalAuth,
  isDemoAuthEnabled,
  isSupabaseAuthConfigured,
  requireAuth,
} from "../middleware/auth.js";
import { AppError, asyncHandler } from "../middleware/error.js";

// ============================================================================
// Validasi Input Zod
// ============================================================================

const itemAttributeValueSchema = z.union([
  z.string().max(120),
  z.number(),
  z.boolean(),
  z.null(),
]);

const createItemSchema = z.object({
  tipe: z.enum(["HILANG", "TEMUAN"]),
  namaBarang: z
    .string()
    .trim()
    .min(3, "Nama barang minimal 3 karakter")
    .max(200, "Nama barang maksimal 200 karakter"),
  kategori: z.enum([
    "Elektronik",
    "Dokumen/KTM",
    "Kunci",
    "Dompet/Tas",
    "Aksesoris",
    "Buku/ATK",
  ]),
  locationId: z.coerce.number().int().positive("Lokasi gedung wajib dipilih"),
  deskripsiPublik: z
    .string()
    .trim()
    .min(10, "Deskripsi publik minimal 10 karakter")
    .max(2000),
  pertanyaanVerifikasi: z
    .string()
    .trim()
    .min(6, "Pertanyaan verifikasi minimal 6 karakter")
    .max(500),
  jawabanRahasia: z
    .string()
    .trim()
    .min(2, "Jawaban rahasia minimal 2 karakter")
    .max(200),
  atributKhusus: z.record(z.string().max(48), itemAttributeValueSchema).optional(),
  waktuKejadian: z.string().datetime({ offset: true }).optional().or(z.string().min(8).optional()),
  fotoUrl: z
    .string()
    .trim()
    .max(1_500_000, "Ukuran data foto terlalu besar (maksimal ~1 MB)")
    .refine(
      (val) =>
        val === "" ||
        val.startsWith("/assets/") ||
        val.startsWith("https://") ||
        val.startsWith("http://") ||
        val.startsWith("data:image/"),
      "URL foto harus berupa path lokal /assets/, data gambar valid, atau tautan HTTP(S)",
    )
    .nullable()
    .optional(),
});

const createClaimSchema = z.object({
  buktiKepemilikan: z
    .string()
    .trim()
    .min(8, "Jelaskan bukti kepemilikan minimal 8 karakter")
    .max(1500),
  jawabanVerifikasiUser: z
    .string()
    .trim()
    .min(1, "Jawaban pertanyaan verifikasi wajib diisi")
    .max(300),
});

const resolveClaimSchema = z.object({
  action: z.enum(["APPROVE", "REJECT"]),
  catatanPetugas: z.string().trim().max(500).optional(),
});

const listItemsQuerySchema = z.object({
  tipe: z.enum(["HILANG", "TEMUAN"]).optional(),
  kategori: z
    .enum([
      "Elektronik",
      "Dokumen/KTM",
      "Kunci",
      "Dompet/Tas",
      "Aksesoris",
      "Buku/ATK",
    ])
    .optional(),
  locationId: z.coerce.number().int().positive().optional(),
  kodeGedung: z.string().trim().max(32).optional(),
  status: z.enum(["OPEN", "MATCHED", "CLAIMED", "RETURNED"]).optional(),
  q: z.string().trim().max(120).optional(),
  attrKey: z.string().trim().max(48).optional(),
  attrValue: z.string().trim().max(120).optional(),
  mine: z.enum(["true", "false"]).optional(),
  limit: z.coerce.number().int().min(1).max(200).optional(),
  offset: z.coerce.number().int().min(0).optional(),
});

const listClaimsQuerySchema = z.object({
  status: z.enum(["PENDING", "APPROVED", "REJECTED"]).optional(),
  itemId: z.coerce.number().int().positive().optional(),
  mine: z.enum(["true", "false"]).optional(),
});

function parsePositiveIntId(raw: string, label: string): number {
  const n = Number(raw);
  if (!Number.isInteger(n) || n <= 0) {
    throw new AppError(400, "INVALID_ID", `ID ${label} tidak valid.`);
  }
  return n;
}

function toIso(d: Date | string): string {
  return d instanceof Date ? d.toISOString() : new Date(d).toISOString();
}

/**
 * Serializer publik eksplisit untuk baris `items` PostgreSQL.
 * KONTRAK PRIVASI (UU PDP No. 27/2022): Kolom `jawabanRahasiaHash` TIDAK PERNAH diikutkan.
 */
function serializePgItemPublic(
  row: {
    id: number;
    reporterId: number;
    locationId: number;
    tipe: string;
    namaBarang: string;
    kategori: string;
    deskripsiPublik: string;
    pertanyaanVerifikasi: string;
    atributKhusus: ItemAttributes;
    waktuKejadian: Date;
    fotoUrl: string | null;
    status: string;
    createdAt: Date;
  },
  locationMap: Map<number, Location>,
  userMap: Map<number, UserSummary>,
  claimStatsMap?: Map<number, { total: number; pending: number }>,
): ItemPublic {
  const stats = claimStatsMap?.get(row.id);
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
    location: locationMap.get(row.locationId),
    reporter: userMap.get(row.reporterId),
    ...(stats
      ? { claimCount: stats.total, pendingClaimCount: stats.pending }
      : {}),
  };
}

function serializePgLog(
  row: typeof schema.itemLogs.$inferSelect,
  itemNameMap?: Map<number, string>,
  userMap?: Map<number, UserSummary>,
): ItemLog {
  return {
    id: row.id,
    lsn: row.lsn,
    txId: row.txId,
    opType: row.opType as AuditOpType,
    itemId: row.itemId ?? null,
    actorId: row.actorId ?? null,
    statusSebelum: row.statusSebelum ?? null,
    statusSesudah: row.statusSesudah ?? null,
    catatan: row.catatan,
    createdAt: toIso(row.createdAt),
    itemNama: row.itemId ? (itemNameMap?.get(row.itemId) ?? null) : null,
    actorNama: row.actorId ? (userMap?.get(row.actorId)?.nama ?? null) : null,
  };
}

const PG_PUBLIC_ITEM_COLUMNS = {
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
};

function generateTxId(prefix: string): string {
  const rand = crypto.randomBytes(2).toString("hex").toUpperCase();
  const stamp = String(Date.now()).slice(-4);
  return `TX-${prefix}-${stamp}${rand}`;
}

export const portalRouter = Router();

// ============================================================================
// 1. GET /api/health
// ============================================================================

portalRouter.get(
  "/health",
  asyncHandler(async (_req, res) => {
    const dbMode = await resolveDbMode(false);

    if (dbMode === "postgres") {
      const db = getDb()!;
      const [itemCountRow] = await db
        .select({ count: sql<number>`count(*)::int` })
        .from(schema.items);
      const [locCountRow] = await db
        .select({ count: sql<number>`count(*)::int` })
        .from(schema.locations);
      const [logStatsRow] = await db
        .select({
          count: sql<number>`count(*)::int`,
          latestLsn: sql<number>`coalesce(max(${schema.itemLogs.lsn}), 1000)::int`,
        })
        .from(schema.itemLogs);

      const response: HealthResponse = {
        status: "ok",
        service: "findit-upnvjt-api",
        timestamp: new Date().toISOString(),
        dbMode: "postgres",
        databaseConnected: true,
        demoAuthEnabled: isDemoAuthEnabled(),
        supabaseAuthConfigured: isSupabaseAuthConfigured(),
        stats: {
          items: itemCountRow?.count ?? 0,
          locations: locCountRow?.count ?? 0,
          logs: logStatsRow?.count ?? 0,
          latestLsn: logStatsRow?.latestLsn ?? 1000,
        },
      };
      return res.json(response);
    }

    const stats = getMemoryStore().getHealthStats();
    const response: HealthResponse = {
      status: "ok",
      service: "findit-upnvjt-api",
      timestamp: new Date().toISOString(),
      dbMode: "memory",
      databaseConnected: false,
      demoAuthEnabled: isDemoAuthEnabled(),
      supabaseAuthConfigured: isSupabaseAuthConfigured(),
      stats,
    };
    return res.json(response);
  }),
);

// ============================================================================
// 2. GET /api/locations
// ============================================================================

portalRouter.get(
  "/locations",
  asyncHandler(async (_req, res) => {
    if (await isPostgresActive()) {
      const db = getDb()!;
      const rows = await db
        .select()
        .from(schema.locations)
        .orderBy(asc(schema.locations.id));
      return res.json({ dbMode: "postgres", locations: rows });
    }

    return res.json({
      dbMode: "memory",
      locations: getMemoryStore().getLocations(),
    });
  }),
);

// ============================================================================
// 3. GET /api/metrics
// ============================================================================

portalRouter.get(
  "/metrics",
  asyncHandler(async (_req, res) => {
    if (await isPostgresActive()) {
      const db = getDb()!;

      // Agregasi langsung di PostgreSQL (Bab 6-7 & Bab 13: hindari menarik semua baris ke memori JS)
      const [itemAgg] = await db
        .select({
          totalItems: sql<number>`count(*)::int`,
          hilangAktif: sql<number>`count(*) filter (where ${schema.items.tipe} = 'HILANG' and ${schema.items.status} <> 'RETURNED')::int`,
          temuanMenunggu: sql<number>`count(*) filter (where ${schema.items.tipe} = 'TEMUAN' and ${schema.items.status} in ('OPEN', 'MATCHED'))::int`,
          dalamVerifikasi: sql<number>`count(*) filter (where ${schema.items.status} = 'CLAIMED')::int`,
          dikembalikan: sql<number>`count(*) filter (where ${schema.items.status} = 'RETURNED')::int`,
        })
        .from(schema.items);

      const [claimAgg] = await db
        .select({
          totalClaimsPending: sql<number>`count(*) filter (where ${schema.claims.statusKlaim} = 'PENDING')::int`,
          rataDurasiKembaliJam: sql<number>`coalesce(round(avg(greatest(0.5, extract(epoch from (${schema.claims.resolvedAt} - ${schema.claims.createdAt})) / 3600.0)) filter (where ${schema.claims.statusKlaim} = 'APPROVED' and ${schema.claims.resolvedAt} is not null)::numeric, 1), 4.2)::float`,
        })
        .from(schema.claims);

      const locationRows = await db
        .select({
          locationId: schema.locations.id,
          kodeGedung: schema.locations.kodeGedung,
          namaGedung: schema.locations.namaGedung,
          jumlah: sql<number>`count(${schema.items.id})::int`,
        })
        .from(schema.locations)
        .leftJoin(schema.items, eq(schema.items.locationId, schema.locations.id))
        .groupBy(
          schema.locations.id,
          schema.locations.kodeGedung,
          schema.locations.namaGedung,
        )
        .orderBy(sql`count(${schema.items.id}) desc`, asc(schema.locations.id));

      const categoryRows = await db
        .select({
          kategori: schema.items.kategori,
          jumlah: sql<number>`count(*)::int`,
        })
        .from(schema.items)
        .groupBy(schema.items.kategori)
        .orderBy(sql`count(*) desc`, asc(schema.items.kategori));

      const totalItems = itemAgg?.totalItems ?? 0;
      const dikembalikan = itemAgg?.dikembalikan ?? 0;
      const tingkatPengembalianPersen =
        totalItems > 0 ? Math.round((dikembalikan / totalItems) * 1000) / 10 : 0;

      const byLocation = locationRows.map((l) => ({
        locationId: l.locationId,
        kodeGedung: l.kodeGedung,
        namaGedung: l.namaGedung,
        jumlah: l.jumlah,
      }));

      const topLoc = byLocation[0];
      const response: MetricsResponse = {
        dbMode: "postgres",
        totalItems,
        hilangAktif: itemAgg?.hilangAktif ?? 0,
        temuanMenunggu: itemAgg?.temuanMenunggu ?? 0,
        dalamVerifikasi: itemAgg?.dalamVerifikasi ?? 0,
        dikembalikan,
        tingkatPengembalianPersen,
        rataDurasiKembaliJam: claimAgg?.rataDurasiKembaliJam ?? 4.2,
        gedungTeraktif: topLoc
          ? {
              locationId: topLoc.locationId,
              kodeGedung: topLoc.kodeGedung,
              namaGedung: topLoc.namaGedung,
              jumlahKasus: topLoc.jumlah,
            }
          : null,
        totalClaimsPending: claimAgg?.totalClaimsPending ?? 0,
        byCategory: categoryRows.map((c) => ({
          kategori: c.kategori as ItemCategory,
          jumlah: c.jumlah,
        })),
        byLocation,
      };
      return res.json(response);
    }

    return res.json(getMemoryStore().getMetrics());
  }),
);

// ============================================================================
// 4. GET /api/items (PUBLIK — NOL KEBOCORAN jawabanRahasiaHash!)
// ============================================================================

portalRouter.get(
  "/items",
  attachOptionalAuth,
  asyncHandler(async (req, res) => {
    const query = listItemsQuerySchema.parse(req.query);

    if (query.mine === "true" && !req.authUser) {
      const dbMode = (await isPostgresActive()) ? "postgres" : "memory";
      const empty: ItemsListResponse = { dbMode, total: 0, items: [] };
      return res.json(empty);
    }

    if (await isPostgresActive()) {
      const db = getDb()!;
      const allLocations = await db.select().from(schema.locations);
      const locationMap = new Map<number, Location>(allLocations.map((l) => [l.id, l]));

      let resolvedLocationId = query.locationId;
      if (!resolvedLocationId && query.kodeGedung) {
        const matchedLoc = allLocations.find(
          (l) => l.kodeGedung.toLowerCase() === query.kodeGedung!.toLowerCase(),
        );
        if (!matchedLoc) {
          const empty: ItemsListResponse = { dbMode: "postgres", total: 0, items: [] };
          return res.json(empty);
        }
        resolvedLocationId = matchedLoc.id;
      }

      const conditions = [];
      if (query.tipe) conditions.push(eq(schema.items.tipe, query.tipe));
      if (query.kategori) conditions.push(eq(schema.items.kategori, query.kategori));
      if (query.status) conditions.push(eq(schema.items.status, query.status));
      if (resolvedLocationId) {
        conditions.push(eq(schema.items.locationId, resolvedLocationId));
      }
      if (query.mine === "true" && req.authUser) {
        conditions.push(eq(schema.items.reporterId, req.authUser.id));
      }
      if (query.attrKey && query.attrValue) {
        const jsonbFilter = JSON.stringify({ [query.attrKey]: query.attrValue });
        conditions.push(sql`${schema.items.atributKhusus} @> ${jsonbFilter}::jsonb`);
      }
      if (query.q) {
        const pattern = `%${query.q}%`;
        conditions.push(
          or(
            ilike(schema.items.namaBarang, pattern),
            ilike(schema.items.deskripsiPublik, pattern),
            ilike(schema.items.kategori, pattern),
            sql`${schema.items.atributKhusus}::text ilike ${pattern}`,
          ),
        );
      }

      const whereClause = conditions.length > 0 ? and(...conditions) : undefined;
      const limit = query.limit ?? 100;
      const offset = query.offset ?? 0;

      const [{ total }] = await db
        .select({ total: sql<number>`count(*)::int` })
        .from(schema.items)
        .where(whereClause);

      const rows = await db
        .select(PG_PUBLIC_ITEM_COLUMNS)
        .from(schema.items)
        .where(whereClause)
        .orderBy(desc(schema.items.waktuKejadian), desc(schema.items.id))
        .limit(limit)
        .offset(offset);

      const reporterIds = Array.from(new Set(rows.map((r) => r.reporterId)));
      const itemIds = rows.map((r) => r.id);

      const userMap = new Map<number, UserSummary>();
      if (reporterIds.length > 0) {
        const userRows = await db
          .select({
            id: schema.users.id,
            nama: schema.users.nama,
            npmNim: schema.users.npmNim,
            fakultas: schema.users.fakultas,
            role: schema.users.role,
          })
          .from(schema.users)
          .where(inArray(schema.users.id, reporterIds));
        for (const u of userRows) {
          userMap.set(u.id, { ...u, role: u.role as UserRole });
        }
      }

      const claimStatsMap = new Map<number, { total: number; pending: number }>();
      if (itemIds.length > 0) {
        const claimRows = await db
          .select({
            itemId: schema.claims.itemId,
            statusKlaim: schema.claims.statusKlaim,
          })
          .from(schema.claims)
          .where(inArray(schema.claims.itemId, itemIds));

        for (const c of claimRows) {
          const entry = claimStatsMap.get(c.itemId) ?? { total: 0, pending: 0 };
          entry.total += 1;
          if (c.statusKlaim === "PENDING") entry.pending += 1;
          claimStatsMap.set(c.itemId, entry);
        }
      }

      const response: ItemsListResponse = {
        dbMode: "postgres",
        total,
        items: rows.map((r) =>
          serializePgItemPublic(r, locationMap, userMap, claimStatsMap),
        ),
      };
      return res.json(response);
    }

    const result = getMemoryStore().listItems({
      ...query,
      mineOnlyForUserId: query.mine === "true" ? req.authUser?.id : undefined,
    });
    const response: ItemsListResponse = {
      dbMode: "memory",
      total: result.total,
      items: result.items,
    };
    return res.json(response);
  }),
);

// ============================================================================
// 5. GET /api/items/:id (Detail Publik + Riwayat Status + Suggested Matches)
// ============================================================================

portalRouter.get(
  "/items/:id",
  asyncHandler(async (req, res) => {
    const id = parsePositiveIntId(req.params.id, "barang");

    if (await isPostgresActive()) {
      const db = getDb()!;
      const [itemRow] = await db
        .select(PG_PUBLIC_ITEM_COLUMNS)
        .from(schema.items)
        .where(eq(schema.items.id, id))
        .limit(1);

      if (!itemRow) {
        throw new AppError(404, "ITEM_NOT_FOUND", "Barang yang dicari tidak ditemukan.");
      }

      const allLocations = await db.select().from(schema.locations);
      const locationMap = new Map<number, Location>(allLocations.map((l) => [l.id, l]));

      const logRows = await db
        .select()
        .from(schema.itemLogs)
        .where(eq(schema.itemLogs.itemId, id))
        .orderBy(asc(schema.itemLogs.lsn));

      const itemClaims = await db
        .select({ statusKlaim: schema.claims.statusKlaim })
        .from(schema.claims)
        .where(eq(schema.claims.itemId, id));

      const oppositeType: ItemType = itemRow.tipe === "HILANG" ? "TEMUAN" : "HILANG";
      const candidateRows = await db
        .select(PG_PUBLIC_ITEM_COLUMNS)
        .from(schema.items)
        .where(eq(schema.items.tipe, oppositeType))
        .orderBy(desc(schema.items.waktuKejadian))
        .limit(120);

      // Push-down seleksi: hanya ambil baris users yang direferensikan (hindari full table scan)
      const neededUserIds = Array.from(
        new Set<number>([
          itemRow.reporterId,
          ...logRows.map((l) => l.actorId).filter((uid): uid is number => uid !== null),
          ...candidateRows.map((c) => c.reporterId),
        ]),
      );

      const userMap = new Map<number, UserSummary>();
      if (neededUserIds.length > 0) {
        const userRows = await db
          .select({
            id: schema.users.id,
            nama: schema.users.nama,
            npmNim: schema.users.npmNim,
            fakultas: schema.users.fakultas,
            role: schema.users.role,
          })
          .from(schema.users)
          .where(inArray(schema.users.id, neededUserIds));
        for (const u of userRows) {
          userMap.set(u.id, { ...u, role: u.role as UserRole });
        }
      }

      const targetPublic = serializePgItemPublic(itemRow, locationMap, userMap);
      const candidatesPublic = candidateRows.map((r) =>
        serializePgItemPublic(r, locationMap, userMap),
      );
      const suggestedMatches = computeSuggestedMatches(
        targetPublic,
        candidatesPublic,
        locationMap,
        5,
      );

      const itemNameMap = new Map<number, string>([[itemRow.id, itemRow.namaBarang]]);
      const detail: ItemDetail = {
        ...targetPublic,
        claimCount: itemClaims.length,
        pendingClaimCount: itemClaims.filter((c) => c.statusKlaim === "PENDING").length,
        logs: logRows.map((l) => serializePgLog(l, itemNameMap, userMap)),
        suggestedMatches,
        claimsSummary: {
          total: itemClaims.length,
          pending: itemClaims.filter((c) => c.statusKlaim === "PENDING").length,
          approved: itemClaims.filter((c) => c.statusKlaim === "APPROVED").length,
          rejected: itemClaims.filter((c) => c.statusKlaim === "REJECTED").length,
        },
      };
      return res.json(detail);
    }

    const detail = getMemoryStore().getItemDetail(id);
    if (!detail) {
      throw new AppError(404, "ITEM_NOT_FOUND", "Barang yang dicari tidak ditemukan.");
    }
    return res.json(detail);
  }),
);

// ============================================================================
// 6. POST /api/items (Wajib Login — Publikasi Laporan Atomik)
// ============================================================================

portalRouter.post(
  "/items",
  requireAuth,
  asyncHandler(async (req, res) => {
    const parsed = createItemSchema.parse(req.body);
    const actor = req.authUser!;

    if (await isPostgresActive()) {
      const db = getDb()!;
      const [loc] = await db
        .select()
        .from(schema.locations)
        .where(eq(schema.locations.id, parsed.locationId))
        .limit(1);

      if (!loc) {
        throw new AppError(400, "INVALID_LOCATION", "Lokasi gedung kampus tidak ditemukan.");
      }

      const txId = generateTxId("RPT");
      const hashedSecret = hashSecretAnswer(parsed.jawabanRahasia);
      const waktuKejadian = parsed.waktuKejadian
        ? new Date(parsed.waktuKejadian)
        : new Date();
      if (Number.isNaN(waktuKejadian.getTime())) {
        throw new AppError(400, "INVALID_DATE", "Format waktu kejadian tidak valid.");
      }

      const result = await db.transaction(async (tx) => {
        await tx.execute(sql`SELECT pg_advisory_xact_lock(771001)`);

        const [createdItem] = await tx
          .insert(schema.items)
          .values({
            reporterId: actor.id,
            locationId: parsed.locationId,
            tipe: parsed.tipe,
            namaBarang: parsed.namaBarang,
            kategori: parsed.kategori,
            deskripsiPublik: parsed.deskripsiPublik,
            pertanyaanVerifikasi: parsed.pertanyaanVerifikasi,
            jawabanRahasiaHash: hashedSecret,
            atributKhusus: parsed.atributKhusus ?? {},
            waktuKejadian,
            fotoUrl: parsed.fotoUrl ? parsed.fotoUrl : null,
            status: "OPEN",
          })
          .returning(PG_PUBLIC_ITEM_COLUMNS);

        const [{ maxLsn }] = await tx
          .select({ maxLsn: sql<number>`coalesce(max(${schema.itemLogs.lsn}), 1000)::int` })
          .from(schema.itemLogs);

        const baseLsn = (maxLsn ?? 1000) + 1;
        const insertedLogs = await tx
          .insert(schema.itemLogs)
          .values([
            {
              lsn: baseLsn,
              txId,
              opType: "BEGIN",
              itemId: createdItem.id,
              actorId: actor.id,
              statusSebelum: null,
              statusSesudah: null,
              catatan: `Memulai pencatatan laporan ${createdItem.tipe} di ${loc.kodeGedung}`,
            },
            {
              lsn: baseLsn + 1,
              txId,
              opType: "UPDATE",
              itemId: createdItem.id,
              actorId: actor.id,
              statusSebelum: null,
              statusSesudah: "OPEN",
              catatan: `Laporan baru diterbitkan: "${createdItem.namaBarang}" [${createdItem.kategori}]`,
            },
            {
              lsn: baseLsn + 2,
              txId,
              opType: "COMMIT",
              itemId: createdItem.id,
              actorId: actor.id,
              statusSebelum: "OPEN",
              statusSesudah: "OPEN",
              catatan: `Laporan barang #${createdItem.id} aktif di katalog publik`,
            },
          ])
          .returning();

        return { createdItem, insertedLogs };
      });

      const locationMap = new Map<number, Location>([[loc.id, loc]]);
      const actorSummary: UserSummary = {
        id: actor.id,
        nama: actor.nama,
        npmNim: actor.npmNim,
        fakultas: actor.fakultas,
        role: actor.role,
      };
      const userMap = new Map<number, UserSummary>([[actor.id, actorSummary]]);
      const itemNameMap = new Map<number, string>([
        [result.createdItem.id, result.createdItem.namaBarang],
      ]);

      const response: CreateItemResponse = {
        item: serializePgItemPublic(result.createdItem, locationMap, userMap),
        txId,
        logs: result.insertedLogs.map((l) => serializePgLog(l, itemNameMap, userMap)),
      };
      return res.status(201).json(response);
    }

    const response = getMemoryStore().createItemTx(actor, {
      ...parsed,
      fotoUrl: parsed.fotoUrl ? parsed.fotoUrl : null,
    });
    return res.status(201).json(response);
  }),
);

// ============================================================================
// 7. POST /api/items/:id/claims (Wajib Login — Ajukan Klaim Atomik)
// ============================================================================

portalRouter.post(
  "/items/:id/claims",
  requireAuth,
  asyncHandler(async (req, res) => {
    const itemId = parsePositiveIntId(req.params.id, "barang");
    const parsed = createClaimSchema.parse(req.body);
    const actor = req.authUser!;

    if (await isPostgresActive()) {
      const db = getDb()!;
      const txId = generateTxId("CLM");

      const result = await db.transaction(async (tx) => {
        await tx.execute(sql`SELECT pg_advisory_xact_lock(771001)`);

        const [item] = await tx
          .select()
          .from(schema.items)
          .where(eq(schema.items.id, itemId))
          .limit(1);

        if (!item) {
          throw new AppError(404, "ITEM_NOT_FOUND", "Barang tidak ditemukan.");
        }
        if (item.status === "RETURNED") {
          throw new AppError(
            409,
            "ITEM_ALREADY_RETURNED",
            "Barang ini sudah dikembalikan sehingga tidak dapat diklaim lagi.",
          );
        }

        const existingPending = await tx
          .select({ id: schema.claims.id })
          .from(schema.claims)
          .where(
            and(
              eq(schema.claims.itemId, itemId),
              eq(schema.claims.claimantId, actor.id),
              eq(schema.claims.statusKlaim, "PENDING"),
            ),
          )
          .limit(1);

        if (existingPending.length > 0) {
          throw new AppError(
            409,
            "DUPLICATE_CLAIM",
            "Anda sudah memiliki klaim yang sedang menunggu verifikasi untuk barang ini.",
          );
        }

        const statusSebelum = item.status;

        const [createdClaim] = await tx
          .insert(schema.claims)
          .values({
            itemId,
            claimantId: actor.id,
            buktiKepemilikan: parsed.buktiKepemilikan,
            jawabanVerifikasiUser: parsed.jawabanVerifikasiUser,
            statusKlaim: "PENDING",
          })
          .returning();

        const [updatedItem] = await tx
          .update(schema.items)
          .set({ status: "CLAIMED" })
          .where(eq(schema.items.id, itemId))
          .returning(PG_PUBLIC_ITEM_COLUMNS);

        const [{ maxLsn }] = await tx
          .select({ maxLsn: sql<number>`coalesce(max(${schema.itemLogs.lsn}), 1000)::int` })
          .from(schema.itemLogs);
        const baseLsn = (maxLsn ?? 1000) + 1;

        const insertedLogs = await tx
          .insert(schema.itemLogs)
          .values([
            {
              lsn: baseLsn,
              txId,
              opType: "BEGIN",
              itemId,
              actorId: actor.id,
              statusSebelum,
              statusSesudah: statusSebelum,
              catatan: `Memulai pencatatan klaim #${createdClaim.id} oleh ${actor.nama}`,
            },
            {
              lsn: baseLsn + 1,
              txId,
              opType: "UPDATE",
              itemId,
              actorId: actor.id,
              statusSebelum,
              statusSesudah: "CLAIMED",
              catatan: `Klaim #${createdClaim.id} diterima; status barang berubah menjadi Diverifikasi`,
            },
            {
              lsn: baseLsn + 2,
              txId,
              opType: "COMMIT",
              itemId,
              actorId: actor.id,
              statusSebelum: "CLAIMED",
              statusSesudah: "CLAIMED",
              catatan: `Pengajuan klaim #${createdClaim.id} masuk ke Antrean Klaim`,
            },
          ])
          .returning();

        const jawabanCocok = verifySecretAnswer(
          createdClaim.jawabanVerifikasiUser,
          item.jawabanRahasiaHash,
        );

        return { createdClaim, updatedItem, insertedLogs, jawabanCocok };
      });

      const [loc] = await db
        .select()
        .from(schema.locations)
        .where(eq(schema.locations.id, result.updatedItem.locationId))
        .limit(1);
      const locationMap = new Map<number, Location>(loc ? [[loc.id, loc]] : []);
      const actorSummary: UserSummary = {
        id: actor.id,
        nama: actor.nama,
        npmNim: actor.npmNim,
        fakultas: actor.fakultas,
        role: actor.role,
      };
      const userMap = new Map<number, UserSummary>([[actor.id, actorSummary]]);
      const itemNameMap = new Map<number, string>([
        [result.updatedItem.id, result.updatedItem.namaBarang],
      ]);

      const itemPublic = serializePgItemPublic(result.updatedItem, locationMap, userMap);
      const claimPublic: Claim = {
        id: result.createdClaim.id,
        itemId: result.createdClaim.itemId,
        claimantId: result.createdClaim.claimantId,
        buktiKepemilikan: result.createdClaim.buktiKepemilikan,
        jawabanVerifikasiUser: result.createdClaim.jawabanVerifikasiUser,
        catatanPetugas: result.createdClaim.catatanPetugas ?? null,
        statusKlaim: result.createdClaim.statusKlaim as ClaimStatus,
        createdAt: toIso(result.createdClaim.createdAt),
        resolvedAt: result.createdClaim.resolvedAt
          ? toIso(result.createdClaim.resolvedAt)
          : null,
        jawabanCocok: result.jawabanCocok,
        claimantWa: null, // UU PDP: kontak tetap terkunci selama status PENDING
        item: itemPublic,
        claimant: actorSummary,
      };

      const response: CreateClaimResponse = {
        claim: claimPublic,
        item: itemPublic,
        txId,
        logs: result.insertedLogs.map((l) => serializePgLog(l, itemNameMap, userMap)),
      };
      return res.status(201).json(response);
    }

    const response = getMemoryStore().createClaimTx(actor, itemId, parsed);
    return res.status(201).json(response);
  }),
);

// ============================================================================
// 8. GET /api/claims (Antrean Klaim — jawabanCocok & UU PDP WA unlock di server)
// ============================================================================

portalRouter.get(
  "/claims",
  attachOptionalAuth,
  asyncHandler(async (req, res) => {
    const query = listClaimsQuerySchema.parse(req.query);

    if (query.mine === "true" && !req.authUser) {
      const dbMode = (await isPostgresActive()) ? "postgres" : "memory";
      const empty: ClaimsListResponse = { dbMode, total: 0, claims: [] };
      return res.json(empty);
    }

    if (await isPostgresActive()) {
      const db = getDb()!;
      const conditions = [];
      if (query.status) conditions.push(eq(schema.claims.statusKlaim, query.status));
      if (query.itemId) conditions.push(eq(schema.claims.itemId, query.itemId));

      const claimRows = await db
        .select()
        .from(schema.claims)
        .where(conditions.length > 0 ? and(...conditions) : undefined)
        .orderBy(desc(schema.claims.createdAt), desc(schema.claims.id))
        .limit(120);

      if (claimRows.length === 0) {
        const empty: ClaimsListResponse = { dbMode: "postgres", total: 0, claims: [] };
        return res.json(empty);
      }

      const itemIds = Array.from(new Set(claimRows.map((c) => c.itemId)));
      const itemRowsWithHash = await db
        .select()
        .from(schema.items)
        .where(inArray(schema.items.id, itemIds));

      const itemRowMap = new Map(itemRowsWithHash.map((i) => [i.id, i]));
      const allLocations = await db.select().from(schema.locations);
      const locationMap = new Map<number, Location>(allLocations.map((l) => [l.id, l]));

      const userIds = Array.from(
        new Set([
          ...claimRows.map((c) => c.claimantId),
          ...itemRowsWithHash.map((i) => i.reporterId),
        ]),
      );
      const userRows = await db
        .select({
          id: schema.users.id,
          nama: schema.users.nama,
          npmNim: schema.users.npmNim,
          fakultas: schema.users.fakultas,
          role: schema.users.role,
          noWa: schema.users.noWa,
        })
        .from(schema.users)
        .where(inArray(schema.users.id, userIds));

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
      const userNoWaMap = new Map<number, string | null>(
        userRows.map((u) => [u.id, u.noWa ?? null]),
      );

      let claims: Claim[] = claimRows.map((c) => {
        const rawItem = itemRowMap.get(c.itemId);
        // Bandingkan hash di server; hash TIDAK PERNAH dikirim ke klien
        const jawabanCocok = rawItem
          ? verifySecretAnswer(c.jawabanVerifikasiUser, rawItem.jawabanRahasiaHash)
          : false;

        return {
          id: c.id,
          itemId: c.itemId,
          claimantId: c.claimantId,
          buktiKepemilikan: c.buktiKepemilikan,
          jawabanVerifikasiUser: c.jawabanVerifikasiUser,
          catatanPetugas: c.catatanPetugas ?? null,
          statusKlaim: c.statusKlaim as ClaimStatus,
          createdAt: toIso(c.createdAt),
          resolvedAt: c.resolvedAt ? toIso(c.resolvedAt) : null,
          jawabanCocok,
          // Privasi UU PDP: nomor WhatsApp baru dibuka setelah klaim disetujui
          claimantWa:
            c.statusKlaim === "APPROVED" ? (userNoWaMap.get(c.claimantId) ?? null) : null,
          item: rawItem ? serializePgItemPublic(rawItem, locationMap, userMap) : undefined,
          claimant: userMap.get(c.claimantId),
        };
      });

      if (query.mine === "true" && req.authUser) {
        const uid = req.authUser.id;
        claims = claims.filter(
          (c) => c.claimantId === uid || c.item?.reporterId === uid,
        );
      }

      const response: ClaimsListResponse = {
        dbMode: "postgres",
        total: claims.length,
        claims,
      };
      return res.json(response);
    }

    const claims = getMemoryStore().listClaims({
      status: query.status,
      itemId: query.itemId,
      mineOnlyForUserId: query.mine === "true" ? req.authUser?.id : undefined,
    });
    const response: ClaimsListResponse = {
      dbMode: "memory",
      total: claims.length,
      claims,
    };
    return res.json(response);
  }),
);

// ============================================================================
// 9. PATCH /api/claims/:id (Wajib Login + Ownership/Petugas Check — Atomik)
// ============================================================================

portalRouter.patch(
  "/claims/:id",
  requireAuth,
  asyncHandler(async (req, res) => {
    const claimId = parsePositiveIntId(req.params.id, "klaim");
    const parsed = resolveClaimSchema.parse(req.body);
    const actor = req.authUser!;

    if (await isPostgresActive()) {
      const db = getDb()!;
      const txId = generateTxId("VER");

      const result = await db.transaction(async (tx) => {
        await tx.execute(sql`SELECT pg_advisory_xact_lock(771001)`);

        const [claim] = await tx
          .select()
          .from(schema.claims)
          .where(eq(schema.claims.id, claimId))
          .limit(1);

        if (!claim) {
          throw new AppError(404, "CLAIM_NOT_FOUND", "Data klaim tidak ditemukan.");
        }

        const [item] = await tx
          .select()
          .from(schema.items)
          .where(eq(schema.items.id, claim.itemId))
          .limit(1);

        if (!item) {
          throw new AppError(404, "ITEM_NOT_FOUND", "Barang terkait klaim tidak ditemukan.");
        }

        const isPrivileged = actor.role === "PETUGAS" || actor.role === "ADMIN";
        const isItemReporter = item.reporterId === actor.id;
        if (!isPrivileged && !isItemReporter) {
          throw new AppError(
            403,
            "FORBIDDEN",
            "Hanya pelapor barang terkait atau Petugas Kampus yang berhak memverifikasi klaim ini.",
          );
        }

        if (claim.statusKlaim !== "PENDING") {
          throw new AppError(
            409,
            "CLAIM_ALREADY_RESOLVED",
            `Klaim ini sudah berstatus ${claim.statusKlaim} dan tidak dapat diubah lagi.`,
          );
        }

        const statusSebelum = item.status;
        const now = new Date();
        let nextItemStatus: ItemStatus = "OPEN";

        const [updatedClaim] = await tx
          .update(schema.claims)
          .set({
            statusKlaim: parsed.action === "APPROVE" ? "APPROVED" : "REJECTED",
            catatanPetugas:
              parsed.catatanPetugas ||
              (parsed.action === "APPROVE"
                ? "Verifikasi disetujui; barang diserahkan kepada pemilik."
                : "Verifikasi bukti atau jawaban rahasia belum sesuai."),
            resolvedAt: now,
          })
          .where(eq(schema.claims.id, claimId))
          .returning();

        if (parsed.action === "APPROVE") {
          nextItemStatus = "RETURNED";
          // Tutup klaim pending lain pada barang yang sama secara atomik
          await tx
            .update(schema.claims)
            .set({
              statusKlaim: "REJECTED",
              catatanPetugas:
                "Ditutup otomatis karena barang telah diserahkan ke pengklaim terverifikasi.",
              resolvedAt: now,
            })
            .where(
              and(
                eq(schema.claims.itemId, item.id),
                eq(schema.claims.statusKlaim, "PENDING"),
                sql`${schema.claims.id} <> ${claimId}`,
              ),
            );
        } else {
          const otherPending = await tx
            .select({ id: schema.claims.id })
            .from(schema.claims)
            .where(
              and(
                eq(schema.claims.itemId, item.id),
                eq(schema.claims.statusKlaim, "PENDING"),
                sql`${schema.claims.id} <> ${claimId}`,
              ),
            )
            .limit(1);
          nextItemStatus = otherPending.length > 0 ? "CLAIMED" : "OPEN";
        }

        const [updatedItem] = await tx
          .update(schema.items)
          .set({ status: nextItemStatus })
          .where(eq(schema.items.id, item.id))
          .returning(PG_PUBLIC_ITEM_COLUMNS);

        const [{ maxLsn }] = await tx
          .select({ maxLsn: sql<number>`coalesce(max(${schema.itemLogs.lsn}), 1000)::int` })
          .from(schema.itemLogs);
        const baseLsn = (maxLsn ?? 1000) + 1;

        const insertedLogs = await tx
          .insert(schema.itemLogs)
          .values([
            {
              lsn: baseLsn,
              txId,
              opType: "BEGIN",
              itemId: item.id,
              actorId: actor.id,
              statusSebelum,
              statusSesudah: statusSebelum,
              catatan: `Memulai verifikasi klaim #${claimId} (${parsed.action}) oleh ${actor.nama}`,
            },
            {
              lsn: baseLsn + 1,
              txId,
              opType: "UPDATE",
              itemId: item.id,
              actorId: actor.id,
              statusSebelum,
              statusSesudah: nextItemStatus,
              catatan:
                parsed.action === "APPROVE"
                  ? `Klaim #${claimId} disetujui — barang berstatus Dikembalikan`
                  : `Klaim #${claimId} ditolak — barang kembali berstatus ${nextItemStatus}`,
            },
            {
              lsn: baseLsn + 2,
              txId,
              opType: "COMMIT",
              itemId: item.id,
              actorId: actor.id,
              statusSebelum: nextItemStatus,
              statusSesudah: nextItemStatus,
              catatan: `Keputusan verifikasi klaim #${claimId} tersimpan`,
            },
          ])
          .returning();

        const jawabanCocok = verifySecretAnswer(
          updatedClaim.jawabanVerifikasiUser,
          item.jawabanRahasiaHash,
        );

        return { updatedClaim, updatedItem, insertedLogs, jawabanCocok };
      });

      const [loc] = await db
        .select()
        .from(schema.locations)
        .where(eq(schema.locations.id, result.updatedItem.locationId))
        .limit(1);
      const locationMap = new Map<number, Location>(loc ? [[loc.id, loc]] : []);

      const userRows = await db
        .select({
          id: schema.users.id,
          nama: schema.users.nama,
          npmNim: schema.users.npmNim,
          fakultas: schema.users.fakultas,
          role: schema.users.role,
          noWa: schema.users.noWa,
        })
        .from(schema.users)
        .where(
          inArray(schema.users.id, [
            actor.id,
            result.updatedClaim.claimantId,
            result.updatedItem.reporterId,
          ]),
        );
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
      const claimantRow = userRows.find((u) => u.id === result.updatedClaim.claimantId);
      const itemNameMap = new Map<number, string>([
        [result.updatedItem.id, result.updatedItem.namaBarang],
      ]);

      const itemPublic = serializePgItemPublic(result.updatedItem, locationMap, userMap);
      const claimPublic: Claim = {
        id: result.updatedClaim.id,
        itemId: result.updatedClaim.itemId,
        claimantId: result.updatedClaim.claimantId,
        buktiKepemilikan: result.updatedClaim.buktiKepemilikan,
        jawabanVerifikasiUser: result.updatedClaim.jawabanVerifikasiUser,
        catatanPetugas: result.updatedClaim.catatanPetugas ?? null,
        statusKlaim: result.updatedClaim.statusKlaim as ClaimStatus,
        createdAt: toIso(result.updatedClaim.createdAt),
        resolvedAt: result.updatedClaim.resolvedAt
          ? toIso(result.updatedClaim.resolvedAt)
          : null,
        jawabanCocok: result.jawabanCocok,
        claimantWa:
          result.updatedClaim.statusKlaim === "APPROVED"
            ? (claimantRow?.noWa ?? null)
            : null,
        item: itemPublic,
        claimant: userMap.get(result.updatedClaim.claimantId),
      };

      const response: ResolveClaimResponse = {
        claim: claimPublic,
        item: itemPublic,
        txId,
        logs: result.insertedLogs.map((l) => serializePgLog(l, itemNameMap, userMap)),
      };
      return res.json(response);
    }

    const response = getMemoryStore().resolveClaimTx(actor, claimId, parsed);
    return res.json(response);
  }),
);

export { ITEM_CATEGORIES, ITEM_STATUSES, ITEM_TYPES };
