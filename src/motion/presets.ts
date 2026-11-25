import { useEffect, useState } from "react";
import type { Transition, Variants } from "motion/react";

/* ==========================================================================
 * FindIt UPNVJT — Konstanta & Helper Motion Terpusat
 * ==========================================================================
 * Kurva deselerasi alami tanpa bounce refleks, durasi berlapis sesuai fungsi,
 * exit selalu lebih cepat dari entrance, dan stagger daftar dibatasi <= 0.28s.
 * ========================================================================== */

/** Kurva deselerasi utama untuk arrival yang tenang dan terarah */
export const EASE_DECEL = [0.16, 1, 0.3, 1] as const;

/** Kurva percepatan ringan untuk exit yang lebih singkat dari entrance */
export const EASE_EXIT = [0.4, 0, 1, 1] as const;

/** Easing ekuivalen untuk GSAP timeline & ScrollTrigger */
export const GSAP_EASE_DECEL = "expo.out";
export const GSAP_EASE_OPERATE = "power3.out";

/** Durasi (dalam detik) berdasarkan skala interaksi */
export const DURATION_FEEDBACK = 0.14;
export const DURATION_OPERATE = 0.22;
export const DURATION_VIEW = 0.38;
export const DURATION_FOCAL = 0.65;

/** Durasi exit (selalu lebih cepat dari entrance) */
export const DURATION_EXIT_FEEDBACK = 0.1;
export const DURATION_EXIT_OPERATE = 0.15;
export const DURATION_EXIT_VIEW = 0.24;

/** Batas maksimum akumulasi delay stagger daftar (detik) */
export const STAGGER_CAP_SECONDS = 0.28;

export const TRANSITION_FEEDBACK: Transition = {
  duration: DURATION_FEEDBACK,
  ease: EASE_DECEL,
};

export const TRANSITION_OPERATE: Transition = {
  duration: DURATION_OPERATE,
  ease: EASE_DECEL,
};

export const TRANSITION_VIEW: Transition = {
  duration: DURATION_VIEW,
  ease: EASE_DECEL,
};

export const TRANSITION_FOCAL: Transition = {
  duration: DURATION_FOCAL,
  ease: EASE_DECEL,
};

/** Shared-element transition untuk tab, filter tersegmentasi, dan sidebar aktif */
export const TRANSITION_SHARED_LAYOUT: Transition = {
  type: "tween",
  duration: DURATION_OPERATE,
  ease: EASE_DECEL,
};

/**
 * Menghitung delay stagger per item daftar dengan batas atas total <= 0.28s
 * sehingga daftar panjang tidak pernah membuat pengguna menunggu.
 */
export function getStaggerDelay(
  index: number,
  totalCount: number,
  baseStep = 0.04,
  cap = STAGGER_CAP_SECONDS,
): number {
  if (index <= 0 || totalCount <= 1) return 0;
  const maxStep = cap / Math.max(1, totalCount - 1);
  const step = Math.min(baseStep, maxStep);
  return Number(Math.min(index * step, cap).toFixed(4));
}

/**
 * Membuat variants `motion/react` untuk daftar ter-stagger dengan batas total <= 0.28s.
 * Saat reducedMotion aktif, pergeseran spasial dihapus sambil menjaga transisi opacity.
 */
export function createStaggerItemVariants(
  index: number,
  totalCount: number,
  reducedMotion = false,
): Variants {
  const delay = reducedMotion ? 0 : getStaggerDelay(index, totalCount);
  return {
    initial: {
      opacity: 0,
      y: reducedMotion ? 0 : 8,
    },
    animate: {
      opacity: 1,
      y: 0,
      transition: {
        duration: reducedMotion ? DURATION_FEEDBACK : DURATION_OPERATE,
        delay,
        ease: EASE_DECEL,
      },
    },
    exit: {
      opacity: 0,
      y: reducedMotion ? 0 : -4,
      transition: {
        duration: DURATION_EXIT_OPERATE,
        ease: EASE_EXIT,
      },
    },
  };
}

/** Variants panel/overlay yang konsisten (exit lebih cepat dari entrance) */
export function createOverlayVariants(reducedMotion = false): Variants {
  return {
    initial: { opacity: 0, y: reducedMotion ? 0 : 10 },
    animate: {
      opacity: 1,
      y: 0,
      transition: {
        duration: reducedMotion ? DURATION_FEEDBACK : DURATION_VIEW,
        ease: EASE_DECEL,
      },
    },
    exit: {
      opacity: 0,
      y: reducedMotion ? 0 : 6,
      transition: {
        duration: reducedMotion ? DURATION_EXIT_FEEDBACK : DURATION_EXIT_VIEW,
        ease: EASE_EXIT,
      },
    },
  };
}

/** Deteksi sinkron `prefers-reduced-motion: reduce` (aman di lingkungan non-DOM) */
export function prefersReducedMotion(): boolean {
  if (typeof window === "undefined" || typeof window.matchMedia !== "function") {
    return false;
  }
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

/** Berlangganan perubahan preferensi `prefers-reduced-motion` secara reaktif */
export function subscribeReducedMotion(
  onChange: (reduced: boolean) => void,
): () => void {
  if (typeof window === "undefined" || typeof window.matchMedia !== "function") {
    return () => {};
  }
  const mediaQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
  const listener = (event: MediaQueryListEvent) => onChange(event.matches);

  if (typeof mediaQuery.addEventListener === "function") {
    mediaQuery.addEventListener("change", listener);
    return () => mediaQuery.removeEventListener("change", listener);
  }

  mediaQuery.addListener(listener);
  return () => mediaQuery.removeListener(listener);
}

/** React hook untuk memantau `prefers-reduced-motion: reduce` secara langsung */
export function usePrefersReducedMotion(): boolean {
  const [reduced, setReduced] = useState<boolean>(() => prefersReducedMotion());

  useEffect(() => {
    setReduced(prefersReducedMotion());
    return subscribeReducedMotion(setReduced);
  }, []);

  return reduced;
}
