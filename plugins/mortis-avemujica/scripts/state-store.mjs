/**
 * Shared runtime state store & atomic composer-pet switcher for Mortis · Ave Mujica.
 * Zero external dependencies — native Node.js 20+ ESM.
 *
 * Runtime data directory: ~/.antigravity-themes-studio/mortis-avemujica/
 * Managed files:
 *   - hook-state.json    (live 6-hook telemetry & state)
 *   - settings.json      (user companion, UI & studio preferences)
 *   - custom-quotes.json (user-authored character quotes)
 *   - theme-backup.json  (untouched original themes/*.json backup for 1-click Reset)
 */
import {
  closeSync,
  copyFileSync,
  existsSync,
  fstatSync,
  mkdirSync,
  openSync,
  readdirSync,
  readFileSync,
  renameSync,
  statSync,
  unlinkSync,
  writeFileSync
} from 'node:fs';
import { homedir } from 'node:os';
import { basename, dirname, isAbsolute, join, normalize, parse, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

export const PLUGIN_ID = 'mortis-avemujica';
export const PLUGIN_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');

export const VALID_STATES = Object.freeze([
  'idle',
  'working',
  'terminal',
  'reading',
  'celebrate',
  'failed',
  'sleeping'
]);
export const PINNABLE_STATES = VALID_STATES;
const VALID_STATE_SET = new Set(VALID_STATES);
const VALID_LANGUAGES = new Set(['zh', 'en', 'ja']);
const VALID_ROUTINE_OVERRIDES = new Set(['auto', 'day', 'night']);
const VALID_VARIANTS = new Set(['dark', 'light']);

export const MINIMAL_EMPTY_SVG = '<svg xmlns="http://www.w3.org/2000/svg" width="1" height="1"/>\n';

export const DEFAULT_SETTINGS = Object.freeze({
  autoMode: true,
  pinnedState: null,
  showComposerPet: true,
  routineEnabled: true,
  routineOverride: 'auto',
  language: 'zh',
  sfxEnabled: true,
  showBubbles: true,
  showQuotaCard: true,
  showContextCard: true,
  activeVariant: 'dark',
  toyMode: 'none',
  petCount: 0,
  customAccentPreset: 'default'
});

export const DEFAULT_HOOK_STATE = Object.freeze({
  pluginId: PLUGIN_ID,
  state: 'idle',
  composerState: 'idle',
  lastEvent: null,
  conversationId: null,
  appDataDir: null,
  modelName: null,
  lastTool: null,
  lastError: null,
  turnStartedAt: null,
  turnDurationMs: 0,
  turnToolCount: 0,
  sessionTurns: 0,
  updatedAt: 0,
  revision: 0
});

const lockWait = new Int32Array(new SharedArrayBuffer(4));
let writeSequence = 0;

function isWindowsLockContention(error) {
  return process.platform === 'win32' && ['EACCES', 'EPERM', 'EBUSY'].includes(error?.code);
}

function isUsableAbsolutePath(value) {
  return typeof value === 'string' && value.length > 0 && isAbsolute(value) &&
    (sep !== '\\' || parse(value).root.length > 1);
}

export function isValidState(state) {
  return typeof state === 'string' && VALID_STATE_SET.has(state);
}

export function normalizeStateName(state, fallback = 'idle') {
  if (state === 'empty') return 'empty';
  if (typeof state !== 'string') return fallback;
  const key = state.trim().toLowerCase();
  if (VALID_STATE_SET.has(key)) return key;
  if (key === 'typing' || key === 'coding' || key === 'thinking') return 'working';
  if (key === 'error') return 'failed';
  if (key === 'sleep') return 'sleeping';
  if (key === 'tea' || key === 'tea_break' || key === 'done') return 'idle';
  return fallback;
}

export function normalizeLanguage(lang) {
  if (typeof lang !== 'string') return DEFAULT_SETTINGS.language;
  const trimmed = lang.trim().toLowerCase();
  if (VALID_LANGUAGES.has(trimmed)) return trimmed;
  if (trimmed.startsWith('zh')) return 'zh';
  if (trimmed.startsWith('en')) return 'en';
  if (trimmed.startsWith('ja')) return 'ja';
  return DEFAULT_SETTINGS.language;
}

export function resolveRuntimeDir(pluginId = PLUGIN_ID, overrideDir) {
  if (isUsableAbsolutePath(overrideDir)) return normalize(overrideDir);
  const envBase = process.env.ANTIGRAVITY_THEMES_STUDIO_DIR;
  if (isUsableAbsolutePath(envBase)) return join(normalize(envBase), pluginId);
  return join(homedir(), '.antigravity-themes-studio', pluginId);
}

export function getPaths(runtimeDir = resolveRuntimeDir(PLUGIN_ID)) {
  const dir = normalize(runtimeDir);
  return {
    runtimeDir: dir,
    hookStatePath: join(dir, 'hook-state.json'),
    settingsPath: join(dir, 'settings.json'),
    customQuotesPath: join(dir, 'custom-quotes.json'),
    themeBackupPath: join(dir, 'theme-backup.json')
  };
}

export function readJsonSafe(filePath, fallback = null) {
  try {
    const raw = readFileSync(filePath, 'utf8');
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

export function writeAtomic(filePath, content) {
  mkdirSync(dirname(filePath), { recursive: true, mode: 0o700 });
  const tempPath = `${filePath}.${process.pid}.${Date.now()}.${writeSequence++}.tmp`;
  const fd = openSync(tempPath, 'wx', 0o600);
  try {
    try {
      writeFileSync(fd, content);
    } finally {
      closeSync(fd);
    }
    for (let attempt = 0; ; attempt++) {
      try {
        renameSync(tempPath, filePath);
        break;
      } catch (error) {
        if (!isWindowsLockContention(error) || attempt >= 5) throw error;
        Atomics.wait(lockWait, 0, 0, 5 * (attempt + 1));
      }
    }
  } finally {
    try { unlinkSync(tempPath); } catch {}
  }
}

export function writeJsonAtomic(filePath, data) {
  writeAtomic(filePath, JSON.stringify(data, null, 2) + '\n');
}

function sameLock(lockPath, ownerStat) {
  const current = statSync(lockPath, { throwIfNoEntry: false });
  return Boolean(current && current.ino === ownerStat.ino && current.dev === ownerStat.dev);
}

function reclaimStaleLock(lockPath) {
  try {
    const owner = statSync(lockPath);
    const [pid, writtenAt] = readFileSync(lockPath, 'utf8').split(':').map(Number);
    let stale = false;
    if (Number.isSafeInteger(pid) && pid > 0 && pid <= 0x7fffffff) {
      try {
        process.kill(pid, 0);
      } catch (error) {
        stale = error?.code === 'ESRCH';
      }
    } else {
      stale = Date.now() - (Number.isFinite(writtenAt) && writtenAt > 0 ? writtenAt : owner.mtimeMs) > 2000;
    }
    if (stale && sameLock(lockPath, owner)) unlinkSync(lockPath);
  } catch (error) {
    if (error?.code !== 'ENOENT' && !isWindowsLockContention(error)) throw error;
  }
}

export function withFileLock(filePath, fn, { timeoutMs = 250 } = {}) {
  mkdirSync(dirname(filePath), { recursive: true, mode: 0o700 });
  const lockPath = `${filePath}.lock`;
  let fd;
  const deadline = Date.now() + timeoutMs;
  for (;;) {
    try {
      fd = openSync(lockPath, 'wx', 0o600);
      break;
    } catch (error) {
      if (error?.code !== 'EEXIST' && !isWindowsLockContention(error)) throw error;
      const remaining = deadline - Date.now();
      if (remaining <= 0) return { acquired: false, value: undefined };
      if (remaining < Math.min(120, timeoutMs)) reclaimStaleLock(lockPath);
      Atomics.wait(lockWait, 0, 0, Math.min(5, remaining));
    }
  }
  const owner = fstatSync(fd);
  try {
    writeFileSync(fd, `${process.pid}:${Date.now()}`);
    return { acquired: true, value: fn() };
  } finally {
    closeSync(fd);
    try {
      if (sameLock(lockPath, owner)) unlinkSync(lockPath);
    } catch (error) {
      if (error?.code !== 'ENOENT') throw error;
    }
  }
}

/**
 * Strip // line comments, /* block comments, and trailing commas outside JSON strings.
 */
export function stripJsonComments(text) {
  if (typeof text !== 'string') return '';
  let out = '';
  let inString = false;
  let escape = false;
  let i = 0;
  const len = text.length;
  while (i < len) {
    const ch = text[i];
    const next = text[i + 1];
    if (inString) {
      out += ch;
      if (escape) {
        escape = false;
      } else if (ch === '\\') {
        escape = true;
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
      while (i < len && text[i] !== '\n' && text[i] !== '\r') i++;
      continue;
    }
    if (ch === '/' && next === '*') {
      i += 2;
      while (i < len && !(text[i] === '*' && text[i + 1] === '/')) i++;
      i += 2;
      continue;
    }
    out += ch;
    i++;
  }
  // Remove trailing commas outside strings
  let cleaned = '';
  inString = false;
  escape = false;
  for (let j = 0; j < out.length; j++) {
    const ch = out[j];
    if (inString) {
      cleaned += ch;
      if (escape) escape = false;
      else if (ch === '\\') escape = true;
      else if (ch === '"') inString = false;
      continue;
    }
    if (ch === '"') {
      inString = true;
      cleaned += ch;
      continue;
    }
    if (ch === ',') {
      let k = j + 1;
      while (k < out.length && /\s/.test(out[k])) k++;
      if (out[k] === '}' || out[k] === ']') continue;
    }
    cleaned += ch;
  }
  return cleaned;
}

export function parseJsonc(text) {
  return JSON.parse(stripJsonComments(text));
}

export function normalizeSettings(raw) {
  const src = raw && typeof raw === 'object' ? raw : {};
  const pinnedRaw = src.pinnedState;
  const pinnedState = pinnedRaw === null || pinnedRaw === '' || pinnedRaw === undefined
    ? null
    : (isValidState(pinnedRaw) ? pinnedRaw : null);
  const toyRaw = typeof src.toyMode === 'string' ? src.toyMode.trim() : '';
  const toyMode = /^[a-zA-Z0-9_-]{1,40}$/.test(toyRaw) ? toyRaw : DEFAULT_SETTINGS.toyMode;
  const presetRaw = typeof src.customAccentPreset === 'string' ? src.customAccentPreset.trim() : '';
  const customAccentPreset = /^[a-zA-Z0-9._-]{1,64}$/.test(presetRaw)
    ? presetRaw : DEFAULT_SETTINGS.customAccentPreset;
  const petCount = Number.isSafeInteger(src.petCount) && src.petCount >= 0
    ? src.petCount : DEFAULT_SETTINGS.petCount;

  return {
    autoMode: typeof src.autoMode === 'boolean' ? src.autoMode : DEFAULT_SETTINGS.autoMode,
    pinnedState,
    showComposerPet: typeof src.showComposerPet === 'boolean' ? src.showComposerPet : DEFAULT_SETTINGS.showComposerPet,
    routineEnabled: typeof src.routineEnabled === 'boolean' ? src.routineEnabled : DEFAULT_SETTINGS.routineEnabled,
    routineOverride: VALID_ROUTINE_OVERRIDES.has(src.routineOverride)
      ? src.routineOverride : DEFAULT_SETTINGS.routineOverride,
    language: normalizeLanguage(src.language),
    sfxEnabled: typeof src.sfxEnabled === 'boolean' ? src.sfxEnabled : DEFAULT_SETTINGS.sfxEnabled,
    showBubbles: typeof src.showBubbles === 'boolean' ? src.showBubbles : DEFAULT_SETTINGS.showBubbles,
    showQuotaCard: typeof src.showQuotaCard === 'boolean' ? src.showQuotaCard : DEFAULT_SETTINGS.showQuotaCard,
    showContextCard: typeof src.showContextCard === 'boolean' ? src.showContextCard : DEFAULT_SETTINGS.showContextCard,
    activeVariant: VALID_VARIANTS.has(src.activeVariant) ? src.activeVariant : DEFAULT_SETTINGS.activeVariant,
    toyMode,
    petCount,
    customAccentPreset
  };
}

export function normalizeHookState(raw, pluginId = PLUGIN_ID) {
  const src = raw && typeof raw === 'object' ? raw : {};
  const state = normalizeStateName(src.state, 'idle');
  const composerState = src.composerState === 'empty'
    ? 'empty'
    : normalizeStateName(src.composerState ?? state, state);
  return {
    pluginId: typeof src.pluginId === 'string' && src.pluginId ? src.pluginId : pluginId,
    state,
    composerState,
    lastEvent: typeof src.lastEvent === 'string' ? src.lastEvent : null,
    conversationId: typeof src.conversationId === 'string' && src.conversationId ? src.conversationId : null,
    appDataDir: typeof src.appDataDir === 'string' && src.appDataDir ? src.appDataDir : null,
    modelName: typeof src.modelName === 'string' && src.modelName ? src.modelName : null,
    lastTool: typeof src.lastTool === 'string' && src.lastTool ? src.lastTool : null,
    lastError: typeof src.lastError === 'string' && src.lastError ? src.lastError.slice(0, 160) : null,
    turnStartedAt: Number.isFinite(src.turnStartedAt) && src.turnStartedAt > 0 ? Math.trunc(src.turnStartedAt) : null,
    turnDurationMs: Number.isFinite(src.turnDurationMs) && src.turnDurationMs >= 0 ? Math.trunc(src.turnDurationMs) : 0,
    turnToolCount: Number.isSafeInteger(src.turnToolCount) && src.turnToolCount >= 0 ? src.turnToolCount : 0,
    sessionTurns: Number.isSafeInteger(src.sessionTurns) && src.sessionTurns >= 0 ? src.sessionTurns : 0,
    updatedAt: Number.isFinite(src.updatedAt) && src.updatedAt >= 0 ? Math.trunc(src.updatedAt) : 0,
    revision: Number.isSafeInteger(src.revision) && src.revision >= 0 ? src.revision : 0
  };
}

function normalizeQuoteEntry(entry, index = 0) {
  if (typeof entry === 'string') {
    const text = entry.trim().slice(0, 280);
    if (!text) return null;
    return {
      id: `q_${Date.now()}_${index}`,
      text,
      lang: 'zh',
      state: 'any',
      createdAt: Date.now()
    };
  }
  if (!entry || typeof entry !== 'object') return null;
  const text = typeof entry.text === 'string' ? entry.text.trim().slice(0, 280) : '';
  if (!text) return null;
  const id = typeof entry.id === 'string' && /^[a-zA-Z0-9._-]{1,64}$/.test(entry.id.trim())
    ? entry.id.trim()
    : `q_${Date.now()}_${index}`;
  const lang = entry.lang === 'any' ? 'any' : normalizeLanguage(entry.lang);
  const state = entry.state === 'any' || !entry.state ? 'any' : normalizeStateName(entry.state, 'any');
  const createdAt = Number.isFinite(entry.createdAt) && entry.createdAt > 0
    ? Math.trunc(entry.createdAt) : Date.now();
  return { id, text, lang, state, createdAt };
}

function normalizeCustomQuotes(raw) {
  const list = Array.isArray(raw) ? raw : (Array.isArray(raw?.quotes) ? raw.quotes : []);
  const quotes = [];
  const seen = new Set();
  for (let i = 0; i < list.length && quotes.length < 200; i++) {
    const item = normalizeQuoteEntry(list[i], i);
    if (!item || seen.has(item.id)) continue;
    seen.add(item.id);
    quotes.push(item);
  }
  const updatedAt = Number.isFinite(raw?.updatedAt) && raw.updatedAt > 0 ? Math.trunc(raw.updatedAt) : 0;
  return { version: 1, quotes, updatedAt };
}

function isSafeThemeFilename(filename) {
  return typeof filename === 'string' &&
    basename(filename) === filename &&
    /^[a-zA-Z0-9._-]+\.json$/i.test(filename);
}

function candidateSvgsForState(prefix, effectiveState) {
  const list = [];
  if (effectiveState === 'empty') {
    if (prefix) list.push(`${prefix}empty.svg`);
    list.push('empty.svg');
    return list;
  }
  if (prefix) list.push(`${prefix}${effectiveState}.svg`);
  if (effectiveState === 'terminal' || effectiveState === 'reading' || effectiveState === 'celebrate') {
    if (prefix) {
      list.push(`${prefix}working.svg`, `${prefix}idle.svg`);
    }
    list.push(`${effectiveState}.svg`, 'working.svg', 'idle.svg');
  } else if (effectiveState === 'sleeping') {
    if (prefix) list.push(`${prefix}idle.svg`);
    list.push('sleeping.svg', 'idle.svg');
  } else if (effectiveState === 'failed') {
    if (prefix) list.push(`${prefix}idle.svg`);
    list.push('failed.svg', 'idle.svg');
  } else if (effectiveState === 'working') {
    if (prefix) list.push(`${prefix}idle.svg`);
    list.push('working.svg', 'idle.svg');
  } else {
    if (prefix) list.push(`${prefix}working.svg`);
    list.push('idle.svg', 'working.svg');
  }
  return [...new Set(list)];
}

function detectComposerTargets(assetsDir, statesDir) {
  const hasDarkPrefix = existsSync(join(statesDir, 'dark-idle.svg')) ||
    existsSync(join(statesDir, 'dark-working.svg')) ||
    existsSync(join(assetsDir, 'chat-column-light.svg'));
  const hasLightPrefix = existsSync(join(statesDir, 'light-idle.svg')) ||
    existsSync(join(statesDir, 'light-working.svg')) ||
    existsSync(join(assetsDir, 'chat-column-light.svg'));

  if (hasDarkPrefix || hasLightPrefix) {
    const targets = [];
    if (hasDarkPrefix) targets.push({ prefix: 'dark-', dst: join(assetsDir, 'chat-column-dark.svg') });
    if (hasLightPrefix) targets.push({ prefix: 'light-', dst: join(assetsDir, 'chat-column-light.svg') });
    return targets;
  }

  const darkDst = join(assetsDir, 'chat-column-dark.svg');
  const plainDst = join(assetsDir, 'chat-column.svg');
  if (existsSync(plainDst) && !existsSync(darkDst)) {
    return [{ prefix: '', dst: plainDst }];
  }
  return [{ prefix: '', dst: darkDst }];
}

function atomicSwapFile(srcPath, dstPath, inlineContent = null, force = false) {
  const srcBuffer = srcPath ? readFileSync(srcPath) : Buffer.from(inlineContent, 'utf8');
  if (!force && existsSync(dstPath)) {
    try {
      const currentBuffer = readFileSync(dstPath);
      if (currentBuffer.equals(srcBuffer)) {
        return { changed: false };
      }
    } catch {}
  }
  mkdirSync(dirname(dstPath), { recursive: true });
  const tmpPath = join(
    dirname(dstPath),
    `.${basename(dstPath)}.${process.pid}.${Date.now()}.${writeSequence++}.tmp`
  );
  try {
    if (srcPath) {
      copyFileSync(srcPath, tmpPath);
    } else {
      writeFileSync(tmpPath, srcBuffer);
    }
    for (let attempt = 0; ; attempt++) {
      try {
        renameSync(tmpPath, dstPath);
        break;
      } catch (error) {
        if (!isWindowsLockContention(error) || attempt >= 5) throw error;
        Atomics.wait(lockWait, 0, 0, 5 * (attempt + 1));
      }
    }
    return { changed: true };
  } catch {
    try {
      if (srcPath) copyFileSync(srcPath, dstPath);
      else writeFileSync(dstPath, srcBuffer);
      return { changed: true };
    } catch {
      return { changed: false };
    }
  } finally {
    try { unlinkSync(tmpPath); } catch {}
  }
}

export function createStateStore({
  pluginId = PLUGIN_ID,
  pluginRoot = PLUGIN_ROOT,
  runtimeDir
} = {}) {
  const getRuntimeDir = override => resolveRuntimeDir(pluginId, override ?? runtimeDir);
  const pathsFor = override => getPaths(getRuntimeDir(override));

  function readSettings(override) {
    const { settingsPath } = pathsFor(override);
    return normalizeSettings(readJsonSafe(settingsPath, null));
  }

  function writeSettings(settings, override) {
    const { settingsPath } = pathsFor(override);
    const normalized = normalizeSettings(settings);
    writeJsonAtomic(settingsPath, normalized);
    return normalized;
  }

  function updateSettings(patchOrUpdater, override) {
    const { settingsPath } = pathsFor(override);
    const apply = () => {
      const current = normalizeSettings(readJsonSafe(settingsPath, null));
      const patch = typeof patchOrUpdater === 'function' ? patchOrUpdater(current) : patchOrUpdater;
      const next = normalizeSettings({ ...current, ...(patch && typeof patch === 'object' ? patch : {}) });
      writeJsonAtomic(settingsPath, next);
      return next;
    };
    const locked = withFileLock(settingsPath, apply);
    return locked.acquired ? locked.value : apply();
  }

  function readHookState(override) {
    const { hookStatePath } = pathsFor(override);
    return normalizeHookState(readJsonSafe(hookStatePath, null), pluginId);
  }

  function writeHookState(state, override) {
    const { hookStatePath } = pathsFor(override);
    const normalized = normalizeHookState(state, pluginId);
    writeJsonAtomic(hookStatePath, normalized);
    return normalized;
  }

  function updateHookState(updater, override) {
    const { hookStatePath } = pathsFor(override);
    const apply = () => {
      const current = normalizeHookState(readJsonSafe(hookStatePath, null), pluginId);
      const rawNext = typeof updater === 'function' ? updater(current) : { ...current, ...updater };
      if (!rawNext) return current;
      const next = normalizeHookState({
        ...rawNext,
        pluginId,
        revision: current.revision + 1
      }, pluginId);
      writeJsonAtomic(hookStatePath, next);
      return next;
    };
    const locked = withFileLock(hookStatePath, apply);
    return locked.acquired ? locked.value : apply();
  }

  function readCustomQuotes(override) {
    const { customQuotesPath } = pathsFor(override);
    return normalizeCustomQuotes(readJsonSafe(customQuotesPath, null));
  }

  function writeCustomQuotes(input, override) {
    const { customQuotesPath } = pathsFor(override);
    const normalized = normalizeCustomQuotes(input);
    const saved = { ...normalized, updatedAt: Date.now() };
    writeJsonAtomic(customQuotesPath, saved);
    return saved;
  }

  function addCustomQuote(entry, override) {
    const { customQuotesPath } = pathsFor(override);
    const apply = () => {
      const current = normalizeCustomQuotes(readJsonSafe(customQuotesPath, null));
      const normalized = normalizeQuoteEntry(entry, current.quotes.length);
      if (!normalized) return { quote: null, data: current };
      const existingIdx = current.quotes.findIndex(q => q.id === normalized.id);
      const quotes = existingIdx >= 0
        ? current.quotes.map((q, idx) => (idx === existingIdx ? normalized : q))
        : [...current.quotes, normalized];
      const saved = { version: 1, quotes: quotes.slice(-200), updatedAt: Date.now() };
      writeJsonAtomic(customQuotesPath, saved);
      return { quote: normalized, data: saved };
    };
    const locked = withFileLock(customQuotesPath, apply);
    return locked.acquired ? locked.value : apply();
  }

  function removeCustomQuote(id, override) {
    const { customQuotesPath } = pathsFor(override);
    const apply = () => {
      const current = normalizeCustomQuotes(readJsonSafe(customQuotesPath, null));
      const quotes = current.quotes.filter(q => q.id !== id);
      const removed = quotes.length !== current.quotes.length;
      if (!removed) return { removed: false, data: current };
      const saved = { version: 1, quotes, updatedAt: Date.now() };
      writeJsonAtomic(customQuotesPath, saved);
      return { removed: true, data: saved };
    };
    const locked = withFileLock(customQuotesPath, apply);
    return locked.acquired ? locked.value : apply();
  }

  function readThemeBackup(override) {
    const { themeBackupPath } = pathsFor(override);
    return readJsonSafe(themeBackupPath, null);
  }

  function writeThemeBackup(backup, override) {
    const { themeBackupPath } = pathsFor(override);
    writeJsonAtomic(themeBackupPath, backup);
    return backup;
  }

  function ensureThemeBackup(root = pluginRoot, override, { force = false } = {}) {
    const { themeBackupPath } = pathsFor(override);
    const themesDir = join(root, 'themes');
    const apply = () => {
      const existing = !force ? readJsonSafe(themeBackupPath, null) : null;
      const themes = existing?.themes && typeof existing.themes === 'object' ? { ...existing.themes } : {};
      let changed = !existing;
      if (existsSync(themesDir)) {
        for (const entry of readdirSync(themesDir, { withFileTypes: true })) {
          if (!entry.isFile() || !isSafeThemeFilename(entry.name)) continue;
          if (!force && themes[entry.name]?.raw) continue;
          const raw = readFileSync(join(themesDir, entry.name), 'utf8');
          let parsed = null;
          try { parsed = parseJsonc(raw); } catch {}
          themes[entry.name] = { raw, parsed };
          changed = true;
        }
      }
      const backup = {
        version: 1,
        pluginId,
        createdAt: existing?.createdAt ?? Date.now(),
        themes
      };
      if (changed) writeJsonAtomic(themeBackupPath, backup);
      return backup;
    };
    const locked = withFileLock(themeBackupPath, apply);
    return locked.acquired ? locked.value : apply();
  }

  function readThemeFile(root = pluginRoot, filename) {
    if (!isSafeThemeFilename(filename)) {
      throw new Error(`Invalid theme filename: ${filename}`);
    }
    const themePath = join(root, 'themes', filename);
    const raw = readFileSync(themePath, 'utf8');
    return { filename, path: themePath, raw, parsed: parseJsonc(raw) };
  }

  function writeThemeFileAtomic(root = pluginRoot, filename, themeObject, override) {
    if (!isSafeThemeFilename(filename)) {
      throw new Error(`Invalid theme filename: ${filename}`);
    }
    ensureThemeBackup(root, override);
    const themePath = join(root, 'themes', filename);
    writeAtomic(themePath, JSON.stringify(themeObject, null, 2) + '\n');
    return { filename, path: themePath };
  }

  function restoreThemeFromBackup(root = pluginRoot, filename = null, override) {
    const backup = readThemeBackup(override);
    const themes = backup?.themes;
    if (!themes || typeof themes !== 'object') {
      return { restored: [], missing: filename ? [filename] : [] };
    }
    const requested = filename ? [filename] : Object.keys(themes);
    const restored = [];
    const missing = [];
    for (const name of requested) {
      if (!isSafeThemeFilename(name) || !themes[name]) {
        missing.push(name);
        continue;
      }
      const entry = themes[name];
      const content = typeof entry.raw === 'string'
        ? entry.raw
        : JSON.stringify(entry.parsed ?? entry, null, 2) + '\n';
      writeAtomic(join(root, 'themes', name), content);
      restored.push(name);
    }
    return { restored, missing };
  }

  function applyComposerState(root = pluginRoot, stateName = 'idle', options = {}) {
    const assetsDir = join(root, 'assets');
    const statesDir = join(assetsDir, 'states');
    const showComposerPet = typeof options.showComposerPet === 'boolean'
      ? options.showComposerPet
      : readSettings(options.runtimeDir).showComposerPet;
    const requestedState = normalizeStateName(stateName, 'idle');
    const effectiveState = (!showComposerPet || requestedState === 'empty') ? 'empty' : requestedState;

    if (!existsSync(assetsDir)) {
      return { applied: false, requestedState, effectiveState, showComposerPet, targets: [] };
    }

    const targets = detectComposerTargets(assetsDir, statesDir);
    const results = [];
    let appliedAny = false;

    for (const { prefix, dst } of targets) {
      const candidates = candidateSvgsForState(prefix, effectiveState);
      let srcPath = null;
      for (const candidate of candidates) {
        const full = join(statesDir, candidate);
        if (existsSync(full)) {
          srcPath = full;
          break;
        }
      }
      if (!srcPath && effectiveState === 'empty') {
        const swap = atomicSwapFile(null, dst, MINIMAL_EMPTY_SVG, Boolean(options.force));
        results.push({ target: basename(dst), source: 'inline:empty', changed: swap.changed });
        appliedAny = true;
      } else if (srcPath) {
        const swap = atomicSwapFile(srcPath, dst, null, Boolean(options.force));
        results.push({ target: basename(dst), source: basename(srcPath), changed: swap.changed });
        appliedAny = true;
      } else {
        results.push({ target: basename(dst), source: null, changed: false });
      }
    }

    return {
      applied: appliedAny,
      requestedState,
      effectiveState,
      showComposerPet,
      targets: results
    };
  }

  return {
    pluginId,
    pluginRoot,
    getPaths: pathsFor,
    readSettings,
    writeSettings,
    updateSettings,
    readHookState,
    writeHookState,
    updateHookState,
    readCustomQuotes,
    writeCustomQuotes,
    addCustomQuote,
    removeCustomQuote,
    readThemeBackup,
    writeThemeBackup,
    ensureThemeBackup,
    readThemeFile,
    writeThemeFileAtomic,
    restoreThemeFromBackup,
    applyComposerState
  };
}

const defaultStore = createStateStore({ pluginId: PLUGIN_ID, pluginRoot: PLUGIN_ROOT });

export const readSettings = defaultStore.readSettings;
export const writeSettings = defaultStore.writeSettings;
export const updateSettings = defaultStore.updateSettings;
export const readHookState = defaultStore.readHookState;
export const writeHookState = defaultStore.writeHookState;
export const updateHookState = defaultStore.updateHookState;
export const readCustomQuotes = defaultStore.readCustomQuotes;
export const writeCustomQuotes = defaultStore.writeCustomQuotes;
export const addCustomQuote = defaultStore.addCustomQuote;
export const removeCustomQuote = defaultStore.removeCustomQuote;
export const readThemeBackup = defaultStore.readThemeBackup;
export const writeThemeBackup = defaultStore.writeThemeBackup;
export const ensureThemeBackup = defaultStore.ensureThemeBackup;
export const readThemeFile = defaultStore.readThemeFile;
export const writeThemeFileAtomic = defaultStore.writeThemeFileAtomic;
export const restoreThemeFromBackup = defaultStore.restoreThemeFromBackup;
export const applyComposerState = defaultStore.applyComposerState;
