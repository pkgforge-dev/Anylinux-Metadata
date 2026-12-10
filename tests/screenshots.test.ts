import { describe, it as test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
  BANNER_PLACEHOLDER_URL,
  needsScreenshot,
  parseSlugList,
  findAppsNeedingScreenshots,
} from "../scripts/list-missing-screenshots.ts";
import {
  scoreAppImageAsset,
  selectBestAppImageAsset,
} from "../scripts/resolve-app-capture.ts";

describe("Screenshot Target Selection Tests", () => {
  test("Detects banner-only manifests as needing screenshots", () => {
    assert.equal(
      needsScreenshot({
        appstream: {
          media: {
            screenshots: [{ source: BANNER_PLACEHOLDER_URL }],
          },
        },
      }),
      true
    );
    assert.equal(needsScreenshot({ appstream: { media: { screenshots: [] } } }), true);
    assert.equal(
      needsScreenshot({
        appstream: {
          media: {
            screenshots: [{ source: "https://example.com/shots/app-banner.png" }],
          },
        },
      }),
      false
    );
  });

  test("Parses slug lists ignoring comments and blank lines", () => {
    const parsed = parseSlugList("# comment\n\n  ffmpeg  \nyt-dlp # cli tool\n");
    assert.deepEqual([...parsed], ["ffmpeg", "yt-dlp"]);
  });

  test("Filters out blacklisted apps, display=none apps, and apps with real screenshots", async () => {
    const dir = mkdtempSync(join(tmpdir(), "anylinux-shots-"));
    try {
      const appsDir = join(dir, "apps");
      mkdirSync(appsDir);
      const blacklistPath = join(dir, "blacklist.txt");
      writeFileSync(blacklistPath, "# cli\nyt-dlp\n", "utf8");

      writeFileSync(
        join(appsDir, "alpha.json"),
        JSON.stringify({
          appstream: { media: { screenshots: [{ source: BANNER_PLACEHOLDER_URL }] } },
          sandbox: { display: "wayland-or-x11" },
        })
      );
      writeFileSync(
        join(appsDir, "beta.json"),
        JSON.stringify({
          appstream: { media: { screenshots: [{ source: "https://example.com/real.png" }] } },
          sandbox: { display: "wayland-or-x11" },
        })
      );
      writeFileSync(
        join(appsDir, "syncthing.json"),
        JSON.stringify({
          appstream: { media: { screenshots: [{ source: BANNER_PLACEHOLDER_URL }] } },
          sandbox: { display: "none" },
        })
      );
      writeFileSync(
        join(appsDir, "yt-dlp.json"),
        JSON.stringify({
          appstream: { media: { screenshots: [{ source: BANNER_PLACEHOLDER_URL }] } },
          sandbox: { display: "wayland-or-x11" },
        })
      );

      const slugs = await findAppsNeedingScreenshots({ appsDir, blacklistPath });
      assert.deepEqual(slugs, ["alpha"]);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});

describe("AppImage Asset Selection Tests", () => {
  test("Scores x86_64/amd64 AppImages and rejects other architectures and sidecars", () => {
    assert.equal(scoreAppImageAsset("Alacritty-v0.17.0-anylinux-x86_64.AppImage"), 1);
    assert.equal(scoreAppImageAsset("QDash-Linux-2026.4.0-amd64-gcc-standard.AppImage"), 1);
    assert.equal(scoreAppImageAsset("Torzu-dee5dca-anylinux-x86_64_v3.AppImage"), 2);
    assert.equal(scoreAppImageAsset("GenericApp.AppImage"), 3);

    assert.equal(scoreAppImageAsset("Alacritty-v0.17.0-anylinux-x86_64.AppImage.zsync"), null);
    assert.equal(scoreAppImageAsset("Alacritty-v0.17.0-anylinux-aarch64.AppImage"), null);
    assert.equal(scoreAppImageAsset("Firefox-157.0.1-3-anylinux-ppc64le.AppImage"), null);
    assert.equal(scoreAppImageAsset("App-i686.AppImage"), null);
    assert.equal(scoreAppImageAsset("App-x86-32bit.AppImage"), null);
  });

  test("Prefers baseline x86_64 over x86_64_v3 and non-x86_64 assets", () => {
    const picked = selectBestAppImageAsset([
      { name: "Torzu-aarch64.AppImage", url: "https://example.com/aarch64" },
      { name: "Torzu-x86_64_v3.AppImage", url: "https://example.com/v3" },
      { name: "Torzu-x86_64.AppImage", url: "https://example.com/x86_64" },
      { name: "Torzu-x86_64.AppImage.zsync", url: "https://example.com/zsync" },
    ]);
    assert.equal(picked?.name, "Torzu-x86_64.AppImage");
  });

  test("Returns null when no x86_64 AppImage exists", () => {
    const picked = selectBestAppImageAsset([
      { name: "Firefox-anylinux-ppc64.AppImage", url: "https://example.com/ppc64" },
      { name: "Firefox-anylinux-ppc64le.AppImage", url: "https://example.com/ppc64le" },
    ]);
    assert.equal(picked, null);
  });
});
