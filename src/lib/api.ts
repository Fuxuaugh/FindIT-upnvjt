import type {
  ApiErrorResponse,
  AuthMeResponse,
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
  ResolveClaimRequest,
  ResolveClaimResponse,
  UpdateProfileRequest,
  User,
} from "../../shared/types";

export const AUTH_TOKEN_STORAGE_KEY = "findit_upnvjt_auth_token";

let memoryAuthToken: string | null = null;

export function setAuthToken(token: string | null): void {
  memoryAuthToken = token;
  if (typeof window === "undefined") return;
  try {
    if (token) {
      window.sessionStorage.setItem(AUTH_TOKEN_STORAGE_KEY, token);
    } else {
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
    const stored = window.sessionStorage.getItem(AUTH_TOKEN_STORAGE_KEY);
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
      "Tidak dapat terhubung ke server API FindIt. Periksa koneksi atau status server lokal.",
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
        ? "Sesi autentikasi diperlukan untuk menjalankan aksi ini."
        : response.status === 403
          ? "Anda tidak memiliki izin untuk aksi ini."
          : response.status === 404
            ? "Data yang diminta tidak ditemukan."
            : "Server gagal memproses permintaan. Silakan coba lagi.");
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

  demoLogin(role: "MAHASISWA" | "PETUGAS"): Promise<AuthSessionResponse> {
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
};

/* ==========================================================================
 * Utilitas Format Data Kampus & Telemetri
 * ========================================================================== */

export function formatLsnHex(lsn: number): string {
  const safe = Number.isFinite(lsn) && lsn >= 0 ? Math.floor(lsn) : 0;
  return `0x${safe.toString(16).toUpperCase().padStart(4, "0")}`;
}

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
  return date.toLocaleString("id-ID", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}
