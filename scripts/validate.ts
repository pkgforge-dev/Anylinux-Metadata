import { lstat, readdir, readFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import { resolve, dirname, basename } from "node:path";
import { fileURLToPath } from "node:url";
import { appManifestSchema, applicationSlugSchema } from "../schema/schema.ts";

const currentDir = import.meta.dirname ?? dirname(fileURLToPath(import.meta.url));
const repoRoot = resolve(currentDir, "..");
const appsDir = resolve(repoRoot, "apps");
const blacklistDir = resolve(repoRoot, "blacklist");
const iconsDir = resolve(repoRoot, "icons");
const screenshotsDir = resolve(repoRoot, "screenshots");

const MAX_MANIFEST_BYTES = 64 * 1024;
const MAX_ICON_BYTES = 1024 * 1024;
const MAX_SCREENSHOT_BYTES = 10 * 1024 * 1024;
const MIN_ICON_SIZE = 128;
const MAX_ICON_SIZE = 1024;
const MAX_SCREENSHOT_PIXELS = 33_177_600;
const PNG_SIGNATURE = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
const UNSUPPORTED_IMAGE_EXTENSIONS = new Set([".svg", ".svgz", ".gif", ".bmp", ".ico", ".tif", ".tiff"]);

/** Inspect a PNG buffer and return dimensions or throw on invalid or animated PNGs. */
export function inspectPng(data: Buffer): { width: number; height: number } {
  if (data.length < 33 || !data.subarray(0, 8).equals(PNG_SIGNATURE)) {
    throw new Error("Invalid PNG signature");
  }

  let offset = 8;
  let width = 0;
  let height = 0;
  let foundIhdr = false;

  while (offset + 8 <= data.length) {
    const length = data.readUInt32BE(offset);
    const type = data.subarray(offset + 4, offset + 8).toString("ascii");
    const dataStart = offset + 8;
    const chunkEnd = dataStart + length + 4;

    if (chunkEnd > data.length) {
      throw new Error("Truncated PNG chunk");
    }

    if (!foundIhdr) {
      if (type !== "IHDR" || length < 13) {
        throw new Error("Missing or invalid PNG IHDR chunk");
      }
      width = data.readUInt32BE(dataStart);
      height = data.readUInt32BE(dataStart + 4);
      foundIhdr = true;
    } else if (type === "acTL") {
      throw new Error("Animated PNG icons are not supported");
    }

    offset = chunkEnd;
    if (type === "IEND") {
      break;
    }
  }

  if (!foundIhdr || width <= 0 || height <= 0) {
    throw new Error("PNG has no dimensions");
  }

  return { width, height };
}

/** Inspect a WebP buffer and return dimensions or throw on invalid or animated WebP images. */
export function inspectWebp(data: Buffer): { width: number; height: number } {
  if (
    data.length < 20 ||
    data.subarray(0, 4).toString("ascii") !== "RIFF" ||
    data.subarray(8, 12).toString("ascii") !== "WEBP"
  ) {
    throw new Error("Invalid WebP signature");
  }

  let offset = 12;
  let width = 0;
  let height = 0;

  while (offset + 8 <= data.length) {
    const fourCc = data.subarray(offset, offset + 4).toString("ascii");
    const size = data.readUInt32LE(offset + 4);
    const dataStart = offset + 8;
    const nextOffset = dataStart + size + (size % 2);

    if (dataStart + size > data.length) {
      throw new Error("Truncated WebP chunk");
    }

    if (fourCc === "ANIM") {
      throw new Error("Animated WebP images are not supported");
    }

    if (fourCc === "VP8X" && size >= 10) {
      if ((data[dataStart] & 0x02) !== 0) {
        throw new Error("Animated WebP images are not supported");
      }
      width = (data.readUIntLE(dataStart + 4, 3) + 1) >>> 0;
      height = (data.readUIntLE(dataStart + 7, 3) + 1) >>> 0;
    } else if (fourCc === "VP8 " && size >= 10 && width === 0) {
      if (data[dataStart + 3] === 0x9d && data[dataStart + 4] === 0x01 && data[dataStart + 5] === 0x2a) {
        width = data.readUInt16LE(dataStart + 6) & 0x3fff;
        height = data.readUInt16LE(dataStart + 8) & 0x3fff;
      }
    } else if (fourCc === "VP8L" && size >= 5 && data[dataStart] === 0x2f && width === 0) {
      const bits = data.readUInt32LE(dataStart + 1);
      width = (bits & 0x3fff) + 1;
      height = ((bits >> 14) & 0x3fff) + 1;
    }

    offset = nextOffset;
  }

  if (width <= 0 || height <= 0) {
    throw new Error("WebP has no dimensions");
  }
  if (width > 8192 || height > 8192 || width * height > MAX_SCREENSHOT_PIXELS) {
    throw new Error(`WebP dimensions exceed limits (${width}x${height})`);
  }

  return { width, height };
}

/** Return true if a URL path ends with a raster/vector extension unsupported by apphub. */
export function hasUnsupportedImageExtension(urlString: string): boolean {
  try {
    const pathname = new URL(urlString).pathname.toLowerCase();
    const dot = pathname.lastIndexOf(".");
    if (dot === -1) return false;
    const ext = pathname.slice(dot);
    return UNSUPPORTED_IMAGE_EXTENSIONS.has(ext);
  } catch {
    return false;
  }
}

interface ManifestDirSpec {
  label: string;
  dir: string;
}

/** Validate every manifest in one directory and track cross-directory slug and AppStream ID collisions. */
async function validateManifestDir(
  spec: ManifestDirSpec,
  seenSlugs: Set<string>,
  seenAppIds: Map<string, string>,
): Promise<{ fileCount: number; errorCount: number }> {
  if (!existsSync(spec.dir)) {
    return { fileCount: 0, errorCount: 0 };
  }

  const files = (await readdir(spec.dir)).filter((f) => f.endsWith(".json")).sort();
  let errorCount = 0;

  for (const file of files) {
    const slug = basename(file, ".json");
    const displayPath = `${spec.label}/${file}`;
    const filePath = resolve(spec.dir, file);

    // 1. Slug format validation and cross-directory uniqueness
    const slugCheck = applicationSlugSchema.safeParse(slug);
    if (!slugCheck.success) {
      console.error(`FAIL [${displayPath}]: Invalid filename slug "${slug}". Must be lowercase alphanumeric with hyphens.`);
      errorCount++;
      continue;
    }

    if (seenSlugs.has(slug)) {
      console.error(`FAIL [${displayPath}]: Duplicate slug "${slug}" already exists in another manifest directory.`);
      errorCount++;
    }
    seenSlugs.add(slug);

    // 2. File type, size, and JSON parse
    let content: string;
    let json: unknown;
    try {
      const stats = await lstat(filePath);
      if (!stats.isFile()) {
        console.error(`FAIL [${displayPath}]: Manifest must be a regular file.`);
        errorCount++;
        continue;
      }
      if (stats.size > MAX_MANIFEST_BYTES) {
        console.error(`FAIL [${displayPath}]: Manifest exceeds 64 KiB limit (${stats.size} bytes).`);
        errorCount++;
        continue;
      }
      content = await readFile(filePath, "utf8");
      json = JSON.parse(content);
    } catch (err: any) {
      console.error(`FAIL [${displayPath}]: Invalid JSON syntax: ${err.message}`);
      errorCount++;
      continue;
    }

    // 3. Zod schema validation
    const result = appManifestSchema.safeParse(json);
    if (!result.success) {
      console.error(`FAIL [${displayPath}]: Schema validation failed:`);
      for (const issue of result.error.issues) {
        const path = issue.path.join(".");
        console.error(`  - ${path || "root"}: ${issue.message}`);
      }
      errorCount++;
      continue;
    }

    const manifest = result.data;
    const appId =
      manifest.appstream.type === "manual"
        ? manifest.appstream.metadata.id
        : manifest.appstream.id;

    // 4. Global AppStream ID uniqueness across apps/ and blacklist/
    if (seenAppIds.has(appId)) {
      console.error(`FAIL [${displayPath}]: Duplicate AppStream ID "${appId}" (already used in ${seenAppIds.get(appId)}).`);
      errorCount++;
    } else {
      seenAppIds.set(appId, displayPath);
    }

    if (manifest.appstream.type !== "manual") {
      continue;
    }

    // 5. Icon format and dimension checks aligned with apphub media rules
    const iconUrl = manifest.appstream.media.icon;
    if (hasUnsupportedImageExtension(iconUrl)) {
      console.error(`FAIL [${displayPath}]: Unsupported icon image format in URL "${iconUrl}" (must be raster PNG/JPEG/WebP/AVIF).`);
      errorCount++;
    }

    if (iconUrl.includes("Anylinux-Metadata/main/icons/") || iconUrl.includes("Anylinux-Metadata/master/icons/")) {
      const iconFilename = iconUrl.split("/").pop();
      const iconPath = iconFilename ? resolve(iconsDir, iconFilename) : null;
      if (!iconFilename || !iconPath || !existsSync(iconPath)) {
        console.error(`FAIL [${displayPath}]: Referenced icon "${iconFilename}" not found in icons/ directory.`);
        errorCount++;
      } else {
        try {
          const iconStats = await lstat(iconPath);
          if (!iconStats.isFile()) {
            throw new Error("icon must be a regular file");
          }
          if (iconStats.size > MAX_ICON_BYTES) {
            throw new Error(`icon exceeds 1 MiB (${iconStats.size} bytes)`);
          }
          const { width, height } = inspectPng(await readFile(iconPath));
          if (width !== height || width < MIN_ICON_SIZE || width > MAX_ICON_SIZE) {
            throw new Error(`icon must be square and between ${MIN_ICON_SIZE} and ${MAX_ICON_SIZE} pixels (got ${width}x${height})`);
          }
        } catch (err: any) {
          console.error(`FAIL [${displayPath}]: Invalid icon "${iconFilename}": ${err.message}`);
          errorCount++;
        }
      }
    }

    // 6. Screenshot format check for explicitly unsupported extensions and local repo assets
    for (const screenshot of manifest.appstream.media.screenshots) {
      if (hasUnsupportedImageExtension(screenshot.source)) {
        console.error(`FAIL [${displayPath}]: Unsupported screenshot format in "${screenshot.source}" (SVG/GIF are rejected by apphub).`);
        errorCount++;
        continue;
      }

      const rawPrefix = "Anylinux-Metadata/main/screenshots/";
      const idx = screenshot.source.indexOf(rawPrefix);
      if (idx !== -1) {
        const relShot = screenshot.source.slice(idx + rawPrefix.length);
        const shotPath = resolve(screenshotsDir, relShot);
        if (!shotPath.startsWith(screenshotsDir + "/") || !existsSync(shotPath)) {
          console.error(`FAIL [${displayPath}]: Referenced screenshot "${relShot}" not found in screenshots/ directory.`);
          errorCount++;
          continue;
        }
        try {
          const shotStats = await lstat(shotPath);
          if (!shotStats.isFile()) {
            throw new Error("screenshot must be a regular file");
          }
          if (shotStats.size > MAX_SCREENSHOT_BYTES) {
            throw new Error(`screenshot exceeds 10 MiB (${shotStats.size} bytes)`);
          }
          const lower = relShot.toLowerCase();
          const data = await readFile(shotPath);
          if (lower.endsWith(".png")) {
            const { width, height } = inspectPng(data);
            if (width > 8192 || height > 8192 || width * height > MAX_SCREENSHOT_PIXELS) {
              throw new Error(`PNG dimensions exceed limits (${width}x${height})`);
            }
          } else if (lower.endsWith(".webp")) {
            inspectWebp(data);
          }
        } catch (err: any) {
          console.error(`FAIL [${displayPath}]: Invalid screenshot "${relShot}": ${err.message}`);
          errorCount++;
        }
      }
    }
  }

  return { fileCount: files.length, errorCount };
}

async function validateAll() {
  if (!existsSync(appsDir) && !existsSync(blacklistDir)) {
    console.log("No apps/ or blacklist/ directory found. Run the importer to populate apps.");
    return;
  }

  const seenSlugs = new Set<string>();
  const seenAppIds = new Map<string, string>();
  const specs: ManifestDirSpec[] = [
    { label: "apps", dir: appsDir },
    { label: "blacklist", dir: blacklistDir },
  ];

  let totalFiles = 0;
  let totalErrors = 0;
  const counts: string[] = [];

  for (const spec of specs) {
    const { fileCount, errorCount } = await validateManifestDir(spec, seenSlugs, seenAppIds);
    totalFiles += fileCount;
    totalErrors += errorCount;
    counts.push(`${spec.label}/ (${fileCount})`);
  }

  console.log(`\nValidating ${totalFiles} application manifest(s) across ${counts.join(" and ")}...\n`);

  if (totalErrors > 0) {
    console.error(`\nValidation failed with ${totalErrors} error(s).\n`);
    process.exit(1);
  } else {
    console.log(`All ${totalFiles} application manifests passed validation.\n`);
  }
}

const isDirectRun =
  process.argv[1] && resolve(process.argv[1]) === resolve(fileURLToPath(import.meta.url));
if (isDirectRun) {
  validateAll().catch((err) => {
    console.error("Fatal validation runner error:", err);
    process.exit(1);
  });
}
