import crypto from "node:crypto";
import "dotenv/config";
import { sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/node-postgres";
import pg from "pg";
import * as schema from "./schema.js";
import { buildSeedDataset } from "./seed-data.js";
import { CREATE_LAPORAN_BARANG_FUNCTION_SQL } from "./sql-functions.js";

function hashSeedPassword(plain: string, uid: string): string {
  const salt = crypto.createHash("sha256").update(`findit-seed-salt:${uid}`).digest("hex").slice(0, 24);
  const derived = crypto.scryptSync(plain, salt, 32).toString("hex");
  return `${salt}:${derived}`;
}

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
          item_logs,
          claims,
          items,
          locations,
          users
        RESTART IDENTITY CASCADE;
      `);
    }

    // 1. Seed Locations (9 gedung resmi kampus UPNVJT)
    console.log(`[db:seed] Mengisi ${dataset.locations.length} lokasi resmi kampus UPNVJT...`);
    for (const loc of dataset.locations) {
      await db
        .insert(schema.locations)
        .values(loc)
        .onConflictDoNothing({ target: schema.locations.kodeGedung });
    }
    const allLocations = await db.select().from(schema.locations);
    const locationByKode = new Map(allLocations.map((l) => [l.kodeGedung, l]));

    // 2. Seed Users
    console.log(`[db:seed] Mengisi ${dataset.users.length} akun civitas & petugas...`);
    for (const user of dataset.users) {
      await db
        .insert(schema.users)
        .values({
          ...user,
          passwordHash: hashSeedPassword("findit1234", user.uid),
        })
        .onConflictDoNothing({ target: schema.users.uid });
    }
    const allUsers = await db.select().from(schema.users);
    const userByUid = new Map(allUsers.map((u) => [u.uid, u]));

    // 3. Seed Items, Claims, & Activity Logs (idempoten)
    const [{ count: existingItemsCount }] = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(schema.items);

    const itemIdByKey = new Map<string, number>();

    if (existingItemsCount === 0) {
      console.log(`[db:seed] Mengisi ${dataset.items.length} catatan barang kampus...`);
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

      console.log(`[db:seed] Mengisi ${dataset.logs.length} riwayat aktivitas (item_logs)...`);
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

    await pool.query(CREATE_LAPORAN_BARANG_FUNCTION_SQL);
    console.log("[db:seed] Stored function public.fn_laporan_barang berhasil dipasang.");

    await pool.query(`
      ANALYZE users;
      ANALYZE locations;
      ANALYZE items;
      ANALYZE claims;
      ANALYZE item_logs;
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
