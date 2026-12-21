# Antigravity Themes (`v2.0.0`)

Curated **2K QHD** animated liquid-glass theme plugins for **Google Antigravity**, featuring layered background-free hair motion, zero-gradient uniform chat legibility, seam-matched sidebars, Normal vs. Strong glass contrast tiers, and live `hooks.json` seated typing & tea-sipping desk pets.

精选 **Google Antigravity** 2K QHD 动态液态玻璃主题插件合集：分层无背景拖拽动态发丝、零渐变均匀聊天护眼对比度、边栏与壁纸无缝一体化配色、普通液态玻璃 / 高对比烟熏玻璃双模式，以及由 `hooks.json` 实时驱动的**坐姿敲代码 / 喝茶摸鱼**桌面小宠物。

<p align="center">
  <a href="https://github.com/Misaka16384/antigravity-themes/releases/download/v2.0.0/antigravity-themes-promo-1080p60.mp4">
    <img src="previews/showcase-demo.webp" alt="Antigravity Themes v2.0 — 25s Animated Showcase" width="100%" />
  </a>
  <br />
  <sub>
    🎬 <strong>25s Animated Showcase</strong> ·
    <a href="https://github.com/Misaka16384/antigravity-themes/releases/download/v2.0.0/antigravity-themes-promo-1080p60.mp4">
      ▶ Download Full 1080p @ 60fps MP4 with Original Stereo Soundtrack (16.9 MiB)
    </a>
    ·
    <a href="https://github.com/Misaka16384/antigravity-themes/releases/tag/v2.0.0">Release v2.0.0</a>
  </sub>
</p>

---

## Previews / 效果预览

### 1. Native `2560×1440` (2K QHD) Home & Uniform Chat Wallpapers
![2K QHD Wallpapers Showcase](previews/wallpapers-2k-showcase.jpg)

### 2. Seam-Matched Sidebars & Liquid-Glass Cards (All 3 Themes)
![All 3 Themes Sidebar Seam Consistency & Liquid Glass](previews/themes-seam-overview.png)

### 3. Live Hook-Driven Seated Desk Pets (`Working` Typing Hands & `Idle` Tea-Sipping)
![Seated Desk Pets Typing and Tea-Sipping](previews/desk-pets-seated.png)

---

## Included Plugins & Specifications / 插件与特性总览

| Plugin / Preset | Mode | Native 2K Wallpapers (`2560×1440`, `16f @ 160ms`) | Static % (RDP Friendly) | Sidebar Seam Match | Normal Glass / Strong Smoked Glass | Bare Chat WCAG AAA | Seated Desk Pet (`hooks.json`) |
|---|---|---|---|---|---|---|---|
| **`mortis-avemujica`** (`Mortis`) | **Dark** | `home-dark.webp` (`0.88 MiB`) · `chat-dark.webp` (`0.45 MiB`) — layered hair-tips sway over static beret/cape + 18 sparse crimson petals | **97.4%** / **98.1%** | `#350709` (`ΔRGB = 0` vs crimson curtain) | Card `49%` (`#3d080c7d`) / `82%` (`#310609d1`) | `p05 11.99:1` · `med 15.28:1` | Gothic Mortis typing on backlit keys ↔ sipping red tea / munching cucumber |
| **`mortis-avemujica`** (`Mortis`) | **Light** | `home-light.webp` (`2.11 MiB`) · `chat-light.webp` (`0.90 MiB`) — full-length gentle hair breeze over static mountains/railings + 24 falling snowflakes | **91.6%** / **95.1%** | `#ccd5df` (overcast sky-mist) · Mutsumi sage-pine `#195e4d` + sailor-blue `#1e4f88` | Card `53%` (`#f4f8fc87`) / `82%` (`#ffffffd1`) | `p05 10.75:1` · `med 12.97:1` | Sailor Mutsumi typing on backlit keys ↔ cupping white teacup / calm blink & head-tilt |
| **`agy-orbital`** (`Agy Orbital`) | **Dark** | `home-dark.webp` (`2.04 MiB`) · `chat-dark.webp` (`1.38 MiB`) — static A-shaped Möbius ring & deck, `~10.8 px` layered left hair sway, 42 twinkling stars + always-lit elongating apex star flare | **96.1%** / **97.3%** | `#0f131c` (orbital deep-navy) | Card `48%` (`#15223d7a`) / `82%` (`#0e1422d1`) | `p05 8.89:1` · `med 14.89:1` | Pixel Gemini-chan (`64×64`) typing on backlit keys ↔ sipping starry mug / star pop |

### Key Engineering Highlights / 核心设计亮点
- **Zero-Mask Transparent `chatColumn` (`33–78 KiB`)**: No narrow dark corridor boxes, no vertical seams, and no wide-table clipping; every CSS animation strictly uses low-CPU discrete `steps()` ticks with `@media (prefers-reduced-motion: reduce)` support.
- **Real In-Sprite Single-Pair Typing Hands**: Character resting arms are cleanly repainted in-sprite and replaced with one shoulder-connected typing pair resting directly on the laptop keyboard (zero double-hands/floating-arm artifacts).
- **Normal Liquid Glass vs. Strong Smoked Glass**: Toggle **Settings > Appearance > Strong contrast** anytime to switch between ~48–53% translucent liquid-glass cards (`85%` sidebar) and 82% smoked-glass cards (`92%` sidebar) — with all 18 syntax tokens verified WCAG AA/AAA across both modes.

---

## Installation / 安装方式

### Option A — One-Command Installer (Recommended / 推荐)

**Windows (PowerShell):**
```powershell
git clone https://github.com/Misaka16384/antigravity-themes.git
cd antigravity-themes
.\install.ps1                # Install both plugins / 安装全部两套插件
.\install.ps1 -Only mortis   # Or install Mortis only / 仅安装 Mortis
.\install.ps1 -Only agy      # Or install Agy Orbital only / 仅安装 Agy Orbital
```

**macOS / Linux (Bash):**
```bash
git clone https://github.com/Misaka16384/antigravity-themes.git
cd antigravity-themes
chmod +x install.sh
./install.sh                 # Install both plugins / 安装全部两套插件
./install.sh --only mortis   # Or install Mortis only
./install.sh --only agy      # Or install Agy Orbital only
```

### Option B — CLI or Manual `.zip` Install / 命令行或压缩包安装

Prebuilt, strictly validated release archives live in [`dist/`](dist/):
- [`dist/mortis-avemujica.zip`](dist/mortis-avemujica.zip)
- [`dist/agy-orbital.zip`](dist/agy-orbital.zip)

Using `agy` CLI (when supported) or manual extraction:
```bash
# Option 1: Install from local folder or zip
agy plugin install ./plugins/mortis-avemujica
agy plugin install ./plugins/agy-orbital

# Option 2: Manual unzip directly into ~/.gemini/config/plugins/
# Windows: %USERPROFILE%\.gemini\config\plugins\mortis-avemujica\plugin.json
# macOS/Linux: ~/.gemini/config/plugins/mortis-avemujica/plugin.json
```

### Applying the Theme / 启用主题
1. Reload or restart **Antigravity**.
2. Open **Settings → Appearance → Preset** (or **Customizations → Plugins → Themes**) and choose **`Mortis`** (automatically pairs Dark & Light!) or **`Agy Orbital`**.
3. Toggle **Strong contrast** anytime to switch between ~50% Liquid Glass and 82% Smoked Glass.

---

## Live Desk-Pet Hooks Note / 桌面小宠物实时联动说明

Each plugin ships a lightweight zero-dependency hook (`hooks.json` + `scripts/pet-hook.mjs`) that atomically swaps `assets/chat-column-*.svg` between prebuilt `idle`, `working`, and `failed` states:
- `PreInvocation` → **`working`** (seated typing on backlit laptop + scrolling code + `···` dots)
- `PostToolUse` (on tool error) / `Stop` (`ERROR`) → **`failed`** (smoking glitch laptop + alert `!`)
- `Stop` (normal completion) → **`idle`** (closed laptop + cozy seated tea-sipping / cucumber / star pop)

> **Requirement**: Live state transitions run via `node ./scripts/pet-hook.mjs` and require **Node.js** (`node` on `PATH`). If Node.js is not installed, the themes, 2K animated wallpapers, and cozy seated `idle` desk pets still work normally with graceful fallback.

---

## Credits & Non-Commercial Fan-Art Attribution / 致谢与非商用同人声明

All original theme definitions, scripts, installers, and packaging tooling in this repository are released under the **MIT License** (see [`LICENSE`](LICENSE)). All embedded pixel character sprites and fan-art illustrations remain the property of their respective original creators and IP holders and are shared strictly for **personal, non-commercial** customization:

- **Pixel Gemini-chan (`agy-orbital`)** — **CC BY-NC-SA 4.0**:
  - Pixel Sprite Asset: [yiqiangchen2026/pixel-ai-chan](https://github.com/yiqiangchen2026/pixel-ai-chan) (`characters/10_gemini_chan`, `64×64 side2`)
  - Original Character Design: [ZipZipPipe（胖次狐）](https://space.bilibili.com/4168597) via [lmy414/ai-chan-sheets](https://github.com/lmy414/ai-chan-sheets)
  - Pixel Pipeline & Mannequins: [cayden970207/nb3-pixel-character-craft](https://github.com/cayden970207/nb3-pixel-character-craft) (`CC0 1.0 / MIT`)
- **Chibi Mutsumi / Mortis (`mortis-avemujica`)** — Non-commercial fan-art:
  - Source Gallery: [legeling/awesome-codex-pet](https://github.com/legeling/awesome-codex-pet) (repository tooling MIT)
  - Dark Mode Gothic Stage Mortis (`pets/wakaba-mutsumi--carambola`) by **Carambola**
  - Light Mode Sailor Uniform Mutsumi (`pets/wakaba-mutsumi--st0ff3l`) by **St0ff3l**
- **Fan-Art Wallpapers** — Non-commercial fan-art:
  - Ave Mujica Mortis crimson theater fan-art (Danbooru `#10271863`)
  - Winter rooftop Wakaba Mutsumi fan-art
  - Agy orbital singularity fan-art

> **Rights Holders / 版权声明**: This collection is strictly non-commercial fan customization. If you are an original artist or rights holder and prefer your artwork or sprite not be included, please open an issue or contact `@Misaka16384` for immediate removal.
