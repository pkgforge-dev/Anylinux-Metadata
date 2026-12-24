import { describe, it as test } from "node:test";
import assert from "node:assert/strict";
import { maximumFilesystemRules, sandboxV1Schema } from "../schema/sandbox-v1.ts";
import { appManifestSchema, applicationSlugSchema } from "../schema/schema.ts";
import { parseIssueBody } from "../scripts/parse-issue.ts";
import { hasUnsupportedImageExtension, inspectPng, inspectWebp } from "../scripts/validate.ts";

describe("Schema Validation Tests", () => {
  test("Validates a compliant app manifest", () => {
    const validManifest = {
      appstream: {
        type: "manual",
        metadata: {
          id: "io.github.htop_dev.htop",
          name: "htop",
          summary: "Interactive process viewer",
          description: [
            {
              type: "paragraph",
              content: [
                {
                  type: "text",
                  value: "htop is an interactive process viewer for Unix systems. It shows system resource use and lets users inspect, filter, sort, and manage running processes from a terminal.",
                },
              ],
            },
          ],
          projectLicense: "GPL-2.0-or-later",
          developer: {
            name: "htop developers",
            url: "https://github.com/htop-dev",
          },
          homepage: "https://htop.dev/",
          repository: "https://github.com/htop-dev/htop",
          keywords: ["processes", "monitor", "terminal", "system"],
          categories: ["System", "Monitor", "ConsoleOnly"],
        },
        media: {
          icon: "https://raw.githubusercontent.com/htop-dev/htop/main/htop.png",
          screenshots: [
            {
              caption: "Process list and system meters",
              source: "https://raw.githubusercontent.com/htop-dev/htop/main/docs/images/screenshot.png",
            },
          ],
        },
      },
      addedAt: "2026-08-20",
      origin: {
        type: "third-party",
      },
      releaseSource: {
        type: "github",
        repository: "pkgforge-dev/htop-AppImage",
      },
      sandbox: {
        network: "none",
        display: "none",
        audio: "none",
        processes: "full",
        ipc: false,
        filesystem: [],
        devices: [],
        sessionBus: {
          access: "none",
          rules: [],
        },
        systemBus: {
          access: "none",
          rules: [],
        },
      },
    };

    const parsed = appManifestSchema.safeParse(validManifest);
    assert.equal(parsed.success, true);
  });

  test("Rejects summary with trailing period", () => {
    const invalidSummary = {
      appstream: {
        type: "manual",
        metadata: {
          id: "io.github.example.app",
          name: "Example",
          summary: "This ends with a period.",
          description: [
            {
              type: "paragraph",
              content: [{ type: "text", value: "Valid description." }],
            },
          ],
          projectLicense: "MIT",
          developer: { name: "Dev" },
          homepage: "https://example.com",
          categories: ["Utility"],
        },
        media: {
          icon: "https://example.com/icon.png",
          screenshots: [{ caption: "SS", source: "https://example.com/ss.png" }],
        },
      },
      addedAt: "2026-09-16",
      origin: { type: "third-party" },
      releaseSource: { type: "github", repository: "user/repo" },
      sandbox: {
        network: "none",
        display: "none",
        audio: "none",
        processes: "isolated",
        ipc: false,
        filesystem: [],
        devices: [],
        sessionBus: { access: "none", rules: [] },
        systemBus: { access: "none", rules: [] },
      },
    };

    const result = appManifestSchema.safeParse(invalidSummary);
    assert.equal(result.success, false);
  });

  test("Rejects invalid SPDX license expression", () => {
    const invalidLicense = {
      appstream: {
        type: "manual",
        metadata: {
          id: "io.github.example.app",
          name: "Example",
          summary: "Valid summary",
          description: [
            {
              type: "paragraph",
              content: [{ type: "text", value: "Valid description." }],
            },
          ],
          projectLicense: "NOT-A-REAL-SPDX-LICENSE-12345",
          developer: { name: "Dev" },
          homepage: "https://example.com",
          categories: ["Utility"],
        },
        media: {
          icon: "https://example.com/icon.png",
          screenshots: [{ caption: "SS", source: "https://example.com/ss.png" }],
        },
      },
      addedAt: "2026-09-16",
      origin: { type: "third-party" },
      releaseSource: { type: "github", repository: "user/repo" },
      sandbox: {
        network: "none",
        display: "none",
        audio: "none",
        processes: "isolated",
        ipc: false,
        filesystem: [],
        devices: [],
        sessionBus: { access: "none", rules: [] },
        systemBus: { access: "none", rules: [] },
      },
    };

    const result = appManifestSchema.safeParse(invalidLicense);
    assert.equal(result.success, false);
  });

  test("Validates application slugs", () => {
    assert.equal(applicationSlugSchema.safeParse("htop").success, true);
    assert.equal(applicationSlugSchema.safeParse("ghostty-ide").success, true);
    assert.equal(applicationSlugSchema.safeParse("12to11").success, true);
    assert.equal(applicationSlugSchema.safeParse("App_Name").success, false);
    assert.equal(applicationSlugSchema.safeParse("invalid slug").success, false);
  });

  test("Supports apphub tags, submittedBy, translations, upstream origin, and EULA license refs", () => {
    const base = {
      appstream: {
        type: "manual" as const,
        metadata: {
          id: "io.github.example.app",
          name: "Example",
          summary: "Valid summary",
          description: [
            {
              type: "paragraph" as const,
              content: [{ type: "text" as const, value: "Valid description." }],
            },
          ],
          projectLicense: `LicenseRef-proprietary=https://example.com/${"a".repeat(120)}`,
          developer: { name: "Dev" },
          homepage: "https://example.com",
          categories: ["Utility"],
          translations: {
            nl: {
              summary: "Geldige samenvatting",
            },
          },
        },
        media: {
          icon: "https://example.com/icon.png",
          screenshots: [
            {
              caption: "Main window",
              captionTranslations: { nl: "Hoofdvenster" },
              source: "https://example.com/ss.png",
            },
          ],
        },
      },
      addedAt: "2026-09-16",
      submittedBy: { name: "Contributor", url: "https://github.com/contributor" },
      origin: {
        type: "upstream" as const,
        evidence: {
          method: "upstream-repository" as const,
          url: "https://github.com/example/app/releases",
        },
      },
      releaseSource: {
        type: "github" as const,
        repository: "example/app",
        tags: "desktop-v*",
      },
      sandbox: {
        network: "none" as const,
        display: "none" as const,
        audio: "none" as const,
        processes: "isolated" as const,
        ipc: false,
        filesystem: [],
        devices: [],
        sessionBus: { access: "none" as const, rules: [] },
        systemBus: { access: "none" as const, rules: [] },
      },
    };

    assert.equal(appManifestSchema.safeParse(base).success, true);
    assert.equal(
      appManifestSchema.safeParse({
        ...base,
        $schema: "https://raw.githubusercontent.com/pkgforge-dev/Anylinux-Metadata/main/schema/app-manifest.json",
      }).success,
      false
    );
    assert.equal(
      appManifestSchema.safeParse({
        ...base,
        releaseSource: { type: "feed", url: "https://example.com/releases.json", tags: "v*" },
      }).success,
      false
    );
    assert.equal(
      appManifestSchema.safeParse({
        ...base,
        addedAt: "2026-02-31",
      }).success,
      false
    );
    assert.equal(
      appManifestSchema.safeParse({
        ...base,
        appstream: {
          ...base.appstream,
          metadata: {
            ...base.appstream.metadata,
            homepage: "https://user:pass@example.com:8443/app",
          },
        },
      }).success,
      false
    );
  });

  test("Validates PNG icon dimensions and rejects animated or unsupported media", () => {
    const chunk = (type: string, payload: Buffer) => {
      const len = Buffer.alloc(4);
      len.writeUInt32BE(payload.length, 0);
      return Buffer.concat([len, Buffer.from(type, "ascii"), payload, Buffer.alloc(4)]);
    };
    const ihdr = Buffer.alloc(13);
    ihdr.writeUInt32BE(128, 0);
    ihdr.writeUInt32BE(128, 4);
    const sig = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
    const validPng = Buffer.concat([sig, chunk("IHDR", ihdr), chunk("IEND", Buffer.alloc(0))]);
    const animatedPng = Buffer.concat([
      sig,
      chunk("IHDR", ihdr),
      chunk("acTL", Buffer.alloc(8)),
      chunk("IEND", Buffer.alloc(0)),
    ]);

    assert.deepEqual(inspectPng(validPng), { width: 128, height: 128 });
    assert.throws(() => inspectPng(animatedPng), /Animated PNG/);
    assert.throws(() => inspectPng(Buffer.from("not-a-png")), /Invalid PNG/);

    assert.equal(hasUnsupportedImageExtension("https://example.com/demo.svg"), true);
    assert.equal(hasUnsupportedImageExtension("https://example.com/demo.gif?raw=true"), true);
    assert.equal(hasUnsupportedImageExtension("https://example.com/shot.png"), false);
    assert.equal(hasUnsupportedImageExtension("https://github.com/user-attachments/assets/abc"), false);

    const vp8l = Buffer.alloc(26);
    vp8l.write("RIFF", 0, "ascii");
    vp8l.writeUInt32LE(18, 4);
    vp8l.write("WEBP", 8, "ascii");
    vp8l.write("VP8L", 12, "ascii");
    vp8l.writeUInt32LE(5, 16);
    vp8l[20] = 0x2f;
    vp8l.writeUInt32LE((1279 & 0x3fff) | ((719 & 0x3fff) << 14), 21);
    assert.deepEqual(inspectWebp(vp8l), { width: 1280, height: 720 });

    const animWebp = Buffer.concat([
      vp8l,
      Buffer.from("ANIM", "ascii"),
      Buffer.from([6, 0, 0, 0, 0, 0, 0, 0, 0, 0]),
    ]);
    assert.throws(() => inspectWebp(animWebp), /Animated WebP/);
  });

  test("Builds deny-all sandbox defaults when parsing issue submissions", () => {
    const body = [
      "### Application Name\n\nExample Tool",
      "### Application Slug\n\nexample-tool",
      "### Reverse-DNS AppStream ID\n\nio.github.example.tool",
      "### Summary\n\nMinimal command-line utility.",
      "### Description\n\nExample Tool runs locally.",
      "### License (SPDX Identifier)\n\nMIT",
      "### Main Category\n\nUtility",
      "### Developer Name\n\nExample Dev",
      "### Homepage URL\n\nhttps://example.org",
      "### AnyLinux Release Repository\n\npkgforge-dev/example-tool-AppImage",
      "### Icon URL\n\nhttps://raw.githubusercontent.com/pkgforge-dev/Anylinux-Metadata/main/icons/example-tool.png",
      "### Screenshot URLs\n\nhttps://example.org/shot.png",
    ].join("\n\n");

    const { slug, manifest } = parseIssueBody(body);
    assert.equal(slug, "example-tool");
    assert.equal(manifest.sandbox.network, "none");
    assert.equal(manifest.sandbox.display, "none");
    assert.equal(manifest.sandbox.audio, "none");
    assert.equal(manifest.sandbox.processes, "isolated");
    assert.equal(manifest.sandbox.ipc, false);
  });

  test("Validates sandbox v1 explicit folder paths and rule cap", () => {
    const baseSandbox = {
      network: "none",
      display: "none",
      audio: "none",
      processes: "isolated",
      ipc: false,
      devices: [],
      sessionBus: { access: "none", rules: [] },
      systemBus: { access: "none", rules: [] },
    };

    const withFilesystem = (filesystem: Array<{ location: string; access: string; [key: string]: unknown }>) =>
      sandboxV1Schema.safeParse({ ...baseSandbox, filesystem }).success;

    for (const location of ["downloads", "~/Games", "/opt/data", "~/a/b", "/srv/app data"]) {
      assert.equal(withFilesystem([{ location, access: "read-only" }]), true, location);
    }

    for (const location of [
      "~",
      "~user/Games",
      "Games",
      "./Games",
      "//opt/data",
      "/opt/../etc",
      "/opt/./data",
      "~/Games/",
      "/opt/",
      "/",
      "~/",
      "/opt//data",
      "/opt/\u0000data",
      `/${"a".repeat(4096)}`,
    ]) {
      assert.equal(withFilesystem([{ location, access: "read-write" }]), false, location);
    }

    assert.equal(
      withFilesystem([
        { location: "~/Games", access: "read-only" },
        { location: "~/Games", access: "read-write" },
      ]),
      false
    );

    const maxRules = Array.from({ length: maximumFilesystemRules }, (_, index) => ({
      location: `~/folder-${index}`,
      access: "read-only",
    }));
    assert.equal(withFilesystem(maxRules), true);
    assert.equal(
      withFilesystem([...maxRules, { location: "~/folder-overflow", access: "read-only" }]),
      false
    );
  });

  test("Validates flathub appstream manifests and upstream repository evidence", () => {
    const flathubThirdParty = {
      appstream: {
        type: "flathub" as const,
        id: "org.localsend.localsend_app",
      },
      addedAt: "2026-12-24",
      origin: {
        type: "third-party" as const,
      },
      releaseSource: {
        type: "github" as const,
        repository: "pkgforge-dev/LocalSend-AppImage",
      },
      sandbox: {
        network: "full" as const,
        display: "wayland-or-x11" as const,
        audio: "none" as const,
        processes: "isolated" as const,
        ipc: false,
        filesystem: [{ location: "downloads", access: "read-write" as const }],
        devices: ["gpu" as const],
        sessionBus: {
          access: "filtered" as const,
          rules: [{ name: "org.localsend.localsend_app", access: "own" as const }],
        },
        systemBus: { access: "none" as const, rules: [] },
      },
    };

    assert.equal(appManifestSchema.safeParse(flathubThirdParty).success, true);

    assert.equal(
      appManifestSchema.safeParse({
        ...flathubThirdParty,
        origin: {
          type: "upstream",
          evidence: {
            method: "upstream-repository",
            url: "https://github.com/pkgforge-dev/LocalSend-AppImage/releases",
          },
        },
      }).success,
      true
    );

    assert.equal(
      appManifestSchema.safeParse({
        ...flathubThirdParty,
        origin: {
          type: "upstream",
          evidence: {
            method: "upstream-repository",
            url: "https://github.com/other/repo/releases",
          },
        },
      }).success,
      false
    );

    assert.equal(
      appManifestSchema.safeParse({
        ...flathubThirdParty,
        appstream: {
          type: "flathub",
          id: "org.localsend.localsend_app",
          metadata: {},
        },
      }).success,
      false
    );
  });
});
