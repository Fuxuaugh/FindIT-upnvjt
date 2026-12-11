-- ============================================================================
-- FindIt UPNVJT — Kumpulan Query SQL Demo Basis Data Lanjut (PostgreSQL 16)
-- Siap dijalankan langsung di Supabase SQL Editor saat sesi tanya-jawab dosen.
-- ============================================================================

-- ----------------------------------------------------------------------------
-- BAB 4: Recovery, Logging & Transaksi ACID (WAL-style item_logs)
-- ----------------------------------------------------------------------------

-- 1. Melihat 20 catatan log transaksi terakhir (LSN, TX_ID, BEGIN/UPDATE/COMMIT/CLR/CHECKPOINT)
SELECT
  l.lsn,
  l.tx_id,
  l.op_type,
  l.status_sebelum AS v1_lama,
  l.status_sesudah AS v2_baru,
  i.nama_barang,
  u.nama AS aktor,
  l.catatan,
  l.created_at
FROM item_logs l
LEFT JOIN items i ON i.id = l.item_id
LEFT JOIN users u ON u.id = l.actor_id
ORDER BY l.lsn DESC
LIMIT 20;

-- 2. Rekap operasi transaksi (termasuk CHECKPOINT & CLR/ABORT)
SELECT op_type, COUNT(*) AS jumlah_record
FROM item_logs
GROUP BY op_type
ORDER BY jumlah_record DESC;


-- ----------------------------------------------------------------------------
-- BAB 5, 6, 7: Indexing (B-Tree, GIN), Statistik Katalog (ANALYZE) & EXPLAIN
-- ----------------------------------------------------------------------------

-- 3. Perbarui statistik katalog (Bab 7 Slide 12)
ANALYZE users;
ANALYZE locations;
ANALYZE items;
ANALYZE claims;
ANALYZE item_logs;

-- 4. Cek statistik katalog (n_r, jumlah scan, waktu terakhir ANALYZE)
SELECT
  relname AS tabel,
  n_live_tup AS n_r_live,
  seq_scan,
  idx_scan,
  GREATEST(last_analyze, last_autoanalyze) AS terakhir_analyze
FROM pg_stat_user_tables
WHERE schemaname = 'public'
ORDER BY relname;

-- 5. Daftar indeks B-Tree & GIN aktif pada skema FindIt
SELECT tablename, indexname, indexdef
FROM pg_indexes
WHERE schemaname = 'public'
  AND tablename IN ('users', 'locations', 'items', 'claims', 'item_logs')
ORDER BY tablename, indexname;

-- 6. EXPLAIN ANALYZE — Filter multikondisi (Composite B-Tree idx_items_tipe_status_kategori)
EXPLAIN (ANALYZE, BUFFERS)
SELECT id, nama_barang, kategori, status
FROM items
WHERE tipe = 'TEMUAN' AND status = 'OPEN' AND kategori = 'Elektronik'
LIMIT 25;

-- 7. EXPLAIN ANALYZE — Pencarian atribut semi-terstruktur JSONB (GIN idx_items_atribut_khusus_gin)
EXPLAIN (ANALYZE, BUFFERS)
SELECT id, nama_barang, atribut_khusus
FROM items
WHERE atribut_khusus @> '{"warna":"Hitam"}'::jsonb
LIMIT 20;

-- 8. EXPLAIN ANALYZE — Join items × locations + urut waktu terbaru (B-Tree DESC)
EXPLAIN (ANALYZE, BUFFERS)
SELECT i.id, i.nama_barang, l.kode_gedung, i.waktu_kejadian
FROM items i
JOIN locations l ON l.id = i.location_id
WHERE l.kode_gedung = 'FIK-01'
ORDER BY i.waktu_kejadian DESC
LIMIT 20;


-- ----------------------------------------------------------------------------
-- BAB 12: SQL/XML (XMLELEMENT, XMLATTRIBUTES, XMLFOREST, XMLAGG) + UU PDP
-- ----------------------------------------------------------------------------

-- 9. Terbitkan katalog barang sebagai dokumen XML tunggal (tanpa jawaban_rahasia_hash & no_wa)
SELECT XMLELEMENT(
  NAME "laporan_findit_upnvjt",
  XMLATTRIBUTES(
    to_char(now() AT TIME ZONE 'Asia/Jakarta', 'YYYY-MM-DD"T"HH24:MI:SS+07:00') AS "generated_at",
    COUNT(i.id) AS "total_barang",
    'UU PDP No. 27/2022' AS "kepatuhan"
  ),
  XMLAGG(
    XMLELEMENT(
      NAME "barang",
      XMLATTRIBUTES(i.id AS "id", i.tipe AS "tipe", i.status AS "status"),
      XMLFOREST(
        i.nama_barang AS "nama",
        i.kategori AS "kategori",
        l.kode_gedung AS "kode_gedung",
        l.fakultas_zona AS "zona",
        u.nama AS "pelapor"
      )
    ) ORDER BY i.waktu_kejadian DESC
  )
) AS dokumen_xml
FROM items i
JOIN locations l ON l.id = i.location_id
JOIN users u ON u.id = i.reporter_id
WHERE i.status <> 'RETURNED';


-- ----------------------------------------------------------------------------
-- BAB 13: Data Warehouse & OLAP (ROLLUP, CUBE, GROUPING, Window Functions)
-- ----------------------------------------------------------------------------

-- 10. GROUP BY ROLLUP — Hierarki Zona Fakultas -> Gedung Kampus + rasio non-additive benar
SELECT
  COALESCE(l.fakultas_zona, '(TOTAL KAMPUS)') AS zona,
  COALESCE(l.kode_gedung, '(subtotal)') AS gedung,
  COUNT(i.id) AS total_kasus,
  COUNT(i.id) FILTER (WHERE i.status = 'RETURNED') AS dikembalikan,
  ROUND(
    100.0 * COUNT(i.id) FILTER (WHERE i.status = 'RETURNED') / NULLIF(COUNT(i.id), 0),
    1
  ) AS tingkat_kembali_persen,
  GROUPING(l.fakultas_zona, l.kode_gedung) AS g
FROM items i
JOIN locations l ON l.id = i.location_id
GROUP BY ROLLUP (l.fakultas_zona, l.kode_gedung)
ORDER BY GROUPING(l.fakultas_zona), l.fakultas_zona NULLS LAST, GROUPING(l.kode_gedung), total_kasus DESC;

-- 11. GROUP BY CUBE — Semua kombinasi Kategori × Tipe Laporan
SELECT
  COALESCE(kategori, '(semua kategori)') AS kategori,
  COALESCE(tipe, '(semua tipe)') AS tipe,
  COUNT(*) AS total_kasus,
  COUNT(*) FILTER (WHERE status = 'RETURNED') AS dikembalikan,
  GROUPING(kategori, tipe) AS g
FROM items
GROUP BY CUBE (kategori, tipe)
ORDER BY g ASC, total_kasus DESC;

-- 12. Window Functions — Tren Bulanan: Kumulatif (SUM OVER), Selisih Bulan Lalu (LAG), Porsi (%)
WITH bulanan AS (
  SELECT
    to_char(date_trunc('month', waktu_kejadian AT TIME ZONE 'Asia/Jakarta'), 'YYYY-MM') AS bulan,
    COUNT(*) AS jumlah_kasus,
    COUNT(*) FILTER (WHERE status = 'RETURNED') AS dikembalikan
  FROM items
  GROUP BY 1
)
SELECT
  bulan,
  jumlah_kasus,
  dikembalikan,
  SUM(jumlah_kasus) OVER (ORDER BY bulan) AS kumulatif_kasus,
  jumlah_kasus - LAG(jumlah_kasus) OVER (ORDER BY bulan) AS selisih_bulan_lalu,
  ROUND(100.0 * jumlah_kasus / NULLIF(SUM(jumlah_kasus) OVER (), 0), 2) AS porsi_persen
FROM bulanan
ORDER BY bulan ASC;

-- 13. Window Function RANK() OVER — Peringkat 9 Gedung Kampus
SELECT
  RANK() OVER (ORDER BY COUNT(i.id) DESC, l.kode_gedung ASC) AS peringkat,
  l.kode_gedung,
  l.nama_gedung,
  COUNT(i.id) AS total_kasus,
  ROUND(100.0 * COUNT(i.id) / NULLIF(SUM(COUNT(i.id)) OVER (), 0), 2) AS porsi_persen
FROM locations l
LEFT JOIN items i ON i.location_id = l.id
GROUP BY l.id, l.kode_gedung, l.nama_gedung
ORDER BY peringkat ASC;


-- ----------------------------------------------------------------------------
-- FUNGSI SQL LAPORAN DINAMIS BERPARAMETER (Input User Admin Panel)
-- ----------------------------------------------------------------------------

-- 14. Definisi PostgreSQL Stored Function fn_laporan_barang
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

-- 15. Contoh pemanggilan fungsi berdasarkan inputan user (Sudah Diambil, Elektronik, Nov 2026)
SELECT *
FROM public.fn_laporan_barang(
  p_tanggal_awal => NULL,
  p_tanggal_akhir => NULL,
  p_bulan => 11,
  p_tahun => 2026,
  p_kategori => 'Elektronik',
  p_kode_gedung => NULL,
  p_status_ambil => 'SUDAH_DIAMBIL',
  p_tipe => NULL
);
