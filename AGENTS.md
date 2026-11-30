# Agent Operation Specification

Operational rules and schema invariants for AI agents working in `Anylinux-Metadata`.

## 1. Core Constraints

1. **ASCII & Clean Formatting**: Zero emojis and zero ASCII/unicode box-drawing glyphs anywhere (manifests, docs, comments, logs, web UI). Use Markdown tables or Mermaid for diagrams.
2. **Dual Runtime Compatibility**: All scripts and tests must work on both **Bun** (v1.1+) and **Node.js** (v20+ with `tsx`). Never use Bun-only `import.meta.dir`; use `import.meta.dirname ?? dirname(fileURLToPath(import.meta.url))`.
3. **No Hardcoded Local Paths**: Support environment variable overrides and HTTPS fallbacks instead of machine-specific filesystem paths.
4. **Validation Gate**: Never finish changes without passing `npm run validate` and `npm test` (or `bun` equivalents).

## 2. Scope

- Track applications from `pkgforge-dev/Anylinux-AppImages` that are **not** on Flathub.
- `scripts/sync-upstream.ts` diffs AnyLinux AppImages against `https://flathub.org/api/v2/appstream` and writes `status.json` and `STATUS.md`.

## 3. Manifest & Asset Invariants

Every `apps/<slug>.json` must pass [`schema/schema.ts`](schema/schema.ts) and [`schema/sandbox-v1.ts`](schema/sandbox-v1.ts):

- **Slug & File**: `apps/<slug>.json` matching `^[a-z0-9]+(?:-[a-z0-9]+)*$`.
- **App ID (`appstream.metadata.id`)**: Globally unique reverse-DNS identifier (e.g. `io.github.<owner>.<repo>` or `org.<domain>.<app>`), converting hyphens in segments to underscores. Suffix with `_<slug>` if needed for uniqueness.
- **Summary (`appstream.metadata.summary`)**: Under 200 characters, **must not end with a period (`.`)**.
- **Description (`appstream.metadata.description`)**: AST array of `paragraph` (`content: [{ type: "text" | "emphasis" | "code", value }]`) and `unordered-list` / `ordered-list` (`items: [[...]]`) blocks. No raw HTML or bare strings.
- **License (`appstream.metadata.projectLicense`)**: Valid SPDX expression (`spdx-expression-parse`), e.g. `MIT`, `GPL-3.0-or-later`, `MIT OR Apache-2.0`. Use `LicenseRef-Proprietary` for proprietary or unlicensed software.
- **Categories (`appstream.metadata.categories`)**: Registered Freedesktop categories from [`schema/category-registry.ts`](schema/category-registry.ts), including at least one main category (`AudioVideo`, `Audio`, `Video`, `Development`, `Education`, `HealthFitness`, `Game`, `Graphics`, `Network`, `Office`, `Science`, `Settings`, `System`, `Utility`).
- **Icon (`icons/<slug>.png`)**: Valid square PNG (`>= 128x128`), referenced at `https://raw.githubusercontent.com/pkgforge-dev/Anylinux-Metadata/main/icons/<slug>.png`.
- **Screenshots (`appstream.media.screenshots`)**: `1` to `5` items with `{ caption, source }` (HTTPS URL). Use real upstream screenshots when available; fall back to `https://raw.githubusercontent.com/pkgforge-dev/Anylinux-AppImages/main/assets/banner.png` only when none exist.
- **Sandbox (`sandbox`)**: Minimal permissions using [`schema/sandbox-v1.ts`](schema/sandbox-v1.ts):
  - `network`: `"none" | "full"`
  - `display`: `"none" | "wayland" | "x11" | "wayland-or-x11"`
  - `audio`: `"none" | "full"`
  - `processes`: `"isolated" | "full"`
  - `ipc`: `boolean`
  - `filesystem`: `{ location: "home" | "desktop" | "documents" | "downloads" | "music" | "pictures" | "public-share" | "templates" | "videos" | "removable-media", access: "read-only" | "read-write" }[]`
  - `devices`: `("gpu" | "input" | "camera" | "usb" | "serial" | "optical" | "fuse" | "kvm")[]`
  - `sessionBus` / `systemBus`: `{ access: "none" | "filtered" | "full", rules: [{ name, access: "see" | "talk" | "own" }] }` (`rules` must be `[]` unless `access === "filtered"`).

## 4. Workflow for Adding Applications

1. Check `status.json` (`pending`) to verify the app is unmapped and not on Flathub.
2. Gather metadata, license, icon, and screenshots from upstream repo, `Portable-Linux-Apps.github.io`, or `soarpkgs`.
3. Save a clean square PNG (`>= 128x128`) to `icons/<slug>.png`.
4. Write `apps/<slug>.json` with `$schema: "https://raw.githubusercontent.com/pkgforge-dev/Anylinux-Metadata/main/schema/app-manifest.json"`.
5. Run verification, status sync, and catalog export:
   ```bash
   bun run validate && bun test && bun run sync && bun run export
   ```

## 5. Commands

| Task | Bun | Node.js |
| :--- | :--- | :--- |
| Validate manifests | `bun run validate` | `npm run validate:node` |
| Run tests | `bun test` | `npm run test:node` |
| Sync backlog | `bun run sync` | `npm run sync:node` |
| Export `dist/` catalog | `bun run export` | `npm run export:node` |
| Import PLA batch | `bun run import` | `npm run import:node` |
| Regenerate JSON Schema | `bun run generate-schema` | `npm run generate-schema` |
