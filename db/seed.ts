import "dotenv/config";
import { eq, sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/node-postgres";
import pg from "pg";
import * as schema from "./schema";
import { buildDimWaktuFromDate, buildSeedDataset } from "./seed-data";

const { Pool } = pg;

async function main() {
  const connectionString = (process.env.DIRECT_URL || process.env.DATABASE_URL || "").trim();
  if (
    !connectionString ||
    connectionString.includes("[PROJECT-REF]") ||
    connectionString.includes("[PASSWORD]")
  ) {
    console.error(
      "[db:seed] DIRECT_URL atau DATABASE_URL belum dikonfigurasi di .env. Salin .env.example ke .env dan isi kredensial Supabase PostgreSQL Anda terlebih dahulu.",
    );
    process.exit(1);
  }

  const isLocal =
    connectionString.includes("@localhost") ||
    connectionString.includes("@127.0.0.1") ||
    connectionString.includes("sslmode=disable");

  const pool = new Pool({
    connectionString,
    max: 3,
    ssl: isLocal ? false : { rejectUnauthorized: false },
  });

  const db = drizzle(pool, { schema });
  const forceReset = process.argv.includes("--reset");

  try {
    console.log("[db:seed] Menghubungkan ke PostgreSQL (Supabase)...");
    await pool.query("SELECT 1");

    const dataset = buildSeedDataset();

    if (forceReset) {
      console.log("[db:seed] Flag --reset aktif: mengosongkan tabel FindIt...");
      await pool.query(`
        TRUNCATE TABLE
          fact_lost_found,
          dim_waktu,
          dim_lokasi,
          dim_kategori,
          item_logs,
          claims,
          items,
          locations,
          users
        RESTART IDENTITY CASCADE;
      `);
    }

    // 1. Seed Locations (idempoten berdasarkan kode_gedung)
    console.log(`[db:seed] Mengisi ${dataset.locations.length} lokasi resmi kampus UPNVJT...`);
    for (const loc of dataset.locations) {
      await db
        .insert(schema.locations)
        .values(loc)
        .onConflictDoNothing({ target: schema.locations.kodeGedung });
    }
    const allLocations = await db.select().from(schema.locations);
    const locationByKode = new Map(allLocations.map((l) => [l.kodeGedung, l]));

    // 2. Seed Users (idempoten berdasarkan uid)
    console.log(`[db:seed] Mengisi ${dataset.users.length} akun contoh mahasiswa & petugas...`);
    for (const user of dataset.users) {
      await db
        .insert(schema.users)
        .values(user)
        .onConflictDoNothing({ target: schema.users.uid });
    }
    const allUsers = await db.select().from(schema.users);
    const userByUid = new Map(allUsers.map((u) => [u.uid, u]));

    // 3. Seed Dim Kategori (idempoten)
    for (const cat of dataset.categories) {
      await db
        .insert(schema.dimKategori)
        .values(cat)
        .onConflictDoNothing({ target: schema.dimKategori.namaKategori });
    }

    // 4. Seed Dim Lokasi dengan contoh SCD Type 2 pada FIK-01 (idempoten)
    const existingDimLokasi = await db.select().from(schema.dimLokasi);
    if (existingDimLokasi.length === 0) {
      for (const loc of allLocations) {
        if (loc.kodeGedung === "FIK-01") {
          await db.insert(schema.dimLokasi).values([
            {
              locationId: loc.id,
              kodeGedung: loc.kodeGedung,
              namaGedung: "Gedung FIK I (Pra-Renovasi Rungkut)",
              fakultasZona: loc.fakultasZona,
              versiScd: 1,
              isCurrent: false,
              effectiveFrom: new Date("2025-08-01T00:00:00.000Z"),
              effectiveTo: new Date("2026-01-31T23:59:59.000Z"),
            },
            {
              locationId: loc.id,
              kodeGedung: loc.kodeGedung,
              namaGedung: loc.namaGedung,
              fakultasZona: loc.fakultasZona,
              versiScd: 2,
              isCurrent: true,
              effectiveFrom: new Date("2026-02-01T00:00:00.000Z"),
              effectiveTo: null,
            },
          ]);
        } else {
          await db.insert(schema.dimLokasi).values({
            locationId: loc.id,
            kodeGedung: loc.kodeGedung,
            namaGedung: loc.namaGedung,
            fakultasZona: loc.fakultasZona,
            versiScd: 1,
            isCurrent: true,
            effectiveFrom: new Date("2025-08-01T00:00:00.000Z"),
            effectiveTo: null,
          });
        }
      }
    }

    // 5. Cek apakah items sudah pernah di-seed agar idempoten
    const [{ count: existingItemsCount }] = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(schema.items);

    const itemIdByKey = new Map<string, number>();

    if (existingItemsCount === 0) {
      console.log(`[db:seed] Mengisi ${dataset.items.length} catatan barang lintas 3 semester...`);
      for (const item of dataset.items) {
        const reporter = userByUid.get(item.reporterUid) ?? allUsers[0];
        const loc = locationByKode.get(item.kodeGedung) ?? allLocations[0];
        const [inserted] = await db
          .insert(schema.items)
          .values({
            reporterId: reporter.id,
            locationId: loc.id,
            tipe: item.tipe,
            namaBarang: item.namaBarang,
            kategori: item.kategori,
            deskripsiPublik: item.deskripsiPublik,
            pertanyaanVerifikasi: item.pertanyaanVerifikasi,
            jawabanRahasiaHash: item.jawabanRahasiaHash,
            atributKhusus: item.atributKhusus,
            waktuKejadian: item.waktuKejadian,
            fotoUrl: item.fotoUrl,
            status: item.status,
            createdAt: item.createdAt,
          })
          .returning({ id: schema.items.id });

        itemIdByKey.set(item.key, inserted.id);
      }

      console.log(`[db:seed] Mengisi ${dataset.claims.length} data klaim verifikasi...`);
      for (const claim of dataset.claims) {
        const itemId = itemIdByKey.get(claim.itemKey);
        const claimant = userByUid.get(claim.claimantUid) ?? allUsers[0];
        if (!itemId) continue;

        await db.insert(schema.claims).values({
          itemId,
          claimantId: claimant.id,
          buktiKepemilikan: claim.buktiKepemilikan,
          jawabanVerifikasiUser: claim.jawabanVerifikasiUser,
          catatanPetugas: claim.catatanPetugas,
          statusKlaim: claim.statusKlaim,
          createdAt: claim.createdAt,
          resolvedAt: claim.resolvedAt,
        });
      }

      console.log(`[db:seed] Mengisi ${dataset.logs.length} baris WAL audit log (item_logs)...`);
      for (const log of dataset.logs) {
        const itemId = log.itemKey ? (itemIdByKey.get(log.itemKey) ?? null) : null;
        const actor = log.actorUid ? (userByUid.get(log.actorUid) ?? null) : null;
        await db
          .insert(schema.itemLogs)
          .values({
            lsn: log.lsn,
            txId: log.txId,
            opType: log.opType,
            itemId,
            actorId: actor ? actor.id : null,
            statusSebelum: log.statusSebelum,
            statusSesudah: log.statusSesudah,
            catatan: log.catatan,
            createdAt: log.createdAt,
          })
          .onConflictDoNothing({ target: schema.itemLogs.lsn });
      }
    } else {
      console.log(
        `[db:seed] Tabel items sudah memiliki ${existingItemsCount} baris; melewati insert duplikat (gunakan --reset untuk mengisi ulang).`,
      );
    }

    // 6. Sinkronisasi awal Star Schema (dim_waktu & fact_lost_found) — idempoten
    console.log("[db:seed] Menyinkronkan tabel dimensi waktu & fact_lost_found (Bab 13)...");
    const currentItems = await db.select().from(schema.items);
    const approvedClaims = await db
      .select()
      .from(schema.claims)
      .where(eq(schema.claims.statusKlaim, "APPROVED"));
    const approvedByItem = new Map(approvedClaims.map((c) => [c.itemId, c]));

    const dimLokasiCurrent = await db
      .select()
      .from(schema.dimLokasi)
      .where(eq(schema.dimLokasi.isCurrent, true));
    const dimLocByLocId = new Map(dimLokasiCurrent.map((d) => [d.locationId, d]));

    const allDimCat = await db.select().from(schema.dimKategori);
    const dimCatByName = new Map(allDimCat.map((c) => [c.namaKategori, c]));

    const insertedDateKeys = new Set<number>();
    for (const item of currentItems) {
      const dw = buildDimWaktuFromDate(new Date(item.waktuKejadian));
      if (!insertedDateKeys.has(dw.dateKey)) {
        await db
          .insert(schema.dimWaktu)
          .values(dw)
          .onConflictDoNothing({ target: schema.dimWaktu.dateKey });
        insertedDateKeys.add(dw.dateKey);
      }

      const locDim = dimLocByLocId.get(item.locationId) ?? dimLokasiCurrent[0];
      const catDim = dimCatByName.get(item.kategori) ?? allDimCat[0];
      const isReturned = item.status === "RETURNED" ? 1 : 0;
      const claim = approvedByItem.get(item.id);
      let durasiKembaliJam: number | null = null;
      if (isReturned === 1) {
        if (claim?.resolvedAt) {
          const diff =
            (new Date(claim.resolvedAt).getTime() - new Date(item.createdAt).getTime()) /
            (1000 * 60 * 60);
          durasiKembaliJam = Math.max(0.5, Math.round(diff * 10) / 10);
        } else {
          durasiKembaliJam = 14.5;
        }
      }

      await db
        .insert(schema.factLostFound)
        .values({
          itemId: item.id,
          dateKey: dw.dateKey,
          locationKey: locDim.locationKey,
          categoryKey: catDim.categoryKey,
          tipe: item.tipe,
          jumlahKasus: 1,
          isReturned,
          durasiKembaliJam,
        })
        .onConflictDoNothing({ target: schema.factLostFound.itemId });
    }

    // 7. Jalankan ANALYZE agar statistik pg_class & pg_stats akurat untuk Lab Bab 5–7
    console.log("[db:seed] Menjalankan ANALYZE pada seluruh tabel OLTP & Data Warehouse...");
    await pool.query(`
      ANALYZE users;
      ANALYZE locations;
      ANALYZE items;
      ANALYZE claims;
      ANALYZE item_logs;
      ANALYZE dim_waktu;
      ANALYZE dim_lokasi;
      ANALYZE dim_kategori;
      ANALYZE fact_lost_found;
    `);

    console.log("[db:seed] Seeding FindIt UPNVJT selesai dengan sukses!");
  } finally {
    await pool.end();
  }
}

main().catch((err) => {
  console.error("[db:seed] Gagal menjalankan seeding:", err);
  process.exit(1);
});
