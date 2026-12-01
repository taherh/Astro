# Astro

Classic Asteroids arcade game built with HTML5 Canvas 2D and the Web Audio API, modernized from its original 2013 CoffeeScript/jQuery/Fabric.js codebase to strict **TypeScript** and **Vite**.

## Features

- **Zero runtime dependencies** — native HTML5 Canvas 2D (HiDPI-aware) and Web Audio API
- **Strict TypeScript + ES Modules** — clean separation of math utilities, input engine, asset/audio loaders, entities, particles, and game loop
- **Responsive & accessible** — desktop keyboard controls (Arrows / WASD) plus automatic mobile/tablet touch controls
- **Wave progression & high scores** — safe asteroid spawn zones, particle effects, mute toggle, and persisted best score
- **Unit tested** — Vitest test suite covering physics, collisions, input handling, and game loop lifecycle

## Controls

| Action | Keys |
| --- | --- |
| Rotate | `←` / `→` or `A` / `D` |
| Thrust | `↑` or `W` |
| Brake | `↓` or `S` |
| Fire | `Space` |
| Pause / Resume | `P` or `Esc` |
| Reset | `R` |
| Mute / Unmute | `M` |

## Development

Requires Node.js 20+.

```bash
npm install
npm run dev
```

### Scripts

- `npm run dev` — start Vite development server
- `npm run build` — typecheck and build production bundle into `dist/`
- `npm run preview` — preview the production build locally
- `npm run typecheck` — run strict TypeScript typechecking
- `npm test` — run Vitest unit tests

## Deployment (Netlify)

This repository includes a [`netlify.toml`](./netlify.toml) configured to build with `npm run build` and publish `dist/` with security and asset-caching headers.

Deploy via the Netlify CLI:

```bash
npx netlify-cli deploy --prod
```

Or connect the GitHub repository directly in the Netlify dashboard.

## License

Code is licensed under the 2-clause BSD License — see [`LICENSE`](./LICENSE).
Sprite and sound attributions are preserved in [`public/assets/ASSETS_LICENSE`](./public/assets/ASSETS_LICENSE).
