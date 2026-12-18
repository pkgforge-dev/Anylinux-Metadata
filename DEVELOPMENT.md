# Developer and Contributor Handbook

Welcome to the AnyLinux Metadata developer handbook. This guide provides comprehensive documentation for engineering, maintaining, and contributing to the metadata catalog.

---

## 1. System Architecture

The repository serves as a decentralized, version-controlled metadata registry for applications distributed via [AnyLinux AppImages](https://github.com/pkgforge-dev/Anylinux-AppImages) that are not available on Flathub.

```mermaid
flowchart LR
    subgraph Upstream["Upstream Tracking"]
        direction TB
        AnylinuxRepo["pkgforge-dev/Anylinux-AppImages"]
        FlathubAPI["Flathub API (v2/appstream)"]
        SyncScript["scripts/sync-upstream.ts"]
        AnylinuxRepo --> SyncScript
        FlathubAPI --> SyncScript
        SyncScript --> StatusFiles["STATUS.md & status.json"]
    end

    subgraph Storage["Repository Database"]
        direction TB
        Manifests["apps/*.json<br/>(AppStream 1.0 JSON)"]
        Icons["icons/*.png<br/>(128-1024px Square PNG)"]
        Schema["schema/schema.ts<br/>(Zod Master Schema)"]
    end

    subgraph Tooling["Quality & Distribution Engine"]
        direction TB
        Validator["scripts/validate.ts"]
        Exporter["scripts/export-catalog.ts"]
        WebPortal["web/ (Static SPA)"]
    end

    subgraph Downstream["Downstream Consumers"]
        direction TB
        CatalogJSON["dist/catalog.json<br/>(AppHub API)"]
        AppStreamXML["dist/appstream.xml.gz<br/>(Freedesktop Standard)"]
        WebPages["GitHub Pages"]
    end

    Storage --> Validator
    Validator --> Exporter
    Exporter --> CatalogJSON
    Exporter --> AppStreamXML
    WebPortal --> WebPages
```

### Component Roles

- **`apps/`**: The canonical dataset. Each file is named `<slug>.json` and contains Freedesktop AppStream 1.0 metadata, sandbox profiles, and release provenance.
- **`blacklist/`**: Parked manifests (for example, apps awaiting real screenshots) excluded from `dist/` exports and pending backlog sync, while still validated against the schema and `icons/`.
- **`icons/`**: Curated PNG icon assets referenced by `apps/` and `blacklist/` manifests.
- **`schema/`**: Type definitions, Zod validation schemas, sandbox permission profiles, and the pre-compiled IDE JSON Schema (`app-manifest.json`).
- **`scripts/`**: Automation tooling for synchronization, validation, ingestion, and downstream export.
- **`web/`**: Zero-dependency browser-based catalog explorer, pending backlog viewer, and manifest validator.
- **`tests/`**: Automated schema and invariant test suite.

---

## 2. Environment Setup

The repository is engineered for dual runtime compatibility: it runs natively under both **Bun** and **Node.js**.

### Option A: Bun (Recommended for fast local iteration)

Prerequisites: Bun v1.1 or newer.

```bash
# Clone the repository
git clone https://github.com/pkgforge-dev/Anylinux-Metadata.git
cd Anylinux-Metadata

# Install dependencies
bun install

# Run validation suite
bun run validate
```

### Option B: Node.js

Prerequisites: Node.js v20.11 or newer, npm v10 or newer.

```bash
# Clone the repository
git clone https://github.com/pkgforge-dev/Anylinux-Metadata.git
cd Anylinux-Metadata

# Install dependencies
npm install

# Run validation suite
npm run validate
```

---

## 3. Tooling and Command Reference

Standard workflows across both runtimes:

| Task | Bun | npm | Description |
| :--- | :--- | :--- | :--- |
| Run tests | `bun test` | `npm test` | Executes schema, sync, and screenshot unit tests |
| Validate manifests | `bun run validate` | `npm run validate` | Validates all manifests in `apps/` and local icons in `icons/` |
| Export catalog | `bun run export` | `npm run export` | Compiles `dist/catalog.json`, `dist/appstream.xml.gz`, and `web/` bundles |
| Sync backlog | `bun run sync` | `npm run sync` | Updates differential backlog from upstream and Flathub |
| Import PLA batch | `bun run import` | `npm run import` | Imports manifests and icons from `Portable-Linux-Apps` |
| Regenerate schema | `bun run generate-schema` | `npm run generate-schema` | Re-compiles `schema/app-manifest.json` from Zod |
| List missing screenshots | `bun run screenshots:list` | `npm run screenshots:list` | Updates `screenshots-needed.txt` for GUI apps using `banner.png` |
| Serve web portal | `bun run serve` | `npm run serve` | Serves `web/` locally and generates missing bundles first |

---

## 4. Metadata Authoring Guide

### 4.1 Manifest Invariants

Every manifest must adhere to these rules:

1. **Naming**: The file must be located at `apps/<slug>.json`, where `<slug>` matches `^[a-z0-9]+(?:-[a-z0-9]+)*$` (file size `<= 64 KiB`).
2. **Reverse-DNS App ID**: `appstream.metadata.id` must use a valid reverse-DNS namespace (e.g. `io.github.owner.repo` or `org.domain.app`).
3. **Summary**: A single informative sentence under 200 characters. **Do not end with a period**.
4. **Description AST**: Text descriptions are modeled as an AST array containing `paragraph` and list items (`unordered-list`, `ordered-list`).
5. **SPDX License**: Must be an official identifier from the [SPDX License List](https://spdx.org/licenses/) (e.g. `MIT`, `Apache-2.0`, `GPL-3.0-or-later`), `LicenseRef-Proprietary`, or `LicenseRef-...=<eula-url>`.
6. **Main Categories**: At least one main category (`AudioVideo`, `Audio`, `Video`, `Development`, `Education`, `HealthFitness`, `Game`, `Graphics`, `Network`, `Office`, `Science`, `Settings`, `System`, `Utility`).
7. **Canonical Icon & Screenshots**: Icon must be a non-animated square PNG (`128x128` to `1024x1024`) in `icons/<slug>.png` referenced via `https://raw.githubusercontent.com/pkgforge-dev/Anylinux-Metadata/main/icons/<slug>.png`. Provide `1` to `5` non-animated raster screenshots (PNG/JPEG/WebP/AVIF; SVG and GIF are rejected by AppHub). Avoid the `Anylinux-AppImages` placeholder `banner.png` whenever real screenshots exist, because AppHub's automated AnyLinux sync skips manifests using the placeholder banner (tracked via `screenshots-needed.txt` and `bun run screenshots:list`).
8. **Origin & Release Source**: Use `origin.type: "upstream"` with `evidence` (`upstream-repository` or `upstream-link`) when upstream publishes or links to the AppImage, or `"third-party"` otherwise. `releaseSource` accepts `github`, `gitlab`, `codeberg` (with optional `tags` glob), or `feed`; optional `assets` overrides ambiguous `.AppImage` filenames and optional `submittedBy` credits the submitter.
9. **Sandbox Profile**: Start from deny-all defaults (`none`, `isolated`, `false`, empty arrays) and declare only required network, display, audio, process, IPC, filesystem (named XDG locations or normalized `~/` or `/` folder paths, up to 50 unique rules), device, and D-Bus permissions.

### 4.2 Creating a New Manifest

Manifests match AppHub's [catalog format](https://github.com/xlc-dev/apphub/blob/main/docs/catalog.md) and [sandbox v1 spec](https://github.com/xlc-dev/apphub/blob/main/docs/sandbox.md) 1:1 (omit `$schema` from the JSON file itself and map `schema/app-manifest.json` in your editor config if you want autocomplete):

```json
{
  "appstream": {
    "type": "manual",
    "metadata": {
      "id": "io.github.example_org.example_app",
      "name": "Example App",
      "summary": "Lightweight example utility for AnyLinux",
      "description": [
        {
          "type": "paragraph",
          "content": [
            {
              "type": "text",
              "value": "Example App provides an efficient, lightweight solution for demonstration purposes."
            }
          ]
        },
        {
          "type": "unordered-list",
          "items": [
            [
              {
                "type": "text",
                "value": "Clean user interface"
              }
            ],
            [
              {
                "type": "text",
                "value": "Zero external dependencies"
              }
            ]
          ]
        }
      ],
      "projectLicense": "MIT",
      "developer": {
        "name": "Example Developers",
        "url": "https://example.org"
      },
      "homepage": "https://example.org",
      "repository": "https://github.com/example-org/example-app",
      "keywords": ["example", "utility", "cli"],
      "categories": ["Utility"]
    },
    "media": {
      "icon": "https://raw.githubusercontent.com/pkgforge-dev/Anylinux-Metadata/main/icons/example-app.png",
      "screenshots": [
        {
          "caption": "Example App main window",
          "source": "https://example.org/screenshot.png"
        }
      ]
    }
  },
  "addedAt": "2026-09-16",
  "origin": {
    "type": "third-party"
  },
  "releaseSource": {
    "type": "github",
    "repository": "pkgforge-dev/example-app-AppImage"
  },
  "sandbox": {
    "network": "none",
    "display": "none",
    "audio": "none",
    "processes": "isolated",
    "ipc": false,
    "filesystem": [],
    "devices": [],
    "sessionBus": { "access": "none", "rules": [] },
    "systemBus": { "access": "none", "rules": [] }
  }
}
```

---

## 5. Downstream Export Specification

Running `npm run export` or `bun run export` generates downstream artifacts in `dist/`:

### 5.1 JSON Catalog (`dist/catalog.json`)
A unified dictionary mapping application slugs to their full metadata manifests. Designed for consumption by modern package managers such as:
- [AppHub](https://github.com/xlc-dev/apphub)
- [AppManager (`am`)](https://github.com/ivan-hc/AM)
- [Soar](https://github.com/pkgforge/soar)

### 5.2 AppStream Collection XML (`dist/appstream.xml.gz`)
A standard Freedesktop AppStream 1.0 XML catalog collection compressed with Gzip. Follows standard `<components version="0.14" origin="anylinux-metadata">` structure containing `<component type="desktop">` entries for desktop environments, GNOME Software, KDE Discover, and `appstreamcli`.

---

## 6. Web Portal (`web/`)

The repository includes a static web portal located in `web/`:
- Zero external runtime dependencies; after exporting generated bundles (`web/catalog.json` and `web/catalog-data.js`), it can be served by any static web server.
- Automatically deployed to GitHub Pages via `.github/workflows/deploy-pages.yml`.
- Allows users to browse the catalog, inspect application metadata and sandbox permissions, view the pending backlog, and validate manifest JSON payloads client-side.

To test the web portal locally (automatically exports missing bundles first):
```bash
bun run serve   # or npm run serve
```
Then navigate to `http://localhost:3000` in your web browser.

---

## 7. CI/CD Pipeline

The project utilizes automated GitHub Actions workflows:

1. **`validate-pr.yml`**: Triggers on pull requests to `main`. Executes unit tests, validates all manifests against the schema, confirms icon asset presence, and compiles the downstream catalog.
2. **`sync-upstream.yml`**: Daily scheduled cron job. Runs `scripts/sync-upstream.ts` to diff against `pkgforge-dev/Anylinux-AppImages` and Flathub. Opens an automated update PR when backlog changes occur.
3. **`issue-to-pr.yml`**: Triggers when a contributor submits the GitHub Issue Form (`add-app.yml`). Automatically converts the form inputs into a verified manifest and creates a pull request.
4. **`deploy-pages.yml`**: Triggers on pushes to `main`. Builds catalog artifacts and deploys the static web portal and compiled catalog to GitHub Pages.
5. **`capture-screenshots.yml`**: Manual `workflow_dispatch` workflow. Captures screenshots for GUI apps listed in `screenshots-needed.txt` using Xvfb and files issues with candidate images.
