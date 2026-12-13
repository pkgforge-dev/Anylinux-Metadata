import { lstat, readdir, readFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import { resolve, dirname, basename } from "node:path";
import { fileURLToPath } from "node:url";
import { appManifestSchema, applicationSlugSchema } from "../schema/schema.ts";

const currentDir = import.meta.dirname ?? dirname(fileURLToPath(import.meta.url));
const appsDir = resolve(currentDir, "../apps");
const iconsDir = resolve(currentDir, "../icons");

const MAX_MANIFEST_BYTES = 64 * 1024;
const MAX_ICON_BYTES = 1024 * 1024;
const MIN_ICON_SIZE = 128;
const MAX_ICON_SIZE = 1024;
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

async function validateAll() {
  if (!existsSync(appsDir)) {
    console.log("No apps/ directory found. Run the importer to populate apps.");
    return;
  }

  const files = (await readdir(appsDir)).filter((f) => f.endsWith(".json")).sort();
  console.log(`\nValidating ${files.length} application manifest(s) in apps/...\n`);

  let errorCount = 0;
  const seenSlugs = new Set<string>();
  const seenAppIds = new Map<string, string>();

  for (const file of files) {
    const slug = basename(file, ".json");
    const filePath = resolve(appsDir, file);

    // 1. Slug format validation
    const slugCheck = applicationSlugSchema.safeParse(slug);
    if (!slugCheck.success) {
      console.error(`FAIL [${file}]: Invalid filename slug "${slug}". Must be lowercase alphanumeric with hyphens.`);
      errorCount++;
      continue;
    }

    if (seenSlugs.has(slug)) {
      console.error(`FAIL [${file}]: Duplicate slug "${slug}".`);
      errorCount++;
    }
    seenSlugs.add(slug);

    // 2. File type, size, and JSON parse
    let content: string;
    let json: unknown;
    try {
      const stats = await lstat(filePath);
      if (!stats.isFile()) {
        console.error(`FAIL [${file}]: Manifest must be a regular file.`);
        errorCount++;
        continue;
      }
      if (stats.size > MAX_MANIFEST_BYTES) {
        console.error(`FAIL [${file}]: Manifest exceeds 64 KiB limit (${stats.size} bytes).`);
        errorCount++;
        continue;
      }
      content = await readFile(filePath, "utf8");
      json = JSON.parse(content);
    } catch (err: any) {
      console.error(`FAIL [${file}]: Invalid JSON syntax - ${err.message}`);
      errorCount++;
      continue;
    }

    // 3. Zod schema validation
    const result = appManifestSchema.safeParse(json);
    if (!result.success) {
      console.error(`FAIL [${file}]: Schema validation failed:`);
      for (const issue of result.error.issues) {
        const path = issue.path.join(".");
        console.error(`  - ${path || "root"}: ${issue.message}`);
      }
      errorCount++;
      continue;
    }

    const manifest = result.data;
    const appId = manifest.appstream.metadata.id;

    // 4. Global AppStream ID uniqueness
    if (seenAppIds.has(appId)) {
      console.error(`FAIL [${file}]: Duplicate AppStream ID "${appId}" (already used in ${seenAppIds.get(appId)}).`);
      errorCount++;
    } else {
      seenAppIds.set(appId, file);
    }

    // 5. Icon format and dimension checks aligned with apphub media rules
    const iconUrl = manifest.appstream.media.icon;
    if (hasUnsupportedImageExtension(iconUrl)) {
      console.error(`FAIL [${file}]: Unsupported icon image format in URL "${iconUrl}" (must be raster PNG/JPEG/WebP/AVIF).`);
      errorCount++;
    }

    if (iconUrl.includes("Anylinux-Metadata/main/icons/") || iconUrl.includes("Anylinux-Metadata/master/icons/")) {
      const iconFilename = iconUrl.split("/").pop();
      const iconPath = iconFilename ? resolve(iconsDir, iconFilename) : null;
      if (!iconFilename || !iconPath || !existsSync(iconPath)) {
        console.error(`FAIL [${file}]: Referenced icon "${iconFilename}" not found in icons/ directory.`);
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
          console.error(`FAIL [${file}]: Invalid icon "${iconFilename}" - ${err.message}`);
          errorCount++;
        }
      }
    }

    // 6. Screenshot format check for explicitly unsupported extensions
    for (const screenshot of manifest.appstream.media.screenshots) {
      if (hasUnsupportedImageExtension(screenshot.source)) {
        console.error(`FAIL [${file}]: Unsupported screenshot format in "${screenshot.source}" (SVG/GIF are rejected by apphub).`);
        errorCount++;
      }
    }
  }

  if (errorCount > 0) {
    console.error(`\nValidation failed with ${errorCount} error(s).\n`);
    process.exit(1);
  } else {
    console.log(`All ${files.length} application manifests passed validation.\n`);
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
