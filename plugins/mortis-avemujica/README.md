# Mortis · Ave Mujica Theme & Studio (`v3.0.0`)

A paired **Dark & Light** UI theme plugin for Antigravity capturing the duality of **Wakaba Mutsumi** (snowy winter rooftop daylight) and **Mortis** (velvet crimson gothic stage shadow) from *BanG Dream! Ave Mujica*. Both modes share the unified preset label **`Mortis`** so switching appearance modes transitions seamlessly between her two personas.

## Highlights

- **Dark Mode (`Mortis` · Velvet Crimson Theater)**:
  - Unified Ave Mujica velvet blood-crimson chrome (`#350709` `background` & `#350709d9` 85% `sidebar`) matched bit-for-bit (`ΔRGB = 0`) to the uniform crimson curtain wall in `chat-dark.webp`, paired with porcelain moonlight text (`#faf0f2`), luminous crimson-rose primary (`#ff6380`), and 18 WCAG AAA syntax tokens (`>= 7.0:1` on cards).
  - **Normal vs. Strong Glass**: Normal mode features 49% velvet-crimson liquid-glass cards (`#3d080c7d`) with a luminous rose-ivory specular rim (`#ffc4d0a6`); Strong contrast steps up to 82% smoked-glass cards (`#310609d1`) and 92% sidebar (`#2b0608eb`).
  - **Native 2K QHD Animated Wallpapers (`2560×1440`, 16 frames @ 160 ms)**: `home-dark.webp` (`0.88 MiB`) and uniform zero-gradient `chat-dark.webp` (`0.45 MiB`, `>97%` static pixels per frame, bare `#f5ecee` contrast `p05 = 11.99:1` / `med = 15.28:1`) with true 3-layer hair-tips sway over a 100% static beret, shoulder, and tweed cape plus 18 sparse gothic crimson petals.
- **Light Mode (`Mortis` · Winter Rooftop Mutsumi)**:
  - Seam-matched overcast winter sky-mist chrome (`#ccd5df` `background` & `#ccd5dfd9` 85% `sidebar`), deep obsidian-navy ink (`#0e1623`), and Wakaba Mutsumi's signature deep **sage-pine** primary (`#195e4d`, `7.37:1` button contrast) + **alpine sailor-blue** links (`#1e4f88`) + 18 high-contrast winter syntax tokens (zero jarring red on non-error tokens).
  - **Normal vs. Strong Glass**: Normal mode uses 53% airy frosted snow-crystal cards (`#f4f8fc87`); Strong contrast upgrades to 82% frosted snow cards (`#ffffffd1`) and 92% sky-mist sidebar (`#d5dee8eb`).
  - **Native 2K QHD Animated Wallpapers (`2560×1440`, 16 frames @ 160 ms)**: `home-light.webp` (`2.11 MiB`) and uniform zero-gradient `chat-light.webp` (`0.90 MiB`, `>91–95%` static per frame, bare `#0e1623` contrast `p05 = 10.75:1` / `med = 12.97:1`) with full-length gentle layered hair breeze over 100% static mountains and railings, 36 static background snow specks cleaned out, and 24 crisp falling snowflakes.
- **Live 6-Hook, 8-State Seated Desk Pets (`hooks.json` + `scripts/pet-hook.mjs`)**:
  - Zero-mask transparent `chatColumn` SVGs (`23–78 KiB`, 100% discrete low-CPU `steps()` CSS ticks, `@media (prefers-reduced-motion: reduce)` supported) wired to all 6 Antigravity lifecycle hooks (`SessionStart`, `PreInvocation`, `PreToolUse`, `PostToolUse`, `PostInvocation`, `Stop`):
    - **`working` / `terminal` / `reading`**: Automatically detects code edits, terminal commands (`>_` green console), and file/search reads (magnifying glass + document scanlines).
    - **`celebrate`**: Green `✓` + pixel sparkles on long or multi-tool turn completion (`>= 3` tool calls or `>= 15s`).
    - **`failed`**: Error alert `!` + smoking red-`×` laptop + Mortis dramatic face-down flop / Mutsumi pout.
    - **`idle` / `sleeping` / `empty`**: Seated steaming teacup sipping (synced hidden desk mug!) during daytime, automatic `22:00–06:00` crescent-moon `Zzz` night routine, plus 1-click hide toggle (`empty.svg`).
- **Native Aux-Pane Sidecar — `Mortis Studio` (`sidecars/mortis_studio/`, Zero Electron)**:
  - **Interactive Companion**: Dual Dark Mortis / Light Mutsumi stage with mouse petting (`摸头` particle bursts + persistent counter), rapid-poke tsundere reaction, interactive stage toys (*Gothic Guitar Pick* & *Fresh Cucumber*), Web Audio chimes, **简体中文 / English / 日本語** quotes + inline `custom-quotes.json` editor, and 8-pose manual pin live-synced to the chat composer.
  - **Live Telemetry**: Local read-only `5h` & `Weekly` model quota gauges (`agy usage --json`) and session context / hook activity monitor.
  - **Live Theme Studio**: Visual sliders for Normal/Strong glass card opacity, sidebar opacity, wallpaper opacity, curated Dark/Light accent presets, live **WCAG AA/AAA** contrast readouts, atomic **Save & Hot-Apply**, and 1-click **Reset Defaults** (backed up byte-for-byte in `theme-backup.json`).
  - Requires **Node.js** (`node` on `PATH`) for live hooks & Sidecar Studio; themes and seated `idle` pets still work cleanly without Node.js.

## Usage

1. Open **Mortis · Ave Mujica** under **Customizations / Plugins** and click **Apply** under **Themes**, or select **`Mortis`** in **Settings > Appearance > Preset** so Dark & Light follow your system appearance automatically.
2. Open **Overview → Plugins → `Mortis Studio`** in any conversation to launch the interactive companion, live telemetry, and visual Theme Studio side pane (zero Electron required!).

## Credits & Non-Commercial Fan-Art Attribution

All fan-art illustrations and chibi pixel sprites embedded in this plugin are shared strictly for **personal, non-commercial** customization. All character, artwork, and sprite copyrights belong to their respective original creators and rights holders:

- **Chibi Sprite Gallery**: [legeling/awesome-codex-pet](https://github.com/legeling/awesome-codex-pet) (repository tooling MIT)
  - Dark Mode Gothic Stage Mortis: `pets/wakaba-mutsumi--carambola` by **Carambola** (non-commercial fan-art)
  - Light Mode Sailor Uniform Mutsumi: `pets/wakaba-mutsumi--st0ff3l` by **St0ff3l** (non-commercial fan-art)
- **Wallpapers**: Ave Mujica Mortis fan-art (Danbooru `#10271863`) and winter rooftop Wakaba Mutsumi fan-art (non-commercial fan-art; rights holders may contact the repository maintainer for prompt removal).
