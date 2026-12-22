# Agy Orbital Theme & Studio (`v3.0.0`)

A dark cosmic liquid-glass UI theme plugin for Antigravity, crafted from Agy's orbital singularity artwork with native **2K QHD** layered animated wallpapers, a seam-matched deep space-navy sidebar, and a live conversation-state **Pixel Gemini-chan** desk workstation perched cleanly above the chat composer.

## Highlights

- **Seam-Matched Orbital Palette & 18 WCAG AA/AAA Syntax Tokens**:
  - `background: #0f131c` and 85% `sidebar: #0f131cd9` matched directly to the orbital night-sky left edge of `chat-dark.webp`, paired with starlight ice-white foreground (`#eaf0fc`), horizon cyan primary (`#6cc8ff`, `10.25:1` button contrast), and 18 crisp syntax tokens (`>= 6.78:1` on Normal cards, `>= 7.54:1` on Strong cards).
- **Normal Liquid Glass vs. Strong Smoked Glass**:
  - **Normal Contrast**: 48% cosmic sapphire liquid-glass cards (`#15223d7a`) with a luminous frost-cyan specular rim (`#dff4ffa8`) and 85% sidebar (`#0f131cd9`).
  - **Strong Contrast**: 82% smoked sapphire glass cards (`#0e1422d1`) and 92% deep-space sidebar (`#0c1018eb`) for extra legibility while preserving layered glass depth.
- **Native 2K QHD Layered Animated Wallpapers (`2560×1440`, 16 frames @ 160 ms, Remote-Desktop Friendly)**:
  - `assets/home-dark.webp` (`2.04 MiB`) & 100% uniform zero-gradient `assets/chat-dark.webp` (`1.38 MiB`, `96.1%–97.3%` static pixels per frame, bare `#eef4ff` chat contrast `p05 = 8.89:1` / `med = 14.89:1`).
  - **100% Static A-Shaped Möbius Star Ring & Deck**: Zero warping, zero floating dust clutter, and zero background wobble.
  - **Gentle Layered Hair Sway & Crisp Starlight**: True 3-layer cutout animating Agy's loose lavender-silver hair in a smooth `~10.8 px` zero-G breeze over a clean static scaffolding plate, paired with 42 twinkling dark-sky stars and an always-lit elongating top apex star flare + subtle hairpin glint.
- **Live 6-Hook, 8-State Seated Pixel Gemini-chan Workstation (`hooks.json` + `scripts/pet-hook.mjs`)**:
  - Pure transparent `chatColumn` SVGs (`28–55 KiB`, native 1:1 `64×64` crisp pixels, 100% discrete `steps()` CSS ticks, `@media (prefers-reduced-motion: reduce)` supported) wired to all 6 Antigravity lifecycle hooks:
    - **`working` / `terminal` / `reading`**: Automatically tracks code edits, terminal runs (`>_` console), and file/web searches (magnifying glass + document scanlines).
    - **`celebrate`**: Green `✓` + starry confetti burst + happy `^ ^` cheering on long or multi-tool completions.
    - **`failed`**: Shivering reaction + red alert `!` + smoking glitch laptop.
    - **`idle` / `sleeping` / `empty`**: Seated starry-mug tea sipping (synced hidden desk mug!), automatic `22:00–06:00` crescent-moon `Zzz` night sleep routine, plus 1-click hide toggle.
- **Native Aux-Pane Sidecar — `Agy Orbital Studio` (`sidecars/agy_studio/`, Zero Electron)**:
  - **Interactive Companion**: Starry orbital stage with mouse petting (`摸头` starlight bursts + counter), rapid-poke reaction, interactive stage toys (*Starlight Laser* & *Mini Orbit Planet*), Web Audio celestial celesta chimes, **简体中文 / English / 日本語** quotes + `custom-quotes.json` editor, and 8-pose pin live-synced to the chat composer.
  - **Live Telemetry**: Local read-only `5h` & `Weekly` model quota gauges (`agy usage --json`) and session context / cache-hit / hook monitor.
  - **Live Theme Studio**: Visual sliders for Normal/Strong glass card opacity, sidebar opacity, wallpaper opacity, 4 cosmic accent presets (*Cosmic Cyan*, *Nebula Violet*, *Solar Gold*, *Emerald Aurora*), live **WCAG 2.1 AAA** contrast badges, atomic **Save & Hot-Apply**, and 1-click **Reset Defaults**.
  - Requires **Node.js** (`node` on `PATH`) for live hooks & Sidecar Studio; themes and seated `idle` pet work gracefully without Node.js.

## Usage

1. Open **Agy Orbital** under **Customizations / Plugins** and click **Apply** under **Themes**, or select **Agy Orbital** in **Settings > Appearance > Preset** (Dark mode).
2. Open **Overview → Plugins → `Agy Orbital Studio`** in any conversation to launch the interactive companion, live telemetry, and visual Theme Studio side pane (zero Electron required!).

## Credits & Non-Commercial Fan-Art Attribution

The pixel Gemini-chan sprite sheets embedded in `assets/chat-column-dark.svg` and `assets/states/*.svg`, as well as the orbital singularity fan-art wallpaper, are used strictly for **personal, non-commercial** customization:

- **Pixel Sprite Asset**: [yiqiangchen2026/pixel-ai-chan](https://github.com/yiqiangchen2026/pixel-ai-chan) (`characters/10_gemini_chan`, `64×64 side2` sheets, **CC BY-NC-SA 4.0**)
- **Original Character Design**: [ZipZipPipe（胖次狐）](https://space.bilibili.com/4168597) via [lmy414/ai-chan-sheets](https://github.com/lmy414/ai-chan-sheets) (**CC BY-NC-SA 4.0**)
- **Pixel Pipeline & Mannequins**: [cayden970207/nb3-pixel-character-craft](https://github.com/cayden970207/nb3-pixel-character-craft) (**CC0 1.0 / MIT**)
- **Wallpaper Artwork**: Agy orbital singularity fan-art (strictly non-commercial sharing; rights holders may contact the repository maintainer for prompt removal).
