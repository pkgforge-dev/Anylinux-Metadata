# Blacklisted Manifests

Manifests in this directory remain schema-validated by `scripts/validate.ts`
(and reserve their slugs and AppStream IDs), but are excluded from `apps/`,
exported catalogs, and AppHub's automated AnyLinux sync.

## Flathub apps blocked by upstream AppStream metadata

These 13 `type: "flathub"` manifests pass `appManifestSchema` in both
`Anylinux-Metadata` and AppHub, but AppHub's `readFlathubAppstream()` currently
rejects their live Flathub API v2 response. Move an app back to `apps/` once
Flathub fixes its metadata (or convert the manifest to `type: "manual"`).

| Slug | Flathub ID | Upstream Flathub API issue |
| --- | --- | --- |
| `86box` | `net._86box._86Box` | Missing main category |
| `asunder` | `ca.littlesvr.asunder` | Non-HTTPS URLs (`homepage`, `developer.url`, `links`) |
| `desmume` | `org.desmume.DeSmuME` | Non-HTTPS URLs (`homepage`, `developer.url`) |
| `eduke32` | `com.eduke32.EDuke32` | Invalid SPDX `projectLicense` |
| `gimagereader` | `io.github.manisandro.gImageReader` | Empty list items in parsed description |
| `kicad` | `org.kicad.KiCad` | Missing main category |
| `mangojuice` | `io.github.radiolamp.mangojuice` | Duplicate case-insensitive `keywords` |
| `nestopia` | `ca._0ldsk00l.Nestopia` | Non-HTTPS `homepage` URL |
| `okteta` | `org.kde.okteta` | Missing `developer_name` |
| `tutanota-desktop` | `com.tutanota.Tutanota` | Invalid SPDX `projectLicense` |
| `ungoogled-chromium` | `io.github.ungoogled_software.ungoogled_chromium` | `projectLicense` longer than 100 characters |
| `vice` | `net.sf.VICE` | Non-HTTPS URLs (`homepage`, `developer.url`) |
| `wine` | `org.winehq.Wine` | Missing `categories` |
