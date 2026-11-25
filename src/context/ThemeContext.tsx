import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";

export type ThemePreset = "upnvjt" | "neutral" | "dark";

export interface ThemePresetMeta {
  id: ThemePreset;
  label: string;
  shortLabel: string;
  description: string;
  swatches: readonly [string, string, string, string];
}

export const THEME_STORAGE_KEY = "findit-upnvjt-theme";

export const THEME_PRESETS: readonly ThemePresetMeta[] = [
  {
    id: "upnvjt",
    label: "UPNVJT Bela Negara",
    shortLabel: "UPNVJT",
    description: "Alabaster mineral, Hijau Zaitun Veteran, dan aksen kuningan kampus.",
    swatches: ["#F4F5F0", "#1E3A28", "#244732", "#B3871E"],
  },
  {
    id: "neutral",
    label: "Akademik Netral",
    shortLabel: "Netral",
    description: "Kanvas terang netral dengan biru arsip akademik dan aksen amber.",
    swatches: ["#F7F7F7", "#1B2430", "#1F3A5F", "#B45309"],
  },
  {
    id: "dark",
    label: "Mode Gelap",
    shortLabel: "Gelap",
    description: "Kontras tinggi obsidian zaitun untuk ruang kelas atau pencahayaan redup.",
    swatches: ["#0E1410", "#161F1A", "#3B7A54", "#D4A73C"],
  },
] as const;

interface ThemeContextValue {
  theme: ThemePreset;
  setTheme: (next: ThemePreset) => void;
  cycleTheme: () => void;
  presetMeta: ThemePresetMeta;
  presets: readonly ThemePresetMeta[];
}

const ThemeContext = createContext<ThemeContextValue | null>(null);

function isValidTheme(value: unknown): value is ThemePreset {
  return value === "upnvjt" || value === "neutral" || value === "dark";
}

function readInitialTheme(): ThemePreset {
  if (typeof window === "undefined") {
    return "upnvjt";
  }

  try {
    const stored = window.localStorage.getItem(THEME_STORAGE_KEY);
    if (isValidTheme(stored)) {
      return stored;
    }
  } catch {
    // Fallback gracefully when localStorage is unavailable (private browsing / sandboxed iframes)
  }

  const domAttr = document.documentElement.getAttribute("data-theme");
  if (isValidTheme(domAttr)) {
    return domAttr;
  }

  return "upnvjt";
}

function applyThemeToDocument(theme: ThemePreset): void {
  if (typeof document === "undefined") return;
  document.documentElement.setAttribute("data-theme", theme);
}

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [theme, setThemeState] = useState<ThemePreset>(() => {
    const initial = readInitialTheme();
    applyThemeToDocument(initial);
    return initial;
  });

  useEffect(() => {
    applyThemeToDocument(theme);
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, theme);
    } catch {
      // Ignore persistence failures
    }
  }, [theme]);

  // Sync changes across tabs
  useEffect(() => {
    if (typeof window === "undefined") return;
    const handleStorage = (event: StorageEvent) => {
      if (event.key === THEME_STORAGE_KEY && isValidTheme(event.newValue)) {
        setThemeState(event.newValue);
      }
    };
    window.addEventListener("storage", handleStorage);
    return () => window.removeEventListener("storage", handleStorage);
  }, []);

  const setTheme = useCallback((next: ThemePreset) => {
    setThemeState(next);
  }, []);

  const cycleTheme = useCallback(() => {
    setThemeState((current) => {
      const idx = THEME_PRESETS.findIndex((p) => p.id === current);
      const nextIdx = (idx + 1) % THEME_PRESETS.length;
      return THEME_PRESETS[nextIdx].id;
    });
  }, []);

  const value = useMemo<ThemeContextValue>(() => {
    const presetMeta =
      THEME_PRESETS.find((preset) => preset.id === theme) ?? THEME_PRESETS[0];
    return {
      theme,
      setTheme,
      cycleTheme,
      presetMeta,
      presets: THEME_PRESETS,
    };
  }, [theme, setTheme, cycleTheme]);

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme(): ThemeContextValue {
  const ctx = useContext(ThemeContext);
  if (!ctx) {
    throw new Error("useTheme harus dipanggil di dalam <ThemeProvider>.");
  }
  return ctx;
}
