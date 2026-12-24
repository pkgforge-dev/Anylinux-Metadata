(function () {
  'use strict';

  // --- config.js ---
  // Configuration and Constants
  
  // Category Colors Palette for SVG Avatars
  const CATEGORY_COLORS = {
    Utility: '#467d21',
    System: '#2e6b30',
    Development: '#3b6978',
    Game: '#b45309',
    ActionGame: '#b95000',
    Emulator: '#5b5ea6',
    AudioVideo: '#8e4a68',
    Graphics: '#2a7e72',
    Network: '#2563a6',
    Office: '#4a5568',
    Science: '#1e7b68',
    Education: '#a16207',
    Settings: '#525b68'
  };
  
  // SVG Icons Dictionary
  const ICONS = {
    check: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><polyline points="20 6 9 17 4 12"></polyline></svg>',
    cross: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>',
    warn: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><circle cx="12" cy="12" r="10"></circle><line x1="12" y1="8" x2="12" y2="12"></line><line x1="12" y1="16" x2="12.01" y2="16"></line></svg>',
    copy: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="9" y="9" width="13" height="13" rx="2" ry="2"></rect><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"></path></svg>',
    eye: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"></path><circle cx="12" cy="12" r="3"></circle></svg>'
  };
  
  // Active repository detection (adapts between forks, upstream, and local)
  function getCurrentRepo() {
    if (window.location.hostname.endsWith('github.io')) {
      const user = window.location.hostname.split('.')[0];
      const pathParts = window.location.pathname.split('/').filter(Boolean);
      const repo = pathParts[0] || 'Anylinux-Metadata';
      return `${user}/${repo}`;
    }
    return 'ArqamQazi/Anylinux-Metadata';
  }
  

  // --- utils.js ---
  // Pure Utility Helpers
  
  function escapeHtml(str) {
    if (!str) return '';
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }
  
  function escapeAttr(str) {
    if (!str) return '';
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/'/g, "\\'")
      .replace(/"/g, '&quot;');
  }
  
  // Multi-Tier Icon Fallback Engine
  window.handleIconError = function (img, slug, name, category) {
    if (!slug) slug = 'app';
    const cleanSlug = slug.toLowerCase().replace(/[^a-z0-9-]/g, '');
  
    // Tier 1: Try Portable-Linux-Apps raw GitHub CDN (verified live HTTP 200)
    if (!img.dataset.triedPla) {
      img.dataset.triedPla = 'true';
      img.src = `https://raw.githubusercontent.com/Portable-Linux-Apps/Portable-Linux-Apps.github.io/main/icons/${cleanSlug}.png`;
      return;
    }
  
    // Tier 2: Try active repository raw GitHub CDN
    if (!img.dataset.triedRepo) {
      img.dataset.triedRepo = 'true';
      const repo = getCurrentRepo();
      img.src = `https://raw.githubusercontent.com/${repo}/main/icons/${cleanSlug}.png`;
      return;
    }
  
    // Tier 3: Try upstream AnyLinux raw GitHub CDN
    if (!img.dataset.triedAnylinux) {
      img.dataset.triedAnylinux = 'true';
      img.src = `https://raw.githubusercontent.com/pkgforge-dev/Anylinux-Metadata/main/icons/${cleanSlug}.png`;
      return;
    }
  
    // Tier 4: Try parent relative path if served from subfolder
    if (!img.dataset.triedParent) {
      img.dataset.triedParent = 'true';
      img.src = `../icons/${cleanSlug}.png`;
      return;
    }
  
    // Final Tier: Generate deterministic high-contrast SVG Avatar with app initial
    img.onerror = null;
    const initial = (name || slug || '?').trim().charAt(0).toUpperCase();
    const bg = CATEGORY_COLORS[category] || '#467d21';
    img.src = `data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64"><rect width="64" height="64" rx="12" fill="${encodeURIComponent(bg)}"/><text x="32" y="41" fill="white" font-family="system-ui,-apple-system,sans-serif" font-size="28" font-weight="bold" text-anchor="middle">${encodeURIComponent(initial)}</text></svg>`;
  };
  
  function getPrimaryIconUrl(slug) {
    const cleanSlug = (slug || 'app').toLowerCase().replace(/[^a-z0-9-]/g, '');
    return `icons/${cleanSlug}.png`;
  }
  
  function isPlaceholderScreenshot(url) {
    if (!url) return true;
    return url.includes('pkgforge-dev/Anylinux-AppImages/main/assets/banner.png');
  }
  
  // Clipboard Helper with Insecure / File Protocol Fallback
  function copyTextToClipboard(text) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      return navigator.clipboard.writeText(text);
    }
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.focus();
    ta.select();
    try {
      document.execCommand('copy');
    } catch (err) {}
    document.body.removeChild(ta);
    return Promise.resolve();
  }
  
  // Notification Toast System
  function showToast(message, type = 'info') {
    const toastContainer = document.getElementById('toastContainer');
    if (!toastContainer) return;
    const toast = document.createElement('div');
    toast.className = `toast ${type}`;
    toast.innerText = message;
    toastContainer.appendChild(toast);
    setTimeout(() => {
      toast.style.opacity = '0';
      toast.style.transform = 'translateY(10px)';
      toast.style.transition = 'all 0.3s ease';
      setTimeout(() => toast.remove(), 300);
    }, 3200);
  }
  
  // Safe scroll respecting user reduced-motion preference
  function safeScrollToTop() {
    const prefersReducedMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    window.scrollTo({ top: 0, behavior: prefersReducedMotion ? 'auto' : 'smooth' });
  }
  
  function getReleaseSourceInfo(release) {
    if (!release || !release.type) {
      return { label: 'pkgforge-dev/Anylinux-AppImages', url: null };
    }
    if (release.type === 'github' && release.repository) {
      return { label: release.repository, url: `https://github.com/${release.repository}` };
    }
    if (release.type === 'gitlab' && release.repository) {
      return { label: release.repository, url: `https://gitlab.com/${release.repository}` };
    }
    if (release.type === 'codeberg' && release.repository) {
      return { label: release.repository, url: `https://codeberg.org/${release.repository}` };
    }
    if (release.type === 'feed' && release.url) {
      return { label: release.url, url: release.url };
    }
    return { label: release.repository || 'pkgforge-dev/Anylinux-AppImages', url: null };
  }
  
  function formatBusAccess(bus) {
    const access = bus?.access || 'none';
    if (access === 'filtered' && Array.isArray(bus.rules) && bus.rules.length > 0) {
      return `filtered (${bus.rules.length} rule${bus.rules.length === 1 ? '' : 's'})`;
    }
    return access;
  }
  
  function formatSandboxPermissions(sandbox) {
    const s = sandbox || {};
    const devices = Array.isArray(s.devices) && s.devices.length > 0 ? s.devices.join(', ') : 'none';
    const filesystem = Array.isArray(s.filesystem) && s.filesystem.length > 0
      ? s.filesystem.map((f) => `${f.location || f.path} (${f.access})`).join(', ')
      : 'Strict Isolation (none)';
  
    return [
      { label: 'Network Access', value: s.network || 'none', active: Boolean(s.network && s.network !== 'none') },
      { label: 'Display Server', value: s.display || 'none', active: Boolean(s.display && s.display !== 'none') },
      { label: 'Audio System', value: s.audio || 'none', active: Boolean(s.audio && s.audio !== 'none') },
      { label: 'Process Isolation', value: s.processes || 'isolated', active: s.processes === 'isolated' },
      { label: 'Inter-Process Comm (IPC)', value: s.ipc ? 'enabled' : 'disabled', active: Boolean(s.ipc) },
      { label: 'Devices', value: devices, active: devices !== 'none' },
      { label: 'Filesystem Access', value: filesystem, active: filesystem !== 'Strict Isolation (none)' },
      { label: 'Session D-Bus', value: formatBusAccess(s.sessionBus), active: Boolean(s.sessionBus?.access && s.sessionBus.access !== 'none') },
      { label: 'System D-Bus', value: formatBusAccess(s.systemBus), active: Boolean(s.systemBus?.access && s.systemBus.access !== 'none') }
    ];
  }
  

  // --- state.js ---
  // Central Application State
  
  let catalogData = {};
  let catalogList = [];
  let statusData = { completed: [], pending: [], targetCount: 181, completedCount: 147, pendingCount: 34 };
  

  // --- theme.js ---
  // Theme Management (Light / Dark Mode)
  
  const btnThemeToggle = document.getElementById('btnThemeToggle');
  
  function getPreferredTheme() {
    try {
      const params = new URLSearchParams(window.location.search);
      const urlTheme = params.get('theme');
      if (urlTheme === 'dark' || urlTheme === 'light') return urlTheme;
    } catch (e) {}
    try {
      const saved = localStorage.getItem('anylinux-theme');
      if (saved === 'dark' || saved === 'light') return saved;
    } catch (e) {}
    return window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  }
  
  function applyTheme(theme, save) {
    document.documentElement.setAttribute('data-theme', theme);
    if (btnThemeToggle) {
      const isDark = theme === 'dark';
      const label = isDark ? 'Switch to light theme' : 'Switch to dark theme';
      btnThemeToggle.setAttribute('aria-label', label);
      btnThemeToggle.setAttribute('title', label);
    }
    if (save) {
      try {
        localStorage.setItem('anylinux-theme', theme);
      } catch (e) {}
    }
  }
  
  function initTheme() {
    if (btnThemeToggle) {
      btnThemeToggle.addEventListener('click', () => {
        const current = document.documentElement.getAttribute('data-theme') || getPreferredTheme();
        const nextTheme = current === 'dark' ? 'light' : 'dark';
        applyTheme(nextTheme, true);
      });
    }
  
    try {
      const schemeQuery = window.matchMedia('(prefers-color-scheme: dark)');
      schemeQuery.addEventListener('change', (e) => {
        const saved = localStorage.getItem('anylinux-theme');
        if (!saved) {
          applyTheme(e.matches ? 'dark' : 'light', false);
        }
      });
    } catch (e) {}
  
    applyTheme(document.documentElement.getAttribute('data-theme') || getPreferredTheme(), false);
  }
  

  // --- tabs.js ---
  // Accessible Tab Navigation & Roving Tabindex
  
  const navTabs = document.querySelectorAll('.nav-tab');
  const tabPanels = document.querySelectorAll('.tab-panel');
  
  function switchTab(tabId, updateUrl = true) {
    navTabs.forEach((t) => {
      const isActive = t.dataset.tab === tabId;
      t.classList.toggle('active', isActive);
      t.setAttribute('aria-selected', isActive ? 'true' : 'false');
      t.setAttribute('tabindex', isActive ? '0' : '-1');
    });
    tabPanels.forEach((p) => {
      const isActive = p.id === `panel-${tabId}`;
      p.classList.toggle('active', isActive);
      p.hidden = !isActive;
    });
    if (typeof document !== 'undefined' && document.body?.classList) {
      document.body.classList.remove('viewing-app');
    }
    if (updateUrl) {
      const url = new URL(window.location.href);
      url.searchParams.delete('app');
      if (tabId === 'catalog') {
        url.searchParams.delete('tab');
        url.hash = '';
      } else {
        url.searchParams.set('tab', tabId);
        url.hash = tabId;
      }
      window.history.pushState({ tab: tabId }, '', url.toString());
    }
    const titles = {
      catalog: 'AnyLinux Metadata Portal',
      backlog: 'Pending Backlog - AnyLinux Metadata Portal',
      validator: 'Manifest Validator - AnyLinux Metadata Portal'
    };
    document.title = titles[tabId] || 'AnyLinux Metadata Portal';
  }
  
  function initTabs() {
    navTabs.forEach((tab) => {
      tab.addEventListener('click', () => switchTab(tab.dataset.tab, true));
    });
  
    const navTabsContainer = document.querySelector('.nav-tabs');
    if (navTabsContainer) {
      navTabsContainer.addEventListener('keydown', (e) => {
        const tabs = Array.from(navTabs);
        const currentIndex = tabs.findIndex((t) => t === document.activeElement);
        if (currentIndex === -1) return;
  
        let nextIndex = -1;
        if (e.key === 'ArrowRight' || e.key === 'ArrowDown') {
          e.preventDefault();
          nextIndex = (currentIndex + 1) % tabs.length;
        } else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
          e.preventDefault();
          nextIndex = (currentIndex - 1 + tabs.length) % tabs.length;
        } else if (e.key === 'Home') {
          e.preventDefault();
          nextIndex = 0;
        } else if (e.key === 'End') {
          e.preventDefault();
          nextIndex = tabs.length - 1;
        }
  
        if (nextIndex !== -1) {
          tabs[nextIndex].focus();
          switchTab(tabs[nextIndex].dataset.tab, true);
        }
      });
    }
  }
  

  // --- router.js ---
  // URL Routing and History State Synchronization
  
  function navigateToApp(slug, updateUrl = true) {
    const app = catalogData[slug];
    if (!app) {
      showToast(`Application '${slug}' not found in catalog`, 'error');
      navigateToCatalog(true);
      return;
    }
  
    renderAppDetailPage(slug);
  
    tabPanels.forEach((p) => {
      const isActive = p.id === 'panel-app-detail';
      p.classList.toggle('active', isActive);
      p.hidden = !isActive;
    });
    navTabs.forEach((t) => {
      const isActive = t.dataset.tab === 'catalog';
      t.classList.toggle('active', isActive);
      t.setAttribute('aria-selected', isActive ? 'true' : 'false');
      t.setAttribute('tabindex', isActive ? '0' : '-1');
    });
  
    if (updateUrl) {
      const url = new URL(window.location.href);
      url.searchParams.set('app', slug);
      url.searchParams.delete('tab');
      if (url.hash && (url.hash.startsWith('#app/') || url.hash === '#catalog')) {
        url.hash = '';
      }
      window.history.pushState({ app: slug }, '', url.toString());
    }
  
    if (typeof document !== 'undefined' && document.body?.classList) {
      document.body.classList.add('viewing-app');
    }
  
    const appName = app.appstream?.metadata?.name || slug;
    document.title = `${appName} - AnyLinux Metadata Portal`;
    safeScrollToTop();
  }
  
  function navigateToCatalog(updateUrl = true) {
    if (typeof document !== 'undefined' && document.body?.classList) {
      document.body.classList.remove('viewing-app');
    }
    tabPanels.forEach((p) => {
      const isActive = p.id === 'panel-catalog';
      p.classList.toggle('active', isActive);
      p.hidden = !isActive;
    });
    navTabs.forEach((t) => {
      const isActive = t.dataset.tab === 'catalog';
      t.classList.toggle('active', isActive);
      t.setAttribute('aria-selected', isActive ? 'true' : 'false');
      t.setAttribute('tabindex', isActive ? '0' : '-1');
    });
  
    if (updateUrl) {
      const url = new URL(window.location.href);
      url.searchParams.delete('app');
      url.searchParams.delete('tab');
      if (url.hash && (url.hash.startsWith('#app/') || url.hash === '#catalog')) {
        url.hash = '';
      }
      window.history.pushState({ tab: 'catalog' }, '', url.toString());
    }
  
    document.title = 'AnyLinux Metadata Portal';
    safeScrollToTop();
  }
  
  function handleRouting(isInitial = false) {
    if (typeof closeScreenshotLightbox === 'function') closeScreenshotLightbox();
    if (typeof closeAppDetailModal === 'function') closeAppDetailModal();
  
    const params = new URLSearchParams(window.location.search);
    const queryApp = params.get('app');
    const queryTab = params.get('tab');
    const rawHash = (window.location.hash || '').replace('#', '');
  
    if (queryApp) {
      if (catalogData && catalogData[queryApp]) {
        navigateToApp(queryApp, false);
        return;
      }
      if (!catalogData || Object.keys(catalogData).length === 0) {
        return;
      }
    }
  
    if (rawHash.startsWith('app/')) {
      const slug = rawHash.replace('app/', '');
      if (catalogData && catalogData[slug]) {
        navigateToApp(slug, false);
        return;
      }
      if (!catalogData || Object.keys(catalogData).length === 0) {
        return;
      }
    }
  
    if (queryTab && ['catalog', 'backlog', 'validator'].includes(queryTab)) {
      switchTab(queryTab, false);
      return;
    }
  
    if (rawHash && ['catalog', 'backlog', 'validator'].includes(rawHash)) {
      switchTab(rawHash, false);
      return;
    }
  
    // Fallback when returning to root URL (e.g. browser back button from app view):
    switchTab('catalog', false);
  }
  
  function initRouter() {
    window.addEventListener('popstate', () => handleRouting(false));
    window.addEventListener('hashchange', () => handleRouting(false));
  }
  

  // --- lightbox.js ---
  // Screenshot Lightbox Modal Dialog & Fullscreen Viewer
  
  const screenshotLightboxModal = document.getElementById('screenshotLightboxModal');
  const lightboxCounter = document.getElementById('lightboxCounter');
  const lightboxOpenNewTab = document.getElementById('lightboxOpenNewTab');
  const lightboxCloseBtn = document.getElementById('lightboxCloseBtn');
  const lightboxPrevBtn = document.getElementById('lightboxPrevBtn');
  const lightboxNextBtn = document.getElementById('lightboxNextBtn');
  const lightboxImage = document.getElementById('lightboxImage');
  const lightboxCaption = document.getElementById('lightboxCaption');
  
  let activeLightboxScreenshots = [];
  let currentLightboxIndex = 0;
  let lastFocusedElementBeforeLightbox = null;
  
  function openScreenshotLightbox(screenshots, initialIndex = 0) {
    if (!screenshots || screenshots.length === 0) return;
    lastFocusedElementBeforeLightbox = document.activeElement;
    activeLightboxScreenshots = screenshots;
    currentLightboxIndex = Math.max(0, Math.min(initialIndex, screenshots.length - 1));
    updateLightboxView();
    if (screenshotLightboxModal) {
      screenshotLightboxModal.classList.add('active');
      screenshotLightboxModal.style.display = 'flex';
      document.body.style.overflow = 'hidden';
      if (lightboxCloseBtn) lightboxCloseBtn.focus();
    }
  }
  
  function closeScreenshotLightbox() {
    if (screenshotLightboxModal) {
      screenshotLightboxModal.classList.remove('active');
      screenshotLightboxModal.style.display = 'none';
      document.body.style.overflow = '';
      if (lastFocusedElementBeforeLightbox && typeof lastFocusedElementBeforeLightbox.focus === 'function') {
        lastFocusedElementBeforeLightbox.focus();
        lastFocusedElementBeforeLightbox = null;
      }
    }
  }
  
  function updateLightboxView() {
    if (!activeLightboxScreenshots || activeLightboxScreenshots.length === 0) return;
    const current = activeLightboxScreenshots[currentLightboxIndex];
    if (!current) return;
  
    if (lightboxImage) {
      lightboxImage.src = current.source;
      lightboxImage.alt = current.caption || 'Screenshot preview';
    }
    if (lightboxCaption) {
      lightboxCaption.innerText = current.caption || '';
    }
    if (lightboxOpenNewTab) {
      lightboxOpenNewTab.href = current.source;
    }
    if (lightboxCounter) {
      lightboxCounter.innerText = `${currentLightboxIndex + 1} / ${activeLightboxScreenshots.length}`;
      lightboxCounter.style.display = activeLightboxScreenshots.length > 1 ? 'block' : 'none';
    }
    if (lightboxPrevBtn && lightboxNextBtn) {
      const showNav = activeLightboxScreenshots.length > 1;
      lightboxPrevBtn.style.display = showNav ? 'flex' : 'none';
      lightboxNextBtn.style.display = showNav ? 'flex' : 'none';
    }
  }
  
  function stepLightbox(delta) {
    if (!activeLightboxScreenshots || activeLightboxScreenshots.length <= 1) return;
    currentLightboxIndex = (currentLightboxIndex + delta + activeLightboxScreenshots.length) % activeLightboxScreenshots.length;
    updateLightboxView();
  }
  
  function initLightbox() {
    if (lightboxCloseBtn) {
      lightboxCloseBtn.addEventListener('click', closeScreenshotLightbox);
    }
    if (lightboxPrevBtn) {
      lightboxPrevBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        stepLightbox(-1);
      });
    }
    if (lightboxNextBtn) {
      lightboxNextBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        stepLightbox(1);
      });
    }
    if (screenshotLightboxModal) {
      screenshotLightboxModal.addEventListener('click', (e) => {
        if (e.target === screenshotLightboxModal || e.target.classList.contains('lightbox-viewport') || e.target.classList.contains('lightbox-img-container')) {
          closeScreenshotLightbox();
        }
      });
    }
    window.addEventListener('keydown', (e) => {
      if (!screenshotLightboxModal || !screenshotLightboxModal.classList.contains('active')) return;
      if (e.key === 'Escape') {
        closeScreenshotLightbox();
      } else if (e.key === 'ArrowLeft') {
        stepLightbox(-1);
      } else if (e.key === 'ArrowRight') {
        stepLightbox(1);
      } else if (e.key === 'Tab') {
        const focusable = Array.from(screenshotLightboxModal.querySelectorAll('button:not([disabled]):not([style*="display: none"]), [href]:not([style*="display: none"])')).filter((el) => el.offsetParent !== null);
        if (focusable.length === 0) return;
        const first = focusable[0];
        const last = focusable[focusable.length - 1];
        if (e.shiftKey) {
          if (document.activeElement === first) {
            e.preventDefault();
            last.focus();
          }
        } else {
          if (document.activeElement === last) {
            e.preventDefault();
            first.focus();
          }
        }
      }
    });
  }
  

  // --- modal.js ---
  // Application Detail Modal Dialog (Legacy / Quick Inspect)
  
  const appDetailModal = document.getElementById('appDetailModal');
  const modalCloseBtn = document.getElementById('modalCloseBtn');
  const modalDetailContent = document.getElementById('modalDetailContent');
  
  let lastFocusedElementBeforeModal = null;
  
  function closeAppDetailModal() {
    if (!appDetailModal) return;
    appDetailModal.classList.remove('active');
    document.body.style.overflow = '';
    if (lastFocusedElementBeforeModal && typeof lastFocusedElementBeforeModal.focus === 'function') {
      lastFocusedElementBeforeModal.focus();
      lastFocusedElementBeforeModal = null;
    }
  }
  
  function openAppDetailModal(slug) {
    const app = catalogData[slug];
    if (!app) return;
  
    lastFocusedElementBeforeModal = document.activeElement;
  
    const meta = app.appstream?.metadata || {};
    const media = app.appstream?.media || {};
    const isFlathub = app.appstream?.type === 'flathub';
    const appId = meta.id || app.appstream?.id || slug;
    const sandbox = app.sandbox || {};
    const release = app.releaseSource || {};
    const releaseInfo = getReleaseSourceInfo(release);
    const mainCategory = meta.categories?.[0] || (isFlathub ? 'Flathub' : 'Utility');
    const iconSrc = getPrimaryIconUrl(slug);
  
    let descHtml = '';
    if (Array.isArray(meta.description)) {
      for (const block of meta.description) {
        if (block.type === 'paragraph' && Array.isArray(block.content)) {
          descHtml += `<p style="margin-bottom: 0.75rem; line-height: 1.6; color: var(--text-secondary);">${block.content.map((c) => escapeHtml(c.value || '')).join('')}</p>`;
        } else if (block.type === 'unordered-list' && Array.isArray(block.items)) {
          descHtml += `<ul style="margin: 0.5rem 0 1rem 1.5rem; line-height: 1.6; color: var(--text-secondary);">`;
          for (const item of block.items) {
            descHtml += `<li>${item.map((c) => escapeHtml(c.value || '')).join('')}</li>`;
          }
          descHtml += `</ul>`;
        }
      }
    }
  
    let screenshotsHtml = '';
    const validScreenshots = Array.isArray(media.screenshots)
      ? media.screenshots.filter((s) => s && s.source && s.source.startsWith('http') && !isPlaceholderScreenshot(s.source))
      : [];
  
    if (validScreenshots.length > 0) {
      screenshotsHtml = `
        <div class="modal-gallery-section">
          <h4 class="modal-section-heading">Screenshots</h4>
          <div class="modal-gallery-scroll">
            ${validScreenshots
              .map(
                (ss, idx) => `
              <div class="modal-screenshot-item" data-index="${idx}" role="button" tabindex="0" title="Click to expand screenshot full size" style="cursor: zoom-in;">
                <img class="modal-screenshot-img" src="${escapeHtml(ss.source)}" alt="${escapeHtml(ss.caption || '')}" width="260" height="140" loading="lazy" onerror="this.parentElement.style.display='none'">
                <div class="modal-screenshot-caption">${escapeHtml(ss.caption || '')}</div>
              </div>
            `
              )
              .join('')}
          </div>
        </div>
      `;
    }
  
    modalDetailContent.innerHTML = `
      <div class="modal-header-block">
        <img class="modal-header-icon" src="${escapeHtml(iconSrc)}" alt="${escapeHtml(meta.name || slug)}" width="64" height="64" onerror="handleIconError(this, '${escapeHtml(slug)}', '${escapeAttr(meta.name || slug)}', '${escapeAttr(mainCategory)}')">
        <div class="modal-header-info">
          <h2 class="modal-header-title" id="modalDetailTitle">${escapeHtml(meta.name || slug)}</h2>
          <div class="modal-header-id">${escapeHtml(appId)}</div>
          <p class="modal-header-summary">${escapeHtml(meta.summary || (isFlathub ? 'Metadata fetched from Flathub AppStream.' : ''))}</p>
        </div>
      </div>
  
      <div class="modal-chips-row">
        ${(Array.isArray(meta.categories) && meta.categories.length > 0 ? meta.categories : [mainCategory])
          .map((cat) => `<span class="chip chip-category">${escapeHtml(cat)}</span>`)
          .join('')}
        <span class="chip chip-license">${escapeHtml(meta.projectLicense || 'Unknown')}</span>
        ${meta.developer?.name ? `<span class="chip">${meta.developer.url ? `<a href="${escapeHtml(meta.developer.url)}" target="_blank" rel="noopener noreferrer" style="color:inherit; text-decoration:underline;">Dev: ${escapeHtml(meta.developer.name)}</a>` : `Dev: ${escapeHtml(meta.developer.name)}`}</span>` : ''}
        ${app.addedAt ? `<span class="chip">Added: ${escapeHtml(app.addedAt)}</span>` : ''}
      </div>
  
      ${Array.isArray(meta.keywords) && meta.keywords.length > 0 ? `
        <div class="modal-keywords-row" style="display: flex; flex-wrap: wrap; gap: 0.35rem; align-items: center; margin: 0.5rem 0 1rem 0;">
          <span style="font-size: 0.72rem; font-weight: 600; color: var(--text-dim); text-transform: uppercase; margin-right: 0.2rem;">Keywords:</span>
          ${meta.keywords.map((kw) => `<span class="chip" style="font-size: 0.72rem; padding: 0.15rem 0.45rem; background: var(--bg-hover);">${escapeHtml(kw)}</span>`).join('')}
        </div>
      ` : ''}
  
      <div class="modal-desc-section">
        <h4 class="modal-section-heading">Description</h4>
        ${descHtml || '<p style="color: var(--text-dim);">No detailed description available.</p>'}
      </div>
  
      ${screenshotsHtml}
  
      <div class="modal-sandbox-section">
        <h4 class="modal-section-heading">Sandbox Permissions</h4>
        <div class="modal-sandbox-grid">
          ${formatSandboxPermissions(sandbox)
            .map((p) => `<div class="modal-sandbox-item"><span class="sec-label">${escapeHtml(p.label)}:</span> <strong>${escapeHtml(p.value)}</strong></div>`)
            .join('')}
        </div>
      </div>
  
      <div class="modal-footer-bar">
        <div class="modal-footer-links">
          ${meta.homepage ? `<a href="${escapeHtml(meta.homepage)}" target="_blank" rel="noopener noreferrer" class="btn btn-sm btn-outline">Homepage</a>` : ''}
          ${meta.repository ? `<a href="${escapeHtml(meta.repository)}" target="_blank" rel="noopener noreferrer" class="btn btn-sm btn-outline">Source Code</a>` : ''}
          ${releaseInfo.url ? `<a href="${escapeHtml(releaseInfo.url)}" target="_blank" rel="noopener noreferrer" class="btn btn-sm btn-outline">Release Repo</a>` : ''}
        </div>
        <div class="modal-footer-buttons">
          <button class="btn btn-sm btn-secondary" id="modalBtnCopyJson">${ICONS.copy} Copy JSON</button>
        </div>
      </div>
    `;
  
    document.getElementById('modalBtnCopyJson').addEventListener('click', () => {
      copyTextToClipboard(JSON.stringify(app, null, 2));
      showToast('Copied JSON manifest to clipboard', 'success');
    });
  
    const modalItems = modalDetailContent.querySelectorAll('.modal-screenshot-item');
    modalItems.forEach((mi) => {
      mi.addEventListener('click', () => {
        const idx = parseInt(mi.dataset.index, 10) || 0;
        openScreenshotLightbox(validScreenshots, idx);
      });
    });
  
    appDetailModal.classList.add('active');
    document.body.style.overflow = 'hidden';
    if (modalCloseBtn) modalCloseBtn.focus();
  }
  
  function initModal() {
    if (modalCloseBtn) modalCloseBtn.addEventListener('click', closeAppDetailModal);
    if (appDetailModal) {
      appDetailModal.addEventListener('click', (e) => {
        if (e.target === appDetailModal) closeAppDetailModal();
      });
      appDetailModal.addEventListener('keydown', (e) => {
        if (!appDetailModal.classList.contains('active')) return;
        if (e.key === 'Escape') {
          e.stopPropagation();
          closeAppDetailModal();
        } else if (e.key === 'Tab') {
          const focusable = Array.from(appDetailModal.querySelectorAll('button:not([disabled]):not([style*="display: none"]), [href]:not([style*="display: none"]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])')).filter((el) => el.offsetParent !== null);
          if (focusable.length === 0) return;
          const first = focusable[0];
          const last = focusable[focusable.length - 1];
          if (e.shiftKey) {
            if (document.activeElement === first) {
              e.preventDefault();
              last.focus();
            }
          } else {
            if (document.activeElement === last) {
              e.preventDefault();
              first.focus();
            }
          }
        }
      });
    }
  }
  

  // --- app-detail.js ---
  // Dedicated Application Detail Page View
  
  const panelAppDetail = document.getElementById('panel-app-detail');
  const btnAppPageBack = document.getElementById('btnAppPageBack');
  const appPageCategory = document.getElementById('appPageCategory');
  const appPageBreadcrumbName = document.getElementById('appPageBreadcrumbName');
  const btnAppPageShare = document.getElementById('btnAppPageShare');
  const btnAppPageCopyJson = document.getElementById('btnAppPageCopyJson');
  const appPageIcon = document.getElementById('appPageIcon');
  const appPageHeroCategory = document.getElementById('appPageHeroCategory');
  const appPageHeroLicense = document.getElementById('appPageHeroLicense');
  const appPageHeroRelease = document.getElementById('appPageHeroRelease');
  const appPageHeroAdded = document.getElementById('appPageHeroAdded');
  const appPageTitle = document.getElementById('appPageTitle');
  const appPageId = document.getElementById('appPageId');
  const appPageSummary = document.getElementById('appPageSummary');
  const appPageExternalLinks = document.getElementById('appPageExternalLinks');
  const appPageDescription = document.getElementById('appPageDescription');
  const appPageScreenshotsCard = document.getElementById('appPageScreenshotsCard');
  const appPageGallery = document.getElementById('appPageGallery');
  const appPageDownloadJsonLink = document.getElementById('appPageDownloadJsonLink');
  const btnAppPageCopyJsonSnippet = document.getElementById('btnAppPageCopyJsonSnippet');
  const appPageJsonDisplay = document.getElementById('appPageJsonDisplay');
  const appPageMetaList = document.getElementById('appPageMetaList');
  const appPageSandboxList = document.getElementById('appPageSandboxList');
  
  function renderAppDetailPage(slug) {
    const app = catalogData[slug];
    if (!app) return;
  
    const meta = app.appstream?.metadata || {};
    const media = app.appstream?.media || {};
    const isFlathub = app.appstream?.type === 'flathub';
    const appId = meta.id || app.appstream?.id || slug;
    const sandbox = app.sandbox || {};
    const release = app.releaseSource || {};
    const releaseInfo = getReleaseSourceInfo(release);
    const mainCategory = meta.categories?.[0] || (isFlathub ? 'Flathub' : 'Utility');
    const iconSrc = getPrimaryIconUrl(slug);
    const appName = meta.name || slug;
  
    // 1. Breadcrumb
    if (appPageCategory) {
      appPageCategory.innerText = mainCategory;
      appPageCategory.title = `Filter catalog by ${mainCategory}`;
    }
    if (appPageBreadcrumbName) {
      appPageBreadcrumbName.innerText = appName;
    }
  
    // 2. Hero Card Info
    if (appPageIcon) {
      appPageIcon.src = iconSrc;
      appPageIcon.alt = appName;
      appPageIcon.onerror = function () {
        handleIconError(this, slug, appName, mainCategory);
      };
    }
    if (appPageHeroCategory) appPageHeroCategory.innerText = mainCategory;
    if (appPageHeroLicense) appPageHeroLicense.innerText = meta.projectLicense || 'Unknown';
    if (appPageHeroRelease) appPageHeroRelease.innerText = releaseInfo.label;
    if (appPageHeroAdded) appPageHeroAdded.innerText = app.addedAt ? `Added: ${app.addedAt}` : 'Added: 2026-09-16';
    if (appPageTitle) appPageTitle.innerText = appName;
    if (appPageId) appPageId.innerText = appId;
    if (appPageSummary) appPageSummary.innerText = meta.summary || (isFlathub ? 'Metadata fetched from Flathub AppStream.' : 'No summary available.');
  
    // External Links in Hero
    if (appPageExternalLinks) {
      let linksHtml = '';
      if (meta.homepage) {
        linksHtml += `<a href="${escapeHtml(meta.homepage)}" target="_blank" rel="noopener noreferrer" class="btn btn-sm btn-outline"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"></circle><line x1="2" y1="12" x2="22" y2="12"></line><path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"></path></svg> Homepage</a>`;
      }
      if (meta.repository) {
        linksHtml += `<a href="${escapeHtml(meta.repository)}" target="_blank" rel="noopener noreferrer" class="btn btn-sm btn-outline"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M9 19c-5 1.5-5-2.5-7-3m14 6v-3.87a3.37 3.37 0 0 0-.94-2.61c3.14-.35 6.44-1.54 6.44-7A5.44 5.44 0 0 0 20 4.77 5.07 5.07 0 0 0 19.91 1S18.73.65 16 2.48a13.38 13.38 0 0 0-7 0C6.27.65 5.09 1 5.09 1A5.07 5.07 0 0 0 5 4.77a5.44 5.44 0 0 0-1.5 3.78c0 5.42 3.3 6.61 6.44 7A3.37 3.37 0 0 0 9 18.13V22"></path></svg> Source Code</a>`;
      }
      if (releaseInfo.url) {
        linksHtml += `<a href="${escapeHtml(releaseInfo.url)}" target="_blank" rel="noopener noreferrer" class="btn btn-sm btn-outline"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"></path></svg> Release Package</a>`;
      }
      appPageExternalLinks.innerHTML = linksHtml;
    }
  
    // 3. Description AST
    if (appPageDescription) {
      let descHtml = '';
      if (Array.isArray(meta.description)) {
        for (const block of meta.description) {
          if (block.type === 'paragraph' && Array.isArray(block.content)) {
            descHtml += `<p>${block.content.map((c) => escapeHtml(c.value || '')).join('')}</p>`;
          } else if (block.type === 'unordered-list' && Array.isArray(block.items)) {
            descHtml += `<ul class="app-page-features">`;
            for (const item of block.items) {
              descHtml += `<li>${item.map((c) => escapeHtml(c.value || '')).join('')}</li>`;
            }
            descHtml += `</ul>`;
          } else if (block.type === 'ordered-list' && Array.isArray(block.items)) {
            descHtml += `<ol class="app-page-features">`;
            for (const item of block.items) {
              descHtml += `<li>${item.map((c) => escapeHtml(c.value || '')).join('')}</li>`;
            }
            descHtml += `</ol>`;
          }
        }
      }
      appPageDescription.innerHTML = descHtml || '<p style="color: var(--text-dim);">No detailed description available.</p>';
    }
  
    // 4. Screenshots Gallery & Interactive Carousel
    const validScreenshots = Array.isArray(media.screenshots)
      ? media.screenshots.filter((s) => s && s.source && s.source.startsWith('http') && !isPlaceholderScreenshot(s.source))
      : [];
  
    if (appPageScreenshotsCard && appPageGallery) {
      if (validScreenshots.length > 0) {
        appPageScreenshotsCard.style.display = 'block';
        let activeIdx = 0;
  
        function renderCarousel() {
          const current = validScreenshots[activeIdx] || validScreenshots[0];
          const hasMultiple = validScreenshots.length > 1;
  
          appPageGallery.innerHTML = `
            <div class="screenshot-carousel">
              <div class="screenshot-stage">
                <div class="screenshot-stage-img-wrapper" id="screenshotStageImgWrapper" role="button" tabindex="0" title="Click to expand full resolution">
                  <img class="screenshot-stage-img" id="screenshotStageImg" src="${escapeHtml(current.source)}" alt="${escapeHtml(current.caption || '')}" width="800" height="450">
                  <div class="screenshot-stage-zoom-badge">
                    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="8"></circle><line x1="21" y1="21" x2="16.65" y2="16.65"></line><line x1="11" y1="8" x2="11" y2="14"></line><line x1="8" y1="11" x2="14" y2="11"></line></svg>
                    <span>Click to expand</span>
                  </div>
                </div>
                ${hasMultiple ? `
                  <button type="button" class="carousel-nav-btn carousel-prev" id="carouselPrevBtn" title="Previous screenshot">
                    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><polyline points="15 18 9 12 15 6"></polyline></svg>
                  </button>
                  <button type="button" class="carousel-nav-btn carousel-next" id="carouselNextBtn" title="Next screenshot">
                    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><polyline points="9 18 15 12 9 6"></polyline></svg>
                  </button>
                ` : ''}
              </div>
              <div class="screenshot-caption-bar">
                <span class="screenshot-caption-text" id="screenshotCaptionText">${escapeHtml(current.caption || '')}</span>
                ${hasMultiple ? `<span class="screenshot-stage-counter" id="screenshotStageCounter">${activeIdx + 1} / ${validScreenshots.length}</span>` : ''}
              </div>
              ${hasMultiple ? `
                <div class="screenshot-thumb-strip">
                  ${validScreenshots.map((ss, idx) => `
                    <button type="button" class="screenshot-thumb ${idx === activeIdx ? 'active' : ''}" data-index="${idx}" title="${escapeAttr(ss.caption || `Screenshot ${idx + 1}`)}">
                      <img src="${escapeHtml(ss.source)}" alt="" width="80" height="45" loading="lazy">
                    </button>
                  `).join('')}
                </div>
              ` : ''}
            </div>
          `;
  
          const stageWrapper = document.getElementById('screenshotStageImgWrapper');
          if (stageWrapper) {
            stageWrapper.addEventListener('click', () => {
              openScreenshotLightbox(validScreenshots, activeIdx);
            });
            stageWrapper.addEventListener('keydown', (e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                openScreenshotLightbox(validScreenshots, activeIdx);
              }
            });
          }
  
          const prevBtn = document.getElementById('carouselPrevBtn');
          if (prevBtn) {
            prevBtn.addEventListener('click', (e) => {
              e.stopPropagation();
              activeIdx = (activeIdx - 1 + validScreenshots.length) % validScreenshots.length;
              renderCarousel();
            });
          }
  
          const nextBtn = document.getElementById('carouselNextBtn');
          if (nextBtn) {
            nextBtn.addEventListener('click', (e) => {
              e.stopPropagation();
              activeIdx = (activeIdx + 1) % validScreenshots.length;
              renderCarousel();
            });
          }
  
          const thumbs = appPageGallery.querySelectorAll('.screenshot-thumb');
          thumbs.forEach((th) => {
            th.addEventListener('click', (e) => {
              e.stopPropagation();
              const idx = parseInt(th.dataset.index, 10);
              if (!isNaN(idx) && idx !== activeIdx) {
                activeIdx = idx;
                renderCarousel();
              }
            });
          });
        }
  
        renderCarousel();
      } else {
        appPageScreenshotsCard.style.display = 'none';
        appPageGallery.innerHTML = '';
      }
    }
  
    // 5. Raw Manifest JSON
    const jsonStr = JSON.stringify(app, null, 2);
    if (appPageJsonDisplay) {
      appPageJsonDisplay.innerHTML = `<code>${escapeHtml(jsonStr)}</code>`;
    }
    if (appPageDownloadJsonLink) {
      appPageDownloadJsonLink.href = 'data:application/json;charset=utf-8,' + encodeURIComponent(jsonStr);
      appPageDownloadJsonLink.download = `${slug}.json`;
    }
  
    // 6. Metadata Definition List
    if (appPageMetaList) {
      const allCategories = Array.isArray(meta.categories) && meta.categories.length > 0
        ? meta.categories
        : [mainCategory];
  
      appPageMetaList.innerHTML = `
        <div class="meta-row">
          <dt class="meta-label">Developer</dt>
          <dd class="meta-val">${meta.developer?.name ? (meta.developer.url ? `<a href="${escapeHtml(meta.developer.url)}" target="_blank" rel="noopener noreferrer" style="color:var(--green-deep); text-decoration:underline;">${escapeHtml(meta.developer.name)}</a>` : escapeHtml(meta.developer.name)) : '<span style="color:var(--text-dim);">Community / Upstream</span>'}</dd>
        </div>
        <div class="meta-row">
          <dt class="meta-label">Freedesktop ID</dt>
          <dd class="meta-val"><span class="slug-code" style="font-size: 0.775rem;">${escapeHtml(appId)}</span></dd>
        </div>
        <div class="meta-row">
          <dt class="meta-label">Project License</dt>
          <dd class="meta-val"><span class="chip chip-license">${escapeHtml(meta.projectLicense || 'Unknown')}</span></dd>
        </div>
        <div class="meta-row">
          <dt class="meta-label">Categories</dt>
          <dd class="meta-val" style="display: flex; flex-wrap: wrap; gap: 0.35rem;">
            ${allCategories.map((c) => `<span class="chip chip-category">${escapeHtml(c)}</span>`).join('')}
          </dd>
        </div>
        <div class="meta-row">
          <dt class="meta-label">Release Source</dt>
          <dd class="meta-val">${releaseInfo.url ? `<a href="${escapeHtml(releaseInfo.url)}" target="_blank" rel="noopener noreferrer" style="color:var(--green-deep); font-weight:600;">${escapeHtml(releaseInfo.label)}</a>` : escapeHtml(releaseInfo.label)}${release.tags ? ` (tags: <code>${escapeHtml(release.tags)}</code>)` : ''}</dd>
        </div>
        <div class="meta-row">
          <dt class="meta-label">AppImage Origin</dt>
          <dd class="meta-val">${app.origin?.type === 'upstream' ? (app.origin.evidence?.url ? `<a href="${escapeHtml(app.origin.evidence.url)}" target="_blank" rel="noopener noreferrer" style="color:var(--green-deep); text-decoration:underline;">upstream (${escapeHtml(app.origin.evidence.method)})</a>` : 'upstream') : escapeHtml(app.origin?.type || 'third-party')}</dd>
        </div>
        ${app.submittedBy?.name ? `
          <div class="meta-row">
            <dt class="meta-label">Submitted By</dt>
            <dd class="meta-val">${app.submittedBy.url ? `<a href="${escapeHtml(app.submittedBy.url)}" target="_blank" rel="noopener noreferrer" style="color:var(--green-deep); text-decoration:underline;">${escapeHtml(app.submittedBy.name)}</a>` : escapeHtml(app.submittedBy.name)}</dd>
          </div>
        ` : ''}
        <div class="meta-row">
          <dt class="meta-label">Added Date</dt>
          <dd class="meta-val">${escapeHtml(app.addedAt || '2026-09-16')}</dd>
        </div>
        ${Array.isArray(meta.keywords) && meta.keywords.length > 0 ? `
          <div class="meta-row">
            <dt class="meta-label">Search Keywords</dt>
            <dd class="meta-val" style="display: flex; flex-wrap: wrap; gap: 0.3rem;">
              ${meta.keywords.map((kw) => `<span class="chip" style="font-size: 0.72rem; padding: 0.15rem 0.45rem; background: var(--surface-inset);">${escapeHtml(kw)}</span>`).join('')}
            </dd>
          </div>
        ` : ''}
      `;
    }
  
    // 7. Sandbox Security Profile
    if (appPageSandboxList) {
      const perms = formatSandboxPermissions(sandbox);
  
      appPageSandboxList.innerHTML = perms
        .map(
          (p) => `
        <div class="sandbox-perm-row">
          <span class="sandbox-perm-name">${escapeHtml(p.label)}</span>
          <span class="sandbox-perm-value ${p.active ? 'active' : ''}">${escapeHtml(p.value)}</span>
        </div>
      `
        )
        .join('');
    }
  
    // 8. Wire action buttons for this app
    if (btnAppPageShare) {
      btnAppPageShare.onclick = () => {
        const shareUrl = new URL(window.location.href);
        shareUrl.searchParams.set('app', slug);
        shareUrl.searchParams.delete('tab');
        shareUrl.hash = '';
        copyTextToClipboard(shareUrl.toString());
        showToast(`Copied share link for ${appName} to clipboard`, 'success');
      };
    }
  
    if (btnAppPageCopyJson) {
      btnAppPageCopyJson.onclick = () => {
        copyTextToClipboard(jsonStr);
        showToast(`Copied ${appName} manifest JSON to clipboard`, 'success');
      };
    }
  
    if (btnAppPageCopyJsonSnippet) {
      btnAppPageCopyJsonSnippet.onclick = () => {
        copyTextToClipboard(jsonStr);
        showToast(`Copied ${appName} manifest JSON to clipboard`, 'success');
      };
    }
  }
  
  function initAppDetailPage() {
    if (btnAppPageBack) {
      btnAppPageBack.addEventListener('click', () => {
        navigateToCatalog(true);
      });
    }
  
    if (appPageCategory) {
      appPageCategory.addEventListener('click', () => {
        const cat = appPageCategory.innerText.trim();
        if (cat && cat !== 'Utility') {
          const catalogCategoryFilterEl = document.getElementById('catalogCategoryFilter');
          if (catalogCategoryFilterEl) {
            catalogCategoryFilterEl.value = cat;
            renderCatalogGrid();
          }
        }
        navigateToCatalog(true);
      });
    }
  }
  

  // --- catalog.js ---
  // Catalog Explorer View & Search Filtering
  
  const catalogSearchEl = document.getElementById('catalogSearch');
  const catalogCategoryFilterEl = document.getElementById('catalogCategoryFilter');
  const catalogSortFilterEl = document.getElementById('catalogSortFilter');
  const catalogSearchClearEl = document.getElementById('catalogSearchClear');
  const catalogGridEl = document.getElementById('catalogGrid');
  const catalogResultsCountEl = document.getElementById('catalogResultsCount');
  
  function getItemCategories(item) {
    const cats = item.appstream?.metadata?.categories;
    return Array.isArray(cats) && cats.length > 0 ? cats : ['Utility'];
  }
  
  function populateCategoryFilter() {
    if (!catalogCategoryFilterEl) return;
    const counts = {};
    catalogList.forEach((item) => {
      new Set(getItemCategories(item)).forEach((cat) => {
        counts[cat] = (counts[cat] || 0) + 1;
      });
    });
  
    const currentVal = catalogCategoryFilterEl.value;
    catalogCategoryFilterEl.innerHTML = '<option value="all">All Categories</option>';
    const sortedCats = Object.keys(counts).sort();
    sortedCats.forEach((cat) => {
      const opt = document.createElement('option');
      opt.value = cat;
      opt.innerText = `${cat} (${counts[cat]})`;
      catalogCategoryFilterEl.appendChild(opt);
    });
    if (counts[currentVal]) {
      catalogCategoryFilterEl.value = currentVal;
    }
  }
  
  function renderCatalogGrid() {
    if (!catalogGridEl || !catalogResultsCountEl) return;
    const query = (catalogSearchEl?.value || '').toLowerCase().trim();
    const catFilter = catalogCategoryFilterEl?.value || 'all';
    const sortVal = catalogSortFilterEl?.value || 'name-asc';
  
    let filtered = catalogList.filter((item) => {
      const meta = item.appstream?.metadata || {};
      const itemCats = getItemCategories(item);
      const name = (meta.name || '').toLowerCase();
      const slug = item.slug.toLowerCase();
      const id = (meta.id || item.appstream?.id || '').toLowerCase();
      const summary = (meta.summary || '').toLowerCase();
      const keywords = (meta.keywords || []).map((k) => k.toLowerCase()).join(' ');
      const categories = itemCats.map((c) => c.toLowerCase()).join(' ');
  
      const matchesSearch =
        !query ||
        name.includes(query) ||
        slug.includes(query) ||
        id.includes(query) ||
        summary.includes(query) ||
        keywords.includes(query) ||
        categories.includes(query);
  
      const matchesCategory =
        catFilter === 'all' ||
        itemCats.includes(catFilter);
  
      return matchesSearch && matchesCategory;
    });
  
    // Sorting
    filtered.sort((a, b) => {
      const nameA = (a.appstream?.metadata?.name || a.slug).toLowerCase();
      const nameB = (b.appstream?.metadata?.name || b.slug).toLowerCase();
      if (sortVal === 'name-asc') return nameA.localeCompare(nameB);
      if (sortVal === 'name-desc') return nameB.localeCompare(nameA);
      if (sortVal === 'category') {
        const catA = (a.appstream?.metadata?.categories?.[0] || '').toLowerCase();
        const catB = (b.appstream?.metadata?.categories?.[0] || '').toLowerCase();
        return catA.localeCompare(catB) || nameA.localeCompare(nameB);
      }
      return 0;
    });
  
    catalogResultsCountEl.innerText = `Showing ${filtered.length} of ${catalogList.length} applications`;
    if (catalogSearchClearEl) {
      catalogSearchClearEl.style.display = query ? 'flex' : 'none';
    }
  
    catalogGridEl.innerHTML = '';
  
    if (filtered.length === 0) {
      catalogResultsCountEl.innerText = 'No applications found matching your criteria';
      catalogGridEl.innerHTML = `
        <div class="empty-state" role="status">
          <p class="empty-state-title">No applications found matching your criteria</p>
          <p class="empty-state-desc">Try clearing the search query or selecting "All Categories"</p>
        </div>
      `;
      return;
    }
  
    filtered.forEach((item) => {
      const meta = item.appstream?.metadata || {};
      const isFlathub = item.appstream?.type === 'flathub';
      const appId = meta.id || item.appstream?.id || item.slug;
      const release = item.releaseSource || {};
      const sandbox = item.sandbox || {};
      const mainCategory = meta.categories?.[0] || (isFlathub ? 'Flathub' : 'Utility');
      const license = meta.projectLicense || (isFlathub ? 'Flathub' : 'Unknown');
      const summaryText = meta.summary || (isFlathub ? 'Metadata fetched from Flathub AppStream.' : 'No summary available.');
      const iconSrc = getPrimaryIconUrl(item.slug);
  
      const card = document.createElement('article');
      card.className = 'app-card';
      card.setAttribute('role', 'article');
      card.setAttribute('tabindex', '0');
      card.setAttribute('aria-labelledby', `card-title-${item.slug}`);
      card.dataset.slug = item.slug;
  
      card.innerHTML = `
        <div class="app-card-head">
          <img class="app-card-icon" src="${escapeHtml(iconSrc)}" alt="${escapeHtml(meta.name || item.slug)}" width="48" height="48" loading="lazy" onerror="handleIconError(this, '${escapeHtml(item.slug)}', '${escapeAttr(meta.name || item.slug)}', '${escapeAttr(mainCategory)}')">
          <div class="app-card-info">
            <a class="app-card-title-link" href="?app=${encodeURIComponent(item.slug)}" title="View ${escapeAttr(meta.name || item.slug)} details">
              <div class="app-card-title" id="card-title-${escapeAttr(item.slug)}">${escapeHtml(meta.name || item.slug)}</div>
            </a>
            <div class="app-card-id">${escapeHtml(appId)}</div>
          </div>
        </div>
  
        <div class="app-card-summary">${escapeHtml(summaryText)}</div>
  
        <div class="app-card-chips">
          <span class="chip chip-category">${escapeHtml(mainCategory)}</span>
          <span class="chip chip-license">${escapeHtml(license)}</span>
          ${sandbox.devices?.includes('gpu') ? '<span class="chip">GPU</span>' : ''}
          ${sandbox.display ? `<span class="chip">${escapeHtml(sandbox.display)}</span>` : ''}
        </div>
  
        <div class="app-card-footer">
          <span class="card-footer-badge">AppImage</span>
          <div class="card-actions-quick">
            <a href="?app=${encodeURIComponent(item.slug)}" class="btn btn-xs btn-outline btn-card-inspect" title="View details">${ICONS.eye} View</a>
            <button class="btn btn-xs btn-outline btn-card-copy" title="Copy JSON">${ICONS.copy}</button>
          </div>
        </div>
      `;
  
      const inspectBtn = card.querySelector('.btn-card-inspect');
      inspectBtn.addEventListener('click', (e) => {
        if (e.ctrlKey || e.metaKey || e.shiftKey || e.button !== 0) return;
        e.preventDefault();
        e.stopPropagation();
        navigateToApp(item.slug, true);
      });
  
      const titleLink = card.querySelector('.app-card-title-link');
      if (titleLink) {
        titleLink.addEventListener('click', (e) => {
          if (e.ctrlKey || e.metaKey || e.shiftKey || e.button !== 0) return;
          e.preventDefault();
          e.stopPropagation();
          navigateToApp(item.slug, true);
        });
      }
  
      card.querySelector('.btn-card-copy').addEventListener('click', (e) => {
        e.stopPropagation();
        copyTextToClipboard(JSON.stringify(item, null, 2));
        showToast(`Copied ${meta.name || item.slug} manifest to clipboard`, 'success');
      });
  
      card.addEventListener('keydown', (e) => {
        if ((e.key === 'Enter' || e.key === ' ') && e.target === card) {
          e.preventDefault();
          navigateToApp(item.slug, true);
        }
      });
  
      card.addEventListener('click', (e) => {
        if (e.target.closest('button') || e.target.closest('a')) return;
        navigateToApp(item.slug, true);
      });
  
      catalogGridEl.appendChild(card);
    });
  }
  
  function initCatalog() {
    if (catalogSearchEl) catalogSearchEl.addEventListener('input', renderCatalogGrid);
    if (catalogCategoryFilterEl) catalogCategoryFilterEl.addEventListener('change', renderCatalogGrid);
    if (catalogSortFilterEl) catalogSortFilterEl.addEventListener('change', renderCatalogGrid);
    if (catalogSearchClearEl) {
      catalogSearchClearEl.addEventListener('click', () => {
        if (catalogSearchEl) {
          catalogSearchEl.value = '';
          renderCatalogGrid();
        }
      });
    }
  
    // Global search shortcut (press "/" to search catalog)
    window.addEventListener('keydown', (e) => {
      if (e.key === '/' && document.activeElement.tagName !== 'INPUT' && document.activeElement.tagName !== 'TEXTAREA') {
        e.preventDefault();
        switchTab('catalog');
        if (catalogSearchEl) catalogSearchEl.focus();
      }
    });
  }
  

  // --- backlog.js ---
  // Backlog Queue View
  
  const backlogSearchEl = document.getElementById('backlogSearch');
  const backlogTableBodyEl = document.getElementById('backlogTableBody');
  const backlogResultsCountEl = document.getElementById('backlogResultsCount');
  
  function renderBacklogTable() {
    if (!backlogTableBodyEl) return;
    const query = (backlogSearchEl?.value || '').toLowerCase().trim();
    const pendingList = statusData.pending || [];
  
    const filtered = pendingList.filter((item) => {
      return (
        !query ||
        item.name.toLowerCase().includes(query) ||
        item.slug.toLowerCase().includes(query) ||
        item.repo.toLowerCase().includes(query)
      );
    });
  
    if (backlogResultsCountEl) {
      backlogResultsCountEl.innerText = filtered.length === 0
        ? 'No pending applications match your search query'
        : `Showing ${filtered.length} of ${pendingList.length} pending applications`;
    }
  
    backlogTableBodyEl.innerHTML = '';
  
    if (filtered.length === 0) {
      backlogTableBodyEl.innerHTML = `
        <tr role="status">
          <td colspan="3" style="text-align: center; padding: 2.5rem; color: var(--text-dim);">
            No pending applications match your search query.
          </td>
        </tr>
      `;
      return;
    }
  
    filtered.forEach((item) => {
      const tr = document.createElement('tr');
      tr.innerHTML = `
        <td><strong>${escapeHtml(item.name)}</strong></td>
        <td><span class="slug-code">${escapeHtml(item.slug)}</span></td>
        <td><a href="https://github.com/${escapeHtml(item.repo)}" target="_blank" class="link-btn">${escapeHtml(item.repo)}</a></td>
      `;
  
      backlogTableBodyEl.appendChild(tr);
    });
  }
  
  function initBacklog() {
    if (backlogSearchEl) {
      backlogSearchEl.addEventListener('input', renderBacklogTable);
    }
  }
  

  // --- validator.js ---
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
  

  // --- init.js ---
  // Application Bootstrap & Data Loading Orchestration
  
  const metricTargetEl = document.getElementById('metricTarget');
  const metricCompletedEl = document.getElementById('metricCompleted');
  const metricPendingEl = document.getElementById('metricPending');
  const metricFlathubEl = document.getElementById('metricFlathub');
  const metricProgressBar = document.getElementById('metricProgressBar');
  const metricProgressText = document.getElementById('metricProgressText');
  const catalogCountBadge = document.getElementById('catalogCountBadge');
  const backlogCountBadge = document.getElementById('backlogCountBadge');
  
  function updateMetricsUI() {
    const totalTarget = statusData.targetCount || (catalogList.length + (statusData.pending ? statusData.pending.length : 34));
    const completedCount = catalogList.length || statusData.completedCount || 147;
    const pendingCount = statusData.pending ? statusData.pending.length : (statusData.pendingCount || 34);
    const flathubCount = statusData.flathubCoveredCount || 264;
    const percent = Math.round((completedCount / totalTarget) * 100) || 81;
  
    if (metricTargetEl) metricTargetEl.innerText = totalTarget;
    if (metricCompletedEl) metricCompletedEl.innerText = completedCount;
    if (metricPendingEl) metricPendingEl.innerText = pendingCount;
    if (metricFlathubEl) metricFlathubEl.innerText = flathubCount;
    if (metricProgressBar) metricProgressBar.style.width = `${percent}%`;
    if (metricProgressText) metricProgressText.innerText = `${percent}%`;
  
    if (catalogCountBadge) catalogCountBadge.innerText = completedCount;
    if (backlogCountBadge) backlogCountBadge.innerText = pendingCount;
  }
  
  function refreshAllViews() {
    const repoGithubLink = document.getElementById('repoGithubLink');
    if (repoGithubLink) {
      repoGithubLink.href = `https://github.com/${getCurrentRepo()}`;
    }
    updateMetricsUI();
    populateCategoryFilter();
    renderCatalogGrid();
    renderBacklogTable();
  
    handleRouting(true);
  }
  
  async function loadData() {
    // 1. Check synchronous offline bundle first (instant execution, zero network wait)
    if (window.__ANYLINUX_CATALOG__ && window.__ANYLINUX_CATALOG__.apps) {
      catalogData = window.__ANYLINUX_CATALOG__.apps;
      catalogList = Object.entries(catalogData).map(([slug, app]) => ({ slug, ...app }));
    }
  
    if (window.__ANYLINUX_STATUS__ && Array.isArray(window.__ANYLINUX_STATUS__.pending)) {
      statusData = window.__ANYLINUX_STATUS__;
    }
  
    // Refresh UI immediately from bundle
    if (catalogList.length > 0) {
      refreshAllViews();
    }
  
    // 2. Asynchronous fetch if running on HTTP / HTTPS to catch any live updates
    if (window.location.protocol.startsWith('http')) {
      const catalogUrls = ['catalog.json', '../dist/catalog.json'];
      for (const url of catalogUrls) {
        try {
          const res = await fetch(url);
          if (res.ok) {
            const json = await res.json();
            if (json.apps && Object.keys(json.apps).length > 0) {
              catalogData = json.apps;
              catalogList = Object.entries(catalogData).map(([slug, app]) => ({ slug, ...app }));
              break;
            }
          }
        } catch {}
      }
  
      const statusUrls = ['status.json', '../status.json'];
      for (const url of statusUrls) {
        try {
          const res = await fetch(url);
          if (res.ok) {
            statusData = await res.json();
            break;
          }
        } catch {}
      }
  
      refreshAllViews();
    }
  }
  
  // Bootstrap all submodules
  initTheme();
  initTabs();
  initRouter();
  initModal();
  initLightbox();
  initAppDetailPage();
  initCatalog();
  initBacklog();
  initValidator();
  
  handleRouting(true);
  loadData();
  
  
})();
