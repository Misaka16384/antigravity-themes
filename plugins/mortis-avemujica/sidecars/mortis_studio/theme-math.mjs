export const ACCENT_PRESETS = {
  dark: [
    {
      id: 'velvet-crimson',
      labelKey: 'presetDarkVelvet',
      swatch: '#ff6380',
      swatch2: '#350709',
      seeds: {
        primary: '#ff6380',
        primaryForeground: '#1a0307',
        codeForeground: '#ffb8c6',
        link: '#ff96aa',
        homeGlow: '#ff3b5e4d',
        border: '#ffa3b538',
        cardBorder: '#ffc4d0a6',
        borderStrong: '#ffbcc866',
        cardBorderStrong: '#ffe0e6b3'
      }
    },
    {
      id: 'rose-gold',
      labelKey: 'presetDarkRoseGold',
      swatch: '#f2a885',
      swatch2: '#350709',
      seeds: {
        primary: '#f2a885',
        primaryForeground: '#1e0a06',
        codeForeground: '#ffd4b8',
        link: '#ffc09f',
        homeGlow: '#f2966b4d',
        border: '#f5b89c38',
        cardBorder: '#ffd9c4a6',
        borderStrong: '#f7c8b066',
        cardBorderStrong: '#ffe8dab3'
      }
    },
    {
      id: 'blood-moon',
      labelKey: 'presetDarkBloodMoon',
      swatch: '#ff4769',
      swatch2: '#290408',
      seeds: {
        primary: '#ff4769',
        primaryForeground: '#1a0207',
        codeForeground: '#ffa3b8',
        link: '#ff8099',
        homeGlow: '#e61e4552',
        border: '#ff859e38',
        cardBorder: '#ffadbda6',
        borderStrong: '#ffa3b566',
        cardBorderStrong: '#ffd6deb3'
      }
    }
  ],
  light: [
    {
      id: 'mutsumi-sage',
      labelKey: 'presetLightSage',
      swatch: '#195e4d',
      swatch2: '#ccd5df',
      seeds: {
        primary: '#195e4d',
        primaryForeground: '#f7fcfb',
        codeForeground: '#134f41',
        link: '#1e4f88',
        homeGlow: '#b8d0e84d',
        border: '#1b2b442b',
        cardBorder: '#1f324d5c',
        borderStrong: '#1d2d4452',
        cardBorderStrong: '#1d2d4478'
      }
    },
    {
      id: 'alpine-ice',
      labelKey: 'presetLightAlpine',
      swatch: '#1a4f8a',
      swatch2: '#ccd5df',
      seeds: {
        primary: '#1a4f8a',
        primaryForeground: '#f5f9ff',
        codeForeground: '#154275',
        link: '#145e52',
        homeGlow: '#a6cbf054',
        border: '#1a30522b',
        cardBorder: '#1d355761',
        borderStrong: '#1b315252',
        cardBorderStrong: '#1b315278'
      }
    },
    {
      id: 'sakura-winter',
      labelKey: 'presetLightSakura',
      swatch: '#8c2f53',
      swatch2: '#d5d4de',
      seeds: {
        primary: '#8c2f53',
        primaryForeground: '#fff7fa',
        codeForeground: '#782546',
        link: '#3d4785',
        homeGlow: '#e8c5d854',
        border: '#4720342b',
        cardBorder: '#4d223859',
        borderStrong: '#47203452',
        cardBorderStrong: '#47203478'
      }
    }
  ]
};

export function parseHexColor(hex, fallback = { r: 0, g: 0, b: 0, a: 1 }) {
  if (typeof hex !== 'string') return { ...fallback };
  const clean = hex.trim().replace(/^#/, '');
  if (clean.length === 3) {
    return {
      r: parseInt(clean[0] + clean[0], 16),
      g: parseInt(clean[1] + clean[1], 16),
      b: parseInt(clean[2] + clean[2], 16),
      a: 1
    };
  }
  if (clean.length === 6 || clean.length === 8) {
    const r = parseInt(clean.slice(0, 2), 16);
    const g = parseInt(clean.slice(2, 4), 16);
    const b = parseInt(clean.slice(4, 6), 16);
    const a = clean.length === 8 ? parseInt(clean.slice(6, 8), 16) / 255 : 1;
    if ([r, g, b].every(Number.isFinite) && Number.isFinite(a)) {
      return { r, g, b, a };
    }
  }
  return { ...fallback };
}

export function withHexAlpha(hex, alpha01) {
  const { r, g, b } = parseHexColor(hex);
  const clamped = Math.max(0, Math.min(1, Number(alpha01)));
  const aByte = Math.round(clamped * 255);
  const h = (n) => n.toString(16).padStart(2, '0');
  return `#${h(r)}${h(g)}${h(b)}${h(aByte)}`;
}

export function stripHexAlpha(hex) {
  const { r, g, b } = parseHexColor(hex);
  const h = (n) => n.toString(16).padStart(2, '0');
  return `#${h(r)}${h(g)}${h(b)}`;
}

export function compositeOver(fg, bg) {
  const a = Math.max(0, Math.min(1, fg.a ?? 1));
  return {
    r: fg.r * a + bg.r * (1 - a),
    g: fg.g * a + bg.g * (1 - a),
    b: fg.b * a + bg.b * (1 - a),
    a: 1
  };
}

export function relativeLuminance({ r, g, b }) {
  const chan = (v) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  };
  return 0.2126 * chan(r) + 0.7152 * chan(g) + 0.0722 * chan(b);
}

export function contrastRatio(colorA, colorB) {
  const l1 = relativeLuminance(colorA);
  const l2 = relativeLuminance(colorB);
  const hi = Math.max(l1, l2);
  const lo = Math.min(l1, l2);
  return (hi + 0.05) / (lo + 0.05);
}

export function wcagBadge(ratio, isAccent = false) {
  if (ratio >= 7.0) return { grade: 'AAA', pass: true, tone: 'aaa' };
  if (ratio >= 4.5) return { grade: 'AA', pass: true, tone: 'aa' };
  if (isAccent && ratio >= 3.0) return { grade: 'AA+', pass: true, tone: 'aa' };
  if (ratio >= 3.0) return { grade: 'Large', pass: false, tone: 'warn' };
  return { grade: 'FAIL', pass: false, tone: 'fail' };
}

export function computeThemeMetrics(themeProfile) {
  const bg = parseHexColor(themeProfile.background);
  const fg = parseHexColor(themeProfile.foreground);
  const card = parseHexColor(themeProfile.card);
  const pri = parseHexColor(themeProfile.primary);
  const priFg = parseHexColor(themeProfile.primaryForeground);
  const link = parseHexColor(themeProfile.link);

  const cardSurface = compositeOver(card, bg);
  const bodyRatio = contrastRatio(fg, cardSurface);
  const buttonRatio = contrastRatio(priFg, pri);
  const linkRatio = contrastRatio(link, cardSurface);

  return {
    cardSurface,
    bodyRatio,
    bodyBadge: wcagBadge(bodyRatio, false),
    buttonRatio,
    buttonBadge: wcagBadge(buttonRatio, false),
    linkRatio,
    linkBadge: wcagBadge(linkRatio, true)
  };
}

export function detectPresetId(mode, primaryHex) {
  const list = ACCENT_PRESETS[mode === 'light' ? 'light' : 'dark'];
  const norm = stripHexAlpha(primaryHex).toLowerCase();
  const hit = list.find((p) => p.seeds.primary.toLowerCase() === norm);
  return hit ? hit.id : list[0].id;
}
