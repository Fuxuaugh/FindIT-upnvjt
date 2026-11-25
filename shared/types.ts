// Kontrak tipe bersama antara klien (React) dan server (Express / Vercel Serverless / Drizzle)

export type UserRole = "MAHASISWA" | "PETUGAS" | "ADMIN";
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
export type WalOpType = "BEGIN" | "UPDATE" | "COMMIT" | "ABORT" | "CHECKPOINT" | "CLR";
export type UrgencyLevel = "TINGGI" | "SEDANG" | "RENDAH";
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

export type ItemAttributes = Record<string, string | number | boolean | null>;

export interface User {
  id: number;
  uid: string;
  nama: string;
  npmNim: string;
  emailKampus: string;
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
  opType: WalOpType;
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
  gedungTeraktif: {
    locationId: number;
    kodeGedung: string;
    namaGedung: string;
    jumlahKasus: number;
  } | null;
  totalWalLsn: number;
  latestLsn: number;
  totalClaimsPending: number;
  totalFactRows: number;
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
  role: "MAHASISWA" | "PETUGAS";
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
  walTxId: string;
  walLogs: ItemLog[];
}

export interface CreateClaimRequest {
  buktiKepemilikan: string;
  jawabanVerifikasiUser: string;
}

export interface CreateClaimResponse {
  claim: Claim;
  item: ItemPublic;
  walTxId: string;
  walLogs: ItemLog[];
}

export interface ResolveClaimRequest {
  action: "APPROVE" | "REJECT";
  catatanPetugas?: string;
}

export interface ResolveClaimResponse {
  claim: Claim;
  item: ItemPublic;
  walTxId: string;
  walLogs: ItemLog[];
}

export interface ApiErrorResponse {
  error: {
    code: string;
    message: string;
    details?: Record<string, string[]>;
  };
}

// ============================================================================
// Lab Bab 4 — Recovery WAL & Audit Log
// ============================================================================

export interface LabWalLogsResponse {
  dbMode: DbMode;
  logs: ItemLog[];
  summary: {
    totalEntries: number;
    latestLsn: number;
    totalTransactions: number;
    committedTx: number;
    abortedTx: number;
    checkpoints: number;
    clrCount: number;
  };
  transactions: string[];
}

// ============================================================================
// Lab Bab 5–7 — Indexing, Query Optimizer & EXPLAIN
// ============================================================================

export type ExplainScenarioId =
  | "catalog_filter"
  | "location_timeline"
  | "items_claims_join"
  | "jsonb_attribute";

export interface ExplainPlanNode {
  nodeType: string;
  relationName?: string;
  indexName?: string;
  alias?: string;
  startupCost: number;
  totalCost: number;
  planRows: number;
  actualRows: number;
  actualTotalTimeMs: number;
  sharedHitBlocks: number;
  sharedReadBlocks: number;
  filter?: string;
  indexCond?: string;
  hashCond?: string;
  joinType?: string;
  plans?: ExplainPlanNode[];
}

export interface ExplainRequest {
  scenario: ExplainScenarioId;
  forceSeqScan?: boolean;
  params?: {
    tipe?: ItemType;
    status?: ItemStatus;
    kategori?: ItemCategory;
    locationId?: number;
    attrKey?: string;
    attrValue?: string;
  };
}

export interface ExplainResponse {
  dbMode: DbMode;
  scenario: ExplainScenarioId;
  scenarioLabel: string;
  forceSeqScan: boolean;
  sql: string;
  params: Record<string, unknown>;
  executionTimeMs: number;
  planningTimeMs: number;
  startupCost: number;
  totalCost: number;
  rowsReturned: number;
  sharedHitBlocks: number;
  sharedReadBlocks: number;
  scanMethod: string;
  planTree: ExplainPlanNode;
  rawPlan: unknown;
}

export interface CatalogIndexInfo {
  indexName: string;
  indexType: string;
  columns: string;
  definition: string;
}

export interface CatalogColumnStat {
  columnName: string;
  nDistinct: number;
  nullFrac: number;
}

export interface CatalogTableStat {
  tableName: string;
  rowCount: number;
  pageCount: number;
  sizeBytes: number;
  indexes: CatalogIndexInfo[];
  columnStats: CatalogColumnStat[];
}

export interface LabStatsResponse {
  dbMode: DbMode;
  tables: CatalogTableStat[];
}

// ============================================================================
// Lab Bab 13 — Data Warehouse, Star Schema & OLAP
// ============================================================================

export type OlapGroupingMode = "ROLLUP" | "CUBE" | "GROUPING_SETS";
export type OlapLocationGrain = "fakultas_zona" | "nama_gedung";
export type OlapTimeGrain = "semester_akademik" | "nama_bulan";

export interface OlapEtlResponse {
  dbMode: DbMode;
  syncedAt: string;
  sourceItemsCount: number;
  dimWaktuCount: number;
  dimLokasiCount: number;
  dimLokasiScdVersions: number;
  dimKategoriCount: number;
  factRowsBefore: number;
  factRowsAfter: number;
  insertedRows: number;
  updatedRows: number;
  scdEvent?: string | null;
  logs: string[];
}

export interface OlapQueryRow {
  lokasi: string | null;
  waktu: string | null;
  kategori: string | null;
  groupingMask: number;
  isSubtotal: boolean;
  isGrandTotal: boolean;
  jumlahKasus: number;
  jumlahDikembalikan: number;
  tingkatKembaliPersen: number;
  rataDurasiJam: number | null;
}

export interface OlapQueryResponse {
  dbMode: DbMode;
  mode: OlapGroupingMode;
  locationGrain: OlapLocationGrain;
  timeGrain: OlapTimeGrain;
  sliceTipe: ItemType | "ALL";
  diceKategori: ItemCategory | "ALL";
  sql: string;
  rows: OlapQueryRow[];
  starSchemaCounts: {
    dimWaktu: number;
    dimLokasi: number;
    dimKategori: number;
    factLostFound: number;
  };
}

// ============================================================================
// Lab Bab 8–12 — Distribusi, NoSQL & OODB/XML
// ============================================================================

export interface LabFragmentSummary {
  shardId: string;
  fakultasZona: string;
  gedungList: string[];
  itemCount: number;
  hilangCount: number;
  temuanCount: number;
  returnedCount: number;
  sampleItems: Array<{
    id: number;
    namaBarang: string;
    kategori: ItemCategory;
    status: ItemStatus;
  }>;
}

export interface LabDistributionResponse {
  dbMode: DbMode;
  totalItems: number;
  fragments: LabFragmentSummary[];
}

export interface LabPolyglotResponse {
  dbMode: DbMode;
  totalSourceItems: number;
  keyValueEntries: Array<{
    key: string;
    ttlSeconds: number;
    value: Record<string, unknown>;
  }>;
  documentCollection: Array<Record<string, unknown>>;
  graph: {
    nodes: Array<{ id: string; label: string; group: "item" | "location" | "user" }>;
    edges: Array<{ source: string; target: string; relation: string }>;
  };
  mapReduceSummary: Array<{
    key: string;
    mappedCounts: number[];
    reducedTotal: number;
  }>;
}

export interface LabXmlResponse {
  dbMode: DbMode;
  xpathExpression: string;
  matchedCount: number;
  totalCount: number;
  xmlDocument: string;
  matchedItems: Array<{
    id: number;
    tipe: ItemType;
    namaBarang: string;
    kategori: ItemCategory;
    kodeGedung: string;
    status: ItemStatus;
    atributKhusus: ItemAttributes;
  }>;
  inheritanceGroups: Array<{
    subclass: string;
    parentClass: "Item";
    extraFields: string[];
    count: number;
    examples: Array<{ id: number; namaBarang: string; attributes: ItemAttributes }>;
  }>;
}
