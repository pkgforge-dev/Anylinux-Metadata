# Agent Operation Specification

Operational rules and schema invariants for AI agents working in `Anylinux-Metadata`.

## 1. Core Constraints

1. **Dual Runtime Compatibility**: All scripts and tests must work on both **Bun** (v1.1+) and **Node.js** (v20+ with `tsx`). Never use Bun-only `import.meta.dir`; use `import.meta.dirname ?? dirname(fileURLToPath(import.meta.url))`.
2. **No Hardcoded Local Paths**: Support environment variable overrides and HTTPS fallbacks instead of machine-specific filesystem paths.
3. **Validation Gate**: Never finish changes without passing `npm run validate` and `npm test` (or `bun` equivalents).

## 2. Scope

- Track applications from `pkgforge-dev/Anylinux-AppImages`: `manual` manifests for non-Flathub apps and `flathub` manifests (`{ "type": "flathub", "id": "<flathub-id>" }`) for Flathub-covered apps not yet listed on AppHub.
- `scripts/sync-upstream.ts` diffs AnyLinux AppImages against `https://flathub.org/api/v2/appstream`, excludes manifests parked in `blacklist/`, and writes `status.json` and `STATUS.md`.

## 3. Manifest & Asset Invariants

Every `apps/<slug>.json` (and `blacklist/<slug>.json`) must pass [`schema/schema.ts`](schema/schema.ts) and [`schema/sandbox-v1.ts`](schema/sandbox-v1.ts):

- **Manifest File**: Regular file at `apps/<slug>.json`, `<= 64 KiB`, with 1:1 strict AppHub schema parity (`$schema` and any other extra root keys must not be included). See upstream AppHub docs ([Catalog](https://github.com/xlc-dev/apphub/blob/main/docs/catalog.md), [Sandbox v1](https://github.com/xlc-dev/apphub/blob/main/docs/sandbox.md)).
- **Slug & File**: `apps/<slug>.json` matching `^[a-z0-9]+(?:-[a-z0-9]+)*$`.
- **App ID (`appstream.metadata.id` or `appstream.id`)**: Globally unique reverse-DNS identifier (e.g. `io.github.<owner>.<repo>` or `org.<domain>.<app>`), converting hyphens in segments to underscores. Suffix with `_<slug>` if needed for uniqueness.
- **Flathub entries (`appstream.type === "flathub"`)**: Omit `metadata`, `media`, and local `icons/<slug>.png`; AppHub fetches AppStream data, translations, icon, and screenshots from Flathub API v2.
- **Manual entries (`appstream.type === "manual"`)**: Include `metadata` and `media` per the rules below.
- **Summary (`appstream.metadata.summary`)**: Under 200 characters, **must not end with a period (`.`)**.
- **Description (`appstream.metadata.description`)**: AST array of `paragraph` (`content: [{ type: "text" | "emphasis" | "code", value }]`) and `unordered-list` / `ordered-list` (`items: [[...]]`) blocks. No raw HTML or bare strings.
- **License (`appstream.metadata.projectLicense`)**: Valid SPDX expression (`spdx-expression-parse`), e.g. `MIT`, `GPL-3.0-or-later`, `MIT OR Apache-2.0`. Use `LicenseRef-Proprietary` for proprietary or unlicensed software. Upstream `LicenseRef-...=<eula-url>` values are accepted by stripping the `=URL` suffix before validation.
- **Categories (`appstream.metadata.categories`)**: Registered Freedesktop categories from [`schema/category-registry.ts`](schema/category-registry.ts), including at least one main category (`AudioVideo`, `Audio`, `Video`, `Development`, `Education`, `HealthFitness`, `Game`, `Graphics`, `Network`, `Office`, `Science`, `Settings`, `System`, `Utility`).
- **Translations (`translations`, `captionTranslations`)**: Optional per-locale translations (`appstream.metadata.translations`) and screenshot caption translations (`captionTranslations`).
- **Date & Attribution (`addedAt`, `submittedBy`)**: `addedAt` must be a valid ISO calendar date (`YYYY-MM-DD`). Optional `submittedBy` records `{ name, url? }` (HTTPS URL without credentials or custom ports).
- **Icon (`icons/<slug>.png`)**: Valid, non-animated square PNG (`128x128` to `1024x1024` pixels, `<= 1 MiB`), referenced at `https://raw.githubusercontent.com/pkgforge-dev/Anylinux-Metadata/main/icons/<slug>.png`. SVG and GIF icons are rejected by AppHub.
- **Screenshots (`appstream.media.screenshots`)**: `1` to `5` items with `{ caption, captionTranslations?, source }` (HTTPS URL without credentials or custom ports). Must resolve to non-animated raster images (PNG, JPEG, WebP, or AVIF; SVG and GIF are rejected by AppHub), fitting within `1 MiB` total normalized WebP media per app in AppHub. Use real upstream screenshots when available, and fall back to `https://raw.githubusercontent.com/pkgforge-dev/Anylinux-AppImages/main/assets/banner.png` only when none exist. Note that AppHub's automated AnyLinux sync skips applications using the `Anylinux-AppImages` placeholder banner (or lacking a live stable release) until real screenshots are provided.
- **Origin (`origin`)**: `{ type: "third-party" }` or `{ type: "upstream", evidence: { method: "upstream-repository" | "upstream-link", url } }`. Use `"upstream"` whenever the upstream project publishes or links to the exact AppImage source.
- **Release Source & Assets (`releaseSource`, `assets`)**: `github`, `gitlab`, or `codeberg` (`{ type, repository, tags? }`, where optional `tags` is a glob over release tag names such as `"desktop-v*"`) or `feed` (`{ type: "feed", url }` pointing to an AppHub JSON release feed). AppHub defaults untagged `.AppImage` assets to `x86_64` when no explicit `x86_64` build exists; add `assets` (`{ "<arch>": "<glob>.AppImage" }`) only when filenames are ambiguous. AppHub caps releases at 10 files, 2 GiB per file, and 4 GiB per release.
- **Sandbox (`sandbox`)**: Minimal deny-all baseline permissions using [`schema/sandbox-v1.ts`](schema/sandbox-v1.ts) (start from `none` / `isolated` / `false` / empty arrays and grant only required access; standard desktop portals are baseline integration in AppHub and do not need per-app declaration):
  - `network`: `"none" | "full"`
  - `display`: `"none" | "wayland" | "x11" | "wayland-or-x11"`
  - `audio`: `"none" | "full"`
  - `processes`: `"isolated" | "full"`
  - `ipc`: `boolean`
  - `filesystem`: up to 50 unique `{ location, access: "read-only" | "read-write" }` rules, where `location` is a named XDG location (`"home" | "desktop" | "documents" | "downloads" | "music" | "pictures" | "public-share" | "templates" | "videos" | "removable-media"`) or a normalized `~/` or `/` folder path (no `.`/`..` segments, repeated/trailing slashes, or control characters, max 4096 characters)
  - `devices`: `("gpu" | "input" | "camera" | "usb" | "serial" | "optical" | "fuse" | "kvm")[]`
  - `sessionBus` / `systemBus`: `{ access: "none" | "filtered" | "full", rules: [{ name, access: "see" | "talk" | "own" }] }` (`rules` must be `[]` unless `access === "filtered"`).

## 4. Workflow for Adding Applications

1. Check `status.json` (`pending`) to verify the app is unmapped and not on Flathub.
2. Gather metadata, license, icon, and screenshots from upstream repo, `Portable-Linux-Apps.github.io`, or `soarpkgs`.
3. Save a clean, non-animated square PNG (`128x128` to `1024x1024`) to `icons/<slug>.png`.
4. Write `apps/<slug>.json` without `$schema` (matching AppHub's strict ingestion schema; configure your editor against `schema/app-manifest.json` externally if needed).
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
