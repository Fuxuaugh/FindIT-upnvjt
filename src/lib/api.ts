import type {
  AdminAnalyticsResponse,
  AdminAuditLogsResponse,
  AdminDiagnosticsResponse,
  AdminExplainPresetId,
  AdminExplainResultResponse,
  AdminExportFormat,
  AdminExportPreviewResponse,
  AdminReportFilters,
  AdminReportResponse,
  ApiErrorResponse,
  AuditOpType,
  AuthLoginRequest,
  AuthMeResponse,
  AuthRegisterRequest,
  AuthSessionResponse,
  ClaimsListResponse,
  ClaimStatus,
  CreateClaimRequest,
  CreateClaimResponse,
  CreateItemRequest,
  CreateItemResponse,
  DbMode,
  HealthResponse,
  ItemCategory,
  ItemDetail,
  ItemsListResponse,
  ItemStatus,
  ItemType,
  Location,
  MetricsResponse,
  PickupStatusFilter,
  ResolveClaimRequest,
  ResolveClaimResponse,
  UpdateProfileRequest,
  User,
} from "../../shared/types";

export const AUTH_TOKEN_STORAGE_KEY = "findit_upnvjt_auth_token";

let memoryAuthToken: string | null = null;

export function setAuthToken(token: string | null, persist = true): void {
  memoryAuthToken = token;
  if (typeof window === "undefined") return;
  try {
    if (token) {
      if (persist) {
        window.localStorage.setItem(AUTH_TOKEN_STORAGE_KEY, token);
      }
      window.sessionStorage.setItem(AUTH_TOKEN_STORAGE_KEY, token);
    } else {
      window.localStorage.removeItem(AUTH_TOKEN_STORAGE_KEY);
      window.sessionStorage.removeItem(AUTH_TOKEN_STORAGE_KEY);
    }
  } catch {
    // Abaikan kegagalan storage pada lingkungan terbatas
  }
}

export function getAuthToken(): string | null {
  if (memoryAuthToken) return memoryAuthToken;
  if (typeof window === "undefined") return null;
  try {
    const stored =
      window.sessionStorage.getItem(AUTH_TOKEN_STORAGE_KEY) ??
      window.localStorage.getItem(AUTH_TOKEN_STORAGE_KEY);
    if (stored) {
      memoryAuthToken = stored;
      return stored;
    }
  } catch {
    // Abaikan
  }
  return null;
}

export class ApiClientError extends Error {
  readonly status: number;
  readonly code: string;
  readonly details?: Record<string, string[]>;

  constructor(
    status: number,
    code: string,
    message: string,
    details?: Record<string, string[]>,
  ) {
    super(message);
    this.name = "ApiClientError";
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

export interface ApiFetchOptions extends RequestInit {
  token?: string | null;
}

function buildQueryString(
  params: Record<string, string | number | boolean | undefined | null>,
): string {
  const search = new URLSearchParams();
  for (const [key, val] of Object.entries(params)) {
    if (val === undefined || val === null || val === "") continue;
    search.set(key, String(val));
  }
  const qs = search.toString();
  return qs ? `?${qs}` : "";
}

export async function apiFetch<T>(
  path: string,
  options: ApiFetchOptions = {},
): Promise<T> {
  const { token, headers: customHeaders, body, ...rest } = options;
  const activeToken = token !== undefined ? token : getAuthToken();

  const headers = new Headers(customHeaders);
  if (!headers.has("Accept")) {
    headers.set("Accept", "application/json");
  }
  if (body && !(body instanceof FormData) && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }
  if (activeToken) {
    headers.set("Authorization", `Bearer ${activeToken}`);
  }

  let response: Response;
  try {
    response = await fetch(path, {
      ...rest,
      headers,
      body,
    });
  } catch {
    throw new ApiClientError(
      0,
      "NETWORK_ERROR",
      "Tidak dapat terhubung ke server FindIt. Periksa koneksi internet Anda lalu coba lagi.",
    );
  }

  const contentType = response.headers.get("content-type") ?? "";
  let parsed: unknown = null;

  if (contentType.includes("application/json")) {
    try {
      parsed = await response.json();
    } catch {
      parsed = null;
    }
  } else {
    const text = await response.text().catch(() => "");
    parsed = text ? { message: text } : null;
  }

  if (!response.ok) {
    const errPayload = parsed as Partial<ApiErrorResponse> | null;
    const code = errPayload?.error?.code ?? `HTTP_${response.status}`;
    const message =
      errPayload?.error?.message ??
      (response.status === 401
        ? "Silakan masuk ke akun civitas Anda terlebih dahulu."
        : response.status === 403
          ? "Anda tidak memiliki izin untuk melakukan tindakan ini."
          : response.status === 404
            ? "Data yang diminta tidak ditemukan."
            : "Terjadi kendala saat memproses permintaan. Silakan coba lagi.");
    throw new ApiClientError(
      response.status,
      code,
      message,
      errPayload?.error?.details,
    );
  }

  return parsed as T;
}

export interface GetItemsParams {
  tipe?: ItemType;
  kategori?: ItemCategory;
  locationId?: number;
  kodeGedung?: string;
  status?: ItemStatus;
  q?: string;
  mine?: boolean;
  limit?: number;
  offset?: number;
}

export interface GetClaimsParams {
  status?: ClaimStatus;
  itemId?: number;
  mine?: boolean;
}

export const api = {
  getHealth(): Promise<HealthResponse> {
    return apiFetch<HealthResponse>("/api/health");
  },

  getMetrics(): Promise<MetricsResponse> {
    return apiFetch<MetricsResponse>("/api/metrics");
  },

  getLocations(): Promise<{ dbMode: DbMode; locations: Location[] }> {
    return apiFetch<{ dbMode: DbMode; locations: Location[] }>("/api/locations");
  },

  getItems(params: GetItemsParams = {}): Promise<ItemsListResponse> {
    const qs = buildQueryString({
      tipe: params.tipe,
      kategori: params.kategori,
      locationId: params.locationId,
      kodeGedung: params.kodeGedung,
      status: params.status,
      q: params.q,
      mine: params.mine ? "true" : undefined,
      limit: params.limit,
      offset: params.offset,
    });
    return apiFetch<ItemsListResponse>(`/api/items${qs}`);
  },

  getItemDetail(id: number): Promise<ItemDetail> {
    return apiFetch<ItemDetail>(`/api/items/${id}`);
  },

  createItem(payload: CreateItemRequest): Promise<CreateItemResponse> {
    return apiFetch<CreateItemResponse>("/api/items", {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },

  createClaim(
    itemId: number,
    payload: CreateClaimRequest,
  ): Promise<CreateClaimResponse> {
    return apiFetch<CreateClaimResponse>(`/api/items/${itemId}/claims`, {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },

  getClaims(params: GetClaimsParams = {}): Promise<ClaimsListResponse> {
    const qs = buildQueryString({
      status: params.status,
      itemId: params.itemId,
      mine: params.mine ? "true" : undefined,
    });
    return apiFetch<ClaimsListResponse>(`/api/claims${qs}`);
  },

  resolveClaim(
    claimId: number,
    payload: ResolveClaimRequest,
  ): Promise<ResolveClaimResponse> {
    return apiFetch<ResolveClaimResponse>(`/api/claims/${claimId}`, {
      method: "PATCH",
      body: JSON.stringify(payload),
    });
  },

  login(payload: AuthLoginRequest): Promise<AuthSessionResponse> {
    return apiFetch<AuthSessionResponse>("/api/auth/login", {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },

  register(payload: AuthRegisterRequest): Promise<AuthSessionResponse> {
    return apiFetch<AuthSessionResponse>("/api/auth/register", {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },

  demoLogin(role: "MAHASISWA" | "PETUGAS" | "ADMIN"): Promise<AuthSessionResponse> {
    return apiFetch<AuthSessionResponse>("/api/auth/demo-login", {
      method: "POST",
      body: JSON.stringify({ role }),
    });
  },

  getMe(tokenOverride?: string): Promise<AuthMeResponse> {
    return apiFetch<AuthMeResponse>("/api/auth/me", {
      token: tokenOverride,
    });
  },

  updateProfile(payload: UpdateProfileRequest): Promise<{ user: User }> {
    return apiFetch<{ user: User }>("/api/auth/profile", {
      method: "PATCH",
      body: JSON.stringify(payload),
    });
  },

  // --------------------------------------------------------------------------
  // Admin Dashboard APIs (Wajib role PETUGAS / ADMIN)
  // --------------------------------------------------------------------------

  getAdminAnalytics(params: {
    tipe?: ItemType;
    status?: ItemStatus;
    kategori?: ItemCategory;
  } = {}): Promise<AdminAnalyticsResponse> {
    const qs = buildQueryString({
      tipe: params.tipe,
      status: params.status,
      kategori: params.kategori,
    });
    return apiFetch<AdminAnalyticsResponse>(`/api/admin/analytics${qs}`);
  },

  getAdminAuditLogs(params: {
    opType?: AuditOpType;
    q?: string;
    limit?: number;
  } = {}): Promise<AdminAuditLogsResponse> {
    const qs = buildQueryString({
      opType: params.opType,
      q: params.q,
      limit: params.limit,
    });
    return apiFetch<AdminAuditLogsResponse>(`/api/admin/audit-logs${qs}`);
  },

  getAdminReport(params: AdminReportFilters = {}): Promise<AdminReportResponse> {
    const qs = buildQueryString({
      tanggalAwal: params.tanggalAwal,
      tanggalAkhir: params.tanggalAkhir,
      bulan: params.bulan,
      tahun: params.tahun,
      kategori: params.kategori,
      kodeGedung: params.kodeGedung,
      statusAmbil: params.statusAmbil,
      tipe: params.tipe,
    });
    return apiFetch<AdminReportResponse>(`/api/admin/reports${qs}`);
  },

  getAdminExportPreview(params: {
    tipe?: ItemType;
    status?: ItemStatus;
    kategori?: ItemCategory;
    kodeGedung?: string;
    tanggalAwal?: string;
    tanggalAkhir?: string;
    bulan?: number;
    tahun?: number;
    statusAmbil?: PickupStatusFilter;
  } = {}): Promise<AdminExportPreviewResponse> {
    const qs = buildQueryString({
      tipe: params.tipe,
      status: params.status,
      kategori: params.kategori,
      kodeGedung: params.kodeGedung,
      tanggalAwal: params.tanggalAwal,
      tanggalAkhir: params.tanggalAkhir,
      bulan: params.bulan,
      tahun: params.tahun,
      statusAmbil: params.statusAmbil,
    });
    return apiFetch<AdminExportPreviewResponse>(`/api/admin/export/preview${qs}`);
  },

  async downloadAdminExport(params: {
    format: AdminExportFormat;
    tipe?: ItemType;
    status?: ItemStatus;
    kategori?: ItemCategory;
    kodeGedung?: string;
    tanggalAwal?: string;
    tanggalAkhir?: string;
    bulan?: number;
    tahun?: number;
    statusAmbil?: PickupStatusFilter;
  }): Promise<{ filename: string; sizeBytes: number }> {
    const qs = buildQueryString({
      format: params.format,
      tipe: params.tipe,
      status: params.status,
      kategori: params.kategori,
      kodeGedung: params.kodeGedung,
      tanggalAwal: params.tanggalAwal,
      tanggalAkhir: params.tanggalAkhir,
      bulan: params.bulan,
      tahun: params.tahun,
      statusAmbil: params.statusAmbil,
    });
    const token = getAuthToken();
    const headers = new Headers();
    if (token) {
      headers.set("Authorization", `Bearer ${token}`);
    }
    const response = await fetch(`/api/admin/export${qs}`, { headers });
    if (!response.ok) {
      let message = "Gagal mengunduh berkas laporan.";
      try {
        const err = (await response.json()) as Partial<ApiErrorResponse>;
        if (err?.error?.message) message = err.error.message;
      } catch {
        // Abaikan
      }
      throw new ApiClientError(response.status, `HTTP_${response.status}`, message);
    }

    const blob = await response.blob();
    const cd = response.headers.get("content-disposition") ?? "";
    const match = cd.match(/filename="([^"]+)"/);
    const filename = match?.[1] ?? `findit-upnvjt-laporan.${params.format}`;
    const url = window.URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.URL.revokeObjectURL(url);
    return { filename, sizeBytes: blob.size };
  },

  getAdminDiagnostics(): Promise<AdminDiagnosticsResponse> {
    return apiFetch<AdminDiagnosticsResponse>("/api/admin/diagnostics");
  },

  runAdminAnalyze(): Promise<AdminDiagnosticsResponse> {
    return apiFetch<AdminDiagnosticsResponse>("/api/admin/diagnostics/analyze", {
      method: "POST",
    });
  },

  runAdminExplain(presetId: AdminExplainPresetId): Promise<AdminExplainResultResponse> {
    return apiFetch<AdminExplainResultResponse>("/api/admin/diagnostics/explain", {
      method: "POST",
      body: JSON.stringify({ presetId }),
    });
  },
};

/* ==========================================================================
 * Utilitas Format Tanggal, Waktu, dan Identitas Civitas
 * ========================================================================== */

export function formatRelativeTimeId(isoDate: string): string {
  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime())) return "-";

  const diffMs = Date.now() - date.getTime();
  const absSec = Math.floor(Math.abs(diffMs) / 1000);

  if (absSec < 60) return "baru saja";
  const mins = Math.floor(absSec / 60);
  if (mins < 60) return `${mins} mnt lalu`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours} jam lalu`;
  const days = Math.floor(hours / 24);
  if (days < 30) return `${days} hari lalu`;

  return date.toLocaleDateString("id-ID", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

export function formatDateTimeId(isoDate: string): string {
  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime())) return "-";
  return `${date.toLocaleString("id-ID", {
    weekday: "short",
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  })} WIB`;
}

export function formatDateOnlyId(isoDate: string): string {
  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime())) return "-";
  return date.toLocaleDateString("id-ID", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });
}

export function getInitials(name: string): string {
  const parts = name
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return "FI";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
}
