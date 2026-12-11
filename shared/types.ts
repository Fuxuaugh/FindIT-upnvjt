// Kontrak tipe bersama antara klien (React) dan server (Express / Vercel Serverless / Drizzle)

export type UserRole = "MAHASISWA" | "PETUGAS" | "ADMIN";
export type UserGender = "PEREMPUAN" | "LAKI_LAKI";
export type ItemType = "HILANG" | "TEMUAN";
export type ItemCategory =
  | "Elektronik"
  | "Dokumen/KTM"
  | "Kunci"
  | "Dompet/Tas"
  | "Aksesoris"
  | "Buku/ATK";
export type ItemStatus = "OPEN" | "MATCHED" | "CLAIMED" | "RETURNED";
export type ClaimStatus = "PENDING" | "APPROVED" | "REJECTED";
export type AuditOpType = "BEGIN" | "UPDATE" | "COMMIT" | "ABORT" | "CHECKPOINT" | "CLR";
export type DbMode = "postgres" | "memory";
export type AuthProviderMode = "supabase" | "demo";

export const ITEM_CATEGORIES: readonly ItemCategory[] = [
  "Elektronik",
  "Dokumen/KTM",
  "Kunci",
  "Dompet/Tas",
  "Aksesoris",
  "Buku/ATK",
] as const;

export const ITEM_TYPES: readonly ItemType[] = ["HILANG", "TEMUAN"] as const;
export const ITEM_STATUSES: readonly ItemStatus[] = [
  "OPEN",
  "MATCHED",
  "CLAIMED",
  "RETURNED",
] as const;

export const UPNVJT_FACULTIES: readonly string[] = [
  "Fakultas Ilmu Komputer (FIK)",
  "Fakultas Teknik (FT)",
  "Fakultas Ekonomi & Bisnis (FEB)",
  "Fakultas Ilmu Sosial & Politik (FISIP)",
  "Fakultas Pertanian (FP)",
  "Fakultas Arsitektur & Desain (FAD)",
  "Fakultas Hukum (FH)",
  "Fakultas Kedokteran (FK)",
  "Unit & Biro Kampus",
] as const;

export type ItemAttributes = Record<string, string | number | boolean | null>;

export interface User {
  id: number;
  uid: string;
  nama: string;
  npmNim: string;
  emailKampus: string;
  jenisKelamin: UserGender | null;
  noWa: string | null;
  fakultas: string;
  role: UserRole;
  createdAt: string;
}

export interface UserSummary {
  id: number;
  nama: string;
  npmNim: string;
  fakultas: string;
  role: UserRole;
}

export interface Location {
  id: number;
  kodeGedung: string;
  namaGedung: string;
  fakultasZona: string;
}

/**
 * Representasi publik barang.
 * Kontrak privasi (UU PDP No. 27/2022): `jawabanRahasiaHash` TIDAK PERNAH ada di tipe ini
 * dan tidak pernah dikirimkan ke klien publik.
 */
export interface ItemPublic {
  id: number;
  reporterId: number;
  locationId: number;
  tipe: ItemType;
  namaBarang: string;
  kategori: ItemCategory;
  deskripsiPublik: string;
  pertanyaanVerifikasi: string;
  atributKhusus: ItemAttributes;
  waktuKejadian: string;
  fotoUrl: string | null;
  status: ItemStatus;
  createdAt: string;
  location?: Location;
  reporter?: UserSummary;
  claimCount?: number;
  pendingClaimCount?: number;
}

export interface ItemLog {
  id: number;
  lsn: number;
  txId: string;
  opType: AuditOpType;
  itemId: number | null;
  actorId: number | null;
  statusSebelum: string | null;
  statusSesudah: string | null;
  catatan: string;
  createdAt: string;
  itemNama?: string | null;
  actorNama?: string | null;
}

export interface SuggestedMatch {
  item: ItemPublic;
  score: number;
  reasons: string[];
}

export interface Claim {
  id: number;
  itemId: number;
  claimantId: number;
  buktiKepemilikan: string;
  jawabanVerifikasiUser: string;
  catatanPetugas: string | null;
  statusKlaim: ClaimStatus;
  createdAt: string;
  resolvedAt: string | null;
  /** Hasil komparasi hash di server; hash/jawaban rahasia mentah tidak pernah terekspos */
  jawabanCocok: boolean;
  /** Kontak WA pengklaim — hanya dibuka oleh server saat statusKlaim === "APPROVED" (UU PDP) */
  claimantWa?: string | null;
  item?: ItemPublic;
  claimant?: UserSummary;
}

export interface ItemDetail extends ItemPublic {
  logs: ItemLog[];
  suggestedMatches: SuggestedMatch[];
  claimsSummary: {
    total: number;
    pending: number;
    approved: number;
    rejected: number;
  };
}

// ============================================================================
// Health, Metrics & Portal Requests/Responses
// ============================================================================

export interface HealthResponse {
  status: "ok";
  service: string;
  timestamp: string;
  dbMode: DbMode;
  databaseConnected: boolean;
  demoAuthEnabled: boolean;
  supabaseAuthConfigured: boolean;
  stats: {
    items: number;
    locations: number;
    logs: number;
    latestLsn: number;
  };
}

export interface MetricsResponse {
  dbMode: DbMode;
  totalItems: number;
  hilangAktif: number;
  temuanMenunggu: number;
  dalamVerifikasi: number;
  dikembalikan: number;
  tingkatPengembalianPersen: number;
  rataDurasiKembaliJam: number;
  gedungTeraktif: {
    locationId: number;
    kodeGedung: string;
    namaGedung: string;
    jumlahKasus: number;
  } | null;
  totalClaimsPending: number;
  byCategory: Array<{ kategori: ItemCategory; jumlah: number }>;
  byLocation: Array<{
    locationId: number;
    kodeGedung: string;
    namaGedung: string;
    jumlah: number;
  }>;
}

export interface ItemsListResponse {
  dbMode: DbMode;
  total: number;
  items: ItemPublic[];
}

export interface ClaimsListResponse {
  dbMode: DbMode;
  total: number;
  claims: Claim[];
}

export interface AuthDemoLoginRequest {
  role: "MAHASISWA" | "PETUGAS" | "ADMIN";
}

export interface AuthLoginRequest {
  identifier: string;
  password: string;
}

export interface AuthRegisterRequest {
  nama: string;
  npmNim: string;
  emailKampus: string;
  jenisKelamin: UserGender;
  fakultas: string;
  noWa: string;
  password: string;
}

export interface AuthSessionResponse {
  token: string;
  provider: AuthProviderMode;
  user: User;
  expiresAt: string;
}

export interface AuthMeResponse {
  user: User;
  provider: AuthProviderMode;
  demoAuthEnabled: boolean;
}

export interface UpdateProfileRequest {
  nama?: string;
  npmNim?: string;
  jenisKelamin?: UserGender | null;
  noWa?: string | null;
  fakultas?: string;
}

export interface CreateItemRequest {
  tipe: ItemType;
  namaBarang: string;
  kategori: ItemCategory;
  locationId: number;
  deskripsiPublik: string;
  pertanyaanVerifikasi: string;
  jawabanRahasia: string;
  atributKhusus?: ItemAttributes;
  waktuKejadian?: string;
  fotoUrl?: string | null;
}

export interface CreateItemResponse {
  item: ItemPublic;
  txId: string;
  logs: ItemLog[];
}

export interface CreateClaimRequest {
  buktiKepemilikan: string;
  jawabanVerifikasiUser: string;
}

export interface CreateClaimResponse {
  claim: Claim;
  item: ItemPublic;
  txId: string;
  logs: ItemLog[];
}

export interface ResolveClaimRequest {
  action: "APPROVE" | "REJECT";
  catatanPetugas?: string;
}

export interface ResolveClaimResponse {
  claim: Claim;
  item: ItemPublic;
  txId: string;
  logs: ItemLog[];
}

export interface ApiErrorResponse {
  error: {
    code: string;
    message: string;
    details?: Record<string, string[]>;
  };
}

// ============================================================================
// Admin Dashboard Contracts (OLAP Bab 13, Audit Bab 4, SQL/XML Bab 12, EXPLAIN Bab 5-7)
// ============================================================================

export type AdminExportFormat = "xml" | "csv" | "json";

export type AdminExplainPresetId =
  | "catalog_composite"
  | "building_timeline"
  | "jsonb_gin"
  | "rollup_olap";

export interface AdminRollupRow {
  fakultasZona: string | null;
  kodeGedung: string | null;
  namaGedung: string | null;
  totalKasus: number;
  hilang: number;
  temuan: number;
  dikembalikan: number;
  tingkatKembaliPersen: number;
  groupingLevel: "DETAIL" | "SUBTOTAL_ZONA" | "GRAND_TOTAL";
  groupingCode: number;
}

export interface AdminCubeRow {
  kategori: string | null;
  tipe: string | null;
  totalKasus: number;
  dikembalikan: number;
  dalamVerifikasi: number;
  tingkatKembaliPersen: number;
  groupingCode: number;
}

export interface AdminMonthlyTrendRow {
  bulan: string;
  labelBulan: string;
  jumlahKasus: number;
  dikembalikan: number;
  kumulatifKasus: number;
  selisihBulanLalu: number | null;
  porsiPersen: number;
}

export interface AdminBuildingRankRow {
  peringkat: number;
  kodeGedung: string;
  namaGedung: string;
  fakultasZona: string;
  totalKasus: number;
  dikembalikan: number;
  tingkatKembaliPersen: number;
  porsiPersen: number;
}

export interface AdminAnalyticsResponse {
  dbMode: DbMode;
  sqlBacked: boolean;
  filters: {
    tipe?: ItemType;
    status?: ItemStatus;
    kategori?: ItemCategory;
  };
  kpi: {
    totalKasus: number;
    hilangAktif: number;
    temuanMenunggu: number;
    dalamVerifikasi: number;
    dikembalikan: number;
    tingkatKembaliPersen: number;
    rataDurasiKembaliJam: number;
    totalKlaimPending: number;
  };
  rollupByZoneBuilding: AdminRollupRow[];
  cubeByCategoryType: AdminCubeRow[];
  monthlyTrend: AdminMonthlyTrendRow[];
  buildingRanking: AdminBuildingRankRow[];
  sqlSnippets: {
    rollup: string;
    cube: string;
    windowTrend: string;
  };
}

export interface AdminAuditLogsResponse {
  dbMode: DbMode;
  total: number;
  latestLsn: number;
  summaryByOp: Array<{ opType: AuditOpType; count: number }>;
  logs: ItemLog[];
}

export interface AdminExportPreviewResponse {
  dbMode: DbMode;
  sqlXmlUsed: boolean;
  totalRows: number;
  generatedAt: string;
  privacyNote: string;
  xmlPreview: string;
  sqlSnippet: string;
}

export interface AdminTableStat {
  tableName: string;
  liveTuples: number;
  deadTuples: number;
  seqScan: number;
  idxScan: number;
  lastAnalyze: string | null;
}

export interface AdminIndexInfo {
  tableName: string;
  indexName: string;
  indexType: string;
  indexDef: string;
}

export interface AdminExplainPreset {
  id: AdminExplainPresetId;
  title: string;
  subtitle: string;
  targetIndex: string;
  sql: string;
}

export interface AdminDiagnosticsResponse {
  dbMode: DbMode;
  postgresVersion: string;
  tables: AdminTableStat[];
  indexes: AdminIndexInfo[];
  presets: AdminExplainPreset[];
}

export interface AdminExplainResultResponse {
  dbMode: DbMode;
  executedLive: boolean;
  preset: AdminExplainPreset;
  planningTimeMs: number;
  executionTimeMs: number;
  rootNodeType: string;
  usesIndex: boolean;
  planLines: string[];
  rawPlanJson: unknown;
}

export type PickupStatusFilter = "SUDAH_DIAMBIL" | "BELUM_DIAMBIL";

export interface AdminReportFilters {
  tanggalAwal?: string;
  tanggalAkhir?: string;
  bulan?: number;
  tahun?: number;
  kategori?: ItemCategory;
  kodeGedung?: string;
  statusAmbil?: PickupStatusFilter;
  tipe?: ItemType;
}

export interface AdminReportRow {
  id: number;
  tipe: ItemType;
  namaBarang: string;
  kategori: ItemCategory;
  status: ItemStatus;
  statusPengambilan: "Sudah Diambil" | "Belum Diambil";
  kodeGedung: string;
  namaGedung: string;
  fakultasZona: string;
  pelaporNama: string;
  waktuKejadian: string;
  bulanKejadian: number;
  tahunKejadian: number;
}

export interface AdminReportSummary {
  totalRows: number;
  sudahDiambil: number;
  belumDiambil: number;
  hilang: number;
  temuan: number;
  tingkatDiambilPersen: number;
}

export interface AdminReportResponse {
  dbMode: DbMode;
  sqlFunctionUsed: boolean;
  executionTimeMs: number;
  filters: AdminReportFilters;
  availableYears: number[];
  summary: AdminReportSummary;
  generatedSql: {
    functionCall: string;
    equivalentWhereSql: string;
    whereConditions: string[];
    functionDefinition: string;
  };
  rows: AdminReportRow[];
}
