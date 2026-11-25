import { performance } from "node:perf_hooks";
import { and, desc, eq, inArray, sql } from "drizzle-orm";
import { Router } from "express";
import { z } from "zod";
import { getDb, getPool, isPostgresActive, schema } from "../../db/index";
import { getMemoryStore } from "../../db/memory-store";
import type {
  CatalogColumnStat,
  CatalogIndexInfo,
  CatalogTableStat,
  ExplainPlanNode,
  ExplainRequest,
  ExplainResponse,
  ExplainScenarioId,
  ItemCategory,
  ItemLog,
  ItemStatus,
  ItemType,
  LabStatsResponse,
  LabWalLogsResponse,
  WalOpType,
} from "../../shared/types";
import { AppError, asyncHandler } from "../middleware/error";

export const labCoreRouter = Router();

// ============================================================================
// Validasi Zod — Query WAL & Request EXPLAIN Ter-whitelist
// ============================================================================

const walOpEnum = z.enum(["BEGIN", "UPDATE", "COMMIT", "ABORT", "CHECKPOINT", "CLR"]);

const walLogsQuerySchema = z.object({
  tx_id: z.string().trim().max(64).optional(),
  txId: z.string().trim().max(64).optional(),
  op_type: walOpEnum.optional(),
  opType: walOpEnum.optional(),
  item_id: z.coerce.number().int().positive().optional(),
  itemId: z.coerce.number().int().positive().optional(),
  limit: z.coerce.number().int().min(1).max(500).optional(),
});

const explainRequestSchema = z.object({
  scenario: z.enum([
    "catalog_filter",
    "location_timeline",
    "items_claims_join",
    "jsonb_attribute",
  ]),
  forceSeqScan: z.boolean().optional().default(false),
  params: z
    .object({
      tipe: z.enum(["HILANG", "TEMUAN"]).optional(),
      status: z.enum(["OPEN", "MATCHED", "CLAIMED", "RETURNED"]).optional(),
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
      attrKey: z
        .string()
        .trim()
        .regex(/^[a-zA-Z0-9_]{1,40}$/, "Nama kunci atribut JSONB tidak valid")
        .optional(),
      attrValue: z.string().trim().min(1).max(80).optional(),
    })
    .optional(),
});

function toIso(d: Date | string): string {
  return d instanceof Date ? d.toISOString() : new Date(d).toISOString();
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

function round3(n: number): number {
  return Math.round(n * 1000) / 1000;
}

// ============================================================================
// 1. GET /api/lab/wal/logs — Audit Log WAL Nyata (Bab 4)
// ============================================================================

labCoreRouter.get(
  "/wal/logs",
  asyncHandler(async (req, res) => {
    const parsed = walLogsQuerySchema.parse(req.query);
    const txId = parsed.tx_id || parsed.txId || undefined;
    const opType = parsed.op_type || parsed.opType || undefined;
    const itemId = parsed.item_id ?? parsed.itemId ?? undefined;
    const limit = parsed.limit ?? 120;

    if (await isPostgresActive()) {
      const db = getDb()!;

      const conditions = [];
      if (txId) conditions.push(eq(schema.itemLogs.txId, txId));
      if (opType) conditions.push(eq(schema.itemLogs.opType, opType));
      if (itemId) conditions.push(eq(schema.itemLogs.itemId, itemId));
      const whereClause = conditions.length > 0 ? and(...conditions) : undefined;

      const rows = await db
        .select()
        .from(schema.itemLogs)
        .where(whereClause)
        .orderBy(desc(schema.itemLogs.lsn))
        .limit(limit);

      const itemIds = Array.from(
        new Set(rows.map((r) => r.itemId).filter((v): v is number => v !== null)),
      );
      const actorIds = Array.from(
        new Set(rows.map((r) => r.actorId).filter((v): v is number => v !== null)),
      );

      const itemNameMap = new Map<number, string>();
      if (itemIds.length > 0) {
        const itemRows = await db
          .select({ id: schema.items.id, namaBarang: schema.items.namaBarang })
          .from(schema.items)
          .where(inArray(schema.items.id, itemIds));
        for (const row of itemRows) {
          itemNameMap.set(row.id, row.namaBarang);
        }
      }

      const actorNameMap = new Map<number, string>();
      if (actorIds.length > 0) {
        const userRows = await db
          .select({ id: schema.users.id, nama: schema.users.nama })
          .from(schema.users)
          .where(inArray(schema.users.id, actorIds));
        for (const row of userRows) {
          actorNameMap.set(row.id, row.nama);
        }
      }

      const [summaryRow] = await db
        .select({
          totalEntries: sql<number>`count(*)::int`,
          latestLsn: sql<number>`coalesce(max(${schema.itemLogs.lsn}), 1000)::int`,
          totalTransactions: sql<number>`count(distinct ${schema.itemLogs.txId})::int`,
          committedTx: sql<number>`count(distinct ${schema.itemLogs.txId}) filter (where ${schema.itemLogs.opType} = 'COMMIT')::int`,
          abortedTx: sql<number>`count(distinct ${schema.itemLogs.txId}) filter (where ${schema.itemLogs.opType} = 'ABORT')::int`,
          checkpoints: sql<number>`count(*) filter (where ${schema.itemLogs.opType} = 'CHECKPOINT')::int`,
          clrCount: sql<number>`count(*) filter (where ${schema.itemLogs.opType} = 'CLR')::int`,
        })
        .from(schema.itemLogs);

      const txRows = await db
        .select({
          txId: schema.itemLogs.txId,
          maxLsn: sql<number>`max(${schema.itemLogs.lsn})::int`,
        })
        .from(schema.itemLogs)
        .groupBy(schema.itemLogs.txId)
        .orderBy(sql`max(${schema.itemLogs.lsn}) desc`)
        .limit(40);

      const logs: ItemLog[] = rows.map((row) => ({
        id: row.id,
        lsn: row.lsn,
        txId: row.txId,
        opType: row.opType as WalOpType,
        itemId: row.itemId ?? null,
        actorId: row.actorId ?? null,
        statusSebelum: row.statusSebelum ?? null,
        statusSesudah: row.statusSesudah ?? null,
        catatan: row.catatan,
        createdAt: toIso(row.createdAt),
        itemNama: row.itemId ? (itemNameMap.get(row.itemId) ?? null) : null,
        actorNama: row.actorId ? (actorNameMap.get(row.actorId) ?? null) : null,
      }));

      const response: LabWalLogsResponse = {
        dbMode: "postgres",
        logs,
        summary: {
          totalEntries: summaryRow?.totalEntries ?? 0,
          latestLsn: summaryRow?.latestLsn ?? 1000,
          totalTransactions: summaryRow?.totalTransactions ?? 0,
          committedTx: summaryRow?.committedTx ?? 0,
          abortedTx: summaryRow?.abortedTx ?? 0,
          checkpoints: summaryRow?.checkpoints ?? 0,
          clrCount: summaryRow?.clrCount ?? 0,
        },
        transactions: txRows.map((r) => r.txId),
      };

      return res.json(response);
    }

    const memoryResult = getMemoryStore().getWalLogs({
      txId,
      opType,
      itemId,
      limit,
    });
    return res.json(memoryResult);
  }),
);

// ============================================================================
// 2. POST /api/lab/explain — Live EXPLAIN (ANALYZE, BUFFERS, FORMAT JSON)
// ============================================================================

interface ScenarioQuerySpec {
  scenario: ExplainScenarioId;
  scenarioLabel: string;
  sql: string;
  displaySql: string;
  values: unknown[];
  normalizedParams: Record<string, unknown>;
}

function buildScenarioSpec(input: ExplainRequest): ScenarioQuerySpec {
  const params = input.params ?? {};

  switch (input.scenario) {
    case "catalog_filter": {
      const tipe: ItemType = params.tipe ?? "TEMUAN";
      const status: ItemStatus = params.status ?? "OPEN";
      const kategori: ItemCategory = params.kategori ?? "Elektronik";
      const querySql = `SELECT id, nama_barang, kategori, tipe, status, location_id, waktu_kejadian
FROM items
WHERE tipe = $1 AND status = $2 AND kategori = $3`;
      return {
        scenario: "catalog_filter",
        scenarioLabel: "Filter Katalog (Composite B-Tree)",
        sql: querySql,
        displaySql: `${querySql};\n-- $1 = '${tipe}', $2 = '${status}', $3 = '${kategori}'`,
        values: [tipe, status, kategori],
        normalizedParams: { tipe, status, kategori },
      };
    }

    case "location_timeline": {
      const locationId = params.locationId ?? 1;
      const querySql = `SELECT id, nama_barang, tipe, status, waktu_kejadian
FROM items
WHERE location_id = $1
ORDER BY waktu_kejadian DESC
LIMIT 25`;
      return {
        scenario: "location_timeline",
        scenarioLabel: "Linimasa Gedung (B-Tree + Sort DESC)",
        sql: querySql,
        displaySql: `${querySql};\n-- $1 = ${locationId}`,
        values: [locationId],
        normalizedParams: { locationId },
      };
    }

    case "items_claims_join": {
      if (params.locationId) {
        const locationId = params.locationId;
        const querySql = `SELECT i.id, i.nama_barang, l.kode_gedung, c.id AS claim_id, c.status_klaim
FROM items i
INNER JOIN claims c ON c.item_id = i.id
INNER JOIN locations l ON l.id = i.location_id
WHERE i.location_id = $1
ORDER BY c.created_at DESC`;
        return {
          scenario: "items_claims_join",
          scenarioLabel: "Join Transaksi (items ⋈ claims ⋈ locations)",
          sql: querySql,
          displaySql: `${querySql};\n-- $1 = ${locationId}`,
          values: [locationId],
          normalizedParams: { locationId },
        };
      }

      const kategori: ItemCategory | undefined = params.kategori;
      if (kategori) {
        const querySql = `SELECT i.id, i.nama_barang, l.kode_gedung, c.id AS claim_id, c.status_klaim
FROM items i
INNER JOIN claims c ON c.item_id = i.id
INNER JOIN locations l ON l.id = i.location_id
WHERE i.kategori = $1
ORDER BY c.created_at DESC`;
        return {
          scenario: "items_claims_join",
          scenarioLabel: "Join Transaksi (items ⋈ claims ⋈ locations)",
          sql: querySql,
          displaySql: `${querySql};\n-- $1 = '${kategori}'`,
          values: [kategori],
          normalizedParams: { kategori },
        };
      }

      const querySql = `SELECT i.id, i.nama_barang, l.kode_gedung, c.id AS claim_id, c.status_klaim
FROM items i
INNER JOIN claims c ON c.item_id = i.id
INNER JOIN locations l ON l.id = i.location_id
WHERE c.status_klaim = $1
ORDER BY c.created_at DESC`;
      return {
        scenario: "items_claims_join",
        scenarioLabel: "Join Transaksi (items ⋈ claims ⋈ locations)",
        sql: querySql,
        displaySql: `${querySql};\n-- $1 = 'PENDING'`,
        values: ["PENDING"],
        normalizedParams: { statusKlaim: "PENDING" },
      };
    }

    case "jsonb_attribute": {
      const attrKey = params.attrKey ?? "warna";
      const attrValue = params.attrValue ?? "Hitam";
      const jsonFilter = JSON.stringify({ [attrKey]: attrValue });
      const querySql = `SELECT id, nama_barang, kategori, atribut_khusus
FROM items
WHERE atribut_khusus @> $1::jsonb`;
      return {
        scenario: "jsonb_attribute",
        scenarioLabel: "Pencarian Atribut JSONB (GIN Index)",
        sql: querySql,
        displaySql: `${querySql};\n-- $1 = '${jsonFilter}'`,
        values: [jsonFilter],
        normalizedParams: { attrKey, attrValue, jsonbContainment: jsonFilter },
      };
    }
  }
}

interface RawPgPlan {
  "Node Type": string;
  "Relation Name"?: string;
  "Index Name"?: string;
  Alias?: string;
  "Startup Cost"?: number;
  "Total Cost"?: number;
  "Plan Rows"?: number;
  "Actual Rows"?: number;
  "Actual Total Time"?: number;
  "Shared Hit Blocks"?: number;
  "Shared Read Blocks"?: number;
  Filter?: string;
  "Index Cond"?: string;
  "Recheck Cond"?: string;
  "Hash Cond"?: string;
  "Join Type"?: string;
  Plans?: RawPgPlan[];
}

function mapPgPlanNode(raw: RawPgPlan): ExplainPlanNode {
  return {
    nodeType: raw["Node Type"] || "Unknown",
    relationName: raw["Relation Name"],
    indexName: raw["Index Name"],
    alias: raw.Alias,
    startupCost: round2(Number(raw["Startup Cost"] ?? 0)),
    totalCost: round2(Number(raw["Total Cost"] ?? 0)),
    planRows: Math.round(Number(raw["Plan Rows"] ?? 0)),
    actualRows: Math.round(Number(raw["Actual Rows"] ?? 0)),
    actualTotalTimeMs: round3(Number(raw["Actual Total Time"] ?? 0)),
    sharedHitBlocks: Math.round(Number(raw["Shared Hit Blocks"] ?? 0)),
    sharedReadBlocks: Math.round(Number(raw["Shared Read Blocks"] ?? 0)),
    filter: raw.Filter,
    indexCond: raw["Index Cond"] ?? raw["Recheck Cond"],
    hashCond: raw["Hash Cond"],
    joinType: raw["Join Type"],
    plans: Array.isArray(raw.Plans) ? raw.Plans.map(mapPgPlanNode) : undefined,
  };
}

function detectPrimaryScanMethod(node: ExplainPlanNode): string {
  const methods: string[] = [];
  let namedIndexMethod: string | null = null;
  const walk = (n: ExplainPlanNode) => {
    const t = n.nodeType;
    if (
      t.includes("Scan") ||
      t.includes("Join") ||
      t.includes("Nested Loop")
    ) {
      if (n.indexName) {
        const label = `${t} (${n.indexName})`;
        methods.push(label);
        if (!namedIndexMethod) namedIndexMethod = label;
      } else {
        methods.push(t);
      }
    }
    if (n.plans) {
      for (const child of n.plans) walk(child);
    }
  };
  walk(node);

  if (namedIndexMethod) return namedIndexMethod;
  const indexScan = methods.find(
    (m) => m.includes("Index") || m.includes("Bitmap"),
  );
  if (indexScan) return indexScan;
  const joinMethod = methods.find(
    (m) => m.includes("Join") || m.includes("Nested Loop"),
  );
  if (joinMethod && methods.length > 1) {
    const leafScan = methods.find((m) => m.includes("Seq Scan"));
    return leafScan ? `${joinMethod} + ${leafScan}` : joinMethod;
  }
  return methods[0] ?? node.nodeType;
}

function runMemoryExplain(
  spec: ScenarioQuerySpec,
  forceSeqScan: boolean,
): ExplainResponse {
  const store = getMemoryStore();
  const allItems = store.getAllPublicItems();
  const allClaims = store.listClaims();
  const allLocations = store.getLocations();
  const locMap = new Map(allLocations.map((l) => [l.id, l]));

  const nItems = allItems.length;
  const bItems = Math.max(4, Math.ceil(nItems / 16));
  const nClaims = allClaims.length;
  const bClaims = Math.max(2, Math.ceil(nClaims / 28));
  const bLocations = 1;

  // Konstanta biaya standar PostgreSQL
  const SEQ_PAGE_COST = 1.0;
  const RANDOM_PAGE_COST = 1.1;
  const CPU_TUPLE_COST = 0.01;
  const CPU_INDEX_TUPLE_COST = 0.005;
  const CPU_OPERATOR_COST = 0.0025;

  const t0 = performance.now();
  let planTree: ExplainPlanNode;
  let rowsReturned = 0;

  if (spec.scenario === "catalog_filter") {
    const tipe = spec.normalizedParams.tipe as ItemType;
    const status = spec.normalizedParams.status as ItemStatus;
    const kategori = spec.normalizedParams.kategori as ItemCategory;

    const matched = allItems.filter(
      (i) => i.tipe === tipe && i.status === status && i.kategori === kategori,
    );
    rowsReturned = matched.length;
    const elapsedMs = Math.max(0.04, performance.now() - t0);

    if (forceSeqScan) {
      const totalCost = round2(
        bItems * SEQ_PAGE_COST + nItems * (CPU_TUPLE_COST + 3 * CPU_OPERATOR_COST),
      );
      const actualMs = round3(elapsedMs + bItems * 0.045);
      planTree = {
        nodeType: "Seq Scan",
        relationName: "items",
        alias: "items",
        startupCost: 0,
        totalCost,
        planRows: Math.max(1, rowsReturned),
        actualRows: rowsReturned,
        actualTotalTimeMs: actualMs,
        sharedHitBlocks: bItems,
        sharedReadBlocks: 0,
        filter: `((tipe = '${tipe}') AND (status = '${status}') AND (kategori = '${kategori}'))`,
      };
    } else {
      const idxBlocks = 2; // root + leaf B-Tree
      const heapBlocks = Math.max(1, Math.min(bItems, Math.ceil(rowsReturned / 8) + 1));
      const startupCost = round2(0.14);
      const totalCost = round2(
        startupCost +
          heapBlocks * RANDOM_PAGE_COST +
          Math.max(1, rowsReturned) * (CPU_TUPLE_COST + CPU_INDEX_TUPLE_COST),
      );
      const actualMs = round3(Math.max(0.035, elapsedMs * 0.42 + idxBlocks * 0.018));
      planTree = {
        nodeType: "Index Scan",
        relationName: "items",
        indexName: "idx_items_tipe_status_kategori",
        alias: "items",
        startupCost,
        totalCost,
        planRows: Math.max(1, rowsReturned),
        actualRows: rowsReturned,
        actualTotalTimeMs: actualMs,
        sharedHitBlocks: idxBlocks + heapBlocks,
        sharedReadBlocks: 0,
        indexCond: `((tipe = '${tipe}') AND (status = '${status}') AND (kategori = '${kategori}'))`,
      };
    }
  } else if (spec.scenario === "location_timeline") {
    const locationId = spec.normalizedParams.locationId as number;
    const matched = allItems
      .filter((i) => i.locationId === locationId)
      .sort(
        (a, b) =>
          new Date(b.waktuKejadian).getTime() - new Date(a.waktuKejadian).getTime(),
      );
    const limited = matched.slice(0, 25);
    rowsReturned = limited.length;
    const elapsedMs = Math.max(0.04, performance.now() - t0);

    if (forceSeqScan) {
      const scanCost = round2(
        bItems * SEQ_PAGE_COST + nItems * (CPU_TUPLE_COST + CPU_OPERATOR_COST),
      );
      const sortStartup = round2(
        scanCost + Math.max(1, matched.length) * Math.log2(Math.max(2, matched.length)) * CPU_OPERATOR_COST * 2,
      );
      const sortTotal = round2(sortStartup + rowsReturned * CPU_OPERATOR_COST);
      const scanMs = round3(elapsedMs + bItems * 0.042);
      const sortMs = round3(scanMs + matched.length * 0.008);

      planTree = {
        nodeType: "Limit",
        startupCost: sortStartup,
        totalCost: round2(sortTotal + 0.05),
        planRows: rowsReturned,
        actualRows: rowsReturned,
        actualTotalTimeMs: round3(sortMs + 0.015),
        sharedHitBlocks: bItems,
        sharedReadBlocks: 0,
        plans: [
          {
            nodeType: "Sort",
            startupCost: sortStartup,
            totalCost: sortTotal,
            planRows: matched.length,
            actualRows: rowsReturned,
            actualTotalTimeMs: sortMs,
            sharedHitBlocks: bItems,
            sharedReadBlocks: 0,
            filter: "Sort Key: waktu_kejadian DESC (top-N heapsort)",
            plans: [
              {
                nodeType: "Seq Scan",
                relationName: "items",
                alias: "items",
                startupCost: 0,
                totalCost: scanCost,
                planRows: matched.length,
                actualRows: matched.length,
                actualTotalTimeMs: scanMs,
                sharedHitBlocks: bItems,
                sharedReadBlocks: 0,
                filter: `(location_id = ${locationId})`,
              },
            ],
          },
        ],
      };
    } else {
      const idxBlocks = 2;
      const heapBlocks = Math.max(1, Math.min(bItems, Math.ceil(rowsReturned / 6)));
      const scanStartup = 0.14;
      const scanTotal = round2(
        scanStartup +
          heapBlocks * RANDOM_PAGE_COST +
          Math.max(1, rowsReturned) * (CPU_TUPLE_COST + CPU_INDEX_TUPLE_COST),
      );
      const scanMs = round3(Math.max(0.038, elapsedMs * 0.45 + 0.04));

      planTree = {
        nodeType: "Limit",
        startupCost: scanStartup,
        totalCost: round2(scanTotal + 0.02),
        planRows: rowsReturned,
        actualRows: rowsReturned,
        actualTotalTimeMs: round3(scanMs + 0.012),
        sharedHitBlocks: idxBlocks + heapBlocks,
        sharedReadBlocks: 0,
        plans: [
          {
            nodeType: "Index Scan",
            relationName: "items",
            indexName: "idx_items_location_waktu_desc",
            alias: "items",
            startupCost: scanStartup,
            totalCost: scanTotal,
            planRows: rowsReturned,
            actualRows: rowsReturned,
            actualTotalTimeMs: scanMs,
            sharedHitBlocks: idxBlocks + heapBlocks,
            sharedReadBlocks: 0,
            indexCond: `(location_id = ${locationId})`,
          },
        ],
      };
    }
  } else if (spec.scenario === "items_claims_join") {
    const locationId = spec.normalizedParams.locationId as number | undefined;
    const kategori = spec.normalizedParams.kategori as ItemCategory | undefined;

    const filteredItems = allItems.filter((i) => {
      if (locationId && i.locationId !== locationId) return false;
      if (kategori && i.kategori !== kategori) return false;
      return true;
    });
    const itemById = new Map(filteredItems.map((i) => [i.id, i]));

    const joined = allClaims
      .filter((c) => {
        const it = itemById.get(c.itemId);
        if (!it) return false;
        if (!locationId && !kategori) {
          return c.statusKlaim === "PENDING";
        }
        return true;
      })
      .map((c) => {
        const it = itemById.get(c.itemId)!;
        const loc = locMap.get(it.locationId);
        return { c, it, loc };
      })
      .sort(
        (a, b) =>
          new Date(b.c.createdAt).getTime() - new Date(a.c.createdAt).getTime(),
      );

    rowsReturned = joined.length;
    const elapsedMs = Math.max(0.06, performance.now() - t0);

    const locNode: ExplainPlanNode = {
      nodeType: "Seq Scan",
      relationName: "locations",
      alias: "l",
      startupCost: 0,
      totalCost: round2(bLocations + allLocations.length * CPU_TUPLE_COST),
      planRows: allLocations.length,
      actualRows: allLocations.length,
      actualTotalTimeMs: 0.025,
      sharedHitBlocks: bLocations,
      sharedReadBlocks: 0,
    };

    if (forceSeqScan) {
      const itemsScanCost = round2(
        bItems * SEQ_PAGE_COST + nItems * (CPU_TUPLE_COST + CPU_OPERATOR_COST),
      );
      const claimsScanCost = round2(
        bClaims * SEQ_PAGE_COST + nClaims * (CPU_TUPLE_COST + CPU_OPERATOR_COST),
      );
      const innerJoinCost = round2(
        itemsScanCost + claimsScanCost + (filteredItems.length + nClaims) * CPU_OPERATOR_COST * 2,
      );
      const outerJoinCost = round2(
        innerJoinCost + locNode.totalCost + rowsReturned * CPU_OPERATOR_COST * 2,
      );
      const totalCost = round2(outerJoinCost + Math.max(1, rowsReturned) * 0.04);
      const totalBlocks = bItems + bClaims + bLocations;
      const totalMs = round3(elapsedMs + totalBlocks * 0.048);

      planTree = {
        nodeType: "Sort",
        startupCost: round2(outerJoinCost + 0.12),
        totalCost,
        planRows: Math.max(1, rowsReturned),
        actualRows: rowsReturned,
        actualTotalTimeMs: totalMs,
        sharedHitBlocks: totalBlocks,
        sharedReadBlocks: 0,
        filter: "Sort Key: c.created_at DESC",
        plans: [
          {
            nodeType: "Hash Join",
            joinType: "Inner",
            hashCond: "(i.location_id = l.id)",
            startupCost: round2(locNode.totalCost + 0.1),
            totalCost: outerJoinCost,
            planRows: Math.max(1, rowsReturned),
            actualRows: rowsReturned,
            actualTotalTimeMs: round3(totalMs * 0.9),
            sharedHitBlocks: totalBlocks,
            sharedReadBlocks: 0,
            plans: [
              {
                nodeType: "Hash Join",
                joinType: "Inner",
                hashCond: "(c.item_id = i.id)",
                startupCost: round2(itemsScanCost + 0.1),
                totalCost: innerJoinCost,
                planRows: Math.max(1, rowsReturned),
                actualRows: rowsReturned,
                actualTotalTimeMs: round3(totalMs * 0.78),
                sharedHitBlocks: bItems + bClaims,
                sharedReadBlocks: 0,
                plans: [
                  {
                    nodeType: "Seq Scan",
                    relationName: "claims",
                    alias: "c",
                    startupCost: 0,
                    totalCost: claimsScanCost,
                    planRows: nClaims,
                    actualRows: nClaims,
                    actualTotalTimeMs: round3(totalMs * 0.25),
                    sharedHitBlocks: bClaims,
                    sharedReadBlocks: 0,
                    filter:
                      !locationId && !kategori
                        ? "(status_klaim = 'PENDING'::text)"
                        : undefined,
                  },
                  {
                    nodeType: "Hash",
                    startupCost: itemsScanCost,
                    totalCost: itemsScanCost,
                    planRows: filteredItems.length,
                    actualRows: filteredItems.length,
                    actualTotalTimeMs: round3(totalMs * 0.45),
                    sharedHitBlocks: bItems,
                    sharedReadBlocks: 0,
                    plans: [
                      {
                        nodeType: "Seq Scan",
                        relationName: "items",
                        alias: "i",
                        startupCost: 0,
                        totalCost: itemsScanCost,
                        planRows: filteredItems.length,
                        actualRows: filteredItems.length,
                        actualTotalTimeMs: round3(totalMs * 0.42),
                        sharedHitBlocks: bItems,
                        sharedReadBlocks: 0,
                        filter: locationId
                          ? `(location_id = ${locationId})`
                          : kategori
                            ? `(kategori = '${kategori}')`
                            : undefined,
                      },
                    ],
                  },
                ],
              },
              {
                nodeType: "Hash",
                startupCost: locNode.totalCost,
                totalCost: locNode.totalCost,
                planRows: allLocations.length,
                actualRows: allLocations.length,
                actualTotalTimeMs: 0.035,
                sharedHitBlocks: bLocations,
                sharedReadBlocks: 0,
                plans: [locNode],
              },
            ],
          },
        ],
      };
    } else {
      const targetRowBasis =
        !locationId && !kategori ? Math.max(1, rowsReturned) : filteredItems.length;
      const itemsIdxBlocks = Math.max(
        2,
        Math.min(bItems, Math.ceil(targetRowBasis / 10) + 1),
      );
      const claimsIdxBlocks = Math.max(
        2,
        Math.min(bClaims + 1, Math.ceil(Math.max(1, rowsReturned) / 8) + 1),
      );
      const itemsCost = round2(
        0.15 + itemsIdxBlocks * RANDOM_PAGE_COST + targetRowBasis * CPU_TUPLE_COST,
      );
      const claimsCost = round2(
        0.14 + claimsIdxBlocks * RANDOM_PAGE_COST + Math.max(1, rowsReturned) * CPU_TUPLE_COST,
      );
      const nlJoinCost = round2(itemsCost + claimsCost + Math.max(1, rowsReturned) * CPU_OPERATOR_COST);
      const outerJoinCost = round2(nlJoinCost + locNode.totalCost + Math.max(1, rowsReturned) * CPU_OPERATOR_COST);
      const totalCost = round2(outerJoinCost + Math.max(1, rowsReturned) * 0.03);
      const totalBlocks = itemsIdxBlocks + claimsIdxBlocks + bLocations;
      const totalMs = round3(Math.max(0.08, elapsedMs * 0.55 + totalBlocks * 0.018));

      planTree = {
        nodeType: "Sort",
        startupCost: round2(outerJoinCost + 0.08),
        totalCost,
        planRows: Math.max(1, rowsReturned),
        actualRows: rowsReturned,
        actualTotalTimeMs: totalMs,
        sharedHitBlocks: totalBlocks,
        sharedReadBlocks: 0,
        filter: "Sort Key: c.created_at DESC",
        plans: [
          {
            nodeType: "Hash Join",
            joinType: "Inner",
            hashCond: "(i.location_id = l.id)",
            startupCost: round2(locNode.totalCost + 0.06),
            totalCost: outerJoinCost,
            planRows: Math.max(1, rowsReturned),
            actualRows: rowsReturned,
            actualTotalTimeMs: round3(totalMs * 0.88),
            sharedHitBlocks: totalBlocks,
            sharedReadBlocks: 0,
            plans: [
              {
                nodeType: "Nested Loop",
                joinType: "Inner",
                startupCost: 0.29,
                totalCost: nlJoinCost,
                planRows: Math.max(1, rowsReturned),
                actualRows: rowsReturned,
                actualTotalTimeMs: round3(totalMs * 0.72),
                sharedHitBlocks: itemsIdxBlocks + claimsIdxBlocks,
                sharedReadBlocks: 0,
                plans: [
                  {
                    nodeType: "Index Scan",
                    relationName: "items",
                    indexName: locationId
                      ? "idx_items_location_waktu_desc"
                      : kategori
                        ? "idx_items_tipe_status_kategori"
                        : "items_pkey",
                    alias: "i",
                    startupCost: 0.15,
                    totalCost: itemsCost,
                    planRows: filteredItems.length,
                    actualRows: filteredItems.length,
                    actualTotalTimeMs: round3(totalMs * 0.35),
                    sharedHitBlocks: itemsIdxBlocks,
                    sharedReadBlocks: 0,
                    indexCond: locationId
                      ? `(location_id = ${locationId})`
                      : kategori
                        ? `(kategori = '${kategori}')`
                        : undefined,
                  },
                  {
                    nodeType: "Index Scan",
                    relationName: "claims",
                    indexName: "idx_claims_item_status",
                    alias: "c",
                    startupCost: 0.14,
                    totalCost: claimsCost,
                    planRows: Math.max(1, rowsReturned),
                    actualRows: rowsReturned,
                    actualTotalTimeMs: round3(totalMs * 0.32),
                    sharedHitBlocks: claimsIdxBlocks,
                    sharedReadBlocks: 0,
                    indexCond: "(item_id = i.id)",
                  },
                ],
              },
              {
                nodeType: "Hash",
                startupCost: locNode.totalCost,
                totalCost: locNode.totalCost,
                planRows: allLocations.length,
                actualRows: allLocations.length,
                actualTotalTimeMs: 0.028,
                sharedHitBlocks: bLocations,
                sharedReadBlocks: 0,
                plans: [locNode],
              },
            ],
          },
        ],
      };
    }
  } else {
    // jsonb_attribute
    const attrKey = spec.normalizedParams.attrKey as string;
    const attrValue = spec.normalizedParams.attrValue as string;
    const jsonFilter = spec.normalizedParams.jsonbContainment as string;

    const matched = allItems.filter((item) => {
      const val = item.atributKhusus?.[attrKey];
      if (val === undefined || val === null) return false;
      return String(val).toLowerCase() === attrValue.toLowerCase();
    });
    rowsReturned = matched.length;
    const elapsedMs = Math.max(0.05, performance.now() - t0);

    if (forceSeqScan) {
      const totalCost = round2(
        bItems * SEQ_PAGE_COST + nItems * (CPU_TUPLE_COST + 4 * CPU_OPERATOR_COST),
      );
      const actualMs = round3(elapsedMs + bItems * 0.052);
      planTree = {
        nodeType: "Seq Scan",
        relationName: "items",
        alias: "items",
        startupCost: 0,
        totalCost,
        planRows: Math.max(1, rowsReturned),
        actualRows: rowsReturned,
        actualTotalTimeMs: actualMs,
        sharedHitBlocks: bItems,
        sharedReadBlocks: 0,
        filter: `(atribut_khusus @> '${jsonFilter}'::jsonb)`,
      };
    } else {
      const ginBlocks = 2;
      const heapBlocks = Math.max(1, Math.min(bItems, Math.ceil(rowsReturned / 7) + 1));
      const idxCost = round2(1.45 + Math.max(1, rowsReturned) * CPU_INDEX_TUPLE_COST);
      const totalCost = round2(
        idxCost + heapBlocks * RANDOM_PAGE_COST + Math.max(1, rowsReturned) * CPU_TUPLE_COST,
      );
      const idxMs = round3(Math.max(0.025, elapsedMs * 0.25));
      const heapMs = round3(idxMs + heapBlocks * 0.02);

      planTree = {
        nodeType: "Bitmap Heap Scan",
        relationName: "items",
        alias: "items",
        startupCost: idxCost,
        totalCost,
        planRows: Math.max(1, rowsReturned),
        actualRows: rowsReturned,
        actualTotalTimeMs: heapMs,
        sharedHitBlocks: ginBlocks + heapBlocks,
        sharedReadBlocks: 0,
        indexCond: `(atribut_khusus @> '${jsonFilter}'::jsonb)`,
        plans: [
          {
            nodeType: "Bitmap Index Scan",
            indexName: "idx_items_atribut_khusus_gin",
            startupCost: 0,
            totalCost: idxCost,
            planRows: Math.max(1, rowsReturned),
            actualRows: rowsReturned,
            actualTotalTimeMs: idxMs,
            sharedHitBlocks: ginBlocks,
            sharedReadBlocks: 0,
            indexCond: `(atribut_khusus @> '${jsonFilter}'::jsonb)`,
          },
        ],
      };
    }
  }

  const planningTimeMs = round3(0.08 + (spec.scenario === "items_claims_join" ? 0.14 : 0.05));

  return {
    dbMode: "memory",
    scenario: spec.scenario,
    scenarioLabel: spec.scenarioLabel,
    forceSeqScan,
    sql: spec.displaySql,
    params: spec.normalizedParams,
    executionTimeMs: planTree.actualTotalTimeMs,
    planningTimeMs,
    startupCost: planTree.startupCost,
    totalCost: planTree.totalCost,
    rowsReturned,
    sharedHitBlocks: planTree.sharedHitBlocks,
    sharedReadBlocks: planTree.sharedReadBlocks,
    scanMethod: detectPrimaryScanMethod(planTree),
    planTree,
    rawPlan: [
      {
        Plan: planTree,
        "Planning Time": planningTimeMs,
        "Execution Time": planTree.actualTotalTimeMs,
      },
    ],
  };
}

labCoreRouter.post(
  "/explain",
  asyncHandler(async (req, res) => {
    const parsed = explainRequestSchema.parse(req.body);
    const spec = buildScenarioSpec(parsed);

    if (await isPostgresActive()) {
      const pool = getPool();
      if (!pool) {
        return res.json(runMemoryExplain(spec, parsed.forceSeqScan));
      }

      const client = await pool.connect();
      try {
        // Transaksi READ ONLY — 100% aman pada Supabase Supavisor Transaction Pooler
        await client.query("BEGIN READ ONLY");
        await client.query("SET LOCAL statement_timeout = '4000ms'");

        if (parsed.forceSeqScan) {
          await client.query("SET LOCAL enable_indexscan = off");
          await client.query("SET LOCAL enable_bitmapscan = off");
          await client.query("SET LOCAL enable_indexonlyscan = off");
        } else {
          await client.query("SET LOCAL enable_indexscan = on");
          await client.query("SET LOCAL enable_bitmapscan = on");
          await client.query("SET LOCAL enable_indexonlyscan = on");
          await client.query("SET LOCAL random_page_cost = 1.0");
        }

        const explainSql = `EXPLAIN (ANALYZE, BUFFERS, FORMAT JSON) ${spec.sql}`;
        const result = await client.query(explainSql, spec.values);

        const rawPlanArr = result.rows?.[0]?.["QUERY PLAN"] as
          | Array<{
              Plan: RawPgPlan;
              "Planning Time"?: number;
              "Execution Time"?: number;
            }>
          | undefined;

        const top = rawPlanArr?.[0];
        if (!top?.Plan) {
          throw new AppError(
            500,
            "EXPLAIN_PARSE_ERROR",
            "PostgreSQL tidak mengembalikan struktur rencana eksekusi JSON.",
          );
        }

        const planTree = mapPgPlanNode(top.Plan);
        const executionTimeMs = round3(
          Number(top["Execution Time"] ?? planTree.actualTotalTimeMs),
        );
        const planningTimeMs = round3(Number(top["Planning Time"] ?? 0));

        const response: ExplainResponse = {
          dbMode: "postgres",
          scenario: spec.scenario,
          scenarioLabel: spec.scenarioLabel,
          forceSeqScan: parsed.forceSeqScan,
          sql: spec.displaySql,
          params: spec.normalizedParams,
          executionTimeMs,
          planningTimeMs,
          startupCost: planTree.startupCost,
          totalCost: planTree.totalCost,
          rowsReturned: planTree.actualRows,
          sharedHitBlocks: planTree.sharedHitBlocks,
          sharedReadBlocks: planTree.sharedReadBlocks,
          scanMethod: detectPrimaryScanMethod(planTree),
          planTree,
          rawPlan: rawPlanArr,
        };

        return res.json(response);
      } finally {
        try {
          await client.query("ROLLBACK");
        } catch {
          // Abaikan bila koneksi sudah tertutup
        } finally {
          client.release();
        }
      }
    }

    return res.json(runMemoryExplain(spec, parsed.forceSeqScan));
  }),
);

// ============================================================================
// 3. GET /api/lab/stats — Statistik Katalog DBMS (pg_class, pg_stats, pg_indexes)
// ============================================================================

const TARGET_TABLES = ["items", "claims", "locations", "item_logs"] as const;

function parseIndexDefinition(indexdef: string): { indexType: string; columns: string } {
  const usingMatch = indexdef.match(/USING\s+([a-zA-Z0-9_]+)/i);
  const indexType = (usingMatch?.[1] ?? "btree").toUpperCase();
  const colsMatch = indexdef.match(/USING\s+[a-zA-Z0-9_]+\s*\((.+)\)/i);
  const columns = colsMatch?.[1]?.trim() ?? "";
  return { indexType, columns };
}

const SCHEMA_INDEXES_FALLBACK: Record<(typeof TARGET_TABLES)[number], CatalogIndexInfo[]> = {
  items: [
    {
      indexName: "items_pkey",
      indexType: "BTREE",
      columns: "id",
      definition: "CREATE UNIQUE INDEX items_pkey ON public.items USING btree (id)",
    },
    {
      indexName: "idx_items_tipe_status_kategori",
      indexType: "BTREE",
      columns: "tipe, status, kategori",
      definition:
        "CREATE INDEX idx_items_tipe_status_kategori ON public.items USING btree (tipe, status, kategori)",
    },
    {
      indexName: "idx_items_location_waktu_desc",
      indexType: "BTREE",
      columns: "location_id, waktu_kejadian DESC",
      definition:
        "CREATE INDEX idx_items_location_waktu_desc ON public.items USING btree (location_id, waktu_kejadian DESC)",
    },
    {
      indexName: "idx_items_atribut_khusus_gin",
      indexType: "GIN",
      columns: "atribut_khusus",
      definition:
        "CREATE INDEX idx_items_atribut_khusus_gin ON public.items USING gin (atribut_khusus)",
    },
  ],
  claims: [
    {
      indexName: "claims_pkey",
      indexType: "BTREE",
      columns: "id",
      definition: "CREATE UNIQUE INDEX claims_pkey ON public.claims USING btree (id)",
    },
    {
      indexName: "idx_claims_item_status",
      indexType: "BTREE",
      columns: "item_id, status_klaim",
      definition:
        "CREATE INDEX idx_claims_item_status ON public.claims USING btree (item_id, status_klaim)",
    },
    {
      indexName: "idx_claims_claimant",
      indexType: "BTREE",
      columns: "claimant_id",
      definition: "CREATE INDEX idx_claims_claimant ON public.claims USING btree (claimant_id)",
    },
  ],
  locations: [
    {
      indexName: "locations_pkey",
      indexType: "BTREE",
      columns: "id",
      definition: "CREATE UNIQUE INDEX locations_pkey ON public.locations USING btree (id)",
    },
    {
      indexName: "locations_kode_gedung_unique",
      indexType: "BTREE",
      columns: "kode_gedung",
      definition:
        "CREATE UNIQUE INDEX locations_kode_gedung_unique ON public.locations USING btree (kode_gedung)",
    },
    {
      indexName: "idx_locations_zona",
      indexType: "BTREE",
      columns: "fakultas_zona",
      definition:
        "CREATE INDEX idx_locations_zona ON public.locations USING btree (fakultas_zona)",
    },
  ],
  item_logs: [
    {
      indexName: "item_logs_pkey",
      indexType: "BTREE",
      columns: "id",
      definition: "CREATE UNIQUE INDEX item_logs_pkey ON public.item_logs USING btree (id)",
    },
    {
      indexName: "item_logs_lsn_unique",
      indexType: "BTREE",
      columns: "lsn",
      definition:
        "CREATE UNIQUE INDEX item_logs_lsn_unique ON public.item_logs USING btree (lsn)",
    },
    {
      indexName: "idx_item_logs_item_lsn",
      indexType: "BTREE",
      columns: "item_id, lsn",
      definition:
        "CREATE INDEX idx_item_logs_item_lsn ON public.item_logs USING btree (item_id, lsn)",
    },
    {
      indexName: "idx_item_logs_tx_id",
      indexType: "BTREE",
      columns: "tx_id",
      definition: "CREATE INDEX idx_item_logs_tx_id ON public.item_logs USING btree (tx_id)",
    },
  ],
};

function computeColumnStat<T>(
  rows: T[],
  columnName: string,
  getter: (row: T) => unknown,
): CatalogColumnStat {
  if (rows.length === 0) {
    return { columnName, nDistinct: 0, nullFrac: 0 };
  }
  let nullCount = 0;
  const distinct = new Set<string>();
  for (const r of rows) {
    const val = getter(r);
    if (val === null || val === undefined || val === "") {
      nullCount++;
    } else {
      distinct.add(String(val));
    }
  }
  return {
    columnName,
    nDistinct: distinct.size,
    nullFrac: round3(nullCount / rows.length),
  };
}

function buildMemoryStats(): LabStatsResponse {
  const store = getMemoryStore();
  const allItems = store.getAllPublicItems();
  const allClaims = store.listClaims();
  const allLocations = store.getLocations();
  const walLogs = store.getWalLogs({ limit: 500 });

  const itemPages = Math.max(4, Math.ceil(allItems.length / 16));
  const claimPages = Math.max(2, Math.ceil(allClaims.length / 28));
  const locPages = 1;
  const logPages = Math.max(3, Math.ceil(walLogs.summary.totalEntries / 34));

  const tables: CatalogTableStat[] = [
    {
      tableName: "items",
      rowCount: allItems.length,
      pageCount: itemPages,
      sizeBytes: itemPages * 8192,
      indexes: SCHEMA_INDEXES_FALLBACK.items,
      columnStats: [
        computeColumnStat(allItems, "tipe", (r) => r.tipe),
        computeColumnStat(allItems, "status", (r) => r.status),
        computeColumnStat(allItems, "kategori", (r) => r.kategori),
        computeColumnStat(allItems, "location_id", (r) => r.locationId),
        computeColumnStat(allItems, "reporter_id", (r) => r.reporterId),
        computeColumnStat(allItems, "foto_url", (r) => r.fotoUrl),
      ],
    },
    {
      tableName: "claims",
      rowCount: allClaims.length,
      pageCount: claimPages,
      sizeBytes: claimPages * 8192,
      indexes: SCHEMA_INDEXES_FALLBACK.claims,
      columnStats: [
        computeColumnStat(allClaims, "status_klaim", (r) => r.statusKlaim),
        computeColumnStat(allClaims, "item_id", (r) => r.itemId),
        computeColumnStat(allClaims, "claimant_id", (r) => r.claimantId),
        computeColumnStat(allClaims, "resolved_at", (r) => r.resolvedAt),
      ],
    },
    {
      tableName: "locations",
      rowCount: allLocations.length,
      pageCount: locPages,
      sizeBytes: locPages * 8192,
      indexes: SCHEMA_INDEXES_FALLBACK.locations,
      columnStats: [
        computeColumnStat(allLocations, "kode_gedung", (r) => r.kodeGedung),
        computeColumnStat(allLocations, "fakultas_zona", (r) => r.fakultasZona),
      ],
    },
    {
      tableName: "item_logs",
      rowCount: walLogs.summary.totalEntries,
      pageCount: logPages,
      sizeBytes: logPages * 8192,
      indexes: SCHEMA_INDEXES_FALLBACK.item_logs,
      columnStats: [
        computeColumnStat(walLogs.logs, "op_type", (r) => r.opType),
        computeColumnStat(walLogs.logs, "tx_id", (r) => r.txId),
        computeColumnStat(walLogs.logs, "item_id", (r) => r.itemId),
        computeColumnStat(walLogs.logs, "status_sesudah", (r) => r.statusSesudah),
      ],
    },
  ];

  return {
    dbMode: "memory",
    tables,
  };
}

const CURATED_PG_COLUMNS: Record<(typeof TARGET_TABLES)[number], readonly string[]> = {
  items: ["tipe", "status", "kategori", "location_id", "reporter_id", "foto_url"],
  claims: ["status_klaim", "item_id", "claimant_id", "resolved_at"],
  locations: ["kode_gedung", "fakultas_zona"],
  item_logs: ["op_type", "tx_id", "item_id", "status_sesudah"],
};

labCoreRouter.get(
  "/stats",
  asyncHandler(async (_req, res) => {
    if (await isPostgresActive()) {
      const pool = getPool();
      if (!pool) {
        return res.json(buildMemoryStats());
      }

      const [classRes, indexRes, statsRes, exactCountsRes] = await Promise.all([
        pool.query<{
          table_name: string;
          reltuples: string;
          relpages: number;
          size_bytes: string;
        }>(
          `SELECT
             c.relname AS table_name,
             c.reltuples::text AS reltuples,
             c.relpages::int AS relpages,
             pg_relation_size(c.oid)::text AS size_bytes
           FROM pg_class c
           JOIN pg_namespace n ON n.oid = c.relnamespace
           WHERE n.nspname = 'public'
             AND c.relname = ANY($1::text[])`,
          [TARGET_TABLES],
        ),
        pool.query<{
          tablename: string;
          indexname: string;
          indexdef: string;
        }>(
          `SELECT tablename, indexname, indexdef
           FROM pg_indexes
           WHERE schemaname = 'public'
             AND tablename = ANY($1::text[])
           ORDER BY tablename, indexname`,
          [TARGET_TABLES],
        ),
        pool.query<{
          tablename: string;
          attname: string;
          n_distinct: number;
          null_frac: number;
        }>(
          `SELECT tablename, attname, n_distinct, null_frac
           FROM pg_stats
           WHERE schemaname = 'public'
             AND tablename = ANY($1::text[])
             AND attname <> 'jawaban_rahasia_hash'
           ORDER BY tablename, attname`,
          [TARGET_TABLES],
        ),
        pool.query<{
          items_cnt: number;
          claims_cnt: number;
          locations_cnt: number;
          item_logs_cnt: number;
        }>(
          `SELECT
             (SELECT count(*)::int FROM items) AS items_cnt,
             (SELECT count(*)::int FROM claims) AS claims_cnt,
             (SELECT count(*)::int FROM locations) AS locations_cnt,
             (SELECT count(*)::int FROM item_logs) AS item_logs_cnt`,
        ),
      ]);

      const exactRowMap: Record<(typeof TARGET_TABLES)[number], number> = {
        items: exactCountsRes.rows[0]?.items_cnt ?? 0,
        claims: exactCountsRes.rows[0]?.claims_cnt ?? 0,
        locations: exactCountsRes.rows[0]?.locations_cnt ?? 0,
        item_logs: exactCountsRes.rows[0]?.item_logs_cnt ?? 0,
      };

      const classMap = new Map(classRes.rows.map((r) => [r.table_name, r]));
      const indexesByTable = new Map<string, CatalogIndexInfo[]>();
      for (const idx of indexRes.rows) {
        const { indexType, columns } = parseIndexDefinition(idx.indexdef);
        const list = indexesByTable.get(idx.tablename) ?? [];
        list.push({
          indexName: idx.indexname,
          indexType,
          columns,
          definition: idx.indexdef,
        });
        indexesByTable.set(idx.tablename, list);
      }

      const statsByTable = new Map<string, CatalogColumnStat[]>();
      for (const st of statsRes.rows) {
        const tbl = st.tablename as (typeof TARGET_TABLES)[number];
        const allowedCols = CURATED_PG_COLUMNS[tbl];
        if (allowedCols && !allowedCols.includes(st.attname)) continue;

        const rowCount = exactRowMap[tbl] || 1;
        const rawDistinct = Number(st.n_distinct ?? 0);
        const resolvedDistinct =
          rawDistinct < 0
            ? Math.max(1, Math.round(Math.abs(rawDistinct) * rowCount))
            : Math.round(rawDistinct);

        const list = statsByTable.get(st.tablename) ?? [];
        list.push({
          columnName: st.attname,
          nDistinct: resolvedDistinct,
          nullFrac: round3(Number(st.null_frac ?? 0)),
        });
        statsByTable.set(st.tablename, list);
      }

      // Fallback hitungan V(A,r) langsung bila ANALYZE belum sempat mengisi pg_stats di database baru
      if ((statsByTable.get("items")?.length ?? 0) === 0) {
        const distinctRes = await pool.query<{
          d_tipe: number;
          d_status: number;
          d_kategori: number;
          d_loc: number;
          d_rep: number;
        }>(
          `SELECT
             count(distinct tipe)::int AS d_tipe,
             count(distinct status)::int AS d_status,
             count(distinct kategori)::int AS d_kategori,
             count(distinct location_id)::int AS d_loc,
             count(distinct reporter_id)::int AS d_rep
           FROM items`,
        );
        const d = distinctRes.rows[0];
        if (d) {
          statsByTable.set("items", [
            { columnName: "tipe", nDistinct: d.d_tipe, nullFrac: 0 },
            { columnName: "status", nDistinct: d.d_status, nullFrac: 0 },
            { columnName: "kategori", nDistinct: d.d_kategori, nullFrac: 0 },
            { columnName: "location_id", nDistinct: d.d_loc, nullFrac: 0 },
            { columnName: "reporter_id", nDistinct: d.d_rep, nullFrac: 0 },
          ]);
        }
      }

      const tables: CatalogTableStat[] = TARGET_TABLES.map((tableName) => {
        const cls = classMap.get(tableName);
        const rowCount = exactRowMap[tableName];
        const rawPages = Number(cls?.relpages ?? 0);
        const sizeBytes = Math.max(8192, Number(cls?.size_bytes ?? 8192));
        const pageCount =
          rawPages > 0 ? rawPages : Math.max(1, Math.ceil(sizeBytes / 8192));

        return {
          tableName,
          rowCount,
          pageCount,
          sizeBytes,
          indexes: indexesByTable.get(tableName) ?? SCHEMA_INDEXES_FALLBACK[tableName],
          columnStats: statsByTable.get(tableName) ?? [],
        };
      });

      const response: LabStatsResponse = {
        dbMode: "postgres",
        tables,
      };
      return res.json(response);
    }

    return res.json(buildMemoryStats());
  }),
);
