// Schema Validator View & Verification Diagnostics

const validatorInputEl = document.getElementById('validatorInput');
const validatorReportEl = document.getElementById('validatorReport');
const btnRunValidation = document.getElementById('btnRunValidation');
const btnFormatValidatorJson = document.getElementById('btnFormatValidatorJson');
const btnClearValidatorJson = document.getElementById('btnClearValidatorJson');

function isHttpsUrl(value) {
  if (typeof value !== 'string') return false;
  try {
    const url = new URL(value);
    return url.protocol === 'https:' && !url.username && !url.password && !url.port;
  } catch {
    return false;
  }
}

function isIsoCalendarDate(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [y, m, d] = value.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d;
}

const NAMED_FILESYSTEM_LOCATIONS = new Set([
  'home',
  'desktop',
  'documents',
  'downloads',
  'music',
  'pictures',
  'public-share',
  'templates',
  'videos',
  'removable-media',
]);
const MAXIMUM_FILESYSTEM_RULES = 50;
const MAXIMUM_LOCATION_LENGTH = 4096;

function isValidFilesystemLocation(value) {
  if (typeof value !== 'string' || value.length === 0) return false;
  if (NAMED_FILESYSTEM_LOCATIONS.has(value)) return true;
  if (value.length > MAXIMUM_LOCATION_LENGTH) return false;
  for (let i = 0; i < value.length; i++) {
    const code = value.charCodeAt(i);
    if (code < 0x20 || code === 0x7f) return false;
  }
  const rest = value.startsWith('~/')
    ? value.slice(2)
    : value.startsWith('/') && !value.startsWith('//')
      ? value.slice(1)
      : null;
  if (rest === null) return false;
  return rest.split('/').every((seg) => seg !== '' && seg !== '.' && seg !== '..');
}

function hasUnsupportedImageExt(urlString) {
  try {
    const pathname = new URL(urlString).pathname.toLowerCase();
    return /\.(svgz?|gif|bmp|ico|tiff?)$/.test(pathname);
  } catch {
    return false;
  }
}

function runValidator() {
  if (!validatorInputEl || !validatorReportEl) return;
  const raw = validatorInputEl.value.trim();
  if (!raw) {
    validatorReportEl.innerHTML = '<div class="val-banner fail">Please paste a JSON manifest payload.</div>';
    return;
  }

  let parsed;
  try {
    parsed = JSON.parse(raw);
  } catch (err) {
    validatorReportEl.innerHTML = `
      <div class="val-banner fail">JSON Syntax Error: ${escapeHtml(err.message)}</div>
    `;
    return;
  }

  // Comprehensive Schema Invariants Check aligned with apphub
  const errors = [];
  const appstreamType = parsed?.appstream?.type;
  const meta = parsed?.appstream?.metadata;
  const media = parsed?.appstream?.media;
  const origin = parsed?.origin;
  const release = parsed?.releaseSource;
  const sandbox = parsed?.sandbox;

  const allowedRootKeys = new Set([
    'appstream',
    'addedAt',
    'submittedBy',
    'origin',
    'releaseSource',
    'sandbox',
    'assets',
  ]);
  for (const key of Object.keys(parsed || {})) {
    if (!allowedRootKeys.has(key)) {
      errors.push({
        path: key,
        msg: `Unexpected root key "${key}": AppHub uses a strict schema and rejects extra keys like $schema`,
      });
    }
  }
  if (appstreamType !== 'manual' && appstreamType !== 'flathub') {
    errors.push({ path: 'appstream.type', msg: 'appstream.type must be "manual" or "flathub"' });
  } else if (appstreamType === 'flathub') {
    for (const key of Object.keys(parsed.appstream || {})) {
      if (key !== 'type' && key !== 'id') {
        errors.push({ path: `appstream.${key}`, msg: `Unexpected key "${key}" on flathub appstream source` });
      }
    }
    const flathubId = parsed.appstream?.id;
    if (!flathubId || !/^[A-Za-z0-9][A-Za-z0-9._-]+$/.test(flathubId) || !flathubId.includes('.')) {
      errors.push({ path: 'appstream.id', msg: `Invalid reverse-DNS identifier: "${flathubId || ''}"` });
    }
  } else {
    if (!meta) {
      errors.push({ path: 'appstream.metadata', msg: 'Missing appstream.metadata block' });
    } else {
      if (!meta.id || !/^[A-Za-z0-9][A-Za-z0-9._-]+$/.test(meta.id) || !meta.id.includes('.')) {
        errors.push({ path: 'appstream.metadata.id', msg: `Invalid reverse-DNS identifier: "${meta.id || ''}"` });
      }
      if (!meta.name) errors.push({ path: 'appstream.metadata.name', msg: 'Application name is required' });
      if (!meta.summary) {
        errors.push({ path: 'appstream.metadata.summary', msg: 'Summary is required' });
      } else {
        if (meta.summary.length > 200) errors.push({ path: 'appstream.metadata.summary', msg: 'Summary exceeds 200 characters limit' });
        if (meta.summary.endsWith('.')) errors.push({ path: 'appstream.metadata.summary', msg: 'Summary must NOT end with a period per AppStream spec' });
      }
      if (!Array.isArray(meta.description) || meta.description.length === 0) {
        errors.push({ path: 'appstream.metadata.description', msg: 'Description must be an array of AST blocks (paragraphs and lists)' });
      }
      if (!meta.projectLicense) errors.push({ path: 'appstream.metadata.projectLicense', msg: 'SPDX project license is required' });
      if (!meta.developer?.name) errors.push({ path: 'appstream.metadata.developer.name', msg: 'Developer name is required' });
      if (!isHttpsUrl(meta.homepage)) errors.push({ path: 'appstream.metadata.homepage', msg: 'Homepage must be a valid HTTPS URL' });
      if (!Array.isArray(meta.categories) || meta.categories.length === 0) {
        errors.push({ path: 'appstream.metadata.categories', msg: 'At least one Freedesktop main category is required' });
      }
    }

    if (!media || !isHttpsUrl(media.icon)) {
      errors.push({ path: 'appstream.media.icon', msg: 'Canonical HTTPS icon URL is required' });
    } else if (hasUnsupportedImageExt(media.icon)) {
      errors.push({ path: 'appstream.media.icon', msg: 'Icon must be a raster image (PNG/JPEG/WebP/AVIF, not SVG or GIF)' });
    }

    if (!Array.isArray(media?.screenshots) || media.screenshots.length < 1 || media.screenshots.length > 5) {
      errors.push({ path: 'appstream.media.screenshots', msg: 'Between 1 and 5 screenshots are required' });
    } else {
      media.screenshots.forEach((ss, idx) => {
        if (!ss?.caption) errors.push({ path: `appstream.media.screenshots[${idx}].caption`, msg: 'Screenshot caption is required' });
        if (!isHttpsUrl(ss?.source)) {
          errors.push({ path: `appstream.media.screenshots[${idx}].source`, msg: 'Screenshot source must be an HTTPS URL' });
        } else if (hasUnsupportedImageExt(ss.source)) {
          errors.push({ path: `appstream.media.screenshots[${idx}].source`, msg: 'Screenshot must be a raster image (PNG/JPEG/WebP/AVIF, not SVG or GIF)' });
        }
      });
    }
  }

  if (!isIsoCalendarDate(parsed?.addedAt)) {
    errors.push({ path: 'addedAt', msg: 'addedAt must be a valid YYYY-MM-DD date' });
  }

  if (!origin || (origin.type !== 'third-party' && origin.type !== 'upstream')) {
    errors.push({ path: 'origin', msg: 'origin.type must be "third-party" or "upstream"' });
  } else if (origin.type === 'upstream') {
    const method = origin.evidence?.method;
    if (method !== 'upstream-repository' && method !== 'upstream-link') {
      errors.push({ path: 'origin.evidence.method', msg: 'Upstream origin requires evidence.method ("upstream-repository" or "upstream-link")' });
    }
    if (!isHttpsUrl(origin.evidence?.url)) {
      errors.push({ path: 'origin.evidence.url', msg: 'Upstream origin requires a valid HTTPS evidence URL' });
    } else if (method === 'upstream-repository' && release && release.type !== 'feed' && release.repository) {
      const hostMap = {
        github: 'https://github.com/',
        gitlab: 'https://gitlab.com/',
        codeberg: 'https://codeberg.org/',
      };
      const basePrefix = hostMap[release.type] ? hostMap[release.type] + release.repository.replace(/\/+$/, '').toLowerCase() : null;
      const evUrl = origin.evidence.url.toLowerCase();
      if (!basePrefix || (evUrl !== basePrefix && !evUrl.startsWith(basePrefix + '/'))) {
        errors.push({
          path: 'origin.evidence.url',
          msg: 'Upstream repository evidence must point to the configured release source',
        });
      }
    }
  }

  if (!release || !release.type) {
    errors.push({ path: 'releaseSource', msg: 'releaseSource configuration is required' });
  } else if (release.type === 'feed') {
    if (!isHttpsUrl(release.url)) errors.push({ path: 'releaseSource.url', msg: 'Feed releaseSource requires a valid HTTPS url' });
  } else if (['github', 'gitlab', 'codeberg'].includes(release.type)) {
    if (!release.repository) errors.push({ path: 'releaseSource.repository', msg: 'Forge releaseSource requires repository' });
  } else {
    errors.push({ path: 'releaseSource.type', msg: 'releaseSource.type must be github, gitlab, codeberg, or feed' });
  }

  if (parsed?.submittedBy !== undefined) {
    if (!parsed.submittedBy?.name) errors.push({ path: 'submittedBy.name', msg: 'submittedBy requires a non-empty name' });
    if (parsed.submittedBy?.url !== undefined && !isHttpsUrl(parsed.submittedBy.url)) {
      errors.push({ path: 'submittedBy.url', msg: 'submittedBy.url must be a valid HTTPS URL' });
    }
  }

  if (!sandbox) {
    errors.push({ path: 'sandbox', msg: 'Sandbox permissions configuration is required' });
  } else {
    for (const key of ['network', 'display', 'audio', 'processes']) {
      if (typeof sandbox[key] !== 'string') errors.push({ path: `sandbox.${key}`, msg: `sandbox.${key} is required` });
    }
    if (typeof sandbox.ipc !== 'boolean') errors.push({ path: 'sandbox.ipc', msg: 'sandbox.ipc must be a boolean' });
    if (!Array.isArray(sandbox.filesystem)) {
      errors.push({ path: 'sandbox.filesystem', msg: 'sandbox.filesystem must be an array' });
    } else {
      if (sandbox.filesystem.length > MAXIMUM_FILESYSTEM_RULES) {
        errors.push({ path: 'sandbox.filesystem', msg: `sandbox.filesystem allows at most ${MAXIMUM_FILESYSTEM_RULES} rules` });
      }
      const seenLocations = new Set();
      sandbox.filesystem.forEach((rule, idx) => {
        if (!rule || typeof rule !== 'object') {
          errors.push({ path: `sandbox.filesystem[${idx}]`, msg: 'Filesystem rule must be an object' });
          return;
        }
        if (!isValidFilesystemLocation(rule.location)) {
          errors.push({
            path: `sandbox.filesystem[${idx}].location`,
            msg: 'Location must be a named XDG location or normalized ~/ or / folder path',
          });
        } else if (seenLocations.has(rule.location)) {
          errors.push({
            path: `sandbox.filesystem[${idx}].location`,
            msg: `Duplicate filesystem location "${rule.location}"`,
          });
        } else {
          seenLocations.add(rule.location);
        }
        if (rule.access !== 'read-only' && rule.access !== 'read-write') {
          errors.push({
            path: `sandbox.filesystem[${idx}].access`,
            msg: 'Filesystem access must be "read-only" or "read-write"',
          });
        }
      });
    }
    if (!Array.isArray(sandbox.devices)) errors.push({ path: 'sandbox.devices', msg: 'sandbox.devices must be an array' });
  }

  if (errors.length === 0) {
    const resolvedId = appstreamType === 'flathub' ? parsed.appstream.id : meta.id;
    validatorReportEl.innerHTML = `
      <div class="val-banner pass">${ICONS.check} Manifest passed all schema and AppStream invariants!</div>
      <div style="font-size: 0.85rem; color: var(--text-secondary); line-height: 1.6;">
        <p>Verified application ID: <code>${escapeHtml(resolvedId)}</code></p>
        <p>AppStream source: <code>${escapeHtml(appstreamType)}</code></p>
        ${appstreamType === 'manual' ? `<p>License: <code>${escapeHtml(meta.projectLicense)}</code></p>
        <p>Main Category: <code>${escapeHtml(meta.categories[0])}</code></p>` : ''}
        <p>Origin: <code>${escapeHtml(origin.type)}</code></p>
        <p>Sandbox network: <code>${escapeHtml(sandbox.network || 'none')}</code></p>
      </div>
    `;
  } else {
    validatorReportEl.innerHTML = `
      <div class="val-banner fail">${ICONS.cross} Validation Failed: ${errors.length} issue(s) detected</div>
      <ul class="val-errors-list">
        ${errors
          .map(
            (e) => `
          <li class="val-error-item">
            <div class="val-error-path">${escapeHtml(e.path)}</div>
            <div class="val-error-msg">${escapeHtml(e.msg)}</div>
          </li>
        `
          )
          .join('')}
      </ul>
    `;
  }
}

function initValidator() {
  if (btnRunValidation) btnRunValidation.addEventListener('click', runValidator);
  if (btnFormatValidatorJson) {
    btnFormatValidatorJson.addEventListener('click', () => {
      if (!validatorInputEl) return;
      try {
        const parsed = JSON.parse(validatorInputEl.value);
        validatorInputEl.value = JSON.stringify(parsed, null, 2);
      } catch {}
    });
  }
  if (btnClearValidatorJson) {
    btnClearValidatorJson.addEventListener('click', () => {
      if (!validatorInputEl || !validatorReportEl) return;
      validatorInputEl.value = '';
      validatorReportEl.innerHTML = '<p class="hint">Paste a JSON manifest and click "Validate Manifest" to inspect compliance.</p>';
    });
  }
}
