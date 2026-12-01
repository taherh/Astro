# Astro

Modernized HTML5 Asteroids clone built with **Vite**, **TypeScript**, **HTML5 Canvas 2D**, and the **Web Audio API**.

## Features

- Native HTML5 Canvas 2D rendering with HiDPI scaling and starfield backdrop
- Standard Web Audio API sound engine with user-gesture autoplay unlock and mute toggle
- Keyboard (`Arrow` keys / `WASD` + `Space`, `P` Pause, `R` Reset, `M` Mute) and touch controls
- Score, asteroid counter, and persistent `localStorage` best score

## Development

```bash
npm install
npm run dev
```

## Build & Typecheck

```bash
npm run typecheck
npm run build
npm run preview
```

## Deployment

Configured for static deployment on Netlify via `netlify.toml` (`npm run build` → `dist/`).

## Assets & License

Code is licensed under [LICENSE](LICENSE). Image and sound asset credits are listed in [src/assets/ASSETS_LICENSE](src/assets/ASSETS_LICENSE).
