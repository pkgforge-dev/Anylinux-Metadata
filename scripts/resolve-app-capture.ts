import { readFile } from "node:fs/promises";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const currentDir = import.meta.dirname ?? dirname(fileURLToPath(import.meta.url));
const repoRoot = resolve(currentDir, "..");
const USER_AGENT = "Anylinux-Metadata-Screenshot/1.0";

export interface ReleaseAsset {
  name: string;
  url: string;
}

const NON_X86_64_ARCH_RE =
  /(?:^|[-_.])(aarch64|arm64|armv7l?|armhf|armel|ppc64le|ppc64|riscv64|s390x|i[3-6]86)(?:[-_.]|$)/i;
const X86_32_ONLY_RE = /(?:^|[-_.])x86(?!_64)(?:[-_.]|$)/i;
const X86_64_RE = /(?:^|[-_.])(x86_64|amd64|x64)(?:[-_.]|$)/i;
const X86_64_ISA_LEVEL_RE = /(?:^|[-_.])x86_64[-_]v[2-4](?:[-_.]|$)/i;

const IGNORED_IMAGE_SUBSTRINGS = [
  "shields.io",
  "badge",
  "travis-ci",
  "github.com/sponsors",
  "opencollective",
  "paypal",
  "buymeacoffee",
  "wakatime",
  "codecov",
  "coveralls",
  "sonarcloud",
  "discord.com/api/guilds",
  "matrix.to",
  "banner.png",
  "itsfoss-logo",
  "appimage-logo",
];

function githubHeaders(): Record<string, string> {
  const headers: Record<string, string> = {
    Accept: "application/vnd.github+json",
    "User-Agent": USER_AGENT,
  };
  const token = process.env.GH_TOKEN || process.env.GITHUB_TOKEN;
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }
  return headers;
}

/**
 * Score an AppImage filename for x86_64 compatibility. Returns null when the
 * filename targets another architecture or is not an AppImage binary.
 */
export function scoreAppImageAsset(filename: string): number | null {
  const lower = filename.toLowerCase();
  if (!lower.endsWith(".appimage")) return null;
  if (NON_X86_64_ARCH_RE.test(lower) || X86_32_ONLY_RE.test(lower)) return null;
  if (X86_64_ISA_LEVEL_RE.test(lower)) return 2;
  if (X86_64_RE.test(lower)) return 1;
  return 3;
}

function globToRegex(pattern: string): RegExp {
  const escaped = pattern.replace(/[.+?^${}()|[\]\\]/g, "\\$&").replace(/\*/g, ".*");
  return new RegExp(`^${escaped}$`, "i");
}

/**
 * Select the best x86_64 AppImage asset from a release asset list.
 */
export function selectBestAppImageAsset(
  assets: ReleaseAsset[],
  preferredPattern?: string
): ReleaseAsset | null {
  const patternRe = preferredPattern ? globToRegex(preferredPattern) : null;
  let best: ReleaseAsset | null = null;
  let bestScore = Number.POSITIVE_INFINITY;

  for (const asset of assets) {
    const score = scoreAppImageAsset(asset.name);
    if (score === null) continue;
    const bonus = patternRe && patternRe.test(asset.name) ? 0 : 10;
    const rank = score + bonus;
    if (rank < bestScore) {
      bestScore = rank;
      best = asset;
    }
  }

  return best;
}

function extractAssetsFromRelease(release: any): ReleaseAsset[] {
  if (!release || typeof release !== "object") return [];
  if (Array.isArray(release.assets)) {
    return release.assets
      .filter((a: any) => typeof a?.name === "string" && typeof a?.browser_download_url === "string")
      .map((a: any) => ({ name: a.name, url: a.browser_download_url }));
  }
  if (Array.isArray(release.assets?.links)) {
    return release.assets.links
      .map((l: any) => {
        const url = l?.direct_asset_url || l?.url;
        const name = l?.name || (typeof url === "string" ? url.split("/").pop() : "");
        return typeof url === "string" && typeof name === "string" ? { name, url } : null;
      })
      .filter((a: ReleaseAsset | null): a is ReleaseAsset => a !== null);
  }
  return [];
}

async function fetchJson(url: string, headers: Record<string, string>): Promise<any> {
  const res = await fetch(url, { headers, signal: AbortSignal.timeout(20000) });
  if (!res.ok) {
    throw new Error(`HTTP ${res.status} for ${url}`);
  }
  return res.json();
}

/**
 * Resolve the latest x86_64 AppImage download asset from a manifest's releaseSource.
 */
export async function resolveReleaseAppImage(manifest: any): Promise<ReleaseAsset | null> {
  const rs = manifest?.releaseSource;
  if (!rs || typeof rs !== "object") return null;

  const preferredPattern = manifest?.assets?.x86_64;
  let releases: any[] = [];

  if (rs.type === "github" && rs.repository) {
    const headers = githubHeaders();
    try {
      const latest = await fetchJson(
        `https://api.github.com/repos/${rs.repository}/releases/latest`,
        headers
      );
      releases = [latest];
    } catch {
      const list = await fetchJson(
        `https://api.github.com/repos/${rs.repository}/releases?per_page=5`,
        headers
      );
      if (Array.isArray(list)) releases = list;
    }
  } else if (rs.type === "feed" && rs.url) {
    const data = await fetchJson(rs.url, { "User-Agent": USER_AGENT });
    releases = Array.isArray(data) ? data : [data];
  } else if (rs.type === "codeberg" && rs.repository) {
    const data = await fetchJson(
      `https://codeberg.org/api/v1/repos/${rs.repository}/releases?limit=5`,
      { "User-Agent": USER_AGENT }
    );
    releases = Array.isArray(data) ? data : [data];
  } else if (rs.type === "gitlab" && rs.repository) {
    const encoded = encodeURIComponent(rs.repository);
    const data = await fetchJson(
      `https://gitlab.com/api/v4/projects/${encoded}/releases?per_page=5`,
      { "User-Agent": USER_AGENT }
    );
    releases = Array.isArray(data) ? data : [data];
  }

  for (const rel of releases) {
    const assets = extractAssetsFromRelease(rel);
    const picked = selectBestAppImageAsset(assets, preferredPattern);
    if (picked) return picked;
  }

  return null;
}

function parseGitHubRepo(url?: string): { owner: string; repo: string } | null {
  if (!url) return null;
  const m = url.match(/https?:\/\/github\.com\/([A-Za-z0-9_.-]+)\/([A-Za-z0-9_.-]+)/);
  if (!m) return null;
  return { owner: m[1], repo: m[2].replace(/\.git$/, "") };
}

function isPackagingRepo(owner: string, repo: string): boolean {
  return owner.toLowerCase() === "pkgforge-dev" || /-[Aa]pp[Ii]mage(-|$)/.test(repo);
}

function extractUpstreamFromPackagingReadme(readme: string): string | null {
  const lines = readme.split(/\r?\n/);
  let inTable = false;
  for (const line of lines) {
    if (/upstream url/i.test(line)) {
      inTable = true;
      continue;
    }
    if (!inTable) continue;
    if (/:---:/.test(line)) continue;
    const links = [...line.matchAll(/\[[^\]]*\]\((https?:\/\/[^)]+)\)/g)].map((m) => m[1]);
    if (links.length > 0) {
      return links[links.length - 1];
    }
  }
  return null;
}

function isCandidateImageUrl(url: string): boolean {
  const clean = url.split(/[?#]/)[0].toLowerCase();
  if (!clean.startsWith("http://") && !clean.startsWith("https://")) return false;
  if (/\.(svg|ico|gif)$/i.test(clean)) return false;
  return !IGNORED_IMAGE_SUBSTRINGS.some((pat) => clean.includes(pat));
}

function extractImagesFromMarkdownOrHtml(doc: string, baseUrl: string): string[] {
  const rawUrls: string[] = [];
  for (const m of doc.matchAll(/!\[[^\]]*\]\(([^)\s]+)(?:\s+"[^"]*")?\)/g)) {
    rawUrls.push(m[1]);
  }
  for (const m of doc.matchAll(/<meta[^>]+(?:property|name)=["']og:image["'][^>]+content=["']([^"']+)["'][^>]*>/gi)) {
    rawUrls.push(m[1]);
  }
  for (const m of doc.matchAll(/<meta[^>]+content=["']([^"']+)["'][^>]+(?:property|name)=["']og:image["'][^>]*>/gi)) {
    rawUrls.push(m[1]);
  }
  for (const m of doc.matchAll(/<img[^>]+src=["']([^"']+)["'][^>]*>/gi)) {
    rawUrls.push(m[1]);
  }

  const out: string[] = [];
  const seen = new Set<string>();
  for (const raw of rawUrls) {
    const trimmed = raw.trim();
    if (!trimmed || trimmed.startsWith("data:")) continue;
    let resolved: string;
    try {
      resolved = new URL(trimmed, baseUrl).toString();
    } catch {
      continue;
    }
    if (!isCandidateImageUrl(resolved)) continue;
    const key = resolved.split(/[?#]/)[0];
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(resolved);
  }
  return out;
}

async function fetchText(url: string): Promise<string | null> {
  try {
    const res = await fetch(url, {
      headers: { "User-Agent": USER_AGENT },
      signal: AbortSignal.timeout(15000),
    });
    if (!res.ok) return null;
    return await res.text();
  } catch {
    return null;
  }
}

async function fetchGitHubReadme(owner: string, repo: string): Promise<string | null> {
  for (const name of ["README.md", "readme.md", "README.MD", "Readme.md", "README"]) {
    const text = await fetchText(`https://raw.githubusercontent.com/${owner}/${repo}/HEAD/${name}`);
    if (text) return text;
  }
  return null;
}

/**
 * Collect candidate screenshot URLs from the app's upstream GitHub README or
 * project homepage, avoiding packaging logos and banner.png.
 */
export async function resolveSiteImageCandidates(manifest: any): Promise<string[]> {
  const meta = manifest?.appstream?.metadata ?? {};
  const rawUrls: string[] = [];

  for (const field of [meta.repository, meta.homepage, meta.developer?.url]) {
    if (typeof field !== "string") continue;
    for (const part of field.split(/\s+/)) {
      if (part.startsWith("http://") || part.startsWith("https://")) {
        rawUrls.push(part);
      }
    }
  }
  if (manifest?.releaseSource?.type === "github" && manifest.releaseSource.repository) {
    rawUrls.push(`https://github.com/${manifest.releaseSource.repository}`);
  }

  const ghTargets: Array<{ owner: string; repo: string }> = [];
  const webTargets: string[] = [];
  const seen = new Set<string>();

  for (const url of rawUrls) {
    const gh = parseGitHubRepo(url);
    if (gh) {
      const key = `${gh.owner.toLowerCase()}/${gh.repo.toLowerCase()}`;
      if (!seen.has(key)) {
        seen.add(key);
        if (isPackagingRepo(gh.owner, gh.repo)) {
          ghTargets.push(gh);
        } else {
          ghTargets.unshift(gh);
        }
      }
    } else if (!seen.has(url)) {
      seen.add(url);
      webTargets.push(url);
    }
  }

  const candidates: string[] = [];
  const visitedGh = new Set<string>();

  for (let i = 0; i < ghTargets.length; i++) {
    const target = ghTargets[i];
    const key = `${target.owner.toLowerCase()}/${target.repo.toLowerCase()}`;
    if (visitedGh.has(key)) continue;
    visitedGh.add(key);

    const readme = await fetchGitHubReadme(target.owner, target.repo);
    if (!readme) continue;

    if (isPackagingRepo(target.owner, target.repo)) {
      const upstream = extractUpstreamFromPackagingReadme(readme);
      if (upstream) {
        const upstreamGh = parseGitHubRepo(upstream);
        if (upstreamGh) {
          ghTargets.splice(i + 1, 0, upstreamGh);
        } else if (!webTargets.includes(upstream)) {
          webTargets.unshift(upstream);
        }
      }
      continue;
    }

    const base = `https://raw.githubusercontent.com/${target.owner}/${target.repo}/HEAD/`;
    candidates.push(...extractImagesFromMarkdownOrHtml(readme, base));
    if (candidates.length > 0) break;
  }

  if (candidates.length === 0) {
    for (const url of webTargets) {
      const html = await fetchText(url);
      if (!html) continue;
      candidates.push(...extractImagesFromMarkdownOrHtml(html, url));
      if (candidates.length > 0) break;
    }
  }

  return candidates.slice(0, 15);
}

async function main() {
  const args = process.argv.slice(2);
  const slug = args.find((a) => !a.startsWith("--"));
  if (!slug) {
    console.error("Usage: resolve-app-capture.ts <slug> [--no-site-images]");
    process.exit(2);
  }
  const includeSiteImages = !args.includes("--no-site-images");

  const appsDir = resolve(repoRoot, process.env.APPS_DIR || "apps");
  const manifestPath = resolve(appsDir, `${slug}.json`);
  const manifest = JSON.parse(await readFile(manifestPath, "utf8"));

  let asset: ReleaseAsset | null = null;
  let releaseError: string | null = null;
  try {
    asset = await resolveReleaseAppImage(manifest);
  } catch (err: any) {
    releaseError = err?.message || String(err);
  }

  let siteCandidates: string[] = [];
  if (includeSiteImages) {
    try {
      siteCandidates = await resolveSiteImageCandidates(manifest);
    } catch {
      siteCandidates = [];
    }
  }

  console.log(
    JSON.stringify({
      slug,
      name: manifest?.appstream?.metadata?.name || slug,
      asset,
      releaseError,
      siteCandidates,
    })
  );
}

const isDirectRun =
  process.argv[1] && resolve(process.argv[1]) === resolve(fileURLToPath(import.meta.url));
if (isDirectRun) {
  main().catch((err) => {
    console.error("Resolver failed:", err);
    process.exit(1);
  });
}
