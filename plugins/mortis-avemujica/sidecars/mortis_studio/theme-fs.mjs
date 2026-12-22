import {
  PLUGIN_ROOT,
  ensureThemeBackup,
  readThemeBackup,
  readThemeFile,
  restoreThemeFromBackup,
  writeThemeFileAtomic
} from '../../scripts/state-store.mjs';
import {
  ACCENT_PRESETS,
  detectPresetId,
  parseHexColor,
  stripHexAlpha,
  withHexAlpha
} from './theme-math.mjs';

const CORE_SEED_KEYS = ['background', 'foreground', 'primary', 'primaryForeground', 'codeForeground'];
const HEX6_RE = /^#[0-9a-f]{6}$/i;

function clamp(val, min, max, fallback) {
  const n = Number(val);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(min, Math.min(max, n));
}

export function themeFilename(mode) {
  return mode === 'light' ? 'mortis-light.json' : 'mortis-dark.json';
}

export function extractThemeProfile(parsed, mode) {
  const seeds = parsed?.seeds || {};
  const wp = parsed?.wallpapers || {};
  const cardColor = parseHexColor(seeds.card || (mode === 'light' ? '#f4f8fc87' : '#3d080c7d'));
  const cardStrongColor = parseHexColor(seeds.cardStrong || (mode === 'light' ? '#ffffffd1' : '#310609d1'));
  const sidebarColor = parseHexColor(seeds.sidebar || (mode === 'light' ? '#ccd5dfd9' : '#350709d9'));
  const homeOp = clamp(wp.home?.opacity, 0.3, 1.0, 1.0);
  const chatOp = clamp(wp.chat?.opacity, 0.3, 1.0, 1.0);
  const primary = stripHexAlpha(seeds.primary || (mode === 'light' ? '#195e4d' : '#ff6380'));

  return {
    mode,
    id: parsed?.id || `mortis-${mode}`,
    label: parsed?.label || 'Mortis',
    presetId: detectPresetId(mode, primary),
    background: stripHexAlpha(seeds.background || (mode === 'light' ? '#ccd5df' : '#350709')),
    foreground: stripHexAlpha(seeds.foreground || (mode === 'light' ? '#0e1623' : '#faf0f2')),
    primary,
    primaryForeground: stripHexAlpha(seeds.primaryForeground || (mode === 'light' ? '#f7fcfb' : '#1a0307')),
    codeForeground: stripHexAlpha(seeds.codeForeground || (mode === 'light' ? '#134f41' : '#ffb8c6')),
    link: stripHexAlpha(seeds.link || (mode === 'light' ? '#1e4f88' : '#ff96aa')),
    card: seeds.card || (mode === 'light' ? '#f4f8fc87' : '#3d080c7d'),
    cardStrong: seeds.cardStrong || (mode === 'light' ? '#ffffffd1' : '#310609d1'),
    sidebar: seeds.sidebar || (mode === 'light' ? '#ccd5dfd9' : '#350709d9'),
    cardBorder: seeds.cardBorder || (mode === 'light' ? '#1f324d5c' : '#ffc4d0a6'),
    cardOpacity: Math.round(cardColor.a * 100),
    cardStrongOpacity: Math.round(cardStrongColor.a * 100),
    sidebarOpacity: Math.round(sidebarColor.a * 100),
    homeOpacity: Number(homeOp.toFixed(2)),
    chatOpacity: Number(chatOp.toFixed(2))
  };
}

export function readBothThemeProfiles(pluginRoot = PLUGIN_ROOT) {
  const backup = readThemeBackup();
  const hasBackup = Boolean(backup?.themes?.['mortis-dark.json']?.raw || backup?.themes?.['mortis-light.json']?.raw);
  const out = { hasBackup, dark: null, light: null };
  for (const mode of ['dark', 'light']) {
    const { parsed } = readThemeFile(pluginRoot, themeFilename(mode));
    out[mode] = extractThemeProfile(parsed, mode);
  }
  return out;
}

export function applyThemePatch(pluginRoot = PLUGIN_ROOT, payload = {}) {
  const mode = payload?.mode === 'light' ? 'light' : 'dark';
  const filename = themeFilename(mode);

  // Preserve untouched originals in theme-backup.json before any edit
  ensureThemeBackup(pluginRoot);

  const { parsed } = readThemeFile(pluginRoot, filename);
  const doc = structuredClone(parsed);
  doc.seeds = doc.seeds || {};
  doc.wallpapers = doc.wallpapers || {};

  // Apply curated accent preset if provided
  if (typeof payload?.presetId === 'string') {
    const preset = (ACCENT_PRESETS[mode] || []).find((p) => p.id === payload.presetId);
    if (preset) {
      for (const [k, v] of Object.entries(preset.seeds)) {
        doc.seeds[k] = CORE_SEED_KEYS.includes(k) ? stripHexAlpha(v) : v;
      }
    }
  }

  // Apply clamped opacity sliders
  if (payload?.cardOpacity !== undefined) {
    const pct = clamp(payload.cardOpacity, 20, 80, mode === 'light' ? 53 : 49);
    doc.seeds.card = withHexAlpha(doc.seeds.card || (mode === 'light' ? '#f4f8fc' : '#3d080c'), pct / 100);
  }
  if (payload?.cardStrongOpacity !== undefined) {
    const pct = clamp(payload.cardStrongOpacity, 60, 95, 82);
    doc.seeds.cardStrong = withHexAlpha(doc.seeds.cardStrong || (mode === 'light' ? '#ffffff' : '#310609'), pct / 100);
  }
  if (payload?.sidebarOpacity !== undefined) {
    const pct = clamp(payload.sidebarOpacity, 65, 98, 85);
    doc.seeds.sidebar = withHexAlpha(doc.seeds.sidebar || (mode === 'light' ? '#ccd5df' : '#350709'), pct / 100);
    const strongPct = Math.min(98, Math.max(pct + 5, 92));
    doc.seeds.sidebarStrong = withHexAlpha(doc.seeds.sidebarStrong || (mode === 'light' ? '#d5dee8' : '#2b0608'), strongPct / 100);
  }
  if (payload?.homeOpacity !== undefined && doc.wallpapers.home) {
    doc.wallpapers.home.opacity = Number(clamp(payload.homeOpacity, 0.3, 1.0, 1.0).toFixed(2));
  }
  if (payload?.chatOpacity !== undefined && doc.wallpapers.chat) {
    doc.wallpapers.chat.opacity = Number(clamp(payload.chatOpacity, 0.3, 1.0, 1.0).toFixed(2));
  }

  // Strictly enforce opaque 6-digit #rrggbb on all 5 core seeds per Antigravity theme schema
  for (const key of CORE_SEED_KEYS) {
    if (doc.seeds[key]) {
      doc.seeds[key] = stripHexAlpha(doc.seeds[key]);
      if (!HEX6_RE.test(doc.seeds[key])) {
        throw new Error(`Invalid core seed color for ${key}`);
      }
    }
  }

  const serialized = JSON.stringify(doc, null, 2) + '\n';
  if (Buffer.byteLength(serialized, 'utf8') > 64 * 1024) {
    throw new Error('Serialized theme JSON exceeds 64 KiB limit');
  }

  writeThemeFileAtomic(pluginRoot, filename, doc);
  return readBothThemeProfiles(pluginRoot);
}

export function resetThemeDefaults(pluginRoot = PLUGIN_ROOT, mode = null) {
  const filename = mode === 'dark' || mode === 'light' ? themeFilename(mode) : null;
  const result = restoreThemeFromBackup(pluginRoot, filename);
  return {
    restored: result.restored,
    missing: result.missing,
    themes: readBothThemeProfiles(pluginRoot)
  };
}
