/* global normalizeLanguage, t, formatCountdown, pickQuote, normalizeCustomQuotes, createCelestaPlayer, ACCENT_PRESETS, BASE_COLORS, rgbWithAlphaPct, computeWcagMetrics */
/**
 * Agy Orbital Studio — Frontend controller (bundled as IIFE with i18n, quotes, sfx, theme-studio).
 */

const $ = id => document.getElementById(id);

const WORK_STATES = new Set(['working', 'terminal', 'reading']);
const VALID_TABS = new Set(['companion', 'telemetry', 'theme']);

const ui = {
  lang: 'zh',
  tab: 'companion',
  toy: 'none',
  snapshot: null,
  themeDraft: null,
  themeDirty: false,
  lastSpriteState: '',
  lastQuoteText: '',
  bubbleTimer: null,
  toastTimer: null,
  pokeTimestamps: [],
  refreshingQuota: false,
  pollTimer: null
};

const reducedMotionQuery = typeof window.matchMedia === 'function'
  ? window.matchMedia('(prefers-reduced-motion: reduce)')
  : { matches: false };

const celesta = createCelestaPlayer(
  window.AudioContext || window.webkitAudioContext,
  () => ui.snapshot?.settings?.sfxEnabled !== false
);

// ---------------------------------------------------------------------------
// Secure fetch bridge (Antigravity sidecar preload.js + standalone fallback)
// ---------------------------------------------------------------------------
async function apiFetch(path, body) {
  const fetcher = window.sidecar?.fetch?.bind(window.sidecar) || window.fetch.bind(window);
  const opts = body === undefined
    ? { method: 'GET' }
    : {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body)
      };
  const res = await fetcher(path, opts);
  if (!res.ok) {
    let msg = `HTTP ${res.status}`;
    try {
      const errData = await res.json();
      if (errData?.error) msg = errData.error;
    } catch {}
    throw new Error(msg);
  }
  return res.json();
}

// ---------------------------------------------------------------------------
// Toast & Speech Bubble helpers
// ---------------------------------------------------------------------------
function showToast(message) {
  const el = $('toast');
  if (!el) return;
  el.textContent = message;
  el.hidden = false;
  clearTimeout(ui.toastTimer);
  ui.toastTimer = setTimeout(() => {
    el.hidden = true;
  }, 2800);
}

function showBubble(text, { interactive = false, durationMs = 5200 } = {}) {
  const bubble = $('speech-bubble');
  const label = $('speech-text');
  if (!bubble || !label || !text) return;
  const allowAuto = ui.snapshot?.settings?.showBubbles !== false;
  if (!interactive && !allowAuto) return;

  ui.lastQuoteText = text;
  label.textContent = text;
  bubble.hidden = false;
  bubble.style.animation = 'none';
  void bubble.offsetWidth;
  bubble.style.animation = '';

  clearTimeout(ui.bubbleTimer);
  ui.bubbleTimer = setTimeout(() => {
    bubble.hidden = true;
  }, durationMs);
}

function popQuoteFor(category, interactive = false) {
  const line = pickQuote(category, ui.lang, ui.snapshot?.customQuotes, ui.lastQuoteText);
  showBubble(line, { interactive });
}

// ---------------------------------------------------------------------------
// i18n rendering
// ---------------------------------------------------------------------------
function applyLanguage(lang) {
  ui.lang = normalizeLanguage(lang);
  document.documentElement.lang = ui.lang === 'zh' ? 'zh-CN' : ui.lang;

  for (const el of document.querySelectorAll('[data-i18n]')) {
    const key = el.getAttribute('data-i18n');
    if (key) el.textContent = t(ui.lang, key);
  }
  for (const el of document.querySelectorAll('[data-i18n-placeholder]')) {
    const key = el.getAttribute('data-i18n-placeholder');
    if (key) el.setAttribute('placeholder', t(ui.lang, key));
  }
  for (const btn of document.querySelectorAll('.lang-btn')) {
    btn.setAttribute('aria-pressed', String(btn.dataset.lang === ui.lang));
  }

  const sfxBtn = $('sfx-toggle');
  if (sfxBtn) {
    const on = ui.snapshot?.settings?.sfxEnabled !== false;
    sfxBtn.title = t(ui.lang, on ? 'sfxOn' : 'sfxOff');
    sfxBtn.setAttribute('aria-label', sfxBtn.title);
  }

  renderDynamicText();
}

// ---------------------------------------------------------------------------
// Starry Orbital Canvas + Interactive Toys + Starlight Bursts
// ---------------------------------------------------------------------------
const canvasEngine = (() => {
  const canvas = $('orbital-canvas');
  const ctx = canvas ? canvas.getContext('2d') : null;
  let width = 360;
  let height = 228;
  let dpr = 1;
  let rafId = 0;
  let stars = [];
  let particles = [];
  let trail = [];
  let rings = [];
  let pointer = { active: false, x: 180, y: 114 };
  let orbitAngle = 0;

  function initStars() {
    const palette = ['#eaf4ff', '#8ce0ff', '#cbb4ff', '#ffe0a6', '#7de9cb'];
    stars = Array.from({ length: 30 }, (_, idx) => ({
      x: ((idx * 73.13) % 100) / 100,
      y: ((idx * 41.79) % 82) / 100,
      r: 0.7 + ((idx * 17) % 10) * 0.14,
      phase: idx * 0.63,
      speed: 0.0014 + ((idx * 13) % 9) * 0.00025,
      color: palette[idx % palette.length]
    }));
  }

  function resize() {
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    width = rect.width;
    height = rect.height;
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    if (ctx) ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    drawFrame(performance.now());
  }

  function spawnStarBurst(x, y, count = 12, tone = 'pet') {
    const colors = tone === 'poke'
      ? ['#ff7f9f', '#ffd089', '#ffb3cc']
      : tone === 'laser'
        ? ['#6cc8ff', '#ff74d4', '#ffffff']
        : ['#6cc8ff', '#baa0ff', '#ffe2a8', '#ffffff'];
    for (let i = 0; i < count; i++) {
      const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.45;
      const speed = 0.7 + Math.random() * 2.1;
      particles.push({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 0.85,
        life: 1,
        decay: 0.018 + Math.random() * 0.015,
        size: 3.2 + Math.random() * 3.8,
        color: colors[i % colors.length],
        shape: i % 3 === 0 ? 'heart' : 'star'
      });
    }
    if (particles.length > 96) particles.splice(0, particles.length - 96);
    if (reducedMotionQuery.matches) drawFrame(performance.now());
  }

  function spawnPlanetRing(x, y) {
    rings.push({ x, y, r: 10, maxR: 62, life: 1 });
    spawnStarBurst(x, y, 9, 'pet');
    if (rings.length > 8) rings.shift();
  }

  function drawFourPointStar(c, x, y, r, color, alpha) {
    c.save();
    c.globalAlpha = Math.max(0, alpha);
    c.fillStyle = color;
    c.beginPath();
    c.moveTo(x, y - r);
    c.quadraticCurveTo(x + r * 0.18, y - r * 0.18, x + r, y);
    c.quadraticCurveTo(x + r * 0.18, y + r * 0.18, x, y + r);
    c.quadraticCurveTo(x - r * 0.18, y + r * 0.18, x - r, y);
    c.quadraticCurveTo(x - r * 0.18, y - r * 0.18, x, y - r);
    c.closePath();
    c.fill();
    c.restore();
  }

  function drawTinyHeart(c, x, y, s, color, alpha) {
    c.save();
    c.globalAlpha = Math.max(0, alpha);
    c.fillStyle = color;
    c.translate(x, y);
    c.beginPath();
    c.moveTo(0, s * 0.35);
    c.bezierCurveTo(-s, -s * 0.35, -s * 0.55, -s * 1.05, 0, -s * 0.45);
    c.bezierCurveTo(s * 0.55, -s * 1.05, s, -s * 0.35, 0, s * 0.35);
    c.fill();
    c.restore();
  }

  function drawFrame(now) {
    if (!ctx) return;
    ctx.clearRect(0, 0, width, height);

    // Subtle curved planetary horizon rim
    ctx.save();
    ctx.strokeStyle = 'rgba(138, 216, 255, 0.22)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(-10, height - 18);
    ctx.quadraticCurveTo(width * 0.5, height - 56, width + 10, height - 18);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(186, 160, 255, 0.10)';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(-10, height - 14);
    ctx.quadraticCurveTo(width * 0.5, height - 50, width + 10, height - 14);
    ctx.stroke();
    ctx.restore();

    // Twinkling starfield
    for (const s of stars) {
      const tw = reducedMotionQuery.matches
        ? 0.72
        : 0.35 + 0.65 * (0.5 + 0.5 * Math.sin(now * s.speed + s.phase));
      const sx = s.x * width;
      const sy = s.y * height;
      ctx.save();
      ctx.globalAlpha = tw * 0.85;
      ctx.fillStyle = s.color;
      ctx.beginPath();
      ctx.arc(sx, sy, s.r, 0, Math.PI * 2);
      ctx.fill();
      if (s.r > 1.6 && tw > 0.75) {
        drawFourPointStar(ctx, sx, sy, s.r * 2.5, s.color, tw * 0.65);
      }
      ctx.restore();
    }

    // Toy Layer: Starlight Laser
    if (ui.toy === 'laser' && (pointer.active || trail.length > 0)) {
      if (pointer.active) {
        trail.push({ x: pointer.x, y: pointer.y, life: 1 });
        if (trail.length > 22) trail.shift();
      }
      for (let i = 0; i < trail.length; i++) {
        const pt = trail[i];
        pt.life -= 0.055;
        if (pt.life <= 0) continue;
        const rad = 2.2 + pt.life * 4.5;
        ctx.save();
        ctx.globalAlpha = pt.life * 0.62;
        const g = ctx.createRadialGradient(pt.x, pt.y, 0, pt.x, pt.y, rad * 2.4);
        g.addColorStop(0, '#ffffff');
        g.addColorStop(0.4, '#ff77cc');
        g.addColorStop(1, 'rgba(108, 200, 255, 0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, rad * 2.4, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
      trail = trail.filter(pt => pt.life > 0);
      if (pointer.active) {
        drawFourPointStar(ctx, pointer.x, pointer.y, 9, '#ffffff', 0.95);
      }
    }

    // Toy Layer: Mini Orbit Planet
    if (ui.toy === 'planet') {
      orbitAngle += 0.045;
      const cx = pointer.active ? pointer.x : width * 0.24;
      const cy = pointer.active ? pointer.y : height * 0.48;
      const px = cx + Math.cos(orbitAngle) * 26;
      const py = cy + Math.sin(orbitAngle) * 12;

      // Dashed orbital guide ellipse
      ctx.save();
      ctx.strokeStyle = 'rgba(108, 200, 255, 0.28)';
      ctx.lineWidth = 1;
      ctx.setLineDash([3, 4]);
      ctx.beginPath();
      ctx.ellipse(cx, cy, 26, 12, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();

      // Ringed cosmic planet
      ctx.save();
      ctx.translate(px, py);
      ctx.rotate(-0.32);
      ctx.strokeStyle = 'rgba(255, 212, 138, 0.85)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(0, 0, 14, 4.4, 0, 0, Math.PI * 2);
      ctx.stroke();

      const pg = ctx.createRadialGradient(-2, -2, 1, 0, 0, 8);
      pg.addColorStop(0, '#ffffff');
      pg.addColorStop(0.35, '#8ce0ff');
      pg.addColorStop(1, '#7a5cff');
      ctx.fillStyle = pg;
      ctx.beginPath();
      ctx.arc(0, 0, 7.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Expanding planet click rings
    for (const rg of rings) {
      rg.r += 2.2;
      rg.life -= 0.036;
      if (rg.life <= 0) continue;
      ctx.save();
      ctx.globalAlpha = rg.life * 0.72;
      ctx.strokeStyle = '#8ce0ff';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.ellipse(rg.x, rg.y, rg.r, rg.r * 0.46, -0.22, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
    rings = rings.filter(rg => rg.life > 0);

    // Burst particles
    for (const p of particles) {
      p.x += p.vx;
      p.y += p.vy;
      p.vy += 0.03;
      p.life -= p.decay;
      if (p.life <= 0) continue;
      if (p.shape === 'heart') {
        drawTinyHeart(ctx, p.x, p.y, p.size, p.color, p.life);
      } else {
        drawFourPointStar(ctx, p.x, p.y, p.size, p.color, p.life);
      }
    }
    particles = particles.filter(p => p.life > 0);
  }

  function tick(now) {
    rafId = 0;
    if (document.hidden || ui.tab !== 'companion' || reducedMotionQuery.matches) return;
    drawFrame(now);
    rafId = requestAnimationFrame(tick);
  }

  function start() {
    if (!canvas || !ctx) return;
    if (!stars.length) initStars();
    resize();
    if (!reducedMotionQuery.matches && !rafId && !document.hidden && ui.tab === 'companion') {
      rafId = requestAnimationFrame(tick);
    }
  }

  function stop() {
    if (rafId) {
      cancelAnimationFrame(rafId);
      rafId = 0;
    }
  }

  function setPointer(active, x = 0, y = 0) {
    pointer.active = active;
    if (active) {
      pointer.x = x;
      pointer.y = y;
    }
    const wrap = $('sprite-wrap');
    if (wrap) {
      if (active && (ui.toy === 'laser' || ui.toy === 'planet') && width > 0) {
        const dx = ((x / width) - 0.5) * 18;
        wrap.style.transform = `translateX(${dx.toFixed(1)}px)`;
      } else {
        wrap.style.transform = '';
      }
    }
  }

  if (typeof ResizeObserver === 'function' && canvas) {
    new ResizeObserver(() => resize()).observe(canvas);
  }

  return { start, stop, resize, setPointer, spawnStarBurst, spawnPlanetRing };
})();

// ---------------------------------------------------------------------------
// State Rendering (All 3 Tabs)
// ---------------------------------------------------------------------------
function renderDynamicText() {
  const snap = ui.snapshot;
  if (!snap) return;

  const settings = snap.settings || {};
  const effectiveState = snap.effectiveState || 'idle';
  const modeKey = settings.autoMode !== false ? 'modeAuto' : 'modePinned';
  const poseLabel = t(ui.lang, `pose_${effectiveState}`);
  const statusText = $('stage-status-text');
  if (statusText) {
    statusText.textContent = `${t(ui.lang, modeKey)} · ${poseLabel}`;
  }

  const statusDot = $('stage-status-dot');
  if (statusDot) {
    statusDot.dataset.mode = settings.autoMode !== false ? 'auto' : 'pinned';
    statusDot.dataset.state = effectiveState;
  }

  const petCounter = $('pet-counter-text');
  if (petCounter) {
    petCounter.textContent = t(ui.lang, 'petCountLabel', { count: settings.petCount || 0 });
  }

  const hint = $('stage-hint');
  if (hint) {
    if (ui.toy === 'laser') hint.textContent = t(ui.lang, 'stageHintLaser');
    else if (ui.toy === 'planet') hint.textContent = t(ui.lang, 'stageHintPlanet');
    else if (WORK_STATES.has(effectiveState)) hint.textContent = t(ui.lang, 'stageHintWork');
    else hint.textContent = t(ui.lang, 'stageHintIdle');
  }

  renderQuotaCard(snap.quota);
  renderContextCard(snap);
  renderCustomQuotes(snap.customQuotes);
  renderThemePreview(ui.themeDraft || snap.theme?.controls, snap.theme?.hasBackup);
}

function renderCompanionTab(snap) {
  const settings = snap.settings || {};
  const effectiveState = snap.effectiveState || 'idle';
  const spriteImg = $('sprite-img');
  const hiddenBadge = $('composer-hidden-badge');

  if (spriteImg && ui.lastSpriteState !== effectiveState) {
    ui.lastSpriteState = effectiveState;
    spriteImg.src = `/api/stage-svg?state=${encodeURIComponent(effectiveState)}`;
  }

  const composerVisible = settings.showComposerPet !== false;
  if (spriteImg) spriteImg.style.opacity = composerVisible ? '1' : '0.45';
  if (hiddenBadge) hiddenBadge.hidden = composerVisible;

  // Pose grid active button
  const activePoseBtnKey = settings.autoMode !== false ? 'auto' : (settings.pinnedState || 'idle');
  for (const btn of document.querySelectorAll('.pose-btn')) {
    const active = btn.dataset.pose === activePoseBtnKey;
    btn.classList.toggle('is-active', active);
    btn.setAttribute('aria-pressed', String(active));
  }

  // Toy buttons
  const nextToy = settings.toyMode || ui.toy || 'none';
  if (['none', 'laser', 'planet'].includes(nextToy)) {
    ui.toy = nextToy;
  }
  const arena = $('stage-arena');
  if (arena) arena.dataset.toy = ui.toy;
  for (const btn of document.querySelectorAll('.toy-btn')) {
    const active = btn.dataset.toy === ui.toy;
    btn.classList.toggle('is-active', active);
    btn.setAttribute('aria-pressed', String(active));
  }

  // Companion switches
  const swComposer = $('toggle-composer-pet');
  if (swComposer) swComposer.checked = composerVisible;
  const swRoutine = $('toggle-night-routine');
  if (swRoutine) swRoutine.checked = settings.routineEnabled !== false;
  const swBubbles = $('toggle-bubbles');
  if (swBubbles) swBubbles.checked = settings.showBubbles !== false;

  // SFX button
  const sfxBtn = $('sfx-toggle');
  const sfxOn = settings.sfxEnabled !== false;
  if (sfxBtn) {
    sfxBtn.setAttribute('aria-pressed', String(sfxOn));
    sfxBtn.title = t(ui.lang, sfxOn ? 'sfxOn' : 'sfxOff');
    const ico = $('sfx-icon');
    if (ico) ico.textContent = sfxOn ? '♪' : '✕';
  }
}

function renderCustomQuotes(rawCustom) {
  const { items } = normalizeCustomQuotes(rawCustom);
  const list = $('quote-list');
  const empty = $('quote-empty');
  if (!list || !empty) return;

  list.replaceChildren();
  empty.hidden = items.length > 0;

  for (const item of items) {
    const li = document.createElement('li');
    li.className = 'quote-item';

    const cat = document.createElement('span');
    cat.className = 'quote-cat';
    cat.textContent = t(ui.lang, `quotesCategory_${item.state || 'any'}`);

    const txt = document.createElement('span');
    txt.className = 'quote-item-text';
    txt.textContent = item.text;

    const del = document.createElement('button');
    del.type = 'button';
    del.className = 'quote-del';
    del.textContent = '×';
    del.setAttribute('aria-label', 'Delete quote');
    del.addEventListener('click', () => void removeCustomQuote(item.id));

    li.append(cat, txt, del);
    list.append(li);
  }
}

function renderQuotaCard(quota) {
  const settings = ui.snapshot?.settings || {};
  const card = $('quota-card');
  const swQuota = $('toggle-quota-card');
  const show = settings.showQuotaCard !== false;
  if (swQuota) swQuota.checked = show;
  if (card) card.hidden = !show;

  const container = $('quota-groups');
  const fallback = $('quota-fallback');
  const updated = $('quota-updated');
  if (!container || !fallback) return;

  if (updated) {
    if (quota?.fetchedAt) {
      const dt = new Date(quota.fetchedAt);
      const hh = String(dt.getHours()).padStart(2, '0');
      const mm = String(dt.getMinutes()).padStart(2, '0');
      const ss = String(dt.getSeconds()).padStart(2, '0');
      updated.textContent = t(ui.lang, 'quotaUpdated', { time: `${hh}:${mm}:${ss}` });
    } else {
      updated.textContent = '';
    }
  }

  const groups = Array.isArray(quota?.groups) ? quota.groups : [];
  if (!quota?.available || !groups.length) {
    container.replaceChildren();
    fallback.hidden = false;
    return;
  }

  fallback.hidden = true;
  container.replaceChildren();

  for (const group of groups) {
    const box = document.createElement('div');
    box.className = 'quota-group';

    const title = document.createElement('div');
    title.className = 'quota-group-title';
    title.textContent = group.name || 'Models';
    box.append(title);

    const grid = document.createElement('div');
    grid.className = 'quota-buckets';

    const buckets = Array.isArray(group.buckets) ? group.buckets : [];
    // Sort 5h before weekly for crisp scanning
    const sorted = [...buckets].sort((a, b) => {
      const rank = w => (w === '5h' ? 0 : w === 'weekly' ? 1 : 2);
      return rank(a.window) - rank(b.window);
    });

    for (const bucket of sorted) {
      const rawFrac = bucket.remainingFraction ?? bucket.remaining_fraction ?? bucket.fraction;
      const frac = Number.isFinite(Number(rawFrac)) ? Math.max(0, Math.min(1, Number(rawFrac))) : null;
      const pct = frac === null ? null : Math.round(frac * 100);

      const cell = document.createElement('div');
      cell.className = 'quota-bucket';

      const top = document.createElement('div');
      top.className = 'bucket-top';

      const bName = document.createElement('span');
      bName.className = 'bucket-name';
      bName.textContent = bucket.window === '5h'
        ? t(ui.lang, 'quotaWindow5h')
        : bucket.window === 'weekly'
          ? t(ui.lang, 'quotaWindowWeekly')
          : (bucket.name || bucket.window || 'Pool');

      const bPct = document.createElement('strong');
      bPct.className = 'bucket-pct';
      bPct.textContent = pct === null ? '—' : `${pct}%`;
      top.append(bName, bPct);

      const track = document.createElement('div');
      track.className = 'gauge-track';
      const fill = document.createElement('div');
      fill.className = 'gauge-fill';
      if (pct !== null) {
        fill.style.width = `${pct}%`;
        if (pct <= 15) fill.classList.add('is-low');
        else if (pct <= 35) fill.classList.add('is-warn');
      } else {
        fill.style.width = '0%';
      }
      track.append(fill);

      const reset = document.createElement('span');
      reset.className = 'bucket-reset';
      const resetTime = bucket.resetTime || bucket.reset_time;
      reset.textContent = formatCountdown(resetTime, ui.lang) || bucket.description || '';

      cell.append(top, track, reset);
      grid.append(cell);
    }

    box.append(grid);
    container.append(box);
  }
}

function formatDuration(ms) {
  const sec = Math.max(0, Math.floor((Number(ms) || 0) / 1000));
  if (sec < 60) return `${sec}${t(ui.lang, 'timeUnitS')}`;
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${m}${t(ui.lang, 'timeUnitM')} ${s}${t(ui.lang, 'timeUnitS')}`;
}

function formatTokens(n) {
  const num = Number(n);
  if (!Number.isFinite(num) || num <= 0) return '';
  if (num >= 1_000_000) return `${(num / 1_000_000).toFixed(2)}M tok`;
  if (num >= 1_000) return `${(num / 1_000).toFixed(1)}k tok`;
  return `${Math.round(num)} tok`;
}

function renderContextCard(snap) {
  const settings = snap.settings || {};
  const card = $('context-card');
  const swContext = $('toggle-context-card');
  const show = settings.showContextCard !== false;
  if (swContext) swContext.checked = show;
  if (card) card.hidden = !show;

  const ctx = snap.context || {};
  const hook = snap.hookState || {};
  const effState = snap.effectiveState || hook.state || 'idle';

  const chip = $('ctx-state-chip');
  if (chip) chip.textContent = t(ui.lang, `pose_${effState}`);

  const modelEl = $('ctx-model');
  if (modelEl) modelEl.textContent = ctx.modelLabel || ctx.modelName || hook.modelName || t(ui.lang, 'contextNoModel');

  const toolEl = $('ctx-tool');
  if (toolEl) toolEl.textContent = ctx.lastTool || hook.lastTool || t(ui.lang, 'contextNoTool');

  const kpiTools = $('kpi-turn-tools');
  if (kpiTools) kpiTools.textContent = String(ctx.turnToolCount ?? hook.turnToolCount ?? 0);

  const kpiTurns = $('kpi-session-turns');
  if (kpiTurns) kpiTurns.textContent = String(ctx.sessionTurns ?? hook.sessionTurns ?? 0);

  const kpiDur = $('kpi-duration');
  if (kpiDur) kpiDur.textContent = formatDuration(ctx.turnDurationMs ?? hook.turnDurationMs ?? 0);

  const kpiCache = $('kpi-cache');
  const kpiTokens = $('kpi-tokens');
  const cacheRate = ctx.cacheHitRate;
  if (kpiCache) {
    if (Number.isFinite(Number(cacheRate))) {
      const pct = Number(cacheRate) <= 1 ? Math.round(Number(cacheRate) * 100) : Math.round(Number(cacheRate));
      kpiCache.textContent = `${pct}%`;
    } else {
      kpiCache.textContent = '—';
    }
  }
  if (kpiTokens) {
    kpiTokens.textContent = formatTokens(ctx.estimatedTokens || ctx.totalTokens);
  }

  const eventLine = $('ctx-event-line');
  if (eventLine) {
    const ev = hook.lastEvent || hook.event;
    const ts = hook.updatedAt;
    if (ev && ts) {
      const dt = new Date(ts);
      const timeStr = dt.toTimeString().slice(0, 8);
      eventLine.textContent = t(ui.lang, 'contextLastEvent', { event: ev, time: timeStr });
    } else {
      eventLine.textContent = t(ui.lang, 'contextNoActivity');
    }
  }

  const convBadge = $('ctx-conv-id');
  const convId = ctx.conversationId || hook.conversationId;
  if (convBadge) {
    if (convId) {
      convBadge.textContent = String(convId).slice(0, 8);
      convBadge.hidden = false;
    } else {
      convBadge.hidden = true;
    }
  }
}

// ---------------------------------------------------------------------------
// Tab 3: Theme Studio Live Preview & WCAG Readouts
// ---------------------------------------------------------------------------
function setGradeBadge(id, grade) {
  const el = $(id);
  if (!el) return;
  el.textContent = grade;
  el.classList.remove('grade-aa', 'grade-low');
  if (grade === 'AA' || grade === 'AA+') el.classList.add('grade-aa');
  else if (grade === 'LOW') el.classList.add('grade-low');
}

function renderThemePreview(controls, hasBackup) {
  if (!controls) return;
  const presetId = Object.hasOwn(ACCENT_PRESETS, controls.accentPreset) ? controls.accentPreset : 'default';
  const preset = ACCENT_PRESETS[presetId];

  // Subtle accent sync on studio shell
  const shell = $('studio-shell');
  if (shell) shell.dataset.accent = presetId;

  const badge = $('theme-preset-badge');
  if (badge) badge.textContent = t(ui.lang, `preset_${presetId}`);

  // Update sliders & numeric outputs
  const bindSlider = (sliderId, outId, val, fmt) => {
    const sl = $(sliderId);
    const out = $(outId);
    if (sl && document.activeElement !== sl) sl.value = String(val);
    if (out) out.textContent = fmt(val);
  };
  bindSlider('slider-normal-card', 'out-normal-card', controls.normalCardOpacity, v => `${Math.round(v)}%`);
  bindSlider('slider-strong-card', 'out-strong-card', controls.strongCardOpacity, v => `${Math.round(v)}%`);
  bindSlider('slider-sidebar', 'out-sidebar', controls.sidebarOpacity, v => `${Math.round(v)}%`);
  bindSlider('slider-home-wp', 'out-home-wp', controls.homeWallpaperOpacity, v => Number(v).toFixed(2));
  bindSlider('slider-chat-wp', 'out-chat-wp', controls.chatWallpaperOpacity, v => Number(v).toFixed(2));

  for (const card of document.querySelectorAll('.preset-card')) {
    const active = card.dataset.preset === presetId;
    card.classList.toggle('is-active', active);
    card.setAttribute('aria-pressed', String(active));
  }

  // Update miniature visual preview
  const wpLayer = $('preview-wp-layer');
  if (wpLayer) {
    const avgWp = (Number(controls.homeWallpaperOpacity) + Number(controls.chatWallpaperOpacity)) / 2;
    wpLayer.style.opacity = String(Math.max(0.25, Math.min(1, avgWp)));
  }

  const sb = $('preview-sidebar');
  if (sb) {
    sb.style.background = rgbWithAlphaPct(BASE_COLORS.sidebarRgb, controls.sidebarOpacity);
    sb.style.borderColor = preset.seeds.border;
  }

  const nc = $('preview-normal-card');
  if (nc) {
    nc.style.background = rgbWithAlphaPct(BASE_COLORS.cardRgb, controls.normalCardOpacity);
    nc.style.borderColor = preset.seeds.cardBorder;
  }

  const sc = $('preview-strong-card');
  if (sc) {
    sc.style.background = rgbWithAlphaPct(BASE_COLORS.cardStrongRgb, controls.strongCardOpacity);
    sc.style.borderColor = preset.seeds.cardBorderStrong;
  }

  const pBtn = $('preview-primary-btn');
  if (pBtn) {
    pBtn.style.background = preset.seeds.primary;
    pBtn.style.color = preset.seeds.primaryForeground;
  }

  const pLink = $('preview-link-txt');
  if (pLink) {
    pLink.style.color = preset.seeds.link;
  }

  // Real-time WCAG 2.1 contrast calculation
  const wcag = computeWcagMetrics(controls);
  $('wcag-text-normal').textContent = `${wcag.textNormal.ratio.toFixed(1)}:1`;
  setGradeBadge('wcag-text-normal-grade', wcag.textNormal.grade);

  $('wcag-accent-normal').textContent = `${wcag.accentNormal.ratio.toFixed(1)}:1`;
  setGradeBadge('wcag-accent-normal-grade', wcag.accentNormal.grade);

  $('wcag-btn-text').textContent = `${wcag.btnText.ratio.toFixed(1)}:1`;
  setGradeBadge('wcag-btn-text-grade', wcag.btnText.grade);

  $('wcag-text-strong').textContent = `${wcag.textStrong.ratio.toFixed(1)}:1`;
  setGradeBadge('wcag-text-strong-grade', wcag.textStrong.grade);

  const backupNote = $('theme-backup-note');
  if (backupNote) {
    backupNote.textContent = t(ui.lang, hasBackup ? 'themeBackupReady' : 'themeBackupPending');
  }
}

// ---------------------------------------------------------------------------
// Snapshot Sync & Actions
// ---------------------------------------------------------------------------
function applySnapshot(snap, { forceThemeSync = false } = {}) {
  if (!snap || typeof snap !== 'object') return;
  const prevState = ui.snapshot?.effectiveState;
  ui.snapshot = snap;

  if (snap.settings?.language && !ui._langOverrideFromQuery) {
    const serverLang = normalizeLanguage(snap.settings.language);
    if (serverLang !== ui.lang) {
      applyLanguage(serverLang);
    }
  }

  if (snap.theme?.controls && (!ui.themeDirty || forceThemeSync || !ui.themeDraft)) {
    ui.themeDraft = { ...snap.theme.controls };
    ui.themeDirty = false;
  }

  renderCompanionTab(snap);
  renderDynamicText();

  if (prevState && prevState !== snap.effectiveState && snap.settings?.showBubbles !== false) {
    popQuoteFor(snap.effectiveState, false);
    if (snap.effectiveState === 'celebrate') void celesta.play('celebrate');
  }
}

async function fetchState() {
  try {
    const snap = await apiFetch('/api/state');
    applySnapshot(snap);
  } catch {
    // Keep last good UI state during transient poll gaps.
  }
}

async function handleStageClick(clientX, clientY) {
  const arena = $('stage-arena');
  const rect = arena.getBoundingClientRect();
  const x = clientX !== undefined ? clientX - rect.left : rect.width * 0.5;
  const y = clientY !== undefined ? clientY - rect.top : rect.height * 0.52;

  if (ui.toy === 'laser') {
    canvasEngine.spawnStarBurst(x, y, 14, 'laser');
    void celesta.play('laser');
    popQuoteFor('toyLaser', true);
    return;
  }

  if (ui.toy === 'planet') {
    canvasEngine.spawnPlanetRing(x, y);
    void celesta.play('planet');
    popQuoteFor('toyPlanet', true);
    return;
  }

  // Headpat or rapid 3x busy poke
  const effectiveState = ui.snapshot?.effectiveState || 'idle';
  const wrap = $('sprite-wrap');
  const triggerAnim = cls => {
    if (!wrap) return;
    wrap.classList.remove('is-pet-bounce', 'is-flustered');
    void wrap.offsetWidth;
    wrap.classList.add(cls);
  };

  if (WORK_STATES.has(effectiveState)) {
    const now = Date.now();
    ui.pokeTimestamps = ui.pokeTimestamps.filter(ts => now - ts < 2800);
    ui.pokeTimestamps.push(now);

    if (ui.pokeTimestamps.length >= 3) {
      ui.pokeTimestamps = [];
      canvasEngine.spawnStarBurst(x, y, 16, 'poke');
      triggerAnim('is-flustered');
      void celesta.play('poke');
      popQuoteFor('pokeWork', true);
      return;
    }

    canvasEngine.spawnStarBurst(x, y, 6, 'pet');
    triggerAnim('is-pet-bounce');
    void celesta.play('warn');
    popQuoteFor('pokeWarn', true);
    return;
  }

  // Normal happy headpat!
  canvasEngine.spawnStarBurst(x, y, 14, 'pet');
  triggerAnim('is-pet-bounce');
  void celesta.play('pet');
  popQuoteFor('petting', true);

  try {
    const snap = await apiFetch('/api/pet', { kind: 'pet' });
    applySnapshot(snap);
  } catch {
    showToast(t(ui.lang, 'toastError'));
  }
}

async function selectPose(pose) {
  try {
    const snap = await apiFetch('/api/pose', { pose });
    applySnapshot(snap);
    void celesta.play(pose === 'celebrate' ? 'celebrate' : 'pin');
    const poseLabel = t(ui.lang, `pose_${pose}`);
    showToast(t(ui.lang, 'toastPoseSynced', { pose: poseLabel }));
    if (pose !== 'auto') popQuoteFor(pose, true);
    else popQuoteFor(snap.effectiveState || 'idle', true);
  } catch {
    showToast(t(ui.lang, 'toastError'));
  }
}

async function patchSettings(patch, toastKey) {
  try {
    const snap = await apiFetch('/api/settings', patch);
    applySnapshot(snap);
    if (toastKey) showToast(t(ui.lang, toastKey));
  } catch {
    showToast(t(ui.lang, 'toastError'));
  }
}

async function addCustomQuote(state, text) {
  const trimmed = text.trim();
  if (!trimmed) return;
  try {
    const snap = await apiFetch('/api/quotes', { action: 'add', state, lang: ui.lang, text: trimmed });
    applySnapshot(snap);
    const input = $('quote-input');
    if (input) input.value = '';
    showBubble(trimmed, { interactive: true });
    void celesta.play('pet');
    showToast(t(ui.lang, 'toastQuoteAdded'));
  } catch {
    showToast(t(ui.lang, 'toastError'));
  }
}

async function removeCustomQuote(id) {
  try {
    const snap = await apiFetch('/api/quotes', { action: 'delete', id });
    applySnapshot(snap);
    showToast(t(ui.lang, 'toastQuoteDeleted'));
  } catch {
    showToast(t(ui.lang, 'toastError'));
  }
}

async function refreshQuotaManual() {
  if (ui.refreshingQuota) return;
  ui.refreshingQuota = true;
  const btn = $('quota-refresh-btn');
  if (btn) btn.classList.add('is-spinning');
  try {
    const snap = await apiFetch('/api/quota/refresh', { force: true });
    applySnapshot(snap);
    void celesta.play('pin');
    showToast(t(ui.lang, 'toastQuotaRefreshed'));
  } catch {
    showToast(t(ui.lang, 'toastError'));
  } finally {
    ui.refreshingQuota = false;
    if (btn) btn.classList.remove('is-spinning');
  }
}

async function applyThemeStudio() {
  if (!ui.themeDraft) return;
  try {
    const snap = await apiFetch('/api/theme/apply', ui.themeDraft);
    ui.themeDirty = false;
    applySnapshot(snap, { forceThemeSync: true });
    void celesta.play('save');
    showToast(t(ui.lang, 'toastThemeApplied'));
  } catch {
    showToast(t(ui.lang, 'toastThemeError'));
  }
}

async function resetThemeStudio() {
  try {
    const snap = await apiFetch('/api/theme/reset', {});
    ui.themeDirty = false;
    applySnapshot(snap, { forceThemeSync: true });
    void celesta.play('reset');
    showToast(t(ui.lang, 'toastThemeReset'));
  } catch {
    showToast(t(ui.lang, 'toastThemeError'));
  }
}

// ---------------------------------------------------------------------------
// Tab switching & Event wiring
// ---------------------------------------------------------------------------
function switchTab(tabId) {
  if (!VALID_TABS.has(tabId)) return;
  ui.tab = tabId;
  for (const btn of document.querySelectorAll('.tab-btn')) {
    const active = btn.dataset.tab === tabId;
    btn.classList.toggle('is-active', active);
    btn.setAttribute('aria-selected', String(active));
  }
  for (const panel of document.querySelectorAll('.tab-panel')) {
    const active = panel.id === `panel-${tabId}`;
    panel.hidden = !active;
    panel.classList.toggle('is-active', active);
  }
  if (tabId === 'companion') {
    canvasEngine.start();
  } else {
    canvasEngine.stop();
  }
}

function wireEvents() {
  // Tabs
  for (const btn of document.querySelectorAll('.tab-btn')) {
    btn.addEventListener('click', () => switchTab(btn.dataset.tab));
  }

  // Language switcher
  for (const btn of document.querySelectorAll('.lang-btn')) {
    btn.addEventListener('click', () => {
      const next = btn.dataset.lang;
      ui._langOverrideFromQuery = false;
      applyLanguage(next);
      void patchSettings({ language: next });
      if (!$('speech-bubble').hidden) {
        popQuoteFor(ui.snapshot?.effectiveState || 'idle', true);
      }
    });
  }

  // SFX toggle
  $('sfx-toggle')?.addEventListener('click', () => {
    const next = !(ui.snapshot?.settings?.sfxEnabled !== false);
    void patchSettings({ sfxEnabled: next }).then(() => {
      if (next) void celesta.play('pin');
    });
  });

  // Stage pointer + keyboard interactions
  const arena = $('stage-arena');
  if (arena) {
    arena.addEventListener('click', ev => {
      if (ev.target.closest('#speech-bubble')) return;
      void handleStageClick(ev.clientX, ev.clientY);
    });
    arena.addEventListener('keydown', ev => {
      if (ev.key === 'Enter' || ev.key === ' ') {
        ev.preventDefault();
        void handleStageClick();
      }
    });
    arena.addEventListener('pointermove', ev => {
      const rect = arena.getBoundingClientRect();
      canvasEngine.setPointer(true, ev.clientX - rect.left, ev.clientY - rect.top);
      if (ui.toy === 'laser' && Math.random() < 0.08) {
        void celesta.play('laser');
      }
    });
    arena.addEventListener('pointerleave', () => {
      canvasEngine.setPointer(false);
    });
  }

  $('speech-bubble')?.addEventListener('click', () => {
    $('speech-bubble').hidden = true;
  });

  // Toy buttons
  for (const btn of document.querySelectorAll('.toy-btn')) {
    btn.addEventListener('click', () => {
      const toy = btn.dataset.toy || 'none';
      ui.toy = toy;
      const stage = $('stage-arena');
      if (stage) stage.dataset.toy = toy;
      for (const b of document.querySelectorAll('.toy-btn')) {
        const active = b.dataset.toy === toy;
        b.classList.toggle('is-active', active);
        b.setAttribute('aria-pressed', String(active));
      }
      renderDynamicText();
      void patchSettings({ toyMode: toy });
      if (toy === 'laser') {
        void celesta.play('laser');
        popQuoteFor('toyLaser', true);
      } else if (toy === 'planet') {
        void celesta.play('planet');
        popQuoteFor('toyPlanet', true);
      }
    });
  }

  // Pose buttons
  for (const btn of document.querySelectorAll('.pose-btn')) {
    btn.addEventListener('click', () => void selectPose(btn.dataset.pose));
  }

  // Companion switches
  $('toggle-composer-pet')?.addEventListener('change', ev => {
    const showComposerPet = Boolean(ev.target.checked);
    void patchSettings({ showComposerPet }, showComposerPet ? 'toastPetShown' : 'toastPetHidden');
  });
  $('toggle-night-routine')?.addEventListener('change', ev => {
    void patchSettings({ routineEnabled: Boolean(ev.target.checked) });
  });
  $('toggle-bubbles')?.addEventListener('change', ev => {
    const showBubbles = Boolean(ev.target.checked);
    if (!showBubbles) $('speech-bubble').hidden = true;
    void patchSettings({ showBubbles });
  });

  // Custom quotes
  $('quote-form')?.addEventListener('submit', ev => {
    ev.preventDefault();
    const state = $('quote-category')?.value || 'any';
    const text = $('quote-input')?.value || '';
    void addCustomQuote(state, text);
  });
  $('quote-test-btn')?.addEventListener('click', () => {
    const state = $('quote-category')?.value || 'any';
    popQuoteFor(state === 'any' ? 'petting' : state, true);
    void celesta.play('pet');
  });

  // Telemetry visibility switches & refresh
  $('toggle-quota-card')?.addEventListener('change', ev => {
    void patchSettings({ showQuotaCard: Boolean(ev.target.checked) });
  });
  $('toggle-context-card')?.addEventListener('change', ev => {
    void patchSettings({ showContextCard: Boolean(ev.target.checked) });
  });
  $('quota-refresh-btn')?.addEventListener('click', () => void refreshQuotaManual());

  // Theme Studio presets & sliders
  const updateDraft = patch => {
    ui.themeDraft = {
      ...(ui.themeDraft || ui.snapshot?.theme?.controls || {
        normalCardOpacity: 48,
        strongCardOpacity: 82,
        sidebarOpacity: 85,
        homeWallpaperOpacity: 1.0,
        chatWallpaperOpacity: 1.0,
        accentPreset: 'default'
      }),
      ...patch
    };
    ui.themeDirty = true;
    renderThemePreview(ui.themeDraft, ui.snapshot?.theme?.hasBackup);
  };

  for (const btn of document.querySelectorAll('.preset-card')) {
    btn.addEventListener('click', () => {
      updateDraft({ accentPreset: btn.dataset.preset });
      void celesta.play('pin');
    });
  }

  $('slider-normal-card')?.addEventListener('input', ev => updateDraft({ normalCardOpacity: Number(ev.target.value) }));
  $('slider-strong-card')?.addEventListener('input', ev => updateDraft({ strongCardOpacity: Number(ev.target.value) }));
  $('slider-sidebar')?.addEventListener('input', ev => updateDraft({ sidebarOpacity: Number(ev.target.value) }));
  $('slider-home-wp')?.addEventListener('input', ev => updateDraft({ homeWallpaperOpacity: Number(ev.target.value) }));
  $('slider-chat-wp')?.addEventListener('input', ev => updateDraft({ chatWallpaperOpacity: Number(ev.target.value) }));

  $('theme-apply-btn')?.addEventListener('click', () => void applyThemeStudio());
  $('theme-reset-btn')?.addEventListener('click', () => void resetThemeStudio());

  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      canvasEngine.stop();
    } else {
      if (ui.tab === 'companion') canvasEngine.start();
      void fetchState();
    }
  });
}

// ---------------------------------------------------------------------------
// Bootstrap
// ---------------------------------------------------------------------------
(function init() {
  const params = new URLSearchParams(window.location.search || '');
  const qTab = params.get('tab');
  const qLang = params.get('lang');
  if (qLang) {
    ui._langOverrideFromQuery = true;
    applyLanguage(qLang);
  } else {
    applyLanguage('zh');
  }
  if (qTab && VALID_TABS.has(qTab)) {
    switchTab(qTab);
  }

  wireEvents();
  canvasEngine.start();

  void fetchState().then(() => {
    if (ui.snapshot?.settings?.showBubbles !== false) {
      popQuoteFor(ui.snapshot?.effectiveState || 'idle', false);
    }
  });

  ui.pollTimer = setInterval(() => {
    if (!document.hidden) void fetchState();
  }, 2500);
})();
