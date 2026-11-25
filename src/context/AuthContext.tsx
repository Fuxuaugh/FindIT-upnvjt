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

export type AuthModalMode = "login" | "profile";

export interface AuthContextValue {
  user: User | null;
  token: string | null;
  provider: AuthProviderMode | null;
  loading: boolean;
  dbMode: DbMode;
  demoAuthEnabled: boolean;
  supabaseConfigured: boolean;
  authModalOpen: boolean;
  authModalMode: AuthModalMode;
  openAuthModal: (mode?: AuthModalMode) => void;
  closeAuthModal: () => void;
  loginWithDemo: (role: "MAHASISWA" | "PETUGAS") => Promise<User>;
  loginWithSupabaseEmail: (email: string, password: string) => Promise<User>;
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
  const [authModalOpen, setAuthModalOpen] = useState<boolean>(false);
  const [authModalMode, setAuthModalMode] = useState<AuthModalMode>("login");

  const applySession = useCallback(
    (nextUser: User | null, nextToken: string | null, nextProvider: AuthProviderMode | null) => {
      setUser(nextUser);
      setToken(nextToken);
      setProvider(nextProvider);
      setAuthToken(nextToken);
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

      // 1. Cek sesi Supabase browser bila dikonfigurasi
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
            // Lanjut cek token lokal
          }
        }
      }

      // 2. Cek token demo/sesi tersimpan di sessionStorage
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

  const openAuthModal = useCallback(
    (mode?: AuthModalMode) => {
      setAuthModalMode(mode ?? (user ? "profile" : "login"));
      setAuthModalOpen(true);
    },
    [user],
  );

  const closeAuthModal = useCallback(() => {
    setAuthModalOpen(false);
  }, []);

  const loginWithDemo = useCallback(
    async (role: "MAHASISWA" | "PETUGAS"): Promise<User> => {
      const session = await api.demoLogin(role);
      applySession(session.user, session.token, "demo");
      toast.success(
        COPY.states.toast.demoLoggedIn.title,
        `${session.user.nama} (${role === "PETUGAS" ? "Petugas Kampus" : "Mahasiswa UPNVJT"})`,
      );
      setAuthModalOpen(false);
      return session.user;
    },
    [applySession, toast],
  );

  const loginWithSupabaseEmail = useCallback(
    async (email: string, password: string): Promise<User> => {
      const sb = getSupabaseBrowserClient();
      if (!sb) {
        throw new Error(COPY.portal.auth.supabaseNotConfiguredNote);
      }
      const { data, error } = await sb.auth.signInWithPassword({
        email,
        password,
      });
      if (error || !data.session?.access_token) {
        throw new Error(
          error?.message ?? "Gagal masuk dengan email Supabase. Periksa kredensial Anda.",
        );
      }
      const me = await api.getMe(data.session.access_token);
      applySession(me.user, data.session.access_token, "supabase");
      toast.success("Berhasil masuk", `Selamat datang, ${me.user.nama}.`);
      setAuthModalOpen(false);
      return me.user;
    },
    [applySession, toast],
  );

  const loginWithSupabaseGoogle = useCallback(async () => {
    const sb = getSupabaseBrowserClient();
    if (!sb) {
      throw new Error(COPY.portal.auth.supabaseNotConfiguredNote);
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
      toast.success(
        COPY.states.toast.profileSaved.title,
        COPY.states.toast.profileSaved.description,
      );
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
    setAuthModalOpen(false);
    toast.info(
      COPY.states.toast.loggedOut.title,
      COPY.states.toast.loggedOut.description,
    );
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
      authModalOpen,
      authModalMode,
      openAuthModal,
      closeAuthModal,
      loginWithDemo,
      loginWithSupabaseEmail,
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
      authModalOpen,
      authModalMode,
      openAuthModal,
      closeAuthModal,
      loginWithDemo,
      loginWithSupabaseEmail,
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
