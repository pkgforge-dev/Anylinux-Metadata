# Contributing to AnyLinux Metadata

This document outlines the workflow and quality standards for contributing application metadata to the AnyLinux Metadata database.

---

## Contribution Channels

### 1. GitHub Issue Forms

For contributions submitted through the web interface without using Git:
1. Open a new issue using the [Application Submission Form](../../issues/new?template=add-app.yml).
2. Complete the required fields (Name, Slug, Reverse-DNS ID, Summary, Description, License, Category, and URLs).
3. Submit the issue. An automated workflow validates the payload and opens a pull request on your behalf.

### 2. Direct Pull Request

For contributors using Git:
1. Fork and clone the repository:
   ```bash
   git clone https://github.com/pkgforge-dev/Anylinux-Metadata.git
   cd Anylinux-Metadata
   bun install   # or npm install
   ```
2. Check [STATUS.md](STATUS.md) to select an application from the pending backlog.
3. Create the manifest file at `apps/<slug>.json` matching AppHub's strict manifest structure (do not include a `$schema` key; configure editor schema matching against `schema/app-manifest.json` in editor settings instead):
   ```json
   {
     "appstream": { ... }
   }
   ```
4. Place a clean, non-animated square PNG icon (`128x128` to `1024x1024`) at `icons/<slug>.png`.
5. Validate the manifest locally:
   ```bash
   bun run validate
   ```
6. Commit the changes and open a pull request.

---

## Metadata Standards and Guidelines

Submissions must conform to the Freedesktop AppStream 1.0 standard and project guidelines.

### Application Slug
- The manifest filename must match `apps/<slug>.json`.
- Slugs must be lowercase alphanumeric with hyphens (regex: `^[a-z0-9]+(?:-[a-z0-9]+)*$`).
- Examples: `ghostty`, `12to11`, `daggerfall-unity`.

### Reverse-DNS Application ID (`metadata.id`)
- Must follow Freedesktop reverse-DNS naming conventions.
- GitHub-hosted upstreams: `io.github.<owner>.<repo>` (replace hyphens with underscores).
- Custom domains: `org.<domain>.<app>` or `com.<domain>.<app>`.
- Do not use bare un-namespaced identifiers.

### Summary (`metadata.summary`)
- Single, concise sentence under 200 characters describing the core function of the program.
- **Must not end with a period (`.`)**, per the AppStream specification.
- Capitalize the initial letter. Avoid generic phrases such as "an app that".

### Description (`metadata.description`)
- Descriptions must be structured as semantic AST blocks:
  - Paragraph: `{ "type": "paragraph", "content": [{ "type": "text", "value": "..." }] }`
  - Unordered list: `{ "type": "unordered-list", "items": [ [ { "type": "text", "value": "..." } ] ] }`
- Avoid redundant marketing phrases and avoid repeatedly naming the application.

### License (`metadata.projectLicense`)
- Must be a valid [SPDX 2.0+ license identifier](https://spdx.org/licenses/) (e.g. `MIT`, `GPL-3.0-or-later`, `Apache-2.0`, `BSD-2-Clause`, `LGPL-3.0-only`).
- Use `LicenseRef-Proprietary` for proprietary software; upstream `LicenseRef-...=<url>` EULA links are also accepted.

### Categories (`metadata.categories`)
- Must contain at least one registered Freedesktop Main Category:
  - `AudioVideo`, `Audio`, `Video`, `Development`, `Education`, `HealthFitness`, `Game`, `Graphics`, `Network`, `Office`, `Science`, `Settings`, `System`, `Utility`.
- Relevant subcategories from `schema/category-registry.ts` may be included (e.g. `TerminalEmulator`, `Emulator`, `Chat`, `Viewer`).

### Media Assets
- **Icon**: Non-animated square PNG (`128x128` to `1024x1024` pixels, `<= 1 MiB`). Must be placed at `icons/<slug>.png` and referenced via its canonical repository URL. SVG and GIF icons are rejected by AppHub.
- **Screenshots**: Between 1 and 5 non-animated raster images (PNG, JPEG, WebP, or AVIF; SVG and GIF are rejected by AppHub) with descriptive captions and direct HTTPS image sources without credentials or custom ports. Total normalized media per app in AppHub must fit within `1 MiB`. Provide real upstream or captured screenshots whenever possible. AppHub's automated AnyLinux sync skips applications that still rely on the `Anylinux-AppImages` placeholder banner (`banner.png`).

### Origin, Attribution, and Release Source
- **Origin (`origin`)**: Set `origin.type` to `"third-party"` unless the upstream project publishes or links to the exact AppImage source. Upstream listings require `evidence: { method: "upstream-repository" | "upstream-link", url }`.
- **Attribution (`submittedBy`)**: Optional `{ name, url? }` recording the listing submitter.
- **Release Source (`releaseSource`)**: Supports `github`, `gitlab`, `codeberg` (with optional `tags` glob to select one release channel, such as `"desktop-v*"`), or `feed` (HTTPS AppHub JSON release feed).
- **Assets (`assets`)**: Optional filename-only `.AppImage` glob overrides per architecture. AppHub treats a single untagged `.AppImage` filename as `x86_64` by default, so omit `assets` unless filenames are ambiguous.

### Sandbox Policy (`sandbox`)
- Start from deny-all defaults (`network: "none"`, `display: "none"`, `audio: "none"`, `processes: "isolated"`, `ipc: false`, and empty `filesystem`, `devices`, and D-Bus rules) and grant only the host access the application requires.
- `filesystem` rules accept named XDG locations (`home`, `desktop`, `documents`, `downloads`, `music`, `pictures`, `public-share`, `templates`, `videos`, `removable-media`) or normalized `~/` or `/` folder paths (up to 50 unique rules).
- Standard desktop portals are baseline integration in AppHub and do not need per-app D-Bus rules.

---

## Local Verification

Run the test and validation commands prior to committing:

```bash
# Using Bun
bun test
bun run validate
bun run export

# Or using npm
npm test
npm run validate
npm run export
```

For detailed architectural guidelines and development documentation, see [DEVELOPMENT.md](DEVELOPMENT.md). For automated agent specifications and invariant guarantees, see [AGENTS.md](AGENTS.md).
