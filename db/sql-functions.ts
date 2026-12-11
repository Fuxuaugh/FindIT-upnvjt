import type pg from "pg";
import type { AdminReportFilters } from "../shared/types.js";

/**
 * Definisi PostgreSQL Stored Function `public.fn_laporan_barang`
 * yang dipanggil oleh backend berdasarkan inputan filter user (tanggal, bulan,
 * tahun, kategori barang, gedung/ruangan, status pengambilan, dan tipe).
 */
export const CREATE_LAPORAN_BARANG_FUNCTION_SQL = `
CREATE OR REPLACE FUNCTION public.fn_laporan_barang(
  p_tanggal_awal DATE DEFAULT NULL,
  p_tanggal_akhir DATE DEFAULT NULL,
  p_bulan INT DEFAULT NULL,
  p_tahun INT DEFAULT NULL,
  p_kategori TEXT DEFAULT NULL,
  p_kode_gedung TEXT DEFAULT NULL,
  p_status_ambil TEXT DEFAULT NULL,
  p_tipe TEXT DEFAULT NULL
)
RETURNS TABLE (
  id INT,
  tipe VARCHAR(16),
  nama_barang VARCHAR(200),
  kategori VARCHAR(48),
  status VARCHAR(24),
  status_pengambilan TEXT,
  kode_gedung VARCHAR(32),
  nama_gedung VARCHAR(160),
  fakultas_zona VARCHAR(120),
  pelapor_nama VARCHAR(160),
  waktu_kejadian TIMESTAMPTZ,
  bulan_kejadian INT,
  tahun_kejadian INT
)
LANGUAGE sql
STABLE
AS $$
  SELECT
    i.id,
    i.tipe,
    i.nama_barang,
    i.kategori,
    i.status,
    CASE
      WHEN i.status = 'RETURNED' THEN 'Sudah Diambil'
      ELSE 'Belum Diambil'
    END AS status_pengambilan,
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
  WHERE
    (p_tanggal_awal IS NULL OR (i.waktu_kejadian AT TIME ZONE 'Asia/Jakarta')::date >= p_tanggal_awal)
    AND (p_tanggal_akhir IS NULL OR (i.waktu_kejadian AT TIME ZONE 'Asia/Jakarta')::date <= p_tanggal_akhir)
    AND (p_bulan IS NULL OR EXTRACT(MONTH FROM (i.waktu_kejadian AT TIME ZONE 'Asia/Jakarta'))::int = p_bulan)
    AND (p_tahun IS NULL OR EXTRACT(YEAR FROM (i.waktu_kejadian AT TIME ZONE 'Asia/Jakarta'))::int = p_tahun)
    AND (p_kategori IS NULL OR i.kategori = p_kategori)
    AND (p_kode_gedung IS NULL OR lower(l.kode_gedung) = lower(p_kode_gedung))
    AND (
      p_status_ambil IS NULL
      OR (p_status_ambil = 'SUDAH_DIAMBIL' AND i.status = 'RETURNED')
      OR (p_status_ambil = 'BELUM_DIAMBIL' AND i.status <> 'RETURNED')
    )
    AND (p_tipe IS NULL OR i.tipe = p_tipe)
  ORDER BY i.waktu_kejadian DESC, i.id DESC;
$$;
`.trim();

let functionEnsured = false;

/**
 * Memastikan fungsi SQL `public.fn_laporan_barang` terpasang di PostgreSQL.
 * Bersifat idempoten dan menyimpan status di cache module agar ringan.
 */
export async function ensureReportSqlFunction(pool: pg.Pool): Promise<boolean> {
  if (functionEnsured) return true;
  try {
    await pool.query(CREATE_LAPORAN_BARANG_FUNCTION_SQL);
    functionEnsured = true;
    return true;
  } catch (err) {
    const message = err instanceof Error ? err.message : "unknown error";
    console.warn(
      `[FindIt DB] Gagal memasang fn_laporan_barang (${message}); menggunakan query parameterized langsung.`,
    );
    return false;
  }
}

function escapeSqlLiteral(val: string): string {
  return `'${val.replace(/'/g, "''")}'`;
}

/**
 * Menyusun pratinjau SQL yang mudah dibaca untuk ditampilkan pada panel transparansi UI.
 * Hanya digunakan sebagai string tampilan (eksekusi nyata ke DB memakai bind parameter $1..$8).
 */
export function buildReportSqlPreview(filters: AdminReportFilters): {
  functionCall: string;
  equivalentWhereSql: string;
  whereConditions: string[];
  functionDefinition: string;
} {
  const fnArgs: string[] = [
    `  p_tanggal_awal => ${filters.tanggalAwal ? `${escapeSqlLiteral(filters.tanggalAwal)}::date` : "NULL"}`,
    `  p_tanggal_akhir => ${filters.tanggalAkhir ? `${escapeSqlLiteral(filters.tanggalAkhir)}::date` : "NULL"}`,
    `  p_bulan => ${filters.bulan !== undefined ? String(filters.bulan) : "NULL"}`,
    `  p_tahun => ${filters.tahun !== undefined ? String(filters.tahun) : "NULL"}`,
    `  p_kategori => ${filters.kategori ? escapeSqlLiteral(filters.kategori) : "NULL"}`,
    `  p_kode_gedung => ${filters.kodeGedung ? escapeSqlLiteral(filters.kodeGedung) : "NULL"}`,
    `  p_status_ambil => ${filters.statusAmbil ? escapeSqlLiteral(filters.statusAmbil) : "NULL"}`,
    `  p_tipe => ${filters.tipe ? escapeSqlLiteral(filters.tipe) : "NULL"}`,
  ];

  const functionCall = [
    "SELECT *",
    "FROM public.fn_laporan_barang(",
    fnArgs.join(",\n"),
    ");",
  ].join("\n");

  const whereConditions: string[] = [];
  if (filters.tanggalAwal) {
    whereConditions.push(
      `(i.waktu_kejadian AT TIME ZONE 'Asia/Jakarta')::date >= ${escapeSqlLiteral(filters.tanggalAwal)}::date`,
    );
  }
  if (filters.tanggalAkhir) {
    whereConditions.push(
      `(i.waktu_kejadian AT TIME ZONE 'Asia/Jakarta')::date <= ${escapeSqlLiteral(filters.tanggalAkhir)}::date`,
    );
  }
  if (filters.bulan !== undefined) {
    whereConditions.push(
      `EXTRACT(MONTH FROM (i.waktu_kejadian AT TIME ZONE 'Asia/Jakarta'))::int = ${filters.bulan}`,
    );
  }
  if (filters.tahun !== undefined) {
    whereConditions.push(
      `EXTRACT(YEAR FROM (i.waktu_kejadian AT TIME ZONE 'Asia/Jakarta'))::int = ${filters.tahun}`,
    );
  }
  if (filters.kategori) {
    whereConditions.push(`i.kategori = ${escapeSqlLiteral(filters.kategori)}`);
  }
  if (filters.kodeGedung) {
    whereConditions.push(`lower(l.kode_gedung) = lower(${escapeSqlLiteral(filters.kodeGedung)})`);
  }
  if (filters.statusAmbil === "SUDAH_DIAMBIL") {
    whereConditions.push("i.status = 'RETURNED'");
  } else if (filters.statusAmbil === "BELUM_DIAMBIL") {
    whereConditions.push("i.status <> 'RETURNED'");
  }
  if (filters.tipe) {
    whereConditions.push(`i.tipe = ${escapeSqlLiteral(filters.tipe)}`);
  }

  const whereBlock =
    whereConditions.length > 0 ? `WHERE ${whereConditions.join("\n  AND ")}\n` : "";

  const equivalentWhereSql = [
    "SELECT",
    "  i.id, i.tipe, i.nama_barang, i.kategori, i.status,",
    "  CASE WHEN i.status = 'RETURNED' THEN 'Sudah Diambil' ELSE 'Belum Diambil' END AS status_pengambilan,",
    "  l.kode_gedung, l.nama_gedung, l.fakultas_zona, u.nama AS pelapor_nama, i.waktu_kejadian",
    "FROM items i",
    "JOIN locations l ON l.id = i.location_id",
    "JOIN users u ON u.id = i.reporter_id",
    `${whereBlock}ORDER BY i.waktu_kejadian DESC, i.id DESC;`,
  ].join("\n");

  return {
    functionCall,
    equivalentWhereSql,
    whereConditions,
    functionDefinition: CREATE_LAPORAN_BARANG_FUNCTION_SQL,
  };
}
