import { useState, useEffect, useCallback } from 'react';
import { flushSync } from 'react-dom';

export type ThemePreset =
  | 'aviro'
  | 'emerald'
  | 'blue'
  | 'purple'
  | 'terracotta'
  | 'crimson';

export type ThemeMode = 'light' | 'dark' | 'system';

export interface ThemePresetConfig {
  id: ThemePreset;
  labelBn: string;
  labelEn: string;
  descriptionBn: string;
  primaryColor: string;
  sidebarColor: string;
  tintColor: string;
}

export const THEME_PRESET_STORAGE_KEY = 'shafin_theme_preset_v2';
export const THEME_MODE_STORAGE_KEY = 'shafin_theme_mode';
export const LEGACY_THEME_STORAGE_KEY = 'theme';
export const THEME_CHANGE_EVENT = 'shafin:theme-change';

export const DEFAULT_THEME_PRESET: ThemePreset = 'aviro';
export const DEFAULT_THEME_MODE: ThemeMode = 'light';

export const THEME_PRESETS: Record<ThemePreset, ThemePresetConfig> = {
  aviro: {
    id: 'aviro',
    labelBn: 'ফরেস্ট গোল্ড',
    labelEn: 'Forest & Gold',
    descriptionBn: 'প্রিমিয়াম ফরেস্ট গ্রিন ও সোনালি আভা (ডিফল্ট)',
    primaryColor: '#d5a42c',
    sidebarColor: '#405b53',
    tintColor: '#e1e9e6',
  },
  emerald: {
    id: 'emerald',
    labelBn: 'শাপলা গ্রিন',
    labelEn: 'Emerald Green',
    descriptionBn: 'তাজা শাপলা সবুজ ও গভীর নেভি ব্লু',
    primaryColor: '#00A984',
    sidebarColor: '#172554',
    tintColor: '#e4efec',
  },
  blue: {
    id: 'blue',
    labelBn: 'রয়্যাল ব্লু',
    labelEn: 'Royal Blue',
    descriptionBn: 'ক্লিন প্রফেশনাল রয়্যাল ব্লু থিম',
    primaryColor: '#2563eb',
    sidebarColor: '#1e3a8a',
    tintColor: '#e2e7ee',
  },
  purple: {
    id: 'purple',
    labelBn: 'পার্পল ভায়োলেট',
    labelEn: 'Royal Purple',
    descriptionBn: 'আধুনিক ভায়োলেট ও ডিপ প্লাম শেল',
    primaryColor: '#7c3aed',
    sidebarColor: '#2e1f54',
    tintColor: '#eae6f3',
  },
  terracotta: {
    id: 'terracotta',
    labelBn: 'গ্রাম বাংলা',
    labelEn: 'Gram Bangla Clay',
    descriptionBn: 'পোড়ামাটির উষ্ণ টেরাকোটা ও টিল সবুজ',
    primaryColor: '#c8643f',
    sidebarColor: '#2e5856',
    tintColor: '#e3ebe9',
  },
  crimson: {
    id: 'crimson',
    labelBn: 'রুবি রেড',
    labelEn: 'Ruby Crimson',
    descriptionBn: 'উজ্জ্বল রুবি রেড ও ডিপ বারগ্যান্ডি',
    primaryColor: '#e11d48',
    sidebarColor: '#4c0519',
    tintColor: '#f0e5e8',
  },
};

export const THEME_PRESET_LIST: ThemePresetConfig[] = Object.values(THEME_PRESETS);

// ---------------------------------------------------------------------------
// Color & WCAG 2.1 Contrast Math Helpers
// ---------------------------------------------------------------------------

function clamp(n: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, n));
}

function normalizeHex(hex: string): string {
  const cleaned = String(hex || '').trim().replace(/^#/, '');
  if (cleaned.length === 3) {
    return `#${cleaned[0]}${cleaned[0]}${cleaned[1]}${cleaned[1]}${cleaned[2]}${cleaned[2]}`;
  }
  if (/^[0-9a-fA-F]{6}$/.test(cleaned)) {
    return `#${cleaned.toLowerCase()}`;
  }
  return '#405b53';
}

export function hexToRgb(hex: string): [number, number, number] {
  const h = normalizeHex(hex).slice(1);
  return [
    parseInt(h.slice(0, 2), 16),
    parseInt(h.slice(2, 4), 16),
    parseInt(h.slice(4, 6), 16),
  ];
}

export function rgbToHex(r: number, g: number, b: number): string {
  const toByte = (v: number) => clamp(Math.round(v), 0, 255).toString(16).padStart(2, '0');
  return `#${toByte(r)}${toByte(g)}${toByte(b)}`;
}

export function hexToHsl(hex: string): [number, number, number] {
  const [rRaw, gRaw, bRaw] = hexToRgb(hex);
  const r = rRaw / 255;
  const g = gRaw / 255;
  const b = bRaw / 255;

  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;

  if (max === min) return [0, 0, Math.round(l * 1000) / 10];

  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);

  let h = 0;
  if (max === r) h = (g - b) / d + (g < b ? 6 : 0);
  else if (max === g) h = (b - r) / d + 2;
  else h = (r - g) / d + 4;

  h *= 60;
  return [Math.round(h * 10) / 10, Math.round(s * 1000) / 10, Math.round(l * 1000) / 10];
}

export function hslToHex(h: number, s: number, l: number): string {
  const hNorm = ((h % 360) + 360) % 360;
  const sNorm = clamp(s, 0, 100) / 100;
  const lNorm = clamp(l, 0, 100) / 100;

  const c = (1 - Math.abs(2 * lNorm - 1)) * sNorm;
  const x = c * (1 - Math.abs(((hNorm / 60) % 2) - 1));
  const m = lNorm - c / 2;

  let r = 0;
  let g = 0;
  let b = 0;

  if (hNorm < 60) [r, g, b] = [c, x, 0];
  else if (hNorm < 120) [r, g, b] = [x, c, 0];
  else if (hNorm < 180) [r, g, b] = [0, c, x];
  else if (hNorm < 240) [r, g, b] = [0, x, c];
  else if (hNorm < 300) [r, g, b] = [x, 0, c];
  else [r, g, b] = [c, 0, x];

  return rgbToHex((r + m) * 255, (g + m) * 255, (b + m) * 255);
}

/**
 * Positive amount mixes toward white; negative amount mixes toward black.
 */
export function mixHex(hex: string, amount: number): string {
  const [r, g, b] = hexToRgb(hex);
  const t = clamp(Math.abs(amount), 0, 1);
  const target = amount >= 0 ? 255 : 0;
  return rgbToHex(
    r + (target - r) * t,
    g + (target - g) * t,
    b + (target - b) * t
  );
}

export function relativeLuminance(hex: string): number {
  const [r, g, b] = hexToRgb(hex).map((v) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function contrastRatio(fgHex: string, bgHex: string): number {
  const l1 = relativeLuminance(fgHex);
  const l2 = relativeLuminance(bgHex);
  const lighter = Math.max(l1, l2);
  const darker = Math.min(l1, l2);
  return (lighter + 0.05) / (darker + 0.05);
}

/**
 * Picks dark or light ink guaranteed to satisfy WCAG AA (>= 4.5:1) on bgHex.
 */
export function pickContrastInk(bgHex: string): string {
  const darkInk = '#1a2824';
  const lightInk = '#f6f5ef';
  if (contrastRatio(darkInk, bgHex) >= 4.5) return darkInk;
  if (contrastRatio(lightInk, bgHex) >= 4.5) return lightInk;
  const blackRatio = contrastRatio('#090d0c', bgHex);
  const whiteRatio = contrastRatio('#ffffff', bgHex);
  return blackRatio >= whiteRatio ? '#090d0c' : '#ffffff';
}

/**
 * Iteratively lightens or darkens fgHex until it reaches targetRatio (4.5:1 AA) against bgHex.
 */
export function ensureTextContrast(
  fgHex: string,
  bgHex: string,
  targetRatio = 4.5
): string {
  let current = normalizeHex(fgHex);
  if (contrastRatio(current, bgHex) >= targetRatio) return current;

  const bgLum = relativeLuminance(bgHex);
  const step = bgLum < 0.35 ? 0.06 : -0.06;

  for (let i = 0; i < 14; i++) {
    current = mixHex(current, step);
    if (contrastRatio(current, bgHex) >= targetRatio) {
      return current;
    }
  }
  return bgLum < 0.35 ? '#f1f5f9' : '#0f172a';
}

// ---------------------------------------------------------------------------
// Storage & Effective Mode Helpers
// ---------------------------------------------------------------------------

export function isValidPreset(value: unknown): value is ThemePreset {
  return typeof value === 'string' && Object.prototype.hasOwnProperty.call(THEME_PRESETS, value);
}

export function isValidMode(value: unknown): value is ThemeMode {
  return value === 'light' || value === 'dark' || value === 'system';
}

export function getStoredPreset(): ThemePreset {
  if (typeof window === 'undefined') return DEFAULT_THEME_PRESET;
  try {
    const stored = window.localStorage.getItem(THEME_PRESET_STORAGE_KEY);
    if (isValidPreset(stored)) return stored;
  } catch {
    // Ignore storage errors
  }
  return DEFAULT_THEME_PRESET;
}

export function getStoredMode(): ThemeMode {
  if (typeof window === 'undefined') return DEFAULT_THEME_MODE;
  try {
    const stored = window.localStorage.getItem(THEME_MODE_STORAGE_KEY);
    if (isValidMode(stored)) return stored;
    // Smooth migration from legacy `localStorage['theme']`
    const legacy = window.localStorage.getItem(LEGACY_THEME_STORAGE_KEY);
    if (legacy === 'dark') return 'dark';
  } catch {
    // Ignore storage errors
  }
  return DEFAULT_THEME_MODE;
}

export function resolveEffectiveTheme(mode: ThemeMode): 'light' | 'dark' {
  if (mode === 'dark') return 'dark';
  if (mode === 'light') return 'light';
  if (typeof window !== 'undefined' && typeof window.matchMedia === 'function') {
    return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  }
  return 'light';
}

// ---------------------------------------------------------------------------
// Semantic CSS Token Synthesis & DOM Application
// ---------------------------------------------------------------------------

export interface SynthesizedThemeTokens {
  bg: string;
  surface: string;
  surface2: string;
  field: string;
  fieldHi: string;
  ink: string;
  ink2: string;
  muted: string;
  line: string;
  line2: string;
  side: string;
  side2: string;
  sideInk: string;
  deep: string;
  deep2: string;
  deepInk: string;
  accent: string;
  accentHi: string;
  accentInk: string;
  accentTint: string;
  accentText: string;
}

export function synthesizeThemeTokens(
  preset: ThemePreset,
  effectiveMode: 'light' | 'dark'
): SynthesizedThemeTokens {
  const cfg = THEME_PRESETS[preset] || THEME_PRESETS[DEFAULT_THEME_PRESET];
  const [hue, rawSat] = hexToHsl(cfg.tintColor);
  const s = Math.min(14, rawSat);
  const isDark = effectiveMode === 'dark';

  const bg = isDark
    ? hslToHex(hue, Math.min(16, s * 1.2), 7)
    : hslToHex(hue, s, 91.5);
  const surface = isDark
    ? hslToHex(hue, Math.min(14, s * 1.1), 11.5)
    : hslToHex(hue, s * 0.55, 98.8);
  const surface2 = isDark
    ? hslToHex(hue, Math.min(14, s * 1.1), 15)
    : hslToHex(hue, s * 0.75, 95.5);
  const field = isDark
    ? hslToHex(hue, s, 18)
    : hslToHex(hue, s * 0.85, 92.5);
  const fieldHi = isDark
    ? hslToHex(hue, s, 22)
    : hslToHex(hue, s, 88.5);

  const ink = isDark
    ? hslToHex(hue, Math.min(10, s), 93)
    : hslToHex(hue, Math.min(26, s * 1.9), 15);
  const ink2 = isDark
    ? hslToHex(hue, Math.min(10, s), 83)
    : hslToHex(hue, Math.min(18, s * 1.3), 27);
  const muted = isDark
    ? hslToHex(hue, Math.min(10, s), 67)
    : hslToHex(hue, Math.min(12, s), 40);

  const [ir, ig, ib] = hexToRgb(ink);
  const line = `rgba(${ir}, ${ig}, ${ib}, 0.09)`;
  const line2 = `rgba(${ir}, ${ig}, ${ib}, ${isDark ? 0.18 : 0.17})`;

  const side = isDark ? mixHex(cfg.sidebarColor, -0.52) : cfg.sidebarColor;
  const side2 = mixHex(side, -0.1);
  const sideInk = '#f4f1e6';

  const deep = isDark ? mixHex(cfg.sidebarColor, -0.44) : cfg.sidebarColor;
  const deep2 = mixHex(deep, 0.12);
  const deepInk = pickContrastInk(deep);

  let accent = isDark ? mixHex(cfg.primaryColor, 0.08) : cfg.primaryColor;
  // Safeguard mid-luminance saturated hues (e.g. crimson in dark mode) so solid accent buttons always meet WCAG AA (>= 4.5:1)
  if (contrastRatio(pickContrastInk(accent), accent) < 4.5) {
    const whiteScore = contrastRatio('#ffffff', accent);
    const blackScore = contrastRatio('#090d0c', accent);
    const nudge = whiteScore >= blackScore ? -0.04 : 0.06;
    for (let i = 0; i < 6 && contrastRatio(pickContrastInk(accent), accent) < 4.5; i++) {
      accent = mixHex(accent, nudge);
    }
  }
  const accentLum = relativeLuminance(accent);
  const accentHi = mixHex(accent, accentLum > 0.4 ? 0.12 : -0.1);
  const accentInk = pickContrastInk(accent);
  const accentTint = `${normalizeHex(accent)}24`;
  const accentText = ensureTextContrast(cfg.primaryColor, surface, 4.5);

  return {
    bg,
    surface,
    surface2,
    field,
    fieldHi,
    ink,
    ink2,
    muted,
    line,
    line2,
    side,
    side2,
    sideInk,
    deep,
    deep2,
    deepInk,
    accent,
    accentHi,
    accentInk,
    accentTint,
    accentText,
  };
}

export function applyThemeToDocument(
  preset: ThemePreset,
  mode: ThemeMode
): 'light' | 'dark' {
  const effective = resolveEffectiveTheme(mode);
  if (typeof document === 'undefined') return effective;

  const root = document.documentElement;
  const tokens = synthesizeThemeTokens(preset, effective);

  root.setAttribute('data-preset', preset);
  root.setAttribute('data-theme', effective);
  if (effective === 'dark') {
    root.classList.add('dark');
  } else {
    root.classList.remove('dark');
  }
  root.style.colorScheme = effective;

  root.style.setProperty('--theme-bg', tokens.bg);
  root.style.setProperty('--theme-surface', tokens.surface);
  root.style.setProperty('--theme-surface-2', tokens.surface2);
  root.style.setProperty('--theme-field', tokens.field);
  root.style.setProperty('--theme-field-hi', tokens.fieldHi);
  root.style.setProperty('--theme-ink', tokens.ink);
  root.style.setProperty('--theme-ink-2', tokens.ink2);
  root.style.setProperty('--theme-muted', tokens.muted);
  root.style.setProperty('--theme-line', tokens.line);
  root.style.setProperty('--theme-line-2', tokens.line2);
  root.style.setProperty('--theme-side', tokens.side);
  root.style.setProperty('--theme-sidebar-bg', tokens.side);
  root.style.setProperty('--theme-side-2', tokens.side2);
  root.style.setProperty('--theme-side-ink', tokens.sideInk);
  root.style.setProperty('--theme-deep', tokens.deep);
  root.style.setProperty('--theme-deep-2', tokens.deep2);
  root.style.setProperty('--theme-deep-ink', tokens.deepInk);
  root.style.setProperty('--theme-accent', tokens.accent);
  root.style.setProperty('--theme-primary', tokens.accent);
  root.style.setProperty('--theme-accent-hi', tokens.accentHi);
  root.style.setProperty('--theme-primary-hover', tokens.accentHi);
  root.style.setProperty('--theme-accent-ink', tokens.accentInk);
  root.style.setProperty('--theme-accent-tint', tokens.accentTint);
  root.style.setProperty('--theme-primary-soft', tokens.accentTint);
  root.style.setProperty('--theme-accent-text', tokens.accentText);

  // Sync mobile browser / PWA theme-color bar
  const metaTheme = document.querySelector('meta[name="theme-color"]');
  if (metaTheme) {
    metaTheme.setAttribute('content', effective === 'dark' ? tokens.surface : tokens.side);
  }

  return effective;
}

// ---------------------------------------------------------------------------
// Circular Radial View Transition Helper (450ms ripple from clicked button)
// ---------------------------------------------------------------------------

export function runThemeViewTransition(
  updateFn: () => void,
  anchorEl?: HTMLElement | null
): void {
  if (typeof document === 'undefined' || typeof window === 'undefined') {
    updateFn();
    return;
  }

  const prefersReduced =
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const docWithTransition = document as Document & {
    startViewTransition?: (cb: () => void) => { ready: Promise<void> };
  };

  if (prefersReduced || typeof docWithTransition.startViewTransition !== 'function') {
    updateFn();
    return;
  }

  let originX = window.innerWidth - 48;
  let originY = 32;
  if (anchorEl && typeof anchorEl.getBoundingClientRect === 'function') {
    const rect = anchorEl.getBoundingClientRect();
    if (rect.width > 0 || rect.height > 0) {
      originX = rect.left + rect.width / 2;
      originY = rect.top + rect.height / 2;
    }
  }

  const maxX = Math.max(originX, window.innerWidth - originX);
  const maxY = Math.max(originY, window.innerHeight - originY);
  const endRadius = Math.hypot(maxX, maxY);

  try {
    const transition = docWithTransition.startViewTransition(() => {
      flushSync(() => {
        updateFn();
      });
    });

    transition.ready
      .then(() => {
        document.documentElement.animate(
          {
            clipPath: [
              `circle(0px at ${originX}px ${originY}px)`,
              `circle(${endRadius}px at ${originX}px ${originY}px)`,
            ],
          },
          {
            duration: 450,
            easing: 'cubic-bezier(0.65, 0, 0.35, 1)',
            pseudoElement: '::view-transition-new(root)',
          }
        );
      })
      .catch(() => {
        // Ignore animation cancellation
      });
  } catch {
    updateFn();
  }
}

// ---------------------------------------------------------------------------
// React Hook: useAppTheme (Cross-component synchronized via CustomEvent)
// ---------------------------------------------------------------------------

function persistAndBroadcast(preset: ThemePreset, mode: ThemeMode) {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(THEME_PRESET_STORAGE_KEY, preset);
    window.localStorage.setItem(THEME_MODE_STORAGE_KEY, mode);
    const effective = resolveEffectiveTheme(mode);
    window.localStorage.setItem(LEGACY_THEME_STORAGE_KEY, effective);
  } catch {
    // Ignore storage quota / private mode issues
  }
  window.dispatchEvent(
    new CustomEvent(THEME_CHANGE_EVENT, {
      detail: { preset, mode },
    })
  );
}

export function useAppTheme() {
  const [preset, setPresetState] = useState<ThemePreset>(() => getStoredPreset());
  const [mode, setModeState] = useState<ThemeMode>(() => getStoredMode());
  const [effectiveMode, setEffectiveMode] = useState<'light' | 'dark'>(() =>
    resolveEffectiveTheme(getStoredMode())
  );

  // Apply tokens on mount and whenever preset/mode change
  useEffect(() => {
    const effective = applyThemeToDocument(preset, mode);
    setEffectiveMode(effective);
  }, [preset, mode]);

  // Listen for OS system theme changes when mode === 'system'
  useEffect(() => {
    if (mode !== 'system' || typeof window === 'undefined' || !window.matchMedia) return;
    const mql = window.matchMedia('(prefers-color-scheme: dark)');
    const handleMediaChange = () => {
      const effective = applyThemeToDocument(preset, 'system');
      setEffectiveMode(effective);
    };
    if (typeof mql.addEventListener === 'function') {
      mql.addEventListener('change', handleMediaChange);
      return () => mql.removeEventListener('change', handleMediaChange);
    }
    mql.addListener(handleMediaChange);
    return () => mql.removeListener(handleMediaChange);
  }, [mode, preset]);

  // Synchronize across all mounted hook instances (Header, Popover, Appearance Studio, JobContext)
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const handleSync = (event: Event) => {
      const detail = (event as CustomEvent<{ preset?: ThemePreset; mode?: ThemeMode }>).detail;
      if (!detail) return;
      if (isValidPreset(detail.preset)) setPresetState(detail.preset);
      if (isValidMode(detail.mode)) {
        setModeState(detail.mode);
        setEffectiveMode(resolveEffectiveTheme(detail.mode));
      }
    };
    window.addEventListener(THEME_CHANGE_EVENT, handleSync);
    return () => window.removeEventListener(THEME_CHANGE_EVENT, handleSync);
  }, []);

  const setPreset = useCallback(
    (nextPreset: ThemePreset, anchorEl?: HTMLElement | null) => {
      if (!isValidPreset(nextPreset)) return;
      runThemeViewTransition(() => {
        const eff = applyThemeToDocument(nextPreset, mode);
        setPresetState(nextPreset);
        setEffectiveMode(eff);
        persistAndBroadcast(nextPreset, mode);
      }, anchorEl);
    },
    [mode]
  );

  const setMode = useCallback(
    (nextMode: ThemeMode, anchorEl?: HTMLElement | null) => {
      if (!isValidMode(nextMode)) return;
      runThemeViewTransition(() => {
        const eff = applyThemeToDocument(preset, nextMode);
        setModeState(nextMode);
        setEffectiveMode(eff);
        persistAndBroadcast(preset, nextMode);
      }, anchorEl);
    },
    [preset]
  );

  const toggleDarkMode = useCallback(
    (anchorEl?: HTMLElement | null) => {
      const nextMode: ThemeMode = effectiveMode === 'dark' ? 'light' : 'dark';
      setMode(nextMode, anchorEl);
    },
    [effectiveMode, setMode]
  );

  const resetTheme = useCallback((anchorEl?: HTMLElement | null) => {
    runThemeViewTransition(() => {
      const eff = applyThemeToDocument(DEFAULT_THEME_PRESET, DEFAULT_THEME_MODE);
      setPresetState(DEFAULT_THEME_PRESET);
      setModeState(DEFAULT_THEME_MODE);
      setEffectiveMode(eff);
      persistAndBroadcast(DEFAULT_THEME_PRESET, DEFAULT_THEME_MODE);
    }, anchorEl);
  }, []);

  return {
    preset,
    presetConfig: THEME_PRESETS[preset],
    mode,
    effectiveMode,
    isEffectiveDark: effectiveMode === 'dark',
    setPreset,
    setMode,
    toggleDarkMode,
    resetTheme,
  };
}
