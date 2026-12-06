import './styles/monograph.css';
import { registerHearthkeeper } from '../adapters/hearthkeeper';
import { encodeSimSpecHash } from '../embed/store';
import { COMPILED_CHAPTERS } from '../generated/chapters-html';
import {
  chapterMastheadSvg,
  fluxDividerSvg,
  frontispieceEmblemSvg,
} from './ornaments';
import {
  initThemePreferences,
  mountThemeControls,
  setFontPreset,
  setTheme,
  type ThemeControlsHandle,
} from './theme-controls';

const EXTRA_CHAPTER_STYLES = `
.control-deck,
.action-deck {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.65rem 0.9rem;
  margin: 1.25rem 0;
  padding: 0.85rem 1rem;
  background: var(--hk-surface);
  border: 1px solid var(--hk-rule);
  border-radius: var(--hk-radius, 3px);
  min-width: 0;
  max-width: 100%;
}
.control-deck > *,
.action-deck > * {
  min-width: 0;
  max-width: 100%;
}
.control-deck-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(230px, 100%), 1fr));
  align-items: start;
  gap: 0.85rem 1.15rem;
}
.control-group {
  display: flex;
  flex-direction: column;
  gap: 0.45rem;
  min-width: 0;
  max-width: 100%;
}
.action-deck-label {
  font-family: var(--hk-font-mono);
  font-size: 0.68rem;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: var(--hk-ink-muted);
  margin-right: 0.25rem;
}
.sim-action-link {
  display: inline-flex;
  align-items: center;
  gap: 0.35rem;
  padding: 0.45rem 0.85rem;
  border: 1px solid var(--hk-rule-strong);
  border-radius: var(--hk-radius, 3px);
  background: var(--hk-surface-elevated, var(--hk-surface));
  color: var(--hk-ink);
  font-family: var(--hk-font-mono);
  font-size: 0.72rem;
  letter-spacing: 0.05em;
  text-transform: uppercase;
  text-decoration: none;
  transition: border-color 140ms ease, color 140ms ease, background-color 140ms ease;
}
.sim-action-link:hover {
  border-color: var(--hk-ochre);
  color: var(--hk-ochre);
  background: var(--hk-ochre-soft);
}
.embed-generator {
  margin: 1.5rem 0 2rem;
  padding: 1.1rem 1.2rem;
  background: var(--hk-surface);
  border: 1px solid var(--hk-rule-strong);
  outline: 1px solid var(--hk-rule-subtle);
  outline-offset: -5px;
  border-radius: var(--hk-radius, 3px);
  display: flex;
  flex-direction: column;
  gap: 1rem;
  min-width: 0;
  max-width: 100%;
}
.embed-gen-controls {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 0.75rem 0.9rem;
}
@media (max-width: 520px) {
  .embed-gen-controls {
    grid-template-columns: 1fr;
  }
}
.embed-field {
  display: flex;
  flex-direction: column;
  gap: 0.28rem;
  min-width: 0;
}
.embed-field span {
  font-family: var(--hk-font-mono);
  font-size: 0.64rem;
  letter-spacing: 0.09em;
  text-transform: uppercase;
  color: var(--hk-ink-muted);
}
.embed-field select,
.embed-field input {
  font-family: var(--hk-font-mono);
  font-size: 0.78rem;
  padding: 0.42rem 0.55rem;
  border: 1px solid var(--hk-rule);
  border-radius: var(--hk-radius, 3px);
  background: var(--hk-bg);
  color: var(--hk-ink);
  width: 100%;
  min-width: 0;
}
.embed-gen-snippets {
  display: grid;
  grid-template-columns: 1fr;
  gap: 0.8rem;
}
.embed-snippet-block,
.embed-gen-preview {
  display: flex;
  flex-direction: column;
  gap: 0.4rem;
}
.embed-snippet-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.6rem;
  flex-wrap: wrap;
}
.embed-snippet-head span {
  font-family: var(--hk-font-mono);
  font-size: 0.66rem;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: var(--hk-ink-muted);
}
.embed-snippet-block pre {
  margin: 0;
  padding: 0.72rem 0.85rem;
  background: var(--hk-bg);
  border: 1px solid var(--hk-rule);
  border-radius: var(--hk-radius, 3px);
  overflow-x: auto;
  font-family: var(--hk-font-mono);
  font-size: 0.72rem;
  line-height: 1.5;
  color: var(--hk-ink);
  white-space: pre-wrap;
  word-break: break-all;
}
.embed-snippet-head button.sim-action {
  cursor: pointer;
  font-family: var(--hk-font-mono);
  font-size: 0.68rem;
  letter-spacing: 0.06em;
  text-transform: uppercase;
  padding: 0.3rem 0.65rem;
  border: 1px solid var(--hk-rule-strong);
  border-radius: var(--hk-radius, 3px);
  background: var(--hk-surface-elevated, var(--hk-bg));
  color: var(--hk-ink);
}
.embed-snippet-head button.sim-action:hover {
  border-color: var(--hk-ochre);
  color: var(--hk-ochre);
}
#eg-preview-host {
  min-width: 0;
}
`;

function injectChapterExtraStyles(): void {
  if (document.getElementById('hk-chapter-extra-styles')) return;
  const style = document.createElement('style');
  style.id = 'hk-chapter-extra-styles';
  style.textContent = EXTRA_CHAPTER_STYLES;
  document.head.appendChild(style);
}

function escapeHtml(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function hydrateDividers(html: string): string {
  const labels = [
    '1.2m · 2.0m · 2.8m',
    'q ∝ 1/d² · radiant flux',
    '06:00 day · 18:00 hearth',
    'M = 0.20 dry · 0.50 rain',
  ];
  let idx = 0;
  return html.replace(
    /<div class="flux-divider" data-flux-divider="true" aria-hidden="true"><\/div>/g,
    () => `<div class="flux-divider" aria-hidden="true">${fluxDividerSvg(labels[idx++ % labels.length])}</div>`,
  );
}

function renderMonograph(rootEl: HTMLElement, railEl: HTMLElement): void {
  // Stratigraphic left-edge rail
  railEl.innerHTML = COMPILED_CHAPTERS.map(
    (ch, idx) => `
      <a href="#chapter-${ch.id}" class="rail-item${idx === 0 ? ' is-active' : ''}" data-chapter-id="${ch.id}">
        <span class="rail-roman">${ch.roman}</span>
        <span class="rail-title">${escapeHtml(ch.title)}</span>
      </a>
    `,
  ).join('');

  // Cover frontispiece
  const tocItems = COMPILED_CHAPTERS.map(
    (ch) => `
      <a class="cover-toc-item" href="#chapter-${ch.id}">
        <span class="cover-toc-num">CAP. ${ch.roman}</span>
        <span>${escapeHtml(ch.title)}</span>
      </a>
    `,
  ).join('');

  const coverHtml = `
    <header class="monograph-cover">
      <p class="cover-kicker">Hearthkeeper v2 · Interactive Scientific Monograph</p>
      <div class="cover-emblem" aria-hidden="true">${frontispieceEmblemSvg()}</div>
      <h1 class="cover-title">The Campfire Trap</h1>
      <p class="cover-subtitle">
        Early human fire-keeping as a threshold public good: radiant thermodynamics, diurnal talk,
        emergent dark-camp hysteresis, and the ecological limits of institutions.
      </p>
      <div class="cover-provenance-strip">
        <span>3,030 Verified Runs (X1–X8)</span>
        <span>·</span>
        <span>30 Seeds × 730 Days</span>
        <span>·</span>
        <span>Wood Error &lt; 8.92e-8 kg</span>
        <span>·</span>
        <span>100% Offline &amp; Replayable</span>
      </div>
      <nav class="cover-toc" aria-label="Monograph chapters">
        ${tocItems}
      </nav>
    </header>
  `;

  // Six compiled chapters
  const chaptersHtml = COMPILED_CHAPTERS.map((ch, idx) => {
    const prev = idx > 0 ? COMPILED_CHAPTERS[idx - 1] : null;
    const next = idx + 1 < COMPILED_CHAPTERS.length ? COMPILED_CHAPTERS[idx + 1] : null;

    const prevLink = prev
      ? `<a href="#chapter-${prev.id}">← Cap. ${prev.roman}: ${escapeHtml(prev.title)}</a>`
      : `<span>Top of Monograph</span>`;
    const nextLink = next
      ? `<a href="#chapter-${next.id}">Cap. ${next.roman}: ${escapeHtml(next.title)} →</a>`
      : `<a href="./index.html">Launch Full Sandbox →</a>`;

    return `
      <article
        class="chapter"
        id="chapter-${ch.id}"
        data-chapter-num="${ch.num}"
        data-chapter-roman="${ch.roman}"
        data-chapter-title="${escapeHtml(ch.title)}"
      >
        <header class="chapter-header">
          <div class="chapter-numeral-row">
            <span class="chapter-numeral">Caput ${ch.roman} · ${escapeHtml(ch.kicker.replace(/^Caput [IVX]+\s*·\s*/i, ''))}</span>
            <span class="chapter-tag">${escapeHtml(ch.site)}</span>
          </div>
          <div class="chapter-masthead">${chapterMastheadSvg(ch.num)}</div>
          <h2 class="chapter-title">${escapeHtml(ch.title)}</h2>
          <p class="chapter-epigraph">${escapeHtml(ch.subtitle)}</p>
        </header>
        <div class="chapter-body">
          ${hydrateDividers(ch.bodyHtml)}
        </div>
        <nav class="chapter-footer-nav" aria-label="Chapter ${ch.roman} navigation">
          ${prevLink}
          ${nextLink}
        </nav>
      </article>
    `;
  }).join('\n');

  const colophonHtml = `
    <footer class="monograph-colophon">
      <p>
        <strong>Colophon &amp; Provenance.</strong> Hearthkeeper v2 is a deterministic, zero-dependency
        agent-based testbed. All 30-seed statistics in this monograph are compiled directly from
        <code>results/x1.csv</code>–<code>x8.csv</code> (3,030 runs × 730 days; max wood conservation drift
        <code>8.92e-8 kg</code>; baked-in bonding toggle <code>M9</code> OFF). Every live simulation plate
        runs client-side in your browser and exports bit-identical CLI replay specs.
      </p>
      <p>
        Explore further: <a href="./index.html">Full Sandbox</a> ·
        <a href="./report.html">30-Seed Experiment Report</a> ·
        <a href="./embed.html?scenario=criticism-firelit&amp;view=camp&amp;seed=1">Standalone Iframe Embed</a>.
      </p>
    </footer>
  `;

  rootEl.innerHTML = `${coverHtml}\n${chaptersHtml}\n${colophonHtml}`;
}

function wireScrollSpy(railEl: HTMLElement, controls: ThemeControlsHandle): void {
  const articles = Array.from(document.querySelectorAll<HTMLElement>('article.chapter'));
  const railLinks = new Map<string, HTMLAnchorElement>();
  for (const a of railEl.querySelectorAll<HTMLAnchorElement>('.rail-item')) {
    if (a.dataset.chapterId) railLinks.set(a.dataset.chapterId, a);
  }

  const setActive = (article: HTMLElement): void => {
    const id = article.id.replace(/^chapter-/, '');
    for (const [key, link] of railLinks) {
      link.classList.toggle('is-active', key === id);
    }
    const roman = article.dataset.chapterRoman ?? 'I';
    const title = article.dataset.chapterTitle ?? '';
    controls.setActiveChapter(roman, title);
  };

  if (articles.length > 0) setActive(articles[0]);

  if ('IntersectionObserver' in window) {
    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((e) => e.isIntersecting)
          .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
        if (visible.length > 0) {
          setActive(visible[0].target as HTMLElement);
        }
      },
      { rootMargin: '-18% 0px -65% 0px', threshold: 0 },
    );
    for (const art of articles) observer.observe(art);
  }
}

function wireEmbedGenerator(): void {
  const root = document.getElementById('embed-generator');
  if (!root) return;

  const selScenario = document.getElementById('eg-scenario') as HTMLSelectElement | null;
  const selView = document.getElementById('eg-view') as HTMLSelectElement | null;
  const inpSeed = document.getElementById('eg-seed') as HTMLInputElement | null;
  const selAllow = document.getElementById('eg-allow') as HTMLSelectElement | null;
  const codeScript = document.getElementById('eg-code-script');
  const codeIframe = document.getElementById('eg-code-iframe');
  const openEmbed = document.getElementById('eg-open-embed') as HTMLAnchorElement | null;
  const previewHost = document.getElementById('eg-preview-host');
  const copyScriptBtn = document.getElementById('eg-copy-script') as HTMLButtonElement | null;
  const copyIframeBtn = document.getElementById('eg-copy-iframe') as HTMLButtonElement | null;

  if (!selScenario || !selView || !inpSeed || !selAllow || !codeScript || !codeIframe || !previewHost) return;

  const update = (): void => {
    const scenario = selScenario.value || 'criticism-firelit';
    const view = selView.value === 'territory' ? 'territory' : 'camp';
    const seed = Math.max(1, Math.min(999999, Math.floor(Number(inpSeed.value) || 1)));
    const allow = selAllow.value.trim();

    const allowAttr = allow ? ` allow="${allow}"` : '';
    const scriptSnippet =
      `<script src="hearthkeeper-embed.js"></script>\n` +
      `<sim-card model="hearthkeeper" scenario="${scenario}" view="${view}" seed="${seed}"${allowAttr}></sim-card>`;

    const allowList = allow ? allow.split(',').map((s) => s.trim()).filter(Boolean) : [];
    const hash = encodeSimSpecHash({
      model: 'hearthkeeper',
      version: 2,
      scenario,
      config: {},
      seed,
      shocks: [],
      ...(allowList.length > 0 ? { constraints: { allow: allowList } } : {}),
    });
    const embedHref = `embed.html?view=${view}${hash}`;
    const iframeSnippet =
      `<iframe src="${embedHref}" width="100%" height="560" style="border:0;border-radius:4px" loading="lazy"></iframe>`;

    codeScript.textContent = scriptSnippet;
    codeIframe.textContent = iframeSnippet;
    if (openEmbed) openEmbed.href = embedHref;

    // Mount live <sim-card> preview
    previewHost.innerHTML = `<sim-card model="hearthkeeper" scenario="${escapeHtml(scenario)}" view="${view}" seed="${seed}"${allowAttr} height="280"></sim-card>`;
  };

  const bindCopy = (btn: HTMLButtonElement | null, sourceEl: HTMLElement): void => {
    if (!btn) return;
    btn.addEventListener('click', () => {
      const txt = sourceEl.textContent ?? '';
      const orig = btn.textContent ?? 'Copy';
      const done = () => {
        btn.textContent = 'Copied!';
        window.setTimeout(() => {
          btn.textContent = orig;
        }, 1600);
      };
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(txt).then(done, done);
      } else {
        done();
      }
    });
  };

  selScenario.addEventListener('change', update);
  selView.addEventListener('change', update);
  inpSeed.addEventListener('change', update);
  selAllow.addEventListener('change', update);
  bindCopy(copyScriptBtn, codeScript);
  bindCopy(copyIframeBtn, codeIframe);

  update();
}

function bootMonograph(): void {
  injectChapterExtraStyles();
  initThemePreferences();
  registerHearthkeeper();

  const controlsMount = document.getElementById('theme-controls-mount');
  const railEl = document.getElementById('stratigraphic-rail');
  const rootEl = document.getElementById('monograph-root');
  if (!controlsMount || !railEl || !rootEl) return;

  const controlsHandle = mountThemeControls(controlsMount, {
    sandboxHref: './index.html',
    reportHref: './report.html',
    initialCrumb: 'Cap. I — The Campfire Trap',
  });

  renderMonograph(rootEl, railEl);
  wireScrollSpy(railEl, controlsHandle);
  wireEmbedGenerator();

  (window as unknown as Record<string, unknown>).__monograph = {
    setTheme,
    setFontPreset,
    openDrawer: () => controlsHandle.openDrawer(),
    closeDrawer: () => controlsHandle.closeDrawer(),
    chapters: COMPILED_CHAPTERS.map((c) => ({ num: c.num, roman: c.roman, id: c.id, title: c.title })),
  };
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', bootMonograph, { once: true });
} else {
  bootMonograph();
}
