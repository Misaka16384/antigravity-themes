/**
 * Zero-dependency, strictly local & read-only telemetry reader for Antigravity themes studio.
 *
 * Provides:
 *   - readQuota(force, options): invokes `agy usage --json` with 15-min cache & 20-min stale fallback
 *   - readContextTelemetry(hookState, options): combines hook-state counters with local
 *     transcript token/cache metadata without ever reading or persisting prompt text
 */
import { execFile } from 'node:child_process';
import {
  accessSync,
  closeSync,
  constants,
  openSync,
  readdirSync,
  readFileSync,
  readSync,
  statSync
} from 'node:fs';
import { homedir } from 'node:os';
import { basename, dirname, isAbsolute, join, posix, resolve, win32 } from 'node:path';

export const QUOTA_CACHE_TTL_MS = 15 * 60_000;
export const QUOTA_STALE_TTL_MS = 20 * 60_000;
// Real `agy usage --json` takes ~6.5–8.5s on Windows; callers/tests can override timeoutMs.
export const DEFAULT_QUOTA_TIMEOUT_MS = 12_000;

const MAX_FULL_TRANSCRIPT_BYTES = 8 * 1024 * 1024;
const TRANSCRIPT_TAIL_BYTES = 512 * 1024;
const LATEST_SCAN_CACHE_MS = 2000;
const FALLBACK_CONTEXT_LIMIT = 512_000;

const CHILD_ENV_ALLOWLIST = new Set([
  'HOME', 'USER', 'LOGNAME', 'USERPROFILE', 'USERNAME', 'HOMEDRIVE', 'HOMEPATH',
  'APPDATA', 'LOCALAPPDATA', 'SYSTEMROOT', 'WINDIR', 'PROGRAMDATA',
  'TMPDIR', 'TMP', 'TEMP',
  'XDG_CONFIG_HOME', 'XDG_DATA_HOME', 'XDG_CACHE_HOME', 'XDG_STATE_HOME', 'XDG_RUNTIME_DIR',
  'DBUS_SESSION_BUS_ADDRESS',
  'LANG', 'LANGUAGE', 'LC_ALL', 'LC_CTYPE', 'TZ',
  'HTTP_PROXY', 'HTTPS_PROXY', 'ALL_PROXY', 'NO_PROXY',
  'http_proxy', 'https_proxy', 'all_proxy', 'no_proxy', 'SSL_CERT_FILE', 'SSL_CERT_DIR'
]);

const BUCKET_WINDOW_KEYS = {
  'gemini-5h': 'gemini5h',
  'gemini-weekly': 'geminiWeekly',
  '3p-5h': 'claude5h',
  '3p-weekly': 'claudeWeekly'
};

let quotaCache = null; // { result, fetchedAt }
let inFlightQuota = null;
const transcriptStatsCache = new Map(); // path -> { key, stats }
let latestConversationCache = null; // { scope, at, id, brain, appDataDir }

export function clearQuotaCache() {
  quotaCache = null;
  inFlightQuota = null;
  transcriptStatsCache.clear();
  latestConversationCache = null;
}

function statSafe(filePath) {
  try {
    return statSync(filePath, { throwIfNoEntry: false });
  } catch {
    return undefined;
  }
}

function isPlatformAbsolute(filePath, platform = process.platform) {
  if (typeof filePath !== 'string' || !filePath) return false;
  if (platform !== 'win32') return posix.isAbsolute(filePath);
  return win32.isAbsolute(filePath) && win32.parse(filePath).root.length > 1;
}

function splitAbsolutePathEntries(rawPath, separator, platform) {
  return String(rawPath ?? '')
    .split(separator)
    .map(part => part.trim().replace(/^"+|"+$/g, ''))
    .filter(part => isPlatformAbsolute(part, platform));
}

export function resolveAgyExecutable({
  env = process.env,
  home = homedir(),
  platform = process.platform
} = {}) {
  const isWin = platform === 'win32';
  const configured = typeof env.AGY_BIN === 'string' ? env.AGY_BIN.trim() : '';
  if (isPlatformAbsolute(configured, platform)) {
    try {
      if (statSync(configured).isFile()) {
        accessSync(configured, isWin ? constants.F_OK : constants.X_OK);
        return configured;
      }
    } catch {}
  }

  const pathApi = isWin ? win32 : posix;
  const exeName = isWin ? 'agy.exe' : 'agy';
  const pathDirs = splitAbsolutePathEntries(
    env.PATH ?? (isWin ? env.Path : undefined),
    isWin ? ';' : ':',
    platform
  );

  const candidates = [];
  if (isWin) {
    if (isPlatformAbsolute(env.USERPROFILE, platform)) {
      candidates.push(pathApi.join(env.USERPROFILE, '.gemini', 'bin'));
    }
    if (isPlatformAbsolute(home, platform)) {
      candidates.push(pathApi.join(home, '.gemini', 'bin'));
      candidates.push(pathApi.join(home, 'AppData', 'Local', 'agy', 'bin'));
    }
    if (isPlatformAbsolute(env.LOCALAPPDATA, platform)) {
      candidates.push(pathApi.join(env.LOCALAPPDATA, 'agy', 'bin'));
    }
  } else {
    if (isPlatformAbsolute(home, platform)) {
      candidates.push(pathApi.join(home, '.gemini', 'bin'));
      candidates.push(pathApi.join(home, '.local', 'bin'));
    }
    if (platform === 'darwin') candidates.push('/opt/homebrew/bin');
    candidates.push('/usr/local/bin');
  }

  for (const dir of new Set([...pathDirs, ...candidates])) {
    const full = pathApi.join(dir, exeName);
    try {
      if (statSync(full).isFile()) {
        accessSync(full, isWin ? constants.F_OK : constants.X_OK);
        return full;
      }
    } catch {}
  }
  return null;
}

function execFileWithDeadline(command, args, { timeout, signal, ...options }) {
  return new Promise((resolvePromise, rejectPromise) => {
    if (signal?.aborted) {
      rejectPromise(Object.assign(new Error('Quota command aborted'), { killed: true, code: 'ABORT_ERR' }));
      return;
    }
    let settled = false;
    let terminatedError = null;
    let forceTimer = null;
    const timeoutError = Object.assign(new Error('Quota command timed out'), { killed: true, code: 'ETIMEDOUT' });
    const abortError = Object.assign(new Error('Quota command aborted'), { killed: true, code: 'ABORT_ERR' });

    const finish = (err, value) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      clearTimeout(forceTimer);
      signal?.removeEventListener('abort', onAbort);
      if (err) rejectPromise(err);
      else resolvePromise(value);
    };

    const terminate = reason => {
      if (terminatedError) return;
      terminatedError = reason;
      clearTimeout(timer);
      signal?.removeEventListener('abort', onAbort);
      try { child.kill('SIGTERM'); } catch {}
      forceTimer = setTimeout(() => {
        try { child.kill('SIGKILL'); } catch {}
        child.stdout?.destroy();
        child.stderr?.destroy();
        finish(terminatedError);
      }, 250);
    };

    const onAbort = () => terminate(abortError);

    const child = execFile(command, args, options, (error, stdout, stderr) => {
      if (terminatedError) {
        finish(terminatedError);
      } else if (error) {
        if (stderr && !error.stderr) error.stderr = stderr;
        finish(error);
      } else {
        finish(null, { stdout, stderr });
      }
    });

    const timer = setTimeout(() => terminate(timeoutError), timeout);
    signal?.addEventListener('abort', onAbort, { once: true });
  });
}

function normalizeGroupId(name, buckets) {
  const bucketIds = buckets.map(b => b.id).join(' ');
  if (/gemini/i.test(name) || /gemini-/i.test(bucketIds)) return 'gemini';
  if (/claude|gpt|3p/i.test(name) || /3p-/i.test(bucketIds)) return 'claude';
  return String(name || 'other')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '') || 'other';
}

function bucketSortRank(windowName) {
  if (windowName === '5h') return 0;
  if (windowName === 'weekly') return 1;
  return 2;
}

export function parseQuotaPayload(payload) {
  if (!payload || typeof payload !== 'object') {
    return { available: false, groups: [], windows: {}, error: 'invalid_response' };
  }
  const commandData = payload?.command?.name === 'usage' ? payload?.command?.data : payload?.data;
  const rawGroups = Array.isArray(commandData?.groups) ? commandData.groups : null;
  if (payload.status && payload.status !== 'SUCCESS' && !rawGroups) {
    return { available: false, groups: [], windows: {}, error: String(payload.status).toLowerCase() };
  }
  if (!rawGroups) {
    return { available: false, groups: [], windows: {}, error: 'invalid_response' };
  }

  const groups = [];
  const windows = {};

  for (const rawGroup of rawGroups) {
    if (!rawGroup || typeof rawGroup !== 'object') continue;
    const rawBuckets = Array.isArray(rawGroup.buckets) ? rawGroup.buckets : [];
    const buckets = [];
    for (const rawBucket of rawBuckets) {
      if (!rawBucket || rawBucket.disabled === true) continue;
      const fraction = Number(rawBucket.remaining_fraction);
      if (!Number.isFinite(fraction) || fraction < 0 || fraction > 1) continue;
      const parsedReset = typeof rawBucket.reset_time === 'string' ? Date.parse(rawBucket.reset_time) : NaN;
      const resetTime = Number.isFinite(parsedReset) && parsedReset > 0
        ? new Date(parsedReset).toISOString()
        : null;
      const bucketId = typeof rawBucket.id === 'string' ? rawBucket.id : '';
      const windowName = typeof rawBucket.window === 'string' && rawBucket.window
        ? rawBucket.window
        : (bucketId.includes('5h') ? '5h' : bucketId.includes('weekly') ? 'weekly' : 'unknown');
      const percent = Math.round(fraction * 100);
      buckets.push({
        id: bucketId,
        name: typeof rawBucket.name === 'string' && rawBucket.name ? rawBucket.name : windowName,
        window: windowName,
        remainingFraction: fraction,
        remainingPercent: percent,
        resetTime,
        description: typeof rawBucket.description === 'string' ? rawBucket.description : ''
      });

      const windowKey = BUCKET_WINDOW_KEYS[bucketId];
      if (windowKey) {
        const prev = windows[windowKey];
        if (!prev || fraction < prev.fraction ||
            (fraction === prev.fraction && resetTime && (!prev.resetTime || resetTime < prev.resetTime))) {
          windows[windowKey] = { fraction, percent, resetTime };
        }
      }
    }
    if (buckets.length > 0) {
      buckets.sort((a, b) => bucketSortRank(a.window) - bucketSortRank(b.window));
      const groupName = typeof rawGroup.name === 'string' && rawGroup.name ? rawGroup.name : 'Models';
      groups.push({
        id: normalizeGroupId(groupName, buckets),
        name: groupName,
        description: typeof rawGroup.description === 'string' ? rawGroup.description : '',
        buckets
      });
    }
  }

  if (groups.length === 0) {
    return { available: false, groups: [], windows: {}, error: 'empty_quota' };
  }
  return { available: true, groups, windows, error: null };
}

function classifyExecError(error) {
  if (!error) return 'exec_failed';
  if (error.code === 'ETIMEDOUT' || error.killed) return 'timeout';
  if (error.code === 'ABORT_ERR') return 'aborted';
  if (error.code === 'ENOENT') return 'cli_not_found';
  const detail = `${error.stderr || ''} ${error.message || ''}`;
  if (/429|rate[\s_-]?limit|too many requests|resource_exhausted/i.test(detail)) return 'rate_limited';
  if (/unauth|not logged in|sign in|login|token/i.test(detail)) return 'unauthenticated';
  return 'exec_failed';
}

function buildChildEnv(command, env, platform) {
  const isWin = platform === 'win32';
  const separator = isWin ? ';' : ':';
  const pathApi = isWin ? win32 : posix;
  const childEnv = Object.fromEntries(
    Object.entries(env).filter(([key]) => CHILD_ENV_ALLOWLIST.has(isWin ? key.toUpperCase() : key))
  );
  const pathDirs = splitAbsolutePathEntries(
    env.PATH ?? (isWin ? env.Path : undefined),
    separator,
    platform
  );
  const commandDir = pathApi.dirname(command);
  if (isPlatformAbsolute(commandDir, platform) && !pathDirs.includes(commandDir)) {
    pathDirs.push(commandDir);
  }
  childEnv.PATH = pathDirs.join(separator);
  childEnv.AGY_CLI_DISABLE_AUTO_UPDATE = 'true';
  return childEnv;
}

function staleFallback(now, errorCode) {
  if (quotaCache && now >= quotaCache.fetchedAt && now - quotaCache.fetchedAt < QUOTA_STALE_TTL_MS) {
    return {
      ...quotaCache.result,
      stale: true,
      error: errorCode
    };
  }
  return {
    available: false,
    stale: false,
    groups: [],
    windows: {},
    fetchedAt: quotaCache?.fetchedAt ?? null,
    error: errorCode
  };
}

export async function readQuota(force = false, options = {}) {
  const now = typeof options.now === 'number' ? options.now : Date.now();
  const useCache = options.useCache !== false;

  if (!force && useCache && quotaCache &&
      now >= quotaCache.fetchedAt && now - quotaCache.fetchedAt < QUOTA_CACHE_TTL_MS) {
    return quotaCache.result;
  }

  if (useCache && !options.runFile && inFlightQuota) {
    return inFlightQuota;
  }

  const executeFetch = async () => {
    const env = options.env ?? process.env;
    const home = options.home ?? homedir();
    const platform = options.platform ?? process.platform;
    const command = options.executable === undefined
      ? resolveAgyExecutable({ env, home, platform })
      : options.executable;

    if (!command || !isPlatformAbsolute(command, platform)) {
      return staleFallback(now, 'cli_not_found');
    }

    const runner = options.runFile ?? execFileWithDeadline;
    const timeoutMs = Number.isFinite(options.timeoutMs) && options.timeoutMs > 0
      ? options.timeoutMs
      : DEFAULT_QUOTA_TIMEOUT_MS;

    try {
      const { stdout } = await runner(command, ['usage', '--json'], {
        env: buildChildEnv(command, env, platform),
        timeout: timeoutMs,
        signal: options.signal,
        maxBuffer: 256 * 1024,
        windowsHide: true
      });
      let json;
      try {
        json = JSON.parse(String(stdout ?? '').trim());
      } catch {
        return staleFallback(now, 'invalid_response');
      }
      const parsed = parseQuotaPayload(json);
      if (!parsed.available) {
        return staleFallback(now, parsed.error || 'invalid_response');
      }
      const fetchedAt = typeof options.now === 'number' ? options.now : Date.now();
      const result = {
        available: true,
        stale: false,
        groups: parsed.groups,
        windows: parsed.windows,
        fetchedAt,
        error: null
      };
      if (useCache) {
        quotaCache = { result, fetchedAt };
      }
      return result;
    } catch (error) {
      return staleFallback(now, classifyExecError(error));
    }
  };

  if (!useCache || options.runFile) {
    return executeFetch();
  }

  inFlightQuota = executeFetch().finally(() => {
    inFlightQuota = null;
  });
  return inFlightQuota;
}

// ---------------------------------------------------------------------------
// Context & transcript metadata telemetry (strictly read-only, zero prompt text)
// ---------------------------------------------------------------------------

const VALID_CONVERSATION_ID = /^[a-zA-Z0-9_-]{1,128}$/;

function isConversationId(id) {
  return typeof id === 'string' && VALID_CONVERSATION_ID.test(id);
}

function safeTokenInt(value) {
  return Number.isSafeInteger(value) && value > 0 ? value : 0;
}

export function findHostAppDataDir(candidate) {
  if (typeof candidate !== 'string' || !candidate || !isAbsolute(candidate)) return null;
  for (let current = resolve(candidate); ; current = dirname(current)) {
    if (statSafe(join(current, 'brain'))?.isDirectory()) return current;
    const base = basename(current);
    if (base === 'sidecar_data' || base === 'brain') return dirname(current);
    const parent = dirname(current);
    if (parent === current) return null;
  }
}

export function resolveHookAppDataDir(payload, env = process.env) {
  for (const candidate of [payload?.transcriptPath, payload?.artifactDirectoryPath]) {
    const found = findHostAppDataDir(candidate);
    if (found) return found;
  }
  const id = payload?.conversationId ?? payload?.conversation_id;
  if (env?.ANTIGRAVITY_CONVERSATION_ID && id && env.ANTIGRAVITY_CONVERSATION_ID !== id) {
    return null;
  }
  for (const candidate of [env?.ANTIGRAVITY_APP_DATA_DIR, env?.ANTIGRAVITY_EXECUTABLE_DATA_DIR]) {
    const found = findHostAppDataDir(candidate);
    if (found) return found;
  }
  return typeof env?.ANTIGRAVITY_APP_DATA_DIR === 'string' && isAbsolute(env.ANTIGRAVITY_APP_DATA_DIR)
    ? resolve(env.ANTIGRAVITY_APP_DATA_DIR)
    : null;
}

function resolveAppDataDir(hookState, options) {
  if (typeof options.appDataDir === 'string' && isAbsolute(options.appDataDir)) {
    return resolve(options.appDataDir);
  }
  if (typeof hookState?.appDataDir === 'string' && isAbsolute(hookState.appDataDir)) {
    return resolve(hookState.appDataDir);
  }
  const env = options.env ?? process.env;
  for (const candidate of [env.ANTIGRAVITY_APP_DATA_DIR, env.ANTIGRAVITY_EXECUTABLE_DATA_DIR]) {
    const found = findHostAppDataDir(candidate);
    if (found) return found;
  }
  const home = options.home ?? homedir();
  const defaultDir = join(home, '.gemini', 'antigravity');
  if (statSafe(join(defaultDir, 'brain'))?.isDirectory()) return defaultDir;
  return null;
}

function locateTranscriptFile(brainDir, conversationId) {
  if (!brainDir || !isConversationId(conversationId)) return null;
  const logsDir = join(brainDir, conversationId, '.system_generated', 'logs');
  for (const name of ['transcript.jsonl', 'transcript_full.jsonl']) {
    const full = join(logsDir, name);
    const info = statSafe(full);
    if (info?.isFile()) return { path: full, info };
  }
  return null;
}

function findLatestConversation(appDataDir, now) {
  const brainDir = join(appDataDir, 'brain');
  if (latestConversationCache && latestConversationCache.scope === brainDir &&
      now >= latestConversationCache.at && now - latestConversationCache.at < LATEST_SCAN_CACHE_MS) {
    return latestConversationCache;
  }
  let best = { scope: brainDir, at: now, id: null, brain: brainDir, appDataDir };
  let bestMtime = -Infinity;
  try {
    for (const entry of readdirSync(brainDir, { withFileTypes: true })) {
      if (!entry.isDirectory() || !isConversationId(entry.name)) continue;
      const found = locateTranscriptFile(brainDir, entry.name);
      if (found && found.info.mtimeMs > bestMtime) {
        bestMtime = found.info.mtimeMs;
        best = { scope: brainDir, at: now, id: entry.name, brain: brainDir, appDataDir };
      }
    }
  } catch {}
  latestConversationCache = best;
  return best;
}

function readTranscriptTextBounded(filePath, size) {
  if (size <= MAX_FULL_TRANSCRIPT_BYTES) {
    return readFileSync(filePath, 'utf8');
  }
  const fd = openSync(filePath, 'r');
  try {
    const start = Math.max(0, size - TRANSCRIPT_TAIL_BYTES);
    const buf = Buffer.allocUnsafe(size - start);
    const bytesRead = readSync(fd, buf, 0, buf.length, start);
    const raw = buf.subarray(0, bytesRead).toString('utf8');
    const firstNewline = raw.indexOf('\n');
    return firstNewline >= 0 ? raw.slice(firstNewline + 1) : raw;
  } finally {
    closeSync(fd);
  }
}

/**
 * Extract strictly numeric token/cache/model metadata from PLANNER_RESPONSE rows.
 * Never reads, inspects, or stores prompt content, thinking text, or tool payloads.
 */
function readTranscriptMetadata(file) {
  if (!file) return null;
  const fingerprint = `${file.info.mtimeMs}:${file.info.size}`;
  const cached = transcriptStatsCache.get(file.path);
  if (cached?.key === fingerprint) return cached.stats;

  let text;
  try {
    text = readTranscriptTextBounded(file.path, file.info.size);
  } catch {
    return null;
  }

  let latestModel = null;
  let latestInput = 0;
  let latestCacheRead = 0;
  let latestOutput = 0;
  let explicitLimit = 0;
  let sessionPrompt = 0;
  let sessionCacheRead = 0;
  let plannerTurns = 0;

  for (const line of text.split('\n')) {
    if (!line || !line.includes('"PLANNER_RESPONSE"')) continue;
    let row;
    try {
      row = JSON.parse(line);
    } catch {
      continue;
    }
    if (row?.type !== 'PLANNER_RESPONSE') continue;
    plannerTurns++;
    if (typeof row.model === 'string' && row.model.trim()) {
      latestModel = row.model.trim();
    }
    const inputTokens = safeTokenInt(row.input_tokens);
    const cacheReadTokens = safeTokenInt(row.cache_read_tokens);
    const outputTokens = safeTokenInt(row.output_tokens);
    const promptTokens = inputTokens + cacheReadTokens;
    const rowLimit = safeTokenInt(row.context_limit) ||
      safeTokenInt(row.context_window) ||
      safeTokenInt(row.max_context_tokens);
    if (rowLimit > 0) explicitLimit = rowLimit;

    if (promptTokens > 0 || outputTokens > 0) {
      latestInput = promptTokens;
      latestCacheRead = cacheReadTokens;
      latestOutput = outputTokens;
      sessionPrompt += promptTokens;
      sessionCacheRead += cacheReadTokens;
    }
  }

  const stats = {
    model: latestModel,
    latestInputTokens: latestInput,
    latestOutputTokens: latestOutput,
    estimatedTokens: latestInput + latestOutput,
    cacheReadTokens: latestCacheRead,
    cacheHitRate: latestInput > 0 ? Number(((latestCacheRead / latestInput) * 100).toFixed(1)) : null,
    sessionCacheHitRate: sessionPrompt > 0 ? Number(((sessionCacheRead / sessionPrompt) * 100).toFixed(1)) : null,
    explicitLimit,
    plannerTurns,
    mtimeMs: file.info.mtimeMs
  };

  transcriptStatsCache.delete(file.path);
  transcriptStatsCache.set(file.path, { key: fingerprint, stats });
  if (transcriptStatsCache.size > 8) {
    transcriptStatsCache.delete(transcriptStatsCache.keys().next().value);
  }
  return stats;
}

export function formatModelLabel(modelName) {
  if (typeof modelName !== 'string' || !modelName.trim()) return '—';
  const raw = modelName.trim();
  const lower = raw.toLowerCase();
  if (lower === 'gemini-pro-orchestrator') return 'Orchestrator (Carbon)';
  if (lower === 'gemini-pro-orchestrator-argon') return 'Orchestrator (Argon)';
  return lower
    .replace(/-(?:minimal|(?:extra-|x)?(?:low|high)|medium|max|tiered|none)$/, '')
    .replace(/^(claude-\w+-\d+)-(\d+)/, '$1.$2')
    .split(/[-_\s]+/)
    .filter(Boolean)
    .map(part => part.charAt(0).toUpperCase() + part.slice(1))
    .join(' ');
}

function inferContextLimit(modelName, explicitLimit) {
  if (explicitLimit > 0) return explicitLimit;
  const lower = String(modelName || '').toLowerCase();
  if (/^(?:gemini|claude|gpt)-/.test(lower) && !lower.includes('orchestrator')) {
    return 256_000;
  }
  return FALLBACK_CONTEXT_LIMIT;
}

export function readContextTelemetry(hookState = null, options = {}) {
  const now = typeof options.now === 'number' ? options.now : Date.now();
  const hs = hookState && typeof hookState === 'object' ? hookState : {};
  const appDataDir = resolveAppDataDir(hs, options);

  let conversationId = isConversationId(hs.conversationId) ? hs.conversationId : null;
  let brainDir = appDataDir ? join(appDataDir, 'brain') : null;

  if (!conversationId && appDataDir && options.scanLatest !== false) {
    const latest = findLatestConversation(appDataDir, now);
    conversationId = latest.id;
  }

  const transcriptFile = (brainDir && conversationId)
    ? locateTranscriptFile(brainDir, conversationId)
    : null;
  const transcript = readTranscriptMetadata(transcriptFile);

  const modelName = (typeof hs.modelName === 'string' && hs.modelName.trim())
    ? hs.modelName.trim()
    : (transcript?.model ?? null);

  let turnDurationMs = Number.isFinite(hs.turnDurationMs) && hs.turnDurationMs >= 0
    ? Math.trunc(hs.turnDurationMs)
    : 0;
  if (Number.isFinite(hs.turnStartedAt) && hs.turnStartedAt > 0 &&
      hs.lastEvent !== 'Stop' && hs.lastEvent !== 'SessionStart') {
    const liveElapsed = now - hs.turnStartedAt;
    if (liveElapsed >= 0 && liveElapsed < 30 * 60_000) {
      turnDurationMs = Math.max(turnDurationMs, Math.trunc(liveElapsed));
    }
  }

  const hasTokens = Boolean(transcript && transcript.estimatedTokens > 0);
  const contextLimit = hasTokens ? inferContextLimit(modelName, transcript.explicitLimit) : null;
  const estimatedTokens = hasTokens ? transcript.estimatedTokens : null;
  const contextPercent = hasTokens && contextLimit
    ? Math.min(100, Number(((estimatedTokens / contextLimit) * 100).toFixed(1)))
    : null;

  const hasHookData = Boolean(hs.lastEvent || hs.conversationId || hs.updatedAt > 0);

  return {
    available: hasHookData || hasTokens,
    transcriptAvailable: hasTokens,
    conversationId,
    modelName,
    modelLabel: formatModelLabel(modelName),
    state: typeof hs.state === 'string' && hs.state ? hs.state : 'idle',
    lastEvent: typeof hs.lastEvent === 'string' ? hs.lastEvent : null,
    lastTool: typeof hs.lastTool === 'string' ? hs.lastTool : null,
    turnToolCount: Number.isSafeInteger(hs.turnToolCount) && hs.turnToolCount >= 0 ? hs.turnToolCount : 0,
    turnDurationMs,
    sessionTurns: Number.isSafeInteger(hs.sessionTurns) && hs.sessionTurns >= 0
      ? hs.sessionTurns
      : (transcript?.plannerTurns ?? 0),
    estimatedTokens,
    contextLimit,
    contextPercent,
    cacheReadTokens: hasTokens ? transcript.cacheReadTokens : null,
    cacheHitRate: hasTokens ? transcript.cacheHitRate : null,
    sessionCacheHitRate: hasTokens ? transcript.sessionCacheHitRate : null,
    plannerTurns: transcript?.plannerTurns ?? 0,
    updatedAt: Math.max(
      Number.isFinite(hs.updatedAt) ? Math.trunc(hs.updatedAt) : 0,
      Number.isFinite(transcript?.mtimeMs) ? Math.trunc(transcript.mtimeMs) : 0
    )
  };
}
