import type {
  Claim,
  ClaimStatus,
  CreateClaimRequest,
  CreateClaimResponse,
  CreateItemRequest,
  CreateItemResponse,
  ItemAttributes,
  ItemCategory,
  ItemDetail,
  ItemLog,
  ItemPublic,
  ItemStatus,
  ItemType,
  LabWalLogsResponse,
  Location,
  MetricsResponse,
  OlapEtlResponse,
  OlapGroupingMode,
  OlapLocationGrain,
  OlapQueryResponse,
  OlapQueryRow,
  OlapTimeGrain,
  ResolveClaimRequest,
  ResolveClaimResponse,
  UpdateProfileRequest,
  UrgencyLevel,
  User,
  UserRole,
  UserSummary,
  WalOpType,
} from "../shared/types";
import { hashSecretAnswer, verifySecretAnswer } from "./crypto";
import { computeSuggestedMatches } from "./matching";
import { buildDimWaktuFromDate, buildSeedDataset } from "./seed-data";

interface InternalItem {
  id: number;
  reporterId: number;
  locationId: number;
  tipe: ItemType;
  namaBarang: string;
  kategori: ItemCategory;
  deskripsiPublik: string;
  pertanyaanVerifikasi: string;
  jawabanRahasiaHash: string;
  atributKhusus: ItemAttributes;
  waktuKejadian: string;
  fotoUrl: string | null;
  status: ItemStatus;
  createdAt: string;
}

interface InternalClaim {
  id: number;
  itemId: number;
  claimantId: number;
  buktiKepemilikan: string;
  jawabanVerifikasiUser: string;
  catatanPetugas: string | null;
  statusKlaim: ClaimStatus;
  createdAt: string;
  resolvedAt: string | null;
}

interface InternalLog {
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
}

export interface DimWaktuRecord {
  dateKey: number;
  tanggal: string;
  bulan: number;
  namaBulan: string;
  kuartal: string;
  tahun: number;
  semesterAkademik: string;
}

export interface DimLokasiRecord {
  locationKey: number;
  locationId: number;
  kodeGedung: string;
  namaGedung: string;
  fakultasZona: string;
  versiScd: number;
  isCurrent: boolean;
  effectiveFrom: string;
  effectiveTo: string | null;
}

export interface DimKategoriRecord {
  categoryKey: number;
  namaKategori: ItemCategory;
  tingkatUrgensi: UrgencyLevel;
}

export interface FactLostFoundRecord {
  factId: number;
  itemId: number;
  dateKey: number;
  locationKey: number;
  categoryKey: number;
  tipe: ItemType;
  jumlahKasus: number;
  isReturned: number;
  durasiKembaliJam: number | null;
}

export interface ItemFilterQuery {
  tipe?: ItemType;
  kategori?: ItemCategory;
  locationId?: number;
  kodeGedung?: string;
  status?: ItemStatus;
  q?: string;
  limit?: number;
  offset?: number;
}

export interface ClaimFilterQuery {
  status?: ClaimStatus;
  itemId?: number;
  mineOnlyForUserId?: number;
}

export interface WalLogFilterQuery {
  txId?: string;
  opType?: WalOpType;
  itemId?: number;
  limit?: number;
}

export class MemoryStoreError extends Error {
  constructor(
    public statusCode: number,
    public code: string,
    message: string,
  ) {
    super(message);
    this.name = "MemoryStoreError";
  }
}

export class InMemoryFindItStore {
  private users: User[] = [];
  private locations: Location[] = [];
  private items: InternalItem[] = [];
  private claims: InternalClaim[] = [];
  private logs: InternalLog[] = [];

  private dimWaktu = new Map<number, DimWaktuRecord>();
  private dimLokasi: DimLokasiRecord[] = [];
  private dimKategori: DimKategoriRecord[] = [];
  private factLostFound = new Map<number, FactLostFoundRecord>();

  private nextUserId = 1;
  private nextLocationId = 1;
  private nextItemId = 1;
  private nextClaimId = 1;
  private nextLogId = 1;
  private nextLsn = 1001;
  private nextTxSeq = 500;
  private nextLocationKey = 1;
  private nextCategoryKey = 1;
  private nextFactId = 1;

  constructor() {
    this.seed();
  }

  private seed() {
    const dataset = buildSeedDataset();

    // 1. Locations
    const locByKode = new Map<string, Location>();
    for (const loc of dataset.locations) {
      const record: Location = {
        id: this.nextLocationId++,
        kodeGedung: loc.kodeGedung,
        namaGedung: loc.namaGedung,
        fakultasZona: loc.fakultasZona,
      };
      this.locations.push(record);
      locByKode.set(record.kodeGedung, record);
    }

    // 2. Users
    const userByUid = new Map<string, User>();
    const seedCreated = "2025-08-01T01:00:00.000Z";
    for (const u of dataset.users) {
      const record: User = {
        id: this.nextUserId++,
        uid: u.uid,
        nama: u.nama,
        npmNim: u.npmNim,
        emailKampus: u.emailKampus,
        noWa: u.noWa,
        fakultas: u.fakultas,
        role: u.role,
        createdAt: seedCreated,
      };
      this.users.push(record);
      userByUid.set(record.uid, record);
    }

    // 3. Items
    const itemByKey = new Map<string, InternalItem>();
    for (const item of dataset.items) {
      const reporter = userByUid.get(item.reporterUid) ?? this.users[0];
      const location = locByKode.get(item.kodeGedung) ?? this.locations[0];
      const record: InternalItem = {
        id: this.nextItemId++,
        reporterId: reporter.id,
        locationId: location.id,
        tipe: item.tipe,
        namaBarang: item.namaBarang,
        kategori: item.kategori,
        deskripsiPublik: item.deskripsiPublik,
        pertanyaanVerifikasi: item.pertanyaanVerifikasi,
        jawabanRahasiaHash: item.jawabanRahasiaHash,
        atributKhusus: { ...item.atributKhusus },
        waktuKejadian: item.waktuKejadian.toISOString(),
        fotoUrl: item.fotoUrl,
        status: item.status,
        createdAt: item.createdAt.toISOString(),
      };
      this.items.push(record);
      itemByKey.set(item.key, record);
    }

    // 4. Claims
    for (const c of dataset.claims) {
      const item = itemByKey.get(c.itemKey);
      const claimant = userByUid.get(c.claimantUid) ?? this.users[0];
      if (!item) continue;
      this.claims.push({
        id: this.nextClaimId++,
        itemId: item.id,
        claimantId: claimant.id,
        buktiKepemilikan: c.buktiKepemilikan,
        jawabanVerifikasiUser: c.jawabanVerifikasiUser,
        catatanPetugas: c.catatanPetugas,
        statusKlaim: c.statusKlaim,
        createdAt: c.createdAt.toISOString(),
        resolvedAt: c.resolvedAt ? c.resolvedAt.toISOString() : null,
      });
    }

    // 5. WAL Logs
    let maxLsn = 1000;
    for (const l of dataset.logs) {
      const item = l.itemKey ? itemByKey.get(l.itemKey) : undefined;
      const actor = l.actorUid ? userByUid.get(l.actorUid) : undefined;
      this.logs.push({
        id: this.nextLogId++,
        lsn: l.lsn,
        txId: l.txId,
        opType: l.opType,
        itemId: item ? item.id : null,
        actorId: actor ? actor.id : null,
        statusSebelum: l.statusSebelum,
        statusSesudah: l.statusSesudah,
        catatan: l.catatan,
        createdAt: l.createdAt.toISOString(),
      });
      if (l.lsn > maxLsn) maxLsn = l.lsn;
    }
    this.nextLsn = maxLsn + 1;

    // 6. Star Schema Dimensions & Initial ETL
    for (const cat of dataset.categories) {
      this.dimKategori.push({
        categoryKey: this.nextCategoryKey++,
        namaKategori: cat.namaKategori,
        tingkatUrgensi: cat.tingkatUrgensi,
      });
    }

    // Demonstrasi SCD Type 2 di dim_lokasi: FIK-01 memiliki versi histori v1 (non-current) & v2 (current)
    for (const loc of this.locations) {
      if (loc.kodeGedung === "FIK-01") {
        this.dimLokasi.push({
          locationKey: this.nextLocationKey++,
          locationId: loc.id,
          kodeGedung: loc.kodeGedung,
          namaGedung: "Gedung FIK I (Pra-Renovasi Rungkut)",
          fakultasZona: loc.fakultasZona,
          versiScd: 1,
          isCurrent: false,
          effectiveFrom: "2025-08-01T00:00:00.000Z",
          effectiveTo: "2026-01-31T23:59:59.000Z",
        });
        this.dimLokasi.push({
          locationKey: this.nextLocationKey++,
          locationId: loc.id,
          kodeGedung: loc.kodeGedung,
          namaGedung: loc.namaGedung,
          fakultasZona: loc.fakultasZona,
          versiScd: 2,
          isCurrent: true,
          effectiveFrom: "2026-02-01T00:00:00.000Z",
          effectiveTo: null,
        });
      } else {
        this.dimLokasi.push({
          locationKey: this.nextLocationKey++,
          locationId: loc.id,
          kodeGedung: loc.kodeGedung,
          namaGedung: loc.namaGedung,
          fakultasZona: loc.fakultasZona,
          versiScd: 1,
          isCurrent: true,
          effectiveFrom: "2025-08-01T00:00:00.000Z",
          effectiveTo: null,
        });
      }
    }

    this.runEtlSync();
  }

  // --------------------------------------------------------------------------
  // Serialization Helpers (PRIVASI: jawabanRahasiaHash TIDAK PERNAH KELUAR)
  // --------------------------------------------------------------------------

  private toUserSummary(user: User | undefined): UserSummary | undefined {
    if (!user) return undefined;
    return {
      id: user.id,
      nama: user.nama,
      npmNim: user.npmNim,
      fakultas: user.fakultas,
      role: user.role,
    };
  }

  private getLocationMap(): Map<number, Location> {
    return new Map(this.locations.map((l) => [l.id, l]));
  }

  private getUserMap(): Map<number, User> {
    return new Map(this.users.map((u) => [u.id, u]));
  }

  private toItemPublic(item: InternalItem): ItemPublic {
    const location = this.locations.find((l) => l.id === item.locationId);
    const reporter = this.users.find((u) => u.id === item.reporterId);
    const itemClaims = this.claims.filter((c) => c.itemId === item.id);

    // Explicit allowlist fields — NEVER spread InternalItem directly
    return {
      id: item.id,
      reporterId: item.reporterId,
      locationId: item.locationId,
      tipe: item.tipe,
      namaBarang: item.namaBarang,
      kategori: item.kategori,
      deskripsiPublik: item.deskripsiPublik,
      pertanyaanVerifikasi: item.pertanyaanVerifikasi,
      atributKhusus: { ...item.atributKhusus },
      waktuKejadian: item.waktuKejadian,
      fotoUrl: item.fotoUrl,
      status: item.status,
      createdAt: item.createdAt,
      location,
      reporter: this.toUserSummary(reporter),
      claimCount: itemClaims.length,
      pendingClaimCount: itemClaims.filter((c) => c.statusKlaim === "PENDING").length,
    };
  }

  private toItemLog(log: InternalLog): ItemLog {
    const item = log.itemId ? this.items.find((i) => i.id === log.itemId) : undefined;
    const actor = log.actorId ? this.users.find((u) => u.id === log.actorId) : undefined;
    return {
      id: log.id,
      lsn: log.lsn,
      txId: log.txId,
      opType: log.opType,
      itemId: log.itemId,
      actorId: log.actorId,
      statusSebelum: log.statusSebelum,
      statusSesudah: log.statusSesudah,
      catatan: log.catatan,
      createdAt: log.createdAt,
      itemNama: item?.namaBarang ?? null,
      actorNama: actor?.nama ?? null,
    };
  }

  private toClaimPublic(claim: InternalClaim): Claim {
    const item = this.items.find((i) => i.id === claim.itemId);
    const claimant = this.users.find((u) => u.id === claim.claimantId);
    const jawabanCocok = item
      ? verifySecretAnswer(claim.jawabanVerifikasiUser, item.jawabanRahasiaHash)
      : false;

    return {
      id: claim.id,
      itemId: claim.itemId,
      claimantId: claim.claimantId,
      buktiKepemilikan: claim.buktiKepemilikan,
      jawabanVerifikasiUser: claim.jawabanVerifikasiUser,
      catatanPetugas: claim.catatanPetugas,
      statusKlaim: claim.statusKlaim,
      createdAt: claim.createdAt,
      resolvedAt: claim.resolvedAt,
      jawabanCocok,
      item: item ? this.toItemPublic(item) : undefined,
      claimant: this.toUserSummary(claimant),
    };
  }

  private nextTxId(prefix: string): string {
    return `TX-${prefix}-${String(this.nextTxSeq++).padStart(4, "0")}`;
  }

  private appendWalLog(entry: {
    txId: string;
    opType: WalOpType;
    itemId: number | null;
    actorId: number | null;
    statusSebelum: string | null;
    statusSesudah: string | null;
    catatan: string;
  }): ItemLog {
    const log: InternalLog = {
      id: this.nextLogId++,
      lsn: this.nextLsn++,
      txId: entry.txId,
      opType: entry.opType,
      itemId: entry.itemId,
      actorId: entry.actorId,
      statusSebelum: entry.statusSebelum,
      statusSesudah: entry.statusSesudah,
      catatan: entry.catatan,
      createdAt: new Date().toISOString(),
    };
    this.logs.push(log);
    return this.toItemLog(log);
  }

  // --------------------------------------------------------------------------
  // Users & Locations
  // --------------------------------------------------------------------------

  public getLocations(): Location[] {
    return this.locations.map((l) => ({ ...l }));
  }

  public getUsers(): User[] {
    return this.users.map((u) => ({ ...u }));
  }

  public findUserById(id: number): User | undefined {
    const found = this.users.find((u) => u.id === id);
    return found ? { ...found } : undefined;
  }

  public findUserByUid(uid: string): User | undefined {
    const found = this.users.find((u) => u.uid === uid);
    return found ? { ...found } : undefined;
  }

  public upsertUser(input: {
    uid: string;
    emailKampus: string;
    nama: string;
    npmNim?: string;
    noWa?: string | null;
    fakultas?: string;
    role?: UserRole;
  }): User {
    const existing =
      this.users.find((u) => u.uid === input.uid) ??
      this.users.find(
        (u) => u.emailKampus.toLowerCase() === input.emailKampus.toLowerCase(),
      );

    if (existing) {
      existing.uid = input.uid;
      if (input.nama && !existing.nama) existing.nama = input.nama;
      return { ...existing };
    }

    const created: User = {
      id: this.nextUserId++,
      uid: input.uid,
      nama: input.nama || input.emailKampus.split("@")[0] || "Mahasiswa UPNVJT",
      npmNim: input.npmNim || "23081010000",
      emailKampus: input.emailKampus,
      noWa: input.noWa ?? null,
      fakultas: input.fakultas || "Fakultas Ilmu Komputer",
      role: input.role ?? "MAHASISWA",
      createdAt: new Date().toISOString(),
    };
    this.users.push(created);
    return { ...created };
  }

  public updateUserProfile(userId: number, patch: UpdateProfileRequest): User {
    const user = this.users.find((u) => u.id === userId);
    if (!user) {
      throw new MemoryStoreError(404, "USER_NOT_FOUND", "Profil pengguna tidak ditemukan.");
    }
    if (patch.nama !== undefined) user.nama = patch.nama;
    if (patch.npmNim !== undefined) user.npmNim = patch.npmNim;
    if (patch.noWa !== undefined) user.noWa = patch.noWa;
    if (patch.fakultas !== undefined) user.fakultas = patch.fakultas;
    return { ...user };
  }

  // --------------------------------------------------------------------------
  // Portal OLTP Items, Matching & Claims (ACID + WAL)
  // --------------------------------------------------------------------------

  public listItems(filters: ItemFilterQuery = {}): { total: number; items: ItemPublic[] } {
    const locMap = this.getLocationMap();
    const queryLower = filters.q?.trim().toLowerCase();

    const filtered = this.items.filter((item) => {
      if (filters.tipe && item.tipe !== filters.tipe) return false;
      if (filters.kategori && item.kategori !== filters.kategori) return false;
      if (filters.status && item.status !== filters.status) return false;
      if (filters.locationId && item.locationId !== filters.locationId) return false;
      if (filters.kodeGedung) {
        const loc = locMap.get(item.locationId);
        if (!loc || loc.kodeGedung.toLowerCase() !== filters.kodeGedung.toLowerCase()) {
          return false;
        }
      }
      if (queryLower) {
        const loc = locMap.get(item.locationId);
        const attrText = Object.values(item.atributKhusus ?? {})
          .map((v) => String(v ?? ""))
          .join(" ");
        const haystack =
          `${item.namaBarang} ${item.deskripsiPublik} ${item.kategori} ${loc?.namaGedung ?? ""} ${loc?.kodeGedung ?? ""} ${attrText}`.toLowerCase();
        if (!haystack.includes(queryLower)) return false;
      }
      return true;
    });

    // Terbaru di atas (sesuai B-Tree index waktu_kejadian DESC)
    filtered.sort(
      (a, b) =>
        new Date(b.waktuKejadian).getTime() - new Date(a.waktuKejadian).getTime() ||
        b.id - a.id,
    );

    const offset = filters.offset ?? 0;
    const limit = filters.limit ?? 100;
    const slice = filtered.slice(offset, offset + limit);

    return {
      total: filtered.length,
      items: slice.map((item) => this.toItemPublic(item)),
    };
  }

  public getAllPublicItems(): ItemPublic[] {
    return this.items
      .slice()
      .sort(
        (a, b) =>
          new Date(b.waktuKejadian).getTime() - new Date(a.waktuKejadian).getTime() ||
          b.id - a.id,
      )
      .map((item) => this.toItemPublic(item));
  }

  public getItemDetail(id: number): ItemDetail | null {
    const item = this.items.find((i) => i.id === id);
    if (!item) return null;

    const pub = this.toItemPublic(item);
    const logs = this.logs
      .filter((l) => l.itemId === id)
      .sort((a, b) => a.lsn - b.lsn)
      .map((l) => this.toItemLog(l));

    const allPublic = this.items.map((i) => this.toItemPublic(i));
    const suggestedMatches = computeSuggestedMatches(pub, allPublic, this.getLocationMap(), 5);

    const itemClaims = this.claims.filter((c) => c.itemId === id);
    return {
      ...pub,
      logs,
      suggestedMatches,
      claimsSummary: {
        total: itemClaims.length,
        pending: itemClaims.filter((c) => c.statusKlaim === "PENDING").length,
        approved: itemClaims.filter((c) => c.statusKlaim === "APPROVED").length,
        rejected: itemClaims.filter((c) => c.statusKlaim === "REJECTED").length,
      },
    };
  }

  public createItemTx(actor: User, payload: CreateItemRequest): CreateItemResponse {
    const location = this.locations.find((l) => l.id === payload.locationId);
    if (!location) {
      throw new MemoryStoreError(400, "INVALID_LOCATION", "Lokasi gedung kampus tidak valid.");
    }

    const nowIso = new Date().toISOString();
    const waktuKejadian = payload.waktuKejadian
      ? new Date(payload.waktuKejadian).toISOString()
      : nowIso;

    const newItem: InternalItem = {
      id: this.nextItemId++,
      reporterId: actor.id,
      locationId: payload.locationId,
      tipe: payload.tipe,
      namaBarang: payload.namaBarang.trim(),
      kategori: payload.kategori,
      deskripsiPublik: payload.deskripsiPublik.trim(),
      pertanyaanVerifikasi: payload.pertanyaanVerifikasi.trim(),
      jawabanRahasiaHash: hashSecretAnswer(payload.jawabanRahasia),
      atributKhusus: payload.atributKhusus ?? {},
      waktuKejadian,
      fotoUrl: payload.fotoUrl ?? null,
      status: "OPEN",
      createdAt: nowIso,
    };

    const txId = this.nextTxId("RPT");
    this.items.push(newItem);

    const walLogs: ItemLog[] = [
      this.appendWalLog({
        txId,
        opType: "BEGIN",
        itemId: newItem.id,
        actorId: actor.id,
        statusSebelum: null,
        statusSesudah: null,
        catatan: `Memulai transaksi laporan ${newItem.tipe} di ${location.kodeGedung}`,
      }),
      this.appendWalLog({
        txId,
        opType: "UPDATE",
        itemId: newItem.id,
        actorId: actor.id,
        statusSebelum: null,
        statusSesudah: "OPEN",
        catatan: `INSERT items #${newItem.id}: "${newItem.namaBarang}" [${newItem.kategori}]`,
      }),
      this.appendWalLog({
        txId,
        opType: "COMMIT",
        itemId: newItem.id,
        actorId: actor.id,
        statusSebelum: "OPEN",
        statusSesudah: "OPEN",
        catatan: `Transaksi laporan barang #${newItem.id} berhasil di-commit (ACID)`,
      }),
    ];

    return {
      item: this.toItemPublic(newItem),
      walTxId: txId,
      walLogs,
    };
  }

  public listClaims(filters: ClaimFilterQuery = {}): Claim[] {
    let filtered = this.claims.slice();
    if (filters.status) {
      filtered = filtered.filter((c) => c.statusKlaim === filters.status);
    }
    if (filters.itemId) {
      filtered = filtered.filter((c) => c.itemId === filters.itemId);
    }
    if (filters.mineOnlyForUserId) {
      const uid = filters.mineOnlyForUserId;
      filtered = filtered.filter((c) => {
        const item = this.items.find((i) => i.id === c.itemId);
        return c.claimantId === uid || item?.reporterId === uid;
      });
    }

    filtered.sort(
      (a, b) =>
        new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime() ||
        b.id - a.id,
    );

    return filtered.map((c) => this.toClaimPublic(c));
  }

  public createClaimTx(
    actor: User,
    itemId: number,
    payload: CreateClaimRequest,
  ): CreateClaimResponse {
    const item = this.items.find((i) => i.id === itemId);
    if (!item) {
      throw new MemoryStoreError(404, "ITEM_NOT_FOUND", "Barang tidak ditemukan.");
    }
    if (item.status === "RETURNED") {
      throw new MemoryStoreError(
        409,
        "ITEM_ALREADY_RETURNED",
        "Barang ini sudah berstatus dikembalikan sehingga tidak dapat diklaim lagi.",
      );
    }

    const duplicatePending = this.claims.find(
      (c) =>
        c.itemId === itemId &&
        c.claimantId === actor.id &&
        c.statusKlaim === "PENDING",
    );
    if (duplicatePending) {
      throw new MemoryStoreError(
        409,
        "DUPLICATE_CLAIM",
        "Anda sudah memiliki pengajuan klaim yang sedang menunggu verifikasi untuk barang ini.",
      );
    }

    const statusSebelum = item.status;
    const txId = this.nextTxId("CLM");
    const newClaim: InternalClaim = {
      id: this.nextClaimId++,
      itemId: item.id,
      claimantId: actor.id,
      buktiKepemilikan: payload.buktiKepemilikan.trim(),
      jawabanVerifikasiUser: payload.jawabanVerifikasiUser.trim(),
      catatanPetugas: null,
      statusKlaim: "PENDING",
      createdAt: new Date().toISOString(),
      resolvedAt: null,
    };

    this.claims.push(newClaim);
    item.status = "CLAIMED";

    const walLogs: ItemLog[] = [
      this.appendWalLog({
        txId,
        opType: "BEGIN",
        itemId: item.id,
        actorId: actor.id,
        statusSebelum,
        statusSesudah: statusSebelum,
        catatan: `Memulai transaksi klaim #${newClaim.id} oleh ${actor.nama}`,
      }),
      this.appendWalLog({
        txId,
        opType: "UPDATE",
        itemId: item.id,
        actorId: actor.id,
        statusSebelum,
        statusSesudah: "CLAIMED",
        catatan: `INSERT claims #${newClaim.id} + UPDATE items #${item.id}.status -> CLAIMED`,
      }),
      this.appendWalLog({
        txId,
        opType: "COMMIT",
        itemId: item.id,
        actorId: actor.id,
        statusSebelum: "CLAIMED",
        statusSesudah: "CLAIMED",
        catatan: `Pengajuan klaim #${newClaim.id} berhasil di-commit ke Antrean Klaim`,
      }),
    ];

    return {
      claim: this.toClaimPublic(newClaim),
      item: this.toItemPublic(item),
      walTxId: txId,
      walLogs,
    };
  }

  public resolveClaimTx(
    actor: User,
    claimId: number,
    payload: ResolveClaimRequest,
  ): ResolveClaimResponse {
    const claim = this.claims.find((c) => c.id === claimId);
    if (!claim) {
      throw new MemoryStoreError(404, "CLAIM_NOT_FOUND", "Data klaim tidak ditemukan.");
    }
    const item = this.items.find((i) => i.id === claim.itemId);
    if (!item) {
      throw new MemoryStoreError(404, "ITEM_NOT_FOUND", "Barang terkait klaim tidak ditemukan.");
    }

    const isPrivileged = actor.role === "PETUGAS" || actor.role === "ADMIN";
    const isItemReporter = item.reporterId === actor.id;
    if (!isPrivileged && !isItemReporter) {
      throw new MemoryStoreError(
        403,
        "FORBIDDEN",
        "Hanya pelapor barang terkait atau Petugas Kampus yang berhak memverifikasi klaim ini.",
      );
    }

    if (claim.statusKlaim !== "PENDING") {
      throw new MemoryStoreError(
        409,
        "CLAIM_ALREADY_RESOLVED",
        `Klaim ini sudah berstatus ${claim.statusKlaim} dan tidak dapat diubah lagi.`,
      );
    }

    const statusSebelum = item.status;
    const txId = this.nextTxId("VER");
    const nowIso = new Date().toISOString();

    if (payload.action === "APPROVE") {
      claim.statusKlaim = "APPROVED";
      claim.catatanPetugas =
        payload.catatanPetugas?.trim() || "Verifikasi disetujui; barang diserahkan ke pemilik.";
      claim.resolvedAt = nowIso;
      item.status = "RETURNED";

      // Tolak klaim pending lain pada barang yang sama agar konsisten
      for (const other of this.claims) {
        if (other.itemId === item.id && other.id !== claim.id && other.statusKlaim === "PENDING") {
          other.statusKlaim = "REJECTED";
          other.catatanPetugas = "Ditutup otomatis karena barang telah disetujui untuk klaim lain.";
          other.resolvedAt = nowIso;
        }
      }
    } else {
      claim.statusKlaim = "REJECTED";
      claim.catatanPetugas =
        payload.catatanPetugas?.trim() || "Verifikasi bukti atau jawaban rahasia belum sesuai.";
      claim.resolvedAt = nowIso;

      const stillPending = this.claims.some(
        (c) => c.itemId === item.id && c.id !== claim.id && c.statusKlaim === "PENDING",
      );
      item.status = stillPending ? "CLAIMED" : "OPEN";
    }

    const walLogs: ItemLog[] = [
      this.appendWalLog({
        txId,
        opType: "BEGIN",
        itemId: item.id,
        actorId: actor.id,
        statusSebelum,
        statusSesudah: statusSebelum,
        catatan: `Memulai verifikasi klaim #${claim.id} (${payload.action}) oleh ${actor.nama}`,
      }),
      this.appendWalLog({
        txId,
        opType: "UPDATE",
        itemId: item.id,
        actorId: actor.id,
        statusSebelum,
        statusSesudah: item.status,
        catatan:
          payload.action === "APPROVE"
            ? `Klaim #${claim.id} APPROVED — items #${item.id} diubah ke RETURNED`
            : `Klaim #${claim.id} REJECTED — items #${item.id} dikembalikan ke ${item.status}`,
      }),
      this.appendWalLog({
        txId,
        opType: "COMMIT",
        itemId: item.id,
        actorId: actor.id,
        statusSebelum: item.status,
        statusSesudah: item.status,
        catatan: `Keputusan verifikasi klaim #${claim.id} di-commit secara atomik`,
      }),
    ];

    return {
      claim: this.toClaimPublic(claim),
      item: this.toItemPublic(item),
      walTxId: txId,
      walLogs,
    };
  }

  // --------------------------------------------------------------------------
  // Metrics, Health & WAL Logs
  // --------------------------------------------------------------------------

  public getHealthStats() {
    const latestLsn = this.logs.reduce((max, l) => Math.max(max, l.lsn), 1000);
    return {
      items: this.items.length,
      locations: this.locations.length,
      logs: this.logs.length,
      latestLsn,
    };
  }

  public getMetrics(): MetricsResponse {
    const totalItems = this.items.length;
    const hilangAktif = this.items.filter(
      (i) => i.tipe === "HILANG" && i.status !== "RETURNED",
    ).length;
    const temuanMenunggu = this.items.filter(
      (i) => i.tipe === "TEMUAN" && (i.status === "OPEN" || i.status === "MATCHED"),
    ).length;
    const dalamVerifikasi = this.items.filter((i) => i.status === "CLAIMED").length;
    const dikembalikan = this.items.filter((i) => i.status === "RETURNED").length;
    const tingkatPengembalianPersen =
      totalItems > 0 ? Math.round((dikembalikan / totalItems) * 1000) / 10 : 0;

    const locCounts = new Map<number, number>();
    const catCounts = new Map<ItemCategory, number>();
    for (const item of this.items) {
      locCounts.set(item.locationId, (locCounts.get(item.locationId) ?? 0) + 1);
      catCounts.set(item.kategori, (catCounts.get(item.kategori) ?? 0) + 1);
    }

    const byLocation = this.locations
      .map((l) => ({
        locationId: l.id,
        kodeGedung: l.kodeGedung,
        namaGedung: l.namaGedung,
        jumlah: locCounts.get(l.id) ?? 0,
      }))
      .sort((a, b) => b.jumlah - a.jumlah);

    const topLoc = byLocation[0];
    const gedungTeraktif = topLoc
      ? {
          locationId: topLoc.locationId,
          kodeGedung: topLoc.kodeGedung,
          namaGedung: topLoc.namaGedung,
          jumlahKasus: topLoc.jumlah,
        }
      : null;

    const byCategory = Array.from(catCounts.entries())
      .map(([kategori, jumlah]) => ({ kategori, jumlah }))
      .sort((a, b) => b.jumlah - a.jumlah);

    const latestLsn = this.logs.reduce((max, l) => Math.max(max, l.lsn), 1000);
    const totalClaimsPending = this.claims.filter((c) => c.statusKlaim === "PENDING").length;

    return {
      dbMode: "memory",
      totalItems,
      hilangAktif,
      temuanMenunggu,
      dalamVerifikasi,
      dikembalikan,
      tingkatPengembalianPersen,
      gedungTeraktif,
      totalWalLsn: this.logs.length,
      latestLsn,
      totalClaimsPending,
      totalFactRows: this.factLostFound.size,
      byCategory,
      byLocation,
    };
  }

  public getWalLogs(filters: WalLogFilterQuery = {}): LabWalLogsResponse {
    let list = this.logs.slice();
    if (filters.txId) {
      list = list.filter((l) => l.txId === filters.txId);
    }
    if (filters.opType) {
      list = list.filter((l) => l.opType === filters.opType);
    }
    if (filters.itemId) {
      list = list.filter((l) => l.itemId === filters.itemId);
    }

    list.sort((a, b) => b.lsn - a.lsn);
    const limited = filters.limit ? list.slice(0, filters.limit) : list.slice(0, 120);

    const txSet = new Set(this.logs.map((l) => l.txId));
    const committedTx = new Set(
      this.logs.filter((l) => l.opType === "COMMIT").map((l) => l.txId),
    ).size;
    const abortedTx = new Set(
      this.logs.filter((l) => l.opType === "ABORT").map((l) => l.txId),
    ).size;
    const checkpoints = this.logs.filter((l) => l.opType === "CHECKPOINT").length;
    const clrCount = this.logs.filter((l) => l.opType === "CLR").length;
    const latestLsn = this.logs.reduce((max, l) => Math.max(max, l.lsn), 1000);

    return {
      dbMode: "memory",
      logs: limited.map((l) => this.toItemLog(l)),
      summary: {
        totalEntries: this.logs.length,
        latestLsn,
        totalTransactions: txSet.size,
        committedTx,
        abortedTx,
        checkpoints,
        clrCount,
      },
      transactions: Array.from(txSet).slice(-40).reverse(),
    };
  }

  // --------------------------------------------------------------------------
  // Star Schema ETL & OLAP Cube Engine (Bab 13 Fallback & In-Memory Mirror)
  // --------------------------------------------------------------------------

  public runEtlSync(options: { simulateScd2?: boolean } = {}): OlapEtlResponse {
    const factBefore = this.factLostFound.size;
    const logs: string[] = [];
    let insertedRows = 0;
    let updatedRows = 0;
    let scdEvent: string | null = null;

    if (options.simulateScd2) {
      const targetLoc = this.locations.find((l) => l.kodeGedung === "GKB-02");
      if (targetLoc) {
        const currentDim = this.dimLokasi.find(
          (d) => d.locationId === targetLoc.id && d.isCurrent,
        );
        if (currentDim) {
          const nowIso = new Date().toISOString();
          currentDim.isCurrent = false;
          currentDim.effectiveTo = nowIso;
          const nextVer = currentDim.versiScd + 1;
          const newDim: DimLokasiRecord = {
            locationKey: this.nextLocationKey++,
            locationId: targetLoc.id,
            kodeGedung: targetLoc.kodeGedung,
            namaGedung: `${targetLoc.namaGedung} [Zona v${nextVer}]`,
            fakultasZona: targetLoc.fakultasZona,
            versiScd: nextVer,
            isCurrent: true,
            effectiveFrom: nowIso,
            effectiveTo: null,
          };
          this.dimLokasi.push(newDim);
          scdEvent = `SCD Type 2: ${targetLoc.kodeGedung} diperbarui dari v${currentDim.versiScd} ke v${nextVer} (is_current=true).`;
          logs.push(scdEvent);
        }
      }
    }

    logs.push(`Extract: membaca ${this.items.length} baris dari tabel OLTP items & claims.`);

    const approvedClaimByItem = new Map<number, InternalClaim>();
    for (const c of this.claims) {
      if (c.statusKlaim === "APPROVED") {
        approvedClaimByItem.set(c.itemId, c);
      }
    }

    for (const item of this.items) {
      const dimTime = buildDimWaktuFromDate(new Date(item.waktuKejadian));
      if (!this.dimWaktu.has(dimTime.dateKey)) {
        this.dimWaktu.set(dimTime.dateKey, dimTime);
      }

      const dimLoc =
        this.dimLokasi.find((d) => d.locationId === item.locationId && d.isCurrent) ??
        this.dimLokasi[0];
      const dimCat =
        this.dimKategori.find((c) => c.namaKategori === item.kategori) ??
        this.dimKategori[0];

      const isReturned = item.status === "RETURNED" ? 1 : 0;
      const approved = approvedClaimByItem.get(item.id);
      let durasiKembaliJam: number | null = null;
      if (isReturned === 1) {
        if (approved?.resolvedAt) {
          const diffHours =
            (new Date(approved.resolvedAt).getTime() - new Date(item.createdAt).getTime()) /
            (1000 * 60 * 60);
          durasiKembaliJam = Math.max(0.5, Math.round(diffHours * 10) / 10);
        } else {
          durasiKembaliJam = 14.5;
        }
      }

      const existing = this.factLostFound.get(item.id);
      if (!existing) {
        this.factLostFound.set(item.id, {
          factId: this.nextFactId++,
          itemId: item.id,
          dateKey: dimTime.dateKey,
          locationKey: dimLoc.locationKey,
          categoryKey: dimCat.categoryKey,
          tipe: item.tipe,
          jumlahKasus: 1,
          isReturned,
          durasiKembaliJam,
        });
        insertedRows++;
      } else if (
        existing.isReturned !== isReturned ||
        existing.durasiKembaliJam !== durasiKembaliJam ||
        existing.locationKey !== dimLoc.locationKey
      ) {
        existing.isReturned = isReturned;
        existing.durasiKembaliJam = durasiKembaliJam;
        existing.locationKey = dimLoc.locationKey;
        updatedRows++;
      }
    }

    logs.push(
      `Load: ${insertedRows} baris fakta baru, ${updatedRows} baris fakta diperbarui (total ${this.factLostFound.size} baris di fact_lost_found).`,
    );

    return {
      dbMode: "memory",
      syncedAt: new Date().toISOString(),
      sourceItemsCount: this.items.length,
      dimWaktuCount: this.dimWaktu.size,
      dimLokasiCount: this.dimLokasi.filter((d) => d.isCurrent).length,
      dimLokasiScdVersions: this.dimLokasi.length,
      dimKategoriCount: this.dimKategori.length,
      factRowsBefore: factBefore,
      factRowsAfter: this.factLostFound.size,
      insertedRows,
      updatedRows,
      scdEvent,
      logs,
    };
  }

  public getStarSchemaCounts() {
    return {
      dimWaktu: this.dimWaktu.size,
      dimLokasi: this.dimLokasi.length,
      dimKategori: this.dimKategori.length,
      factLostFound: this.factLostFound.size,
    };
  }

  public getStarSchemaDimensions() {
    return {
      dimWaktu: Array.from(this.dimWaktu.values()),
      dimLokasi: this.dimLokasi.map((d) => ({ ...d })),
      dimKategori: this.dimKategori.map((c) => ({ ...c })),
      factCount: this.factLostFound.size,
    };
  }

  public queryOlap(params: {
    mode: OlapGroupingMode;
    locationGrain: OlapLocationGrain;
    timeGrain: OlapTimeGrain;
    sliceTipe: ItemType | "ALL";
    diceKategori: ItemCategory | "ALL";
  }): OlapQueryResponse {
    const locDimByKey = new Map(this.dimLokasi.map((d) => [d.locationKey, d]));
    const catDimByKey = new Map(this.dimKategori.map((c) => [c.categoryKey, c]));

    interface JoinedFact {
      lokasi: string;
      waktu: string;
      kategori: string;
      jumlahKasus: number;
      isReturned: number;
      durasiKembaliJam: number | null;
    }

    const joined: JoinedFact[] = [];
    for (const f of this.factLostFound.values()) {
      if (params.sliceTipe !== "ALL" && f.tipe !== params.sliceTipe) continue;
      const cat = catDimByKey.get(f.categoryKey);
      if (params.diceKategori !== "ALL" && cat?.namaKategori !== params.diceKategori) continue;
      const loc = locDimByKey.get(f.locationKey);
      const waktu = this.dimWaktu.get(f.dateKey);
      if (!loc || !waktu || !cat) continue;

      joined.push({
        lokasi: params.locationGrain === "fakultas_zona" ? loc.fakultasZona : loc.namaGedung,
        waktu: params.timeGrain === "semester_akademik" ? waktu.semesterAkademik : waktu.namaBulan,
        kategori: cat.namaKategori,
        jumlahKasus: f.jumlahKasus,
        isReturned: f.isReturned,
        durasiKembaliJam: f.durasiKembaliJam,
      });
    }

    const combinations: Array<[boolean, boolean, boolean]> =
      params.mode === "ROLLUP"
        ? [
            [true, true, true],
            [true, true, false],
            [true, false, false],
            [false, false, false],
          ]
        : params.mode === "CUBE"
          ? [
              [true, true, true],
              [true, true, false],
              [true, false, true],
              [false, true, true],
              [true, false, false],
              [false, true, false],
              [false, false, true],
              [false, false, false],
            ]
          : [
              [true, true, false],
              [true, false, true],
              [false, true, true],
              [false, false, false],
            ];

    const rows: OlapQueryRow[] = [];
    for (const [useLoc, useTime, useCat] of combinations) {
      const grouped = new Map<
        string,
        {
          lokasi: string | null;
          waktu: string | null;
          kategori: string | null;
          jumlahKasus: number;
          jumlahDikembalikan: number;
          durasiSum: number;
          durasiCount: number;
        }
      >();

      for (const row of joined) {
        const lVal = useLoc ? row.lokasi : null;
        const wVal = useTime ? row.waktu : null;
        const cVal = useCat ? row.kategori : null;
        const key = `${lVal ?? "__ALL__"}|${wVal ?? "__ALL__"}|${cVal ?? "__ALL__"}`;

        let agg = grouped.get(key);
        if (!agg) {
          agg = {
            lokasi: lVal,
            waktu: wVal,
            kategori: cVal,
            jumlahKasus: 0,
            jumlahDikembalikan: 0,
            durasiSum: 0,
            durasiCount: 0,
          };
          grouped.set(key, agg);
        }
        agg.jumlahKasus += row.jumlahKasus;
        agg.jumlahDikembalikan += row.isReturned;
        if (row.durasiKembaliJam !== null) {
          agg.durasiSum += row.durasiKembaliJam;
          agg.durasiCount += 1;
        }
      }

      const mask = (useLoc ? 0 : 4) + (useTime ? 0 : 2) + (useCat ? 0 : 1);
      for (const agg of grouped.values()) {
        rows.push({
          lokasi: agg.lokasi,
          waktu: agg.waktu,
          kategori: agg.kategori,
          groupingMask: mask,
          isSubtotal: mask > 0 && mask < 7,
          isGrandTotal: mask === 7,
          jumlahKasus: agg.jumlahKasus,
          jumlahDikembalikan: agg.jumlahDikembalikan,
          tingkatKembaliPersen:
            agg.jumlahKasus > 0
              ? Math.round((agg.jumlahDikembalikan / agg.jumlahKasus) * 1000) / 10
              : 0,
          rataDurasiJam:
            agg.durasiCount > 0
              ? Math.round((agg.durasiSum / agg.durasiCount) * 10) / 10
              : null,
        });
      }
    }

    rows.sort((a, b) => a.groupingMask - b.groupingMask || b.jumlahKasus - a.jumlahKasus);

    const locCol = `dl.${params.locationGrain}`;
    const timeCol = `dw.${params.timeGrain}`;
    const groupExpr =
      params.mode === "ROLLUP"
        ? `ROLLUP (${locCol}, ${timeCol}, dk.nama_kategori)`
        : params.mode === "CUBE"
          ? `CUBE (${locCol}, ${timeCol}, dk.nama_kategori)`
          : `GROUPING SETS ((${locCol}, ${timeCol}), (${locCol}, dk.nama_kategori), (${timeCol}, dk.nama_kategori), ())`;

    const whereClauses: string[] = [];
    if (params.sliceTipe !== "ALL") whereClauses.push(`f.tipe = '${params.sliceTipe}'`);
    if (params.diceKategori !== "ALL") {
      whereClauses.push(`dk.nama_kategori = '${params.diceKategori}'`);
    }
    const whereSql = whereClauses.length > 0 ? `\nWHERE ${whereClauses.join(" AND ")}` : "";

    const sql = `SELECT
  ${locCol} AS lokasi,
  ${timeCol} AS waktu,
  dk.nama_kategori AS kategori,
  GROUPING(${locCol}, ${timeCol}, dk.nama_kategori) AS grouping_mask,
  SUM(f.jumlah_kasus)::int AS jumlah_kasus,
  SUM(f.is_returned)::int AS jumlah_dikembalikan,
  ROUND(AVG(f.durasi_kembali_jam)::numeric, 1) AS rata_durasi_jam
FROM fact_lost_found f
JOIN dim_lokasi dl ON f.location_key = dl.location_key
JOIN dim_waktu dw ON f.date_key = dw.date_key
JOIN dim_kategori dk ON f.category_key = dk.category_key${whereSql}
GROUP BY ${groupExpr}
ORDER BY grouping_mask ASC, jumlah_kasus DESC;`;

    return {
      dbMode: "memory",
      mode: params.mode,
      locationGrain: params.locationGrain,
      timeGrain: params.timeGrain,
      sliceTipe: params.sliceTipe,
      diceKategori: params.diceKategori,
      sql,
      rows,
      starSchemaCounts: this.getStarSchemaCounts(),
    };
  }
}

declare global {
  // eslint-disable-next-line no-var
  var __finditMemoryStore: InMemoryFindItStore | undefined;
}

export function getMemoryStore(): InMemoryFindItStore {
  if (!globalThis.__finditMemoryStore) {
    globalThis.__finditMemoryStore = new InMemoryFindItStore();
  }
  return globalThis.__finditMemoryStore;
}
