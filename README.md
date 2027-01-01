<p align="center">
  <img src="public/assets/logo.png" alt="PolyPry logo" width="72" />
</p>

<h1 align="center">PolyPry</h1>

<p align="center">
  <strong>Drop, spin, inspect.</strong><br />
  Fast, dark-themed, 100% client-side 3D model viewer &amp; mesh topology inspector built with React, TypeScript, and Three.js.
</p>

---

## Project Purpose

**PolyPry** was created to solve a common everyday friction for 3D artists, game developers, technical artists, and asset reviewers: quickly inspecting `GLB`, `FBX`, and `OBJ` models—checking materials, textures, real-world dimensions, and true quad/n-gon topology—without waiting for heavy DCC software (like Blender or 3ds Max) to launch and without uploading private assets to any third-party server.

Beyond being a practical browser utility, PolyPry is also intentionally structured as an **open template and learning resource** for developers who want to explore or build upon a modern 3D web stack (**Three.js**, **React Three Fiber**, **TypeScript**, **Zustand**, and **Web Workers**) using clean, maintainable architecture.

---

## Features & Capabilities

### Multi-Format Local Loading (100% Client-Side)
- **GLB (glTF 2.0)** including **Draco**, **Meshopt**, and **KTX2 (Basis Universal)** compression, decoded locally using self-hosted WASM decoders in `public/decoders/` (zero CDN dependency).
- **OBJ + MTL + External Textures** (`PNG` / `JPG`) matched case-insensitively by basename, with `ignoreZeroRGBs` handling so textured materials render accurately and non-blocking warnings list any missing companion files.
- **FBX (Binary 7.4 / 7.5+ & ASCII)** with companion texture matching and embedded metadata extraction.
- **Built-in Sample Models** across all three formats so anyone can test immediately:
  - **PolyPry Artifact** (`.glb` — PBR metallic crystal & rings)
  - **Orbital Astrolabe** (`.obj` + `.mtl` — quads, tris & n-gons)
  - **Recon Probe** (`.fbx` — quad-thruster drone)

### Blender / 3ds Max Z-Up Viewport
- Standard **Z-Up** coordinate convention (`+Z` up, `+X` right, `-Y` front) with automatic camera framing on load.
- Smooth **Orbit / Pan / Zoom** controls, a one-time 3-step interactive navigation tutorial on first model load, **Reset View**, **Auto-Rotate** with adjustable speed, a double-sided floor grid, and a clickable **6-axis orientation gizmo** (`X`, `-X`, `Y`, `-Y`, `Z`, `-Z`).

### Non-Destructive Display Modes
- **Material**: procedural studio lighting and environment reflections without mutating original materials or textures.
- **Solid**: unlit Workbench-style neutral clay MatCap (no scene lights) for clean silhouette and form inspection from every angle.
- **Wireframe & Topology**: unified edge engine rendering **original quads & n-gons without triangulation diagonals** for OBJ and FBX (and unique triangle edges for GLB)—displayed as X-ray cyan lines in **Wireframe** or crisp dark edges over clay in **Topology**.

### Mesh Statistics & Metadata (Web Worker)
- Heavy geometry analysis runs off the main thread in a dedicated Web Worker (`src/core/analysisWorker.ts`) so high-poly models keep viewport interaction responsive.
- Reports mesh count, unique vertices, unique edges, triangles, quads, and n-gons (exact from raw faces for OBJ/FBX; honest `N/A` for GLB), bounding box dimensions (`Width X · Depth Y · Height Z`), materials, textures with live resolutions, UV sets, animations, bones, and embedded file metadata (`Generator`, `Version`, `Up Axis`, `Units`).

### Blender-Style Transform Tools & Memory Safety
- **Left vertical tool rail** (`Select`, `Move G`, `Scale S`, `Rotate R`, `Undo`, `Redo`) paired with a clean **TransformControls** gizmo (including a centered **Uniform Scale Cube** alongside X/Y/Z handles).
- **Modal mouse transforms** (`G`, `S`, `R`) with full-length colored axis guide lines (`X`, `Y`, `Z` snap lock), **20-step Undo/Redo**, stacked numeric inputs (`Position`, `Scale`, `Rotation`) with quick steppers, **Reset**, and **Clear** viewport without leaving the workspace.
- Deterministic GPU & memory cleanup (`dispose()`) for geometries, materials, textures, edge overlays, and blob Object URLs whenever a model is replaced, cleared, or reset.

---

## Keyboard Shortcuts (Viewer)

| Shortcut | Action |
| --- | --- |
| `G` | Start modal **Move** (move cursor immediately; Left-Click / `Enter` to confirm) |
| `S` | Start modal **Scale** (uniform XYZ by default) |
| `R` | Start modal **Rotate** |
| `X` / `Y` / `Z` *(while transforming)* | Snap / lock to **X**, **Y**, or **Z** axis with colored axis guide line (press again to unlock) |
| `Left-Click` / `Enter` | Confirm modal transform |
| `Right-Click` / `Esc` | Cancel modal transform (reverts) or exit active gizmo |
| `Ctrl+Z` / `Cmd+Z` | Undo transform edit (up to 20 steps) |
| `Ctrl+Shift+Z` / `Ctrl+Y` | Redo transform edit |

---

## Tech Stack

| Layer | Technologies |
| --- | --- |
| **UI & Framework** | React 19, TypeScript 5 (`strict`, `noUncheckedIndexedAccess`), Tailwind CSS 4 |
| **3D Engine & Viewport** | Three.js, React Three Fiber v9 (`@react-three/fiber`), Drei v10 (`@react-three/drei`) |
| **3D Decoders** | Self-hosted Draco WASM, Basis Universal / KTX2 WASM, Meshopt (bundled locally in `public/decoders/`) |
| **State & Concurrency** | Zustand v5, Dedicated Web Worker (`analysisWorker.ts`) |
| **Build & Testing** | Vite 6, Vitest 3 |
| **Brand & Visual Assets** | Custom geometric **PolyPry** (`PP`) logo designed in **Figma** (`public/assets/logo.png`) |

---

## Architecture & Learning Guide

PolyPry follows a strict **5-layer SPA architecture**, making it easy to study how real-time 3D rendering, file parsing, state management, and UI stay cleanly decoupled:

- `src/core` — Domain contracts, pure mesh & topology analysis (`analyzeMesh`), Web Worker entry, and transform utilities (zero React, zero runtime Three.js imports).
- `src/loaders` — Adapter & Strategy pattern (`loadModel`, `glbAdapter`, `objAdapter`, `fbxAdapter`), raw OBJ/FBX face parsers, self-hosted GLB decoder wiring, companion texture resolver, and memory disposer.
- `src/viewer` — React Three Fiber scene, Z-Up camera framing, `TransformControls`, modal mouse controller, Workbench clay MatCap & non-destructive display modes, topology edge builder, floor grid, and 6-axis orientation gizmo (never imports `loaders`).
- `src/state` — Single Zustand store coordinating loaders, Web Worker analysis, viewport settings, 20-step transform undo/redo, and resource disposal.
- `src/ui` — Responsive dark interface: Homepage, DropZone, Header, LeftToolRail, Toolbar, collapsible Inspector SidePanel, TransformSection, ViewportOnboarding, and status/warning/error banners (never imports `loaders`).

---

## Use as a Template or Learning Resource

You are welcome to use **PolyPry** as:
- A **starter template** for your own 3D web apps, product configurators, asset reviewers, or portfolio tools.
- A **hands-on learning codebase** for exploring **Three.js + React (React Three Fiber)**, custom geometry/topology edge rendering, non-destructive material overrides, binary/ASCII 3D file parsing, Web Worker offloading, and GPU memory disposal in TypeScript.

Feel free to fork, adapt, experiment, and build on top of it.

---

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

---

## Deploying to Cloudflare

PolyPry builds into a pure static SPA in `dist/` and requires **zero application environment variables** (no API keys, secrets, or backend URLs). Every file in `public/` (sample models and self-hosted Draco/Basis decoders) and every compiled bundle stays far below Cloudflare's **25 MiB per-asset limit**.

### Option 1: Cloudflare Pages (Git Integration)

1. Push the repository to GitHub or GitLab.
2. Open **Cloudflare Dashboard** → **Workers & Pages** → **Create** → **Pages** → **Connect to Git**.
3. Select the `PolyPry` repository and configure build settings:
   - **Framework preset**: `Vite`
   - **Build command**: `npm run build`
   - **Build output directory**: `dist`
   - **Environment Variable (optional)**: `NODE_VERSION=20` (only if Cloudflare's default Node image is older than Node 20)
4. Click **Save and Deploy**.

### Option 2: Direct CLI Deploy via Wrangler

Build locally and deploy `dist/` to Cloudflare Pages:

```bash
npm run build
npx wrangler pages deploy dist --project-name polypry
```

Or deploy as **Cloudflare Workers Static Assets** by creating a `wrangler.jsonc` at the project root:

```jsonc
{
  "name": "polypry",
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

---

## License

Licensed under the **[MIT License](./LICENSE)** © 2027 Rafael Asa Edginius Krisdina.

You are free to use, modify, distribute, and build upon PolyPry as a template for personal or commercial projects, or as a learning reference—just keep the original copyright and license notice intact.
