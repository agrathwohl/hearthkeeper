import './style.css';
import {
  ARCHETYPE_NAMES,
  PARAM_DEFS,
  PARAM_KEYS,
  SCENARIOS,
  computeFirePrice,
  computeGini,
  computeStateHash,
  createSim,
  currentFirePowerKW,
  currentNightTempC,
  fairShare14Kg,
  findNearestWoodFromCamp,
  formatDaysCsv,
  formatTickTime,
  getScenario,
  isRaining,
  meanBelievedStandingOf,
  meanGrievanceHeld,
  neededFluxKWPerM2,
  parseRunSpec,
  radiantFluxKWPerM2,
  ringRadiusM,
  runDays,
  scheduleShockNow,
  serializeRunSpec,
  stepTick,
  type BooleanParamKey,
  type Config,
  type ConfigOverrides,
  type ParamStatus,
  type Shock,
  type ShockInput,
  type Sim,
  type SimEvent,
} from '../core';
import { ChartsRenderer } from './charts';
import { ARCHETYPE_COLORS, MapRenderer, getDayPhase, type MapViewMode, type ThemeMode } from './map';
import { decodeSimSpecHash, encodeSimSpecHash } from '../embed/store';

interface MechanismSpec {
  key: BooleanParamKey;
  label: string;
  code: string;
  warn?: boolean;
}

const MECHANISMS: MechanismSpec[] = [
  { key: 'kinship', label: 'Kinship helping', code: 'M1' },
  { key: 'matching', label: 'Matching (cond. coop)', code: 'M2' },
  { key: 'reputation', label: 'Reputation gossip', code: 'M3' },
  { key: 'criticism', label: 'Daytime criticism', code: 'M4' },
  { key: 'seatExclusion', label: 'Seat exclusion', code: 'M5' },
  { key: 'rota', label: 'Daily rota', code: 'M6' },
  { key: 'nightCooling', label: 'Fireside cooling', code: 'M7a' },
  { key: 'nightLearning', label: 'Fireside learning', code: 'M7b' },
  { key: 'nightTies', label: 'Fireside ties', code: 'M7c' },
  { key: 'fireMaking', label: 'Fire making', code: 'M8' },
  { key: 'bondingLiftsEffort', label: 'Bonding lifts effort', code: 'M9 · baked-in', warn: true },
];

type SidebarTab = 'controls' | 'charts' | 'inspector';

function byId<T extends HTMLElement>(id: string): T {
  const el = document.getElementById(id);
  if (!el) throw new Error(`Missing required DOM element #${id}`);
  return el as T;
}

function escapeHtml(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function clamp(v: number, lo: number, hi: number): number {
  return v < lo ? lo : v > hi ? hi : v;
}

function sliderToTargetTps(val: number): number {
  // Smooth log curve: 0 -> 6 ticks/s, 50 -> 147 ticks/s (~1d/s), 100 -> 3600 ticks/s (25d/s)
  return Math.round(6 * Math.pow(600, clamp(val, 0, 100) / 100));
}

function formatTps(tps: number): string {
  if (tps >= 1000) return `${(tps / 1000).toFixed(1)}k t/s`;
  return `${Math.round(tps)} t/s`;
}

function triggerDownload(filename: string, content: string, mime: string): void {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

interface UrlSimSpec {
  model?: string;
  version?: number;
  scenario?: string;
  config?: Record<string, unknown>;
  overrides?: Record<string, unknown>;
  seed?: number;
  shocks?: Shock[];
  days?: number;
  day?: number;
  targetDay?: number;
  view?: MapViewMode;
  compare?: { left?: string; right?: string; seed?: number };
}

function encodeUrlSpecHash(spec: UrlSimSpec): string {
  return encodeSimSpecHash({
    model: spec.model ?? 'hearthkeeper',
    version: spec.version ?? 2,
    ...(spec.scenario ? { scenario: spec.scenario } : {}),
    config: spec.config ?? {},
    seed: spec.seed ?? 1,
    shocks: (spec.shocks ?? []) as Array<{ tick: number; type: string; [k: string]: unknown }>,
    ...(spec.days ? { days: spec.days } : {}),
  });
}

function decodeUrlSpec(hash: string, search: string): UrlSimSpec | null {
  const fromEmbed = decodeSimSpecHash(hash);
  if (fromEmbed) {
    const params = new URLSearchParams(search);
    const viewRaw = params.get('view');
    return {
      model: fromEmbed.model,
      version: fromEmbed.version,
      scenario: fromEmbed.scenario,
      config: fromEmbed.config,
      seed: fromEmbed.seed,
      shocks: fromEmbed.shocks as Shock[],
      days: fromEmbed.days,
      view: viewRaw === 'camp' || viewRaw === 'territory' ? viewRaw : undefined,
    };
  }

  const params = new URLSearchParams(search);
  const scenario = params.get('scenario') ?? undefined;
  const seedRaw = params.get('seed');
  const viewRaw = params.get('view');
  const daysRaw = params.get('days') ?? params.get('day');
  if (!scenario && !seedRaw && !viewRaw && !daysRaw) return null;

  return {
    model: 'hearthkeeper',
    version: 2,
    scenario,
    seed: seedRaw ? Math.max(1, Math.floor(Number(seedRaw) || 1)) : undefined,
    view: viewRaw === 'camp' || viewRaw === 'territory' ? viewRaw : undefined,
    days: daysRaw ? Math.max(0, Math.floor(Number(daysRaw) || 0)) : undefined,
  };
}

class HearthkeeperApp {
  private scenarioId = SCENARIOS[0].id;
  private seed = 1;
  private initialOverrides: ConfigOverrides = {};
  private initialShocks: Shock[] = [];
  private sim: Sim;

  private view: MapViewMode = 'territory';
  private theme: ThemeMode = 'dark';
  private activeTab: SidebarTab = 'controls';
  private selectedAgentId: number | null = null;
  private playing = false;
  private targetTps = sliderToTargetTps(35);
  private measuredTps = 0;

  private logFilter = 'all';
  private assumptionsFilter: 'all' | ParamStatus = 'all';
  private assumptionsQuery = '';

  private mapRenderer: MapRenderer;
  private chartsRenderer: ChartsRenderer;

  private lastFrameMs = 0;
  private tickCarry = 0;
  private lastUiSyncMs = 0;
  private tpsWindowStartMs = 0;
  private tpsWindowTicks = 0;
  private toastTimer = 0;

  // Cached DOM references
  private m9Banner = byId<HTMLDivElement>('m9-banner');
  private hashValue = byId<HTMLElement>('hash-value');
  private themeIcon = byId<HTMLElement>('theme-icon');
  private themeLabel = byId<HTMLElement>('theme-label');

  private viewTerritoryBtn = byId<HTMLButtonElement>('view-territory');
  private viewCampBtn = byId<HTMLButtonElement>('view-camp');
  private pillClock = byId<HTMLElement>('pill-clock');
  private pillFire = byId<HTMLElement>('pill-fire');
  private pillWeather = byId<HTMLElement>('pill-weather');

  private mapCanvas = byId<HTMLCanvasElement>('map-canvas');
  private mapTooltip = byId<HTMLDivElement>('map-tooltip');
  private selectedBanner = byId<HTMLDivElement>('selected-banner');
  private selectedBannerText = byId<HTMLElement>('selected-banner-text');

  private playBtn = byId<HTMLButtonElement>('btn-play');
  private seedInput = byId<HTMLInputElement>('input-seed');
  private speedInput = byId<HTMLInputElement>('input-speed');
  private speedReadout = byId<HTMLElement>('speed-readout');

  private kpiUptime = byId<HTMLElement>('kpi-uptime');
  private kpiPile = byId<HTMLElement>('kpi-pile');
  private kpiBare = byId<HTMLElement>('kpi-bare');
  private kpiSocial = byId<HTMLElement>('kpi-social');

  private logCard = byId<HTMLDivElement>('log-card');
  private logCount = byId<HTMLElement>('log-count');
  private queuedBadge = byId<HTMLElement>('queued-badge');
  private logFilterEl = byId<HTMLSelectElement>('log-filter');
  private logToggleBtn = byId<HTMLButtonElement>('btn-toggle-log');
  private logList = byId<HTMLDivElement>('event-log-list');

  private tabControlsBtn = byId<HTMLButtonElement>('tab-controls');
  private tabChartsBtn = byId<HTMLButtonElement>('tab-charts');
  private tabInspectorBtn = byId<HTMLButtonElement>('tab-inspector');
  private panelControls = byId<HTMLDivElement>('panel-controls');
  private panelCharts = byId<HTMLDivElement>('panel-charts');
  private panelInspector = byId<HTMLDivElement>('panel-inspector');

  private scenarioSelect = byId<HTMLSelectElement>('select-scenario');
  private scenarioIdTag = byId<HTMLElement>('scenario-id-tag');
  private scenarioDesc = byId<HTMLElement>('scenario-desc');

  private priceNeedTag = byId<HTMLElement>('price-need-tag');
  private priceDist = byId<HTMLElement>('price-dist');
  private priceCost = byId<HTMLElement>('price-cost');
  private priceTrips = byId<HTMLElement>('price-trips');
  private priceValue = byId<HTMLElement>('price-value');

  private mechContainer = byId<HTMLDivElement>('mechanism-toggles');
  private mechInputs = new Map<BooleanParamKey, { input: HTMLInputElement; label: HTMLLabelElement }>();

  private sliderSeatPriority = byId<HTMLInputElement>('slider-seatPriority');
  private valSeatPriority = byId<HTMLElement>('val-seatPriority');
  private sliderCritStrength = byId<HTMLInputElement>('slider-criticismStrength');
  private valCritStrength = byId<HTMLElement>('val-criticismStrength');

  private sliderGroupSize = byId<HTMLInputElement>('slider-groupSize');
  private valGroupSize = byId<HTMLElement>('val-groupSize');
  private sliderWoodStock = byId<HTMLInputElement>('slider-woodStockKgPerHa');
  private valWoodStock = byId<HTMLElement>('val-woodStockKgPerHa');
  private sliderNightTemp = byId<HTMLInputElement>('slider-nightAirTempC');
  private valNightTemp = byId<HTMLElement>('val-nightAirTempC');
  private sliderLoadKg = byId<HTMLInputElement>('slider-loadKg');
  private valLoadKg = byId<HTMLElement>('val-loadKg');

  private shockRainDays = byId<HTMLInputElement>('shock-rain-days');
  private shockColdDays = byId<HTMLInputElement>('shock-cold-days');
  private shockIllTarget = byId<HTMLSelectElement>('shock-ill-target');
  private shocksCountTag = byId<HTMLElement>('shocks-count-tag');
  private importFileInput = byId<HTMLInputElement>('input-import-file');

  private selectAgentEl = byId<HTMLSelectElement>('select-agent');
  private inspectorContent = byId<HTMLDivElement>('inspector-content');

  private assumptionsModal = byId<HTMLDivElement>('assumptions-modal');
  private assumptionsSearch = byId<HTMLInputElement>('assumptions-search');
  private assumptionsTbody = byId<HTMLTableSectionElement>('assumptions-tbody');
  private toastEl = byId<HTMLDivElement>('toast');

  // Side-by-side A/B Compare state
  private compareModal = byId<HTMLDivElement>('compare-modal');
  private cmpSelectA = byId<HTMLSelectElement>('cmp-select-a');
  private cmpSelectB = byId<HTMLSelectElement>('cmp-select-b');
  private cmpSeedInput = byId<HTMLInputElement>('cmp-seed');
  private cmpClock = byId<HTMLElement>('cmp-clock');
  private cmpPlayBtn = byId<HTMLButtonElement>('cmp-play');
  private cmpViewCampBtn = byId<HTMLButtonElement>('cmp-view-camp');
  private cmpViewTerrBtn = byId<HTMLButtonElement>('cmp-view-territory');
  private cmpPaneA = byId<HTMLDivElement>('cmp-pane-a');
  private cmpPaneB = byId<HTMLDivElement>('cmp-pane-b');
  private cmpFireA = byId<HTMLElement>('cmp-fire-a');
  private cmpFireB = byId<HTMLElement>('cmp-fire-b');
  private cmpKpisA = byId<HTMLDivElement>('cmp-kpis-a');
  private cmpKpisB = byId<HTMLDivElement>('cmp-kpis-b');
  private cmpRenderA: MapRenderer;
  private cmpRenderB: MapRenderer;
  private cmpSimA: Sim;
  private cmpSimB: Sim;
  private cmpView: MapViewMode = 'camp';
  private cmpPlaying = false;
  private cmpTickCarry = 0;

  constructor() {
    this.sim = this.createScenarioSim(this.scenarioId, this.seed);
    this.mapRenderer = new MapRenderer(this.mapCanvas);
    this.chartsRenderer = new ChartsRenderer({
      uptimeCanvas: byId<HTMLCanvasElement>('chart-uptime'),
      traitsCanvas: byId<HTMLCanvasElement>('chart-traits'),
      woodCanvas: byId<HTMLCanvasElement>('chart-wood'),
      wellbeingCanvas: byId<HTMLCanvasElement>('chart-wellbeing'),
      giniBadge: document.getElementById('chart-gini-badge'),
    });

    this.cmpRenderA = new MapRenderer(byId<HTMLCanvasElement>('cmp-canvas-a'));
    this.cmpRenderB = new MapRenderer(byId<HTMLCanvasElement>('cmp-canvas-b'));
    const scDark = getScenario('criticism-dark');
    const scLit = getScenario('criticism-firelit');
    this.cmpSimA = createSim(scDark.overrides, 3, scDark.shocks ?? []);
    this.cmpSimB = createSim(scLit.overrides, 3, scLit.shocks ?? []);

    this.buildStaticDom();
    this.bindEvents();
    this.speedReadout.textContent = formatTps(this.targetTps);
    this.hydrateFromLocation(false);
    this.syncControlsFromSim();
    this.syncAgentDropdown();
    this.refreshAllUi(true);
    this.exposeDebugApi();
    this.startLoop();
  }

  private createScenarioSim(id: string, seed: number): Sim {
    const sc = getScenario(id);
    this.scenarioId = sc.id;
    this.initialOverrides = { ...sc.overrides };
    this.initialShocks = sc.shocks ? sc.shocks.map((s) => ({ ...s })) : [];
    return createSim(this.initialOverrides, seed, this.initialShocks);
  }

  /** Effective config overlaying any queued-but-unapplied 'set' shocks at current sim.tick. */
  private getEffectiveConfig(): Config {
    const eff = { ...this.sim.config } as Record<string, unknown>;
    for (let i = this.sim.nextShockIdx; i < this.sim.shocks.length; i++) {
      const s = this.sim.shocks[i];
      if (s.tick > this.sim.tick) break;
      if (s.type === 'set') eff[s.key] = s.value;
    }
    return eff as Config;
  }

  /** Count shocks queued at or before current tick waiting for next stepTick. */
  private getQueuedShocksNow(): Shock[] {
    const list: Shock[] = [];
    for (let i = this.sim.nextShockIdx; i < this.sim.shocks.length; i++) {
      const s = this.sim.shocks[i];
      if (s.tick <= this.sim.tick) list.push(s);
      else break;
    }
    return list;
  }

  private buildStaticDom(): void {
    // Archetype legend below map
    const legendEl = byId<HTMLDivElement>('map-legend');
    legendEl.innerHTML =
      ARCHETYPE_NAMES.map(
        (name) =>
          `<span class="legend-item"><i class="legend-dot" style="background:${ARCHETYPE_COLORS[name]}"></i>${escapeHtml(name)}</span>`,
      ).join('') +
      `<span class="legend-item" style="margin-left:auto;opacity:0.8">Click any agent to inspect</span>`;

    // Scenario dropdown
    const scenarioOptions = SCENARIOS.map(
      (s) => `<option value="${escapeHtml(s.id)}">${escapeHtml(s.name)}</option>`,
    ).join('');
    this.scenarioSelect.innerHTML = scenarioOptions;
    this.scenarioSelect.value = this.scenarioId;

    this.cmpSelectA.innerHTML = scenarioOptions;
    this.cmpSelectB.innerHTML = scenarioOptions;
    this.cmpSelectA.value = 'criticism-dark';
    this.cmpSelectB.value = 'criticism-firelit';

    // Mechanism checkboxes
    this.mechContainer.innerHTML = '';
    for (const m of MECHANISMS) {
      const label = document.createElement('label');
      label.className = `mech-toggle${m.warn ? ' warn-toggle' : ''}`;
      label.title = PARAM_DEFS[m.key].note;

      const textWrap = document.createElement('span');
      textWrap.className = 'mech-toggle-label';
      textWrap.innerHTML = `<span class="mech-name">${escapeHtml(m.label)}</span><span class="mech-code">${escapeHtml(m.code)}</span>`;

      const input = document.createElement('input');
      input.type = 'checkbox';
      input.id = `toggle-${m.key}`;
      input.addEventListener('change', () => {
        this.applyNonStructuralControl(m.key, input.checked);
      });

      label.append(textWrap, input);
      this.mechContainer.appendChild(label);
      this.mechInputs.set(m.key, { input, label });
    }
  }

  private bindEvents(): void {
    // Theme toggle
    byId<HTMLButtonElement>('btn-theme').addEventListener('click', () => {
      this.setTheme(this.theme === 'dark' ? 'light' : 'dark');
    });

    // Copy hash
    byId<HTMLButtonElement>('btn-hash').addEventListener('click', () => {
      const h = computeStateHash(this.sim);
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(h).then(
          () => this.showToast(`Copied state hash ${h}`),
          () => this.showToast(`State hash: ${h}`),
        );
      } else {
        this.showToast(`State hash: ${h}`);
      }
    });

    // Share Link
    byId<HTMLButtonElement>('btn-share-link').addEventListener('click', () => {
      const hash = this.buildCurrentShareHash();
      const base = window.location.href.split('#')[0];
      const url = `${base}${hash}`;
      try {
        window.history.replaceState(null, '', hash);
      } catch {
        // Ignore file:// history restrictions if any
      }
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(url).then(
          () => this.showToast(`Copied share link (${this.scenarioId} · seed ${this.seed} · day ${this.sim.days.length})`),
          () => this.showToast(`Updated URL hash (${this.scenarioId} · seed ${this.seed})`),
        );
      } else {
        this.showToast(`Updated URL hash (${this.scenarioId} · seed ${this.seed})`);
      }
    });

    // Side-by-side A/B Compare Modal
    byId<HTMLButtonElement>('btn-compare-mode').addEventListener('click', () => this.openCompare(true));
    byId<HTMLButtonElement>('btn-close-compare').addEventListener('click', () => this.openCompare(false));
    this.compareModal.addEventListener('click', (e) => {
      if (e.target === this.compareModal) this.openCompare(false);
    });
    this.cmpSelectA.addEventListener('change', () => this.resetCompare());
    this.cmpSelectB.addEventListener('change', () => this.resetCompare());
    this.cmpSeedInput.addEventListener('change', () => this.resetCompare());
    this.cmpPlayBtn.addEventListener('click', () => this.setComparePlaying(!this.cmpPlaying));
    byId<HTMLButtonElement>('cmp-step-1d').addEventListener('click', () => {
      this.setComparePlaying(false);
      runDays(this.cmpSimA, 1);
      runDays(this.cmpSimB, 1);
      this.refreshCompareUi();
    });
    byId<HTMLButtonElement>('cmp-step-30d').addEventListener('click', () => {
      this.setComparePlaying(false);
      runDays(this.cmpSimA, 30);
      runDays(this.cmpSimB, 30);
      this.refreshCompareUi();
    });
    byId<HTMLButtonElement>('cmp-rain-5d').addEventListener('click', () => {
      scheduleShockNow(this.cmpSimA, { type: 'rain', days: 5 });
      scheduleShockNow(this.cmpSimB, { type: 'rain', days: 5 });
      this.refreshCompareUi();
      this.showToast('Scheduled 5-day rainstorm in both A/B camps');
    });
    byId<HTMLButtonElement>('cmp-reset').addEventListener('click', () => this.resetCompare());
    this.cmpViewCampBtn.addEventListener('click', () => this.setCompareView('camp'));
    this.cmpViewTerrBtn.addEventListener('click', () => this.setCompareView('territory'));

    window.addEventListener('hashchange', () => {
      this.hydrateFromLocation(true);
    });

    // Assumptions modal
    byId<HTMLButtonElement>('btn-assumptions').addEventListener('click', () => this.openAssumptions(true));
    byId<HTMLButtonElement>('btn-close-assumptions').addEventListener('click', () => this.openAssumptions(false));
    this.assumptionsModal.addEventListener('click', (e) => {
      if (e.target === this.assumptionsModal) this.openAssumptions(false);
    });
    this.assumptionsSearch.addEventListener('input', () => {
      this.assumptionsQuery = this.assumptionsSearch.value.trim().toLowerCase();
      this.renderAssumptionsTable();
    });
    byId<HTMLDivElement>('assumptions-status-filters').addEventListener('click', (e) => {
      const btn = (e.target as HTMLElement).closest<HTMLButtonElement>('.fpill');
      if (!btn) return;
      const status = btn.dataset.status as 'all' | ParamStatus;
      this.assumptionsFilter = status;
      for (const el of document.querySelectorAll('#assumptions-status-filters .fpill')) {
        el.classList.toggle('active', el === btn);
      }
      this.renderAssumptionsTable();
    });

    // View mode toggle
    this.viewTerritoryBtn.addEventListener('click', () => this.setView('territory'));
    this.viewCampBtn.addEventListener('click', () => this.setView('camp'));

    // Sidebar tabs
    this.tabControlsBtn.addEventListener('click', () => this.setTab('controls'));
    this.tabChartsBtn.addEventListener('click', () => this.setTab('charts'));
    this.tabInspectorBtn.addEventListener('click', () => this.setTab('inspector'));

    // Transport buttons
    this.playBtn.addEventListener('click', () => this.setPlaying(!this.playing));
    byId<HTMLButtonElement>('btn-step-tick').addEventListener('click', () => {
      this.setPlaying(false);
      stepTick(this.sim);
      this.refreshAllUi(true);
    });
    byId<HTMLButtonElement>('btn-step-day').addEventListener('click', () => {
      this.setPlaying(false);
      runDays(this.sim, 1);
      this.refreshAllUi(true);
    });
    byId<HTMLButtonElement>('btn-step-30d').addEventListener('click', () => {
      this.setPlaying(false);
      runDays(this.sim, 30);
      this.refreshAllUi(true);
    });
    byId<HTMLButtonElement>('btn-reset').addEventListener('click', () => {
      this.resetRun();
    });

    this.seedInput.addEventListener('change', () => {
      const parsed = Math.max(1, Math.min(999999, Math.floor(Number(this.seedInput.value) || 1)));
      this.seed = parsed;
      this.seedInput.value = String(parsed);
      this.resetRun();
    });

    this.speedInput.addEventListener('input', () => {
      this.targetTps = sliderToTargetTps(Number(this.speedInput.value));
      if (!this.playing) this.speedReadout.textContent = formatTps(this.targetTps);
    });

    // Scenario select
    this.scenarioSelect.addEventListener('change', () => {
      this.loadScenario(this.scenarioSelect.value);
    });

    // Mechanism sliders (live update label on input, record shock on change)
    this.sliderSeatPriority.addEventListener('input', () => {
      this.valSeatPriority.textContent = Number(this.sliderSeatPriority.value).toFixed(2);
    });
    this.sliderSeatPriority.addEventListener('change', () => {
      this.applyNonStructuralControl('seatPriority', Number(this.sliderSeatPriority.value));
    });

    this.sliderCritStrength.addEventListener('input', () => {
      this.valCritStrength.textContent = Number(this.sliderCritStrength.value).toFixed(2);
    });
    this.sliderCritStrength.addEventListener('change', () => {
      this.applyNonStructuralControl('criticismStrength', Number(this.sliderCritStrength.value));
    });

    // World sliders: structural (restart) vs non-structural (live set shock)
    this.sliderGroupSize.addEventListener('input', () => {
      this.valGroupSize.textContent = this.sliderGroupSize.value;
    });
    this.sliderGroupSize.addEventListener('change', () => {
      this.applyStructuralControl('groupSize', Number(this.sliderGroupSize.value));
    });

    this.sliderWoodStock.addEventListener('input', () => {
      this.valWoodStock.textContent = this.sliderWoodStock.value;
    });
    this.sliderWoodStock.addEventListener('change', () => {
      this.applyStructuralControl('woodStockKgPerHa', Number(this.sliderWoodStock.value));
    });

    this.sliderNightTemp.addEventListener('input', () => {
      this.valNightTemp.textContent = `${this.sliderNightTemp.value}°C`;
    });
    this.sliderNightTemp.addEventListener('change', () => {
      this.applyNonStructuralControl('nightAirTempC', Number(this.sliderNightTemp.value));
    });

    this.sliderLoadKg.addEventListener('input', () => {
      this.valLoadKg.textContent = `${this.sliderLoadKg.value} kg`;
    });
    this.sliderLoadKg.addEventListener('change', () => {
      this.applyNonStructuralControl('loadKg', Number(this.sliderLoadKg.value));
    });

    // Shocks
    byId<HTMLButtonElement>('btn-shock-rain').addEventListener('click', () => {
      const days = clamp(Math.round(Number(this.shockRainDays.value) || 5), 1, 60);
      this.injectShock({ type: 'rain', days }, `Scheduled ${days}-day rainstorm`);
    });
    byId<HTMLButtonElement>('btn-shock-cold').addEventListener('click', () => {
      const days = clamp(Math.round(Number(this.shockColdDays.value) || 5), 1, 60);
      this.injectShock({ type: 'cold', days }, `Scheduled ${days}-day cold snap`);
    });
    byId<HTMLButtonElement>('btn-shock-ill').addEventListener('click', () => {
      const targetMode = this.shockIllTarget.value;
      const agentId = targetMode === 'selected' && this.selectedAgentId !== null ? this.selectedAgentId : undefined;
      const label = agentId !== undefined ? `Agent ${agentId} marked ill (5d)` : 'Random agent marked ill (5d)';
      this.injectShock({ type: 'illness', days: 5, ...(agentId !== undefined ? { agentId } : {}) }, label);
    });
    byId<HTMLButtonElement>('btn-shock-douse').addEventListener('click', () => {
      this.injectShock({ type: 'douse' }, 'Scheduled fire douse');
    });
    byId<HTMLButtonElement>('btn-shock-clear-pile').addEventListener('click', () => {
      this.injectShock({ type: 'removePile' }, 'Scheduled firewood pile clear');
    });

    // Export / Import
    byId<HTMLButtonElement>('btn-export-json').addEventListener('click', () => this.exportJson());
    byId<HTMLButtonElement>('btn-import-json').addEventListener('click', () => this.importFileInput.click());
    this.importFileInput.addEventListener('change', () => this.handleImportFile());
    byId<HTMLButtonElement>('btn-export-csv').addEventListener('click', () => this.exportCsv());

    // Map interaction (hover tooltip + click to inspect)
    this.mapCanvas.addEventListener('mousemove', (e) => {
      const rect = this.mapCanvas.getBoundingClientRect();
      const mx = e.clientX - rect.left;
      const my = e.clientY - rect.top;
      const info = this.mapRenderer.describePointAt(this.sim, this.view, mx, my);
      if (info) {
        this.mapTooltip.hidden = false;
        this.mapTooltip.textContent = info.text;
        const left = Math.min(rect.width - 230, mx + 14);
        const top = Math.max(8, my - 12);
        this.mapTooltip.style.left = `${Math.max(8, left)}px`;
        this.mapTooltip.style.top = `${top}px`;
        this.mapCanvas.style.cursor = info.agentId !== null ? 'pointer' : 'crosshair';
      } else {
        this.mapTooltip.hidden = true;
        this.mapCanvas.style.cursor = 'crosshair';
      }
    });
    this.mapCanvas.addEventListener('mouseleave', () => {
      this.mapTooltip.hidden = true;
    });
    this.mapCanvas.addEventListener('click', (e) => {
      const rect = this.mapCanvas.getBoundingClientRect();
      const hit = this.mapRenderer.pickAgentAt(e.clientX - rect.left, e.clientY - rect.top);
      if (hit !== null) {
        this.selectAgent(hit, true);
      }
    });

    byId<HTMLButtonElement>('btn-open-inspector').addEventListener('click', () => {
      this.setTab('inspector');
    });
    byId<HTMLButtonElement>('btn-clear-selected').addEventListener('click', () => {
      this.selectedAgentId = null;
      this.selectedBanner.hidden = true;
      this.refreshAllUi(true);
    });

    // Click wood bar chart to inspect agent
    byId<HTMLCanvasElement>('chart-wood').addEventListener('click', (e) => {
      const rect = (e.currentTarget as HTMLCanvasElement).getBoundingClientRect();
      const hit = this.chartsRenderer.pickWoodBarAgent(e.clientX - rect.left, e.clientY - rect.top);
      if (hit !== null) {
        this.selectAgent(hit, true);
      }
    });

    // Agent inspector select
    this.selectAgentEl.addEventListener('change', () => {
      const id = Number(this.selectAgentEl.value);
      if (Number.isFinite(id)) this.selectAgent(id, false);
    });

    // Event log controls
    this.logFilterEl.addEventListener('change', () => {
      this.logFilter = this.logFilterEl.value;
      this.renderEventLog();
    });
    this.logToggleBtn.addEventListener('click', () => {
      const collapsed = this.logCard.classList.toggle('collapsed');
      this.logToggleBtn.textContent = collapsed ? 'Expand' : 'Collapse';
    });

    // Keyboard shortcuts
    window.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        if (!this.assumptionsModal.hidden) {
          this.openAssumptions(false);
          return;
        }
        if (!this.compareModal.hidden) {
          this.openCompare(false);
          return;
        }
      }
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA') return;
      if (e.code === 'Space') {
        e.preventDefault();
        this.setPlaying(!this.playing);
      }
    });

    window.addEventListener('resize', () => {
      this.mapRenderer.render(this.sim, this.view, this.theme, this.selectedAgentId, performance.now() * 0.001);
      if (this.activeTab === 'charts') {
        this.chartsRenderer.renderAll(this.sim, this.theme, this.selectedAgentId);
      }
    });
  }

  private setTheme(theme: ThemeMode): void {
    this.theme = theme;
    document.documentElement.dataset.theme = theme;
    this.themeIcon.textContent = theme === 'dark' ? '☀' : '☾';
    this.themeLabel.textContent = theme === 'dark' ? 'Light' : 'Dark';
    this.mapRenderer.render(this.sim, this.view, this.theme, this.selectedAgentId, performance.now() * 0.001);
    if (this.activeTab === 'charts') {
      this.chartsRenderer.renderAll(this.sim, this.theme, this.selectedAgentId);
    }
  }

  private setView(view: MapViewMode): void {
    this.view = view;
    this.viewTerritoryBtn.classList.toggle('active', view === 'territory');
    this.viewTerritoryBtn.setAttribute('aria-selected', String(view === 'territory'));
    this.viewCampBtn.classList.toggle('active', view === 'camp');
    this.viewCampBtn.setAttribute('aria-selected', String(view === 'camp'));
    this.mapRenderer.render(this.sim, this.view, this.theme, this.selectedAgentId, performance.now() * 0.001);
  }

  private setTab(tab: SidebarTab): void {
    this.activeTab = tab;
    const tabs: [SidebarTab, HTMLButtonElement, HTMLDivElement][] = [
      ['controls', this.tabControlsBtn, this.panelControls],
      ['charts', this.tabChartsBtn, this.panelCharts],
      ['inspector', this.tabInspectorBtn, this.panelInspector],
    ];
    for (const [id, btn, panel] of tabs) {
      const on = id === tab;
      btn.classList.toggle('active', on);
      btn.setAttribute('aria-selected', String(on));
      panel.hidden = !on;
    }
    if (tab === 'charts') {
      requestAnimationFrame(() => this.chartsRenderer.renderAll(this.sim, this.theme, this.selectedAgentId));
    } else if (tab === 'inspector') {
      if (this.selectedAgentId === null && this.sim.agents.length > 0) {
        this.selectedAgentId = 0;
        this.selectAgentEl.value = '0';
      }
      this.renderInspector();
    }
  }

  private setPlaying(on: boolean): void {
    this.playing = on;
    this.playBtn.textContent = on ? '❚❚ Pause' : '▶ Play';
    this.playBtn.classList.toggle('playing', on);
    if (on) {
      this.lastFrameMs = performance.now();
      this.tpsWindowStartMs = this.lastFrameMs;
      this.tpsWindowTicks = 0;
      this.tickCarry = 0;
    } else {
      this.measuredTps = 0;
      this.speedReadout.textContent = formatTps(this.targetTps);
      this.refreshAllUi(true);
    }
  }

  private loadScenario(id: string, customSeed?: number): void {
    this.setPlaying(false);
    if (customSeed !== undefined) {
      this.seed = customSeed;
      this.seedInput.value = String(customSeed);
    }
    this.sim = this.createScenarioSim(id, this.seed);
    this.scenarioSelect.value = this.scenarioId;
    this.selectedAgentId = null;
    this.selectedBanner.hidden = true;
    this.syncControlsFromSim();
    this.syncAgentDropdown();
    this.refreshAllUi(true);
  }

  private resetRun(): void {
    this.setPlaying(false);
    this.sim = createSim(this.initialOverrides, this.seed, this.initialShocks);
    if (this.selectedAgentId !== null && this.selectedAgentId >= this.sim.agents.length) {
      this.selectedAgentId = null;
      this.selectedBanner.hidden = true;
    }
    this.syncControlsFromSim();
    this.syncAgentDropdown();
    this.refreshAllUi(true);
  }

  private applyNonStructuralControl<K extends keyof Config>(key: K, value: Config[K]): void {
    if (this.sim.tick === 0) {
      this.initialOverrides = { ...this.initialOverrides, [key]: value };
      this.sim = createSim(this.initialOverrides, this.seed, this.initialShocks);
    } else {
      // Avoid duplicate queued 'set' shocks for the same key at the exact same tick
      let updatedExisting = false;
      for (let i = this.sim.nextShockIdx; i < this.sim.shocks.length; i++) {
        const s = this.sim.shocks[i];
        if (s.tick > this.sim.tick) break;
        if (s.tick === this.sim.tick && s.type === 'set' && s.key === key) {
          s.value = value as number | boolean;
          updatedExisting = true;
          break;
        }
      }
      if (!updatedExisting) {
        scheduleShockNow(this.sim, { type: 'set', key, value: value as number | boolean });
      }
    }
    this.syncControlsFromSim();
    this.refreshAllUi(true);
  }

  private applyStructuralControl(key: 'groupSize' | 'woodStockKgPerHa', value: number): void {
    const eff = this.getEffectiveConfig();
    const nextOverrides: ConfigOverrides = { ...this.initialOverrides };
    // Preserve current non-structural switches when restarting on a structural slider change
    for (const m of MECHANISMS) nextOverrides[m.key] = eff[m.key];
    nextOverrides.seatPriority = eff.seatPriority;
    nextOverrides.criticismStrength = eff.criticismStrength;
    nextOverrides.nightAirTempC = eff.nightAirTempC;
    nextOverrides.loadKg = eff.loadKg;
    nextOverrides[key] = value;

    this.initialOverrides = nextOverrides;
    this.setPlaying(false);
    this.sim = createSim(this.initialOverrides, this.seed, this.initialShocks);
    if (this.selectedAgentId !== null && this.selectedAgentId >= this.sim.agents.length) {
      this.selectedAgentId = null;
      this.selectedBanner.hidden = true;
    }
    this.syncControlsFromSim();
    this.syncAgentDropdown();
    this.refreshAllUi(true);
    this.showToast(`Restarted run (${key} = ${value})`);
  }

  private injectShock(shock: ShockInput, label: string): void {
    scheduleShockNow(this.sim, shock);
    this.refreshAllUi(true);
    this.showToast(this.playing ? label : `${label} (applies next tick)`);
  }

  private selectAgent(id: number, switchToInspector: boolean): void {
    if (id < 0 || id >= this.sim.agents.length) return;
    this.selectedAgentId = id;
    this.selectAgentEl.value = String(id);
    if (switchToInspector) this.setTab('inspector');
    this.refreshAllUi(true);
  }

  private syncControlsFromSim(): void {
    const cfg = this.getEffectiveConfig();
    const sc = SCENARIOS.find((s) => s.id === this.scenarioId);
    this.scenarioIdTag.textContent = sc ? sc.id : 'custom';
    this.scenarioDesc.textContent = sc ? sc.description : 'Custom imported configuration.';

    // M9 warning banner
    this.m9Banner.hidden = !cfg.bondingLiftsEffort;

    for (const m of MECHANISMS) {
      const ref = this.mechInputs.get(m.key);
      if (!ref) continue;
      const on = Boolean(cfg[m.key]);
      ref.input.checked = on;
      ref.label.classList.toggle('checked', on);
    }

    this.sliderSeatPriority.value = String(cfg.seatPriority);
    this.valSeatPriority.textContent = cfg.seatPriority.toFixed(2);

    this.sliderCritStrength.value = String(cfg.criticismStrength);
    this.valCritStrength.textContent = cfg.criticismStrength.toFixed(2);

    this.sliderGroupSize.value = String(cfg.groupSize);
    this.valGroupSize.textContent = String(cfg.groupSize);

    this.sliderWoodStock.value = String(cfg.woodStockKgPerHa);
    this.valWoodStock.textContent = String(cfg.woodStockKgPerHa);

    this.sliderNightTemp.value = String(cfg.nightAirTempC);
    this.valNightTemp.textContent = `${cfg.nightAirTempC}°C`;

    this.sliderLoadKg.value = String(cfg.loadKg);
    this.valLoadKg.textContent = `${cfg.loadKg} kg`;

    this.shocksCountTag.textContent = `${this.sim.shocks.length} shock${this.sim.shocks.length === 1 ? '' : 's'}`;
  }

  private syncAgentDropdown(): void {
    const opts = this.sim.agents
      .map((a) => `<option value="${a.id}">Agent ${a.id} · ${escapeHtml(a.archetype)} (Fam ${a.familyId + 1})</option>`)
      .join('');
    this.selectAgentEl.innerHTML = opts;
    if (this.selectedAgentId !== null && this.selectedAgentId < this.sim.agents.length) {
      this.selectAgentEl.value = String(this.selectedAgentId);
    }
  }

  private refreshAllUi(forceHeavy: boolean): void {
    const sim = this.sim;
    const cfg = this.getEffectiveConfig();
    const { day, time } = formatTickTime(sim.tick, sim.config.ticksPerHour);
    const phase = getDayPhase(sim);

    // Topbar & status pills
    this.m9Banner.hidden = !cfg.bondingLiftsEffort;
    this.pillClock.textContent = `Day ${day} · ${time} · ${phase}`;

    const pKW = currentFirePowerKW(sim.fire, sim.config);
    this.pillFire.dataset.mode = sim.fire.mode;
    this.pillFire.textContent =
      sim.fire.mode === 'LIT'
        ? `LIT · ${pKW.toFixed(1)} kW`
        : sim.fire.mode === 'BANKED'
          ? `BANKED · ${sim.fire.fuelKg.toFixed(1)} kg`
          : sim.fire.mode === 'EMBERS'
            ? `EMBERS · ${sim.fire.emberHoursLeft.toFixed(1)}h`
            : 'OUT';

    const temp = Math.round(currentNightTempC(sim));
    const rain = isRaining(sim);
    const cold = sim.tick < sim.coldUntilTick;
    this.pillWeather.className = `pill pill-weather${rain ? ' rain' : cold ? ' cold' : ''}`;
    this.pillWeather.textContent = `${temp}°C · ${rain ? 'Rain' : cold ? 'Cold snap' : 'Clear'}`;

    // Hash
    this.hashValue.textContent = computeStateHash(sim);

    // Selected agent map pill
    if (this.selectedAgentId !== null && sim.agents[this.selectedAgentId]) {
      const a = sim.agents[this.selectedAgentId];
      this.selectedBanner.hidden = false;
      this.selectedBannerText.textContent = `Agent ${a.id} · ${a.archetype} · Ring ${a.seatRing} · ${a.task.replace(/_/g, ' ').toLowerCase()}`;
    } else {
      this.selectedBanner.hidden = true;
    }

    // KPI strip
    const days = sim.days;
    if (days.length > 0) {
      const win = Math.min(30, days.length);
      let upSum = 0;
      for (let i = days.length - win; i < days.length; i++) upSum += days[i].uptime;
      this.kpiUptime.textContent = `${((upSum / win) * 100).toFixed(1)}%`;
    } else {
      this.kpiUptime.textContent = '—';
    }
    this.kpiPile.textContent = `${sim.pileKg.toFixed(1)} kg`;

    const nearCell = findNearestWoodFromCamp(sim.grid, cfg.loadKg);
    const bareM = nearCell >= 0 ? sim.grid.distFromCamp[nearCell] : sim.config.worldSizeM * 0.5;
    this.kpiBare.textContent = `${Math.round(bareM)} m`;

    const gini = computeGini(sim.agents.map((a) => a.delivered14Kg));
    const lastGriev = days.length > 0 ? days[days.length - 1].meanGrievance : 0;
    this.kpiSocial.textContent = `${gini.toFixed(2)} / ${lastGriev.toFixed(2)}`;

    // Price of the Fire live card
    const price = computeFirePrice(cfg, bareM);
    this.priceNeedTag.textContent = `~${price.dailyNeedKg.toFixed(0)} kg/day`;
    this.priceDist.textContent = `${Math.round(price.tripDistanceM)} m`;
    this.priceCost.textContent = `${price.tripHours.toFixed(2)} h · ${Math.round(price.tripNetKcal)} kcal`;
    this.priceTrips.textContent = `${price.dailyTripsNeeded.toFixed(1)} trips/d`;
    this.priceValue.textContent = `${Math.round(price.privateLitNightKcal)} kcal (${price.privateLitNightForageHours.toFixed(1)}h)`;

    this.shocksCountTag.textContent = `${sim.shocks.length} shock${sim.shocks.length === 1 ? '' : 's'}`;

    if (forceHeavy) {
      this.renderEventLog();
      if (this.activeTab === 'charts') {
        this.chartsRenderer.renderAll(sim, this.theme, this.selectedAgentId);
      } else if (this.activeTab === 'inspector') {
        this.renderInspector();
      }
      if (!this.assumptionsModal.hidden) {
        this.renderAssumptionsTable();
      }
    }

    this.mapRenderer.render(sim, this.view, this.theme, this.selectedAgentId, performance.now() * 0.001);
  }

  private renderEventLog(): void {
    const queued = this.getQueuedShocksNow();
    this.queuedBadge.hidden = queued.length === 0;
    this.queuedBadge.textContent = `${queued.length} queued`;

    const events = this.sim.events;
    this.logCount.textContent = String(events.length);

    const rows: string[] = [];
    const { day: curDay, time: curTime } = formatTickTime(this.sim.tick, this.sim.config.ticksPerHour);

    for (let i = queued.length - 1; i >= 0; i--) {
      const q = queued[i];
      const text =
        q.type === 'set'
          ? `Queued: set ${String(q.key)} = ${String(q.value)} (next tick)`
          : q.type === 'rain'
            ? `Queued: rain for ${q.days} days (next tick)`
            : q.type === 'cold'
              ? `Queued: cold snap for ${q.days} days (next tick)`
              : q.type === 'illness'
                ? `Queued: illness (${q.days}d${q.agentId !== undefined ? `, agent ${q.agentId}` : ''})`
                : q.type === 'douse'
                  ? 'Queued: douse fire (next tick)'
                  : 'Queued: clear firewood pile (next tick)';
      rows.push(
        `<div class="event-row"><span class="event-ts">D${curDay} ${curTime}</span><span class="event-kind queued">queued</span><span>${escapeHtml(text)}</span></div>`,
      );
    }

    const filtered: SimEvent[] =
      this.logFilter === 'all' ? events : events.filter((e) => e.kind === this.logFilter);

    const limit = Math.min(filtered.length, 80);
    for (let i = filtered.length - 1; i >= filtered.length - limit; i--) {
      const ev = filtered[i];
      rows.push(
        `<div class="event-row"><span class="event-ts">D${ev.day} ${ev.time}</span><span class="event-kind ${ev.kind}">${ev.kind}</span><span>${escapeHtml(ev.text)}</span></div>`,
      );
    }

    this.logList.innerHTML =
      rows.length > 0 ? rows.join('') : '<div class="empty-note">No matching events yet.</div>';
  }

  private renderInspector(): void {
    const sim = this.sim;
    if (this.selectedAgentId === null || !sim.agents[this.selectedAgentId]) {
      this.inspectorContent.innerHTML =
        '<div class="empty-note">Click any agent on the map or choose one above to inspect traits, standing, grievances, and social ties.</div>';
      return;
    }

    const a = sim.agents[this.selectedAgentId];
    const cfg = sim.config;
    const n = sim.agents.length;
    const color = ARCHETYPE_COLORS[a.archetype] || '#e8853a';
    const fs = fairShare14Kg(sim);

    // Count kin
    let kinCount = 0;
    for (let j = 0; j < n; j++) {
      if (j !== a.id && sim.relatedness[a.id * n + j] > 0) kinCount++;
    }

    const energyPct = clamp((a.energyKcal / cfg.energyCapKcal) * 100, 0, 100);
    const woodPct = clamp((a.delivered14Kg / Math.max(1, fs)) * 100, 0, 200);
    const standing = meanBelievedStandingOf(sim, a.id);
    const meanGriev = meanGrievanceHeld(sim, a.id);

    const pKW = currentFirePowerKW(sim.fire, cfg);
    const isUp = sim.fire.mode === 'LIT' || sim.fire.mode === 'BANKED';
    const dRing = ringRadiusM(a.seatRing, cfg);
    const flux = isUp ? radiantFluxKWPerM2(sim.fire.mode === 'BANKED' ? pKW * 2.5 : pKW, dRing, cfg.radiantFraction) : 0;
    const needFlux = neededFluxKWPerM2(currentNightTempC(sim), cfg);
    const comfortPct = needFlux > 1e-6 ? clamp((flux / needFlux) * 100, 0, 100) : 100;

    // Traits list
    const traitSpecs: { name: string; val: number; min: number; max: number }[] = [
      { name: 'base', val: a.traits.base, min: -6, max: 4 },
      { name: 'urgency', val: a.traits.urgency, min: 0, max: 6 },
      { name: 'reciprocity', val: a.traits.reciprocity, min: 0, max: 6 },
      { name: 'kin', val: a.traits.kin, min: 0, max: 7 },
      { name: 'duty', val: a.traits.duty, min: 0, max: 7 },
      { name: 'shame', val: a.traits.shame, min: 0, max: 6 },
      { name: 'critic', val: a.traits.critic, min: 0, max: 1 },
    ];

    const traitsHtml = traitSpecs
      .map((t) => {
        const pct = clamp(((t.val - t.min) / (t.max - t.min)) * 100, 0, 100);
        return `<div class="trait-row">
          <span class="trait-name">${t.name}</span>
          <div class="meter"><div class="meter-fill" style="width:${pct.toFixed(1)}%"></div></div>
          <span class="trait-num">${t.val.toFixed(2)}</span>
        </div>`;
      })
      .join('');

    // Top grievances held by agent
    const heldGriev: { id: number; val: number }[] = [];
    const recvGriev: { id: number; val: number }[] = [];
    const tiesList: { id: number; val: number; kin: boolean }[] = [];
    for (let j = 0; j < n; j++) {
      if (j === a.id) continue;
      const gOut = sim.grievance[a.id * n + j];
      const gIn = sim.grievance[j * n + a.id];
      const tie = sim.ties[a.id * n + j];
      if (gOut > 0.005) heldGriev.push({ id: j, val: gOut });
      if (gIn > 0.005) recvGriev.push({ id: j, val: gIn });
      if (tie > 0.005) tiesList.push({ id: j, val: tie, kin: sim.relatedness[a.id * n + j] > 0 });
    }
    heldGriev.sort((x, y) => y.val - x.val);
    recvGriev.sort((x, y) => y.val - x.val);
    tiesList.sort((x, y) => y.val - x.val);

    const renderRelRows = (items: { id: number; val: number; kin?: boolean }[], cls: string, emptyMsg: string) => {
      if (items.length === 0) return `<div class="empty-note">${emptyMsg}</div>`;
      return items
        .slice(0, 5)
        .map((it) => {
          const other = sim.agents[it.id];
          const kinTag = it.kin ? ' · kin' : '';
          return `<div class="rel-row">
            <button type="button" class="rel-btn" data-jump-agent="${it.id}">#${it.id} ${escapeHtml(other.archetype.split(' ')[0])}${kinTag}</button>
            <div class="meter"><div class="meter-fill ${cls}" style="width:${clamp(it.val * 100, 0, 100).toFixed(1)}%"></div></div>
            <span class="trait-num">${it.val.toFixed(2)}</span>
          </div>`;
        })
        .join('');
    };

    const badges: string[] = [];
    badges.push(`<span class="mono-tag">${escapeHtml(a.task.replace(/_/g, ' '))}</span>`);
    if (a.onRotaToday && cfg.rota) badges.push('<span class="mono-tag">ON ROTA</span>');
    if (a.injuryDaysLeft > 0) badges.push(`<span class="status-badge assumed">ILL ${a.injuryDaysLeft}d</span>`);

    this.inspectorContent.innerHTML = `
      <div class="agent-hero">
        <div class="agent-hero-left">
          <span class="agent-swatch-lg" style="background:${color}">${a.id}</span>
          <div>
            <div class="agent-hero-title">Agent ${a.id} · ${escapeHtml(a.archetype)}</div>
            <div class="agent-hero-meta">Family ${a.familyId + 1} (${kinCount} kin) · 7d wellbeing ${a.wellbeing7.toFixed(2)}</div>
          </div>
        </div>
        <div style="display:flex;gap:4px;flex-wrap:wrap;justify-content:flex-end">${badges.join('')}</div>
      </div>

      <div class="stat-grid">
        <div class="stat-box">
          <span class="stat-box-label">Energy Reserve</span>
          <span class="stat-box-val">${Math.round(a.energyKcal)} / ${cfg.energyCapKcal} kcal</span>
          <div class="meter"><div class="meter-fill good" style="width:${energyPct.toFixed(1)}%"></div></div>
        </div>
        <div class="stat-box">
          <span class="stat-box-label">Seat Ring &amp; Warmth</span>
          <span class="stat-box-val">Ring ${a.seatRing} (${dRing.toFixed(1)}m · ${Math.round(comfortPct)}%)</span>
          <div class="meter"><div class="meter-fill" style="width:${comfortPct.toFixed(1)}%"></div></div>
        </div>
        <div class="stat-box">
          <span class="stat-box-label">14-day Wood (Career ${a.totalDeliveredKg.toFixed(0)} kg)</span>
          <span class="stat-box-val">${a.delivered14Kg.toFixed(1)} kg (${Math.round(woodPct)}% fair)</span>
          <div class="meter"><div class="meter-fill info" style="width:${Math.min(100, woodPct).toFixed(1)}%"></div></div>
        </div>
        <div class="stat-box">
          <span class="stat-box-label">Mean Believed Standing</span>
          <span class="stat-box-val">${standing.toFixed(2)}× fair share</span>
          <div class="meter"><div class="meter-fill good" style="width:${clamp(standing * 50, 0, 100).toFixed(1)}%"></div></div>
        </div>
      </div>

      <div class="subcard">
        <div class="subcard-head">
          <h3>Current Traits</h3>
          <span class="hint-text">Evolved via social learning</span>
        </div>
        <div class="trait-list">${traitsHtml}</div>
      </div>

      <div class="subcard">
        <div class="subcard-head">
          <h3>Top Grievances</h3>
          <span class="mono-dim">Mean ${meanGriev.toFixed(2)} · Pressure ${a.critPressure.toFixed(2)}</span>
        </div>
        <div class="hint-text">Held by Agent ${a.id}</div>
        <div class="rel-list">${renderRelRows(heldGriev, 'danger', 'No active grievances held.')}</div>
        <div class="hint-text" style="margin-top:4px">Held against Agent ${a.id}</div>
        <div class="rel-list">${renderRelRows(recvGriev, 'danger', 'No peers hold grievances against this agent.')}</div>
      </div>

      <div class="subcard">
        <div class="subcard-head">
          <h3>Strongest Ties</h3>
          <span class="hint-text">Shared fireside bonds (M7c)</span>
        </div>
        <div class="rel-list">${renderRelRows(tiesList, 'info', 'No active social ties yet.')}</div>
      </div>
    `;

    // Bind quick-jump clicks on related agents
    for (const btn of this.inspectorContent.querySelectorAll<HTMLButtonElement>('[data-jump-agent]')) {
      btn.addEventListener('click', () => {
        const targetId = Number(btn.dataset.jumpAgent);
        if (Number.isFinite(targetId)) this.selectAgent(targetId, false);
      });
    }
  }

  private openAssumptions(open: boolean): void {
    this.assumptionsModal.hidden = !open;
    if (open) {
      this.renderAssumptionsTable();
      this.assumptionsSearch.focus();
    }
  }

  private renderAssumptionsTable(): void {
    const cfg = this.getEffectiveConfig();
    const q = this.assumptionsQuery;
    const statusF = this.assumptionsFilter;

    const rows: string[] = [];
    for (const key of PARAM_KEYS) {
      const def = PARAM_DEFS[key];
      if (statusF !== 'all' && def.status !== statusF) continue;
      if (q && !key.toLowerCase().includes(q) && !def.note.toLowerCase().includes(q)) continue;

      const cur = cfg[key];
      const changed = cur !== def.value;
      const curStr = typeof cur === 'boolean' ? String(cur) : Number.isInteger(cur) ? String(cur) : cur.toFixed(3).replace(/0+$/, '').replace(/\.$/, '');
      rows.push(`<tr>
        <td><code>${escapeHtml(key)}</code></td>
        <td class="mono-val" style="${changed ? 'color:var(--accent);font-weight:800' : 'color:var(--text)'}">${escapeHtml(curStr)}${changed ? ' *' : ''}</td>
        <td class="mono-dim" style="text-align:left">${escapeHtml(def.unit)}</td>
        <td><span class="status-badge ${def.status}">${def.status}</span></td>
        <td>${escapeHtml(def.note)}</td>
      </tr>`);
    }

    this.assumptionsTbody.innerHTML =
      rows.length > 0 ? rows.join('') : '<tr><td colspan="5" class="empty-note">No parameters match filter.</td></tr>';
  }

  private exportJson(): void {
    const sc = SCENARIOS.find((s) => s.id === this.scenarioId);
    const json = serializeRunSpec(this.sim, sc ? sc.name : this.scenarioId);
    const fname = `hearthkeeper-${this.scenarioId}-s${this.seed}-d${this.sim.days.length}.json`;
    triggerDownload(fname, json, 'application/json');
    this.showToast(`Exported ${fname}`);
  }

  private handleImportFile(): void {
    const file = this.importFileInput.files?.[0];
    this.importFileInput.value = '';
    if (!file) return;
    file.text().then(
      (txt) => {
        try {
          const spec = parseRunSpec(txt);
          const nextSim = createSim(spec.overrides, spec.seed, spec.shocks);
          this.setPlaying(false);
          const matchedScenario = spec.name
            ? SCENARIOS.find((s) => s.id === spec.name || s.name === spec.name)?.id
            : undefined;
          this.scenarioId = matchedScenario ?? 'custom';
          this.seed = spec.seed;
          this.seedInput.value = String(spec.seed);
          this.initialOverrides = { ...spec.overrides };
          this.initialShocks = spec.shocks.map((s) => ({ ...s }));
          this.sim = nextSim;
          this.selectedAgentId = null;
          this.selectedBanner.hidden = true;
          this.syncControlsFromSim();
          this.syncAgentDropdown();
          this.refreshAllUi(true);
          this.showToast(`Imported config (seed ${spec.seed}, ${spec.shocks.length} shocks)`);
        } catch (err) {
          this.showToast(`Import failed: ${err instanceof Error ? err.message : String(err)}`);
        }
      },
      () => this.showToast('Failed to read JSON file'),
    );
  }

  private exportCsv(): void {
    const csv = formatDaysCsv(this.sim.days);
    const fname = `hearthkeeper-${this.scenarioId}-s${this.seed}-daily.csv`;
    triggerDownload(fname, csv, 'text/csv');
    this.showToast(`Exported ${this.sim.days.length} days to CSV`);
  }

  private showToast(msg: string): void {
    this.toastEl.textContent = msg;
    this.toastEl.hidden = false;
    window.clearTimeout(this.toastTimer);
    this.toastTimer = window.setTimeout(() => {
      this.toastEl.hidden = true;
    }, 2600);
  }

  private buildCurrentShareHash(): string {
    const diff: Record<string, unknown> = {};
    for (const k of PARAM_KEYS) {
      if (this.sim.initialConfig[k] !== PARAM_DEFS[k].value) {
        diff[k] = this.sim.initialConfig[k];
      }
    }
    if (this.sim.initialConfig.initialArchetype !== 'mixed') {
      diff.initialArchetype = this.sim.initialConfig.initialArchetype;
    }
    if (this.sim.initialConfig.freeTrips) diff.freeTrips = true;
    if (this.sim.initialConfig.zeroFireBenefit) diff.zeroFireBenefit = true;

    const spec: UrlSimSpec = {
      model: 'hearthkeeper',
      version: 2,
      scenario: this.scenarioId,
      config: diff,
      seed: this.seed,
      shocks: this.sim.shocks.map((s) => ({ ...s })),
      ...(this.sim.days.length > 0 ? { days: this.sim.days.length } : {}),
      view: this.view,
    };
    return encodeUrlSpecHash(spec);
  }

  private hydrateFromLocation(showBanner: boolean): boolean {
    const spec = decodeUrlSpec(window.location.hash, window.location.search);
    if (!spec) return false;
    return this.applyUrlSpec(spec, showBanner);
  }

  private applyUrlSpec(spec: UrlSimSpec, showBanner: boolean): boolean {
    try {
      this.setPlaying(false);
      let overrides: ConfigOverrides = {};
      let shocks: Shock[] = [];

      if (spec.scenario && SCENARIOS.some((s) => s.id === spec.scenario)) {
        const sc = getScenario(spec.scenario);
        this.scenarioId = sc.id;
        overrides = { ...sc.overrides };
        shocks = sc.shocks ? sc.shocks.map((s) => ({ ...s })) : [];
      } else {
        this.scenarioId = 'custom';
      }

      const rawCfg = spec.config ?? spec.overrides;
      if (rawCfg && typeof rawCfg === 'object') {
        const parsed = parseRunSpec(
          JSON.stringify({
            config: rawCfg,
            seed: spec.seed ?? 1,
            shocks: Array.isArray(spec.shocks) ? spec.shocks : [],
          }),
        );
        overrides = { ...overrides, ...parsed.overrides };
        if (Array.isArray(spec.shocks)) {
          shocks = parsed.shocks;
        }
      } else if (Array.isArray(spec.shocks)) {
        const parsed = parseRunSpec(JSON.stringify({ config: {}, shocks: spec.shocks }));
        shocks = parsed.shocks;
      }

      const seed =
        typeof spec.seed === 'number' && Number.isFinite(spec.seed)
          ? clamp(Math.floor(spec.seed), 1, 999999)
          : 1;
      this.seed = seed;
      this.seedInput.value = String(seed);
      this.initialOverrides = { ...overrides };
      this.initialShocks = shocks.map((s) => ({ ...s }));
      this.sim = createSim(this.initialOverrides, this.seed, this.initialShocks);

      if (spec.view === 'camp' || spec.view === 'territory') {
        this.setView(spec.view);
      }

      const targetDays = Math.min(2000, Math.max(0, Math.floor(Number(spec.days ?? spec.day ?? spec.targetDay ?? 0) || 0)));
      if (targetDays > 0) {
        runDays(this.sim, targetDays);
      }

      if (this.scenarioSelect.querySelector(`option[value="${this.scenarioId}"]`)) {
        this.scenarioSelect.value = this.scenarioId;
      }

      this.selectedAgentId = null;
      this.selectedBanner.hidden = true;
      this.syncControlsFromSim();
      this.syncAgentDropdown();
      this.refreshAllUi(true);

      if (spec.compare?.left && spec.compare?.right) {
        if (SCENARIOS.some((s) => s.id === spec.compare!.left)) this.cmpSelectA.value = spec.compare.left;
        if (SCENARIOS.some((s) => s.id === spec.compare!.right)) this.cmpSelectB.value = spec.compare.right;
        if (spec.compare.seed) this.cmpSeedInput.value = String(spec.compare.seed);
        this.openCompare(true);
      } else if (showBanner || targetDays > 0 || Object.keys(rawCfg ?? {}).length > 0 || Boolean(spec.scenario)) {
        const dayStr = targetDays > 0 ? ` · day ${targetDays}` : '';
        this.showToast(`Loaded URL spec (${this.scenarioId} · seed ${this.seed}${dayStr})`);
      }
      return true;
    } catch (err) {
      this.showToast(`Invalid URL spec: ${err instanceof Error ? err.message : String(err)}`);
      return false;
    }
  }

  private openCompare(open: boolean): void {
    this.compareModal.hidden = !open;
    if (open) {
      this.setPlaying(false);
      this.resetCompare();
      requestAnimationFrame(() => this.refreshCompareUi());
    } else {
      this.setComparePlaying(false);
    }
  }

  private setComparePlaying(on: boolean): void {
    this.cmpPlaying = on;
    this.cmpPlayBtn.textContent = on ? '❚❚ Pause' : '▶ Play';
    this.cmpPlayBtn.classList.toggle('playing', on);
    if (on) {
      this.lastFrameMs = performance.now();
      this.cmpTickCarry = 0;
    }
  }

  private setCompareView(view: MapViewMode): void {
    this.cmpView = view;
    this.cmpViewCampBtn.classList.toggle('active', view === 'camp');
    this.cmpViewCampBtn.setAttribute('aria-selected', String(view === 'camp'));
    this.cmpViewTerrBtn.classList.toggle('active', view === 'territory');
    this.cmpViewTerrBtn.setAttribute('aria-selected', String(view === 'territory'));
    this.refreshCompareUi();
  }

  private resetCompare(): void {
    this.setComparePlaying(false);
    const seed = clamp(Math.floor(Number(this.cmpSeedInput.value) || 3), 1, 999999);
    this.cmpSeedInput.value = String(seed);
    const scA = getScenario(this.cmpSelectA.value || 'criticism-dark');
    const scB = getScenario(this.cmpSelectB.value || 'criticism-firelit');
    this.cmpSimA = createSim(scA.overrides, seed, scA.shocks ? scA.shocks.map((s) => ({ ...s })) : []);
    this.cmpSimB = createSim(scB.overrides, seed, scB.shocks ? scB.shocks.map((s) => ({ ...s })) : []);
    this.refreshCompareUi();
  }

  private formatCompareKpis(sim: Sim): string {
    const days = sim.days;
    const win = Math.min(30, days.length);
    let up = 0;
    for (let i = days.length - win; i < days.length; i++) up += days[i].uptime;
    const upStr = win > 0 ? `${((up / win) * 100).toFixed(1)}%` : '—';
    const griev = days.length > 0 ? days[days.length - 1].meanGrievance.toFixed(2) : '0.00';
    const wb = days.length > 0 ? days[days.length - 1].meanWellbeing.toFixed(2) : '—';
    return `
      <div class="compare-kpi"><span>30d Uptime</span><strong>${upStr}</strong></div>
      <div class="compare-kpi"><span>Pile</span><strong>${sim.pileKg.toFixed(1)} kg</strong></div>
      <div class="compare-kpi"><span>Grievance</span><strong>${griev}</strong></div>
      <div class="compare-kpi"><span>Wellbeing</span><strong>${wb}</strong></div>
    `;
  }

  private refreshCompareUi(): void {
    const t = performance.now() * 0.001;
    const { day, time } = formatTickTime(this.cmpSimA.tick, this.cmpSimA.config.ticksPerHour);
    this.cmpClock.textContent = `Day ${day} · ${time}`;

    const pA = currentFirePowerKW(this.cmpSimA.fire, this.cmpSimA.config);
    const pB = currentFirePowerKW(this.cmpSimB.fire, this.cmpSimB.config);
    this.cmpPaneA.dataset.mode = this.cmpSimA.fire.mode;
    this.cmpPaneB.dataset.mode = this.cmpSimB.fire.mode;
    this.cmpFireA.dataset.mode = this.cmpSimA.fire.mode;
    this.cmpFireB.dataset.mode = this.cmpSimB.fire.mode;
    this.cmpFireA.textContent = this.cmpSimA.fire.mode === 'LIT' ? `LIT · ${pA.toFixed(1)} kW` : this.cmpSimA.fire.mode;
    this.cmpFireB.textContent = this.cmpSimB.fire.mode === 'LIT' ? `LIT · ${pB.toFixed(1)} kW` : this.cmpSimB.fire.mode;

    this.cmpKpisA.innerHTML = this.formatCompareKpis(this.cmpSimA);
    this.cmpKpisB.innerHTML = this.formatCompareKpis(this.cmpSimB);

    this.cmpRenderA.render(this.cmpSimA, this.cmpView, this.theme, null, t);
    this.cmpRenderB.render(this.cmpSimB, this.cmpView, this.theme, null, t);
  }

  private startLoop(): void {
    const frame = (nowMs: number) => {
      if (!this.compareModal.hidden) {
        if (this.cmpPlaying) {
          const dtSec = Math.min(0.1, Math.max(0, (nowMs - this.lastFrameMs) / 1000));
          this.lastFrameMs = nowMs;
          this.cmpTickCarry += dtSec * 144;
          const want = Math.min(48, Math.floor(this.cmpTickCarry));
          for (let i = 0; i < want; i++) {
            stepTick(this.cmpSimA);
            stepTick(this.cmpSimB);
          }
          this.cmpTickCarry -= want;
        }
        this.refreshCompareUi();
        requestAnimationFrame(frame);
        return;
      }

      if (this.playing) {
        const dtSec = Math.min(0.1, Math.max(0, (nowMs - this.lastFrameMs) / 1000));
        this.lastFrameMs = nowMs;
        this.tickCarry += dtSec * this.targetTps;
        const wantTicks = Math.floor(this.tickCarry);
        let ran = 0;

        if (wantTicks > 0) {
          const budgetEnd = performance.now() + 14;
          while (ran < wantTicks) {
            stepTick(this.sim);
            ran++;
            if ((ran & 31) === 0 && performance.now() >= budgetEnd) break;
          }
          this.tickCarry -= ran;
          if (this.tickCarry > this.targetTps * 0.25) this.tickCarry = 0;
        }

        this.tpsWindowTicks += ran;
        const winElapsed = nowMs - this.tpsWindowStartMs;
        if (winElapsed >= 400) {
          this.measuredTps = (this.tpsWindowTicks / winElapsed) * 1000;
          this.speedReadout.textContent = formatTps(this.measuredTps);
          this.tpsWindowStartMs = nowMs;
          this.tpsWindowTicks = 0;
        }

        const doHeavy = nowMs - this.lastUiSyncMs >= 120;
        if (doHeavy) this.lastUiSyncMs = nowMs;
        this.refreshAllUi(doHeavy);
      } else {
        // Keep fire flicker / rain animation gently alive while paused
        this.mapRenderer.render(this.sim, this.view, this.theme, this.selectedAgentId, nowMs * 0.001);
      }

      requestAnimationFrame(frame);
    };
    requestAnimationFrame(frame);
  }

  private exposeDebugApi(): void {
    (window as unknown as Record<string, unknown>).__hearthkeeper = {
      getState: () => ({
        scenarioId: this.scenarioId,
        seed: this.seed,
        tick: this.sim.tick,
        days: this.sim.days.length,
        hash: computeStateHash(this.sim),
        fireMode: this.sim.fire.mode,
        pileKg: this.sim.pileKg,
        view: this.view,
        theme: this.theme,
        tab: this.activeTab,
      }),
      getHash: () => computeStateHash(this.sim),
      loadScenario: (id: string, seed = 1) => {
        this.loadScenario(id, seed);
        return computeStateHash(this.sim);
      },
      stepDays: (n: number) => {
        this.setPlaying(false);
        runDays(this.sim, n);
        this.refreshAllUi(true);
        return computeStateHash(this.sim);
      },
      stepTicks: (n: number) => {
        this.setPlaying(false);
        for (let i = 0; i < n; i++) stepTick(this.sim);
        this.refreshAllUi(true);
        return computeStateHash(this.sim);
      },
      setView: (v: MapViewMode) => this.setView(v),
      setTab: (t: SidebarTab) => this.setTab(t),
      setTheme: (t: ThemeMode) => this.setTheme(t),
      selectAgent: (id: number) => this.selectAgent(id, false),
      openAssumptions: (open: boolean) => this.openAssumptions(open),
      openCompare: (open: boolean) => this.openCompare(open),
      getShareHash: () => this.buildCurrentShareHash(),
      loadSpecHash: (hash: string) => {
        const spec = decodeUrlSpec(hash, '');
        return spec ? this.applyUrlSpec(spec, false) : false;
      },
    };
  }
}

function boot(): void {
  new HearthkeeperApp();
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', boot, { once: true });
} else {
  boot();
}
