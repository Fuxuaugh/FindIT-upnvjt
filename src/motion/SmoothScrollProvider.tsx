import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import Lenis from "lenis";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { MotionConfig } from "motion/react";
import { usePrefersReducedMotion } from "./presets";

if (typeof window !== "undefined") {
  gsap.registerPlugin(ScrollTrigger);
}

export interface SmoothScrollOptions {
  offset?: number;
  immediate?: boolean;
  duration?: number;
}

export interface SmoothScrollContextValue {
  /** Instance Lenis aktif, atau null saat reduced-motion / SSR */
  lenis: Lenis | null;
  /** True apabila smooth scroll Lenis sedang aktif dan tidak dijeda */
  isEnabled: boolean;
  /** Preferensi pengguna terhadap reduced motion */
  isReducedMotion: boolean;
  /** Gulir ke posisi piksel, selector CSS, atau elemen DOM secara konsisten */
  scrollTo: (
    target: string | number | HTMLElement,
    options?: SmoothScrollOptions,
  ) => void;
  /** Jeda scroll dokumen (aman untuk modal/drawer bersarang dengan counter kunci) */
  stop: () => void;
  /** Lanjutkan scroll dokumen setelah modal/drawer ditutup */
  start: () => void;
  /** Sinkronkan ulang pengukuran GSAP ScrollTrigger setelah perubahan layout */
  refreshScrollTrigger: () => void;
}

const SmoothScrollContext = createContext<SmoothScrollContextValue | null>(null);

export function SmoothScrollProvider({ children }: { children: ReactNode }) {
  const isReducedMotion = usePrefersReducedMotion();
  const lenisRef = useRef<Lenis | null>(null);
  const lockCountRef = useRef<number>(0);
  const [lenisState, setLenisState] = useState<Lenis | null>(null);
  const [isPaused, setIsPaused] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined") return;

    // Otomatis nonaktifkan inersia Lenis saat prefers-reduced-motion: reduce aktif
    if (isReducedMotion) {
      if (lenisRef.current) {
        lenisRef.current.destroy();
        lenisRef.current = null;
        setLenisState(null);
      }
      ScrollTrigger.refresh();
      return;
    }

    const lenis = new Lenis({
      duration: 1.05,
      easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
      orientation: "vertical",
      gestureOrientation: "vertical",
      smoothWheel: true,
      wheelMultiplier: 1,
      touchMultiplier: 1.4,
      autoRaf: false,
    });

    lenisRef.current = lenis;
    setLenisState(lenis);

    if (lockCountRef.current > 0) {
      lenis.stop();
    }

    const handleScroll = () => {
      ScrollTrigger.update();
    };
    lenis.on("scroll", handleScroll);

    const handleTick = (time: number) => {
      lenis.raf(time * 1000);
    };
    gsap.ticker.add(handleTick);
    gsap.ticker.lagSmoothing(0);

    ScrollTrigger.refresh();

    return () => {
      gsap.ticker.remove(handleTick);
      lenis.off("scroll", handleScroll);
      lenis.destroy();
      lenisRef.current = null;
      setLenisState(null);
      ScrollTrigger.refresh();
    };
  }, [isReducedMotion]);

  const stop = useCallback(() => {
    lockCountRef.current += 1;
    if (lockCountRef.current === 1) {
      setIsPaused(true);
      lenisRef.current?.stop();
      if (typeof document !== "undefined") {
        document.documentElement.classList.add("lenis-stopped");
      }
    }
  }, []);

  const start = useCallback(() => {
    lockCountRef.current = Math.max(0, lockCountRef.current - 1);
    if (lockCountRef.current === 0) {
      setIsPaused(false);
      lenisRef.current?.start();
      if (typeof document !== "undefined") {
        document.documentElement.classList.remove("lenis-stopped");
      }
    }
  }, []);

  const scrollTo = useCallback(
    (target: string | number | HTMLElement, options?: SmoothScrollOptions) => {
      if (typeof window === "undefined") return;

      const offset = options?.offset ?? 0;
      const immediate = options?.immediate ?? isReducedMotion;
      const instance = lenisRef.current;

      if (instance && !isReducedMotion) {
        instance.scrollTo(target, {
          offset,
          immediate,
          duration: options?.duration,
        });
        return;
      }

      // Fallback native untuk mode prefers-reduced-motion
      if (typeof target === "number") {
        window.scrollTo({ top: target + offset, behavior: "auto" });
        return;
      }

      const element =
        typeof target === "string" ? document.querySelector(target) : target;

      if (element instanceof HTMLElement) {
        const top =
          element.getBoundingClientRect().top + window.scrollY + offset;
        window.scrollTo({ top, behavior: "auto" });
      }
    },
    [isReducedMotion],
  );

  const refreshScrollTrigger = useCallback(() => {
    if (typeof window !== "undefined") {
      ScrollTrigger.refresh();
    }
  }, []);

  const value = useMemo<SmoothScrollContextValue>(
    () => ({
      lenis: lenisState,
      isEnabled: !isReducedMotion && !isPaused && lenisState !== null,
      isReducedMotion,
      scrollTo,
      stop,
      start,
      refreshScrollTrigger,
    }),
    [
      lenisState,
      isReducedMotion,
      isPaused,
      scrollTo,
      stop,
      start,
      refreshScrollTrigger,
    ],
  );

  return (
    <MotionConfig reducedMotion="user">
      <SmoothScrollContext.Provider value={value}>
        {children}
      </SmoothScrollContext.Provider>
    </MotionConfig>
  );
}

const FALLBACK_CONTEXT: SmoothScrollContextValue = {
  lenis: null,
  isEnabled: false,
  isReducedMotion: false,
  scrollTo: (target, options) => {
    if (typeof window === "undefined") return;
    const offset = options?.offset ?? 0;
    if (typeof target === "number") {
      window.scrollTo({ top: target + offset, behavior: "auto" });
      return;
    }
    const element =
      typeof target === "string" ? document.querySelector(target) : target;
    if (element instanceof HTMLElement) {
      const top = element.getBoundingClientRect().top + window.scrollY + offset;
      window.scrollTo({ top, behavior: "auto" });
    }
  },
  stop: () => {},
  start: () => {},
  refreshScrollTrigger: () => {},
};

export function useSmoothScroll(): SmoothScrollContextValue {
  const ctx = useContext(SmoothScrollContext);
  return ctx ?? FALLBACK_CONTEXT;
}
