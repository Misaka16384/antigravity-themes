#!/usr/bin/env node
/**
 * Native 6-hook companion state engine for Mortis · Ave Mujica.
 * Subscribes to SessionStart, PreInvocation, PreToolUse, PostToolUse, PostInvocation, Stop.
 *
 * Strictly observer-only:
 *   - Consumes stdin silently and emits ZERO stdout/stderr so hooks never interfere with the agent.
 *   - Persists only metadata/counters (never prompt text, tool arguments, or tool outputs).
 *   - Respects settings.pinnedState & settings.showComposerPet while still recording live telemetry.
 */
import { readFileSync, realpathSync } from 'node:fs';
import process from 'node:process';
import { fileURLToPath } from 'node:url';
import {
  DEFAULT_HOOK_STATE,
  DEFAULT_SETTINGS,
  PLUGIN_ID,
  PLUGIN_ROOT,
  applyComposerState,
  isValidState,
  normalizeHookState,
  normalizeSettings,
  readSettings,
  updateHookState
} from './state-store.mjs';
import { resolveHookAppDataDir } from './telemetry.mjs';

export const HOOK_EVENTS = Object.freeze([
  'SessionStart',
  'PreInvocation',
  'PreToolUse',
  'PostToolUse',
  'PostInvocation',
  'Stop'
]);
const HOOK_EVENT_SET = new Set(HOOK_EVENTS);
const WORK_STATES = new Set(['working', 'terminal', 'reading']);
const VALID_CONVERSATION_ID = /^[a-zA-Z0-9_-]{1,128}$/;

const TERMINAL_TOOL_RE = /(?:^|[_./-])(?:run_command|bash|shell|terminal|exec|powershell|pwsh|cmd|send_command_input|command_status|manage_task)(?:$|[_./-])|^(?:run_terminal|exec_command|run_shell)/i;
const READING_TOOL_RE = /(?:^|[_./-])(?:read_file|read|search|grep|find|list|web|fetch|view|glob|browse|outline|lookup|inspect|stat|ls)(?:$|[_./-])|^(?:read_|view_|list_|search_|grep_|find_|web_|fetch_|open_url|open_page|get_skill)/i;

export function normalizeToolName(raw) {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!trimmed || trimmed.length > 160 || !/^[\w.:/-]+$/.test(trimmed)) return null;
  return trimmed.toLowerCase().replace(/^(?:client:|mcp:[^:]+:|default_api:|cortex_step_type_)+/, '');
}

export function classifyToolState(toolName) {
  const tool = normalizeToolName(toolName);
  if (!tool) return 'working';
  if (TERMINAL_TOOL_RE.test(tool)) return 'terminal';
  if (READING_TOOL_RE.test(tool)) return 'reading';
  return 'working';
}

export function isFailedPayload(payload) {
  if (!payload || typeof payload !== 'object') return false;
  const err = payload.error ?? payload.toolResult?.error ?? payload.tool_result?.error;
  if (typeof err === 'string' ? err.trim().length > 0 : Boolean(err)) return true;
  if (payload.canceled === true || payload.cancelled === true) return true;
  const exitCode = payload.exitCode ?? payload.exitStatus ?? payload.exit_code ??
    payload.toolResult?.exitCode ?? payload.toolResult?.exit_code ??
    payload.tool_result?.exitCode ?? payload.tool_result?.exit_code;
  if (exitCode !== undefined && exitCode !== null && exitCode !== '' &&
      Number.isFinite(Number(exitCode)) && Number(exitCode) !== 0) {
    return true;
  }
  const stopReason = String(payload.terminationReason ?? payload.termination_reason ?? '')
    .toUpperCase()
    .replace(/^EXECUTOR_TERMINATION_REASON_/, '');
  if (stopReason && /(?:ERROR|CANCEL|FAIL|^MAX_|TERMINAL_CUSTOM_HOOK)/.test(stopReason)) {
    return true;
  }
  return false;
}

function sanitizeFailureCode(payload) {
  if (payload?.canceled === true || payload?.cancelled === true) return 'canceled';
  const exitCode = payload?.exitCode ?? payload?.exitStatus ?? payload?.exit_code ??
    payload?.toolResult?.exitCode ?? payload?.toolResult?.exit_code ??
    payload?.tool_result?.exitCode ?? payload?.tool_result?.exit_code;
  if (exitCode !== undefined && exitCode !== null && exitCode !== '' &&
      Number.isFinite(Number(exitCode)) && Number(exitCode) !== 0) {
    return `exit_${Number(exitCode)}`;
  }
  const stopReason = String(payload?.terminationReason ?? payload?.termination_reason ?? '')
    .toUpperCase()
    .replace(/^EXECUTOR_TERMINATION_REASON_/, '');
  if (stopReason && /(?:ERROR|CANCEL|FAIL|^MAX_|TERMINAL_CUSTOM_HOOK)/.test(stopReason)) {
    return stopReason.toLowerCase().slice(0, 64);
  }
  return 'error';
}

export function isNightRoutine(settings = DEFAULT_SETTINGS, now = Date.now(), localHour) {
  if (settings?.routineOverride === 'night') return true;
  if (settings?.routineOverride === 'day') return false;
  if (settings?.routineEnabled === false) return false;
  const hour = Number.isInteger(localHour) ? localHour : new Date(now).getHours();
  return hour >= 22 || hour <= 5;
}

function resolveComposerState(liveState, settings) {
  if (settings.showComposerPet === false) return 'empty';
  if (settings.autoMode === false && isValidState(settings.pinnedState)) {
    return settings.pinnedState;
  }
  return liveState;
}

function normalizeOptions(optionsOrSettings, nowArg) {
  if (optionsOrSettings && typeof optionsOrSettings === 'object' &&
      ('autoMode' in optionsOrSettings || 'routineEnabled' in optionsOrSettings ||
       'pinnedState' in optionsOrSettings || 'showComposerPet' in optionsOrSettings)) {
    return {
      settings: normalizeSettings(optionsOrSettings),
      now: typeof nowArg === 'number' ? nowArg : Date.now(),
      localHour: undefined,
      env: process.env
    };
  }
  const opts = optionsOrSettings && typeof optionsOrSettings === 'object' ? optionsOrSettings : {};
  return {
    settings: normalizeSettings(opts.settings ?? DEFAULT_SETTINGS),
    now: typeof opts.now === 'number' ? opts.now : (typeof nowArg === 'number' ? nowArg : Date.now()),
    localHour: Number.isInteger(opts.localHour) ? opts.localHour : undefined,
    env: opts.env ?? process.env
  };
}

/**
 * Pure state-transition function for all 6 Antigravity lifecycle hooks.
 *
 * Signature:
 *   computeNextState(payload, previousState?, { settings?, now?, localHour?, env? }?)
 *   (also accepts computeNextState(payload, previousState, settings, now))
 */
export function computeNextState(payload, previousState = null, optionsOrSettings = {}, nowArg) {
  if (!payload || typeof payload !== 'object') return null;
  const event = String(payload.hookEventName ?? payload.event ?? '').trim();
  if (!HOOK_EVENT_SET.has(event)) return null;

  const { settings, now, localHour, env } = normalizeOptions(optionsOrSettings, nowArg);
  const rawPrev = previousState ? normalizeHookState(previousState, PLUGIN_ID) : { ...DEFAULT_HOOK_STATE };

  const rawConvId = payload.conversationId ?? payload.conversation_id;
  const payloadConvId = typeof rawConvId === 'string' && VALID_CONVERSATION_ID.test(rawConvId)
    ? rawConvId : null;
  const sameConversation = !rawPrev.conversationId || !payloadConvId || rawPrev.conversationId === payloadConvId;
  const prev = sameConversation ? rawPrev : { ...DEFAULT_HOOK_STATE };

  const conversationId = payloadConvId ?? prev.conversationId ?? null;
  const appDataDir = resolveHookAppDataDir(payload, env) ?? prev.appDataDir ?? null;
  const payloadModel = typeof payload.modelName === 'string' && payload.modelName.trim()
    ? payload.modelName.trim()
    : (typeof payload.model === 'string' && payload.model.trim() ? payload.model.trim() : null);
  const modelName = payloadModel ?? prev.modelName ?? null;
  const rawToolName = payload.toolCall?.name ?? payload.tool_call?.name ?? payload.toolName ?? null;
  const tool = normalizeToolName(rawToolName);

  const restState = () => (isNightRoutine(settings, now, localHour) ? 'sleeping' : 'idle');

  let state = prev.state || 'idle';
  let lastTool = prev.lastTool ?? null;
  let lastError = prev.lastError ?? null;
  let turnStartedAt = prev.turnStartedAt ?? null;
  let turnDurationMs = prev.turnDurationMs ?? 0;
  let turnToolCount = prev.turnToolCount ?? 0;
  let sessionTurns = prev.sessionTurns ?? 0;

  switch (event) {
    case 'SessionStart': {
      state = restState();
      lastTool = null;
      lastError = null;
      turnStartedAt = null;
      turnDurationMs = 0;
      turnToolCount = 0;
      sessionTurns = 0;
      break;
    }

    case 'PreInvocation': {
      state = 'working';
      lastError = null;
      turnStartedAt = now;
      turnDurationMs = 0;
      turnToolCount = 0;
      sessionTurns = (prev.sessionTurns ?? 0) + 1;
      break;
    }

    case 'PreToolUse': {
      state = classifyToolState(tool);
      lastTool = tool ?? prev.lastTool ?? null;
      lastError = null;
      if (turnStartedAt === null) turnStartedAt = now;
      turnToolCount = (prev.turnToolCount ?? 0) + 1;
      turnDurationMs = Math.max(0, Math.trunc(now - turnStartedAt));
      break;
    }

    case 'PostToolUse': {
      if (tool) lastTool = tool;
      if (turnStartedAt === null) turnStartedAt = now;
      turnDurationMs = Math.max(0, Math.trunc(now - turnStartedAt));
      if (isFailedPayload(payload)) {
        state = 'failed';
        lastError = sanitizeFailureCode(payload);
      } else {
        state = WORK_STATES.has(prev.state) ? prev.state : classifyToolState(lastTool);
        lastError = null;
      }
      break;
    }

    case 'PostInvocation': {
      if (turnStartedAt === null) turnStartedAt = now;
      turnDurationMs = Math.max(0, Math.trunc(now - turnStartedAt));
      if (isFailedPayload(payload)) {
        state = 'failed';
        lastError = sanitizeFailureCode(payload);
      } else {
        state = WORK_STATES.has(prev.state) ? prev.state : 'working';
        lastError = null;
      }
      break;
    }

    case 'Stop': {
      const elapsed = turnStartedAt !== null ? Math.max(0, Math.trunc(now - turnStartedAt)) : 0;
      const payloadDurRaw = payload.turnDurationMs ?? payload.durationMs;
      const payloadDuration = Number.isFinite(Number(payloadDurRaw)) && Number(payloadDurRaw) >= 0
        ? Math.trunc(Number(payloadDurRaw))
        : 0;
      turnDurationMs = Math.max(elapsed, payloadDuration, prev.turnDurationMs ?? 0);
      turnStartedAt = null;
      if (isFailedPayload(payload)) {
        state = 'failed';
        lastError = sanitizeFailureCode(payload);
      } else if (turnToolCount >= 3 || turnDurationMs >= 15_000) {
        state = 'celebrate';
        lastError = null;
      } else {
        state = restState();
        lastError = null;
      }
      break;
    }

    default:
      return null;
  }

  return {
    pluginId: PLUGIN_ID,
    state,
    composerState: resolveComposerState(state, settings),
    lastEvent: event,
    conversationId,
    appDataDir,
    modelName,
    lastTool,
    lastError,
    turnStartedAt,
    turnDurationMs,
    turnToolCount,
    sessionTurns,
    updatedAt: Math.trunc(now),
    revision: (rawPrev.revision ?? 0) + 1
  };
}

export function runHookFromPayload(payload, {
  pluginRoot = PLUGIN_ROOT,
  runtimeDir,
  now = Date.now(),
  localHour,
  env = process.env
} = {}) {
  const settings = readSettings(runtimeDir);
  let computed = null;
  const nextState = updateHookState(prev => {
    computed = computeNextState(payload, prev, { settings, now, localHour, env });
    return computed;
  }, runtimeDir);

  if (!computed) return null;

  const swapResult = applyComposerState(pluginRoot, nextState.composerState, {
    showComposerPet: settings.showComposerPet,
    runtimeDir
  });
  return { state: nextState, settings, swap: swapResult };
}

const isDirectCli = (() => {
  if (!process.argv[1]) return false;
  try {
    return realpathSync(process.argv[1]) === realpathSync(fileURLToPath(import.meta.url));
  } catch {
    return false;
  }
})();

if (isDirectCli) {
  try {
    const raw = readFileSync(0, 'utf8').trim();
    if (raw) {
      const payload = JSON.parse(raw);
      runHookFromPayload(payload);
    }
  } catch {
    // Silent observer: never emit stdout/stderr or non-zero exit codes.
  }
}
