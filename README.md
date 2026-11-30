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
3. **Validation** (`scripts/validate.ts`): Verifies Zod schema compliance, SPDX license syntax, unique AppStream IDs, and local PNG icons.
4. **Export** (`scripts/export-catalog.ts`): Builds `dist/catalog.json`, `dist/appstream.xml`, `dist/appstream.xml.gz`, and assets for downstream tools such as [AppHub](https://github.com/pkgforge-dev/apphub), [AppManager](https://github.com/ivan-hc/AM), and [Soar](https://github.com/pkgforge/soar).

## Layout

| Path | Purpose |
| :--- | :--- |
| `apps/` | Application manifests (`apps/<slug>.json`) |
| `icons/` | Square PNG/SVG icons (`128x128` minimum) |
| `schema/` | Zod schemas, sandbox v1 spec, and generated `app-manifest.json` |
| `scripts/` | Validation, sync, import, enrichment, and export scripts |
| `tests/` | Automated test suite |
| `web/` | Static web catalog explorer and manifest editor |

## Commands

Requires **Bun** (v1.1+) or **Node.js** (v20+).

| Task | Command | Make Target |
| :--- | :--- | :--- |
| Validate manifests | `npm run validate` / `bun run validate` | `make validate` |
| Run tests | `npm test` / `bun test` | `make test` |
| Export `dist/` artifacts | `npm run export` / `bun run export` | `make export` |
| Sync upstream backlog | `npm run sync` / `bun run sync` | `make sync` |
| Import from PLA | `npm run import` / `bun run import` | - |
| Regenerate JSON Schema | `npm run generate-schema` / `bun run generate-schema` | - |

## Contributing

Submissions are accepted via:

1. **Web Editor**: [AnyLinux Metadata Portal](https://pkgforge-dev.github.io/Anylinux-Metadata/)
2. **Issue Forms**: [New Application Submission](../../issues/new?template=add-app.yml)
3. **Pull Requests**: Add `apps/<slug>.json` and `icons/<slug>.png` and run `npm run validate && npm test` (see [CONTRIBUTING.md](CONTRIBUTING.md)).

## License

Catalog metadata, manifests, and documentation are dedicated to the public domain under [CC0 1.0 Universal](https://creativecommons.org/publicdomain/zero/1.0/). Upstream application names, trademarks, icons, and screenshots remain the property of their respective copyright holders.
