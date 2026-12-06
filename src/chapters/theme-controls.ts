/**
 * Live Typography & Diurnal Theme Controller for the Hearthkeeper Monograph.
 *
 * Manages root `<html>` attributes (`data-theme`, `data-font-preset`,
 * `data-font-scale`, `data-sidenotes`), persists preferences safely in
 * `localStorage`, dispatches `hk:theme-change` events, and mounts the top
 * monograph chrome bar + floating Typography & Theme Specimen Drawer.
 */

export type MonographTheme = 'daylight' | 'firelight';
export type FontPreset = 'monograph' | 'letterpress' | 'clarendon' | 'archive';
export type FontScale = 'sm' | 'md' | 'lg';
export type SidenoteMode = 'margin' | 'inline';

export interface MonographPreferences {
  theme: MonographTheme;
  fontPreset: FontPreset;
  fontScale: FontScale;
  sidenotes: SidenoteMode;
}

export interface FontPresetSpec {
  readonly id: FontPreset;
  readonly key: 'A' | 'B' | 'C' | 'D';
  readonly name: string;
  readonly shortName: string;
  readonly subtitle: string;
  readonly displayFont: string;
  readonly bodyFont: string;
  readonly monoFont: string;
  readonly displayWeight: number;
  readonly glyph: string;
}

export interface ThemeControlsOptions {
  /** Relative or absolute link to the full Sandbox viewer. Default `'./index.html'`. */
  sandboxHref?: string;
  /** Relative or absolute link to the 30-Seed Experiment Report. Default `'./report.html'`. */
  reportHref?: string;
  /** Initial breadcrumb text shown in the top bar. Default `'Monograph'`. */
  initialCrumb?: string;
}

export interface ThemeControlsHandle {
  openDrawer(): void;
  closeDrawer(): void;
  toggleDrawer(): void;
  setActiveChapter(roman: string, title?: string): void;
  destroy(): void;
}

const STORAGE_KEY = 'hk.monograph.prefs.v1';

const DEFAULT_PREFS: MonographPreferences = {
  theme: 'daylight',
  fontPreset: 'monograph',
  fontScale: 'md',
  sidenotes: 'margin',
};

export const FONT_PRESETS: readonly FontPresetSpec[] = [
  {
    id: 'monograph',
    key: 'A',
    name: 'Incised Monograph',
    shortName: 'Monograph',
    subtitle: 'Cormorant Garamond · Newsreader · IBM Plex Mono',
    displayFont: "'Cormorant Garamond', Georgia, serif",
    bodyFont: "'Newsreader', Georgia, serif",
    monoFont: "'IBM Plex Mono', monospace",
    displayWeight: 600,
    glyph: 'Ag',
  },
  {
    id: 'letterpress',
    key: 'B',
    name: 'Woodcut & Letterpress',
    shortName: 'Letterpress',
    subtitle: 'Fraunces · Literata · JetBrains Mono',
    displayFont: "'Fraunces', Georgia, serif",
    bodyFont: "'Literata', Georgia, serif",
    monoFont: "'JetBrains Mono', monospace",
    displayWeight: 600,
    glyph: 'Ag',
  },
  {
    id: 'clarendon',
    key: 'C',
    name: 'Clarendon Field Survey',
    shortName: 'Clarendon',
    subtitle: 'Cinzel · Source Serif 4 · IBM Plex Mono',
    displayFont: "'Cinzel', Georgia, serif",
    bodyFont: "'Source Serif 4', Georgia, serif",
    monoFont: "'IBM Plex Mono', monospace",
    displayWeight: 700,
    glyph: 'IV',
  },
  {
    id: 'archive',
    key: 'D',
    name: 'Royal Society Archive',
    shortName: 'Archive',
    subtitle: 'IM Fell English · EB Garamond · IBM Plex Mono',
    displayFont: "'IM Fell English', Georgia, serif",
    bodyFont: "'EB Garamond', Georgia, serif",
    monoFont: "'IBM Plex Mono', monospace",
    displayWeight: 400,
    glyph: 'Ag',
  },
] as const;

let currentPrefs: MonographPreferences = { ...DEFAULT_PREFS };

function isTheme(v: unknown): v is MonographTheme {
  return v === 'daylight' || v === 'firelight';
}

function isFontPreset(v: unknown): v is FontPreset {
  return v === 'monograph' || v === 'letterpress' || v === 'clarendon' || v === 'archive';
}

function isFontScale(v: unknown): v is FontScale {
  return v === 'sm' || v === 'md' || v === 'lg';
}

function isSidenoteMode(v: unknown): v is SidenoteMode {
  return v === 'margin' || v === 'inline';
}

function loadStoredPrefs(): MonographPreferences {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return { ...DEFAULT_PREFS };
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    return {
      theme: isTheme(parsed.theme) ? parsed.theme : DEFAULT_PREFS.theme,
      fontPreset: isFontPreset(parsed.fontPreset) ? parsed.fontPreset : DEFAULT_PREFS.fontPreset,
      fontScale: isFontScale(parsed.fontScale) ? parsed.fontScale : DEFAULT_PREFS.fontScale,
      sidenotes: isSidenoteMode(parsed.sidenotes) ? parsed.sidenotes : DEFAULT_PREFS.sidenotes,
    };
  } catch {
    return { ...DEFAULT_PREFS };
  }
}

function savePrefs(prefs: MonographPreferences): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(prefs));
  } catch {
    // Ignore storage errors under strict file:// or private browsing modes.
  }
}

function applyPrefsToDocument(prefs: MonographPreferences, emitEvent: boolean): void {
  const root = document.documentElement;
  root.setAttribute('data-theme', prefs.theme);
  root.setAttribute('data-font-preset', prefs.fontPreset);
  root.setAttribute('data-font-scale', prefs.fontScale);
  root.setAttribute('data-sidenotes', prefs.sidenotes);

  if (emitEvent) {
    window.dispatchEvent(
      new CustomEvent<MonographPreferences>('hk:theme-change', {
        detail: { ...prefs },
      }),
    );
  }
}

/**
 * Hydrates root `<html>` theme/typography attributes from `localStorage`
 * (safe to call immediately on module load before mounting UI).
 */
export function initThemePreferences(): MonographPreferences {
  currentPrefs = loadStoredPrefs();
  applyPrefsToDocument(currentPrefs, false);
  return { ...currentPrefs };
}

export function getPreferences(): MonographPreferences {
  return { ...currentPrefs };
}

export function setTheme(theme: MonographTheme): void {
  if (!isTheme(theme)) return;
  currentPrefs = { ...currentPrefs, theme };
  savePrefs(currentPrefs);
  applyPrefsToDocument(currentPrefs, true);
}

export function setFontPreset(fontPreset: FontPreset): void {
  if (!isFontPreset(fontPreset)) return;
  currentPrefs = { ...currentPrefs, fontPreset };
  savePrefs(currentPrefs);
  applyPrefsToDocument(currentPrefs, true);
}

export function setFontScale(fontScale: FontScale): void {
  if (!isFontScale(fontScale)) return;
  currentPrefs = { ...currentPrefs, fontScale };
  savePrefs(currentPrefs);
  applyPrefsToDocument(currentPrefs, true);
}

export function setSidenoteMode(sidenotes: SidenoteMode): void {
  if (!isSidenoteMode(sidenotes)) return;
  currentPrefs = { ...currentPrefs, sidenotes };
  savePrefs(currentPrefs);
  applyPrefsToDocument(currentPrefs, true);
}

function escapeAttr(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function findPreset(id: FontPreset): FontPresetSpec {
  return FONT_PRESETS.find((p) => p.id === id) ?? FONT_PRESETS[0];
}

/**
 * Mounts the Monograph top chrome bar and floating Typography & Theme Specimen Drawer.
 */
export function mountThemeControls(
  mountEl: HTMLElement,
  options: ThemeControlsOptions = {},
): ThemeControlsHandle {
  const prefs = initThemePreferences();
  const sandboxHref = escapeAttr(options.sandboxHref ?? './index.html');
  const reportHref = escapeAttr(options.reportHref ?? './report.html');
  const initialCrumb = escapeAttr(options.initialCrumb ?? 'Monograph · I–VI');

  const presetCardsHtml = FONT_PRESETS.map(
    (p) => `
    <button
      type="button"
      class="hk-font-card"
      role="radio"
      aria-checked="false"
      data-font-choice="${p.id}"
    >
      <span
        class="hk-font-glyph"
        style="font-family: ${p.displayFont}; font-weight: ${p.displayWeight};"
        aria-hidden="true"
      >${p.glyph}</span>
      <span class="hk-font-meta">
        <span class="hk-font-name" style="font-family: ${p.bodyFont};">${p.name}</span>
        <span class="hk-font-stack">${p.subtitle}</span>
      </span>
      <span class="hk-font-key">${p.key}</span>
    </button>`,
  ).join('');

  mountEl.innerHTML = `
    <header class="hk-topbar" role="banner">
      <a class="hk-topbar-brand" href="#" data-hk-scroll-top aria-label="Hearthkeeper Monograph top">
        <svg class="hk-topbar-flame" viewBox="0 0 28 28" aria-hidden="true">
          <circle cx="14" cy="14" r="12.5" fill="none" stroke="currentColor" stroke-width="1.1" opacity="0.5" />
          <path d="M14 5.5c2.2 3.5 5.4 6 5.4 10.2a5.4 5.4 0 1 1-10.8 0c0-2.4 1.2-4.7 2.7-6.4.2 1.6 1 2.6 1.8 2.9-.6-2.2 0-4.4.9-6.7z" fill="currentColor" />
        </svg>
        <span class="hk-topbar-title">Hearthkeeper</span>
        <span class="hk-topbar-sep" aria-hidden="true">·</span>
        <span class="hk-topbar-crumb" data-hk-crumb>${initialCrumb}</span>
      </a>

      <div class="hk-topbar-actions">
        <button
          type="button"
          class="hk-chrome-btn hk-chrome-btn-theme"
          data-hk-toggle-theme
          title="Switch Daylight / Firelight diurnal theme"
          aria-label="Switch Daylight and Firelight theme"
        >
          <span class="hk-chrome-icon" data-hk-theme-icon aria-hidden="true">☀</span>
          <span data-hk-theme-label>Daylight</span>
        </button>

        <button
          type="button"
          class="hk-chrome-btn"
          data-hk-toggle-drawer
          aria-expanded="false"
          aria-controls="hk-specimen-drawer"
          title="Open Typography & Theme Specimen Drawer"
        >
          <span class="hk-chrome-aa" aria-hidden="true">Aa</span>
          <span class="hk-chrome-hide-sm" data-hk-preset-label>${findPreset(prefs.fontPreset).shortName}</span>
        </button>

        <a class="hk-chrome-link hk-chrome-hide-sm" href="${reportHref}">Report</a>
        <a class="hk-chrome-link" href="${sandboxHref}">Sandbox →</a>
      </div>
    </header>
  `;

  // Create floating backdrop & specimen drawer directly in body so sticky z-index never traps it
  const backdrop = document.createElement('div');
  backdrop.className = 'hk-drawer-backdrop';
  backdrop.setAttribute('aria-hidden', 'true');

  const drawer = document.createElement('aside');
  drawer.id = 'hk-specimen-drawer';
  drawer.className = 'hk-specimen-drawer';
  drawer.setAttribute('role', 'dialog');
  drawer.setAttribute('aria-label', 'Typography and Theme Specimen Controls');
  drawer.setAttribute('aria-hidden', 'true');
  drawer.innerHTML = `
    <div class="hk-drawer-head">
      <h2 class="hk-drawer-title">Type &amp; Illumination</h2>
      <button type="button" class="hk-drawer-close" data-hk-close-drawer aria-label="Close specimen drawer">×</button>
    </div>

    <div class="hk-drawer-section">
      <div class="hk-drawer-label">
        <span>Diurnal Theme</span>
        <span>Wiessner Day / Night</span>
      </div>
      <div class="hk-seg-group" role="radiogroup" aria-label="Diurnal theme">
        <button type="button" class="hk-seg-option" role="radio" aria-checked="false" data-theme-choice="daylight">
          <span>☀ Daylight</span>
          <small>Limestone &amp; Ochre</small>
        </button>
        <button type="button" class="hk-seg-option" role="radio" aria-checked="false" data-theme-choice="firelight">
          <span>🔥 Firelight</span>
          <small>20:00 Hearth · Basalt</small>
        </button>
      </div>
    </div>

    <div class="hk-drawer-section">
      <div class="hk-drawer-label">
        <span>Typography Specimen</span>
        <span>Self-Hosted OFL</span>
      </div>
      <div class="hk-font-grid" role="radiogroup" aria-label="Font preset">
        ${presetCardsHtml}
      </div>
    </div>

    <div class="hk-drawer-section">
      <div class="hk-drawer-label">
        <span>Reading Scale</span>
        <span>66ch Measure</span>
      </div>
      <div class="hk-seg-group hk-seg-3" role="radiogroup" aria-label="Reading text scale">
        <button type="button" class="hk-seg-option" role="radio" aria-checked="false" data-scale-choice="sm">
          <span>Small</span>
          <small>Compact</small>
        </button>
        <button type="button" class="hk-seg-option" role="radio" aria-checked="false" data-scale-choice="md">
          <span>Medium</span>
          <small>Default</small>
        </button>
        <button type="button" class="hk-seg-option" role="radio" aria-checked="false" data-scale-choice="lg">
          <span>Large</span>
          <small>Generous</small>
        </button>
      </div>
    </div>

    <div class="hk-drawer-section">
      <div class="hk-drawer-label">
        <span>Marginalia Apparatus</span>
        <span>≥ 1180px Desktop</span>
      </div>
      <div class="hk-seg-group" role="radiogroup" aria-label="Sidenotes layout">
        <button type="button" class="hk-seg-option" role="radio" aria-checked="false" data-sidenote-choice="margin">
          <span>Tufte Margin</span>
          <small>Right column</small>
        </button>
        <button type="button" class="hk-seg-option" role="radio" aria-checked="false" data-sidenote-choice="inline">
          <span>Inline Notes</span>
          <small>Tap to expand</small>
        </button>
      </div>
    </div>

    <div class="hk-drawer-section hk-drawer-links">
      <a class="hk-drawer-link" href="${sandboxHref}">Full Sandbox →</a>
      <a class="hk-drawer-link" href="${reportHref}">30-Seed Report →</a>
    </div>
  `;

  document.body.appendChild(backdrop);
  document.body.appendChild(drawer);

  const brandLink = mountEl.querySelector<HTMLAnchorElement>('[data-hk-scroll-top]');
  const btnTheme = mountEl.querySelector<HTMLButtonElement>('[data-hk-toggle-theme]');
  const themeIcon = mountEl.querySelector<HTMLElement>('[data-hk-theme-icon]');
  const themeLabel = mountEl.querySelector<HTMLElement>('[data-hk-theme-label]');
  const btnDrawer = mountEl.querySelector<HTMLButtonElement>('[data-hk-toggle-drawer]');
  const presetLabel = mountEl.querySelector<HTMLElement>('[data-hk-preset-label]');
  const crumbEl = mountEl.querySelector<HTMLElement>('[data-hk-crumb]');
  const btnClose = drawer.querySelector<HTMLButtonElement>('[data-hk-close-drawer]');

  let isOpen = false;

  const syncUi = (p: MonographPreferences): void => {
    const isFire = p.theme === 'firelight';
    if (themeIcon) themeIcon.textContent = isFire ? '🔥' : '☀';
    if (themeLabel) themeLabel.textContent = isFire ? 'Firelight' : 'Daylight';
    if (presetLabel) presetLabel.textContent = findPreset(p.fontPreset).shortName;

    drawer.querySelectorAll<HTMLButtonElement>('[data-theme-choice]').forEach((el) => {
      const active = el.dataset.themeChoice === p.theme;
      el.classList.toggle('is-active', active);
      el.setAttribute('aria-checked', String(active));
    });

    drawer.querySelectorAll<HTMLButtonElement>('[data-font-choice]').forEach((el) => {
      const active = el.dataset.fontChoice === p.fontPreset;
      el.classList.toggle('is-active', active);
      el.setAttribute('aria-checked', String(active));
    });

    drawer.querySelectorAll<HTMLButtonElement>('[data-scale-choice]').forEach((el) => {
      const active = el.dataset.scaleChoice === p.fontScale;
      el.classList.toggle('is-active', active);
      el.setAttribute('aria-checked', String(active));
    });

    drawer.querySelectorAll<HTMLButtonElement>('[data-sidenote-choice]').forEach((el) => {
      const active = el.dataset.sidenoteChoice === p.sidenotes;
      el.classList.toggle('is-active', active);
      el.setAttribute('aria-checked', String(active));
    });
  };

  const openDrawer = (): void => {
    if (isOpen) return;
    isOpen = true;
    drawer.classList.add('is-open');
    backdrop.classList.add('is-open');
    drawer.setAttribute('aria-hidden', 'false');
    btnDrawer?.setAttribute('aria-expanded', 'true');
  };

  const closeDrawer = (): void => {
    if (!isOpen) return;
    isOpen = false;
    drawer.classList.remove('is-open');
    backdrop.classList.remove('is-open');
    drawer.setAttribute('aria-hidden', 'true');
    btnDrawer?.setAttribute('aria-expanded', 'false');
  };

  const toggleDrawer = (): void => {
    if (isOpen) closeDrawer();
    else openDrawer();
  };

  const onScrollTopClick = (e: MouseEvent): void => {
    e.preventDefault();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const onThemeToggleClick = (): void => {
    setTheme(currentPrefs.theme === 'daylight' ? 'firelight' : 'daylight');
  };

  const onDrawerClick = (e: MouseEvent): void => {
    const target = (e.target as HTMLElement | null)?.closest<HTMLButtonElement>('button');
    if (!target) return;

    if (target.dataset.themeChoice && isTheme(target.dataset.themeChoice)) {
      setTheme(target.dataset.themeChoice);
    } else if (target.dataset.fontChoice && isFontPreset(target.dataset.fontChoice)) {
      setFontPreset(target.dataset.fontChoice);
    } else if (target.dataset.scaleChoice && isFontScale(target.dataset.scaleChoice)) {
      setFontScale(target.dataset.scaleChoice);
    } else if (target.dataset.sidenoteChoice && isSidenoteMode(target.dataset.sidenoteChoice)) {
      setSidenoteMode(target.dataset.sidenoteChoice);
    }
  };

  const onKeyDown = (e: KeyboardEvent): void => {
    if (e.key === 'Escape' && isOpen) {
      closeDrawer();
      btnDrawer?.focus();
    }
  };

  const onThemeEvent = (e: Event): void => {
    const detail = (e as CustomEvent<MonographPreferences>).detail;
    syncUi(detail ?? currentPrefs);
  };

  brandLink?.addEventListener('click', onScrollTopClick);
  btnTheme?.addEventListener('click', onThemeToggleClick);
  btnDrawer?.addEventListener('click', toggleDrawer);
  btnClose?.addEventListener('click', closeDrawer);
  backdrop.addEventListener('click', closeDrawer);
  drawer.addEventListener('click', onDrawerClick);
  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('hk:theme-change', onThemeEvent);

  syncUi(prefs);

  return {
    openDrawer,
    closeDrawer,
    toggleDrawer,
    setActiveChapter(roman: string, title?: string): void {
      if (!crumbEl) return;
      crumbEl.textContent = title ? `Cap. ${roman} — ${title}` : `Cap. ${roman}`;
    },
    destroy(): void {
      brandLink?.removeEventListener('click', onScrollTopClick);
      btnTheme?.removeEventListener('click', onThemeToggleClick);
      btnDrawer?.removeEventListener('click', toggleDrawer);
      btnClose?.removeEventListener('click', closeDrawer);
      backdrop.removeEventListener('click', closeDrawer);
      drawer.removeEventListener('click', onDrawerClick);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('hk:theme-change', onThemeEvent);
      backdrop.remove();
      drawer.remove();
    },
  };
}
