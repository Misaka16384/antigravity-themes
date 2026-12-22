/**
 * Pure isomorphic Agy Orbital Theme Studio math, presets, JSONC parser,
 * theme patching, and real-time WCAG 2.1 contrast calculation.
 * Zero Node-only imports so both main.mjs and app.js share the exact logic!
 */

export const BASE_COLORS = {
  background: '#0f131c',
  foreground: '#eaf0fc',
  sidebarRgb: '#0f131c',
  sidebarStrongRgb: '#0c1018',
  cardRgb: '#15223d',
  cardStrongRgb: '#0e1422'
};

export const ACCENT_PRESETS = {
  default: {
    id: 'default',
    swatch: '#6cc8ff',
    swatch2: '#baa0ff',
    seeds: {
      primary: '#6cc8ff',
      primaryForeground: '#06111e',
      codeForeground: '#a8ddff',
      homeGlow: '#7cd4ff42',
      border: '#a8d8ff38',
      cardBorder: '#dff4ffa8',
      link: '#7fd4ff',
      borderStrong: '#b8deff61',
      cardBorderStrong: '#e0f4ff99'
    }
  },
  nebula: {
    id: 'nebula',
    swatch: '#baa0ff',
    swatch2: '#6cc8ff',
    seeds: {
      primary: '#baa0ff',
      primaryForeground: '#0d081e',
      codeForeground: '#d5c4ff',
      homeGlow: '#baa0ff42',
      border: '#c4b0ff3d',
      cardBorder: '#e8ddffa8',
      link: '#cbb5ff',
      borderStrong: '#d0bfff66',
      cardBorderStrong: '#eee5ff99'
    }
  },
  solar: {
    id: 'solar',
    swatch: '#ffd089',
    swatch2: '#ff96b4',
    seeds: {
      primary: '#ffd089',
      primaryForeground: '#1a1104',
      codeForeground: '#ffe1b0',
      homeGlow: '#ffd08940',
      border: '#ffd6993d',
      cardBorder: '#ffecd1a8',
      link: '#ffd99e',
      borderStrong: '#ffdfad66',
      cardBorderStrong: '#fff2dba0'
    }
  },
  emerald: {
    id: 'emerald',
    swatch: '#5ee6b8',
    swatch2: '#6cc8ff',
    seeds: {
      primary: '#5ee6b8',
      primaryForeground: '#041a13',
      codeForeground: '#9bf2d4',
      homeGlow: '#5ee6b840',
      border: '#80ecc73d',
      cardBorder: '#ccf9e9a8',
      link: '#7eedc8',
      borderStrong: '#99f2d466',
      cardBorderStrong: '#dcfbf099'
    }
  }
};

export const SLIDER_LIMITS = {
  normalCardOpacity: { min: 20, max: 80, step: 1, fallback: 48 },
  strongCardOpacity: { min: 60, max: 95, step: 1, fallback: 82 },
  sidebarOpacity: { min: 65, max: 98, step: 1, fallback: 85 },
  homeWallpaperOpacity: { min: 0.30, max: 1.00, step: 0.02, fallback: 1.00 },
  chatWallpaperOpacity: { min: 0.30, max: 1.00, step: 0.02, fallback: 1.00 }
};

export function clamp(val, min, max, fallback) {
  const n = Number(val);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, n));
}

/**
 * String-safe JSONC comment & trailing comma stripper.
 */
export function stripJsonc(text) {
  let out = '';
  let i = 0;
  let inString = false;
  let escaped = false;
  while (i < text.length) {
    const ch = text[i];
    const next = text[i + 1];
    if (inString) {
      out += ch;
      if (escaped) {
        escaped = false;
      } else if (ch === '\\') {
        escaped = true;
      } else if (ch === '"') {
        inString = false;
      }
      i++;
      continue;
    }
    if (ch === '"') {
      inString = true;
      out += ch;
      i++;
      continue;
    }
    if (ch === '/' && next === '/') {
      i += 2;
      while (i < text.length && text[i] !== '\n') i++;
      continue;
    }
    if (ch === '/' && next === '*') {
      i += 2;
      while (i < text.length && !(text[i] === '*' && text[i + 1] === '/')) i++;
      i += 2;
      continue;
    }
    out += ch;
    i++;
  }
  return out.replace(/,\s*([}\]])/g, '$1');
}

export function parseJsonc(text) {
  return JSON.parse(stripJsonc(String(text || '{}')));
}

export function parseHexColor(hex) {
  const s = String(hex || '').trim().replace(/^#/, '');
  if (s.length === 6) {
    return {
      r: parseInt(s.slice(0, 2), 16),
      g: parseInt(s.slice(2, 4), 16),
      b: parseInt(s.slice(4, 6), 16),
      a: 1
    };
  }
  if (s.length === 8) {
    return {
      r: parseInt(s.slice(0, 2), 16),
      g: parseInt(s.slice(2, 4), 16),
      b: parseInt(s.slice(4, 6), 16),
      a: parseInt(s.slice(6, 8), 16) / 255
    };
  }
  return { r: 15, g: 19, b: 28, a: 1 };
}

export function rgbWithAlphaPct(hex6, pct) {
  const base = String(hex6 || '#15223d').trim().slice(0, 7);
  const clamped = Math.round(clamp(pct, 0, 100, 50));
  const alphaByte = Math.round((clamped / 100) * 255);
  return base + alphaByte.toString(16).padStart(2, '0');
}

export function hexAlphaPct(hex8, fallbackPct) {
  const s = String(hex8 || '').trim().replace(/^#/, '');
  if (s.length !== 8) return fallbackPct;
  const byte = parseInt(s.slice(6, 8), 16);
  if (!Number.isFinite(byte)) return fallbackPct;
  return Math.round((byte / 255) * 100);
}

export function compositeOver(fgHex, bgHex) {
  const fg = parseHexColor(fgHex);
  const bg = parseHexColor(bgHex);
  const a = fg.a;
  return {
    r: Math.round(fg.r * a + bg.r * (1 - a)),
    g: Math.round(fg.g * a + bg.g * (1 - a)),
    b: Math.round(fg.b * a + bg.b * (1 - a)),
    a: 1
  };
}

function srgbLinear(c255) {
  const c = c255 / 255;
  return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
}

export function relativeLuminance({ r, g, b }) {
  return 0.2126 * srgbLinear(r) + 0.7152 * srgbLinear(g) + 0.0722 * srgbLinear(b);
}

export function contrastRatio(colorA, colorB) {
  const a = typeof colorA === 'string' ? parseHexColor(colorA) : colorA;
  const b = typeof colorB === 'string' ? parseHexColor(colorB) : colorB;
  const l1 = relativeLuminance(a);
  const l2 = relativeLuminance(b);
  const hi = Math.max(l1, l2);
  const lo = Math.min(l1, l2);
  return (hi + 0.05) / (lo + 0.05);
}

export function wcagGrade(ratio) {
  if (ratio >= 7.0) return 'AAA';
  if (ratio >= 4.5) return 'AA';
  if (ratio >= 3.0) return 'AA+';
  return 'LOW';
}

export function detectPresetId(seeds = {}) {
  const primary = String(seeds.primary || '').toLowerCase();
  for (const preset of Object.values(ACCENT_PRESETS)) {
    if (preset.seeds.primary.toLowerCase() === primary) return preset.id;
  }
  return 'default';
}

export function extractThemeControls(themeJson) {
  const seeds = themeJson?.seeds || {};
  const wp = themeJson?.wallpapers || {};
  return {
    normalCardOpacity: clamp(
      hexAlphaPct(seeds.card, SLIDER_LIMITS.normalCardOpacity.fallback),
      SLIDER_LIMITS.normalCardOpacity.min,
      SLIDER_LIMITS.normalCardOpacity.max,
      SLIDER_LIMITS.normalCardOpacity.fallback
    ),
    strongCardOpacity: clamp(
      hexAlphaPct(seeds.cardStrong, SLIDER_LIMITS.strongCardOpacity.fallback),
      SLIDER_LIMITS.strongCardOpacity.min,
      SLIDER_LIMITS.strongCardOpacity.max,
      SLIDER_LIMITS.strongCardOpacity.fallback
    ),
    sidebarOpacity: clamp(
      hexAlphaPct(seeds.sidebar, SLIDER_LIMITS.sidebarOpacity.fallback),
      SLIDER_LIMITS.sidebarOpacity.min,
      SLIDER_LIMITS.sidebarOpacity.max,
      SLIDER_LIMITS.sidebarOpacity.fallback
    ),
    homeWallpaperOpacity: Number(clamp(
      wp?.home?.opacity ?? SLIDER_LIMITS.homeWallpaperOpacity.fallback,
      SLIDER_LIMITS.homeWallpaperOpacity.min,
      SLIDER_LIMITS.homeWallpaperOpacity.max,
      SLIDER_LIMITS.homeWallpaperOpacity.fallback
    ).toFixed(2)),
    chatWallpaperOpacity: Number(clamp(
      wp?.chat?.opacity ?? SLIDER_LIMITS.chatWallpaperOpacity.fallback,
      SLIDER_LIMITS.chatWallpaperOpacity.min,
      SLIDER_LIMITS.chatWallpaperOpacity.max,
      SLIDER_LIMITS.chatWallpaperOpacity.fallback
    ).toFixed(2)),
    accentPreset: detectPresetId(seeds)
  };
}

export function computeWcagMetrics(controls) {
  const preset = ACCENT_PRESETS[controls.accentPreset] || ACCENT_PRESETS.default;
  const normalCardHex = rgbWithAlphaPct(BASE_COLORS.cardRgb, controls.normalCardOpacity);
  const strongCardHex = rgbWithAlphaPct(BASE_COLORS.cardStrongRgb, controls.strongCardOpacity);
  const normalSurface = compositeOver(normalCardHex, BASE_COLORS.background);
  const strongSurface = compositeOver(strongCardHex, BASE_COLORS.background);

  const textNormal = contrastRatio(BASE_COLORS.foreground, normalSurface);
  const accentNormal = contrastRatio(preset.seeds.primary, normalSurface);
  const btnText = contrastRatio(preset.seeds.primaryForeground, preset.seeds.primary);
  const textStrong = contrastRatio(BASE_COLORS.foreground, strongSurface);

  return {
    textNormal: { ratio: Number(textNormal.toFixed(2)), grade: wcagGrade(textNormal) },
    accentNormal: { ratio: Number(accentNormal.toFixed(2)), grade: wcagGrade(accentNormal) },
    btnText: { ratio: Number(btnText.toFixed(2)), grade: wcagGrade(btnText) },
    textStrong: { ratio: Number(textStrong.toFixed(2)), grade: wcagGrade(textStrong) }
  };
}

export function applyControlsToTheme(baseTheme, rawControls) {
  const next = JSON.parse(JSON.stringify(baseTheme || {}));
  next.seeds = next.seeds || {};
  next.wallpapers = next.wallpapers || {};

  const normalCardOpacity = Math.round(clamp(
    rawControls?.normalCardOpacity,
    SLIDER_LIMITS.normalCardOpacity.min,
    SLIDER_LIMITS.normalCardOpacity.max,
    SLIDER_LIMITS.normalCardOpacity.fallback
  ));
  const strongCardOpacity = Math.round(clamp(
    rawControls?.strongCardOpacity,
    SLIDER_LIMITS.strongCardOpacity.min,
    SLIDER_LIMITS.strongCardOpacity.max,
    SLIDER_LIMITS.strongCardOpacity.fallback
  ));
  const sidebarOpacity = Math.round(clamp(
    rawControls?.sidebarOpacity,
    SLIDER_LIMITS.sidebarOpacity.min,
    SLIDER_LIMITS.sidebarOpacity.max,
    SLIDER_LIMITS.sidebarOpacity.fallback
  ));
  const homeWallpaperOpacity = Number(clamp(
    rawControls?.homeWallpaperOpacity,
    SLIDER_LIMITS.homeWallpaperOpacity.min,
    SLIDER_LIMITS.homeWallpaperOpacity.max,
    SLIDER_LIMITS.homeWallpaperOpacity.fallback
  ).toFixed(2));
  const chatWallpaperOpacity = Number(clamp(
    rawControls?.chatWallpaperOpacity,
    SLIDER_LIMITS.chatWallpaperOpacity.min,
    SLIDER_LIMITS.chatWallpaperOpacity.max,
    SLIDER_LIMITS.chatWallpaperOpacity.fallback
  ).toFixed(2));

  const presetId = Object.hasOwn(ACCENT_PRESETS, rawControls?.accentPreset)
    ? rawControls.accentPreset
    : 'default';
  const preset = ACCENT_PRESETS[presetId];

  // Apply accent preset tokens
  Object.assign(next.seeds, preset.seeds);

  // Apply glass opacities preserving the exact deep orbital base hues
  next.seeds.card = rgbWithAlphaPct(BASE_COLORS.cardRgb, normalCardOpacity);
  next.seeds.cardStrong = rgbWithAlphaPct(BASE_COLORS.cardStrongRgb, strongCardOpacity);
  next.seeds.sidebar = rgbWithAlphaPct(BASE_COLORS.sidebarRgb, sidebarOpacity);
  const strongSidebarPct = Math.min(98, Math.max(92, sidebarOpacity + 7));
  next.seeds.sidebarStrong = rgbWithAlphaPct(BASE_COLORS.sidebarStrongRgb, strongSidebarPct);

  // Apply wallpaper opacities
  if (next.wallpapers.home) next.wallpapers.home.opacity = homeWallpaperOpacity;
  if (next.wallpapers.chat) next.wallpapers.chat.opacity = chatWallpaperOpacity;

  return {
    theme: next,
    controls: {
      normalCardOpacity,
      strongCardOpacity,
      sidebarOpacity,
      homeWallpaperOpacity,
      chatWallpaperOpacity,
      accentPreset: presetId
    },
    wcag: computeWcagMetrics({
      normalCardOpacity,
      strongCardOpacity,
      sidebarOpacity,
      homeWallpaperOpacity,
      chatWallpaperOpacity,
      accentPreset: presetId
    })
  };
}
