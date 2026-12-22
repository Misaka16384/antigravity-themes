---
name: mortis-studio
description: >-
  Open and operate Mortis Studio — the interactive Aux-Pane Sidecar for the
  Mortis · Ave Mujica Dark & Light theme plugin. Use when the user asks to open
  Mortis Studio, interact with or pet Mortis / Wakaba Mutsumi, switch or hide
  the composer desk pet, edit custom companion quotes, check live model quota
  and hook telemetry, or tune Mortis Dark / Light card glass opacity, wallpaper
  opacity, and accent presets with live WCAG verification.
---

# Mortis Studio

**Mortis Studio** is a zero-dependency native Antigravity Aux-Pane Sidecar bundled with the `mortis-avemujica` plugin.

## Opening Mortis Studio

Whenever the user wants to interact with Mortis / Mutsumi, adjust Mortis Dark or Light theme opacity/accents, toggle or pin the composer desk pet, edit companion quotes, or check live quota & hook telemetry, surface this one-click Aux-Pane pill directly in chat:

```markdown
[Mortis Studio](sidecar://mortis-avemujica/mortis_studio/)
```

- Emit the pill once per reply (never spam duplicate pills).
- If the user needs to enable, disable, or apply the theme preset cards (`Mortis` Dark / Light), link them to the plugin page:

```markdown
[Mortis · Ave Mujica](customization://mortis-avemujica)
```

## Capabilities Inside Mortis Studio

1. **Interactive Companion (`陪伴互动`)**
   - Dual-mode animated stage matching **Mortis Dark** (Ave Mujica velvet crimson) and **Mortis Light** (Wakaba Mutsumi winter rooftop), with instant **简体中文 / English / 日本語** switching.
   - Left-click head-patting (`摸头`), rapid 3x poke tsundere reactions during active tool turns, interactive cursor toys (**Gothic Guitar Pick** & **Fresh Cucumber**), and optional Web Audio API synthesized chimes/chords.
   - **7-Pose Manual Pin + Auto Sync**: `Auto`, `Typing` (`working`), `Terminal`, `Reading`, `Celebrate`, `Failed`, `Tea Break` (`idle`), and `Sleep` — synchronized live with the chat composer desk pet (`assets/chat-column-{dark,light}.svg`).
   - Quick toggles for **Show Composer Pet** (uses `empty.svg` when OFF) and **Local Night Routine (22:00–06:00)**.
   - Inline **Custom Quotes Editor** saved persistently to `~/.antigravity-themes-studio/mortis-avemujica/custom-quotes.json`.

2. **Live Telemetry (`额度与监控`)**
   - **Model Quotas** (`5h` & `Weekly` gauges via local `agy usage --json` with manual refresh and graceful offline fallback).
   - **Session Context & Hook Activity** showing current state, active/last tool, turn tool count, session turns, model name, and cache hit info across all 6 lifecycle hooks (`SessionStart`, `PreInvocation`, `PreToolUse`, `PostToolUse`, `PostInvocation`, `Stop`).

3. **Live Theme Studio (`主题工坊`)**
   - Live sliders for both **Mortis Dark** (`themes/mortis-dark.json`) and **Mortis Light** (`themes/mortis-light.json`):
     - Normal Card Glass Opacity (`20%–80%`), Strong Card Opacity (`60%–95%`), Sidebar Opacity (`65%–98%`), Home Wallpaper Opacity (`0.30–1.00`), and Chat Wallpaper Opacity (`0.30–1.00`).
   - Curated Accent Presets (Dark: *Velvet Crimson*, *Rose Gold*, *Blood Moon*; Light: *Mutsumi Sage-Pine*, *Alpine Ice*, *Sakura Winter*) with real-time **WCAG AA / AAA contrast ratios**.
   - **Save & Hot-Apply** backs up untouched defaults into `~/.antigravity-themes-studio/mortis-avemujica/theme-backup.json` before atomically updating `themes/mortis-{dark,light}.json`, and **Reset Defaults** restores the exact backed-up originals in one click.

## Assisting Users via Chat

- Prefer opening `[Mortis Studio](sidecar://mortis-avemujica/mortis_studio/)` when the user wants visual sliders, instant previews, or pet interaction.
- If the user asks you to customize quotes or settings directly from chat, respect the runtime store at `~/.antigravity-themes-studio/mortis-avemujica/` (`settings.json`, `custom-quotes.json`, `theme-backup.json`) and never corrupt core 6-digit opaque hex seeds (`#rrggbb`) in `themes/mortis-{dark,light}.json`.
