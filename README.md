# AnyLinux Metadata

[![CI Validation](https://github.com/pkgforge-dev/Anylinux-Metadata/actions/workflows/validate-pr.yml/badge.svg)](https://github.com/pkgforge-dev/Anylinux-Metadata/actions)
[![License: CC0-1.0](https://img.shields.io/badge/License-CC0_1.0-blue.svg)](https://creativecommons.org/publicdomain/zero/1.0/)
[![Catalog Status](https://img.shields.io/badge/Catalog-Status-blue.svg)](STATUS.md)
[![Live Portal](https://img.shields.io/badge/Website-Live_Portal-brightgreen.svg)](https://pkgforge-dev.github.io/Anylinux-Metadata/)

Community-maintained, Freedesktop AppStream metadata and sandbox manifests for [AnyLinux AppImages](https://github.com/pkgforge-dev/Anylinux-AppImages) not distributed on Flathub.

Links: [Web Portal](https://pkgforge-dev.github.io/Anylinux-Metadata/) | [Status](STATUS.md) | [Contributing](CONTRIBUTING.md) | [Development](DEVELOPMENT.md) | [Agent Spec](AGENTS.md) | [JSON Schema](schema/app-manifest.json)

## How It Works

1. **Differential Sync** (`scripts/sync-upstream.ts`): Compares `pkgforge-dev/Anylinux-AppImages` against the Flathub catalog API (`v2/appstream`). Apps already on Flathub are excluded; the rest are tracked in `status.json` and `STATUS.md`.
2. **Manifests & Icons** (`apps/<slug>.json`, `icons/<slug>.png`): Each entry conforms to [`schema/schema.ts`](schema/schema.ts) and [`schema/sandbox-v1.ts`](schema/sandbox-v1.ts).
3. **Validation** (`scripts/validate.ts`): Verifies Zod schema compliance, 64 KiB manifest limit, SPDX license syntax, unique AppStream IDs, non-animated square PNG icons (`128x128` to `1024x1024`), and raster screenshot URLs.
4. **Export** (`scripts/export-catalog.ts`): Builds `dist/catalog.json`, `dist/appstream.xml`, `dist/appstream.xml.gz`, and assets for downstream tools such as [AppHub](https://github.com/xlc-dev/apphub), [AppManager](https://github.com/ivan-hc/AM), and [Soar](https://github.com/pkgforge/soar).

## Layout

| Path | Purpose |
| :--- | :--- |
| `apps/` | Application manifests (`apps/<slug>.json`) |
| `blacklist/` | Manifests excluded from catalog (for example, awaiting real screenshots) |
| `icons/` | Square non-animated PNG icons (`128x128` to `1024x1024`) |
| `schema/` | Zod schemas, sandbox v1 spec, and generated `app-manifest.json` |
| `scripts/` | Validation, sync, import, enrichment, and export scripts |
| `tests/` | Automated test suite |
| `web/` | Static web catalog explorer and schema validator |

## Commands

Requires **Bun** (v1.1+) or **Node.js** (v20+).

| Task | Bun | npm |
| :--- | :--- | :--- |
| Validate manifests | `bun run validate` | `npm run validate` |
| Run tests | `bun test` | `npm test` |
| Export `dist/` artifacts | `bun run export` | `npm run export` |
| Sync upstream backlog | `bun run sync` | `npm run sync` |
| Import from PLA | `bun run import` | `npm run import` |
| Regenerate JSON Schema | `bun run generate-schema` | `npm run generate-schema` |
| List missing screenshots | `bun run screenshots:list` | `npm run screenshots:list` |
| Serve web portal locally | `bun run serve` | `npm run serve` |

## Contributing

Submissions are accepted via:

1. **Issue Forms**: [New Application Submission](../../issues/new?template=add-app.yml)
2. **Pull Requests**: Add `apps/<slug>.json` and `icons/<slug>.png` and run `npm run validate && npm test` (see [CONTRIBUTING.md](CONTRIBUTING.md)).

## License

Catalog metadata, manifests, and documentation are dedicated to the public domain under [CC0 1.0 Universal](https://creativecommons.org/publicdomain/zero/1.0/). Upstream application names, trademarks, icons, and screenshots remain the property of their respective copyright holders.
