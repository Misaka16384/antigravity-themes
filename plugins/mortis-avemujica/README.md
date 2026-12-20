# Mortis · Ave Mujica Theme (`v2.0.0`)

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
- **Live Seated Desk Pets (`hooks.json` + `scripts/pet-hook.mjs`)**:
  - Zero-mask transparent `chatColumn` SVGs (`35–78 KiB`, 100% discrete low-CPU `steps()` CSS ticks, `@media (prefers-reduced-motion: reduce)` supported) driving real conversation states (`working` / `failed` / `idle`):
    - **Working**: Seated in her study chair with real in-sprite shoulder-connected typing hands tapping on a glowing backlit laptop keyboard + live scrolling code + blinking cursor + bouncing `···` dots.
    - **Idle**: Comfortably seated beside her closed sleeping laptop, lifting her steaming teacup to sip (with the desk mug hidden in exact phase sync!) alternating with seated cucumber munching (Dark) or calm blinking & gentle head-tilt (Light).
    - **Failed**: Error alert indicator + glitching smoking laptop.
  - Requires `node` on `PATH` for live state transitions; gracefully remains in the cozy seated `idle` state if Node.js is absent.

## Usage

Open **Mortis · Ave Mujica** under **Customizations / Plugins** and click **Apply** under **Themes**, or select **`Mortis`** in **Settings > Appearance > Preset** so Dark & Light follow your system appearance automatically. Toggle **Strong contrast** anytime to switch between ~50% Liquid Glass and 82% Smoked Glass.

## Credits & Non-Commercial Fan-Art Attribution

All fan-art illustrations and chibi pixel sprites embedded in this plugin are shared strictly for **personal, non-commercial** customization. All character, artwork, and sprite copyrights belong to their respective original creators and rights holders:

- **Chibi Sprite Gallery**: [legeling/awesome-codex-pet](https://github.com/legeling/awesome-codex-pet) (repository tooling MIT)
  - Dark Mode Gothic Stage Mortis: `pets/wakaba-mutsumi--carambola` by **Carambola** (non-commercial fan-art)
  - Light Mode Sailor Uniform Mutsumi: `pets/wakaba-mutsumi--st0ff3l` by **St0ff3l** (non-commercial fan-art)
- **Wallpapers**: Ave Mujica Mortis fan-art (Danbooru `#10271863`) and winter rooftop Wakaba Mutsumi fan-art (non-commercial fan-art; rights holders may contact the repository maintainer for prompt removal).
