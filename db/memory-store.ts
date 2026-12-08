import crypto from "node:crypto";
import type {
  AuditOpType,
  AuthRegisterRequest,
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
  Location,
  MetricsResponse,
  ResolveClaimRequest,
  ResolveClaimResponse,
  UpdateProfileRequest,
  User,
  UserGender,
  UserRole,
  UserSummary,
} from "../shared/types.js";
import { hashSecretAnswer, verifySecretAnswer } from "./crypto.js";
import { computeSuggestedMatches } from "./matching.js";
import { buildSeedDataset } from "./seed-data.js";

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
  opType: AuditOpType;
  itemId: number | null;
  actorId: number | null;
  statusSebelum: string | null;
  statusSesudah: string | null;
  catatan: string;
  createdAt: string;
}

export interface ItemFilterQuery {
  tipe?: ItemType;
  kategori?: ItemCategory;
  locationId?: number;
  kodeGedung?: string;
  status?: ItemStatus;
  q?: string;
  mineOnlyForUserId?: number;
  limit?: number;
  offset?: number;
}

export interface ClaimFilterQuery {
  status?: ClaimStatus;
  itemId?: number;
  mineOnlyForUserId?: number;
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

function hashPassword(password: string): string {
  const salt = crypto.randomBytes(12).toString("hex");
  const digest = crypto.scryptSync(password, salt, 32).toString("hex");
  return `${salt}:${digest}`;
}

function verifyPassword(password: string, stored: string): boolean {
  const [salt, expected] = stored.split(":");
  if (!salt || !expected) return false;
  const actual = crypto.scryptSync(password, salt, 32).toString("hex");
  const a = Buffer.from(actual);
  const b = Buffer.from(expected);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

export class InMemoryFindItStore {
  private users: User[] = [];
  private passwordHashes = new Map<string, string>(); // key: uid
  private locations: Location[] = [];
  private items: InternalItem[] = [];
  private claims: InternalClaim[] = [];
  private logs: InternalLog[] = [];

  private nextUserId = 1;
  private nextLocationId = 1;
  private nextItemId = 1;
  private nextClaimId = 1;
  private nextLogId = 1;
  private nextLsn = 1001;
  private nextTxSeq = 500;

  constructor() {
    this.seed();
  }

  private seed() {
    const dataset = buildSeedDataset();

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

    const userByUid = new Map<string, User>();
    const seedCreated = "2026-09-14T01:00:00.000Z";
    const defaultDemoPasswordHash = hashPassword("findit1234");
    for (const u of dataset.users) {
      const record: User = {
        id: this.nextUserId++,
        uid: u.uid,
        nama: u.nama,
        npmNim: u.npmNim,
        emailKampus: u.emailKampus,
        jenisKelamin: u.jenisKelamin,
        noWa: u.noWa,
        fakultas: u.fakultas,
        role: u.role,
        createdAt: seedCreated,
      };
      this.users.push(record);
      this.passwordHashes.set(record.uid, defaultDemoPasswordHash);
      userByUid.set(record.uid, record);
    }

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
  }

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

  private toItemPublic(item: InternalItem): ItemPublic {
    const location = this.locations.find((l) => l.id === item.locationId);
    const reporter = this.users.find((u) => u.id === item.reporterId);
    const itemClaims = this.claims.filter((c) => c.itemId === item.id);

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
      // Privasi UU PDP: nomor WhatsApp baru dibuka setelah klaim disetujui
      claimantWa: claim.statusKlaim === "APPROVED" ? (claimant?.noWa ?? null) : null,
      item: item ? this.toItemPublic(item) : undefined,
      claimant: this.toUserSummary(claimant),
    };
  }

  private nextTxId(prefix: string): string {
    return `TX-${prefix}-${String(this.nextTxSeq++).padStart(4, "0")}`;
  }

  private appendLog(entry: {
    txId: string;
    opType: AuditOpType;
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
  // Users, Registration, Login & Locations
  // --------------------------------------------------------------------------

  public getLocations(): Location[] {
    return this.locations.map((l) => ({ ...l }));
  }

  public registerLocalUser(input: AuthRegisterRequest): User {
    const normalizedEmail = input.emailKampus.trim().toLowerCase();
    const existing = this.users.find(
      (u) => u.emailKampus.toLowerCase() === normalizedEmail,
    );
    if (existing) {
      throw new MemoryStoreError(
        409,
        "EMAIL_EXISTS",
        "Email kampus tersebut sudah terdaftar. Silakan masuk dengan akun Anda.",
      );
    }

    const uid = `local-${crypto.randomBytes(6).toString("hex")}`;
    const created: User = {
      id: this.nextUserId++,
      uid,
      nama: input.nama.trim(),
      npmNim: input.npmNim.trim(),
      emailKampus: normalizedEmail,
      jenisKelamin: input.jenisKelamin,
      noWa: input.noWa.trim() || null,
      fakultas: input.fakultas.trim(),
      role: "MAHASISWA",
      createdAt: new Date().toISOString(),
    };
    this.users.push(created);
    this.passwordHashes.set(uid, hashPassword(input.password));
    return { ...created };
  }

  public authenticateLocalUser(identifier: string, password: string): User {
    const needle = identifier.trim().toLowerCase();
    const found = this.users.find(
      (u) =>
        u.emailKampus.toLowerCase() === needle ||
        u.npmNim.toLowerCase() === needle,
    );
    if (!found) {
      throw new MemoryStoreError(
        401,
        "INVALID_CREDENTIALS",
        "Email kampus/NPM atau kata sandi tidak cocok.",
      );
    }
    const storedHash = this.passwordHashes.get(found.uid);
    if (!storedHash || !verifyPassword(password, storedHash)) {
      throw new MemoryStoreError(
        401,
        "INVALID_CREDENTIALS",
        "Email kampus/NPM atau kata sandi tidak cocok.",
      );
    }
    return { ...found };
  }

  public getUserByUid(uid: string): User | null {
    const found = this.users.find((u) => u.uid === uid);
    return found ? { ...found } : null;
  }

  public upsertUser(input: {
    uid: string;
    emailKampus: string;
    nama: string;
    npmNim?: string;
    jenisKelamin?: UserGender | null;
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
      jenisKelamin: input.jenisKelamin ?? null,
      noWa: input.noWa ?? null,
      fakultas: input.fakultas || "Fakultas Ilmu Komputer (FIK)",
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
    if (patch.jenisKelamin !== undefined) user.jenisKelamin = patch.jenisKelamin;
    if (patch.noWa !== undefined) user.noWa = patch.noWa;
    if (patch.fakultas !== undefined) user.fakultas = patch.fakultas;
    return { ...user };
  }

  // --------------------------------------------------------------------------
  // Portal Items, Suggested Matches & Claims
  // --------------------------------------------------------------------------

  public listItems(filters: ItemFilterQuery = {}): { total: number; items: ItemPublic[] } {
    const locMap = this.getLocationMap();
    const queryLower = filters.q?.trim().toLowerCase();

    const filtered = this.items.filter((item) => {
      if (filters.tipe && item.tipe !== filters.tipe) return false;
      if (filters.kategori && item.kategori !== filters.kategori) return false;
      if (filters.status && item.status !== filters.status) return false;
      if (filters.locationId && item.locationId !== filters.locationId) return false;
      if (filters.mineOnlyForUserId && item.reporterId !== filters.mineOnlyForUserId) {
        return false;
      }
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

    const logs: ItemLog[] = [
      this.appendLog({
        txId,
        opType: "UPDATE",
        itemId: newItem.id,
        actorId: actor.id,
        statusSebelum: null,
        statusSesudah: "OPEN",
        catatan: `Laporan ${newItem.tipe.toLowerCase()} "${newItem.namaBarang}" dicatat di ${location.namaGedung}`,
      }),
    ];

    return {
      item: this.toItemPublic(newItem),
      txId,
      logs,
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

    const logs: ItemLog[] = [
      this.appendLog({
        txId,
        opType: "UPDATE",
        itemId: item.id,
        actorId: actor.id,
        statusSebelum,
        statusSesudah: "CLAIMED",
        catatan: `Pengajuan klaim #${newClaim.id} oleh ${actor.nama} masuk Antrean Klaim`,
      }),
    ];

    return {
      claim: this.toClaimPublic(newClaim),
      item: this.toItemPublic(item),
      txId,
      logs,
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
        payload.catatanPetugas?.trim() || "Verifikasi disetujui; barang diserahkan kepada pemilik.";
      claim.resolvedAt = nowIso;
      item.status = "RETURNED";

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

    const logs: ItemLog[] = [
      this.appendLog({
        txId,
        opType: "COMMIT",
        itemId: item.id,
        actorId: actor.id,
        statusSebelum,
        statusSesudah: item.status,
        catatan:
          payload.action === "APPROVE"
            ? `Serah terima disetujui oleh ${actor.nama}; barang telah dikembalikan`
            : `Klaim #${claim.id} ditolak oleh ${actor.nama}; status kembali terbuka`,
      }),
    ];

    return {
      claim: this.toClaimPublic(claim),
      item: this.toItemPublic(item),
      txId,
      logs,
    };
  }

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

    // Rata-rata waktu pengembalian dari klaim yang telah disetujui
    const durations: number[] = [];
    for (const c of this.claims) {
      if (c.statusKlaim === "APPROVED" && c.resolvedAt) {
        const item = this.items.find((i) => i.id === c.itemId);
        if (item) {
          const hrs =
            (new Date(c.resolvedAt).getTime() - new Date(item.createdAt).getTime()) /
            (1000 * 60 * 60);
          if (hrs > 0 && hrs < 720) durations.push(hrs);
        }
      }
    }
    const rataDurasiKembaliJam =
      durations.length > 0
        ? Math.round((durations.reduce((a, b) => a + b, 0) / durations.length) * 10) / 10
        : 6.4;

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

    const totalClaimsPending = this.claims.filter((c) => c.statusKlaim === "PENDING").length;

    return {
      dbMode: "memory",
      totalItems,
      hilangAktif,
      temuanMenunggu,
      dalamVerifikasi,
      dikembalikan,
      tingkatPengembalianPersen,
      rataDurasiKembaliJam,
      gedungTeraktif,
      totalClaimsPending,
      byCategory,
      byLocation,
    };
  }
}

let singletonStore: InMemoryFindItStore | null = null;

export function getMemoryStore(): InMemoryFindItStore {
  if (!singletonStore) {
    singletonStore = new InMemoryFindItStore();
  }
  return singletonStore;
}
