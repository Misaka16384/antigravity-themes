/**
 * Agy Orbital Studio — Zero-dependency native Antigravity Aux-Pane Sidecar backend.
 * Connects interactive Pixel Gemini-chan stage, live model quota & hook telemetry,
 * custom quotes persistence, and real-time WCAG Theme Studio with automatic backup/reset.
 */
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
  isValidState,
  normalizeLanguage,
  normalizeStateName,
  readCustomQuotes,
  readHookState,
  readSettings,
  readThemeBackup,
  readThemeFile,
  removeCustomQuote,
  restoreThemeFromBackup,
  updateSettings,
  writeThemeFileAtomic
} from '../../scripts/state-store.mjs';
import {
  QUOTA_CACHE_TTL_MS,
  readContextTelemetry,
  readQuota
} from '../../scripts/telemetry.mjs';
import {
  ACCENT_PRESETS,
  applyControlsToTheme,
  computeWcagMetrics,
  extractThemeControls
} from './theme-studio.mjs';

const __dirname = dirname(fileURLToPath(import.meta.url));
const ASSETS_DIR = resolve(PLUGIN_ROOT, 'assets');
const STATES_DIR = join(ASSETS_DIR, 'states');
const THEME_FILENAME = 'agy-orbital.json';

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml; charset=utf-8',
  '.png': 'image/png',
  '.webp': 'image/webp'
};

const NO_STORE = { 'Cache-Control': 'no-store' };

const ALLOWED_SETTINGS_KEYS = new Set([
  'autoMode',
  'pinnedState',
  'showComposerPet',
  'routineEnabled',
  'routineOverride',
  'language',
  'sfxEnabled',
  'showBubbles',
  'showQuotaCard',
  'showContextCard',
  'toyMode',
  'customAccentPreset'
]);

const COMPOSER_SYNC_KEYS = new Set([
  'autoMode',
  'pinnedState',
  'showComposerPet',
  'routineEnabled',
  'routineOverride'
]);

let cachedQuota = {
  available: false,
  stale: false,
  fetchedAt: null,
  error: null,
  groups: [],
  windows: {}
};
let quotaRefreshPromise = null;

function refreshQuotaAsync(force = false) {
  if (quotaRefreshPromise && !force) return quotaRefreshPromise;
  const run = readQuota(force)
    .then(result => {
      if (result && typeof result === 'object') {
        cachedQuota = result;
      }
      return cachedQuota;
    })
    .catch(err => {
      cachedQuota = {
        ...cachedQuota,
        error: err?.message || 'quota_error'
      };
      return cachedQuota;
    })
    .finally(() => {
      if (quotaRefreshPromise === run) quotaRefreshPromise = null;
    });
  quotaRefreshPromise = run;
  return run;
}

function isNightHour(date = new Date()) {
  const hr = date.getHours();
  return hr >= 22 || hr < 6;
}

function resolveEffectiveState(settings, hookState, now = new Date()) {
  if (settings.autoMode === false && isValidState(settings.pinnedState)) {
    return settings.pinnedState;
  }
  const live = normalizeStateName(hookState?.state, 'idle');
  if (live === 'idle' && settings.routineEnabled !== false) {
    if (settings.routineOverride === 'night') return 'sleeping';
    if (settings.routineOverride !== 'day' && isNightHour(now)) return 'sleeping';
  }
  return isValidState(live) ? live : 'idle';
}

function readThemeState() {
  try {
    const file = readThemeFile(PLUGIN_ROOT, THEME_FILENAME);
    const controls = extractThemeControls(file.parsed);
    const wcag = computeWcagMetrics(controls);
    const backup = readThemeBackup();
    const hasBackup = Boolean(backup?.themes?.[THEME_FILENAME]?.raw);
    return {
      filename: THEME_FILENAME,
      controls,
      wcag,
      hasBackup
    };
  } catch (err) {
    return {
      filename: THEME_FILENAME,
      controls: {
        normalCardOpacity: 48,
        strongCardOpacity: 82,
        sidebarOpacity: 85,
        homeWallpaperOpacity: 1.0,
        chatWallpaperOpacity: 1.0,
        accentPreset: 'default'
      },
      wcag: computeWcagMetrics({
        normalCardOpacity: 48,
        strongCardOpacity: 82,
        sidebarOpacity: 85,
        homeWallpaperOpacity: 1.0,
        chatWallpaperOpacity: 1.0,
        accentPreset: 'default'
      }),
      hasBackup: false,
      error: err?.message || 'theme_read_failed'
    };
  }
}

function buildSnapshot() {
  const settings = readSettings();
  const hookState = readHookState();
  const effectiveState = resolveEffectiveState(settings, hookState);
  const context = readContextTelemetry(hookState);
  const customQuotes = readCustomQuotes();
  const theme = readThemeState();

  return {
    pluginId: PLUGIN_ID,
    effectiveState,
    settings,
    hookState,
    context,
    quota: cachedQuota,
    customQuotes,
    theme,
    availableStates: VALID_STATES,
    now: Date.now()
  };
}

function jsonResponse(payload, status = 200) {
  return new Response(JSON.stringify(payload), {
    status,
    contentType: MIME['.json'],
    headers: NO_STORE
  });
}

function serveLocalFile(relPath) {
  return () => {
    try {
      const fullPath = join(__dirname, relPath);
      const ext = extname(fullPath).toLowerCase();
      return new Response(readFileSync(fullPath), {
        status: 200,
        contentType: MIME[ext] || 'application/octet-stream',
        headers: NO_STORE
      });
    } catch {
      return new Response('Not found', { status: 404, headers: NO_STORE });
    }
  };
}

/**
 * Bundles pure ESM browser modules + app.js into a single zero-dep IIFE so the
 * Sidecar frontend works identically in both Antigravity webviews and standalone Edge.
 */
function buildBrowserAppBundle() {
  const stripModuleSyntax = src => src
    .replace(/^\s*import\s+[\s\S]*?from\s+['"][^'"]+['"];?\s*$/gm, '')
    .replace(/^export\s+(?=(?:async\s+)?(?:function|const|let|var|class)\b)/gm, '');

  return () => {
    try {
      const files = ['i18n.mjs', 'quotes.mjs', 'sfx.mjs', 'theme-studio.mjs', 'app.js'];
      const chunks = files.map(file =>
        `/* --- ${file} --- */\n` + stripModuleSyntax(readFileSync(join(__dirname, file), 'utf8'))
      );
      const body = '(() => {\n"use strict";\n' + chunks.join('\n\n') + '\n})();\n';
      return new Response(body, {
        status: 200,
        contentType: MIME['.js'],
        headers: NO_STORE
      });
    } catch (err) {
      return new Response(`/* bundle error: ${err?.message || 'unknown'} */`, {
        status: 500,
        contentType: MIME['.js'],
        headers: NO_STORE
      });
    }
  };
}

/**
 * Re-frames a composer-rim state SVG (which uses y="100%" & translateX(74%) for the
 * main chat column) into a crisp centered viewBox for the Sidecar Companion Stage
 * without ever modifying the original asset on disk!
 */
function frameSvgForStage(rawSvg) {
  return String(rawSvg)
    .replace(
      /<svg\s+xmlns="http:\/\/www\.w3\.org\/2000\/svg"\s+width="100%"\s+height="100%">/i,
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="-72 -18 136 86" width="272" height="172" preserveAspectRatio="xMidYMid meet">'
    )
    .replace(
      /\.pet-dock\s*\{[^}]*\}/g,
      '.pet-dock { transform: none; }'
    )
    .replace(
      /<g\s+transform="translate\(0\s+-?\d+(?:\.\d+)?\)">/i,
      '<g transform="translate(0 0)">'
    )
    .replace(
      /<svg\s+y="100%"\s+width="100%"\s+height="96"\s+overflow="visible">/i,
      '<svg y="0" width="100%" height="96" overflow="visible">'
    );
}

function readStateSvgPath(stateName) {
  const clean = normalizeStateName(stateName, 'idle');
  const candidates = clean === 'empty'
    ? ['idle.svg', 'working.svg']
    : [
        `${clean}.svg`,
        ...(clean === 'terminal' || clean === 'reading' || clean === 'celebrate' ? ['working.svg'] : []),
        'idle.svg',
        'working.svg'
      ];
  for (const name of candidates) {
    const full = join(STATES_DIR, name);
    if (existsSync(full)) return full;
  }
  return null;
}

// ---------------------------------------------------------------------------
// SidecarApp Routes
// ---------------------------------------------------------------------------
const app = new SidecarApp();

app.page('/', () => new Response(readFileSync(join(__dirname, 'index.html'), 'utf8'), {
  status: 200,
  contentType: MIME['.html'],
  headers: NO_STORE
}));

app.api('/app.js', buildBrowserAppBundle(), 'GET');
for (const file of ['styles.css', 'i18n.mjs', 'quotes.mjs', 'sfx.mjs', 'theme-studio.mjs']) {
  app.api('/' + file, serveLocalFile(file), 'GET');
}

app.api('/assets/logo.svg', () => {
  try {
    return new Response(readFileSync(join(ASSETS_DIR, 'logo.svg')), {
      status: 200,
      contentType: MIME['.svg'],
      headers: NO_STORE
    });
  } catch {
    return new Response('Not found', { status: 404, headers: NO_STORE });
  }
}, 'GET');

// Exact static routes for raw state SVGs (per SidecarApp exact route matching)
for (const state of [...VALID_STATES, 'empty']) {
  app.api(`/assets/states/${state}.svg`, () => {
    const target = join(STATES_DIR, `${state}.svg`);
    if (existsSync(target)) {
      return new Response(readFileSync(target), {
        status: 200,
        contentType: MIME['.svg'],
        headers: NO_STORE
      });
    }
    return new Response('Not found', { status: 404, headers: NO_STORE });
  }, 'GET');
}

// Centered stage-framed SVG route for Tab 1 companion stage
app.api('/api/stage-svg', data => {
  const requested = typeof data?.state === 'string' ? data.state : 'idle';
  const filePath = readStateSvgPath(requested);
  if (!filePath) {
    return new Response('Not found', { status: 404, headers: NO_STORE });
  }
  try {
    const framed = frameSvgForStage(readFileSync(filePath, 'utf8'));
    return new Response(framed, {
      status: 200,
      contentType: MIME['.svg'],
      headers: NO_STORE
    });
  } catch {
    return new Response('Not found', { status: 404, headers: NO_STORE });
  }
}, 'GET');

app.api('/api/state', () => jsonResponse(buildSnapshot()), 'GET');

app.api('/api/pet', () => {
  updateSettings(current => ({ petCount: (current.petCount || 0) + 1 }));
  return jsonResponse(buildSnapshot());
}, 'POST');

app.api('/api/pose', data => {
  const rawPose = typeof data?.pose === 'string' ? data.pose.trim().toLowerCase() : '';
  if (rawPose === 'auto') {
    const next = updateSettings({ autoMode: true, pinnedState: null });
    const hookState = readHookState();
    const eff = resolveEffectiveState(next, hookState);
    applyComposerState(PLUGIN_ROOT, eff, { showComposerPet: next.showComposerPet });
    return jsonResponse(buildSnapshot());
  }
  if (!isValidState(rawPose)) {
    return jsonResponse({ error: `Unknown pose: ${rawPose}` }, 400);
  }
  const next = updateSettings({ autoMode: false, pinnedState: rawPose });
  applyComposerState(PLUGIN_ROOT, rawPose, { showComposerPet: next.showComposerPet });
  return jsonResponse(buildSnapshot());
}, 'POST');

app.api('/api/settings', data => {
  const patch = {};
  for (const [key, val] of Object.entries(data || {})) {
    if (!ALLOWED_SETTINGS_KEYS.has(key)) continue;
    if (key === 'language') {
      patch[key] = normalizeLanguage(val);
    } else if (key === 'pinnedState') {
      patch[key] = val === null || val === '' ? null : (isValidState(val) ? val : null);
    } else {
      patch[key] = val;
    }
  }
  if (!Object.keys(patch).length) {
    return jsonResponse(buildSnapshot());
  }
  const next = updateSettings(patch);
  const needsComposerSync = Object.keys(patch).some(k => COMPOSER_SYNC_KEYS.has(k));
  if (needsComposerSync) {
    const eff = resolveEffectiveState(next, readHookState());
    applyComposerState(PLUGIN_ROOT, eff, { showComposerPet: next.showComposerPet });
  }
  return jsonResponse(buildSnapshot());
}, 'POST');

app.api('/api/quotes', data => {
  const action = String(data?.action || '').trim().toLowerCase();
  if (action === 'add') {
    const text = typeof data?.text === 'string' ? data.text.trim() : '';
    if (!text) return jsonResponse({ error: 'Quote text is required.' }, 400);
    const state = typeof data?.state === 'string' && data.state ? data.state : 'any';
    const lang = typeof data?.lang === 'string' && data.lang ? data.lang : readSettings().language;
    addCustomQuote({ text, state, lang });
    return jsonResponse(buildSnapshot());
  }
  if (action === 'delete') {
    const id = typeof data?.id === 'string' ? data.id.trim() : '';
    if (!id) return jsonResponse({ error: 'Quote id is required.' }, 400);
    removeCustomQuote(id);
    return jsonResponse(buildSnapshot());
  }
  return jsonResponse({ error: 'Invalid quote action. Use add or delete.' }, 400);
}, 'POST');

app.api('/api/quota/refresh', async () => {
  await refreshQuotaAsync(true);
  return jsonResponse(buildSnapshot());
}, 'POST');

app.api('/api/theme', () => {
  return jsonResponse({
    ...readThemeState(),
    presets: ACCENT_PRESETS
  });
}, 'GET');

app.api('/api/theme/apply', data => {
  try {
    const current = readThemeFile(PLUGIN_ROOT, THEME_FILENAME);
    const applied = applyControlsToTheme(current.parsed, data || {});
    writeThemeFileAtomic(PLUGIN_ROOT, THEME_FILENAME, applied.theme);
    updateSettings({ customAccentPreset: applied.controls.accentPreset });
    return jsonResponse(buildSnapshot());
  } catch (err) {
    return jsonResponse({ error: err?.message || 'Failed to apply theme settings.' }, 500);
  }
}, 'POST');

app.api('/api/theme/reset', () => {
  try {
    const backup = readThemeBackup();
    if (backup?.themes?.[THEME_FILENAME]) {
      restoreThemeFromBackup(PLUGIN_ROOT, THEME_FILENAME);
    }
    updateSettings({ customAccentPreset: 'default' });
    return jsonResponse(buildSnapshot());
  } catch (err) {
    return jsonResponse({ error: err?.message || 'Failed to restore default theme.' }, 500);
  }
}, 'POST');

// ---------------------------------------------------------------------------
// Startup & Background Refresh
// ---------------------------------------------------------------------------
await app.run();

// Warm quota cache asynchronously without blocking server startup
if (process.env.AGY_STUDIO_SKIP_INITIAL_QUOTA !== '1') {
  void refreshQuotaAsync(false);
  setInterval(() => void refreshQuotaAsync(false), QUOTA_CACHE_TTL_MS).unref();
}

// Refresh quota quietly when a turn stops
try {
  const { hookStatePath } = getPaths();
  let lastStopRev = readHookState().revision;
  watchFile(hookStatePath, { interval: 1500, persistent: false }, () => {
    const hs = readHookState();
    if (hs.lastEvent === 'Stop' && hs.revision !== lastStopRev) {
      lastStopRev = hs.revision;
      void refreshQuotaAsync(false);
    }
  });
} catch {
  // File watcher is best-effort.
}
