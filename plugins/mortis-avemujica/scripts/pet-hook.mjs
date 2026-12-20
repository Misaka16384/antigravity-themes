#!/usr/bin/env node
/**
 * Reactive pet state-machine hook for Mortis · Ave Mujica (Dark + Light).
 * Atomically swaps prebuilt idle / working / failed chatColumn SVGs in ~15ms
 * with debouncing so repeated invocations never flicker or block the agent loop.
 */
import fs from 'node:fs';
import path from 'node:path';
import process from 'node:process';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ASSETS_DIR = path.resolve(__dirname, '..', 'assets');
const STATES_DIR = path.join(ASSETS_DIR, 'states');
const STATE_FILE = path.join(STATES_DIR, '.current_state');

function readPayload() {
  try {
    const raw = fs.readFileSync(0, 'utf8').trim();
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

function readCurrentState() {
  try {
    return fs.readFileSync(STATE_FILE, 'utf8').trim();
  } catch {
    return '';
  }
}

function atomicSwap(src, dst) {
  if (!fs.existsSync(src)) return;
  const tmp = path.join(ASSETS_DIR, `.${path.basename(dst)}.${process.pid}.tmp`);
  try {
    fs.copyFileSync(src, tmp);
    fs.renameSync(tmp, dst);
  } catch {
    try { fs.unlinkSync(tmp); } catch {}
    try { fs.copyFileSync(src, dst); } catch {}
  }
}

function main() {
  const payload = readPayload();
  const ev = String(payload.hookEventName || '');
  const errStr = String(payload.error || '').trim();
  const term = String(payload.terminationReason || '').toUpperCase();
  const cur = readCurrentState();

  let target = null;
  if (ev === 'PreInvocation') {
    target = 'working';
  } else if (ev === 'PostToolUse') {
    if (errStr) {
      target = 'failed';
    } else if (cur === 'failed') {
      target = 'working';
    }
  } else if (ev === 'Stop') {
    target = (term === 'ERROR' || errStr) ? 'failed' : 'idle';
  }

  if (target && target !== cur) {
    atomicSwap(path.join(STATES_DIR, `dark-${target}.svg`), path.join(ASSETS_DIR, 'chat-column-dark.svg'));
    atomicSwap(path.join(STATES_DIR, `light-${target}.svg`), path.join(ASSETS_DIR, 'chat-column-light.svg'));
    try {
      fs.writeFileSync(STATE_FILE, target, 'utf8');
    } catch {}
  }

  process.stdout.write('{}\n');
  process.exit(0);
}

try {
  main();
} catch {
  process.stdout.write('{}\n');
  process.exit(0);
}
