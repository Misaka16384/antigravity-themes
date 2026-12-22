import { normalizeLang, stateLabel, t } from './i18n.mjs';
import { pickQuote } from './quotes.mjs';
import { createSoundEngine } from './sfx.mjs';
import {
  ACCENT_PRESETS,
  computeThemeMetrics,
  parseHexColor,
  stripHexAlpha,
  withHexAlpha
} from './theme-math.mjs';

const $ = (id) => document.getElementById(id);
const WORK_STATES = new Set(['working', 'terminal', 'reading']);

const state = {
  snapshot: null,
  activeTab: 'companion',
  variant: 'dark',
  lang: 'zh',
  toyMode: 'none',
  sfxEnabled: true,
  studioTargetMode: 'dark',
  studioDrafts: { dark: null, light: null },
  lastQuote: '',
  lastVisualKey: '',
  lastObservedState: '',
  pokeTimestamps: [],
  bubbleTimer: null,
  toastTimer: null,
  pollTimer: null,
  refreshingQuota: false,
  urlOverrideVariant: null,
  urlOverrideLang: null
};

const svgUrlCache = new Map();
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
const sound = createSoundEngine(() => Boolean(state.sfxEnabled));

async function request(path, body) {
  const fetcher = window.sidecar?.fetch?.bind(window.sidecar) || window.fetch.bind(window);
  if (body === undefined) {
    return fetcher(path, { method: 'GET' });
  }
  return fetcher(path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body)
  });
}

async function apiJson(path, body) {
  const res = await request(path, body);
  const text = await res.text();
  let parsed = {};
  try {
    parsed = text ? JSON.parse(text) : {};
  } catch {
    parsed = { error: text };
  }
  if (!res.ok) {
    throw new Error(parsed.error || `HTTP ${res.status}`);
  }
  return parsed;
}

function showToast(msg) {
  const el = $('toast');
  if (!el) return;
  el.textContent = msg;
  el.hidden = false;
  clearTimeout(state.toastTimer);
  state.toastTimer = setTimeout(() => {
    el.hidden = true;
  }, 3200);
}

function showBubble(text, tone = 'normal', durationMs = 5200) {
  const settings = state.snapshot?.settings;
  if (settings && settings.showBubbles === false && tone === 'ambient') return;
  const box = $('speech-bubble');
  const line = $('speech-text');
  if (!box || !line || !text) return;
  state.lastQuote = text;
  line.textContent = text;
  box.dataset.tone = tone;
  box.hidden = false;
  // Re-trigger pop animation cleanly
  box.style.animation = 'none';
  void box.offsetWidth;
  box.style.animation = '';
  clearTimeout(state.bubbleTimer);
  state.bubbleTimer = setTimeout(() => {
    box.hidden = true;
  }, durationMs);
}

function triggerPetReactionClass(cls) {
  const frame = $('pet-frame');
  if (!frame || reducedMotion.matches) return;
  frame.classList.remove('react-pet', 'react-tsundere', 'react-toy');
  void frame.offsetWidth;
  frame.classList.add(cls);
}

function spawnBursts(clientX, clientY, kind = 'pet') {
  const layer = $('burst-layer');
  const hit = $('stage-hit');
  if (!layer || !hit || reducedMotion.matches) return;
  const rect = hit.getBoundingClientRect();
  const x = Number.isFinite(clientX) ? clientX - rect.left : rect.width * 0.5;
  const y = Number.isFinite(clientY) ? clientY - rect.top : rect.height * 0.45;

  const palettes = {
    pet_dark: { glyphs: ['♥', '❀', '✦', '♪'], colors: ['#ff6380', '#ffb8c6', '#ffd080', '#ff8298'] },
    pet_light: { glyphs: ['❄', '✦', '❀', '♡'], colors: ['#195e4d', '#1e4f88', '#4da688', '#7e4904'] },
    tsundere: { glyphs: ['!', '💢', '✦', '⚡'], colors: ['#ff5272', '#ffd080', '#ff8298'] },
    pick: { glyphs: ['♪', '♫', '✦', '★'], colors: ['#ff6380', '#ffd080', '#ff96aa'] },
    cucumber: { glyphs: ['✦', '❀', '★', '♪'], colors: ['#58c996', '#195e4d', '#8ef0c2', '#ffd080'] }
  };
  const key = kind === 'pet' ? (state.variant === 'light' ? 'pet_light' : 'pet_dark') : kind;
  const pal = palettes[key] || palettes.pet_dark;
  const count = kind === 'tsundere' ? 8 : 7;

  for (let i = 0; i < count; i++) {
    const node = document.createElement('span');
    node.className = 'burst-particle';
    node.textContent = pal.glyphs[i % pal.glyphs.length];
    node.style.left = `${x}px`;
    node.style.top = `${y}px`;
    node.style.color = pal.colors[i % pal.colors.length];
    const angle = (-Math.PI / 2) + (Math.random() - 0.5) * 1.9;
    const dist = 34 + Math.random() * 44;
    node.style.setProperty('--dx', `${Math.cos(angle) * dist}px`);
    node.style.setProperty('--dy', `${Math.sin(angle) * dist - 14}px`);
    node.style.setProperty('--rot', `${(Math.random() - 0.5) * 48}deg`);
    layer.appendChild(node);
    setTimeout(() => node.remove(), 900);
  }
}

async function loadStageSvg(variant, poseState) {
  const safeVariant = variant === 'light' ? 'light' : 'dark';
  const safeState = poseState || 'idle';
  const key = `${safeVariant}:${safeState}`;
  if (key === state.lastVisualKey) return;
  state.lastVisualKey = key;

  const img = $('pet-img');
  if (!img) return;
  if (svgUrlCache.has(key)) {
    img.src = svgUrlCache.get(key);
    return;
  }

  try {
    const res = await request(`/api/stage-svg?variant=${encodeURIComponent(safeVariant)}&state=${encodeURIComponent(safeState)}`);
    if (!res.ok) return;
    const text = await res.text();
    const blob = new Blob([text], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    svgUrlCache.set(key, url);
    if (state.lastVisualKey === key) {
      img.src = url;
    }
  } catch {
    // Keep previous frame gracefully
  }
}

async function hydrateLogo() {
  const img = $('brand-logo');
  if (!img) return;
  try {
    const res = await request('/assets/logo.svg');
    if (!res.ok) return;
    const text = await res.text();
    const blob = new Blob([text], { type: 'image/svg+xml;charset=utf-8' });
    img.src = URL.createObjectURL(blob);
  } catch {
    // Static fallback already in src
  }
}

function applyTranslations() {
  const lang = normalizeLang(state.lang);
  document.documentElement.lang = lang === 'zh' ? 'zh-CN' : lang;

  for (const el of document.querySelectorAll('[data-i18n]')) {
    const key = el.getAttribute('data-i18n');
    el.textContent = t(lang, key);
  }
  for (const el of document.querySelectorAll('[data-i18n-placeholder]')) {
    const key = el.getAttribute('data-i18n-placeholder');
    el.setAttribute('placeholder', t(lang, key));
  }

  // Update dynamic titles & tooltips
  const sub = $('brand-subtitle');
  if (sub) sub.textContent = t(lang, state.variant === 'light' ? 'modeLight' : 'modeDark');

  const btnVar = $('btn-variant');
  if (btnVar) {
    const tip = t(lang, state.variant === 'light' ? 'switchToDark' : 'switchToLight');
    btnVar.title = tip;
    btnVar.setAttribute('aria-label', tip);
  }

  const btnSfx = $('btn-sfx');
  if (btnSfx) {
    const tip = t(lang, state.sfxEnabled ? 'soundOn' : 'soundOff');
    btnSfx.title = tip;
    btnSfx.setAttribute('aria-label', tip);
  }

  const petCounter = $('pet-counter-pill');
  if (petCounter) petCounter.title = t(lang, 'petCountTitle');

  for (const btn of document.querySelectorAll('.lang-btn')) {
    btn.setAttribute('aria-pressed', String(btn.dataset.lang === lang));
  }

  renderStatusHud();
  renderQuotesList();
  renderTelemetry();
  renderThemeStudio();
}

function setVariantUI(variant) {
  const v = variant === 'light' ? 'light' : 'dark';
  state.variant = v;
  document.documentElement.dataset.variant = v;
  const icon = $('variant-icon');
  if (icon) icon.textContent = v === 'light' ? '❄' : '🌙';
  const sub = $('brand-subtitle');
  if (sub) sub.textContent = t(state.lang, v === 'light' ? 'modeLight' : 'modeDark');
  const btnVar = $('btn-variant');
  if (btnVar) {
    const tip = t(state.lang, v === 'light' ? 'switchToDark' : 'switchToLight');
    btnVar.title = tip;
    btnVar.setAttribute('aria-label', tip);
  }
}

function setSfxUI(enabled) {
  state.sfxEnabled = Boolean(enabled);
  const btn = $('btn-sfx');
  const ico = $('sfx-icon');
  if (btn) {
    btn.setAttribute('aria-pressed', String(state.sfxEnabled));
    const tip = t(state.lang, state.sfxEnabled ? 'soundOn' : 'soundOff');
    btn.title = tip;
    btn.setAttribute('aria-label', tip);
  }
  if (ico) ico.textContent = state.sfxEnabled ? '🔊' : '🔇';
}

function setActiveTab(tab) {
  const valid = ['companion', 'telemetry', 'theme'].includes(tab) ? tab : 'companion';
  state.activeTab = valid;
  for (const btn of document.querySelectorAll('.tab-btn')) {
    btn.setAttribute('aria-selected', String(btn.dataset.tab === valid));
  }
  $('panel-companion').hidden = valid !== 'companion';
  $('panel-telemetry').hidden = valid !== 'telemetry';
  $('panel-theme').hidden = valid !== 'theme';
}

function renderStatusHud() {
  const snap = state.snapshot;
  if (!snap) return;
  const effState = snap.effectiveState || 'idle';
  const settings = snap.settings || {};
  const prefix = settings.autoMode !== false ? t(state.lang, 'autoPrefix') : t(state.lang, 'pinnedPrefix');
  const stText = $('stage-status-text');
  if (stText) stText.textContent = `${prefix} · ${stateLabel(state.lang, effState)}`;
  const dot = $('stage-dot');
  if (dot) dot.dataset.state = effState;

  const hiddenPill = $('composer-hidden-pill');
  if (hiddenPill) hiddenPill.hidden = settings.showComposerPet !== false;

  const petCountVal = $('pet-count-val');
  if (petCountVal) petCountVal.textContent = String(settings.petCount ?? 0);

  // Sync pose buttons
  const activeKey = settings.autoMode !== false ? 'auto' : (settings.pinnedState || 'idle');
  for (const btn of document.querySelectorAll('.pose-btn')) {
    btn.setAttribute('aria-pressed', String(btn.dataset.pose === activeKey));
  }

  // Sync toggles
  const tComp = $('toggle-composer-pet');
  if (tComp) tComp.checked = settings.showComposerPet !== false;
  const tNight = $('toggle-night-routine');
  if (tNight) tNight.checked = settings.routineEnabled !== false;
  const tBub = $('toggle-bubbles');
  if (tBub) tBub.checked = settings.showBubbles !== false;

  // Sync toy pills
  state.toyMode = settings.toyMode || 'none';
  for (const btn of document.querySelectorAll('.toy-btn')) {
    btn.setAttribute('aria-pressed', String(btn.dataset.toy === state.toyMode));
  }
  const hit = $('stage-hit');
  if (hit) hit.dataset.toyActive = String(state.toyMode !== 'none');
}

function triggerLabelKey(trigger) {
  const map = {
    any: 'triggerAny',
    pet: 'triggerPet',
    working: 'triggerWorking',
    terminal: 'triggerTerminal',
    reading: 'triggerReading',
    celebrate: 'triggerCelebrate',
    failed: 'triggerFailed',
    idle: 'triggerIdle',
    sleeping: 'triggerSleeping',
    toy: 'triggerToy'
  };
  return map[trigger] || 'triggerAny';
}

function renderQuotesList() {
  const listEl = $('quotes-list');
  const emptyEl = $('quotes-empty');
  const badge = $('quotes-count-badge');
  if (!listEl || !emptyEl) return;

  const quotes = Array.isArray(state.snapshot?.customQuotes) ? state.snapshot.customQuotes : [];
  if (badge) badge.textContent = String(quotes.length);
  listEl.replaceChildren();
  emptyEl.hidden = quotes.length > 0;

  for (const item of quotes) {
    const li = document.createElement('li');
    li.className = 'quote-item';

    const tag = document.createElement('span');
    tag.className = 'quote-tag';
    tag.textContent = t(state.lang, triggerLabelKey(item.state || item.trigger || 'any'));

    const body = document.createElement('span');
    body.className = 'quote-body';
    body.textContent = item.text;

    const del = document.createElement('button');
    del.type = 'button';
    del.className = 'quote-del';
    del.textContent = t(state.lang, 'quoteDelete');
    del.addEventListener('click', () => void removeCustomQuote(item.id));

    li.append(tag, body, del);
    listEl.appendChild(li);
  }
}

function formatResetCountdown(resetIso) {
  if (!resetIso) return '';
  const ts = Date.parse(resetIso);
  if (!Number.isFinite(ts)) return String(resetIso);
  const diffMs = ts - Date.now();
  if (diffMs <= 0) return '0m';
  const totalMin = Math.floor(diffMs / 60000);
  const d = Math.floor(totalMin / 1440);
  const h = Math.floor((totalMin % 1440) / 60);
  const m = totalMin % 60;
  if (d > 0) return `${d}d ${h}h`;
  if (h > 0) return `${h}h ${m}m`;
  return `${m}m`;
}

function formatRelativeTime(ts) {
  if (!ts) return t(state.lang, 'quotaNever');
  const d = new Date(ts);
  if (Number.isNaN(d.getTime())) return t(state.lang, 'quotaNever');
  return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
}

function formatCompactNum(n) {
  const num = Number(n);
  if (!Number.isFinite(num)) return '—';
  if (num >= 1_000_000) return `${(num / 1_000_000).toFixed(2)}M`;
  if (num >= 1_000) return `${(num / 1_000).toFixed(1)}k`;
  return String(Math.round(num));
}

function renderTelemetry() {
  const snap = state.snapshot;
  if (!snap) return;
  const settings = snap.settings || {};
  const showQuota = settings.showQuotaCard !== false;
  const showContext = settings.showContextCard !== false;

  $('vis-quota-btn')?.setAttribute('aria-pressed', String(showQuota));
  $('vis-context-btn')?.setAttribute('aria-pressed', String(showContext));
  $('quota-card').hidden = !showQuota;
  $('quota-hidden-note').hidden = showQuota;
  $('context-card').hidden = !showContext;
  $('context-hidden-note').hidden = showContext;

  // Quota Card
  const quota = snap.quota || { available: false, groups: [] };
  const updEl = $('quota-updated-text');
  if (updEl) {
    updEl.textContent = quota.fetchedAt
      ? `${t(state.lang, 'quotaUpdated')} ${formatRelativeTime(quota.fetchedAt)}`
      : t(state.lang, 'quotaNever');
  }

  const groupsWrap = $('quota-groups');
  const unavailBox = $('quota-unavailable');
  groupsWrap.replaceChildren();

  const groups = Array.isArray(quota.groups) ? quota.groups : [];
  if (!quota.available || groups.length === 0) {
    unavailBox.hidden = false;
    const errEl = $('quota-error-detail');
    if (errEl) {
      errEl.textContent = quota.error
        ? `${t(state.lang, 'quotaUnavailableHint')} (${quota.error})`
        : t(state.lang, 'quotaUnavailableHint');
    }
  } else {
    unavailBox.hidden = true;
    for (const grp of groups) {
      const box = document.createElement('div');
      box.className = 'quota-group-box';

      const heading = document.createElement('div');
      heading.className = 'quota-group-name';
      heading.textContent = grp.name || grp.label || grp.family || 'Model Pool';
      box.appendChild(heading);

      const windows = Array.isArray(grp.buckets)
        ? grp.buckets
        : Array.isArray(grp.windows)
          ? grp.windows
          : Array.isArray(grp.rows)
            ? grp.rows
            : [];

      for (const win of windows) {
        const pct = win.remainingPercent !== undefined && win.remainingPercent !== null
          ? Number(win.remainingPercent)
          : win.remainingPct !== undefined && win.remainingPct !== null
            ? Number(win.remainingPct)
            : win.remainingFraction !== undefined && win.remainingFraction !== null
              ? Math.round(Number(win.remainingFraction) * 100)
              : win.fraction !== undefined && win.fraction !== null
                ? Math.round(Number(win.fraction) * 100)
                : null;
        const clamped = pct === null || !Number.isFinite(pct) ? 0 : Math.max(0, Math.min(100, pct));
        const periodKey = /week|7d/i.test(String(win.window || win.period || win.id || ''))
          ? 'quotaWeekly'
          : 'quota5h';

        const row = document.createElement('div');
        row.className = 'quota-row';

        const top = document.createElement('div');
        top.className = 'quota-row-top';
        const lbl = document.createElement('span');
        lbl.className = 'quota-row-label';
        lbl.textContent = win.label || win.name || t(state.lang, periodKey);
        const val = document.createElement('span');
        val.className = 'quota-row-val';
        val.textContent = pct === null ? '—' : `${Math.round(clamped)}% ${t(state.lang, 'quotaRemaining')}`;
        top.append(lbl, val);

        const track = document.createElement('div');
        track.className = 'meter-track';
        const fill = document.createElement('div');
        fill.className = 'meter-fill ' + (clamped <= 20 ? 'tone-low' : clamped <= 45 ? 'tone-warn' : 'tone-ok');
        fill.style.width = `${clamped}%`;
        track.appendChild(fill);

        row.append(top, track);

        const cd = formatResetCountdown(win.resetAt || win.resetTime);
        if (cd) {
          const meta = document.createElement('span');
          meta.className = 'quota-row-reset';
          meta.textContent = `${t(state.lang, 'quotaResetsIn')}: ${cd}`;
          row.appendChild(meta);
        }
        box.appendChild(row);
      }
      groupsWrap.appendChild(box);
    }
  }

  // Context & Hook Activity Card
  const ctx = snap.context || {};
  const hook = snap.hookState || {};
  const effState = snap.effectiveState || 'idle';

  $('ctx-state-badge').textContent = stateLabel(state.lang, effState);
  $('ctx-model-line').textContent = ctx.modelLabel || ctx.modelName || hook.modelName || t(state.lang, 'metricNone');

  const toolName = ctx.lastTool || hook.lastTool || hook.tool || t(state.lang, 'metricNone');
  $('m-tool').textContent = toolName;
  $('m-turn-tools').textContent = String(ctx.turnToolCount ?? hook.turnToolCount ?? 0);
  $('m-session-turns').textContent = String(ctx.sessionTurns ?? hook.sessionTurns ?? 0);

  let cacheStr = '—';
  const hitRate = ctx.cacheHitRate ?? ctx.sessionCacheHitRate;
  if (hitRate !== null && hitRate !== undefined && Number.isFinite(Number(hitRate))) {
    const pct = Number(hitRate) <= 1 ? Math.round(Number(hitRate) * 100) : Math.round(Number(hitRate));
    cacheStr = `${pct}%`;
    if (ctx.estimatedTokens || ctx.totalTokens) {
      cacheStr += ` · ${formatCompactNum(ctx.estimatedTokens || ctx.totalTokens)}`;
    }
  } else if (ctx.estimatedTokens || ctx.totalTokens) {
    cacheStr = `${formatCompactNum(ctx.estimatedTokens || ctx.totalTokens)} tok`;
  }
  $('m-cache').textContent = cacheStr;

  const lastEv = ctx.lastEvent || hook.lastEvent || hook.event || t(state.lang, 'metricNone');
  const updatedAt = ctx.updatedAt || hook.updatedAt;
  $('m-last-event').textContent = updatedAt ? `${lastEv} · ${formatRelativeTime(updatedAt)}` : lastEv;

  const convId = ctx.conversationId || hook.conversationId || '';
  $('m-conv').textContent = convId ? `${convId.slice(0, 8)}…` : '—';

  const meterWrap = $('ctx-meter-wrap');
  const usedPct = ctx.contextPercent ?? ctx.contextUsedPct ?? ctx.usedPercent;
  if (meterWrap && usedPct !== undefined && usedPct !== null && Number.isFinite(Number(usedPct))) {
    const pct = Math.max(0, Math.min(100, Number(usedPct)));
    meterWrap.hidden = false;
    $('ctx-meter-label').textContent = ctx.contextLimit
      ? `${formatCompactNum(ctx.estimatedTokens || 0)} / ${formatCompactNum(ctx.contextLimit)}`
      : 'Context';
    $('ctx-meter-val').textContent = `${Math.round(pct)}%`;
    $('ctx-meter-fill').style.width = `${pct}%`;
  } else if (meterWrap) {
    meterWrap.hidden = true;
  }
}

function getDraftFor(mode) {
  const m = mode === 'light' ? 'light' : 'dark';
  if (state.studioDrafts[m]) return state.studioDrafts[m];
  const base = state.snapshot?.themes?.[m];
  if (base) {
    state.studioDrafts[m] = { ...base };
    return state.studioDrafts[m];
  }
  return null;
}

function updateWcagChip(ratioId, badgeId, ratio, badge) {
  const rEl = $(ratioId);
  const bEl = $(badgeId);
  if (rEl) rEl.textContent = `${ratio.toFixed(1)}:1`;
  if (bEl) {
    bEl.textContent = badge.grade;
    bEl.className = `wcag-grade ${badge.tone}`;
  }
}

function renderThemeStudio() {
  const mode = state.studioTargetMode;
  $('studio-mode-dark')?.setAttribute('aria-pressed', String(mode === 'dark'));
  $('studio-mode-light')?.setAttribute('aria-pressed', String(mode === 'light'));

  const draft = getDraftFor(mode);
  if (!draft) return;

  // Render curated accent presets
  const presets = ACCENT_PRESETS[mode] || [];
  const pGrid = $('preset-grid');
  if (pGrid) {
    pGrid.replaceChildren();
    for (const preset of presets) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'preset-btn';
      btn.setAttribute('aria-pressed', String(draft.presetId === preset.id));

      const sw = document.createElement('span');
      sw.className = 'preset-swatch';
      sw.style.background = `linear-gradient(135deg, ${preset.swatch} 0 58%, ${preset.swatch2} 58% 100%)`;

      const lbl = document.createElement('span');
      lbl.textContent = t(state.lang, preset.labelKey);

      btn.append(sw, lbl);
      btn.addEventListener('click', () => {
        draft.presetId = preset.id;
        draft.primary = preset.seeds.primary;
        draft.primaryForeground = preset.seeds.primaryForeground;
        draft.codeForeground = preset.seeds.codeForeground;
        draft.link = preset.seeds.link;
        draft.cardBorder = preset.seeds.cardBorder;
        void sound.play('state');
        renderThemeStudio();
      });
      pGrid.appendChild(btn);
    }
  }

  // Sync slider values & outputs
  const syncSlider = (key, suffix, decimals = 0) => {
    const sl = $(`sl-${key}`);
    const out = $(`val-${key}`);
    if (sl) sl.value = String(draft[key]);
    if (out) out.textContent = decimals ? Number(draft[key]).toFixed(decimals) + suffix : `${Math.round(draft[key])}${suffix}`;
  };
  syncSlider('cardOpacity', '%');
  syncSlider('cardStrongOpacity', '%');
  syncSlider('sidebarOpacity', '%');
  syncSlider('homeOpacity', '', 2);
  syncSlider('chatOpacity', '', 2);

  // Recompute RGBA preview colors from current sliders
  const cardHex = withHexAlpha(stripHexAlpha(draft.card), draft.cardOpacity / 100);
  const sidebarHex = withHexAlpha(stripHexAlpha(draft.sidebar), draft.sidebarOpacity / 100);
  draft.card = cardHex;
  draft.sidebar = sidebarHex;

  // Live preview styling
  const stage = $('live-preview-stage');
  const sb = $('live-preview-sidebar');
  const card = $('live-preview-card');
  const btn = $('preview-primary-btn');
  const link = $('preview-link-text');

  if (stage && sb && card && btn && link) {
    const bgC = parseHexColor(draft.background);
    const wpAlpha = Number(draft.chatOpacity);
    const wpAccent = mode === 'light'
      ? `rgba(182, 208, 236, ${(0.58 * wpAlpha).toFixed(2)})`
      : `rgba(178, 22, 54, ${(0.42 * wpAlpha).toFixed(2)})`;
    stage.style.background = `radial-gradient(circle at 76% 28%, ${wpAccent}, transparent 68%), rgb(${bgC.r}, ${bgC.g}, ${bgC.b})`;
    stage.style.color = draft.foreground;

    const sbC = parseHexColor(sidebarHex);
    sb.style.background = `rgba(${sbC.r}, ${sbC.g}, ${sbC.b}, ${sbC.a.toFixed(3)})`;
    sb.style.color = draft.foreground;

    const cC = parseHexColor(cardHex);
    card.style.background = `rgba(${cC.r}, ${cC.g}, ${cC.b}, ${cC.a.toFixed(3)})`;
    card.style.borderColor = draft.cardBorder;
    card.style.color = draft.foreground;

    btn.style.background = draft.primary;
    btn.style.color = draft.primaryForeground;
    link.style.color = draft.link;
  }

  // Real-time WCAG contrast metrics
  const metrics = computeThemeMetrics(draft);
  updateWcagChip('wcag-body-ratio', 'wcag-body-badge', metrics.bodyRatio, metrics.bodyBadge);
  updateWcagChip('wcag-btn-ratio', 'wcag-btn-badge', metrics.buttonRatio, metrics.buttonBadge);
  updateWcagChip('wcag-link-ratio', 'wcag-link-badge', metrics.linkRatio, metrics.linkBadge);
}

function applySnapshot(snap, { resetDrafts = false } = {}) {
  if (!snap) return;
  const prevState = state.lastObservedState;
  state.snapshot = snap;

  const settings = snap.settings || {};
  const nextLang = state.urlOverrideLang || normalizeLang(settings.language || state.lang);
  const nextVariant = state.urlOverrideVariant || (settings.activeVariant === 'light' ? 'light' : 'dark');
  const langChanged = nextLang !== state.lang;

  state.lang = nextLang;
  setVariantUI(nextVariant);
  setSfxUI(settings.sfxEnabled !== false);

  if (snap.themes) {
    if (resetDrafts || !state.studioDrafts.dark) state.studioDrafts.dark = { ...snap.themes.dark };
    if (resetDrafts || !state.studioDrafts.light) state.studioDrafts.light = { ...snap.themes.light };
  }

  const effState = snap.effectiveState || 'idle';
  void loadStageSvg(state.variant, effState);

  if (prevState && prevState !== effState && settings.showBubbles !== false) {
    const line = pickQuote({
      lang: state.lang,
      variant: state.variant,
      trigger: effState,
      customQuotes: snap.customQuotes,
      lastQuote: state.lastQuote
    });
    showBubble(line, 'ambient');
    if (effState === 'celebrate') void sound.play('celebrate');
  }
  state.lastObservedState = effState;

  if (langChanged) {
    applyTranslations();
  } else {
    renderStatusHud();
    renderQuotesList();
    renderTelemetry();
    renderThemeStudio();
  }
}

async function fetchState(opts = {}) {
  try {
    const snap = await apiJson('/api/state');
    applySnapshot(snap, opts);
  } catch {
    // Keep last state gracefully during transient restarts
  }
}

async function patchSettings(patch) {
  try {
    const snap = await apiJson('/api/settings', patch);
    applySnapshot(snap);
  } catch {
    showToast(t(state.lang, 'toastError'));
  }
}

async function handleStageClick(event) {
  const snap = state.snapshot;
  const effState = snap?.effectiveState || 'idle';
  const cx = event?.clientX;
  const cy = event?.clientY;

  if (state.toyMode !== 'none') {
    const trigger = state.toyMode === 'pick' ? 'toy_pick' : 'toy_cucumber';
    spawnBursts(cx, cy, state.toyMode);
    triggerPetReactionClass('react-toy');
    void sound.play(state.toyMode === 'pick' ? 'guitar' : 'cucumber');
    const line = pickQuote({
      lang: state.lang,
      variant: state.variant,
      trigger,
      customQuotes: snap?.customQuotes,
      lastQuote: state.lastQuote
    });
    showBubble(line, 'toy');
    try {
      const next = await apiJson('/api/action', { action: 'pet', toy: state.toyMode });
      applySnapshot(next);
    } catch {}
    return;
  }

  // Track rapid 3x poke during work states
  const now = Date.now();
  state.pokeTimestamps = state.pokeTimestamps.filter((ts) => now - ts < 2200);
  state.pokeTimestamps.push(now);

  if (WORK_STATES.has(effState) && state.pokeTimestamps.length >= 3) {
    state.pokeTimestamps = [];
    spawnBursts(cx, cy, 'tsundere');
    triggerPetReactionClass('react-tsundere');
    void sound.play('poke');
    const line = pickQuote({
      lang: state.lang,
      variant: state.variant,
      trigger: 'poke_busy',
      customQuotes: snap?.customQuotes,
      lastQuote: state.lastQuote
    });
    showBubble(line, 'tsundere');
    return;
  }

  // Normal head pat (摸头)
  spawnBursts(cx, cy, 'pet');
  triggerPetReactionClass('react-pet');
  void sound.play('pet');
  const line = pickQuote({
    lang: state.lang,
    variant: state.variant,
    trigger: 'pet',
    customQuotes: snap?.customQuotes,
    lastQuote: state.lastQuote
  });
  showBubble(line, 'normal');

  try {
    const next = await apiJson('/api/action', { action: 'pet' });
    applySnapshot(next);
  } catch {}
}

async function selectPose(pose) {
  void sound.play(pose === 'celebrate' ? 'celebrate' : 'state');
  try {
    const next = await apiJson('/api/action', { action: 'pose', pose });
    applySnapshot(next);
    showToast(t(state.lang, pose === 'auto' ? 'toastAutoSynced' : 'toastPoseSynced'));
    const trig = pose === 'auto' ? (next.effectiveState || 'idle') : pose;
    const line = pickQuote({
      lang: state.lang,
      variant: state.variant,
      trigger: trig,
      customQuotes: next.customQuotes,
      lastQuote: state.lastQuote
    });
    showBubble(line, 'normal');
  } catch {
    showToast(t(state.lang, 'toastError'));
  }
}

async function addCustomQuote(e) {
  e.preventDefault();
  const input = $('quote-input');
  const sel = $('quote-trigger');
  const text = (input?.value || '').trim();
  if (!text) return;
  const sceneState = sel?.value || 'any';
  const current = Array.isArray(state.snapshot?.customQuotes) ? [...state.snapshot.customQuotes] : [];
  current.unshift({
    id: `q_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
    state: sceneState,
    lang: 'any',
    text
  });
  try {
    const next = await apiJson('/api/quotes', { quotes: current });
    input.value = '';
    applySnapshot(next);
    void sound.play('save');
    showToast(t(state.lang, 'toastQuoteAdded'));
  } catch {
    showToast(t(state.lang, 'toastError'));
  }
}

async function removeCustomQuote(id) {
  const current = Array.isArray(state.snapshot?.customQuotes) ? state.snapshot.customQuotes : [];
  const filtered = current.filter((q) => q.id !== id);
  try {
    const next = await apiJson('/api/quotes', { quotes: filtered });
    applySnapshot(next);
    showToast(t(state.lang, 'toastQuoteSaved'));
  } catch {
    showToast(t(state.lang, 'toastError'));
  }
}

async function refreshQuotaManual() {
  if (state.refreshingQuota) return;
  state.refreshingQuota = true;
  const ico = $('quota-refresh-ico');
  if (ico) ico.classList.add('spinning');
  try {
    const next = await apiJson('/api/quota/refresh', { force: true });
    applySnapshot(next);
    showToast(t(state.lang, next?.quota?.available ? 'toastQuotaRefreshed' : 'toastQuotaFailed'));
  } catch {
    showToast(t(state.lang, 'toastQuotaFailed'));
  } finally {
    state.refreshingQuota = false;
    if (ico) ico.classList.remove('spinning');
  }
}

async function saveThemeStudio() {
  const mode = state.studioTargetMode;
  const draft = getDraftFor(mode);
  if (!draft) return;
  const btn = $('btn-theme-save');
  if (btn) btn.disabled = true;
  try {
    const next = await apiJson('/api/theme/apply', {
      mode,
      presetId: draft.presetId,
      cardOpacity: draft.cardOpacity,
      cardStrongOpacity: draft.cardStrongOpacity,
      sidebarOpacity: draft.sidebarOpacity,
      homeOpacity: draft.homeOpacity,
      chatOpacity: draft.chatOpacity
    });
    applySnapshot(next, { resetDrafts: true });
    void sound.play('save');
    showToast(t(state.lang, 'toastSavedTheme'));
  } catch (err) {
    showToast(`${t(state.lang, 'toastError')} (${err.message})`);
  } finally {
    if (btn) btn.disabled = false;
  }
}

async function resetThemeStudio() {
  const mode = state.studioTargetMode;
  const btn = $('btn-theme-reset');
  if (btn) btn.disabled = true;
  try {
    const next = await apiJson('/api/theme/reset', { mode });
    applySnapshot(next, { resetDrafts: true });
    void sound.play('reset');
    showToast(t(state.lang, 'toastResetTheme'));
  } catch {
    showToast(t(state.lang, 'toastError'));
  } finally {
    if (btn) btn.disabled = false;
  }
}

// ============================================================
// Dual-Mode Ambient Backdrop & Interactive Toy Canvas Engine
// ============================================================
function initStageCanvases() {
  const stageCard = document.querySelector('.stage-card');
  const ambCanvas = $('ambient-canvas');
  const toyCanvas = $('toy-canvas');
  const petFrame = $('pet-frame');
  if (!stageCard || !ambCanvas || !toyCanvas) return;

  const ambCtx = ambCanvas.getContext('2d');
  const toyCtx = toyCanvas.getContext('2d');
  let width = 320;
  let height = 290;
  const dpr = Math.min(window.devicePixelRatio || 1, 2);

  function resize() {
    const rect = stageCard.getBoundingClientRect();
    width = Math.max(160, Math.round(rect.width));
    height = Math.max(160, Math.round(rect.height));
    for (const c of [ambCanvas, toyCanvas]) {
      c.width = Math.round(width * dpr);
      c.height = Math.round(height * dpr);
    }
  }
  resize();
  if (typeof ResizeObserver !== 'undefined') {
    new ResizeObserver(resize).observe(stageCard);
  }

  // Ambient particles (crimson petals in dark / winter snow in light)
  const particles = Array.from({ length: 18 }, (_, i) => ({
    x: Math.random() * width,
    y: Math.random() * height,
    r: 2.2 + Math.random() * 2.8,
    vy: 0.28 + Math.random() * 0.45,
    vx: (Math.random() - 0.5) * 0.35,
    phase: Math.random() * Math.PI * 2 + i,
    rot: Math.random() * Math.PI * 2
  }));

  // Cursor toy tracker + sparkle trails
  const cursor = { inside: false, x: width * 0.5, y: height * 0.4, vx: 0, vy: 0 };
  const trails = [];
  let lastTrailAt = 0;

  stageCard.addEventListener('pointermove', (e) => {
    const rect = stageCard.getBoundingClientRect();
    const nx = e.clientX - rect.left;
    const ny = e.clientY - rect.top;
    cursor.vx = nx - cursor.x;
    cursor.vy = ny - cursor.y;
    cursor.x = nx;
    cursor.y = ny;
    cursor.inside = true;

    if (state.toyMode !== 'none' && !reducedMotion.matches) {
      // Gently lean character toward interactive toy!
      const dx = (nx / Math.max(1, width) - 0.5) * 10;
      if (petFrame) {
        petFrame.style.transform = `translateX(${dx.toFixed(1)}px) rotate(${(dx * 0.32).toFixed(2)}deg)`;
      }
      const now = performance.now();
      if (now - lastTrailAt > 42 && (Math.abs(cursor.vx) + Math.abs(cursor.vy) > 1.5)) {
        lastTrailAt = now;
        trails.push({
          x: nx + (Math.random() - 0.5) * 8,
          y: ny + (Math.random() - 0.5) * 8,
          vx: (Math.random() - 0.5) * 0.9,
          vy: -0.5 - Math.random() * 0.9,
          life: 1,
          kind: state.toyMode,
          glyph: state.toyMode === 'pick' ? (Math.random() > 0.45 ? '♪' : '✦') : (Math.random() > 0.5 ? '✦' : '❀')
        });
        if (trails.length > 36) trails.shift();
      }
    }
  });

  stageCard.addEventListener('pointerleave', () => {
    cursor.inside = false;
    if (petFrame) petFrame.style.transform = '';
  });

  function drawGuitarPick(ctx, x, y, tilt) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(tilt);
    ctx.beginPath();
    ctx.moveTo(0, 12);
    ctx.bezierCurveTo(10, 4, 11, -8, 0, -10);
    ctx.bezierCurveTo(-11, -8, -10, 4, 0, 12);
    ctx.closePath();
    const grad = ctx.createLinearGradient(-9, -10, 9, 12);
    grad.addColorStop(0, '#ff6380');
    grad.addColorStop(0.55, '#8c1430');
    grad.addColorStop(1, '#26050b');
    ctx.fillStyle = grad;
    ctx.fill();
    ctx.lineWidth = 1.6;
    ctx.strokeStyle = '#ffd080';
    ctx.stroke();
    // Little gothic star on pick
    ctx.fillStyle = '#fff3f6';
    ctx.beginPath();
    ctx.arc(0, -1, 2.1, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawCucumber(ctx, x, y, tilt) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(tilt - 0.35);
    // Crisp cucumber capsule
    ctx.beginPath();
    ctx.roundRect(-13, -5, 26, 10, 5);
    const grad = ctx.createLinearGradient(-12, -5, 12, 5);
    grad.addColorStop(0, '#78e0a8');
    grad.addColorStop(0.5, '#2d9364');
    grad.addColorStop(1, '#165e41');
    ctx.fillStyle = grad;
    ctx.fill();
    ctx.lineWidth = 1.4;
    ctx.strokeStyle = '#0e3324';
    ctx.stroke();
    // Gloss highlight + cute cucumber dots
    ctx.fillStyle = 'rgba(230, 255, 240, 0.75)';
    ctx.fillRect(-8, -3, 14, 1.8);
    ctx.fillStyle = '#104a33';
    for (const dx of [-6, 0, 6]) {
      ctx.beginPath();
      ctx.arc(dx, 1.8, 1.1, 0, Math.PI * 2);
      ctx.fill();
    }
    // Tiny green stem
    ctx.strokeStyle = '#8ef0c2';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(13, 0);
    ctx.lineTo(17, -2);
    ctx.stroke();
    ctx.restore();
  }

  let tick = 0;
  function frame() {
    requestAnimationFrame(frame);
    if (document.hidden || state.activeTab !== 'companion') return;

    tick += 0.016;
    ambCtx.save();
    ambCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ambCtx.clearRect(0, 0, width, height);

    if (state.variant === 'dark') {
      // Subtle marionette gold threads descending at upper corners
      ambCtx.strokeStyle = 'rgba(255, 208, 128, 0.13)';
      ambCtx.lineWidth = 1;
      for (const ratio of [0.16, 0.28, 0.72, 0.84]) {
        const sx = width * ratio;
        ambCtx.beginPath();
        ambCtx.moveTo(sx, 0);
        ambCtx.lineTo(sx + Math.sin(tick + ratio * 6) * 4, height * 0.42);
        ambCtx.stroke();
      }
    }

    if (!reducedMotion.matches) {
      for (const p of particles) {
        p.y += p.vy;
        p.x += p.vx + Math.sin(tick + p.phase) * 0.26;
        p.rot += 0.014;
        if (p.y > height + 10) {
          p.y = -8;
          p.x = Math.random() * width;
        }
        if (p.x < -10) p.x = width + 8;
        if (p.x > width + 10) p.x = -8;

        ambCtx.save();
        ambCtx.translate(p.x, p.y);
        ambCtx.rotate(p.rot);
        if (state.variant === 'dark') {
          ambCtx.fillStyle = 'rgba(255, 99, 128, 0.34)';
          ambCtx.beginPath();
          ambCtx.ellipse(0, 0, p.r * 1.35, p.r * 0.72, 0, 0, Math.PI * 2);
          ambCtx.fill();
        } else {
          ambCtx.fillStyle = 'rgba(255, 255, 255, 0.78)';
          ambCtx.beginPath();
          ambCtx.arc(0, 0, p.r * 0.72, 0, Math.PI * 2);
          ambCtx.fill();
        }
        ambCtx.restore();
      }
    }
    ambCtx.restore();

    // Foreground Toy Canvas
    toyCtx.save();
    toyCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
    toyCtx.clearRect(0, 0, width, height);

    for (let i = trails.length - 1; i >= 0; i--) {
      const tr = trails[i];
      tr.x += tr.vx;
      tr.y += tr.vy;
      tr.life -= 0.028;
      if (tr.life <= 0) {
        trails.splice(i, 1);
        continue;
      }
      toyCtx.globalAlpha = Math.max(0, tr.life);
      toyCtx.font = '700 13px "Segoe UI", system-ui, sans-serif';
      toyCtx.fillStyle = tr.kind === 'pick' ? '#ffd080' : '#4da688';
      toyCtx.fillText(tr.glyph, tr.x, tr.y);
    }
    toyCtx.globalAlpha = 1;

    if (cursor.inside && state.toyMode !== 'none') {
      const tilt = Math.max(-0.45, Math.min(0.45, cursor.vx * 0.03));
      if (state.toyMode === 'pick') {
        drawGuitarPick(toyCtx, cursor.x, cursor.y, tilt);
      } else if (state.toyMode === 'cucumber') {
        drawCucumber(toyCtx, cursor.x, cursor.y, tilt);
      }
    }
    toyCtx.restore();
  }

  requestAnimationFrame(frame);
}

function wireEvents() {
  // Header: Dark / Light toggle
  $('btn-variant')?.addEventListener('click', () => {
    state.urlOverrideVariant = null;
    const next = state.variant === 'dark' ? 'light' : 'dark';
    setVariantUI(next);
    state.studioTargetMode = next;
    void sound.play('state');
    void loadStageSvg(next, state.snapshot?.effectiveState || 'idle');
    renderThemeStudio();
    void patchSettings({ activeVariant: next });
  });

  // Header: Language buttons
  for (const btn of document.querySelectorAll('.lang-btn')) {
    btn.addEventListener('click', () => {
      state.urlOverrideLang = null;
      const lang = normalizeLang(btn.dataset.lang);
      state.lang = lang;
      applyTranslations();
      void sound.play('state');
      void patchSettings({ language: lang });
    });
  }

  // Header: Audio mute toggle
  $('btn-sfx')?.addEventListener('click', () => {
    const next = !state.sfxEnabled;
    setSfxUI(next);
    if (next) void sound.play('pet');
    void patchSettings({ sfxEnabled: next });
  });

  // Tabs
  for (const btn of document.querySelectorAll('.tab-btn')) {
    btn.addEventListener('click', () => {
      setActiveTab(btn.dataset.tab);
      void sound.play('state');
    });
  }

  // Stage Petting & Toy Click
  const stageHit = $('stage-hit');
  stageHit?.addEventListener('click', (e) => void handleStageClick(e));
  stageHit?.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      void handleStageClick();
    }
  });

  // Dismiss bubble on click
  $('speech-bubble')?.addEventListener('click', () => {
    $('speech-bubble').hidden = true;
  });

  // Toy pills
  for (const btn of document.querySelectorAll('.toy-btn')) {
    btn.addEventListener('click', () => {
      const toy = btn.dataset.toy || 'none';
      state.toyMode = toy;
      for (const b of document.querySelectorAll('.toy-btn')) {
        b.setAttribute('aria-pressed', String(b.dataset.toy === toy));
      }
      const hit = $('stage-hit');
      if (hit) hit.dataset.toyActive = String(toy !== 'none');
      if (toy === 'none') {
        const pf = $('pet-frame');
        if (pf) pf.style.transform = '';
      } else {
        void sound.play(toy === 'pick' ? 'guitar' : 'cucumber');
        const line = pickQuote({
          lang: state.lang,
          variant: state.variant,
          trigger: toy === 'pick' ? 'toy_pick' : 'toy_cucumber',
          customQuotes: state.snapshot?.customQuotes,
          lastQuote: state.lastQuote
        });
        showBubble(line, 'toy');
      }
      void patchSettings({ toyMode: toy });
    });
  }

  // 7-Pose Manual Pin + Auto buttons
  for (const btn of document.querySelectorAll('.pose-btn')) {
    btn.addEventListener('click', () => void selectPose(btn.dataset.pose));
  }

  // Companion Switches
  $('toggle-composer-pet')?.addEventListener('change', (e) => {
    void sound.play('state');
    void patchSettings({ showComposerPet: e.target.checked });
  });
  $('toggle-night-routine')?.addEventListener('change', (e) => {
    void sound.play('state');
    void patchSettings({ routineEnabled: e.target.checked });
  });
  $('toggle-bubbles')?.addEventListener('change', (e) => {
    if (!e.target.checked) $('speech-bubble').hidden = true;
    void patchSettings({ showBubbles: e.target.checked });
  });

  // Custom Quotes Form
  $('quote-form')?.addEventListener('submit', (e) => void addCustomQuote(e));

  // Telemetry Visibility Toggles & Refresh
  $('vis-quota-btn')?.addEventListener('click', () => {
    const next = !(state.snapshot?.settings?.showQuotaCard !== false);
    void patchSettings({ showQuotaCard: next });
  });
  $('vis-context-btn')?.addEventListener('click', () => {
    const next = !(state.snapshot?.settings?.showContextCard !== false);
    void patchSettings({ showContextCard: next });
  });
  $('btn-quota-refresh')?.addEventListener('click', () => void refreshQuotaManual());

  // Theme Studio Target Switcher
  for (const btn of document.querySelectorAll('.seg-btn[data-target-mode]')) {
    btn.addEventListener('click', () => {
      state.studioTargetMode = btn.dataset.targetMode === 'light' ? 'light' : 'dark';
      void sound.play('state');
      renderThemeStudio();
    });
  }

  // Theme Studio Sliders
  const bindSlider = (key, isFloat = false) => {
    $(`sl-${key}`)?.addEventListener('input', (e) => {
      const draft = getDraftFor(state.studioTargetMode);
      if (!draft) return;
      draft[key] = isFloat ? parseFloat(e.target.value) : parseInt(e.target.value, 10);
      renderThemeStudio();
    });
  };
  bindSlider('cardOpacity', false);
  bindSlider('cardStrongOpacity', false);
  bindSlider('sidebarOpacity', false);
  bindSlider('homeOpacity', true);
  bindSlider('chatOpacity', true);

  $('btn-theme-save')?.addEventListener('click', () => void saveThemeStudio());
  $('btn-theme-reset')?.addEventListener('click', () => void resetThemeStudio());
}

function applyUrlOverrides() {
  const params = new URLSearchParams(window.location.search);
  const tab = params.get('tab');
  if (tab) setActiveTab(tab);
  const v = params.get('variant');
  if (v === 'dark' || v === 'light') {
    state.urlOverrideVariant = v;
    setVariantUI(v);
    state.studioTargetMode = v;
  }
  const l = params.get('lang');
  if (l === 'zh' || l === 'en' || l === 'ja') {
    state.urlOverrideLang = l;
    state.lang = l;
  }
}

async function boot() {
  wireEvents();
  initStageCanvases();
  applyUrlOverrides();
  void hydrateLogo();
  await fetchState({ resetDrafts: true });
  applyTranslations();
  await loadStageSvg(state.variant, state.snapshot?.effectiveState || 'idle');

  // Welcome speech bubble on initial open
  if (state.snapshot?.settings?.showBubbles !== false) {
    const line = pickQuote({
      lang: state.lang,
      variant: state.variant,
      trigger: state.snapshot?.effectiveState || 'idle',
      customQuotes: state.snapshot?.customQuotes
    });
    showBubble(line, 'ambient', 4600);
  }

  // Live poll every 1.6s when panel is visible
  state.pollTimer = setInterval(() => {
    if (!document.hidden) void fetchState();
  }, 1600);
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) void fetchState();
  });
}

void boot();
