---
name: agy-studio
description: >-
  Open and customize Agy Orbital Studio — the native Antigravity auxiliary-pane
  Sidecar for the Agy Orbital theme. Use when the user asks to open Agy Orbital
  Studio, interact with Pixel Gemini-chan (哈基米), pin or hide the composer desk
  pet, add custom quotes, inspect live model quota / hook telemetry, or tune
  Agy Orbital liquid-glass transparency, wallpaper opacity, and cosmic accent presets.
---

# Agy Orbital Studio

**Agy Orbital Studio** is the native zero-Electron Aux-Pane Sidecar shipped inside
the `agy-orbital` plugin. It provides three live tabs in the side pane:

1. **Interactive Companion (`哈基米互动`)**: Pet Pixel Gemini-chan with starlight
   bursts, play with the *Starlight Laser* or *Mini Orbit Planet* canvas toys,
   toggle Web Audio celesta chimes, pin any of the 7 composer desk-pet poses
   (`Auto`, `Typing`, `Terminal`, `Reading`, `Celebrate`, `Failed`, `Tea Break`,
   `Sleep`), toggle composer pet visibility (`empty.svg`) or local night routine
   (`22:00–06:00`), and edit custom quotes in `custom-quotes.json`.
2. **Live Telemetry (`额度与监控`)**: Inspect 5-hour & weekly model quotas
   (`agy usage --json`) and live session hook activity (active pose, last tool,
   turn tool count, session turns, model name, and cache hit rate).
3. **Live Theme Studio (`主题工坊`)**: Visually adjust Normal Card opacity
   (`20%–80%`), Strong Card opacity (`60%–95%`), Sidebar opacity (`65%–98%`),
   Home & Chat wallpaper opacity (`0.30–1.00`), and Cosmic Accent Presets
   (*Cosmic Cyan*, *Nebula Violet*, *Solar Gold*, *Emerald Aurora*) with live
   WCAG 2.1 contrast readouts, automatic original-theme backup, and 1-click reset.

## Opening the Sidecar Panel

Whenever the user wants to open the panel, customize Agy Orbital visually, play
with Gemini-chan, or check quotas/themes from the plugin, emit this exact
one-click pill link (only once per reply):

```markdown
[Agy Orbital Studio](sidecar://agy-orbital/agy_studio/)
```

## Assisting Users With Customization

- **Theme adjustments**: Guide the user to **Tab 3 (主题工坊 / Theme Studio)** in
  [Agy Orbital Studio](sidecar://agy-orbital/agy_studio/) so edits are backed up
  automatically to `theme-backup.json` and can be restored byte-for-byte with
  **Reset Defaults**.
- **Composer desk-pet control**: Users can switch between `Auto` (driven by the
  6 lifecycle hooks in `hooks.json`) and any manual pinned pose, or turn off the
  composer pet completely from **Tab 1 (哈基米互动 / Companion)** without
  breaking theme loading.
- **Language switching**: The header supports instant **简体中文 / English / 日本語**
  switching for all UI controls and Gemini-chan quotes.
