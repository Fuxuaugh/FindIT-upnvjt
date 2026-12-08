import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type {
  AuthProviderMode,
  AuthRegisterRequest,
  DbMode,
  UpdateProfileRequest,
  User,
} from "../../shared/types";
import { COPY } from "../content/copy";
import { api, getAuthToken, setAuthToken } from "../lib/api";
import { useToast } from "../components/ui/FeedbackStates";

interface ViteImportMetaEnv {
  readonly VITE_SUPABASE_URL?: string;
  readonly VITE_SUPABASE_ANON_KEY?: string;
}

const viteEnv = (import.meta as ImportMeta & { env?: ViteImportMetaEnv }).env;
const SUPABASE_URL = viteEnv?.VITE_SUPABASE_URL;
const SUPABASE_ANON_KEY = viteEnv?.VITE_SUPABASE_ANON_KEY;

let cachedSupabaseClient: SupabaseClient | null = null;

function getSupabaseBrowserClient(): SupabaseClient | null {
  if (!SUPABASE_URL || !SUPABASE_ANON_KEY) return null;
  if (!cachedSupabaseClient) {
    cachedSupabaseClient = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
      },
    });
  }
  return cachedSupabaseClient;
}

export interface AuthContextValue {
  user: User | null;
  token: string | null;
  provider: AuthProviderMode | null;
  loading: boolean;
  dbMode: DbMode;
  demoAuthEnabled: boolean;
  supabaseConfigured: boolean;
  loginWithCredentials: (
    identifier: string,
    password: string,
    rememberMe?: boolean,
  ) => Promise<User>;
  registerAccount: (payload: AuthRegisterRequest) => Promise<User>;
  loginWithDemo: (role: "MAHASISWA" | "PETUGAS" | "ADMIN") => Promise<User>;
  loginWithSupabaseGoogle: () => Promise<void>;
  updateProfile: (payload: UpdateProfileRequest) => Promise<User>;
  logout: () => Promise<void>;
  refreshSession: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const toast = useToast();
  const supabaseConfigured = Boolean(SUPABASE_URL && SUPABASE_ANON_KEY);

  const [user, setUser] = useState<User | null>(null);
  const [token, setToken] = useState<string | null>(() => getAuthToken());
  const [provider, setProvider] = useState<AuthProviderMode | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [dbMode, setDbMode] = useState<DbMode>("memory");
  const [demoAuthEnabled, setDemoAuthEnabled] = useState<boolean>(true);

  const applySession = useCallback(
    (
      nextUser: User | null,
      nextToken: string | null,
      nextProvider: AuthProviderMode | null,
      persist = true,
    ) => {
      setUser(nextUser);
      setToken(nextToken);
      setProvider(nextProvider);
      setAuthToken(nextToken, persist);
    },
    [],
  );

  const refreshSession = useCallback(async () => {
    setLoading(true);
    try {
      const health = await api.getHealth().catch(() => null);
      if (health) {
        setDbMode(health.dbMode);
        setDemoAuthEnabled(health.demoAuthEnabled);
      }

      const sb = getSupabaseBrowserClient();
      if (sb) {
        const { data } = await sb.auth.getSession();
        const sbToken = data.session?.access_token;
        if (sbToken) {
          try {
            const me = await api.getMe(sbToken);
            applySession(me.user, sbToken, "supabase");
            return;
          } catch {
            // Lanjut cek sesi lokal
          }
        }
      }

      const existingToken = getAuthToken();
      if (existingToken) {
        try {
          const me = await api.getMe(existingToken);
          applySession(me.user, existingToken, me.provider);
          return;
        } catch {
          applySession(null, null, null);
        }
      } else {
        applySession(null, null, null);
      }
    } finally {
      setLoading(false);
    }
  }, [applySession]);

  useEffect(() => {
    void refreshSession();

    const sb = getSupabaseBrowserClient();
    if (!sb) return;

    const { data: sub } = sb.auth.onAuthStateChange((_event, session) => {
      const accessToken = session?.access_token ?? null;
      if (accessToken) {
        void api
          .getMe(accessToken)
          .then((me) => applySession(me.user, accessToken, "supabase"))
          .catch(() => {});
      }
    });

    return () => {
      sub.subscription.unsubscribe();
    };
  }, [refreshSession, applySession]);

  const loginWithCredentials = useCallback(
    async (
      identifier: string,
      password: string,
      rememberMe = true,
    ): Promise<User> => {
      // Jika Supabase Auth aktif dan input berupa email, coba Supabase dulu lalu fallback ke /api/auth/login
      const sb = getSupabaseBrowserClient();
      if (sb && identifier.includes("@")) {
        const { data, error } = await sb.auth.signInWithPassword({
          email: identifier.trim(),
          password,
        });
        if (!error && data.session?.access_token) {
          const me = await api.getMe(data.session.access_token);
          applySession(me.user, data.session.access_token, "supabase", rememberMe);
          toast.success(COPY.toast.loggedIn.title, `Selamat datang, ${me.user.nama}.`);
          return me.user;
        }
      }

      const session = await api.login({ identifier: identifier.trim(), password });
      applySession(session.user, session.token, session.provider, rememberMe);
      toast.success(COPY.toast.loggedIn.title, `Selamat datang, ${session.user.nama}.`);
      return session.user;
    },
    [applySession, toast],
  );

  const registerAccount = useCallback(
    async (payload: AuthRegisterRequest): Promise<User> => {
      const session = await api.register(payload);
      applySession(session.user, session.token, session.provider, true);
      toast.success(
        COPY.toast.registered.title,
        `${session.user.nama} (${session.user.npmNim})`,
      );
      return session.user;
    },
    [applySession, toast],
  );

  const loginWithDemo = useCallback(
    async (role: "MAHASISWA" | "PETUGAS" | "ADMIN"): Promise<User> => {
      const session = await api.demoLogin(role);
      applySession(session.user, session.token, "demo", true);
      const roleLabel =
        role === "ADMIN"
          ? "Admin Layanan"
          : role === "PETUGAS"
            ? "Petugas Kampus"
            : "Mahasiswa UPNVJT";
      toast.success(
        COPY.toast.loggedIn.title,
        `${session.user.nama} (${roleLabel})`,
      );
      return session.user;
    },
    [applySession, toast],
  );

  const loginWithSupabaseGoogle = useCallback(async () => {
    const sb = getSupabaseBrowserClient();
    if (!sb) {
      throw new Error(COPY.auth.supabaseNotConfiguredNote);
    }
    const { error } = await sb.auth.signInWithOAuth({
      provider: "google",
      options: {
        redirectTo: window.location.origin,
      },
    });
    if (error) {
      throw new Error(error.message);
    }
  }, []);

  const updateProfile = useCallback(
    async (payload: UpdateProfileRequest): Promise<User> => {
      const res = await api.updateProfile(payload);
      setUser(res.user);
      toast.success(COPY.toast.profileSaved.title, COPY.toast.profileSaved.description);
      return res.user;
    },
    [toast],
  );

  const logout = useCallback(async () => {
    const sb = getSupabaseBrowserClient();
    if (sb && provider === "supabase") {
      await sb.auth.signOut().catch(() => {});
    }
    applySession(null, null, null);
    toast.info(COPY.toast.loggedOut.title, COPY.toast.loggedOut.description);
  }, [applySession, provider, toast]);

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      token,
      provider,
      loading,
      dbMode,
      demoAuthEnabled,
      supabaseConfigured,
      loginWithCredentials,
      registerAccount,
      loginWithDemo,
      loginWithSupabaseGoogle,
      updateProfile,
      logout,
      refreshSession,
    }),
    [
      user,
      token,
      provider,
      loading,
      dbMode,
      demoAuthEnabled,
      supabaseConfigured,
      loginWithCredentials,
      registerAccount,
      loginWithDemo,
      loginWithSupabaseGoogle,
      updateProfile,
      logout,
      refreshSession,
    ],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth harus dipanggil di dalam <AuthProvider>.");
  }
  return ctx;
}
