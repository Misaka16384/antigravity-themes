# Agy Orbital Theme (`v2.0.0`)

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
- **Live Seated Pixel Gemini-chan Workstation (`hooks.json` + `scripts/pet-hook.mjs`)**:
  - Pure transparent `chatColumn` SVGs (`33–55 KiB`, native 1:1 `64×64` crisp pixels, 100% discrete `steps()` CSS ticks, `@media (prefers-reduced-motion: reduce)` supported):
    - **Working**: Seated on her cyber chair with real pixel-art shoulder-connected typing hands tapping on a glowing backlit laptop keyboard + live code lines + blinking cursor + bouncing `···` dots.
    - **Idle**: Seated beside her closed sleeping laptop, sipping happily from her starry blue mug (with the desk mug hidden in exact phase sync!) alternating with peaceful cat-tail wagging & a cyan star pop.
    - **Failed**: Shivering reaction + red alert mark + smoking glitch laptop.
  - Requires `node` on `PATH` for live state transitions; gracefully remains in the cozy seated `idle` state if Node.js is absent.

## Usage

Open **Agy Orbital** under **Customizations / Plugins** and click **Apply** under **Themes**, or select **Agy Orbital** in **Settings > Appearance > Preset** (Dark mode). Toggle **Strong contrast** anytime to switch between ~48% Liquid Glass and 82% Smoked Glass.

## Credits & Non-Commercial Fan-Art Attribution

The pixel Gemini-chan sprite sheets embedded in `assets/chat-column-dark.svg` and `assets/states/*.svg`, as well as the orbital singularity fan-art wallpaper, are used strictly for **personal, non-commercial** customization:

- **Pixel Sprite Asset**: [yiqiangchen2026/pixel-ai-chan](https://github.com/yiqiangchen2026/pixel-ai-chan) (`characters/10_gemini_chan`, `64×64 side2` sheets, **CC BY-NC-SA 4.0**)
- **Original Character Design**: [ZipZipPipe（胖次狐）](https://space.bilibili.com/4168597) via [lmy414/ai-chan-sheets](https://github.com/lmy414/ai-chan-sheets) (**CC BY-NC-SA 4.0**)
- **Pixel Pipeline & Mannequins**: [cayden970207/nb3-pixel-character-craft](https://github.com/cayden970207/nb3-pixel-character-craft) (**CC0 1.0 / MIT**)
- **Wallpaper Artwork**: Agy orbital singularity fan-art (strictly non-commercial sharing; rights holders may contact the repository maintainer for prompt removal).
