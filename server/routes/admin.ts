import { Router } from "express";
import { z } from "zod";
import { getPool, isPostgresActive } from "../../db/index.js";
import { getMemoryStore } from "../../db/memory-store.js";
import {
  buildReportSqlPreview,
  ensureReportSqlFunction,
} from "../../db/sql-functions.js";
import type {
  AdminAnalyticsResponse,
  AdminAuditLogsResponse,
  AdminBuildingRankRow,
  AdminCubeRow,
  AdminDiagnosticsResponse,
  AdminExplainPreset,
  AdminExplainPresetId,
  AdminExplainResultResponse,
  AdminExportFormat,
  AdminExportPreviewResponse,
  AdminIndexInfo,
  AdminMonthlyTrendRow,
  AdminReportFilters,
  AdminReportResponse,
  AdminReportRow,
  AdminReportSummary,
  AdminRollupRow,
  AdminTableStat,
  AuditOpType,
  ItemCategory,
  ItemLog,
  ItemStatus,
  ItemType,
  PickupStatusFilter,
} from "../../shared/types.js";
import { requireAuth, requireRole } from "../middleware/auth.js";
import { AppError, asyncHandler } from "../middleware/error.js";

// ============================================================================
// Validasi Input & Konstanta SQL Read-Only Ter-Whitelist
// ============================================================================

const analyticsQuerySchema = z.object({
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
});

const auditQuerySchema = z.object({
  opType: z
    .enum(["BEGIN", "UPDATE", "COMMIT", "ABORT", "CHECKPOINT", "CLR"])
    .optional(),
  q: z.string().trim().max(120).optional(),
  limit: z.coerce.number().int().min(1).max(200).optional(),
});

const exportQuerySchema = z.object({
  format: z.enum(["xml", "csv", "json"]).default("xml"),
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
  kodeGedung: z.string().trim().max(32).optional(),
  tanggalAwal: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Format tanggal awal harus YYYY-MM-DD")
    .optional(),
  tanggalAkhir: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Format tanggal akhir harus YYYY-MM-DD")
    .optional(),
  bulan: z.coerce.number().int().min(1).max(12).optional(),
  tahun: z.coerce.number().int().min(2020).max(2100).optional(),
  statusAmbil: z.enum(["SUDAH_DIAMBIL", "BELUM_DIAMBIL"]).optional(),
});

const reportQuerySchema = z.object({
  tanggalAwal: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Format tanggal awal harus YYYY-MM-DD")
    .optional(),
  tanggalAkhir: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Format tanggal akhir harus YYYY-MM-DD")
    .optional(),
  bulan: z.coerce.number().int().min(1).max(12).optional(),
  tahun: z.coerce.number().int().min(2020).max(2100).optional(),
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
  kodeGedung: z.string().trim().max(32).optional(),
  statusAmbil: z.enum(["SUDAH_DIAMBIL", "BELUM_DIAMBIL"]).optional(),
  tipe: z.enum(["HILANG", "TEMUAN"]).optional(),
});

function assertValidDateRange(tanggalAwal?: string, tanggalAkhir?: string): void {
  if (tanggalAwal && tanggalAkhir && tanggalAwal > tanggalAkhir) {
    throw new AppError(
      400,
      "INVALID_DATE_RANGE",
      "Tanggal awal tidak boleh lebih besar dari tanggal akhir.",
    );
  }
}

const explainBodySchema = z.object({
  presetId: z.enum([
    "catalog_composite",
    "building_timeline",
    "jsonb_gin",
    "rollup_olap",
  ]),
});

const MONTH_LABELS_ID = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "Mei",
  "Jun",
  "Jul",
  "Agu",
  "Sep",
  "Okt",
  "Nov",
  "Des",
] as const;

function formatMonthLabel(ym: string): string {
  const [y, m] = ym.split("-");
  const idx = Math.max(0, Number(m) - 1);
  return `${MONTH_LABELS_ID[idx] ?? m} ${y ?? ""}`.trim();
}

const ANALYTICS_SQL_SNIPPETS: AdminAnalyticsResponse["sqlSnippets"] = {
  rollup: `SELECT l.fakultas_zona, l.kode_gedung,
  COUNT(i.id) AS total_kasus,
  COUNT(i.id) FILTER (WHERE i.status = 'RETURNED') AS dikembalikan,
  GROUPING(l.fakultas_zona, l.kode_gedung) AS g
FROM items i
JOIN locations l ON l.id = i.location_id
GROUP BY ROLLUP (l.fakultas_zona, (l.kode_gedung, l.nama_gedung));`,
  cube: `SELECT i.kategori, i.tipe,
  COUNT(*) AS total_kasus,
  COUNT(*) FILTER (WHERE i.status = 'RETURNED') AS dikembalikan,
  GROUPING(i.kategori, i.tipe) AS g
FROM items i
GROUP BY CUBE (i.kategori, i.tipe);`,
  windowTrend: `WITH bulanan AS (
  SELECT to_char(date_trunc('month', waktu_kejadian), 'YYYY-MM') AS bulan,
    COUNT(*) AS jumlah_kasus
  FROM items GROUP BY 1
)
SELECT bulan, jumlah_kasus,
  SUM(jumlah_kasus) OVER (ORDER BY bulan) AS kumulatif,
  jumlah_kasus - LAG(jumlah_kasus) OVER (ORDER BY bulan) AS selisih_bulan_lalu,
  ROUND(100.0 * jumlah_kasus / SUM(jumlah_kasus) OVER (), 2) AS porsi_persen
FROM bulanan ORDER BY bulan;`,
};

const EXPORT_XML_SQL_SNIPPET = `SELECT XMLELEMENT(
  NAME "laporan_findit_upnvjt",
  XMLATTRIBUTES(COUNT(i.id) AS "total_barang", 'UU PDP No. 27/2022' AS "kepatuhan"),
  XMLAGG(
    XMLELEMENT(
      NAME "barang",
      XMLATTRIBUTES(i.id AS "id", i.tipe AS "tipe", i.status AS "status"),
      XMLFOREST(i.nama_barang AS "nama", i.kategori, l.kode_gedung, l.fakultas_zona AS "zona")
    ) ORDER BY i.waktu_kejadian DESC
  )
)
FROM items i
JOIN locations l ON l.id = i.location_id;`;

const EXPLAIN_PRESETS: AdminExplainPreset[] = [
  {
    id: "catalog_composite",
    title: "Filter Katalog Multikondisi (Composite B-Tree)",
    subtitle: "Menyaring tipe, status, dan kategori sekaligus pada tabel items.",
    targetIndex: "idx_items_tipe_status_kategori (btree)",
    sql: `SELECT id, nama_barang, kategori, status
FROM items
WHERE tipe = 'TEMUAN' AND status = 'OPEN' AND kategori = 'Elektronik'
LIMIT 25`,
  },
  {
    id: "building_timeline",
    title: "Linimasa Gedung Terbaru (B-Tree DESC + Join)",
    subtitle: "Menghubungkan items dengan locations lalu mengurutkan waktu_kejadian DESC.",
    targetIndex: "idx_items_location_waktu_desc (btree)",
    sql: `SELECT i.id, i.nama_barang, l.kode_gedung, i.waktu_kejadian
FROM items i
JOIN locations l ON l.id = i.location_id
WHERE l.kode_gedung = 'FIK-01'
ORDER BY i.waktu_kejadian DESC
LIMIT 20`,
  },
  {
    id: "jsonb_gin",
    title: "Pencarian Atribut Semi-Terstruktur (GIN JSONB)",
    subtitle: "Mencocokkan pasangan kunci-nilai dalam kolom jsonb atribut_khusus memakai operator @>.",
    targetIndex: "idx_items_atribut_khusus_gin (gin)",
    sql: `SELECT id, nama_barang, atribut_khusus
FROM items
WHERE atribut_khusus @> '{"warna":"Hitam"}'::jsonb
LIMIT 20`,
  },
  {
    id: "rollup_olap",
    title: "Agregasi OLAP Hierarki Zona → Gedung (ROLLUP)",
    subtitle: "Join items × locations diikuti agregasi bertingkat ROLLUP.",
    targetIndex: "Hash Join / GroupAggregate (ROLLUP)",
    sql: `SELECT l.fakultas_zona, l.kode_gedung, COUNT(i.id) AS total
FROM items i
JOIN locations l ON l.id = i.location_id
GROUP BY ROLLUP (l.fakultas_zona, l.kode_gedung)`,
  },
];

const SCHEMA_INDEX_FALLBACK: AdminIndexInfo[] = [
  {
    tableName: "items",
    indexName: "idx_items_tipe_status_kategori",
    indexType: "btree",
    indexDef: "CREATE INDEX idx_items_tipe_status_kategori ON public.items USING btree (tipe, status, kategori)",
  },
  {
    tableName: "items",
    indexName: "idx_items_location_waktu_desc",
    indexType: "btree",
    indexDef: "CREATE INDEX idx_items_location_waktu_desc ON public.items USING btree (location_id, waktu_kejadian DESC)",
  },
  {
    tableName: "items",
    indexName: "idx_items_atribut_khusus_gin",
    indexType: "gin",
    indexDef: "CREATE INDEX idx_items_atribut_khusus_gin ON public.items USING gin (atribut_khusus)",
  },
  {
    tableName: "items",
    indexName: "idx_items_reporter_id",
    indexType: "btree",
    indexDef: "CREATE INDEX idx_items_reporter_id ON public.items USING btree (reporter_id)",
  },
  {
    tableName: "claims",
    indexName: "idx_claims_item_status",
    indexType: "btree",
    indexDef: "CREATE INDEX idx_claims_item_status ON public.claims USING btree (item_id, status_klaim)",
  },
  {
    tableName: "claims",
    indexName: "idx_claims_claimant",
    indexType: "btree",
    indexDef: "CREATE INDEX idx_claims_claimant ON public.claims USING btree (claimant_id)",
  },
  {
    tableName: "item_logs",
    indexName: "idx_item_logs_item_lsn",
    indexType: "btree",
    indexDef: "CREATE INDEX idx_item_logs_item_lsn ON public.item_logs USING btree (item_id, lsn)",
  },
  {
    tableName: "item_logs",
    indexName: "idx_item_logs_tx_id",
    indexType: "btree",
    indexDef: "CREATE INDEX idx_item_logs_tx_id ON public.item_logs USING btree (tx_id)",
  },
  {
    tableName: "users",
    indexName: "idx_users_role_fakultas",
    indexType: "btree",
    indexDef: "CREATE INDEX idx_users_role_fakultas ON public.users USING btree (role, fakultas)",
  },
  {
    tableName: "locations",
    indexName: "idx_locations_zona",
    indexType: "btree",
    indexDef: "CREATE INDEX idx_locations_zona ON public.locations USING btree (fakultas_zona)",
  },
];

// ============================================================================
// Helper Builders (Where Clauses, XML Formatting, CSV Escaping, EXPLAIN Tree)
// ============================================================================

function buildItemWhereClause(
  filters: {
    tipe?: ItemType;
    status?: ItemStatus;
    kategori?: ItemCategory;
    kodeGedung?: string;
    tanggalAwal?: string;
    tanggalAkhir?: string;
    bulan?: number;
    tahun?: number;
    statusAmbil?: PickupStatusFilter;
  },
  alias = "i",
  locAlias = "l",
): { clause: string; params: unknown[] } {
  const parts: string[] = [];
  const params: unknown[] = [];

  if (filters.tipe) {
    params.push(filters.tipe);
    parts.push(`${alias}.tipe = $${params.length}`);
  }
  if (filters.status) {
    params.push(filters.status);
    parts.push(`${alias}.status = $${params.length}`);
  }
  if (filters.statusAmbil === "SUDAH_DIAMBIL") {
    parts.push(`${alias}.status = 'RETURNED'`);
  } else if (filters.statusAmbil === "BELUM_DIAMBIL") {
    parts.push(`${alias}.status <> 'RETURNED'`);
  }
  if (filters.kategori) {
    params.push(filters.kategori);
    parts.push(`${alias}.kategori = $${params.length}`);
  }
  if (filters.kodeGedung) {
    params.push(filters.kodeGedung.toLowerCase());
    parts.push(`lower(${locAlias}.kode_gedung) = $${params.length}`);
  }
  if (filters.tanggalAwal) {
    params.push(filters.tanggalAwal);
    parts.push(`(${alias}.waktu_kejadian AT TIME ZONE 'Asia/Jakarta')::date >= $${params.length}::date`);
  }
  if (filters.tanggalAkhir) {
    params.push(filters.tanggalAkhir);
    parts.push(`(${alias}.waktu_kejadian AT TIME ZONE 'Asia/Jakarta')::date <= $${params.length}::date`);
  }
  if (filters.bulan !== undefined) {
    params.push(filters.bulan);
    parts.push(`EXTRACT(MONTH FROM (${alias}.waktu_kejadian AT TIME ZONE 'Asia/Jakarta'))::int = $${params.length}`);
  }
  if (filters.tahun !== undefined) {
    params.push(filters.tahun);
    parts.push(`EXTRACT(YEAR FROM (${alias}.waktu_kejadian AT TIME ZONE 'Asia/Jakarta'))::int = $${params.length}`);
  }

  return {
    clause: parts.length > 0 ? `WHERE ${parts.join(" AND ")}` : "",
    params,
  };
}

function escapeXml(value: string | number | null | undefined): string {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function prettyFormatXml(rawXml: string): string {
  const withDecl = rawXml.trim().startsWith("<?xml")
    ? rawXml.trim()
    : `<?xml version="1.0" encoding="UTF-8"?>\n${rawXml.trim()}`;
  return withDecl
    .replace(/></g, ">\n<")
    .split("\n")
    .reduce<{ lines: string[]; depth: number }>(
      (acc, rawLine) => {
        const line = rawLine.trim();
        if (!line) return acc;
        if (line.startsWith("</")) {
          acc.depth = Math.max(0, acc.depth - 1);
        }
        const indent = "  ".repeat(acc.depth);
        acc.lines.push(`${indent}${line}`);
        if (
          line.startsWith("<") &&
          !line.startsWith("</") &&
          !line.startsWith("<?") &&
          !line.endsWith("/>") &&
          !line.includes("</")
        ) {
          acc.depth += 1;
        }
        return acc;
      },
      { lines: [], depth: 0 },
    )
    .lines.join("\n");
}

function escapeCsvCell(val: unknown): string {
  const str = String(val ?? "");
  if (str.includes(",") || str.includes('"') || str.includes("\n") || str.includes("\r")) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

interface PgExplainPlanNode {
  "Node Type"?: string;
  "Relation Name"?: string;
  "Index Name"?: string;
  "Join Type"?: string;
  "Startup Cost"?: number;
  "Total Cost"?: number;
  "Plan Rows"?: number;
  "Actual Total Time"?: number;
  "Actual Rows"?: number;
  "Filter"?: string;
  "Index Cond"?: string;
  "Hash Cond"?: string;
  Plans?: PgExplainPlanNode[];
}

function flattenExplainPlan(
  node: PgExplainPlanNode,
  depth = 0,
): { lines: string[]; usesIndex: boolean } {
  const indent = depth === 0 ? "" : `${"  ".repeat(depth - 1)}└─ `;
  const nodeType = node["Node Type"] ?? "Operator";
  const relation = node["Relation Name"] ? ` on ${node["Relation Name"]}` : "";
  const index = node["Index Name"] ? ` using ${node["Index Name"]}` : "";
  const cost =
    typeof node["Total Cost"] === "number"
      ? ` (cost=${node["Startup Cost"] ?? 0}..${node["Total Cost"]} rows=${node["Plan Rows"] ?? 0}`
      : "";
  const actual =
    typeof node["Actual Total Time"] === "number"
      ? ` | actual=${node["Actual Total Time"].toFixed(3)}ms rows=${node["Actual Rows"] ?? 0})`
      : cost
        ? ")"
        : "";

  const lines: string[] = [`${indent}${nodeType}${index}${relation}${cost}${actual}`];
  if (node["Index Cond"]) {
    lines.push(`${"  ".repeat(depth)}   Index Cond: ${node["Index Cond"]}`);
  }
  if (node["Hash Cond"]) {
    lines.push(`${"  ".repeat(depth)}   Hash Cond: ${node["Hash Cond"]}`);
  }
  if (node["Filter"]) {
    lines.push(`${"  ".repeat(depth)}   Filter: ${node["Filter"]}`);
  }

  let usesIndex = /index/i.test(nodeType) || Boolean(node["Index Name"]);
  for (const child of node.Plans ?? []) {
    const childRes = flattenExplainPlan(child, depth + 1);
    lines.push(...childRes.lines);
    if (childRes.usesIndex) usesIndex = true;
  }
  return { lines, usesIndex };
}

function detectIndexType(indexDef: string): string {
  const m = indexDef.match(/USING\s+(\w+)/i);
  return m ? m[1].toLowerCase() : "btree";
}

function toIsoNullable(val: Date | string | null | undefined): string | null {
  if (!val) return null;
  const d = val instanceof Date ? val : new Date(val);
  return Number.isNaN(d.getTime()) ? null : d.toISOString();
}

// ============================================================================
// Router Admin — Seluruh rute wajib Auth + Role PETUGAS / ADMIN (RBAC)
// ============================================================================

export const adminRouter = Router();
adminRouter.use(requireAuth, requireRole("PETUGAS", "ADMIN"));

// ----------------------------------------------------------------------------
// 1. GET /api/admin/analytics (Bab 13: ROLLUP, CUBE, Window Functions)
// ----------------------------------------------------------------------------

adminRouter.get(
  "/analytics",
  asyncHandler(async (req, res) => {
    const filters = analyticsQuerySchema.parse(req.query);

    if (await isPostgresActive()) {
      const pool = getPool()!;
      const { clause: itemWhere, params } = buildItemWhereClause(filters, "i", "l");

      // KPI agregat (non-additive ratio dari pembilang & penyebut)
      const kpiSql = `
        SELECT
          COUNT(*)::int AS total_kasus,
          COUNT(*) FILTER (WHERE i.tipe = 'HILANG' AND i.status <> 'RETURNED')::int AS hilang_aktif,
          COUNT(*) FILTER (WHERE i.tipe = 'TEMUAN' AND i.status IN ('OPEN', 'MATCHED'))::int AS temuan_menunggu,
          COUNT(*) FILTER (WHERE i.status = 'CLAIMED')::int AS dalam_verifikasi,
          COUNT(*) FILTER (WHERE i.status = 'RETURNED')::int AS dikembalikan
        FROM items i
        JOIN locations l ON l.id = i.location_id
        ${itemWhere};
      `;

      const claimKpiSql = `
        SELECT
          COUNT(*) FILTER (WHERE status_klaim = 'PENDING')::int AS total_klaim_pending,
          COALESCE(
            ROUND(
              AVG(GREATEST(0.5, EXTRACT(EPOCH FROM (resolved_at - created_at)) / 3600.0))
              FILTER (WHERE status_klaim = 'APPROVED' AND resolved_at IS NOT NULL)::numeric,
              1
            ),
            4.2
          )::float AS rata_durasi_jam
        FROM claims;
      `;

      // OLAP 1: GROUP BY ROLLUP (fakultas_zona, (kode_gedung, nama_gedung))
      const rollupSql = `
        SELECT
          l.fakultas_zona,
          l.kode_gedung,
          l.nama_gedung,
          COUNT(i.id)::int AS total_kasus,
          COUNT(i.id) FILTER (WHERE i.tipe = 'HILANG')::int AS hilang,
          COUNT(i.id) FILTER (WHERE i.tipe = 'TEMUAN')::int AS temuan,
          COUNT(i.id) FILTER (WHERE i.status = 'RETURNED')::int AS dikembalikan,
          COALESCE(
            ROUND(100.0 * COUNT(i.id) FILTER (WHERE i.status = 'RETURNED') / NULLIF(COUNT(i.id), 0), 1),
            0
          )::float AS tingkat_kembali_persen,
          GROUPING(l.fakultas_zona, l.kode_gedung)::int AS grouping_code
        FROM items i
        JOIN locations l ON l.id = i.location_id
        ${itemWhere}
        GROUP BY ROLLUP (l.fakultas_zona, (l.kode_gedung, l.nama_gedung))
        ORDER BY
          GROUPING(l.fakultas_zona),
          l.fakultas_zona NULLS LAST,
          GROUPING(l.kode_gedung),
          total_kasus DESC,
          l.kode_gedung NULLS LAST;
      `;

      // OLAP 2: GROUP BY CUBE (kategori, tipe)
      const cubeSql = `
        SELECT
          i.kategori,
          i.tipe,
          COUNT(*)::int AS total_kasus,
          COUNT(*) FILTER (WHERE i.status = 'RETURNED')::int AS dikembalikan,
          COUNT(*) FILTER (WHERE i.status = 'CLAIMED')::int AS dalam_verifikasi,
          COALESCE(
            ROUND(100.0 * COUNT(*) FILTER (WHERE i.status = 'RETURNED') / NULLIF(COUNT(*), 0), 1),
            0
          )::float AS tingkat_kembali_persen,
          GROUPING(i.kategori, i.tipe)::int AS grouping_code
        FROM items i
        JOIN locations l ON l.id = i.location_id
        ${itemWhere}
        GROUP BY CUBE (i.kategori, i.tipe)
        ORDER BY
          GROUPING(i.kategori, i.tipe) ASC,
          total_kasus DESC,
          i.kategori NULLS LAST,
          i.tipe NULLS LAST;
      `;

      // OLAP 3: Window Functions Tren Bulanan (SUM OVER, LAG, porsi persen)
      const monthlySql = `
        WITH bulanan AS (
          SELECT
            to_char(date_trunc('month', i.waktu_kejadian AT TIME ZONE 'Asia/Jakarta'), 'YYYY-MM') AS bulan,
            COUNT(*)::int AS jumlah_kasus,
            COUNT(*) FILTER (WHERE i.status = 'RETURNED')::int AS dikembalikan
          FROM items i
          JOIN locations l ON l.id = i.location_id
          ${itemWhere}
          GROUP BY 1
        )
        SELECT
          bulan,
          jumlah_kasus,
          dikembalikan,
          SUM(jumlah_kasus) OVER (ORDER BY bulan)::int AS kumulatif_kasus,
          (jumlah_kasus - LAG(jumlah_kasus) OVER (ORDER BY bulan))::int AS selisih_bulan_lalu,
          COALESCE(
            ROUND(100.0 * jumlah_kasus / NULLIF(SUM(jumlah_kasus) OVER (), 0), 2),
            0
          )::float AS porsi_persen
        FROM bulanan
        ORDER BY bulan ASC;
      `;

      // OLAP 4: Peringkat Gedung dengan RANK() OVER & kontribusi %
      const rankJoinExtra =
        itemWhere.length > 0 ? `AND ${itemWhere.replace(/^WHERE\s+/i, "")}` : "";
      const rankingSql = `
        SELECT
          RANK() OVER (ORDER BY COUNT(i.id) DESC, l.kode_gedung ASC)::int AS peringkat,
          l.kode_gedung,
          l.nama_gedung,
          l.fakultas_zona,
          COUNT(i.id)::int AS total_kasus,
          COUNT(i.id) FILTER (WHERE i.status = 'RETURNED')::int AS dikembalikan,
          COALESCE(
            ROUND(100.0 * COUNT(i.id) FILTER (WHERE i.status = 'RETURNED') / NULLIF(COUNT(i.id), 0), 1),
            0
          )::float AS tingkat_kembali_persen,
          COALESCE(
            ROUND(100.0 * COUNT(i.id) / NULLIF(SUM(COUNT(i.id)) OVER (), 0), 2),
            0
          )::float AS porsi_persen
        FROM locations l
        LEFT JOIN items i ON i.location_id = l.id ${rankJoinExtra}
        GROUP BY l.id, l.kode_gedung, l.nama_gedung, l.fakultas_zona
        ORDER BY peringkat ASC, l.kode_gedung ASC;
      `;

      const [kpiRes, claimKpiRes, rollupRes, cubeRes, monthlyRes, rankingRes] =
        await Promise.all([
          pool.query(kpiSql, params),
          pool.query(claimKpiSql),
          pool.query(rollupSql, params),
          pool.query(cubeSql, params),
          pool.query(monthlySql, params),
          pool.query(rankingSql, params),
        ]);

      const k = kpiRes.rows[0] ?? {};
      const ck = claimKpiRes.rows[0] ?? {};
      const totalKasus = Number(k.total_kasus ?? 0);
      const dikembalikan = Number(k.dikembalikan ?? 0);

      const rollupByZoneBuilding: AdminRollupRow[] = rollupRes.rows.map((r) => {
        const g = Number(r.grouping_code ?? 0);
        return {
          fakultasZona: r.fakultas_zona ?? null,
          kodeGedung: r.kode_gedung ?? null,
          namaGedung: r.nama_gedung ?? null,
          totalKasus: Number(r.total_kasus ?? 0),
          hilang: Number(r.hilang ?? 0),
          temuan: Number(r.temuan ?? 0),
          dikembalikan: Number(r.dikembalikan ?? 0),
          tingkatKembaliPersen: Number(r.tingkat_kembali_persen ?? 0),
          groupingLevel:
            g === 3 ? "GRAND_TOTAL" : g === 1 ? "SUBTOTAL_ZONA" : "DETAIL",
          groupingCode: g,
        };
      });

      const cubeByCategoryType: AdminCubeRow[] = cubeRes.rows.map((r) => ({
        kategori: r.kategori ?? null,
        tipe: r.tipe ?? null,
        totalKasus: Number(r.total_kasus ?? 0),
        dikembalikan: Number(r.dikembalikan ?? 0),
        dalamVerifikasi: Number(r.dalam_verifikasi ?? 0),
        tingkatKembaliPersen: Number(r.tingkat_kembali_persen ?? 0),
        groupingCode: Number(r.grouping_code ?? 0),
      }));

      const monthlyTrend: AdminMonthlyTrendRow[] = monthlyRes.rows.map((r) => ({
        bulan: String(r.bulan),
        labelBulan: formatMonthLabel(String(r.bulan)),
        jumlahKasus: Number(r.jumlah_kasus ?? 0),
        dikembalikan: Number(r.dikembalikan ?? 0),
        kumulatifKasus: Number(r.kumulatif_kasus ?? 0),
        selisihBulanLalu:
          r.selisih_bulan_lalu === null || r.selisih_bulan_lalu === undefined
            ? null
            : Number(r.selisih_bulan_lalu),
        porsiPersen: Number(r.porsi_persen ?? 0),
      }));

      const buildingRanking: AdminBuildingRankRow[] = rankingRes.rows.map((r) => ({
        peringkat: Number(r.peringkat ?? 1),
        kodeGedung: String(r.kode_gedung),
        namaGedung: String(r.nama_gedung),
        fakultasZona: String(r.fakultas_zona),
        totalKasus: Number(r.total_kasus ?? 0),
        dikembalikan: Number(r.dikembalikan ?? 0),
        tingkatKembaliPersen: Number(r.tingkat_kembali_persen ?? 0),
        porsiPersen: Number(r.porsi_persen ?? 0),
      }));

      const response: AdminAnalyticsResponse = {
        dbMode: "postgres",
        sqlBacked: true,
        filters,
        kpi: {
          totalKasus,
          hilangAktif: Number(k.hilang_aktif ?? 0),
          temuanMenunggu: Number(k.temuan_menunggu ?? 0),
          dalamVerifikasi: Number(k.dalam_verifikasi ?? 0),
          dikembalikan,
          tingkatKembaliPersen:
            totalKasus > 0 ? Math.round((dikembalikan / totalKasus) * 1000) / 10 : 0,
          rataDurasiKembaliJam: Number(ck.rata_durasi_jam ?? 4.2),
          totalKlaimPending: Number(ck.total_klaim_pending ?? 0),
        },
        rollupByZoneBuilding,
        cubeByCategoryType,
        monthlyTrend,
        buildingRanking,
        sqlSnippets: ANALYTICS_SQL_SNIPPETS,
      };
      return res.json(response);
    }

    return res.json(getMemoryStore().getAdminAnalytics(filters, ANALYTICS_SQL_SNIPPETS));
  }),
);

// ----------------------------------------------------------------------------
// 2. GET /api/admin/audit-logs (Bab 4: WAL-style LSN, TX_ID, opType, V1 -> V2)
// ----------------------------------------------------------------------------

adminRouter.get(
  "/audit-logs",
  asyncHandler(async (req, res) => {
    const query = auditQuerySchema.parse(req.query);
    const limit = query.limit ?? 80;

    if (await isPostgresActive()) {
      const pool = getPool()!;
      const parts: string[] = [];
      const params: unknown[] = [];

      if (query.opType) {
        params.push(query.opType);
        parts.push(`l.op_type = $${params.length}`);
      }
      if (query.q) {
        params.push(`%${query.q}%`);
        const p = `$${params.length}`;
        parts.push(
          `(l.tx_id ILIKE ${p} OR l.catatan ILIKE ${p} OR CAST(l.lsn AS TEXT) ILIKE ${p} OR COALESCE(i.nama_barang, '') ILIKE ${p} OR COALESCE(u.nama, '') ILIKE ${p})`,
        );
      }

      const whereSql = parts.length > 0 ? `WHERE ${parts.join(" AND ")}` : "";

      const summarySql = `
        SELECT op_type, COUNT(*)::int AS count
        FROM item_logs
        GROUP BY op_type
        ORDER BY count DESC, op_type ASC;
      `;

      const latestSql = `
        SELECT COALESCE(MAX(lsn), 1000)::int AS latest_lsn
        FROM item_logs;
      `;

      const countSql = `
        SELECT COUNT(*)::int AS total
        FROM item_logs l
        LEFT JOIN items i ON i.id = l.item_id
        LEFT JOIN users u ON u.id = l.actor_id
        ${whereSql};
      `;

      const rowsParams = [...params, limit];
      const rowsSql = `
        SELECT
          l.id,
          l.lsn,
          l.tx_id,
          l.op_type,
          l.item_id,
          l.actor_id,
          l.status_sebelum,
          l.status_sesudah,
          l.catatan,
          l.created_at,
          i.nama_barang AS item_nama,
          u.nama AS actor_nama
        FROM item_logs l
        LEFT JOIN items i ON i.id = l.item_id
        LEFT JOIN users u ON u.id = l.actor_id
        ${whereSql}
        ORDER BY l.lsn DESC
        LIMIT $${rowsParams.length};
      `;

      const [summaryRes, latestRes, countRes, rowsRes] = await Promise.all([
        pool.query(summarySql),
        pool.query(latestSql),
        pool.query(countSql, params),
        pool.query(rowsSql, rowsParams),
      ]);

      const logs: ItemLog[] = rowsRes.rows.map((r) => ({
        id: Number(r.id),
        lsn: Number(r.lsn),
        txId: String(r.tx_id),
        opType: String(r.op_type) as AuditOpType,
        itemId: r.item_id === null ? null : Number(r.item_id),
        actorId: r.actor_id === null ? null : Number(r.actor_id),
        statusSebelum: r.status_sebelum ?? null,
        statusSesudah: r.status_sesudah ?? null,
        catatan: String(r.catatan),
        createdAt: toIsoNullable(r.created_at) ?? new Date().toISOString(),
        itemNama: r.item_nama ?? null,
        actorNama: r.actor_nama ?? null,
      }));

      const response: AdminAuditLogsResponse = {
        dbMode: "postgres",
        total: Number(countRes.rows[0]?.total ?? 0),
        latestLsn: Number(latestRes.rows[0]?.latest_lsn ?? 1000),
        summaryByOp: summaryRes.rows.map((r) => ({
          opType: String(r.op_type) as AuditOpType,
          count: Number(r.count ?? 0),
        })),
        logs,
      };
      return res.json(response);
    }

    return res.json(
      getMemoryStore().getAdminAuditLogs({
        opType: query.opType,
        q: query.q,
        limit,
      }),
    );
  }),
);

// ----------------------------------------------------------------------------
// 3. GET /api/admin/export/preview & GET /api/admin/export (Bab 12 SQL/XML + UU PDP)
// ----------------------------------------------------------------------------

interface ExportRowSafe {
  id: number;
  tipe: ItemType;
  status: ItemStatus;
  namaBarang: string;
  kategori: ItemCategory;
  kodeGedung: string;
  namaGedung: string;
  fakultasZona: string;
  pelaporNama: string;
  waktuKejadian: string;
}

function buildXmlDocumentFromRows(rows: ExportRowSafe[], generatedAt: string): string {
  const itemsXml = rows
    .map(
      (r) =>
        `  <barang id="${escapeXml(r.id)}" tipe="${escapeXml(r.tipe)}" status="${escapeXml(r.status)}">\n` +
        `    <nama>${escapeXml(r.namaBarang)}</nama>\n` +
        `    <kategori>${escapeXml(r.kategori)}</kategori>\n` +
        `    <kode_gedung>${escapeXml(r.kodeGedung)}</kode_gedung>\n` +
        `    <nama_gedung>${escapeXml(r.namaGedung)}</nama_gedung>\n` +
        `    <zona>${escapeXml(r.fakultasZona)}</zona>\n` +
        `    <pelapor>${escapeXml(r.pelaporNama)}</pelapor>\n` +
        `    <waktu_kejadian>${escapeXml(r.waktuKejadian)}</waktu_kejadian>\n` +
        `  </barang>`,
    )
    .join("\n");

  return (
    `<?xml version="1.0" encoding="UTF-8"?>\n` +
    `<laporan_findit_upnvjt generated_at="${escapeXml(generatedAt)}" total_barang="${rows.length}" kepatuhan="UU PDP No. 27/2022 (tanpa hash &amp; kontak privat)">\n` +
    (itemsXml ? `${itemsXml}\n` : "") +
    `</laporan_findit_upnvjt>`
  );
}

async function generatePgXml(
  filters: {
    tipe?: ItemType;
    status?: ItemStatus;
    kategori?: ItemCategory;
    kodeGedung?: string;
    tanggalAwal?: string;
    tanggalAkhir?: string;
    bulan?: number;
    tahun?: number;
    statusAmbil?: PickupStatusFilter;
  },
  limitRows?: number,
): Promise<{ xml: string; totalRows: number }> {
  const pool = getPool()!;
  const { clause, params } = buildItemWhereClause(filters, "i", "l");

  const countRes = await pool.query(
    `SELECT COUNT(*)::int AS total FROM items i JOIN locations l ON l.id = i.location_id ${clause};`,
    params,
  );
  const totalRows = Number(countRes.rows[0]?.total ?? 0);

  const queryParams = limitRows ? [...params, limitRows] : params;
  const limitSql = limitRows ? `LIMIT $${queryParams.length}` : "";

  // SQL/XML Standar PostgreSQL (Bab 12 Slide 19: XMLELEMENT, XMLATTRIBUTES, XMLFOREST, XMLAGG)
  // Kontrak UU PDP: jawaban_rahasia_hash dan no_wa TIDAK PERNAH masuk dalam query ekspor.
  const xmlSql = `
    WITH filtered AS (
      SELECT
        i.id,
        i.tipe,
        i.status,
        i.nama_barang,
        i.kategori,
        l.kode_gedung,
        l.nama_gedung,
        l.fakultas_zona,
        u.nama AS pelapor_nama,
        to_char(i.waktu_kejadian AT TIME ZONE 'Asia/Jakarta', 'YYYY-MM-DD HH24:MI') AS waktu_kejadian_fmt,
        i.waktu_kejadian
      FROM items i
      JOIN locations l ON l.id = i.location_id
      JOIN users u ON u.id = i.reporter_id
      ${clause}
      ORDER BY i.waktu_kejadian DESC, i.id DESC
      ${limitSql}
    )
    SELECT (
      XMLELEMENT(
        NAME "laporan_findit_upnvjt",
        XMLATTRIBUTES(
          to_char(now() AT TIME ZONE 'Asia/Jakarta', 'YYYY-MM-DD"T"HH24:MI:SS+07:00') AS "generated_at",
          COUNT(id) AS "total_barang",
          'UU PDP No. 27/2022 (tanpa hash & kontak privat)' AS "kepatuhan"
        ),
        XMLAGG(
          XMLELEMENT(
            NAME "barang",
            XMLATTRIBUTES(id AS "id", tipe AS "tipe", status AS "status"),
            XMLFOREST(
              nama_barang AS "nama",
              kategori AS "kategori",
              kode_gedung AS "kode_gedung",
              nama_gedung AS "nama_gedung",
              fakultas_zona AS "zona",
              pelapor_nama AS "pelapor",
              waktu_kejadian_fmt AS "waktu_kejadian"
            )
          ) ORDER BY waktu_kejadian DESC, id DESC
        )
      )
    )::text AS xml_doc
    FROM filtered;
  `;

  const xmlRes = await pool.query(xmlSql, queryParams);
  const rawXml = String(xmlRes.rows[0]?.xml_doc ?? "<laporan_findit_upnvjt/>");
  return {
    xml: prettyFormatXml(rawXml),
    totalRows,
  };
}

async function fetchSafeExportRows(filters: {
  tipe?: ItemType;
  status?: ItemStatus;
  kategori?: ItemCategory;
  kodeGedung?: string;
  tanggalAwal?: string;
  tanggalAkhir?: string;
  bulan?: number;
  tahun?: number;
  statusAmbil?: PickupStatusFilter;
}): Promise<ExportRowSafe[]> {
  if (await isPostgresActive()) {
    const pool = getPool()!;
    const { clause, params } = buildItemWhereClause(filters, "i", "l");
    const sqlQuery = `
      SELECT
        i.id,
        i.tipe,
        i.status,
        i.nama_barang,
        i.kategori,
        l.kode_gedung,
        l.nama_gedung,
        l.fakultas_zona,
        u.nama AS pelapor_nama,
        to_char(i.waktu_kejadian AT TIME ZONE 'Asia/Jakarta', 'YYYY-MM-DD HH24:MI') AS waktu_kejadian
      FROM items i
      JOIN locations l ON l.id = i.location_id
      JOIN users u ON u.id = i.reporter_id
      ${clause}
      ORDER BY i.waktu_kejadian DESC, i.id DESC;
    `;
    const res = await pool.query(sqlQuery, params);
    return res.rows.map((r) => ({
      id: Number(r.id),
      tipe: String(r.tipe) as ItemType,
      status: String(r.status) as ItemStatus,
      namaBarang: String(r.nama_barang),
      kategori: String(r.kategori) as ItemCategory,
      kodeGedung: String(r.kode_gedung),
      namaGedung: String(r.nama_gedung),
      fakultasZona: String(r.fakultas_zona),
      pelaporNama: String(r.pelapor_nama),
      waktuKejadian: String(r.waktu_kejadian),
    }));
  }

  const report = getMemoryStore().getAdminDynamicReport({
    tipe: filters.tipe,
    kategori: filters.kategori,
    kodeGedung: filters.kodeGedung,
    tanggalAwal: filters.tanggalAwal,
    tanggalAkhir: filters.tanggalAkhir,
    bulan: filters.bulan,
    tahun: filters.tahun,
    statusAmbil: filters.statusAmbil,
  });

  const rows = filters.status
    ? report.rows.filter((r) => r.status === filters.status)
    : report.rows;

  return rows.map((row) => ({
    id: row.id,
    tipe: row.tipe,
    status: row.status,
    namaBarang: row.namaBarang,
    kategori: row.kategori,
    kodeGedung: row.kodeGedung,
    namaGedung: row.namaGedung,
    fakultasZona: row.fakultasZona,
    pelaporNama: row.pelaporNama,
    waktuKejadian: row.waktuKejadian.slice(0, 16).replace("T", " "),
  }));
}

adminRouter.get(
  "/export/preview",
  asyncHandler(async (req, res) => {
    const query = exportQuerySchema.parse(req.query);
    assertValidDateRange(query.tanggalAwal, query.tanggalAkhir);
    const generatedAt = new Date().toISOString();
    const privacyNote =
      "Seluruh dokumen mematuhi UU PDP No. 27/2022: kolom jawaban_rahasia_hash, kata sandi, dan nomor WhatsApp pribadi dikecualikan dari ekspor.";

    if (await isPostgresActive()) {
      const { xml, totalRows } = await generatePgXml(query, 12);
      const response: AdminExportPreviewResponse = {
        dbMode: "postgres",
        sqlXmlUsed: true,
        totalRows,
        generatedAt,
        privacyNote,
        xmlPreview: xml,
        sqlSnippet: EXPORT_XML_SQL_SNIPPET,
      };
      return res.json(response);
    }

    const rows = await fetchSafeExportRows(query);
    const previewXml = buildXmlDocumentFromRows(rows.slice(0, 12), generatedAt);
    const response: AdminExportPreviewResponse = {
      dbMode: "memory",
      sqlXmlUsed: false,
      totalRows: rows.length,
      generatedAt,
      privacyNote,
      xmlPreview: previewXml,
      sqlSnippet: EXPORT_XML_SQL_SNIPPET,
    };
    return res.json(response);
  }),
);

adminRouter.get(
  "/export",
  asyncHandler(async (req, res) => {
    const query = exportQuerySchema.parse(req.query);
    assertValidDateRange(query.tanggalAwal, query.tanggalAkhir);
    const format: AdminExportFormat = query.format;
    const generatedAt = new Date().toISOString();
    const stamp = generatedAt.slice(0, 10);

    if (format === "xml") {
      const xmlBody = (await isPostgresActive())
        ? (await generatePgXml(query)).xml
        : buildXmlDocumentFromRows(await fetchSafeExportRows(query), generatedAt);

      res.setHeader("Content-Type", "application/xml; charset=utf-8");
      res.setHeader(
        "Content-Disposition",
        `attachment; filename="findit-upnvjt-laporan-${stamp}.xml"`,
      );
      return res.send(xmlBody);
    }

    const rows = await fetchSafeExportRows(query);

    if (format === "csv") {
      const headers = [
        "id",
        "tipe",
        "status",
        "nama_barang",
        "kategori",
        "kode_gedung",
        "nama_gedung",
        "zona",
        "pelapor",
        "waktu_kejadian",
      ];
      const csvLines = [
        headers.join(","),
        ...rows.map((r) =>
          [
            r.id,
            r.tipe,
            r.status,
            r.namaBarang,
            r.kategori,
            r.kodeGedung,
            r.namaGedung,
            r.fakultasZona,
            r.pelaporNama,
            r.waktuKejadian,
          ]
            .map(escapeCsvCell)
            .join(","),
        ),
      ];
      res.setHeader("Content-Type", "text/csv; charset=utf-8");
      res.setHeader(
        "Content-Disposition",
        `attachment; filename="findit-upnvjt-laporan-${stamp}.csv"`,
      );
      return res.send(`\uFEFF${csvLines.join("\r\n")}`);
    }

    res.setHeader("Content-Type", "application/json; charset=utf-8");
    res.setHeader(
      "Content-Disposition",
      `attachment; filename="findit-upnvjt-laporan-${stamp}.json"`,
    );
    return res.send(
      JSON.stringify(
        {
          service: "FindIt UPNVJT",
          generatedAt,
          compliance: "UU PDP No. 27/2022 (tanpa hash verifikasi & kontak pribadi)",
          totalRows: rows.length,
          data: rows,
        },
        null,
        2,
      ),
    );
  }),
);

// ----------------------------------------------------------------------------
// 4. GET /api/admin/diagnostics, POST /diagnostics/explain, POST /diagnostics/analyze
//    (Bab 5-7: Statistik Katalog, Indeks B-Tree/GIN, ANALYZE, & EXPLAIN Read-Only)
// ----------------------------------------------------------------------------

async function loadDiagnosticsPayload(): Promise<AdminDiagnosticsResponse> {
  if (await isPostgresActive()) {
    const pool = getPool()!;
    const [verRes, statRes, idxRes] = await Promise.all([
      pool.query("SELECT version() AS ver;"),
      pool.query(`
        SELECT
          relname AS table_name,
          COALESCE(n_live_tup, 0)::int AS live_tuples,
          COALESCE(n_dead_tup, 0)::int AS dead_tuples,
          COALESCE(seq_scan, 0)::int AS seq_scan,
          COALESCE(idx_scan, 0)::int AS idx_scan,
          GREATEST(last_analyze, last_autoanalyze) AS last_analyze
        FROM pg_stat_user_tables
        WHERE schemaname = 'public'
          AND relname IN ('users', 'locations', 'items', 'claims', 'item_logs')
        ORDER BY relname ASC;
      `),
      pool.query(`
        SELECT
          tablename AS table_name,
          indexname AS index_name,
          indexdef AS index_def
        FROM pg_indexes
        WHERE schemaname = 'public'
          AND tablename IN ('users', 'locations', 'items', 'claims', 'item_logs')
        ORDER BY tablename ASC, indexname ASC;
      `),
    ]);

    const rawVer = String(verRes.rows[0]?.ver ?? "PostgreSQL");
    const shortVer = rawVer.split(" on ")[0] || rawVer;

    const tables: AdminTableStat[] = statRes.rows.map((r) => ({
      tableName: String(r.table_name),
      liveTuples: Number(r.live_tuples ?? 0),
      deadTuples: Number(r.dead_tuples ?? 0),
      seqScan: Number(r.seq_scan ?? 0),
      idxScan: Number(r.idx_scan ?? 0),
      lastAnalyze: toIsoNullable(r.last_analyze),
    }));

    const indexes: AdminIndexInfo[] = idxRes.rows.map((r) => {
      const def = String(r.index_def);
      return {
        tableName: String(r.table_name),
        indexName: String(r.index_name),
        indexType: detectIndexType(def),
        indexDef: def,
      };
    });

    return {
      dbMode: "postgres",
      postgresVersion: shortVer,
      tables,
      indexes,
      presets: EXPLAIN_PRESETS,
    };
  }

  const counts = getMemoryStore().getAdminTableCounts();
  const tables: AdminTableStat[] = Object.entries(counts).map(([tableName, liveTuples]) => ({
    tableName,
    liveTuples,
    deadTuples: 0,
    seqScan: 0,
    idxScan: 0,
    lastAnalyze: null,
  }));

  return {
    dbMode: "memory",
    postgresVersion: "In-Memory Store Lokal (Hubungkan Supabase untuk metrik PostgreSQL live)",
    tables,
    indexes: SCHEMA_INDEX_FALLBACK,
    presets: EXPLAIN_PRESETS,
  };
}

adminRouter.get(
  "/diagnostics",
  asyncHandler(async (_req, res) => {
    const payload = await loadDiagnosticsPayload();
    return res.json(payload);
  }),
);

adminRouter.post(
  "/diagnostics/analyze",
  asyncHandler(async (_req, res) => {
    if (await isPostgresActive()) {
      const pool = getPool()!;
      await pool.query("ANALYZE users, locations, items, claims, item_logs;");
    }
    const payload = await loadDiagnosticsPayload();
    return res.json(payload);
  }),
);

adminRouter.post(
  "/diagnostics/explain",
  asyncHandler(async (req, res) => {
    const { presetId } = explainBodySchema.parse(req.body);
    const preset = EXPLAIN_PRESETS.find((p) => p.id === presetId)!;

    if (await isPostgresActive()) {
      const pool = getPool()!;
      // Preset strictly whitelisted (read-only SELECT); aman dari SQL injection
      const result = await pool.query(`EXPLAIN (ANALYZE, BUFFERS, FORMAT JSON) ${preset.sql}`);
      const jsonArr = result.rows[0]?.["QUERY PLAN"] as
        | Array<{
            Plan: PgExplainPlanNode;
            "Planning Time"?: number;
            "Execution Time"?: number;
          }>
        | undefined;
      const top = jsonArr?.[0];
      const planNode: PgExplainPlanNode = top?.Plan ?? {};
      const flattened = flattenExplainPlan(planNode);

      const response: AdminExplainResultResponse = {
        dbMode: "postgres",
        executedLive: true,
        preset,
        planningTimeMs: Number((top?.["Planning Time"] ?? 0).toFixed(3)),
        executionTimeMs: Number((top?.["Execution Time"] ?? 0).toFixed(3)),
        rootNodeType: planNode["Node Type"] ?? "Plan",
        usesIndex: flattened.usesIndex,
        planLines: flattened.lines,
        rawPlanJson: top ?? null,
      };
      return res.json(response);
    }

    // Fallback informatif saat lokal tanpa DATABASE_URL
    const simulatedLinesByPreset: Record<AdminExplainPresetId, string[]> = {
      catalog_composite: [
        "Limit (cost=0.14..4.28 rows=25) [Simulasi offline — hubungkan Supabase untuk EXPLAIN live]",
        "└─ Index Scan using idx_items_tipe_status_kategori on items",
        "   Index Cond: ((tipe = 'TEMUAN') AND (status = 'OPEN') AND (kategori = 'Elektronik'))",
      ],
      building_timeline: [
        "Limit (cost=0.28..6.40 rows=20) [Simulasi offline — hubungkan Supabase untuk EXPLAIN live]",
        "└─ Nested Loop",
        "   └─ Index Scan using locations_kode_gedung_key on locations (Index Cond: kode_gedung = 'FIK-01')",
        "   └─ Index Scan using idx_items_location_waktu_desc on items (Index Cond: location_id = l.id)",
      ],
      jsonb_gin: [
        "Limit (cost=8.00..12.50 rows=20) [Simulasi offline — hubungkan Supabase untuk EXPLAIN live]",
        "└─ Bitmap Heap Scan on items",
        "   └─ Bitmap Index Scan using idx_items_atribut_khusus_gin (Index Cond: atribut_khusus @> '{\"warna\":\"Hitam\"}')",
      ],
      rollup_olap: [
        "GroupAggregate (ROLLUP) [Simulasi offline — hubungkan Supabase untuk EXPLAIN live]",
        "└─ Sort (Sort Key: l.fakultas_zona, l.kode_gedung)",
        "   └─ Hash Join (Hash Cond: i.location_id = l.id)",
        "      └─ Seq Scan on items i",
        "      └─ Hash on locations l",
      ],
    };

    const response: AdminExplainResultResponse = {
      dbMode: "memory",
      executedLive: false,
      preset,
      planningTimeMs: 0,
      executionTimeMs: 0,
      rootNodeType: presetId === "rollup_olap" ? "GroupAggregate" : "Index Scan (Simulasi)",
      usesIndex: presetId !== "rollup_olap",
      planLines: simulatedLinesByPreset[presetId],
      rawPlanJson: {
        note: "Mode fallback in-memory aktif. Hubungkan DATABASE_URL PostgreSQL (Supabase) untuk mengeksekusi EXPLAIN ANALYZE secara nyata.",
        presetId,
      },
    };
    return res.json(response);
  }),
);

// ----------------------------------------------------------------------------
// 5. GET /api/admin/reports (Laporan Dinamis Berbasis Fungsi SQL fn_laporan_barang)
// ----------------------------------------------------------------------------

function computeReportSummary(rows: AdminReportRow[]): AdminReportSummary {
  const totalRows = rows.length;
  const sudahDiambil = rows.filter((r) => r.status === "RETURNED").length;
  const belumDiambil = totalRows - sudahDiambil;
  const hilang = rows.filter((r) => r.tipe === "HILANG").length;
  const temuan = rows.filter((r) => r.tipe === "TEMUAN").length;
  return {
    totalRows,
    sudahDiambil,
    belumDiambil,
    hilang,
    temuan,
    tingkatDiambilPersen:
      totalRows > 0 ? Math.round((sudahDiambil / totalRows) * 1000) / 10 : 0,
  };
}

adminRouter.get(
  "/reports",
  asyncHandler(async (req, res) => {
    const startedAt = performance.now();
    const parsed = reportQuerySchema.parse(req.query);
    assertValidDateRange(parsed.tanggalAwal, parsed.tanggalAkhir);

    const filters: AdminReportFilters = {
      tanggalAwal: parsed.tanggalAwal,
      tanggalAkhir: parsed.tanggalAkhir,
      bulan: parsed.bulan,
      tahun: parsed.tahun,
      kategori: parsed.kategori,
      kodeGedung: parsed.kodeGedung || undefined,
      statusAmbil: parsed.statusAmbil,
      tipe: parsed.tipe,
    };
    const generatedSql = buildReportSqlPreview(filters);

    if (await isPostgresActive()) {
      const pool = getPool()!;
      const fnReady = await ensureReportSqlFunction(pool);

      const yearsRes = await pool.query(`
        SELECT DISTINCT EXTRACT(YEAR FROM (waktu_kejadian AT TIME ZONE 'Asia/Jakarta'))::int AS tahun
        FROM items
        ORDER BY tahun DESC;
      `);
      const availableYears = yearsRes.rows
        .map((r) => Number(r.tahun))
        .filter((y) => Number.isFinite(y));

      let sqlFunctionUsed = false;
      let rawRows: Record<string, unknown>[] = [];

      if (fnReady) {
        try {
          const fnRes = await pool.query(
            `SELECT * FROM public.fn_laporan_barang($1::date, $2::date, $3::int, $4::int, $5::text, $6::text, $7::text, $8::text);`,
            [
              filters.tanggalAwal ?? null,
              filters.tanggalAkhir ?? null,
              filters.bulan ?? null,
              filters.tahun ?? null,
              filters.kategori ?? null,
              filters.kodeGedung ?? null,
              filters.statusAmbil ?? null,
              filters.tipe ?? null,
            ],
          );
          rawRows = fnRes.rows;
          sqlFunctionUsed = true;
        } catch (err) {
          console.warn(
            "[FindIt Report] Gagal memanggil fn_laporan_barang; beralih ke query SQL parameterized langsung.",
            err instanceof Error ? err.message : err,
          );
        }
      }

      if (!sqlFunctionUsed) {
        const { clause, params } = buildItemWhereClause(filters, "i", "l");
        const fallbackSql = `
          SELECT
            i.id,
            i.tipe,
            i.nama_barang,
            i.kategori,
            i.status,
            CASE WHEN i.status = 'RETURNED' THEN 'Sudah Diambil' ELSE 'Belum Diambil' END AS status_pengambilan,
            l.kode_gedung,
            l.nama_gedung,
            l.fakultas_zona,
            u.nama AS pelapor_nama,
            i.waktu_kejadian,
            EXTRACT(MONTH FROM (i.waktu_kejadian AT TIME ZONE 'Asia/Jakarta'))::int AS bulan_kejadian,
            EXTRACT(YEAR FROM (i.waktu_kejadian AT TIME ZONE 'Asia/Jakarta'))::int AS tahun_kejadian
          FROM items i
          JOIN locations l ON l.id = i.location_id
          JOIN users u ON u.id = i.reporter_id
          ${clause}
          ORDER BY i.waktu_kejadian DESC, i.id DESC;
        `;
        const fallbackRes = await pool.query(fallbackSql, params);
        rawRows = fallbackRes.rows;
      }

      const rows: AdminReportRow[] = rawRows.map((r) => ({
        id: Number(r.id),
        tipe: String(r.tipe) as ItemType,
        namaBarang: String(r.nama_barang),
        kategori: String(r.kategori) as ItemCategory,
        status: String(r.status) as ItemStatus,
        statusPengambilan:
          String(r.status) === "RETURNED" ? "Sudah Diambil" : "Belum Diambil",
        kodeGedung: String(r.kode_gedung),
        namaGedung: String(r.nama_gedung),
        fakultasZona: String(r.fakultas_zona),
        pelaporNama: String(r.pelapor_nama),
        waktuKejadian:
          toIsoNullable(r.waktu_kejadian as Date | string | null | undefined) ??
          new Date().toISOString(),
        bulanKejadian: Number(r.bulan_kejadian ?? 1),
        tahunKejadian: Number(r.tahun_kejadian ?? new Date().getFullYear()),
      }));

      const executionTimeMs = Math.round((performance.now() - startedAt) * 100) / 100;
      const response: AdminReportResponse = {
        dbMode: "postgres",
        sqlFunctionUsed,
        executionTimeMs,
        filters,
        availableYears:
          availableYears.length > 0 ? availableYears : [new Date().getFullYear()],
        summary: computeReportSummary(rows),
        generatedSql,
        rows,
      };
      return res.json(response);
    }

    const memResult = getMemoryStore().getAdminDynamicReport(filters);
    const executionTimeMs = Math.round((performance.now() - startedAt) * 100) / 100;
    const response: AdminReportResponse = {
      dbMode: "memory",
      sqlFunctionUsed: false,
      executionTimeMs,
      filters,
      availableYears: memResult.availableYears,
      summary: memResult.summary,
      generatedSql,
      rows: memResult.rows,
    };
    return res.json(response);
  }),
);
