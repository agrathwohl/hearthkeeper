import { injectBaseStyles } from './base-styles';
import {
  describeExpressionProgress,
  evaluateExpression,
  extractDayTarget,
  parseExpression,
  type ExprNode,
} from './expr';
import {
  buildSandboxUrl,
  decodeSimSpecHash,
  encodeSimSpecHash,
  formatCiRange,
  formatMetricValue,
  inferMetricFormat,
  lookupResult,
  parseAllowAttr,
  parseAutorunAttr,
  parseBoundsAttr,
  parseSpeedAttr,
  simStore,
  type PairedGroup,
  type SimInstance,
} from './store';
import type { EmbedTheme, MetricFormat, SimAction, SimConstraints, SimShock, SimSpec } from './types';

// ---------------------------------------------------------------------------
// Pure helpers (Node-safe)
// ---------------------------------------------------------------------------

export interface EmbedSnippets {
  scriptSnippet: string;
  iframeSnippet: string;
  hash: string;
  embedUrl: string;
  sandboxUrl: string;
}

export function buildEmbedSnippets(
  spec: SimSpec,
  opts?: {
    view?: string;
    height?: number;
    scriptSrc?: string;
    embedPage?: string;
    sandboxPage?: string;
  },
): EmbedSnippets {
  const view = opts?.view ?? 'camp';
  const height = opts?.height ?? 480;
  const scriptSrc = opts?.scriptSrc ?? './hearthkeeper-embed.js';
  const embedPage = opts?.embedPage ?? './embed.html';
  const sandboxPage = opts?.sandboxPage ?? './index.html';
  const hash = encodeSimSpecHash(spec);
  const embedUrl = `${embedPage}${hash}`;
  const sandboxUrl = `${sandboxPage}${hash}`;

  const attrs: string[] = [];
  if (spec.model && spec.model !== 'hearthkeeper') attrs.push(`model="${escapeAttr(spec.model)}"`);
  if (spec.scenario) attrs.push(`scenario="${escapeAttr(spec.scenario)}"`);
  attrs.push(`view="${escapeAttr(view)}"`);
  attrs.push(`seed="${Math.floor(spec.seed)}"`);
  if (spec.constraints?.allow && spec.constraints.allow.length > 0) {
    attrs.push(`allow="${escapeAttr(spec.constraints.allow.join(','))}"`);
  }
  if (spec.constraints?.bounds && Object.keys(spec.constraints.bounds).length > 0) {
    const bStr = Object.entries(spec.constraints.bounds)
      .map(([k, [lo, hi]]) => `${k}:${lo}..${hi}`)
      .join(',');
    attrs.push(`bounds="${escapeAttr(bStr)}"`);
  }
  if (spec.days && spec.days > 0) {
    attrs.push(`autorun="day:${Math.min(spec.days, spec.constraints?.maxDays ?? 730)}"`);
  }

  const scriptSnippet = `<script src="${escapeAttr(scriptSrc)}"></script>\n<sim-card ${attrs.join(' ')}></sim-card>`;
  const iframeSnippet = `<iframe src="${escapeAttr(embedUrl)}" width="100%" height="${height}" style="border:0;border-radius:4px;" loading="lazy" title="Hearthkeeper simulation"></iframe>`;

  return { scriptSnippet, iframeSnippet, hash, embedUrl, sandboxUrl };
}

function escapeAttr(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

export function detectCurrentTheme(hostEl?: Element | null): EmbedTheme {
  const hostAttr = hostEl?.getAttribute('theme') ?? hostEl?.getAttribute('data-theme');
  if (hostAttr === 'firelight' || hostAttr === 'dark') return 'firelight';
  if (hostAttr === 'daylight' || hostAttr === 'light') return 'daylight';
  if (typeof document !== 'undefined') {
    const rootTheme = document.documentElement.getAttribute('data-theme');
    if (rootTheme === 'firelight' || rootTheme === 'dark') return 'firelight';
  }
  return 'daylight';
}

async function copyText(text: string): Promise<boolean> {
  try {
    if (typeof navigator !== 'undefined' && navigator.clipboard && navigator.clipboard.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Fall through to execCommand fallback (e.g. file:// without clipboard permission)
  }
  try {
    if (typeof document === 'undefined') return false;
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');
    ta.style.position = 'fixed';
    ta.style.left = '-9999px';
    document.body.appendChild(ta);
    ta.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(ta);
    return ok;
  } catch {
    return false;
  }
}

function flashButtonLabel(btn: HTMLButtonElement, tempLabel: string, ms = 1400): void {
  const prev = btn.dataset.origLabel ?? btn.textContent ?? '';
  btn.dataset.origLabel = prev;
  btn.textContent = tempLabel;
  window.setTimeout(() => {
    btn.textContent = btn.dataset.origLabel ?? prev;
  }, ms);
}

// ---------------------------------------------------------------------------
// Shared theme observer (reacts to hk:theme-change AND html[data-theme])
// ---------------------------------------------------------------------------

type ThemeListener = (theme: EmbedTheme) => void;
const themeListeners = new Set<ThemeListener>();
let themeWatcherInstalled = false;

function subscribeTheme(fn: ThemeListener): () => void {
  if (!themeWatcherInstalled && typeof window !== 'undefined' && typeof document !== 'undefined') {
    themeWatcherInstalled = true;
    const broadcast = () => {
      const t = detectCurrentTheme();
      for (const cb of themeListeners) cb(t);
    };
    window.addEventListener('hk:theme-change', broadcast);
    if (typeof MutationObserver !== 'undefined') {
      const mo = new MutationObserver(broadcast);
      mo.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
    }
  }
  themeListeners.add(fn);
  return () => {
    themeListeners.delete(fn);
  };
}

function positionPopoverSafe(host: HTMLElement, pop: HTMLElement): void {
  pop.style.left = '0px';
  pop.style.right = 'auto';
  const rect = pop.getBoundingClientRect();
  const vw = window.innerWidth || 1024;
  if (rect.right > vw - 12) {
    const shift = rect.right - (vw - 12);
    pop.style.left = `${Math.max(-host.getBoundingClientRect().left + 12, -shift)}px`;
  }
  const after = pop.getBoundingClientRect();
  if (after.left < 12) {
    pop.style.left = `${12 - host.getBoundingClientRect().left}px`;
  }
}

function parseJsonAttr<T>(raw: string | null): T | null {
  if (!raw || !raw.trim()) return null;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

function parseScalarValue(raw: string | null): number | boolean | string | undefined {
  if (raw === null) return undefined;
  const s = raw.trim();
  if (s === 'true') return true;
  if (s === 'false') return false;
  if (s !== '' && Number.isFinite(Number(s))) return Number(s);
  return s;
}

// ---------------------------------------------------------------------------
// Custom Elements registration (browser-only, idempotent)
// ---------------------------------------------------------------------------

let componentsDefined = false;
let autoIdCounter = 0;

export function defineSimComponents(opts?: { injectStyles?: boolean }): void {
  if (typeof window === 'undefined' || typeof customElements === 'undefined' || typeof HTMLElement === 'undefined') {
    return;
  }
  if (opts?.injectStyles !== false) {
    injectBaseStyles();
  }
  if (componentsDefined) return;
  componentsDefined = true;

  // =========================================================================
  // 1. <sim-model>
  // =========================================================================
  class SimModelElement extends HTMLElement {
    private instanceId = '';

    connectedCallback(): void {
      this.classList.add('sim-model-decl');
      const id = this.getAttribute('id') || `sim-auto-${++autoIdCounter}`;
      this.instanceId = id;

      const modelId = this.getAttribute('model') || 'hearthkeeper';
      const adapter = simStore.getAdapter(modelId);
      if (!adapter) {
        // Retry once on microtask in case registerHearthkeeper() runs right after script parse
        queueMicrotask(() => {
          if (this.isConnected && !simStore.getInstance(id)) {
            this.bootModel(id);
          }
        });
        return;
      }
      this.bootModel(id);
    }

    private bootModel(id: string): void {
      const specAttr = this.getAttribute('spec');
      const decoded = specAttr ? decodeSimSpecHash(specAttr) : null;

      const modelId = decoded?.model ?? this.getAttribute('model') ?? 'hearthkeeper';
      const adapter = simStore.getAdapter(modelId);
      if (!adapter) return;

      const scenarioId = this.getAttribute('scenario') ?? decoded?.scenario;
      const scenarioObj = scenarioId ? adapter.scenarios[scenarioId] : undefined;

      const configOverride = parseJsonAttr<Record<string, unknown>>(this.getAttribute('config')) ?? {};
      const shocksOverride = parseJsonAttr<SimShock[]>(this.getAttribute('shocks'));

      const mergedConfig: Record<string, unknown> = {
        ...(scenarioObj?.config ?? {}),
        ...(decoded?.config ?? {}),
        ...configOverride,
      };
      const mergedShocks: SimShock[] =
        shocksOverride ?? decoded?.shocks ?? (scenarioObj?.shocks ? scenarioObj.shocks.map((s) => ({ ...s })) : []);

      const seedAttr = this.getAttribute('seed');
      const seed = seedAttr !== null && Number.isFinite(Number(seedAttr))
        ? Math.floor(Number(seedAttr))
        : (decoded?.seed ?? 1);

      const allow = parseAllowAttr(this.getAttribute('allow')) ?? decoded?.constraints?.allow;
      const bounds = parseBoundsAttr(this.getAttribute('bounds')) ?? decoded?.constraints?.bounds;
      const maxDaysAttr = this.getAttribute('max-days');
      const maxDays =
        maxDaysAttr !== null && Number.isFinite(Number(maxDaysAttr))
          ? Math.max(1, Math.floor(Number(maxDaysAttr)))
          : (decoded?.constraints?.maxDays ?? 730);

      const constraints: SimConstraints = { maxDays };
      if (allow !== undefined) constraints.allow = allow;
      if (bounds !== undefined) constraints.bounds = bounds;

      const spec: SimSpec = {
        model: adapter.id,
        version: adapter.version,
        ...(scenarioId ? { scenario: scenarioId } : {}),
        ...(scenarioObj?.name ? { name: scenarioObj.name } : decoded?.name ? { name: decoded.name } : {}),
        seed,
        ...(decoded?.days ? { days: decoded.days } : {}),
        config: mergedConfig,
        shocks: mergedShocks,
        constraints,
      };

      const speed = parseSpeedAttr(this.getAttribute('speed'), adapter.ticksPerDay);
      const autorun =
        parseAutorunAttr(this.getAttribute('autorun')) ??
        (decoded?.days ? { mode: 'day' as const, targetDay: decoded.days } : null);

      simStore.createInstance(id, spec, { speed, autorun });
    }

    disconnectedCallback(): void {
      const inst = simStore.getInstance(this.instanceId);
      if (inst) inst.pause();
    }
  }

  // =========================================================================
  // 2. <sim-value>
  // =========================================================================
  class SimValueElement extends HTMLElement {
    private unsub: (() => void) | null = null;
    private numEl!: HTMLSpanElement;
    private popEl!: HTMLSpanElement;
    private pinned = false;
    private onDocClick = (e: MouseEvent) => {
      if (this.pinned && !this.contains(e.target as Node)) {
        this.pinned = false;
        this.closeTip();
      }
    };

    connectedCallback(): void {
      if (!this.numEl) {
        this.classList.add('sim-value');
        this.tabIndex = 0;
        this.setAttribute('role', 'button');
        this.setAttribute('aria-expanded', 'false');

        const dot = document.createElement('span');
        dot.className = 'sim-live-dot';
        dot.setAttribute('aria-hidden', 'true');

        this.numEl = document.createElement('span');
        this.numEl.className = 'sim-value-num';
        this.numEl.textContent = '—';

        this.popEl = document.createElement('span');
        this.popEl.className = 'sim-popover';
        this.popEl.setAttribute('role', 'tooltip');
        this.popEl.hidden = true;

        this.textContent = '';
        this.append(dot, this.numEl, this.popEl);

        this.addEventListener('mouseenter', () => {
          if (!this.pinned) this.openTip();
        });
        this.addEventListener('mouseleave', () => {
          if (!this.pinned) this.closeTip();
        });
        this.addEventListener('focus', () => this.openTip());
        this.addEventListener('blur', () => {
          if (!this.pinned) this.closeTip();
        });
        this.addEventListener('click', (e) => {
          e.stopPropagation();
          this.pinned = !this.pinned;
          if (this.pinned) this.openTip();
          else this.closeTip();
        });
        this.addEventListener('keydown', (e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            this.pinned = !this.pinned;
            if (this.pinned) this.openTip();
            else this.closeTip();
          } else if (e.key === 'Escape') {
            this.pinned = false;
            this.closeTip();
          }
        });
      }

      document.addEventListener('click', this.onDocClick);
      const targetId = this.getAttribute('for') || '';
      if (targetId) {
        this.unsub = simStore.subscribeInstance(targetId, (inst) => this.render(inst));
      }
    }

    disconnectedCallback(): void {
      document.removeEventListener('click', this.onDocClick);
      if (this.unsub) {
        this.unsub();
        this.unsub = null;
      }
    }

    private openTip(): void {
      this.popEl.hidden = false;
      this.setAttribute('aria-expanded', 'true');
      positionPopoverSafe(this, this.popEl);
    }

    private closeTip(): void {
      this.popEl.hidden = true;
      this.setAttribute('aria-expanded', 'false');
    }

    private render(inst: SimInstance): void {
      const metric = this.getAttribute('metric') || 'uptime';
      const fmt = (this.getAttribute('fmt') as MetricFormat | null) ?? inferMetricFormat(metric);
      const prefix = this.getAttribute('prefix') ?? '';
      const suffix = this.getAttribute('suffix') ?? '';

      const metrics = inst.getMetrics();
      const rawVal = metrics[metric];
      const formatted = formatMetricValue(rawVal, fmt);
      this.numEl.textContent = `${prefix}${formatted}${suffix}`;

      const atmo = inst.getAtmosphere();
      if (atmo.fireMode) this.setAttribute('data-fire-mode', atmo.fireMode);

      const prov = inst.getProvenance();
      this.popEl.textContent = '';

      const title = document.createElement('div');
      title.className = 'sim-popover-title';
      title.textContent = `Single live run · Day ${prov.day ?? 0} · Seed ${prov.seed ?? 1}`;

      const line2 = document.createElement('div');
      line2.textContent = `${prov.model}${prov.scenario ? ` (${prov.scenario})` : ''} · ${metric} = ${formatted}`;

      const line3 = document.createElement('div');
      line3.className = 'sim-popover-meta';
      line3.textContent = `Hash #${prov.hash ?? '—'} · Live deterministic instance "${inst.id}"`;

      this.popEl.append(title, line2, line3);
    }
  }

  // =========================================================================
  // 3. <sim-result>
  // =========================================================================
  class SimResultElement extends HTMLElement {
    private popEl!: HTMLSpanElement;
    private pinned = false;
    private onDocClick = (e: MouseEvent) => {
      if (this.pinned && !this.contains(e.target as Node)) {
        this.pinned = false;
        this.closeTip();
      }
    };

    connectedCallback(): void {
      this.classList.add('sim-result');
      this.tabIndex = 0;
      this.setAttribute('role', 'button');
      this.setAttribute('aria-expanded', 'false');

      document.addEventListener('click', this.onDocClick);
      this.render();

      if (!this.dataset.wired) {
        this.dataset.wired = '1';
        this.addEventListener('mouseenter', () => {
          if (!this.pinned) this.openTip();
        });
        this.addEventListener('mouseleave', () => {
          if (!this.pinned) this.closeTip();
        });
        this.addEventListener('focus', () => this.openTip());
        this.addEventListener('blur', () => {
          if (!this.pinned) this.closeTip();
        });
        this.addEventListener('click', (e) => {
          e.stopPropagation();
          this.pinned = !this.pinned;
          if (this.pinned) this.openTip();
          else this.closeTip();
        });
        this.addEventListener('keydown', (e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            this.pinned = !this.pinned;
            if (this.pinned) this.openTip();
            else this.closeTip();
          } else if (e.key === 'Escape') {
            this.pinned = false;
            this.closeTip();
          }
        });
      }
    }

    disconnectedCallback(): void {
      document.removeEventListener('click', this.onDocClick);
    }

    private openTip(): void {
      if (!this.popEl) return;
      this.popEl.hidden = false;
      this.setAttribute('aria-expanded', 'true');
      positionPopoverSafe(this, this.popEl);
    }

    private closeTip(): void {
      if (!this.popEl) return;
      this.popEl.hidden = true;
      this.setAttribute('aria-expanded', 'false');
    }

    private render(): void {
      const exp = this.getAttribute('exp') || '';
      const row = this.getAttribute('row') || '';
      const metric = this.getAttribute('metric') || 'uptime';
      const showCi = this.hasAttribute('ci') && this.getAttribute('ci') !== 'false';
      const hideBadge = this.hasAttribute('no-badge');

      const hit = lookupResult(exp, row, metric);
      if (!hit) {
        // Retry once if manifest registers right after HTML parse
        if (!this.dataset.retried) {
          this.dataset.retried = '1';
          queueMicrotask(() => {
            if (this.isConnected) this.render();
          });
        }
        this.textContent = `[missing ${exp}/${row}/${metric}]`;
        return;
      }

      const fmt = (this.getAttribute('fmt') as MetricFormat | null) ?? inferMetricFormat(hit.metricKey);
      const valText = formatMetricValue(hit.entry.value, fmt, {
        k: hit.entry.k,
        n: hit.entry.n ?? hit.entry.seeds,
      });

      this.textContent = '';

      const valSpan = document.createElement('span');
      valSpan.className = 'sim-result-val';
      valSpan.textContent = valText;
      this.appendChild(valSpan);

      if (showCi && hit.entry.hasCi) {
        const ciSpan = document.createElement('span');
        ciSpan.className = 'sim-result-ci';
        ciSpan.textContent = ` ${formatCiRange(hit.entry.ciLow, hit.entry.ciHigh, fmt)}`;
        this.appendChild(ciSpan);
      }

      if (!hideBadge) {
        const stamp = document.createElement('span');
        stamp.className = 'sim-result-stamp';
        stamp.textContent = `n=${hit.entry.seeds}`;
        this.appendChild(stamp);
      }

      const pop = document.createElement('span');
      pop.className = 'sim-popover';
      pop.setAttribute('role', 'tooltip');
      pop.hidden = true;

      const title = document.createElement('div');
      title.className = 'sim-popover-title';
      title.textContent = hit.expTitle;

      const cond = document.createElement('div');
      cond.textContent = `${hit.rowLabel} · ${hit.metricKey}: ${valText}`;

      const ciLine = document.createElement('div');
      ciLine.className = 'sim-popover-meta';
      if (hit.entry.hasCi) {
        const ciMethod = hit.entry.ciType === 'wilson' ? '95% Wilson score CI' : '95% Student-t CI';
        const ciStr = formatCiRange(hit.entry.ciLow, hit.entry.ciHigh, fmt);
        const kSuffix =
          hit.entry.k !== undefined ? ` (${hit.entry.k}/${hit.entry.n ?? hit.entry.seeds} runs)` : '';
        ciLine.textContent = `${ciMethod}: ${ciStr}${kSuffix}`;
      } else {
        ciLine.textContent = `30-seed mean across ${hit.entry.seeds} independent runs`;
      }

      const src = document.createElement('div');
      src.className = 'sim-popover-meta';
      src.textContent = `Verified · ${hit.entry.seeds} seeds × ${hit.entry.days} days · ${hit.sourceCsv}`;

      pop.append(title, cond, ciLine, src);
      this.appendChild(pop);
      this.popEl = pop;
    }
  }

  // =========================================================================
  // 4. <sim-control>
  // =========================================================================
  class SimControlElement extends HTMLElement {
    private unsubs: (() => void)[] = [];
    private sliderEl: HTMLInputElement | null = null;
    private toggleEl: HTMLButtonElement | null = null;
    private valEl: HTMLSpanElement | null = null;
    private inlinePopEl: HTMLDivElement | null = null;
    private built = false;
    private targetIds: string[] = [];

    connectedCallback(): void {
      const forAttr = this.getAttribute('for') || '';
      this.targetIds = forAttr
        .split(/[\s,]+/)
        .map((s) => s.trim())
        .filter(Boolean);

      this.classList.add('sim-control');
      if (this.hasAttribute('inline')) {
        this.classList.add('sim-control-inline');
      }

      for (const id of this.targetIds) {
        const unsub = simStore.subscribeInstance(id, (inst) => {
          if (!this.built) {
            this.buildUI(inst);
            this.built = true;
          }
          this.syncFromInstance(inst);
        });
        this.unsubs.push(unsub);
      }
    }

    disconnectedCallback(): void {
      if (this.nudgeTimer !== null && typeof window !== 'undefined') {
        window.clearTimeout(this.nudgeTimer);
        this.nudgeTimer = null;
      }
      for (const fn of this.unsubs) fn();
      this.unsubs = [];
    }

    private formatControlVal(v: number | boolean, unit?: string): string {
      if (typeof v === 'boolean') return v ? 'ON' : 'OFF';
      const fmtAttr = this.getAttribute('fmt') as MetricFormat | null;
      if (fmtAttr) return formatMetricValue(v, fmtAttr);
      const step = Number(this.getAttribute('step'));
      const decimals = Number.isFinite(step) && step < 1 ? (step < 0.1 ? 2 : 1) : Number.isInteger(v) ? 0 : 2;
      const numStr = v.toFixed(decimals);
      if (unit && unit !== '0..1' && unit !== 'bool' && unit !== 'ratio' && unit !== 'fraction') {
        return `${numStr} ${unit}`;
      }
      return numStr;
    }

    private nudgeTimer: number | null = null;

    private applyValueToTargets(val: number | boolean, immediateNudge = false): void {
      const paramKey = this.getAttribute('param') || '';
      const replay = this.hasAttribute('replay') || this.hasAttribute('reset-on-change');
      let anyLiveChanged = false;
      for (const id of this.targetIds) {
        const inst = simStore.getInstance(id);
        if (inst) {
          const paramSpec = inst.getParamSpec(paramKey);
          const res = inst.setParam(paramKey, val, { replay });
          if (res.applied && !paramSpec?.structural && !replay) {
            anyLiveChanged = true;
          }
        }
      }
      // If a live (non-structural) parameter was edited while paused, smoothly advance a short window
      // so the reader immediately sees the institutional response in views and charts.
      if (anyLiveChanged && typeof window !== 'undefined') {
        const nudge = () => {
          this.nudgeTimer = null;
          for (const id of this.targetIds) {
            const inst = simStore.getInstance(id);
            if (inst && !inst.playing && !inst.isAtMaxDay()) {
              inst.runFastToDay(Math.min(inst.maxDays, inst.getDay() + 25));
            }
          }
        };
        if (this.nudgeTimer !== null) window.clearTimeout(this.nudgeTimer);
        if (immediateNudge) {
          nudge();
        } else {
          this.nudgeTimer = window.setTimeout(nudge, 220);
        }
      }
    }

    private buildUI(inst: SimInstance): void {
      const paramKey = this.getAttribute('param') || '';
      const param = inst.getParamSpec(paramKey);
      const isInline = this.hasAttribute('inline');
      const allowed = inst.isParamAllowed(paramKey);

      this.setAttribute('data-param', paramKey);
      this.setAttribute('data-locked', String(!allowed));
      this.textContent = '';

      if (!param) {
        this.textContent = `[unknown param: ${paramKey}]`;
        return;
      }

      const labelText = this.getAttribute('label') || param.label;
      const badge = document.createElement('span');
      badge.className = `sim-badge sim-badge-${param.status}`;
      badge.setAttribute('data-tag', param.status);
      badge.textContent = param.status.toUpperCase();
      badge.title = param.note;

      if (param.type === 'boolean') {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'sim-btn sim-control-toggle';
        btn.setAttribute('role', 'switch');
        btn.disabled = !allowed;

        const lbl = document.createElement('span');
        lbl.className = 'sim-control-label';
        lbl.textContent = labelText;

        const val = document.createElement('span');
        val.className = 'sim-control-val';

        btn.addEventListener('click', () => {
          if (!allowed) return;
          const cur = Boolean(inst.getConfig()[paramKey]);
          this.applyValueToTargets(!cur, true);
        });

        this.toggleEl = btn;
        this.valEl = val;

        if (isInline) {
          btn.append(lbl, document.createTextNode(': '), val);
          this.append(btn, badge);
        } else {
          const head = document.createElement('div');
          head.className = 'sim-control-head';
          head.append(lbl, badge, btn);
          btn.append(val);
          this.append(head);
        }
        return;
      }

      // Numeric slider / inline scrubbable token
      const bounds = inst.getParamBounds(paramKey);
      const attrMin = this.getAttribute('min');
      const attrMax = this.getAttribute('max');
      const attrStep = this.getAttribute('step');

      let min = bounds ? bounds[0] : (param.min ?? 0);
      let max = bounds ? bounds[1] : (param.max ?? 1);
      if (attrMin !== null && Number.isFinite(Number(attrMin))) {
        min = bounds ? Math.max(bounds[0], Number(attrMin)) : Number(attrMin);
      }
      if (attrMax !== null && Number.isFinite(Number(attrMax))) {
        max = bounds ? Math.min(bounds[1], Number(attrMax)) : Number(attrMax);
      }
      if (min > max) max = min;
      const step =
        attrStep !== null && Number.isFinite(Number(attrStep)) && Number(attrStep) > 0
          ? Number(attrStep)
          : (param.step ?? (max - min <= 2 ? 0.05 : 1));

      const slider = document.createElement('input');
      slider.type = 'range';
      slider.min = String(min);
      slider.max = String(max);
      slider.step = String(step);
      slider.disabled = !allowed;
      slider.setAttribute('aria-label', labelText);

      const onSliderInput = () => {
        if (!allowed) return;
        const n = Number(slider.value);
        if (Number.isFinite(n)) this.applyValueToTargets(n, false);
      };
      const onSliderChange = () => {
        if (!allowed) return;
        const n = Number(slider.value);
        if (Number.isFinite(n)) this.applyValueToTargets(n, true);
      };
      slider.addEventListener('input', onSliderInput);
      slider.addEventListener('change', onSliderChange);
      this.sliderEl = slider;

      const valSpan = document.createElement('span');
      valSpan.className = 'sim-control-val';
      this.valEl = valSpan;

      if (isInline) {
        this.tabIndex = allowed ? 0 : -1;
        this.title = allowed
          ? `Drag left/right or click to adjust ${labelText} (${param.status.toUpperCase()}: ${param.note})`
          : `Locked by embed constraints`;

        const lbl = document.createElement('span');
        lbl.className = 'sim-control-label';
        lbl.textContent = labelText;

        const pop = document.createElement('div');
        pop.className = 'sim-popover';
        pop.hidden = true;
        const popHeader = document.createElement('div');
        popHeader.className = 'sim-popover-title';
        popHeader.textContent = `${labelText} (${min}–${max}${param.unit ? ` ${param.unit}` : ''})`;
        const popNote = document.createElement('div');
        popNote.className = 'sim-popover-meta';
        popNote.textContent = param.note;
        pop.append(popHeader, slider, popNote);
        this.inlinePopEl = pop;

        this.append(lbl, valSpan, badge, pop);

        // Pointer horizontal scrubbing + click toggle
        let dragging = false;
        let moved = false;
        let startX = 0;
        let startVal = Number(inst.getConfig()[paramKey] ?? param.defaultValue);

        this.addEventListener('pointerdown', (e) => {
          if (!allowed || pop.contains(e.target as Node)) return;
          dragging = true;
          moved = false;
          startX = e.clientX;
          startVal = Number(inst.getConfig()[paramKey] ?? param.defaultValue);
          this.setPointerCapture?.(e.pointerId);
        });
        this.addEventListener('pointermove', (e) => {
          if (!dragging || !allowed) return;
          const dx = e.clientX - startX;
          if (Math.abs(dx) > 3) moved = true;
          if (!moved) return;
          const range = max - min;
          const raw = startVal + (dx / 140) * range;
          const snapped = Math.round((raw - min) / step) * step + min;
          const clamped = Math.min(max, Math.max(min, Number(snapped.toFixed(6))));
          this.applyValueToTargets(clamped);
        });
        this.addEventListener('pointerup', (e) => {
          if (!dragging) return;
          dragging = false;
          this.releasePointerCapture?.(e.pointerId);
          if (!moved && !pop.contains(e.target as Node)) {
            pop.hidden = !pop.hidden;
            if (!pop.hidden) positionPopoverSafe(this, pop);
          }
        });
        this.addEventListener('keydown', (e) => {
          if (!allowed) return;
          const cur = Number(inst.getConfig()[paramKey] ?? param.defaultValue);
          if (e.key === 'ArrowRight' || e.key === 'ArrowUp') {
            e.preventDefault();
            this.applyValueToTargets(Math.min(max, Number((cur + step).toFixed(6))));
          } else if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') {
            e.preventDefault();
            this.applyValueToTargets(Math.max(min, Number((cur - step).toFixed(6))));
          } else if (e.key === 'Escape' && this.inlinePopEl) {
            this.inlinePopEl.hidden = true;
          }
        });
      } else {
        const head = document.createElement('div');
        head.className = 'sim-control-head';

        const left = document.createElement('span');
        left.style.display = 'inline-flex';
        left.style.flexWrap = 'wrap';
        left.style.alignItems = 'center';
        left.style.gap = '0.35rem 0.45rem';
        left.style.minWidth = '0';
        left.style.maxWidth = '100%';
        const lbl = document.createElement('span');
        lbl.className = 'sim-control-label';
        lbl.textContent = labelText;
        left.append(lbl, badge);

        head.append(left, valSpan);

        const meta = document.createElement('div');
        meta.style.display = 'flex';
        meta.style.justifyContent = 'space-between';
        meta.style.alignItems = 'center';
        meta.style.gap = '0.5rem';
        meta.style.minWidth = '0';
        meta.style.maxWidth = '100%';
        meta.style.fontSize = '0.72rem';
        meta.style.color = 'var(--hk-ink-muted, #5c5147)';
        meta.style.fontFamily = 'var(--hk-font-mono, monospace)';
        const minLbl = document.createElement('span');
        minLbl.textContent = `${min}`;
        const noteLbl = document.createElement('span');
        noteLbl.textContent = allowed ? param.note : 'Locked by author constraints';
        noteLbl.style.overflow = 'hidden';
        noteLbl.style.textOverflow = 'ellipsis';
        noteLbl.style.whiteSpace = 'nowrap';
        noteLbl.style.minWidth = '0';
        noteLbl.style.flex = '1 1 auto';
        noteLbl.style.textAlign = 'center';
        const maxLbl = document.createElement('span');
        maxLbl.textContent = `${max}`;
        meta.append(minLbl, noteLbl, maxLbl);

        this.append(head, slider, meta);
      }
    }

    private syncFromInstance(inst: SimInstance): void {
      const paramKey = this.getAttribute('param') || '';
      const param = inst.getParamSpec(paramKey);
      if (!param) return;
      const cur = inst.getConfig()[paramKey] as number | boolean | undefined;
      if (cur === undefined) return;

      if (this.valEl) {
        this.valEl.textContent = this.formatControlVal(cur, param.unit);
      }
      if (this.sliderEl && typeof cur === 'number') {
        this.sliderEl.value = String(cur);
      }
      if (this.toggleEl && typeof cur === 'boolean') {
        this.toggleEl.setAttribute('aria-checked', String(cur));
        this.toggleEl.setAttribute('data-active', String(cur));
      }
    }
  }

  // =========================================================================
  // 5. <sim-view>
  // =========================================================================
  class SimViewElement extends HTMLElement {
    private unsub: (() => void) | null = null;
    private unsubTheme: (() => void) | null = null;
    private resizeObs: ResizeObserver | null = null;
    private currentInst: SimInstance | null = null;
    private viewMode = 'territory';
    private selectedAgentId: number | null = null;

    private canvas!: HTMLCanvasElement;
    private tooltipEl!: HTMLDivElement;
    private titleEl!: HTMLSpanElement;
    private chipEl!: HTMLSpanElement;
    private clockEl!: HTMLSpanElement;
    private playBtn!: HTMLButtonElement;
    private dayProgressEl!: HTMLSpanElement;
    private provTextEl!: HTMLSpanElement;
    private sandboxLinkEl!: HTMLAnchorElement;
    private embedModalEl!: HTMLDivElement;
    private scriptPreEl!: HTMLPreElement;
    private iframePreEl!: HTMLPreElement;
    private tabTerritoryBtn!: HTMLButtonElement;
    private tabCampBtn!: HTMLButtonElement;

    connectedCallback(): void {
      this.viewMode = this.getAttribute('view') || 'territory';
      if (!this.canvas) {
        this.buildSkeleton();
      }
      const targetId = this.getAttribute('for') || '';
      if (targetId) {
        this.unsub = simStore.subscribeInstance(targetId, (inst) => {
          this.currentInst = inst;
          this.update(inst);
        });
      }
      this.unsubTheme = subscribeTheme(() => {
        if (this.currentInst) this.renderCanvas(this.currentInst);
      });
      if (typeof ResizeObserver !== 'undefined') {
        this.resizeObs = new ResizeObserver(() => {
          if (this.currentInst) this.renderCanvas(this.currentInst);
        });
        this.resizeObs.observe(this);
      }
    }

    disconnectedCallback(): void {
      if (this.unsub) {
        this.unsub();
        this.unsub = null;
      }
      if (this.unsubTheme) {
        this.unsubTheme();
        this.unsubTheme = null;
      }
      if (this.resizeObs) {
        this.resizeObs.disconnect();
        this.resizeObs = null;
      }
      if (this.currentInst && this.canvas) {
        this.currentInst.adapter.disposeView?.(this.canvas);
      }
    }

    private buildSkeleton(): void {
      this.classList.add('sim-plate', 'sim-view');
      const height = Math.max(220, Number(this.getAttribute('height')) || 360);
      const plate = this.getAttribute('plate') || '';
      const caption = this.getAttribute('caption') || '';
      const compact = this.hasAttribute('compact');
      const allowSwitch = this.getAttribute('allow-view-switch') !== 'false';

      // Header
      const head = document.createElement('div');
      head.className = 'sim-plate-head';

      const headLeft = document.createElement('div');
      headLeft.className = 'sim-plate-head-left';
      if (plate) {
        const num = document.createElement('span');
        num.className = 'sim-plate-num';
        num.textContent = plate;
        headLeft.appendChild(num);
      }
      this.titleEl = document.createElement('span');
      this.titleEl.className = 'sim-plate-title';
      this.titleEl.textContent = this.getAttribute('title') || 'Hearthkeeper';
      headLeft.appendChild(this.titleEl);

      const headRight = document.createElement('div');
      headRight.className = 'sim-plate-head-right';

      this.chipEl = document.createElement('span');
      this.chipEl.className = 'sim-status-chip';
      this.chipEl.textContent = 'LIT';

      this.clockEl = document.createElement('span');
      this.clockEl.style.fontFamily = 'var(--hk-font-mono, monospace)';
      this.clockEl.style.fontVariantNumeric = 'tabular-nums';
      this.clockEl.style.fontSize = '0.78rem';
      this.clockEl.textContent = 'Day 0 · 06:00';

      headRight.append(this.chipEl, this.clockEl);

      if (allowSwitch) {
        this.tabTerritoryBtn = document.createElement('button');
        this.tabTerritoryBtn.type = 'button';
        this.tabTerritoryBtn.className = 'sim-btn sim-btn-tab';
        this.tabTerritoryBtn.textContent = 'Territory';
        this.tabTerritoryBtn.addEventListener('click', () => this.setViewMode('territory'));

        this.tabCampBtn = document.createElement('button');
        this.tabCampBtn.type = 'button';
        this.tabCampBtn.className = 'sim-btn sim-btn-tab';
        this.tabCampBtn.textContent = 'Camp';
        this.tabCampBtn.addEventListener('click', () => this.setViewMode('camp'));

        headRight.append(this.tabTerritoryBtn, this.tabCampBtn);
      }

      head.append(headLeft, headRight);

      // Canvas Stage
      const stage = document.createElement('div');
      stage.className = 'sim-plate-stage';
      stage.style.height = `${height}px`;

      this.canvas = document.createElement('canvas');
      this.canvas.setAttribute('aria-label', `${plate ? `${plate}: ` : ''}Simulation canvas`);

      this.tooltipEl = document.createElement('div');
      this.tooltipEl.className = 'sim-canvas-tooltip';
      this.tooltipEl.hidden = true;

      this.canvas.addEventListener('mousemove', (e) => this.handlePointerHover(e));
      this.canvas.addEventListener('mouseleave', () => {
        this.tooltipEl.hidden = true;
      });
      this.canvas.addEventListener('click', (e) => {
        if (!this.currentInst?.adapter.describeViewPoint) return;
        const rect = this.canvas.getBoundingClientRect();
        const info = this.currentInst.adapter.describeViewPoint(
          this.canvas,
          this.currentInst.state,
          this.viewMode,
          e.clientX - rect.left,
          e.clientY - rect.top,
        );
        this.selectedAgentId = info?.agentId ?? null;
        this.renderCanvas(this.currentInst);
      });

      stage.append(this.canvas, this.tooltipEl);

      // Transport bar
      const transport = document.createElement('div');
      transport.className = 'sim-plate-transport';

      const tLeft = document.createElement('div');
      tLeft.className = 'sim-transport-group';

      this.playBtn = document.createElement('button');
      this.playBtn.type = 'button';
      this.playBtn.className = 'sim-btn sim-btn-primary';
      this.playBtn.textContent = '▶ Play';
      this.playBtn.addEventListener('click', () => this.currentInst?.togglePlay());

      const step1Btn = document.createElement('button');
      step1Btn.type = 'button';
      step1Btn.className = 'sim-btn';
      step1Btn.textContent = '+1d';
      step1Btn.addEventListener('click', () => this.currentInst?.stepDays(1));

      const step30Btn = document.createElement('button');
      step30Btn.type = 'button';
      step30Btn.className = 'sim-btn';
      step30Btn.textContent = '+30d';
      step30Btn.addEventListener('click', () => this.currentInst?.stepDays(30));

      const resetBtn = document.createElement('button');
      resetBtn.type = 'button';
      resetBtn.className = 'sim-btn';
      resetBtn.textContent = '↺ Reset';
      resetBtn.addEventListener('click', () => this.currentInst?.reset());

      tLeft.append(this.playBtn, step1Btn, step30Btn, resetBtn);

      const tRight = document.createElement('div');
      tRight.className = 'sim-transport-group';

      const speedSelect = document.createElement('select');
      speedSelect.className = 'sim-btn';
      speedSelect.setAttribute('aria-label', 'Simulation speed');
      for (const [label, tps] of [
        ['Slow (0.25d/s)', '36'],
        ['Normal (0.5d/s)', '72'],
        ['Fast (2d/s)', '288'],
        ['Warp (8d/s)', '1152'],
      ]) {
        const opt = document.createElement('option');
        opt.value = tps;
        opt.textContent = label;
        if (tps === '72') opt.selected = true;
        speedSelect.appendChild(opt);
      }
      speedSelect.addEventListener('change', () => {
        this.currentInst?.setSpeed(Number(speedSelect.value));
      });

      this.dayProgressEl = document.createElement('span');
      this.dayProgressEl.textContent = 'Day 0 / 730';

      tRight.append(speedSelect, this.dayProgressEl);
      transport.append(tLeft, tRight);

      this.append(head, stage, transport);

      if (caption) {
        const cap = document.createElement('figcaption');
        cap.className = 'sim-plate-caption';
        cap.textContent = caption;
        this.appendChild(cap);
      }

      // Provenance footer
      const footer = document.createElement('div');
      footer.className = 'sim-plate-footer';

      this.provTextEl = document.createElement('span');
      this.provTextEl.className = 'sim-plate-provenance';
      this.provTextEl.textContent = 'Hearthkeeper v2 · Seed 1';

      const actions = document.createElement('div');
      actions.className = 'sim-plate-actions';

      const cliBtn = document.createElement('button');
      cliBtn.type = 'button';
      cliBtn.className = 'sim-prov-btn';
      cliBtn.textContent = 'Copy CLI';
      cliBtn.addEventListener('click', async () => {
        if (!this.currentInst) return;
        const cmd = this.currentInst.getProvenance().cliCommand ?? '';
        await copyText(cmd);
        flashButtonLabel(cliBtn, '✓ Copied CLI');
      });

      const linkBtn = document.createElement('button');
      linkBtn.type = 'button';
      linkBtn.className = 'sim-prov-btn';
      linkBtn.textContent = 'Copy Link';
      linkBtn.addEventListener('click', async () => {
        if (!this.currentInst) return;
        const hash = encodeSimSpecHash(this.currentInst.getLiveSpec());
        const base = window.location.href.split('#')[0];
        await copyText(`${base}${hash}`);
        flashButtonLabel(linkBtn, '✓ Copied Link');
      });

      this.sandboxLinkEl = document.createElement('a');
      this.sandboxLinkEl.className = 'sim-prov-btn';
      this.sandboxLinkEl.href = this.getAttribute('sandbox-url') || 'index.html';
      this.sandboxLinkEl.textContent = 'Open in Sandbox →';

      const embedBtn = document.createElement('button');
      embedBtn.type = 'button';
      embedBtn.className = 'sim-prov-btn';
      embedBtn.textContent = 'Embed';
      embedBtn.addEventListener('click', () => {
        this.embedModalEl.hidden = !this.embedModalEl.hidden;
        if (!this.embedModalEl.hidden && this.currentInst) {
          this.refreshEmbedSnippets(this.currentInst);
        }
      });

      if (!compact) {
        actions.append(cliBtn, linkBtn, this.sandboxLinkEl, embedBtn);
      } else {
        actions.append(this.sandboxLinkEl, embedBtn);
      }

      footer.append(this.provTextEl, actions);
      this.appendChild(footer);

      // Inline collapsible Embed snippet drawer
      this.embedModalEl = document.createElement('div');
      this.embedModalEl.className = 'sim-modal';
      this.embedModalEl.hidden = true;

      const scriptBox = document.createElement('div');
      scriptBox.className = 'sim-snippet-box';
      const scriptHead = document.createElement('div');
      scriptHead.style.display = 'flex';
      scriptHead.style.justifyContent = 'space-between';
      scriptHead.style.alignItems = 'center';
      const scriptLbl = document.createElement('strong');
      scriptLbl.textContent = 'Drop-in Web Component (2 lines)';
      const copyScriptBtn = document.createElement('button');
      copyScriptBtn.type = 'button';
      copyScriptBtn.className = 'sim-btn';
      copyScriptBtn.textContent = 'Copy';
      copyScriptBtn.addEventListener('click', async () => {
        await copyText(this.scriptPreEl.textContent || '');
        flashButtonLabel(copyScriptBtn, '✓ Copied');
      });
      scriptHead.append(scriptLbl, copyScriptBtn);
      this.scriptPreEl = document.createElement('pre');
      scriptBox.append(scriptHead, this.scriptPreEl);

      const iframeBox = document.createElement('div');
      iframeBox.className = 'sim-snippet-box';
      const iframeHead = document.createElement('div');
      iframeHead.style.display = 'flex';
      iframeHead.style.justifyContent = 'space-between';
      iframeHead.style.alignItems = 'center';
      const iframeLbl = document.createElement('strong');
      iframeLbl.textContent = 'Portable <iframe> (Substack / Notion / Blogs)';
      const copyIframeBtn = document.createElement('button');
      copyIframeBtn.type = 'button';
      copyIframeBtn.className = 'sim-btn';
      copyIframeBtn.textContent = 'Copy';
      copyIframeBtn.addEventListener('click', async () => {
        await copyText(this.iframePreEl.textContent || '');
        flashButtonLabel(copyIframeBtn, '✓ Copied');
      });
      iframeHead.append(iframeLbl, copyIframeBtn);
      this.iframePreEl = document.createElement('pre');
      iframeBox.append(iframeHead, this.iframePreEl);

      this.embedModalEl.append(scriptBox, iframeBox);
      this.appendChild(this.embedModalEl);

      this.syncViewTabs();
    }

    private setViewMode(mode: string): void {
      this.viewMode = mode;
      this.syncViewTabs();
      if (this.currentInst) {
        this.renderCanvas(this.currentInst);
        if (!this.embedModalEl.hidden) this.refreshEmbedSnippets(this.currentInst);
      }
    }

    private syncViewTabs(): void {
      if (this.tabTerritoryBtn) {
        this.tabTerritoryBtn.setAttribute('aria-pressed', String(this.viewMode === 'territory'));
      }
      if (this.tabCampBtn) {
        this.tabCampBtn.setAttribute('aria-pressed', String(this.viewMode === 'camp'));
      }
    }

    private handlePointerHover(e: MouseEvent): void {
      const inst = this.currentInst;
      if (!inst?.adapter.describeViewPoint) return;
      const rect = this.canvas.getBoundingClientRect();
      const mx = e.clientX - rect.left;
      const my = e.clientY - rect.top;
      const info = inst.adapter.describeViewPoint(this.canvas, inst.state, this.viewMode, mx, my);
      if (!info) {
        this.tooltipEl.hidden = true;
        return;
      }
      this.tooltipEl.textContent = info.text;
      this.tooltipEl.hidden = false;
      const left = Math.min(rect.width - 220, Math.max(8, mx + 12));
      const top = Math.min(rect.height - 64, Math.max(8, my + 12));
      this.tooltipEl.style.left = `${left}px`;
      this.tooltipEl.style.top = `${top}px`;
    }

    private refreshEmbedSnippets(inst: SimInstance): void {
      const snippets = buildEmbedSnippets(inst.getLiveSpec(), {
        view: this.viewMode,
        embedPage: this.getAttribute('embed-url') || './embed.html',
        sandboxPage: this.getAttribute('sandbox-url') || './index.html',
      });
      this.scriptPreEl.textContent = snippets.scriptSnippet;
      this.iframePreEl.textContent = snippets.iframeSnippet;
    }

    private update(inst: SimInstance): void {
      const atmo = inst.getAtmosphere();
      if (atmo.fireMode) {
        this.setAttribute('data-fire-mode', atmo.fireMode);
        this.chipEl.setAttribute('data-fire-mode', atmo.fireMode);
      }
      if (atmo.weather) {
        this.setAttribute('data-weather', atmo.weather);
      }
      if (atmo.phase) {
        this.setAttribute('data-phase', atmo.phase);
      }

      const customTitle = this.getAttribute('title');
      this.titleEl.textContent =
        customTitle ||
        inst.spec.name ||
        (inst.spec.scenario ? inst.adapter.scenarios[inst.spec.scenario]?.name : null) ||
        inst.adapter.name;

      const rainSuffix = atmo.weather === 'rain' ? ' · RAIN' : '';
      this.chipEl.textContent = `${atmo.statusText ?? atmo.fireMode ?? 'LIT'}${rainSuffix}`;

      const day = inst.getDay();
      this.clockEl.textContent = `Day ${inst.getClockDay()} · ${inst.getTimeString()}`;
      this.dayProgressEl.textContent = `${day} / ${inst.maxDays} d`;
      this.playBtn.textContent = inst.playing ? '❚❚ Pause' : '▶ Play';

      const prov = inst.getProvenance();
      this.provTextEl.textContent = `${prov.model} v${prov.version ?? 2} · Seed ${prov.seed ?? 1} · #${prov.hash ?? '—'}`;

      const sandboxBase = this.getAttribute('sandbox-url') || 'index.html';
      this.sandboxLinkEl.href = buildSandboxUrl(inst.getLiveSpec(), sandboxBase);

      if (!this.embedModalEl.hidden) {
        this.refreshEmbedSnippets(inst);
      }

      this.renderCanvas(inst);
    }

    private renderCanvas(inst: SimInstance): void {
      if (!this.canvas) return;
      const theme = detectCurrentTheme(this);
      const tSec = typeof performance !== 'undefined' ? performance.now() / 1000 : 0;
      inst.adapter.renderView(this.canvas, inst.state, this.viewMode, theme, tSec, this.selectedAgentId);
    }
  }

  // =========================================================================
  // 6. <sim-chart>
  // =========================================================================
  class SimChartElement extends HTMLElement {
    private unsub: (() => void) | null = null;
    private unsubTheme: (() => void) | null = null;
    private resizeObs: ResizeObserver | null = null;
    private currentInst: SimInstance | null = null;

    private canvas!: HTMLCanvasElement;
    private tooltipEl!: HTMLDivElement;
    private selectionBarEl!: HTMLDivElement;
    private selectionTextEl!: HTMLSpanElement;
    private selectionLinkEl!: HTMLAnchorElement;
    private hoverPoint: { x: number; y: number } | null = null;
    private selectedKey: string | null = null;

    connectedCallback(): void {
      if (!this.canvas) {
        this.buildSkeleton();
      }
      const targetId = this.getAttribute('for');
      if (targetId) {
        this.unsub = simStore.subscribeInstance(targetId, (inst) => {
          this.currentInst = inst;
          this.renderChart();
        });
      } else {
        // Static/experiment chart (e.g. x8-sensitivity or x6-hysteresis without live model)
        queueMicrotask(() => {
          if (this.isConnected) this.renderChart();
        });
      }
      this.unsubTheme = subscribeTheme(() => this.renderChart());
      if (typeof ResizeObserver !== 'undefined') {
        this.resizeObs = new ResizeObserver(() => this.renderChart());
        this.resizeObs.observe(this);
      }
    }

    disconnectedCallback(): void {
      if (this.unsub) {
        this.unsub();
        this.unsub = null;
      }
      if (this.unsubTheme) {
        this.unsubTheme();
        this.unsubTheme = null;
      }
      if (this.resizeObs) {
        this.resizeObs.disconnect();
        this.resizeObs = null;
      }
    }

    private buildSkeleton(): void {
      this.classList.add('sim-chart');
      const chartName = this.getAttribute('chart') || 'uptime-pile';
      const defaultH = chartName === 'x8-sensitivity' ? 370 : 240;
      const height = Math.max(160, Number(this.getAttribute('height')) || defaultH);
      const title = this.getAttribute('title') || '';
      const caption = this.getAttribute('caption') || '';

      if (title) {
        const head = document.createElement('div');
        head.className = 'sim-plate-head';
        const t = document.createElement('span');
        t.className = 'sim-plate-title';
        t.textContent = title;
        head.appendChild(t);
        this.appendChild(head);
      }

      const stage = document.createElement('div');
      stage.className = 'sim-chart-stage';
      stage.style.height = `${height}px`;

      this.canvas = document.createElement('canvas');
      this.canvas.setAttribute('aria-label', title || `Chart: ${chartName}`);

      this.tooltipEl = document.createElement('div');
      this.tooltipEl.className = 'sim-canvas-tooltip';
      this.tooltipEl.hidden = true;

      this.canvas.addEventListener('mousemove', (e) => {
        const rect = this.canvas.getBoundingClientRect();
        this.hoverPoint = { x: e.clientX - rect.left, y: e.clientY - rect.top };
        this.renderChart();
      });
      this.canvas.addEventListener('mouseleave', () => {
        this.hoverPoint = null;
        this.tooltipEl.hidden = true;
        this.renderChart();
      });
      this.canvas.addEventListener('click', (e) => {
        const rect = this.canvas.getBoundingClientRect();
        this.renderChart({ x: e.clientX - rect.left, y: e.clientY - rect.top });
      });

      stage.append(this.canvas, this.tooltipEl);
      this.appendChild(stage);

      // Selection bar for clickable charts like X8 sensitivity tornado
      this.selectionBarEl = document.createElement('div');
      this.selectionBarEl.className = 'sim-chart-selection';
      this.selectionBarEl.hidden = true;

      this.selectionTextEl = document.createElement('span');
      this.selectionLinkEl = document.createElement('a');
      this.selectionLinkEl.className = 'sim-btn sim-btn-primary';
      this.selectionLinkEl.textContent = 'Open in Sandbox →';
      this.selectionBarEl.append(this.selectionTextEl, this.selectionLinkEl);
      this.appendChild(this.selectionBarEl);

      if (caption) {
        const cap = document.createElement('figcaption');
        cap.className = 'sim-plate-caption';
        cap.textContent = caption;
        this.appendChild(cap);
      }
    }

    private renderChart(clickPoint: { x: number; y: number } | null = null): void {
      if (!this.canvas) return;
      const chartName = this.getAttribute('chart') || 'uptime-pile';
      const modelId = this.getAttribute('model') || this.currentInst?.adapter.id || 'hearthkeeper';
      const adapter = this.currentInst?.adapter ?? simStore.getAdapter(modelId);
      if (!adapter?.renderChart) return;

      const theme = detectCurrentTheme(this);
      const sandboxBase = this.getAttribute('sandbox-url') || 'index.html';

      const res = adapter.renderChart(chartName, {
        canvas: this.canvas,
        state: this.currentInst?.state ?? null,
        metrics: this.currentInst?.getMetrics() ?? null,
        theme,
        manifest: adapter.manifest ?? simStore.getManifest(),
        hoverPoint: this.hoverPoint,
        clickPoint,
        selectedKey: this.selectedKey,
        onSelect: (selection, key) => {
          this.selectedKey = key;
          const url = buildSandboxUrl(selection.spec, sandboxBase);
          this.selectionTextEl.textContent = `${selection.label} — ${selection.detail}`;
          this.selectionLinkEl.href = url;
          this.selectionBarEl.hidden = false;
          this.dispatchEvent(
            new CustomEvent('sim-chart-select', {
              bubbles: true,
              detail: { ...selection, key, url, hash: encodeSimSpecHash(selection.spec) },
            }),
          );
        },
      });

      this.canvas.style.cursor = res?.cursor ?? 'default';
      if (res?.tooltip && this.hoverPoint) {
        const rect = this.canvas.getBoundingClientRect();
        this.tooltipEl.textContent = res.tooltip;
        this.tooltipEl.hidden = false;
        const left = Math.min(rect.width - 230, Math.max(8, this.hoverPoint.x + 12));
        const top = Math.min(rect.height - 64, Math.max(8, this.hoverPoint.y + 12));
        this.tooltipEl.style.left = `${left}px`;
        this.tooltipEl.style.top = `${top}px`;
      } else {
        this.tooltipEl.hidden = true;
      }
    }
  }

  // =========================================================================
  // 7. <sim-compare>
  // =========================================================================
  class SimCompareElement extends HTMLElement {
    private unsubLeft: (() => void) | null = null;
    private unsubRight: (() => void) | null = null;
    private unsubTheme: (() => void) | null = null;
    private resizeObs: ResizeObserver | null = null;
    private pair: PairedGroup | null = null;
    private pairing = false;
    private leftInst: SimInstance | null = null;
    private rightInst: SimInstance | null = null;
    private viewMode = 'camp';

    private leftPaneEl!: HTMLDivElement;
    private rightPaneEl!: HTMLDivElement;
    private leftLabelEl!: HTMLSpanElement;
    private rightLabelEl!: HTMLSpanElement;
    private leftStatEl!: HTMLSpanElement;
    private rightStatEl!: HTMLSpanElement;
    private leftCanvas!: HTMLCanvasElement;
    private rightCanvas!: HTMLCanvasElement;
    private clockEl!: HTMLSpanElement;
    private playBtn!: HTMLButtonElement;
    private provEl!: HTMLSpanElement;
    private leftSandboxEl!: HTMLAnchorElement;
    private rightSandboxEl!: HTMLAnchorElement;
    private tabTerritoryBtn!: HTMLButtonElement;
    private tabCampBtn!: HTMLButtonElement;

    connectedCallback(): void {
      this.viewMode = this.getAttribute('view') || 'camp';
      if (!this.leftCanvas) {
        this.buildSkeleton();
      }
      const leftId = this.getAttribute('left') || '';
      const rightId = this.getAttribute('right') || '';

      if (leftId) {
        this.unsubLeft = simStore.subscribeInstance(leftId, (inst) => {
          this.leftInst = inst;
          this.ensurePair();
          this.updateUI();
        });
      }
      if (rightId) {
        this.unsubRight = simStore.subscribeInstance(rightId, (inst) => {
          this.rightInst = inst;
          this.ensurePair();
          this.updateUI();
        });
      }

      this.unsubTheme = subscribeTheme(() => this.renderCanvases());
      if (typeof ResizeObserver !== 'undefined') {
        this.resizeObs = new ResizeObserver(() => this.renderCanvases());
        this.resizeObs.observe(this);
      }
    }

    disconnectedCallback(): void {
      if (this.unsubLeft) {
        this.unsubLeft();
        this.unsubLeft = null;
      }
      if (this.unsubRight) {
        this.unsubRight();
        this.unsubRight = null;
      }
      if (this.unsubTheme) {
        this.unsubTheme();
        this.unsubTheme = null;
      }
      if (this.resizeObs) {
        this.resizeObs.disconnect();
        this.resizeObs = null;
      }
      if (this.pair) {
        this.pair.pause();
      }
    }

    private ensurePair(): void {
      if (this.pairing || !this.leftInst || !this.rightInst) return;
      if (this.pair && this.pair.left === this.leftInst && this.pair.right === this.rightInst) return;
      this.pairing = true;
      try {
        this.pair = simStore.createPair(this.leftInst.id, this.rightInst.id, { syncSeed: true });
      } finally {
        this.pairing = false;
      }
    }

    private buildSkeleton(): void {
      this.classList.add('sim-plate', 'sim-compare');
      const height = Math.max(220, Number(this.getAttribute('height')) || 320);
      const plate = this.getAttribute('plate') || '';
      const caption = this.getAttribute('caption') || '';
      const shockType = this.getAttribute('shock') || '';
      const shockDays = Number(this.getAttribute('shock-days')) || 5;
      const shockLabel =
        this.getAttribute('shock-label') ||
        (shockType === 'rain'
          ? `Trigger ${shockDays}d Rain (Both)`
          : shockType === 'douse'
            ? 'Douse Both Fires'
            : shockType
              ? `Shock: ${shockType}`
              : '');

      // Header
      const head = document.createElement('div');
      head.className = 'sim-plate-head';
      const headLeft = document.createElement('div');
      headLeft.className = 'sim-plate-head-left';
      if (plate) {
        const num = document.createElement('span');
        num.className = 'sim-plate-num';
        num.textContent = plate;
        headLeft.appendChild(num);
      }
      const title = document.createElement('span');
      title.className = 'sim-plate-title';
      title.textContent = this.getAttribute('title') || 'Synchronized A/B Comparison';
      headLeft.appendChild(title);

      const headRight = document.createElement('div');
      headRight.className = 'sim-plate-head-right';
      this.clockEl = document.createElement('span');
      this.clockEl.style.fontFamily = 'var(--hk-font-mono, monospace)';
      this.clockEl.style.fontVariantNumeric = 'tabular-nums';
      this.clockEl.style.fontSize = '0.78rem';
      this.clockEl.textContent = 'Day 0 · 06:00';

      this.tabTerritoryBtn = document.createElement('button');
      this.tabTerritoryBtn.type = 'button';
      this.tabTerritoryBtn.className = 'sim-btn sim-btn-tab';
      this.tabTerritoryBtn.textContent = 'Territory';
      this.tabTerritoryBtn.addEventListener('click', () => {
        this.viewMode = 'territory';
        this.syncTabs();
        this.renderCanvases();
      });

      this.tabCampBtn = document.createElement('button');
      this.tabCampBtn.type = 'button';
      this.tabCampBtn.className = 'sim-btn sim-btn-tab';
      this.tabCampBtn.textContent = 'Camp';
      this.tabCampBtn.addEventListener('click', () => {
        this.viewMode = 'camp';
        this.syncTabs();
        this.renderCanvases();
      });

      headRight.append(this.clockEl, this.tabTerritoryBtn, this.tabCampBtn);
      head.append(headLeft, headRight);

      // Split Grid
      const grid = document.createElement('div');
      grid.className = 'sim-compare-grid';

      const makePane = (side: 'left' | 'right') => {
        const pane = document.createElement('div');
        pane.className = `sim-compare-pane sim-compare-pane-${side}`;
        const bar = document.createElement('div');
        bar.className = 'sim-compare-label';
        const lbl = document.createElement('span');
        lbl.style.fontWeight = '700';
        lbl.textContent =
          this.getAttribute(`${side}-label`) || (side === 'left' ? 'Condition A' : 'Condition B');
        const stat = document.createElement('span');
        stat.className = 'sim-status-chip';
        stat.textContent = '—';
        bar.append(lbl, stat);

        const stage = document.createElement('div');
        stage.className = 'sim-compare-stage';
        stage.style.height = `${height}px`;
        const canvas = document.createElement('canvas');
        stage.appendChild(canvas);

        pane.append(bar, stage);
        return { pane, lbl, stat, canvas };
      };

      const l = makePane('left');
      const r = makePane('right');
      this.leftPaneEl = l.pane;
      this.leftLabelEl = l.lbl;
      this.leftStatEl = l.stat;
      this.leftCanvas = l.canvas;

      this.rightPaneEl = r.pane;
      this.rightLabelEl = r.lbl;
      this.rightStatEl = r.stat;
      this.rightCanvas = r.canvas;

      grid.append(this.leftPaneEl, this.rightPaneEl);

      // Shared controls
      const controls = document.createElement('div');
      controls.className = 'sim-compare-controls sim-plate-transport';

      const cLeft = document.createElement('div');
      cLeft.className = 'sim-transport-group';

      this.playBtn = document.createElement('button');
      this.playBtn.type = 'button';
      this.playBtn.className = 'sim-btn sim-btn-primary';
      this.playBtn.textContent = '▶ Play Both';
      this.playBtn.addEventListener('click', () => this.pair?.togglePlay());

      const step1 = document.createElement('button');
      step1.type = 'button';
      step1.className = 'sim-btn';
      step1.textContent = '+1d';
      step1.addEventListener('click', () => this.pair?.stepDays(1));

      const step30 = document.createElement('button');
      step30.type = 'button';
      step30.className = 'sim-btn';
      step30.textContent = '+30d';
      step30.addEventListener('click', () => this.pair?.stepDays(30));

      const reset = document.createElement('button');
      reset.type = 'button';
      reset.className = 'sim-btn';
      reset.textContent = '↺ Reset Both';
      reset.addEventListener('click', () => this.pair?.reset());

      cLeft.append(this.playBtn, step1, step30, reset);

      const cRight = document.createElement('div');
      cRight.className = 'sim-transport-group';

      if (shockType) {
        const shockBtn = document.createElement('button');
        shockBtn.type = 'button';
        shockBtn.className = 'sim-btn';
        shockBtn.textContent = shockLabel;
        shockBtn.addEventListener('click', () => {
          const action: SimAction =
            shockType === 'rain' || shockType === 'cold' || shockType === 'illness'
              ? { type: shockType, days: shockDays }
              : { type: shockType };
          this.pair?.dispatchAction(action);
        });
        cRight.appendChild(shockBtn);
      }

      const speedSelect = document.createElement('select');
      speedSelect.className = 'sim-btn';
      speedSelect.setAttribute('aria-label', 'Paired playback speed');
      for (const [label, tps] of [
        ['0.5d/s', '72'],
        ['2d/s', '288'],
        ['8d/s', '1152'],
      ]) {
        const opt = document.createElement('option');
        opt.value = tps;
        opt.textContent = label;
        speedSelect.appendChild(opt);
      }
      speedSelect.addEventListener('change', () => this.pair?.setSpeed(Number(speedSelect.value)));
      cRight.appendChild(speedSelect);

      controls.append(cLeft, cRight);
      this.append(head, grid, controls);

      if (caption) {
        const cap = document.createElement('figcaption');
        cap.className = 'sim-plate-caption';
        cap.textContent = caption;
        this.appendChild(cap);
      }

      // Footer provenance
      const footer = document.createElement('div');
      footer.className = 'sim-plate-footer';

      this.provEl = document.createElement('span');
      this.provEl.className = 'sim-plate-provenance';
      this.provEl.textContent = 'Matched Seed · Lockstep Clock';

      const actions = document.createElement('div');
      actions.className = 'sim-plate-actions';
      const sandboxBase = this.getAttribute('sandbox-url') || 'index.html';

      this.leftSandboxEl = document.createElement('a');
      this.leftSandboxEl.className = 'sim-prov-btn';
      this.leftSandboxEl.href = sandboxBase;
      this.leftSandboxEl.textContent = 'Open A in Sandbox →';

      this.rightSandboxEl = document.createElement('a');
      this.rightSandboxEl.className = 'sim-prov-btn';
      this.rightSandboxEl.href = sandboxBase;
      this.rightSandboxEl.textContent = 'Open B in Sandbox →';

      actions.append(this.leftSandboxEl, this.rightSandboxEl);
      footer.append(this.provEl, actions);
      this.appendChild(footer);

      this.syncTabs();
    }

    private syncTabs(): void {
      this.tabTerritoryBtn.setAttribute('aria-pressed', String(this.viewMode === 'territory'));
      this.tabCampBtn.setAttribute('aria-pressed', String(this.viewMode === 'camp'));
    }

    private updateUI(): void {
      if (!this.leftInst || !this.rightInst) return;
      const l = this.leftInst;
      const r = this.rightInst;

      const lAtmo = l.getAtmosphere();
      const rAtmo = r.getAtmosphere();

      if (lAtmo.fireMode) {
        this.leftPaneEl.setAttribute('data-fire-mode', lAtmo.fireMode);
        this.leftStatEl.setAttribute('data-fire-mode', lAtmo.fireMode);
      }
      if (lAtmo.weather) this.leftPaneEl.setAttribute('data-weather', lAtmo.weather);

      if (rAtmo.fireMode) {
        this.rightPaneEl.setAttribute('data-fire-mode', rAtmo.fireMode);
        this.rightStatEl.setAttribute('data-fire-mode', rAtmo.fireMode);
      }
      if (rAtmo.weather) this.rightPaneEl.setAttribute('data-weather', rAtmo.weather);

      if (!this.getAttribute('left-label')) {
        this.leftLabelEl.textContent =
          l.spec.name || (l.spec.scenario ? l.adapter.scenarios[l.spec.scenario]?.name : l.id) || l.id;
      }
      if (!this.getAttribute('right-label')) {
        this.rightLabelEl.textContent =
          r.spec.name || (r.spec.scenario ? r.adapter.scenarios[r.spec.scenario]?.name : r.id) || r.id;
      }

      const lMetrics = l.getMetrics();
      const rMetrics = r.getMetrics();
      const lUp = typeof lMetrics.uptime === 'number' ? `${(lMetrics.uptime * 100).toFixed(0)}%` : '—';
      const rUp = typeof rMetrics.uptime === 'number' ? `${(rMetrics.uptime * 100).toFixed(0)}%` : '—';
      this.leftStatEl.textContent = `${lAtmo.fireMode ?? 'LIT'} · ${lUp}`;
      this.rightStatEl.textContent = `${rAtmo.fireMode ?? 'LIT'} · ${rUp}`;

      this.clockEl.textContent = `Day ${l.getClockDay()} · ${l.getTimeString()} (Seed ${l.spec.seed})`;
      this.playBtn.textContent = this.pair?.playing ? '❚❚ Pause Both' : '▶ Play Both';
      this.provEl.textContent = `Matched Seed ${l.spec.seed} · A #${l.getHash()} · B #${r.getHash()}`;

      const sandboxBase = this.getAttribute('sandbox-url') || 'index.html';
      this.leftSandboxEl.href = buildSandboxUrl(l.getLiveSpec(), sandboxBase);
      this.rightSandboxEl.href = buildSandboxUrl(r.getLiveSpec(), sandboxBase);

      this.renderCanvases();
    }

    private renderCanvases(): void {
      const theme = detectCurrentTheme(this);
      const tSec = typeof performance !== 'undefined' ? performance.now() / 1000 : 0;
      if (this.leftInst && this.leftCanvas) {
        this.leftInst.adapter.renderView(this.leftCanvas, this.leftInst.state, this.viewMode, theme, tSec, null);
      }
      if (this.rightInst && this.rightCanvas) {
        this.rightInst.adapter.renderView(this.rightCanvas, this.rightInst.state, this.viewMode, theme, tSec, null);
      }
    }
  }

  // =========================================================================
  // 8. <sim-action>
  // =========================================================================
  class SimActionElement extends HTMLElement {
    private unsubs: (() => void)[] = [];
    private btnEl: HTMLButtonElement | null = null;
    private linkEl: HTMLAnchorElement | null = null;
    private targetIds: string[] = [];

    connectedCallback(): void {
      this.classList.add('sim-action');
      const forAttr = this.getAttribute('for') || '';
      this.targetIds = forAttr
        .split(/[\s,]+/)
        .map((s) => s.trim())
        .filter(Boolean);

      const actionType = this.getAttribute('action') || 'reset';
      const label = this.getAttribute('label') || this.textContent?.trim() || this.defaultLabel(actionType);
      const variant = this.getAttribute('variant') || '';

      if (!this.btnEl && !this.linkEl) {
        this.textContent = '';
        if (actionType === 'open-sandbox') {
          const a = document.createElement('a');
          a.className = `sim-action-btn${variant === 'primary' ? ' sim-btn-primary' : ''}`;
          a.href = this.getAttribute('sandbox-url') || 'index.html';
          a.textContent = label;
          this.linkEl = a;
          this.appendChild(a);
        } else {
          const btn = document.createElement('button');
          btn.type = 'button';
          btn.className = `sim-action-btn${variant === 'primary' ? ' sim-btn-primary' : ''}`;
          btn.textContent = label;
          btn.addEventListener('click', () => this.triggerAction());
          this.btnEl = btn;
          this.appendChild(btn);
        }
      }

      for (const id of this.targetIds) {
        const unsub = simStore.subscribeInstance(id, (inst) => this.syncState(inst));
        this.unsubs.push(unsub);
      }
    }

    disconnectedCallback(): void {
      for (const fn of this.unsubs) fn();
      this.unsubs = [];
    }

    private defaultLabel(actionType: string): string {
      const days = this.getAttribute('days');
      switch (actionType) {
        case 'rain':
          return `Rain (${days || '5'}d)`;
        case 'cold':
          return `Cold snap (${days || '5'}d)`;
        case 'douse':
          return 'Douse fire';
        case 'removePile':
          return 'Clear wood pile';
        case 'reset':
          return 'Reset';
        case 'open-sandbox':
          return 'Open in Sandbox →';
        default:
          return actionType;
      }
    }

    private buildActionPayload(): SimAction {
      const actionType = this.getAttribute('action') || 'reset';
      const daysAttr = this.getAttribute('days');
      const days = daysAttr !== null && Number.isFinite(Number(daysAttr)) ? Number(daysAttr) : undefined;
      const key = this.getAttribute('param') ?? this.getAttribute('key') ?? undefined;
      const value = parseScalarValue(this.getAttribute('value'));
      const overrides = parseJsonAttr<Record<string, number | boolean | string>>(this.getAttribute('overrides'));
      const scenario =
        actionType === 'scenario' ? (this.getAttribute('scenario') ?? (typeof value === 'string' ? value : undefined)) : undefined;

      const payload: SimAction = { type: actionType };
      if (days !== undefined) payload.days = days;
      if (key) payload.key = key;
      if (value !== undefined) payload.value = value;
      if (overrides) payload.overrides = overrides;
      if (scenario) payload.scenario = scenario;
      if (actionType === 'run-to') {
        payload.targetDay = days ?? (typeof value === 'number' ? value : undefined);
      }
      return payload;
    }

    private triggerAction(): void {
      const payload = this.buildActionPayload();
      const replay = this.hasAttribute('replay');
      const targets = this.targetIds
        .map((id) => simStore.getInstance(id))
        .filter((inst): inst is SimInstance => Boolean(inst));

      // If targets belong to a paired group and shock is dispatched, route cleanly
      const firstPair = targets.length === 2 && targets[0].pairedGroup && targets[0].pairedGroup === targets[1].pairedGroup
        ? targets[0].pairedGroup
        : null;
      if (firstPair && payload.type !== 'set' && payload.type !== 'scenario') {
        firstPair.dispatchAction(payload);
        return;
      }

      for (const inst of targets) {
        if (payload.type === 'set' && payload.key && (typeof payload.value === 'number' || typeof payload.value === 'boolean')) {
          inst.setParam(payload.key, payload.value, { replay });
        } else {
          inst.applyAction(payload, { replay });
          if (
            payload.type === 'rain' ||
            payload.type === 'cold' ||
            payload.type === 'illness' ||
            payload.type === 'douse' ||
            payload.type === 'removePile'
          ) {
            // Apply shock immediately on current tick so data-weather="rain" / data-fire-mode react right away
            if (!inst.isAtMaxDay()) {
              inst.stepTicks(1, false);
              if (!inst.playing) {
                const runDaysAfter = (payload.days ?? 5) + 20;
                inst.runFastToDay(Math.min(inst.maxDays, inst.getDay() + runDaysAfter));
              }
            }
          } else if (replay && payload.type === 'scenario') {
            const target = Number(this.getAttribute('run-to')) || 120;
            inst.runFastToDay(target);
          }
        }
      }
    }

    private syncState(inst: SimInstance): void {
      const actionType = this.getAttribute('action') || '';
      if (actionType === 'open-sandbox' && this.linkEl) {
        const sandboxBase = this.getAttribute('sandbox-url') || 'index.html';
        this.linkEl.href = buildSandboxUrl(inst.getLiveSpec(), sandboxBase);
        return;
      }
      if (!this.btnEl) return;

      if (actionType === 'scenario') {
        const targetSc = this.getAttribute('scenario') ?? this.getAttribute('value') ?? '';
        const active = inst.spec.scenario === targetSc;
        this.btnEl.setAttribute('data-active', String(active));
        this.btnEl.setAttribute('aria-pressed', String(active));
      } else if (actionType === 'set') {
        const cfg = inst.getConfig();
        const overrides = parseJsonAttr<Record<string, number | boolean | string>>(this.getAttribute('overrides'));
        if (overrides) {
          const match = Object.entries(overrides).every(([k, v]) => cfg[k] === v);
          this.btnEl.setAttribute('data-active', String(match));
          this.btnEl.setAttribute('aria-pressed', String(match));
        } else {
          const key = this.getAttribute('param') ?? this.getAttribute('key');
          const val = parseScalarValue(this.getAttribute('value'));
          if (key && val !== undefined) {
            const match = cfg[key] === val;
            this.btnEl.setAttribute('data-active', String(match));
            this.btnEl.setAttribute('aria-pressed', String(match));
          }
        }
      }
    }
  }

  // =========================================================================
  // 9. <sim-gate>
  // =========================================================================
  class SimGateElement extends HTMLElement {
    private unsub: (() => void) | null = null;
    private currentInst: SimInstance | null = null;
    private ast: ExprNode | null = null;
    private unlocked = false;

    private statusTitleEl!: HTMLDivElement;
    private progressEl!: HTMLDivElement;
    private contentEl!: HTMLDivElement;

    connectedCallback(): void {
      if (!this.contentEl) {
        this.buildSkeleton();
      }
      const whenExpr = this.getAttribute('when') || '';
      if (whenExpr.trim()) {
        try {
          this.ast = parseExpression(whenExpr);
        } catch {
          this.ast = null;
          this.progressEl.textContent = 'Invalid condition expression';
        }
      }

      const targetId = this.getAttribute('for') || '';
      if (targetId) {
        this.unsub = simStore.subscribeInstance(targetId, (inst) => {
          this.currentInst = inst;
          this.evaluate(inst);
        });
      }
    }

    disconnectedCallback(): void {
      if (this.unsub) {
        this.unsub();
        this.unsub = null;
      }
    }

    private buildSkeleton(): void {
      this.classList.add('sim-gate');
      this.setAttribute('data-unlocked', 'false');
      this.setAttribute('data-revealed', 'false');

      // Capture existing author children without destroying live custom elements inside
      const existingNodes = Array.from(this.childNodes);

      const banner = document.createElement('div');
      banner.className = 'sim-gate-banner';

      const status = document.createElement('div');
      status.className = 'sim-gate-status';

      this.statusTitleEl = document.createElement('div');
      this.statusTitleEl.style.fontWeight = '700';
      this.statusTitleEl.textContent =
        this.getAttribute('label') || 'Field Note — Unlocks as the simulation reaches the threshold';

      this.progressEl = document.createElement('div');
      this.progressEl.className = 'sim-gate-progress';
      this.progressEl.textContent = 'Awaiting live threshold…';

      status.append(this.statusTitleEl, this.progressEl);

      const actions = document.createElement('div');
      actions.className = 'sim-gate-actions';

      const runFastBtn = document.createElement('button');
      runFastBtn.type = 'button';
      runFastBtn.className = 'sim-btn sim-btn-primary';
      runFastBtn.textContent = 'Run fast';
      runFastBtn.addEventListener('click', () => this.runFastUntilUnlocked());

      const revealBtn = document.createElement('button');
      revealBtn.type = 'button';
      revealBtn.className = 'sim-btn';
      revealBtn.textContent = 'Reveal now';
      revealBtn.addEventListener('click', () => this.unlock('Revealed by reader'));

      actions.append(runFastBtn, revealBtn);
      banner.append(status, actions);

      this.contentEl = document.createElement('div');
      this.contentEl.className = 'sim-gate-content';
      for (const node of existingNodes) {
        this.contentEl.appendChild(node);
      }

      this.append(banner, this.contentEl);
    }

    private runFastUntilUnlocked(): void {
      const inst = this.currentInst;
      if (!inst || this.unlocked) return;
      const attrRunTo = Number(this.getAttribute('run-to'));
      const exprDay = this.ast ? extractDayTarget(this.ast) : null;
      const targetDay =
        Number.isFinite(attrRunTo) && attrRunTo > 0
          ? attrRunTo
          : exprDay !== null
            ? Math.max(exprDay, inst.getDay() + 30)
            : Math.min(inst.maxDays, inst.getDay() + 90);
      inst.runFastToDay(Math.min(targetDay, inst.maxDays));
    }

    private unlock(reason: string): void {
      if (this.unlocked) return;
      this.unlocked = true;
      this.setAttribute('data-unlocked', 'true');
      this.setAttribute('data-revealed', 'true');
      this.progressEl.textContent = `✓ ${reason}`;
    }

    private evaluate(inst: SimInstance): void {
      if (this.unlocked || !this.ast) return;
      const vars = inst.getMetrics();
      const matched = evaluateExpression(this.ast, vars);
      if (matched) {
        this.unlock(`Observed at Day ${inst.getDay()} (Seed ${inst.spec.seed})`);
      } else {
        this.progressEl.textContent = describeExpressionProgress(this.ast, vars);
      }
    }
  }

  // =========================================================================
  // 10. <sim-card> — two-line drop-in standalone embeddable card
  // =========================================================================
  class SimCardElement extends HTMLElement {
    private built = false;

    connectedCallback(): void {
      if (this.built) return;
      this.built = true;
      this.classList.add('sim-card');

      const cardId = this.getAttribute('id') ? `${this.getAttribute('id')}-model` : `sim-card-${++autoIdCounter}`;
      const specAttr = this.getAttribute('spec');
      const decoded = specAttr ? decodeSimSpecHash(specAttr) : null;

      const model = this.getAttribute('model') || decoded?.model || 'hearthkeeper';
      const scenario = this.getAttribute('scenario') || decoded?.scenario || 'criticism-firelit';
      const view = this.getAttribute('view') || 'camp';
      const seed = this.getAttribute('seed') || String(decoded?.seed ?? 1);
      const allow = this.getAttribute('allow') ?? decoded?.constraints?.allow?.join(',') ?? '';
      const bounds =
        this.getAttribute('bounds') ??
        (decoded?.constraints?.bounds
          ? Object.entries(decoded.constraints.bounds)
              .map(([k, [lo, hi]]) => `${k}:${lo}..${hi}`)
              .join(',')
          : '');
      const autorun = this.getAttribute('autorun') ?? (decoded?.days ? `day:${decoded.days}` : 'day:60');
      const maxDays = this.getAttribute('max-days') ?? String(decoded?.constraints?.maxDays ?? 730);
      const height = this.getAttribute('height') || '340';
      const chart = this.getAttribute('chart') || '';
      const plate = this.getAttribute('plate') || '';
      const caption = this.getAttribute('caption') || '';
      const theme = this.getAttribute('theme');

      const modelEl = document.createElement('sim-model');
      modelEl.setAttribute('id', cardId);
      modelEl.setAttribute('model', model);
      if (specAttr) modelEl.setAttribute('spec', specAttr);
      if (scenario) modelEl.setAttribute('scenario', scenario);
      modelEl.setAttribute('seed', seed);
      if (allow) modelEl.setAttribute('allow', allow);
      if (bounds) modelEl.setAttribute('bounds', bounds);
      if (this.hasAttribute('config')) modelEl.setAttribute('config', this.getAttribute('config')!);
      if (this.hasAttribute('shocks')) modelEl.setAttribute('shocks', this.getAttribute('shocks')!);
      if (autorun) modelEl.setAttribute('autorun', autorun);
      modelEl.setAttribute('max-days', maxDays);

      const viewEl = document.createElement('sim-view');
      viewEl.setAttribute('for', cardId);
      viewEl.setAttribute('view', view);
      viewEl.setAttribute('height', height);
      if (plate) viewEl.setAttribute('plate', plate);
      if (caption) viewEl.setAttribute('caption', caption);
      if (theme) viewEl.setAttribute('theme', theme);
      if (this.hasAttribute('sandbox-url')) {
        viewEl.setAttribute('sandbox-url', this.getAttribute('sandbox-url')!);
      }
      if (this.hasAttribute('embed-url')) {
        viewEl.setAttribute('embed-url', this.getAttribute('embed-url')!);
      }

      this.textContent = '';
      this.append(modelEl, viewEl);

      // Render constrained controls automatically for each allowed parameter
      const allowList = parseAllowAttr(allow || null);
      if (allowList && allowList.length > 0) {
        const ctrlWrap = document.createElement('div');
        ctrlWrap.className = 'sim-card-controls';
        for (const param of allowList) {
          const ctrl = document.createElement('sim-control');
          ctrl.setAttribute('for', cardId);
          ctrl.setAttribute('param', param);
          ctrlWrap.appendChild(ctrl);
        }
        this.appendChild(ctrlWrap);
      }

      if (chart) {
        const chartEl = document.createElement('sim-chart');
        chartEl.setAttribute('for', cardId);
        chartEl.setAttribute('chart', chart);
        chartEl.setAttribute('height', '210');
        if (theme) chartEl.setAttribute('theme', theme);
        this.appendChild(chartEl);
      }
    }
  }

  // =========================================================================
  // 11. <sim-embed-builder> — Interactive "Embed Anywhere" generator (Cap. VI)
  // =========================================================================
  class SimEmbedBuilderElement extends HTMLElement {
    private built = false;

    connectedCallback(): void {
      if (this.built) return;
      this.built = true;
      this.classList.add('sim-card', 'sim-embed-builder');

      const modelId = this.getAttribute('model') || 'hearthkeeper';
      const adapter = simStore.getAdapter(modelId);
      if (!adapter) {
        queueMicrotask(() => {
          if (this.isConnected) {
            this.built = false;
            this.connectedCallback();
          }
        });
        return;
      }

      const head = document.createElement('div');
      head.className = 'sim-plate-head';
      const headLeft = document.createElement('div');
      headLeft.className = 'sim-plate-head-left';
      const num = document.createElement('span');
      num.className = 'sim-plate-num';
      num.textContent = 'EMBED BUILDER';
      const title = document.createElement('span');
      title.className = 'sim-plate-title';
      title.textContent = 'Portable 2-Line Drop-In & <iframe> Generator';
      headLeft.append(num, title);
      head.appendChild(headLeft);

      const grid = document.createElement('div');
      grid.className = 'sim-embed-builder-grid';

      const scenarioSelect = document.createElement('select');
      for (const sc of Object.values(adapter.scenarios)) {
        const opt = document.createElement('option');
        opt.value = sc.id;
        opt.textContent = sc.name;
        if (sc.id === 'criticism-firelit') opt.selected = true;
        scenarioSelect.appendChild(opt);
      }
      const scLabel = document.createElement('label');
      scLabel.textContent = 'Scenario';
      scLabel.appendChild(scenarioSelect);

      const viewSelect = document.createElement('select');
      for (const [v, lbl] of [
        ['camp', 'Camp Hearth Rings'],
        ['territory', '2 km Woodland Territory'],
      ]) {
        const opt = document.createElement('option');
        opt.value = v;
        opt.textContent = lbl;
        viewSelect.appendChild(opt);
      }
      const viewLabel = document.createElement('label');
      viewLabel.textContent = 'Initial View';
      viewLabel.appendChild(viewSelect);

      const seedInput = document.createElement('input');
      seedInput.type = 'number';
      seedInput.min = '1';
      seedInput.max = '9999';
      seedInput.value = '1';
      const seedLabel = document.createElement('label');
      seedLabel.textContent = 'Seed';
      seedLabel.appendChild(seedInput);

      const allowSelect = document.createElement('select');
      for (const [val, lbl] of [
        ['seatPriority', 'Seat priority only'],
        ['woodStockKgPerHa', 'Wood density only'],
        ['criticismStrength,nightCooling', 'Criticism + night cooling'],
        ['rota,fireMaking', 'Rota + fire-making'],
        ['', 'View only (locked)'],
      ]) {
        const opt = document.createElement('option');
        opt.value = val;
        opt.textContent = lbl;
        allowSelect.appendChild(opt);
      }
      const allowLabel = document.createElement('label');
      allowLabel.textContent = 'Exposed Controls (allow)';
      allowLabel.appendChild(allowSelect);

      grid.append(scLabel, viewLabel, seedLabel, allowLabel);

      const snippetsWrap = document.createElement('div');
      snippetsWrap.style.padding = '0.75rem 0.85rem';

      const scriptBox = document.createElement('div');
      scriptBox.className = 'sim-snippet-box';
      const scriptHead = document.createElement('div');
      scriptHead.style.display = 'flex';
      scriptHead.style.justifyContent = 'space-between';
      scriptHead.style.alignItems = 'center';
      const sLbl = document.createElement('strong');
      sLbl.textContent = '1. Native Web Component (<script> + <sim-card>)';
      const copyScript = document.createElement('button');
      copyScript.type = 'button';
      copyScript.className = 'sim-btn';
      copyScript.textContent = 'Copy Script';
      scriptHead.append(sLbl, copyScript);
      const scriptPre = document.createElement('pre');
      scriptBox.append(scriptHead, scriptPre);

      const iframeBox = document.createElement('div');
      iframeBox.className = 'sim-snippet-box';
      const iframeHead = document.createElement('div');
      iframeHead.style.display = 'flex';
      iframeHead.style.justifyContent = 'space-between';
      iframeHead.style.alignItems = 'center';
      const iLbl = document.createElement('strong');
      iLbl.textContent = '2. Sandboxed <iframe> (Substack / Notion / CMS)';
      const copyIframe = document.createElement('button');
      copyIframe.type = 'button';
      copyIframe.className = 'sim-btn';
      copyIframe.textContent = 'Copy Iframe';
      iframeHead.append(iLbl, copyIframe);
      const iframePre = document.createElement('pre');
      iframeBox.append(iframeHead, iframePre);

      const footerActions = document.createElement('div');
      footerActions.className = 'sim-plate-footer';
      const openEmbed = document.createElement('a');
      openEmbed.className = 'sim-prov-btn';
      openEmbed.textContent = 'Preview Embed Page →';
      const openSandbox = document.createElement('a');
      openSandbox.className = 'sim-prov-btn';
      openSandbox.textContent = 'Open in Sandbox →';
      footerActions.append(openEmbed, openSandbox);

      snippetsWrap.append(scriptBox, iframeBox);
      this.append(head, grid, snippetsWrap, footerActions);

      const refresh = () => {
        const scId = scenarioSelect.value;
        const sc = adapter.scenarios[scId];
        const seed = Math.max(1, Math.floor(Number(seedInput.value) || 1));
        const allowList = parseAllowAttr(allowSelect.value || null);
        const spec: SimSpec = {
          model: adapter.id,
          version: adapter.version,
          scenario: scId,
          name: sc?.name,
          seed,
          days: 120,
          config: { ...(sc?.config ?? {}) },
          shocks: (sc?.shocks ?? []).map((s) => ({ ...s })),
          ...(allowList && allowList.length > 0 ? { constraints: { allow: allowList, maxDays: 730 } } : {}),
        };
        const out = buildEmbedSnippets(spec, {
          view: viewSelect.value,
          scriptSrc: this.getAttribute('script-src') || './hearthkeeper-embed.js',
          embedPage: this.getAttribute('embed-url') || './embed.html',
          sandboxPage: this.getAttribute('sandbox-url') || './index.html',
        });
        scriptPre.textContent = out.scriptSnippet;
        iframePre.textContent = out.iframeSnippet;
        openEmbed.href = out.embedUrl;
        openSandbox.href = out.sandboxUrl;
      };

      copyScript.addEventListener('click', async () => {
        await copyText(scriptPre.textContent || '');
        flashButtonLabel(copyScript, '✓ Copied');
      });
      copyIframe.addEventListener('click', async () => {
        await copyText(iframePre.textContent || '');
        flashButtonLabel(copyIframe, '✓ Copied');
      });

      scenarioSelect.addEventListener('change', refresh);
      viewSelect.addEventListener('change', refresh);
      seedInput.addEventListener('input', refresh);
      allowSelect.addEventListener('change', refresh);
      refresh();
    }
  }

  const registry: [string, CustomElementConstructor][] = [
    ['sim-model', SimModelElement],
    ['sim-value', SimValueElement],
    ['sim-result', SimResultElement],
    ['sim-control', SimControlElement],
    ['sim-view', SimViewElement],
    ['sim-chart', SimChartElement],
    ['sim-compare', SimCompareElement],
    ['sim-action', SimActionElement],
    ['sim-gate', SimGateElement],
    ['sim-card', SimCardElement],
    ['sim-embed-builder', SimEmbedBuilderElement],
  ];

  for (const [tag, ctor] of registry) {
    if (!customElements.get(tag)) {
      customElements.define(tag, ctor);
    }
  }
}
