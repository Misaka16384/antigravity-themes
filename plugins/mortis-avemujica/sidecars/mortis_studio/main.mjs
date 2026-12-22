import { existsSync, readFileSync, watchFile } from 'node:fs';
import { dirname, extname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { SidecarApp, Response } from 'sidecar_sdk';
import {
  PLUGIN_ID,
  PLUGIN_ROOT,
  VALID_STATES,
  addCustomQuote,
  applyComposerState,
  getPaths,
  normalizeLanguage,
  normalizeStateName,
  readCustomQuotes,
  readHookState,
  readSettings,
  removeCustomQuote,
  updateSettings,
  writeCustomQuotes
} from '../../scripts/state-store.mjs';
import {
  QUOTA_CACHE_TTL_MS,
  readContextTelemetry,
  readQuota
} from '../../scripts/telemetry.mjs';
import {
  applyThemePatch,
  readBothThemeProfiles,
  resetThemeDefaults
} from './theme-fs.mjs';

const __dirname = dirname(fileURLToPath(import.meta.url));
const ASSETS_DIR = resolve(PLUGIN_ROOT, 'assets');
const STATES_DIR = join(ASSETS_DIR, 'states');

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml; charset=utf-8',
  '.webp': 'image/webp',
  '.png': 'image/png'
};
const NO_STORE = { 'Cache-Control': 'no-store' };

const app = new SidecarApp();

let latestQuota = {
  available: false,
  stale: false,
  fetchedAt: null,
  error: null,
  groups: [],
  windows: {}
};
let quotaPromise = null;

function refreshQuotaAsync(force = false) {
  if (quotaPromise && !force) return quotaPromise;
  quotaPromise = readQuota(force)
    .then((res) => {
      if (res && typeof res === 'object') {
        latestQuota = res;
      }
      return latestQuota;
    })
    .catch((err) => {
      latestQuota = {
        ...latestQuota,
        available: Boolean(latestQuota.available),
        error: err?.message || 'Quota unavailable'
      };
      return latestQuota;
    })
    .finally(() => {
      quotaPromise = null;
    });
  return quotaPromise;
}

function isNightHour(date = new Date()) {
  const h = date.getHours();
  return h >= 22 || h < 6;
}

function computeEffectiveState(settings, hookState, now = new Date()) {
  if (settings.autoMode === false && settings.pinnedState && VALID_STATES.includes(settings.pinnedState)) {
    return settings.pinnedState;
  }
  const rawHook = hookState?.state || 'idle';
  if (['working', 'terminal', 'reading', 'failed', 'celebrate'].includes(rawHook)) {
    return rawHook;
  }
  if (settings.routineEnabled) {
    if (settings.routineOverride === 'night') return 'sleeping';
    if (settings.routineOverride === 'auto' && isNightHour(now)) return 'sleeping';
  }
  return VALID_STATES.includes(rawHook) ? rawHook : 'idle';
}

function buildSnapshot() {
  const settings = readSettings();
  const hookState = readHookState();
  const effectiveState = computeEffectiveState(settings, hookState);
  const context = readContextTelemetry(hookState);
  const quotesDoc = readCustomQuotes();
  let themes = null;
  try {
    themes = readBothThemeProfiles(PLUGIN_ROOT);
  } catch {
    themes = null;
  }

  return {
    pluginId: PLUGIN_ID,
    effectiveState,
    settings,
    hookState,
    context,
    quota: latestQuota,
    customQuotes: Array.isArray(quotesDoc?.quotes) ? quotesDoc.quotes : [],
    themes,
    serverTime: Date.now()
  };
}

function jsonResponse(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    contentType: MIME['.json'],
    headers: NO_STORE
  });
}

function staticFile(relPath) {
  const fullPath = resolve(__dirname, relPath);
  return () => {
    try {
      const content = readFileSync(fullPath);
      return new Response(content, {
        contentType: MIME[extname(fullPath)] || 'application/octet-stream',
        headers: NO_STORE
      });
    } catch {
      return new Response('Not found', { status: 404, headers: NO_STORE });
    }
  };
}

function browserAppBundle() {
  const stripEsm = (src) =>
    src
      .replace(/^\s*import\s+[\s\S]*?from\s+['"][^'"]+['"];?\s*$/gm, '')
      .replace(/^export\s+(?=(?:async\s+)?(?:function|const|let|var|class)\b)/gm, '');

  const files = ['i18n.mjs', 'quotes.mjs', 'sfx.mjs', 'theme-math.mjs', 'app.js'];
  return () => {
    try {
      const chunks = files.map((f) => stripEsm(readFileSync(join(__dirname, f), 'utf8')));
      const bundle = '(() => {\n"use strict";\n' + chunks.join('\n\n') + '\n})();\n';
      return new Response(bundle, {
        contentType: MIME['.js'],
        headers: NO_STORE
      });
    } catch (err) {
      return new Response(`/* Bundle error: ${err.message} */`, {
        status: 500,
        contentType: MIME['.js'],
        headers: NO_STORE
      });
    }
  };
}

function resolveStageSvgPath(variant, requestedState) {
  const v = variant === 'light' ? 'light' : 'dark';
  const st = normalizeStateName(requestedState, 'idle');
  const candidates = [];
  if (st !== 'empty') {
    candidates.push(`${v}-${st}.svg`);
  }
  if (['terminal', 'reading', 'celebrate'].includes(st)) {
    candidates.push(`${v}-working.svg`, `${v}-idle.svg`);
  } else {
    candidates.push(`${v}-idle.svg`, `${v}-working.svg`);
  }
  for (const name of candidates) {
    const p = join(STATES_DIR, name);
    if (existsSync(p)) return p;
  }
  return null;
}

/**
 * Reframe a full-column composer-rim SVG (which anchors at y="100%" translate(0 -179) translateX(74%))
 * into a centered crisp viewBox SVG for the Mortis Studio Sidecar stage.
 */
function reframeStageSvg(rawSvg) {
  let out = rawSvg;
  // 1. Replace root <svg ...> with a clean centered viewBox capturing desk, guitar/sprout, chair & panicked jump
  out = out.replace(
    /<svg\b[^>]*>/,
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="-82 -22 180 104" width="360" height="208" preserveAspectRatio="xMidYMax meet">'
  );
  // 2. Neutralize horizontal translateX(74%) docking & enforce crisp pixelated sprite scaling
  out = out.replace(/\.pet-dock\s*\{[^}]*\}/, '.pet-dock { transform: none; } image { image-rendering: pixelated; }');
  // 3. Unwrap outer bottom-rim anchor <g transform="translate(0 -...)"><svg y="100%" ...>
  out = out.replace(
    /<g\s+transform="translate\(\s*0\s+-\d+(?:\.\d+)?\s*\)">\s*<svg\b[^>]*y="100%"[^>]*>/,
    '<g><g>'
  );
  // 4. Close the unwrapped wrapper cleanly
  out = out.replace(/<\/svg>\s*<\/g>\s*<\/svg>\s*$/, '</g></g></svg>');
  return out;
}

function syncComposerFromSettings(settings, hookState) {
  const eff = computeEffectiveState(settings, hookState);
  applyComposerState(PLUGIN_ROOT, eff, { showComposerPet: settings.showComposerPet });
  return eff;
}

// --- Static & Media Routes ---
app.page('/', staticFile('./index.html'));
app.api('/styles.css', staticFile('./styles.css'), 'GET');
app.api('/app.js', browserAppBundle(), 'GET');
app.api('/assets/logo.svg', staticFile('../../assets/logo.svg'), 'GET');

app.api('/api/stage-svg', (data) => {
  const variant = data?.variant === 'light' ? 'light' : 'dark';
  const requestedState = typeof data?.state === 'string' ? data.state : 'idle';
  const svgPath = resolveStageSvgPath(variant, requestedState);
  if (!svgPath) {
    return new Response('Stage asset not found', { status: 404, headers: NO_STORE });
  }
  try {
    const raw = readFileSync(svgPath, 'utf8');
    const framed = reframeStageSvg(raw);
    return new Response(framed, { contentType: MIME['.svg'], headers: NO_STORE });
  } catch {
    return new Response('Failed to render stage asset', { status: 500, headers: NO_STORE });
  }
}, 'GET');

// --- State & Interaction APIs ---
app.api('/api/state', () => jsonResponse(buildSnapshot()), 'GET');

app.api('/api/settings', (data) => {
  if (!data || typeof data !== 'object') {
    return jsonResponse({ error: 'Invalid settings payload' }, 400);
  }
  const allowed = {};
  const boolKeys = ['autoMode', 'showComposerPet', 'routineEnabled', 'sfxEnabled', 'showBubbles', 'showQuotaCard', 'showContextCard'];
  for (const k of boolKeys) {
    if (typeof data[k] === 'boolean') allowed[k] = data[k];
  }
  if (data.pinnedState === null || (typeof data.pinnedState === 'string' && VALID_STATES.includes(data.pinnedState))) {
    allowed.pinnedState = data.pinnedState;
  }
  if (typeof data.language === 'string') allowed.language = normalizeLanguage(data.language);
  if (data.activeVariant === 'dark' || data.activeVariant === 'light') allowed.activeVariant = data.activeVariant;
  if (typeof data.toyMode === 'string' && ['none', 'pick', 'cucumber'].includes(data.toyMode)) allowed.toyMode = data.toyMode;
  if (typeof data.routineOverride === 'string' && ['auto', 'day', 'night'].includes(data.routineOverride)) {
    allowed.routineOverride = data.routineOverride;
  }

  const nextSettings = updateSettings(allowed);
  if (
    Object.hasOwn(allowed, 'showComposerPet') ||
    Object.hasOwn(allowed, 'autoMode') ||
    Object.hasOwn(allowed, 'pinnedState') ||
    Object.hasOwn(allowed, 'routineEnabled') ||
    Object.hasOwn(allowed, 'routineOverride')
  ) {
    syncComposerFromSettings(nextSettings, readHookState());
  }
  return jsonResponse(buildSnapshot());
}, 'POST');

app.api('/api/action', (data) => {
  const action = data?.action;
  if (action === 'pet') {
    updateSettings((cur) => ({ petCount: (cur.petCount || 0) + 1 }));
    return jsonResponse(buildSnapshot());
  }
  if (action === 'pose') {
    const pose = String(data?.pose || '').trim().toLowerCase();
    if (pose === 'auto') {
      const next = updateSettings({ autoMode: true, pinnedState: null });
      syncComposerFromSettings(next, readHookState());
      return jsonResponse(buildSnapshot());
    }
    const norm = normalizeStateName(pose, '');
    if (!norm || !VALID_STATES.includes(norm)) {
      return jsonResponse({ error: `Unknown pose: ${pose}` }, 400);
    }
    const next = updateSettings({ autoMode: false, pinnedState: norm });
    syncComposerFromSettings(next, readHookState());
    return jsonResponse(buildSnapshot());
  }
  return jsonResponse({ error: 'Unknown action' }, 400);
}, 'POST');

// --- Custom Quotes API ---
app.api('/api/quotes', () => jsonResponse(readCustomQuotes()), 'GET');
app.api('/api/quotes', (data) => {
  if (Array.isArray(data?.quotes)) {
    writeCustomQuotes(data.quotes);
    return jsonResponse(buildSnapshot());
  }
  if (data?.action === 'add' && typeof data?.text === 'string') {
    addCustomQuote({
      id: data.id,
      text: data.text,
      lang: data.lang || 'any',
      state: data.state || 'any'
    });
    return jsonResponse(buildSnapshot());
  }
  if (data?.action === 'remove' && typeof data?.id === 'string') {
    removeCustomQuote(data.id);
    return jsonResponse(buildSnapshot());
  }
  return jsonResponse({ error: 'Invalid quotes payload' }, 400);
}, 'POST');

// --- Telemetry & Quota API ---
app.api('/api/quota/refresh', async (data) => {
  await refreshQuotaAsync(data?.force !== false);
  return jsonResponse(buildSnapshot());
}, 'POST');

// --- Live Theme Studio APIs ---
app.api('/api/theme', () => {
  try {
    return jsonResponse({ themes: readBothThemeProfiles(PLUGIN_ROOT) });
  } catch (err) {
    return jsonResponse({ error: err.message }, 500);
  }
}, 'GET');

app.api('/api/theme/apply', (data) => {
  try {
    applyThemePatch(PLUGIN_ROOT, data);
    if (typeof data?.presetId === 'string') {
      updateSettings({ customAccentPreset: data.presetId });
    }
    return jsonResponse(buildSnapshot());
  } catch (err) {
    return jsonResponse({ error: err.message || 'Failed to apply theme' }, 400);
  }
}, 'POST');

app.api('/api/theme/reset', (data) => {
  try {
    const mode = data?.mode === 'dark' || data?.mode === 'light' ? data.mode : null;
    resetThemeDefaults(PLUGIN_ROOT, mode);
    updateSettings({ customAccentPreset: 'default' });
    return jsonResponse(buildSnapshot());
  } catch (err) {
    return jsonResponse({ error: err.message || 'Failed to reset theme' }, 500);
  }
}, 'POST');

// --- Boot Sidecar Server ---
await app.run();

// Pre-warm quota asynchronously so startup is instant
if (process.env.MORTIS_STUDIO_SKIP_INITIAL_QUOTA !== '1') {
  void refreshQuotaAsync(false);
}
const quotaInterval = setInterval(() => {
  void refreshQuotaAsync(false);
}, QUOTA_CACHE_TTL_MS);
quotaInterval.unref();

// Watch hook-state.json for Stop events to keep quota fresh
const { hookStatePath } = getPaths();
let lastStopRevision = readHookState().revision;
try {
  watchFile(hookStatePath, { interval: 1000, persistent: false }, () => {
    const cur = readHookState();
    if (cur.lastEvent === 'Stop' && cur.revision !== lastStopRevision) {
      lastStopRevision = cur.revision;
      void refreshQuotaAsync(false);
    }
  });
} catch {
  // Optional file watch fallback
}
