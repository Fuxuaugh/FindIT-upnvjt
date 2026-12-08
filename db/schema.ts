import {
  index,
  integer,
  jsonb,
  pgTable,
  serial,
  text,
  timestamp,
  varchar,
} from "drizzle-orm/pg-core";
import type { ItemAttributes } from "../shared/types.js";

// ============================================================================
// Skema Database Operasional FindIt UPNVJT (PostgreSQL / Supabase)
// ============================================================================

export const users = pgTable(
  "users",
  {
    id: serial("id").primaryKey(),
    uid: varchar("uid", { length: 128 }).notNull().unique(),
    nama: varchar("nama", { length: 160 }).notNull(),
    npmNim: varchar("npm_nim", { length: 32 }).notNull(),
    emailKampus: varchar("email_kampus", { length: 160 }).notNull().unique(),
    jenisKelamin: varchar("jenis_kelamin", { length: 16 }),
    noWa: varchar("no_wa", { length: 32 }),
    fakultas: varchar("fakultas", { length: 120 }).notNull(),
    role: varchar("role", { length: 24 }).notNull().default("MAHASISWA"),
    passwordHash: varchar("password_hash", { length: 256 }),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [index("idx_users_role_fakultas").on(table.role, table.fakultas)],
);

export const locations = pgTable(
  "locations",
  {
    id: serial("id").primaryKey(),
    kodeGedung: varchar("kode_gedung", { length: 32 }).notNull().unique(),
    namaGedung: varchar("nama_gedung", { length: 160 }).notNull(),
    fakultasZona: varchar("fakultas_zona", { length: 120 }).notNull(),
  },
  (table) => [index("idx_locations_zona").on(table.fakultasZona)],
);

export const items = pgTable(
  "items",
  {
    id: serial("id").primaryKey(),
    reporterId: integer("reporter_id")
      .notNull()
      .references(() => users.id, { onDelete: "restrict" }),
    locationId: integer("location_id")
      .notNull()
      .references(() => locations.id, { onDelete: "restrict" }),
    tipe: varchar("tipe", { length: 16 }).notNull(), // HILANG | TEMUAN
    namaBarang: varchar("nama_barang", { length: 200 }).notNull(),
    kategori: varchar("kategori", { length: 48 }).notNull(),
    deskripsiPublik: text("deskripsi_publik").notNull(),
    pertanyaanVerifikasi: text("pertanyaan_verifikasi").notNull(),
    jawabanRahasiaHash: varchar("jawaban_rahasia_hash", { length: 256 }).notNull(),
    atributKhusus: jsonb("atribut_khusus")
      .$type<ItemAttributes>()
      .notNull()
      .default({}),
    waktuKejadian: timestamp("waktu_kejadian", { withTimezone: true }).notNull(),
    fotoUrl: text("foto_url"),
    status: varchar("status", { length: 24 }).notNull().default("OPEN"), // OPEN | MATCHED | CLAIMED | RETURNED
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    // Composite B-Tree Index untuk penyaringan katalog cepat
    index("idx_items_tipe_status_kategori").on(table.tipe, table.status, table.kategori),
    // B-Tree Index untuk pencarian per gedung dan pengurutan linimasa terbaru
    index("idx_items_location_waktu_desc").on(table.locationId, table.waktuKejadian.desc()),
    // GIN Index pada kolom atribut detail JSONB
    index("idx_items_atribut_khusus_gin").using("gin", table.atributKhusus),
    // Index FK pelapor
    index("idx_items_reporter_id").on(table.reporterId),
  ],
);

export const claims = pgTable(
  "claims",
  {
    id: serial("id").primaryKey(),
    itemId: integer("item_id")
      .notNull()
      .references(() => items.id, { onDelete: "cascade" }),
    claimantId: integer("claimant_id")
      .notNull()
      .references(() => users.id, { onDelete: "restrict" }),
    buktiKepemilikan: text("bukti_kepemilikan").notNull(),
    jawabanVerifikasiUser: text("jawaban_verifikasi_user").notNull(),
    catatanPetugas: text("catatan_petugas"),
    statusKlaim: varchar("status_klaim", { length: 24 }).notNull().default("PENDING"), // PENDING | APPROVED | REJECTED
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    resolvedAt: timestamp("resolved_at", { withTimezone: true }),
  },
  (table) => [
    index("idx_claims_item_status").on(table.itemId, table.statusKlaim),
    index("idx_claims_claimant").on(table.claimantId),
  ],
);

export const itemLogs = pgTable(
  "item_logs",
  {
    id: serial("id").primaryKey(),
    lsn: integer("lsn").notNull().unique(),
    txId: varchar("tx_id", { length: 64 }).notNull(),
    opType: varchar("op_type", { length: 24 }).notNull(),
    itemId: integer("item_id").references(() => items.id, { onDelete: "set null" }),
    actorId: integer("actor_id").references(() => users.id, { onDelete: "set null" }),
    statusSebelum: varchar("status_sebelum", { length: 32 }),
    statusSesudah: varchar("status_sesudah", { length: 32 }),
    catatan: text("catatan").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index("idx_item_logs_item_lsn").on(table.itemId, table.lsn),
    index("idx_item_logs_tx_id").on(table.txId),
    index("idx_item_logs_actor_id").on(table.actorId),
  ],
);

export type UserRow = typeof users.$inferSelect;
export type LocationRow = typeof locations.$inferSelect;
export type ItemRow = typeof items.$inferSelect;
export type ClaimRow = typeof claims.$inferSelect;
export type ItemLogRow = typeof itemLogs.$inferSelect;
