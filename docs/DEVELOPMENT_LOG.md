# Development Log

Newest entries at the bottom. Each entry corresponds to one Git commit.

## 1. Project structure
- Created folder layout (`css/`, `js/`, `assets/`, `docs/`), `.gitignore`, README stub and design outline.
- Added the favicon and logo SVGs. Sprites, backgrounds and sounds are generated procedurally at runtime, so the
  asset folders only hold notes about that.

## 2. HTML5 entry point
- Added `index.html` (viewport/meta tags, backdrop canvas, main app container) and `js/main.js`, which boots the
  shared `FR` namespace used by every module.

## 3. Fantasy homepage UI
- Main menu with glowing logo, mascot fairy and the four menu buttons (Play, Level Selection, How to Play, Settings).
- `css/style.css` defines the palette (purple, lavender, midnight, cyan, gold, pink) and the styled button system.
- `js/background.js` renders the animated sky: twinkling stars, moon, shooting stars, parallax hills, a castle
  silhouette and floating magical particles.
