# PolyPeek

**Drop, spin, inspect.**

PolyPeek is a fast, dark-themed, 100% client-side 3D model viewer and mesh inspector built for 3D artists, game developers, technical artists, and asset reviewers. Drop `GLB`, `FBX`, or `OBJ` files (along with companion `.mtl` and `.png`/`.jpg` textures) straight into your browser—no uploads, no backend, no heavy DCC app startup.

## Features

- **Multi-Format Local Loading**
  - **GLB (glTF 2.0)** including **Draco**, **Meshopt**, and **KTX2 (Basis Universal)** decoded locally with self-hosted WASM decoders in `public/decoders/` (zero CDN dependency).
  - **OBJ + MTL + External Textures** (`PNG` / `JPG`) matched case-insensitively by basename, with non-blocking warnings for missing materials or textures.
  - **FBX (Binary 7.4/7.5+ & ASCII)** with companion texture matching and embedded metadata extraction.
  - Built-in lightweight sample models across all three formats (**PolyPeek Artifact** `.glb`, **Orbital Astrolabe** `.obj` + `.mtl`, **Recon Probe** `.fbx`).
- **Blender / 3ds Max Z-Up Viewport**
  - Consistent **Z-Up** orientation (`+Z` up, `+X` right, `-Y` front) with auto-framing, Orbit/Pan/Zoom, Reset View, Auto-Rotate + speed slider, double-sided floor grid, and an interactive 6-axis orientation gizmo (`X`, `-X`, `Y`, `-Y`, `Z`, `-Z`).
- **Non-Destructive Display Modes**
  - **Material**: procedural studio lighting & environment map without mutating original materials or textures.
  - **Solid**: unlit Workbench-style neutral clay MatCap (no scene lights) for clean contour inspection from every angle.
  - **Wireframe & Topology**: unified edge engine displaying **original quads & n-gons without triangulation diagonals** for OBJ & FBX (and unique triangle edges for GLB), rendered as X-ray cyan lines in Wireframe or dark edge overlays over clay in Topology.
- **Mesh Statistics & Metadata (Web Worker)**
  - Heavy mesh analysis runs in a dedicated Web Worker (`src/core/analysisWorker.ts`) so high-poly models keep the UI smooth.
  - Reports meshes, unique vertices, unique edges, triangles, quads, and n-gons (exact from raw faces for OBJ/FBX; honest `N/A` for GLB), bounding box dimensions (`Width X · Depth Y · Height Z`), materials, textures with resolutions, UV sets, animations, bones, and embedded file metadata (`Generator`, `Version`, `Up Axis`, `Units`).
- **Model Transform Controls & Blender-Style Shortcuts**
  - Interactive `TransformControls` gizmo synced two-way with precision numeric inputs (`Position`, `Scale`, `Rotation`) and a **Reset** button in the right Inspector panel.
  - Full memory cleanup (`dispose()`) for geometries, materials, textures, overlays, and Object URLs whenever a new model is loaded or the session is reset.

## Keyboard Shortcuts (Viewer)

| Shortcut | Action |
| --- | --- |
| `G` | Start modal **Move** (move mouse immediately; Left-Click / `Enter` to confirm) |
| `S` | Start modal **Scale** (uniform XYZ by default) |
| `R` | Start modal **Rotate** |
| `X` / `Y` / `Z` *(while transforming)* | Snap / lock to **X**, **Y**, or **Z** axis with colored axis guide line (e.g., `G` → `Z`, `R` → `Y`, `S` → `X`; press again to unlock) |
| `Left-Click` / `Enter` | Confirm modal transform |
| `Right-Click` / `Esc` | Cancel modal transform (reverts) or exit active gizmo |
| `Ctrl+Z` / `Cmd+Z` | Undo transform edit (up to 20 steps) |
| `Ctrl+Shift+Z` / `Ctrl+Y` | Redo transform edit |

## Architecture

PolyPeek follows a strict 5-layer SPA architecture:

- `src/core` — Domain contracts, pure mesh analysis (`analyzeMesh`), Web Worker entry, and transform helpers (zero React, zero runtime Three.js imports).
- `src/loaders` — Format adapters (`glbAdapter`, `objAdapter`, `fbxAdapter`), Strategy registry (`loadModel`), raw OBJ/FBX face parsers, self-hosted GLB decoder wiring, companion texture resolver, and memory disposer.
- `src/viewer` — React Three Fiber scene, Z-up camera framing, `TransformControls`, Workbench MatCap & non-destructive display modes, topology edge builder, floor grid, and 6-axis orientation gizmo (does not import `loaders`).
- `src/state` — Single Zustand store coordinating loaders, Web Worker analysis, viewport state, and memory disposal.
- `src/ui` — Responsive dark interface: Homepage, DropZone, Header, Toolbar, collapsible Inspector SidePanel, Transform panel, and status/warning/error banners (does not import `loaders`).

## Local Development

### Prerequisites

- Node.js `20+`
- npm `10+`

### Commands

```bash
npm install
npm run dev
```

Verification & production build:

```bash
npm run typecheck
npm test
npm run build
npm run preview
```

## Deploying to Cloudflare

PolyPeek builds into a pure static SPA in `dist/`. Every static file in `public/` (sample models and self-hosted Draco/Basis decoders) and every compiled bundle stays far below Cloudflare's **25 MiB per-asset limit**.

### Option 1: Cloudflare Pages (Git Integration)

1. Push the repository to GitHub or GitLab.
2. Open the **Cloudflare Dashboard** → **Workers & Pages** → **Create** → **Pages** → **Connect to Git**.
3. Select the `PolyPeek` repository and configure build settings:
   - **Framework preset**: `Vite`
   - **Build command**: `npm run build`
   - **Build output directory**: `dist`
   - **Node.js version** (Environment Variable, if needed): `NODE_VERSION=20`
4. Click **Save and Deploy**.

### Option 2: Direct CLI Deploy via Wrangler

Build locally and deploy the `dist/` directory to Cloudflare Pages:

```bash
npm run build
npx wrangler pages deploy dist --project-name polypeek
```

Or deploy as **Cloudflare Workers Static Assets** by creating a `wrangler.jsonc` at the project root:

```jsonc
{
  "name": "polypeek",
  "compatibility_date": "2026-01-01",
  "assets": {
    "directory": "./dist",
    "not_found_handling": "single-page-application"
  }
}
```

Then run:

```bash
npm run build
npx wrangler deploy
```

### Pre-Deploy Asset Checklist

- Verify `npm run typecheck`, `npm test`, and `npm run build` all pass cleanly.
- Confirm every file in `dist/` (including `dist/decoders/draco/*`, `dist/decoders/basis/*`, and `dist/models/*`) is under **25 MiB**.
- Verify self-hosted decoders load from `/decoders/draco/` and `/decoders/basis/` with zero external CDN requests.
