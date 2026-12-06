import {
  currentFirePowerKW,
  currentNightTempC,
  findNearestWoodFromCamp,
  formatTickTime,
  isRaining,
  litRadiusM,
  neededFluxKWPerM2,
  radiantFluxKWPerM2,
  ringCapacity,
  ringRadiusM,
  type Agent,
  type ArchetypeName,
  type Sim,
} from '../core';

export type MapViewMode = 'territory' | 'camp';
export type ThemeMode = 'dark' | 'light';

export const ARCHETYPE_COLORS: Record<ArchetypeName, string> = {
  'Steady hauler': '#49b882',
  'Free rider': '#e05a68',
  'Last-minute': '#ebb043',
  Matcher: '#56a8dc',
  'Kin helper': '#b383e8',
  'Rule follower': '#3bc4b5',
  Enforcer: '#f07c3e',
};

interface ScreenAgent {
  id: number;
  sx: number;
  sy: number;
  r: number;
}

interface TerritoryBounds {
  ox: number;
  oy: number;
  size: number;
  scale: number;
}

export interface HoverInfo {
  agentId: number | null;
  text: string;
}

export function getDayPhase(sim: Sim): 'Sleep' | 'Daylight' | 'Evening' {
  const tod = sim.tick % sim.ticksPerDay;
  if (tod >= sim.dawnTick && tod < sim.duskTick) return 'Daylight';
  if (tod >= sim.duskTick && tod < sim.bedTick) return 'Evening';
  return 'Sleep';
}

function clamp(v: number, lo: number, hi: number): number {
  return v < lo ? lo : v > hi ? hi : v;
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

/** Compute smooth sky darkness (0 = bright midday, 1 = deep night) and warm twilight factor. */
function daylightLighting(sim: Sim): { darkness: number; twilight: number } {
  const tod = sim.tick % sim.ticksPerDay;
  const hour = (tod / sim.ticksPerDay) * 24;
  // Dawn 5.5 -> 7.0, Dusk 17.0 -> 18.8, Night 22 -> 5.5
  let darkness = 0;
  let twilight = 0;
  if (hour < 5.0) {
    darkness = 0.88;
  } else if (hour < 7.0) {
    const t = (hour - 5.0) / 2.0;
    darkness = lerp(0.88, 0.0, t);
    twilight = Math.sin(t * Math.PI) * 0.7;
  } else if (hour < 16.8) {
    darkness = 0;
  } else if (hour < 18.8) {
    const t = (hour - 16.8) / 2.0;
    darkness = lerp(0.0, 0.68, t);
    twilight = Math.sin(t * Math.PI) * 0.9;
  } else if (hour < 22.0) {
    const t = (hour - 18.8) / 3.2;
    darkness = lerp(0.68, 0.82, t);
  } else {
    darkness = 0.88;
  }
  return { darkness, twilight };
}

export class MapRenderer {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private offscreen: HTMLCanvasElement;
  private offCtx: CanvasRenderingContext2D;
  private imgData: ImageData | null = null;
  private lastGridN = 0;
  private screenAgents: ScreenAgent[] = [];
  private territoryBounds: TerritoryBounds = { ox: 0, oy: 0, size: 1, scale: 1 };
  private cssW = 600;
  private cssH = 480;

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Unable to acquire 2D canvas context');
    this.ctx = ctx;

    this.offscreen = document.createElement('canvas');
    const offCtx = this.offscreen.getContext('2d');
    if (!offCtx) throw new Error('Unable to acquire offscreen 2D canvas context');
    this.offCtx = offCtx;
  }

  resize(): void {
    const rect = this.canvas.getBoundingClientRect();
    const w = Math.max(200, Math.round(rect.width));
    const h = Math.max(200, Math.round(rect.height));
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    if (this.canvas.width !== Math.round(w * dpr) || this.canvas.height !== Math.round(h * dpr)) {
      this.canvas.width = Math.round(w * dpr);
      this.canvas.height = Math.round(h * dpr);
    }
    this.cssW = w;
    this.cssH = h;
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  pickAgentAt(mx: number, my: number): number | null {
    let bestId: number | null = null;
    let bestD = Infinity;
    for (let i = this.screenAgents.length - 1; i >= 0; i--) {
      const a = this.screenAgents[i];
      const d = Math.hypot(mx - a.sx, my - a.sy);
      const hitR = Math.max(12, a.r + 5);
      if (d <= hitR && d < bestD) {
        bestD = d;
        bestId = a.id;
      }
    }
    return bestId;
  }

  describePointAt(sim: Sim, view: MapViewMode, mx: number, my: number): HoverInfo | null {
    const hit = this.pickAgentAt(mx, my);
    if (hit !== null) {
      const a = sim.agents[hit];
      if (!a) return null;
      const carry = a.carryKg > 0.05 ? ` · carrying ${a.carryKg.toFixed(1)} kg` : '';
      const inj = a.injuryDaysLeft > 0 ? ` · ILL (${a.injuryDaysLeft}d)` : '';
      const taskLabel = a.task.replace(/_/g, ' ').toLowerCase();
      return {
        agentId: a.id,
        text: `Agent ${a.id} · ${a.archetype} (Fam ${a.familyId + 1})\nTask: ${taskLabel}${carry}${inj}\nRing ${a.seatRing} · Energy ${Math.round(a.energyKcal)} kcal · 14d: ${a.delivered14Kg.toFixed(1)} kg`,
      };
    }

    if (view === 'territory') {
      const { ox, oy, size, scale } = this.territoryBounds;
      if (mx >= ox && mx <= ox + size && my >= oy && my <= oy + size) {
        const wx = (mx - ox) / scale;
        const wy = (my - oy) / scale;
        const gx = clamp(Math.floor(wx / sim.grid.cellM), 0, sim.grid.n - 1);
        const gy = clamp(Math.floor(wy / sim.grid.cellM), 0, sim.grid.n - 1);
        const idx = gy * sim.grid.n + gx;
        const kg = sim.grid.cells[idx];
        const kgHa = kg / sim.grid.cellAreaHa;
        const distM = sim.grid.distFromCamp[idx];
        return {
          agentId: null,
          text: `Woodland cell (${gx}, ${gy})\nDensity: ${Math.round(kgHa)} kg/ha (${kg.toFixed(1)} kg)\nDistance from camp: ${Math.round(distM)} m`,
        };
      }
    }
    return null;
  }

  render(sim: Sim, view: MapViewMode, theme: ThemeMode, selectedAgentId: number | null, animTimeSec: number): void {
    this.resize();
    this.screenAgents = [];

    if (view === 'territory') {
      this.renderTerritory(sim, theme, selectedAgentId, animTimeSec);
    } else {
      this.renderCamp(sim, theme, selectedAgentId, animTimeSec);
    }
  }

  private updateWoodHeatmap(sim: Sim, theme: ThemeMode): void {
    const grid = sim.grid;
    const n = grid.n;
    if (this.lastGridN !== n || !this.imgData) {
      this.offscreen.width = n;
      this.offscreen.height = n;
      this.imgData = this.offCtx.createImageData(n, n);
      this.lastGridN = n;
    }

    const data = this.imgData.data;
    const cap = Math.max(1, grid.cellCapKg);
    const cells = grid.cells;
    const dist = grid.distFromCamp;
    const dark = theme === 'dark';

    for (let i = 0; i < cells.length; i++) {
      const ratio = clamp(cells[i] / cap, 0, 1);
      const isClearing = dist[i] < 20;
      let r: number;
      let g: number;
      let b: number;

      if (isClearing) {
        if (dark) {
          r = 98;
          g = 76;
          b = 54;
        } else {
          r = 228;
          g = 211;
          b = 180;
        }
      } else if (dark) {
        // Depleted pale ochre soil (#624b36) -> sparse olive (#4e5830) -> rich deep forest (#1c643e)
        if (ratio < 0.22) {
          const t = ratio / 0.22;
          r = lerp(98, 78, t);
          g = lerp(76, 86, t);
          b = lerp(54, 48, t);
        } else {
          const t = (ratio - 0.22) / 0.78;
          r = lerp(78, 25, t);
          g = lerp(86, 102, t);
          b = lerp(48, 63, t);
        }
      } else {
        // Light mode: pale depleted sand (#ede1c9) -> olive scrub (#c0cc98) -> rich woods (#367246)
        if (ratio < 0.22) {
          const t = ratio / 0.22;
          r = lerp(240, 198, t);
          g = lerp(228, 208, t);
          b = lerp(204, 156, t);
        } else {
          const t = (ratio - 0.22) / 0.78;
          r = lerp(198, 52, t);
          g = lerp(208, 116, t);
          b = lerp(156, 70, t);
        }
      }

      const o = i * 4;
      data[o] = r;
      data[o + 1] = g;
      data[o + 2] = b;
      data[o + 3] = 255;
    }

    this.offCtx.putImageData(this.imgData, 0, 0);
  }

  private renderTerritory(sim: Sim, theme: ThemeMode, selectedAgentId: number | null, animTimeSec: number): void {
    const ctx = this.ctx;
    const w = this.cssW;
    const h = this.cssH;
    const dark = theme === 'dark';

    // Stage background
    ctx.fillStyle = dark ? '#14110f' : '#e7dfd0';
    ctx.fillRect(0, 0, w, h);

    const pad = 16;
    const side = Math.max(120, Math.min(w - pad * 2, h - pad * 2));
    const ox = Math.floor((w - side) / 2);
    const oy = Math.floor((h - side) / 2);
    const worldM = sim.grid.n * sim.grid.cellM;
    const scale = side / worldM;
    this.territoryBounds = { ox, oy, size: side, scale };

    // Clip to territory square for map contents
    ctx.save();
    ctx.beginPath();
    ctx.rect(ox, oy, side, side);
    ctx.clip();

    // 1. Wood density heatmap
    this.updateWoodHeatmap(sim, theme);
    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(this.offscreen, ox, oy, side, side);

    const campSx = ox + sim.grid.campX * scale;
    const campSy = oy + sim.grid.campY * scale;

    // 2. Subtle distance range rings (250m, 500m, 750m)
    ctx.strokeStyle = dark ? 'rgba(255, 240, 220, 0.09)' : 'rgba(40, 32, 22, 0.12)';
    ctx.lineWidth = 1;
    ctx.setLineDash([2, 4]);
    for (const rm of [250, 500, 750]) {
      const rp = rm * scale;
      ctx.beginPath();
      ctx.arc(campSx, campSy, rp, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.setLineDash([]);

    // 3. Bare-ring distance dotted circle
    const nearCell = findNearestWoodFromCamp(sim.grid, sim.config.loadKg);
    const bareM = nearCell >= 0 ? sim.grid.distFromCamp[nearCell] : worldM * 0.5;
    const bareR = bareM * scale;
    ctx.strokeStyle = dark ? 'rgba(245, 198, 122, 0.72)' : 'rgba(166, 86, 22, 0.78)';
    ctx.lineWidth = 1.4;
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ctx.arc(campSx, campSy, bareR, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);

    if (bareR > 16) {
      ctx.font = '600 10px ui-monospace, Menlo, monospace';
      const label = `Bare ring ${Math.round(bareM)} m`;
      const tw = ctx.measureText(label).width;
      const lx = clamp(campSx + bareR * 0.68, ox + 8, ox + side - tw - 12);
      const ly = clamp(campSy - bareR * 0.68, oy + 18, oy + side - 8);
      ctx.fillStyle = dark ? 'rgba(20, 16, 13, 0.78)' : 'rgba(250, 244, 232, 0.86)';
      this.roundRect(ctx, lx - 4, ly - 10, tw + 8, 14, 4);
      ctx.fill();
      ctx.fillStyle = dark ? '#f5cb85' : '#9b4810';
      ctx.fillText(label, lx, ly);
    }

    // 4. Subtle family forage patch markers during daylight
    const phase = getDayPhase(sim);
    if (phase === 'Daylight') {
      ctx.strokeStyle = dark ? 'rgba(130, 210, 155, 0.25)' : 'rgba(42, 118, 65, 0.30)';
      ctx.fillStyle = dark ? 'rgba(130, 210, 155, 0.08)' : 'rgba(42, 118, 65, 0.09)';
      ctx.lineWidth = 1;
      for (let f = 0; f < sim.familyForageX.length; f++) {
        const fx = ox + sim.familyForageX[f] * scale;
        const fy = oy + sim.familyForageY[f] * scale;
        ctx.beginPath();
        ctx.arc(fx, fy, 9, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
    }

    // 5. Time-of-day atmospheric lighting overlay (carving warm hearth glow in night)
    const { darkness, twilight } = daylightLighting(sim);
    if (twilight > 0.03) {
      ctx.fillStyle = `rgba(218, 118, 48, ${(twilight * (dark ? 0.14 : 0.12)).toFixed(3)})`;
      ctx.fillRect(ox, oy, side, side);
    }
    if (darkness > 0.02) {
      const alpha = darkness * (dark ? 0.56 : 0.42);
      const grad = ctx.createRadialGradient(campSx, campSy, 4, campSx, campSy, side * 0.42);
      const isLit = sim.fire.mode === 'LIT';
      const innerA = isLit ? Math.max(0, alpha - 0.46) : sim.fire.mode === 'BANKED' ? Math.max(0, alpha - 0.22) : alpha;
      grad.addColorStop(0, `rgba(12, 15, 28, ${innerA.toFixed(3)})`);
      grad.addColorStop(0.28, `rgba(12, 16, 30, ${alpha.toFixed(3)})`);
      grad.addColorStop(1, `rgba(10, 13, 25, ${Math.min(0.75, alpha + 0.08).toFixed(3)})`);
      ctx.fillStyle = grad;
      ctx.fillRect(ox, oy, side, side);
    }

    // 6. Soft glowing hearth at center
    this.drawTerritoryHearth(ctx, sim, campSx, campSy, animTimeSec);

    // 7. Ember-fetcher trails first (underneath agents)
    for (let i = 0; i < sim.agents.length; i++) {
      const a = sim.agents[i];
      if (a.task !== 'FETCH_EMBERS') continue;
      const ax = ox + a.x * scale;
      const ay = oy + a.y * scale;
      ctx.save();
      ctx.strokeStyle = 'rgba(248, 156, 56, 0.85)';
      ctx.lineWidth = 2;
      ctx.setLineDash([5, 4]);
      ctx.beginPath();
      ctx.moveTo(campSx, campSy);
      ctx.lineTo(ax, ay);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();
    }

    // 8. Agents
    const baseR = sim.agents.length > 30 ? 4.2 : 5.2;
    for (let i = 0; i < sim.agents.length; i++) {
      const a = sim.agents[i];
      // Slight deterministic spread when many agents are stacked at exact camp center during day
      let wx = a.x;
      let wy = a.y;
      if (Math.hypot(wx - sim.grid.campX, wy - sim.grid.campY) < 12) {
        const ang = (a.id / Math.max(1, sim.agents.length)) * Math.PI * 2;
        wx = sim.grid.campX + Math.cos(ang) * 18;
        wy = sim.grid.campY + Math.sin(ang) * 18;
      }
      const sx = ox + wx * scale;
      const sy = oy + wy * scale;
      const isSelected = selectedAgentId === a.id;
      this.drawTerritoryAgent(ctx, sim, a, sx, sy, baseR, isSelected, animTimeSec);
      this.screenAgents.push({ id: a.id, sx, sy, r: baseR });
    }

    // 9. Weather overlays (rain streaks & cold frost)
    this.drawWeatherOverlay(ctx, sim, ox, oy, side, side, animTimeSec);

    ctx.restore();

    // Territory crisp border
    ctx.strokeStyle = dark ? 'rgba(240, 224, 200, 0.18)' : 'rgba(40, 32, 22, 0.24)';
    ctx.lineWidth = 1;
    ctx.strokeRect(ox + 0.5, oy + 0.5, side - 1, side - 1);

    // Scale bar & wood density ramp in side margins (or overlaid neatly at bottom corners)
    this.drawTerritoryHud(ctx, sim, ox, oy, side, scale, theme);
  }

  private drawTerritoryHearth(
    ctx: CanvasRenderingContext2D,
    sim: Sim,
    cx: number,
    cy: number,
    t: number,
  ): void {
    const mode = sim.fire.mode;
    const pKW = currentFirePowerKW(sim.fire, sim.config);
    const pulse = 1 + 0.08 * Math.sin(t * 7.5);

    if (mode === 'LIT') {
      const glowR = (18 + Math.sqrt(pKW) * 3.8) * pulse;
      const g = ctx.createRadialGradient(cx, cy, 1, cx, cy, glowR);
      g.addColorStop(0, 'rgba(255, 232, 150, 0.95)');
      g.addColorStop(0.32, 'rgba(245, 134, 48, 0.65)');
      g.addColorStop(0.7, 'rgba(220, 82, 24, 0.18)');
      g.addColorStop(1, 'rgba(220, 82, 24, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(cx, cy, glowR, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#ffe599';
      ctx.beginPath();
      ctx.arc(cx, cy, 4.2, 0, Math.PI * 2);
      ctx.fill();
    } else if (mode === 'BANKED') {
      const g = ctx.createRadialGradient(cx, cy, 1, cx, cy, 16 * pulse);
      g.addColorStop(0, 'rgba(245, 160, 62, 0.85)');
      g.addColorStop(0.5, 'rgba(195, 78, 28, 0.32)');
      g.addColorStop(1, 'rgba(195, 78, 28, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(cx, cy, 16 * pulse, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#e88b3a';
      ctx.beginPath();
      ctx.arc(cx, cy, 3.5, 0, Math.PI * 2);
      ctx.fill();
    } else if (mode === 'EMBERS') {
      const g = ctx.createRadialGradient(cx, cy, 1, cx, cy, 11);
      g.addColorStop(0, 'rgba(220, 74, 45, 0.78)');
      g.addColorStop(1, 'rgba(220, 74, 45, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(cx, cy, 11, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#cf5236';
      ctx.beginPath();
      ctx.arc(cx, cy, 2.8, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.fillStyle = '#6c6864';
      ctx.strokeStyle = '#1f1d1b';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(cx, cy, 3.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
  }

  private drawTerritoryAgent(
    ctx: CanvasRenderingContext2D,
    sim: Sim,
    a: Agent,
    sx: number,
    sy: number,
    r: number,
    selected: boolean,
    t: number,
  ): void {
    const color = ARCHETYPE_COLORS[a.archetype] || '#e8853a';

    // Ember-fetcher fiery halo
    if (a.task === 'FETCH_EMBERS') {
      const haloR = r + 6 + 2 * Math.sin(t * 9);
      const g = ctx.createRadialGradient(sx, sy, r * 0.5, sx, sy, haloR);
      g.addColorStop(0, 'rgba(255, 198, 86, 0.9)');
      g.addColorStop(1, 'rgba(235, 102, 26, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(sx, sy, haloR, 0, Math.PI * 2);
      ctx.fill();
    }

    // Selection reticle
    if (selected) {
      const selR = r + 4.5 + 1.2 * Math.sin(t * 6);
      ctx.strokeStyle = '#ffe599';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(sx, sy, selR, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Rota gold outline ring
    if (sim.config.rota && a.onRotaToday) {
      ctx.strokeStyle = 'rgba(250, 212, 112, 0.9)';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(sx, sy, r + 2.2, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Agent circle
    ctx.fillStyle = color;
    ctx.strokeStyle = '#14110e';
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.arc(sx, sy, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Carrying firewood bundle badge
    if (a.carryKg > 0.1 || a.task === 'RETURN_WOOD') {
      this.drawWoodBundleIcon(ctx, sx + r + 2.5, sy - r + 1, 1.0);
    }

    // Ember label
    if (a.task === 'FETCH_EMBERS') {
      ctx.font = '700 9px ui-monospace, Menlo, monospace';
      ctx.fillStyle = '#ffd67d';
      ctx.fillText('EMBERS', sx + r + 4, sy + 3);
    }

    // Injury cross
    if (a.injuryDaysLeft > 0) {
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(sx - 2.5, sy);
      ctx.lineTo(sx + 2.5, sy);
      ctx.moveTo(sx, sy - 2.5);
      ctx.lineTo(sx, sy + 2.5);
      ctx.stroke();
    }
  }

  private drawWoodBundleIcon(ctx: CanvasRenderingContext2D, x: number, y: number, scale: number): void {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(scale, scale);
    // Tiny bundle of 3 warm wood logs with dark outline
    ctx.fillStyle = '#a86934';
    ctx.strokeStyle = '#24160a';
    ctx.lineWidth = 0.9;
    this.roundRect(ctx, -4.5, -2.5, 9, 3, 1.2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#c88446';
    this.roundRect(ctx, -4, -5, 8, 2.8, 1.1);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  private drawTerritoryHud(
    ctx: CanvasRenderingContext2D,
    sim: Sim,
    ox: number,
    oy: number,
    side: number,
    scale: number,
    theme: ThemeMode,
  ): void {
    const dark = theme === 'dark';
    const w = this.cssW;

    // Bottom-left scale bar inside territory square
    const barM = 500;
    const barPx = barM * scale;
    const bx = ox + 12;
    const by = oy + side - 14;

    ctx.fillStyle = dark ? 'rgba(18, 15, 13, 0.72)' : 'rgba(252, 248, 240, 0.84)';
    this.roundRect(ctx, bx - 6, by - 17, barPx + 14, 24, 5);
    ctx.fill();

    ctx.strokeStyle = dark ? '#ece3d5' : '#2c241c';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(bx, by - 4);
    ctx.lineTo(bx, by);
    ctx.lineTo(bx + barPx, by);
    ctx.lineTo(bx + barPx, by - 4);
    ctx.stroke();

    ctx.font = '600 10px ui-monospace, Menlo, monospace';
    ctx.fillStyle = dark ? '#ece3d5' : '#2c241c';
    ctx.fillText('500 m', bx + barPx / 2 - 15, by - 5);

    // If wide enough, show a neat Wood Density scale bar in the right margin
    const rightSpace = w - (ox + side);
    if (rightSpace >= 74) {
      const lx = ox + side + 16;
      const ly = oy + 16;
      const lh = Math.min(140, side - 40);
      const lw = 12;

      const grad = ctx.createLinearGradient(lx, ly + lh, lx, ly);
      if (dark) {
        grad.addColorStop(0, '#624b36');
        grad.addColorStop(0.24, '#4e5630');
        grad.addColorStop(1, '#19663f');
      } else {
        grad.addColorStop(0, '#f0e4cc');
        grad.addColorStop(0.24, '#c6d09c');
        grad.addColorStop(1, '#347446');
      }
      ctx.fillStyle = grad;
      this.roundRect(ctx, lx, ly, lw, lh, 3);
      ctx.fill();
      ctx.strokeStyle = dark ? 'rgba(240, 224, 200, 0.2)' : 'rgba(40, 32, 22, 0.22)';
      ctx.lineWidth = 1;
      ctx.stroke();

      ctx.font = '600 9.5px ui-monospace, Menlo, monospace';
      ctx.fillStyle = dark ? '#aba092' : '#5d5347';
      ctx.fillText('WOOD', lx, ly - 5);
      const capHa = Math.round(sim.grid.cellCapKg / sim.grid.cellAreaHa);
      ctx.fillText(`${capHa}`, lx + lw + 5, ly + 8);
      ctx.fillText('kg/ha', lx + lw + 5, ly + 19);
      ctx.fillText('0', lx + lw + 5, ly + lh);
    }
  }

  private renderCamp(sim: Sim, theme: ThemeMode, selectedAgentId: number | null, animTimeSec: number): void {
    const ctx = this.ctx;
    const w = this.cssW;
    const h = this.cssH;
    const dark = theme === 'dark';
    const cfg = sim.config;

    // Determine view radius (~8.6 m -> ~17-18 m across; widen smoothly for huge bands)
    let maxAgentRing = 3;
    for (let i = 0; i < sim.agents.length; i++) {
      if (sim.agents[i].seatRing > maxAgentRing) maxAgentRing = sim.agents[i].seatRing;
    }
    const maxRingM = ringRadiusM(maxAgentRing, cfg);
    const viewRadiusM = Math.max(8.6, maxRingM + 2.6);
    const scale = Math.min(w, h) / (viewRadiusM * 2);
    const cx = w * 0.5;
    const cy = h * 0.52;

    // 1. Background woodland / night earth
    ctx.fillStyle = dark ? '#161714' : '#d8d5c3';
    ctx.fillRect(0, 0, w, h);

    // Outer clearing beaten-earth disc
    const clearingR = (viewRadiusM - 1.1) * scale;
    const earthGrad = ctx.createRadialGradient(cx, cy, 8, cx, cy, clearingR);
    if (dark) {
      earthGrad.addColorStop(0, '#2c241c');
      earthGrad.addColorStop(0.62, '#221d17');
      earthGrad.addColorStop(1, '#181814');
    } else {
      earthGrad.addColorStop(0, '#eee4d0');
      earthGrad.addColorStop(0.65, '#e3d8c1');
      earthGrad.addColorStop(1, '#cfd0b8');
    }
    ctx.fillStyle = earthGrad;
    ctx.beginPath();
    ctx.arc(cx, cy, clearingR, 0, Math.PI * 2);
    ctx.fill();

    // Subtle tree canopy silhouettes around the edge of camp clearing
    const treeCount = 24;
    for (let i = 0; i < treeCount; i++) {
      const ang = (i / treeCount) * Math.PI * 2 + 0.13;
      const distR = clearingR + 10 + (i % 3) * 8;
      const tx = cx + Math.cos(ang) * distR;
      const ty = cy + Math.sin(ang) * distR;
      const tr = 16 + (i % 4) * 5;
      ctx.fillStyle = dark ? 'rgba(26, 56, 38, 0.55)' : 'rgba(72, 114, 76, 0.35)';
      ctx.beginPath();
      ctx.arc(tx, ty, tr, 0, Math.PI * 2);
      ctx.fill();
    }

    // 2. Radiant heat flux shading per concentric ring + ring circles
    const pKW = currentFirePowerKW(sim.fire, cfg);
    const isLit = sim.fire.mode === 'LIT';
    const isBanked = sim.fire.mode === 'BANKED';
    const effKW = isLit ? pKW : isBanked ? pKW * 2.5 : 0;
    const airTemp = currentNightTempC(sim);
    const neededFlux = neededFluxKWPerM2(airTemp, cfg);

    const drawRings = Math.max(3, maxAgentRing);
    for (let r = drawRings; r >= 1; r--) {
      const rm = ringRadiusM(r, cfg);
      const outerPx = (rm + cfg.ringSpacingM * 0.5) * scale;
      const innerPx = Math.max(0.45 * scale, (rm - cfg.ringSpacingM * 0.5) * scale);

      const flux = effKW > 0 ? radiantFluxKWPerM2(effKW, rm, cfg.radiantFraction) : 0;
      const comfort = neededFlux > 1e-6 ? clamp(flux / neededFlux, 0, 1.35) : effKW > 0 ? 1 : 0;

      // Annular heat tint
      if (comfort > 0.03) {
        ctx.save();
        ctx.beginPath();
        ctx.arc(cx, cy, outerPx, 0, Math.PI * 2);
        ctx.arc(cx, cy, innerPx, 0, Math.PI * 2, true);
        const heatAlpha = Math.min(0.32, comfort * (isLit ? 0.24 : 0.14));
        ctx.fillStyle = `rgba(240, 134, 48, ${heatAlpha.toFixed(3)})`;
        ctx.fill();
        ctx.restore();
      }
    }

    // 3. Firelight radius glow & ring
    const litR = isLit ? litRadiusM(pKW, cfg.lightRadiusMPerSqrtKW) : isBanked ? 2.5 : 0;
    if (litR > 0.2) {
      const litPx = litR * scale;
      const lg = ctx.createRadialGradient(cx, cy, 4, cx, cy, litPx);
      lg.addColorStop(0, isLit ? 'rgba(255, 210, 120, 0.26)' : 'rgba(235, 130, 52, 0.14)');
      lg.addColorStop(0.55, isLit ? 'rgba(240, 148, 62, 0.11)' : 'rgba(215, 98, 42, 0.06)');
      lg.addColorStop(1, 'rgba(240, 148, 62, 0)');
      ctx.fillStyle = lg;
      ctx.beginPath();
      ctx.arc(cx, cy, litPx, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = isLit
        ? dark
          ? 'rgba(252, 206, 114, 0.58)'
          : 'rgba(196, 118, 22, 0.65)'
        : 'rgba(225, 132, 66, 0.42)';
      ctx.lineWidth = 1.4;
      ctx.setLineDash([6, 4]);
      ctx.beginPath();
      ctx.arc(cx, cy, litPx, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);

      // Firelight label on top-right edge
      ctx.font = '600 10px ui-monospace, Menlo, monospace';
      const fLabel = `Firelight ${litR.toFixed(1)} m`;
      const ang = -Math.PI * 0.22;
      const lx = cx + Math.cos(ang) * litPx;
      const ly = cy + Math.sin(ang) * litPx;
      ctx.fillStyle = dark ? '#fad183' : '#9c5210';
      ctx.fillText(fLabel, clamp(lx + 4, 8, w - 108), clamp(ly - 4, 42, h - 10));
    }

    // 4. Concentric ring strokes & crisp non-overlapping labels
    for (let r = 1; r <= drawRings; r++) {
      const rm = ringRadiusM(r, cfg);
      const rPx = rm * scale;
      ctx.strokeStyle = dark ? 'rgba(240, 224, 200, 0.22)' : 'rgba(54, 42, 28, 0.26)';
      ctx.lineWidth = 1;
      ctx.setLineDash([3, 4]);
      ctx.beginPath();
      ctx.arc(cx, cy, rPx, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);

      // Place ring labels cleanly staggered at upper-left outside rings so seated agents never obscure them
      ctx.font = '600 9.5px ui-monospace, Menlo, monospace';
      ctx.fillStyle = dark ? 'rgba(226, 212, 194, 0.78)' : 'rgba(66, 52, 36, 0.85)';
      const cap = ringCapacity(r, cfg);
      const labelAng = -Math.PI * 0.68 + (r - 1) * 0.10;
      const lx = cx + Math.cos(labelAng) * (rPx + 10);
      const ly = cy + Math.sin(labelAng) * (rPx + 10);
      ctx.textAlign = 'right';
      ctx.fillText(`R${r} · ${rm.toFixed(1)}m (${cap})`, lx - (r === 1 ? 8 : 2), ly - (r === 1 ? 4 : 0));
      ctx.textAlign = 'left';
    }

    // 5. Time-of-day sky tint around outer dark perimeter (preserving warm hearth center)
    const { darkness, twilight } = daylightLighting(sim);
    if (twilight > 0.03) {
      ctx.fillStyle = `rgba(218, 114, 46, ${(twilight * 0.1).toFixed(3)})`;
      ctx.fillRect(0, 0, w, h);
    }
    if (darkness > 0.02) {
      const outerA = darkness * (dark ? 0.56 : 0.26);
      const innerR = litR > 0.2 ? litR * scale * 0.8 : 10;
      const outerR = Math.max(innerR + 60, Math.hypot(w, h) * 0.52);
      const ng = ctx.createRadialGradient(cx, cy, innerR * 0.2, cx, cy, outerR);
      const centerA = isLit ? 0.0 : isBanked ? outerA * 0.35 : outerA;
      const tintRgb = dark ? '10, 14, 26' : '34, 40, 62';
      ng.addColorStop(0, `rgba(${tintRgb}, ${centerA.toFixed(3)})`);
      ng.addColorStop(0.45, `rgba(${tintRgb}, ${(outerA * (isLit ? 0.45 : 0.85)).toFixed(3)})`);
      ng.addColorStop(1, `rgba(${tintRgb}, ${Math.min(0.72, outerA + 0.08).toFixed(3)})`);
      ctx.fillStyle = ng;
      ctx.fillRect(0, 0, w, h);
    }

    // 6. Firewood pile graphic (placed safely outside seating rings at bottom-right of clearing)
    const pileDistM = Math.min(viewRadiusM - 1.6, Math.max(4.8, maxRingM + 1.8));
    const pileSx = cx + pileDistM * 0.78 * scale;
    const pileSy = cy + pileDistM * 0.64 * scale;
    this.drawFirewoodPile(ctx, sim, pileSx, pileSy, theme);

    // 7. Animated flickering campfire at center (sized cleanly inside Ring 1)
    const agentR = clamp(cfg.seatWidthM * 0.43 * scale, 6.2, 8.8);
    this.drawCampfire(ctx, sim, cx, cy, scale, agentR, animTimeSec);

    // 8. Agents around the camp
    const phase = getDayPhase(sim);

    for (let i = 0; i < sim.agents.length; i++) {
      const a = sim.agents[i];
      let sx: number;
      let sy: number;
      let isAway = false;

      if (phase !== 'Daylight' && a.task !== 'FETCH_EMBERS') {
        // Seated around concentric rings
        sx = cx + (a.seatX - sim.grid.campX) * scale;
        sy = cy + (a.seatY - sim.grid.campY) * scale;
      } else {
        const dx = a.x - sim.grid.campX;
        const dy = a.y - sim.grid.campY;
        const distM = Math.hypot(dx, dy);
        if (distM <= 18 && a.task !== 'FETCH_EMBERS') {
          // Resting at camp during day: display neatly around their seat position
          sx = cx + (a.seatX - sim.grid.campX) * scale;
          sy = cy + (a.seatY - sim.grid.campY) * scale;
        } else {
          // Out in woodland / fetching embers: show along clearing perimeter in direction of travel
          isAway = true;
          const ang = Math.atan2(dy, dx);
          const rimR = (viewRadiusM - 1.05) * scale;
          sx = cx + Math.cos(ang) * rimR;
          sy = cy + Math.sin(ang) * rimR;
        }
      }

      const isSelected = selectedAgentId === a.id;
      this.drawCampAgent(ctx, sim, a, sx, sy, agentR, isSelected, isAway, effKW, neededFlux, animTimeSec);
      this.screenAgents.push({ id: a.id, sx, sy, r: agentR });
    }

    // 9. Weather overlays (rain & cold)
    this.drawWeatherOverlay(ctx, sim, 0, 0, w, h, animTimeSec);

    // 10. Crisp floating Camp Header Pill inside canvas
    this.drawCampHeaderPill(ctx, sim, w, theme);
  }

  private drawCampfire(
    ctx: CanvasRenderingContext2D,
    sim: Sim,
    cx: number,
    cy: number,
    scale: number,
    agentR: number,
    t: number,
  ): void {
    const mode = sim.fire.mode;
    const pKW = currentFirePowerKW(sim.fire, sim.config);
    const maxSafeR = Math.max(10, ringRadiusM(1, sim.config) * scale - agentR - 6);
    const stoneRingR = Math.min(maxSafeR, Math.max(12, 0.52 * scale));

    // Ash pit base
    ctx.fillStyle = mode === 'OUT' ? '#3a3836' : '#261e1a';
    ctx.beginPath();
    ctx.arc(cx, cy, stoneRingR, 0, Math.PI * 2);
    ctx.fill();

    // Stone hearth ring
    const stoneCount = 12;
    for (let i = 0; i < stoneCount; i++) {
      const ang = (i / stoneCount) * Math.PI * 2;
      const sx = cx + Math.cos(ang) * stoneRingR;
      const sy = cy + Math.sin(ang) * stoneRingR;
      ctx.fillStyle = i % 2 === 0 ? '#655c54' : '#534b44';
      ctx.strokeStyle = '#1b1714';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(sx, sy, Math.max(3.2, stoneRingR * 0.22), 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }

    // Crossed firewood logs in pit
    ctx.save();
    ctx.translate(cx, cy);
    for (const rot of [-0.55, 0.45, 1.45]) {
      ctx.save();
      ctx.rotate(rot);
      ctx.fillStyle = mode === 'OUT' ? '#4a433d' : '#4a3220';
      this.roundRect(ctx, -stoneRingR * 0.72, -2.5, stoneRingR * 1.44, 5, 2);
      ctx.fill();
      ctx.restore();
    }
    ctx.restore();

    if (mode === 'LIT') {
      const powerFactor = clamp(Math.sqrt(Math.max(1, pKW)) / 4.2, 0.55, 1.55);
      const flameH = stoneRingR * 1.65 * powerFactor;
      const flameW = stoneRingR * 0.92 * powerFactor;
      const sway = Math.sin(t * 9.3) * 2.5 + Math.cos(t * 14.7) * 1.3;
      const flick = 1 + 0.09 * Math.sin(t * 13.1);

      // Soft warm glow right over fire
      const glow = ctx.createRadialGradient(cx, cy - 3, 2, cx, cy, stoneRingR * 2.6 * powerFactor);
      glow.addColorStop(0, 'rgba(255, 224, 130, 0.65)');
      glow.addColorStop(0.5, 'rgba(242, 118, 34, 0.28)');
      glow.addColorStop(1, 'rgba(242, 118, 34, 0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(cx, cy, stoneRingR * 2.6 * powerFactor, 0, Math.PI * 2);
      ctx.fill();

      // Outer crimson-orange flame
      ctx.fillStyle = '#ea6224';
      ctx.beginPath();
      ctx.moveTo(cx - flameW * 0.68, cy + 4);
      ctx.quadraticCurveTo(cx - flameW * 0.85, cy - flameH * 0.45, cx + sway, cy - flameH * flick);
      ctx.quadraticCurveTo(cx + flameW * 0.85, cy - flameH * 0.45, cx + flameW * 0.68, cy + 4);
      ctx.closePath();
      ctx.fill();

      // Mid amber flame
      ctx.fillStyle = '#f5a638';
      ctx.beginPath();
      ctx.moveTo(cx - flameW * 0.45, cy + 3);
      ctx.quadraticCurveTo(cx - flameW * 0.52, cy - flameH * 0.35, cx + sway * 0.7, cy - flameH * 0.74 * flick);
      ctx.quadraticCurveTo(cx + flameW * 0.52, cy - flameH * 0.35, cx + flameW * 0.45, cy + 3);
      ctx.closePath();
      ctx.fill();

      // Hot golden-white core
      ctx.fillStyle = '#fff0b8';
      ctx.beginPath();
      ctx.arc(cx + sway * 0.2, cy - flameH * 0.16, flameW * 0.28, 0, Math.PI * 2);
      ctx.fill();

      // Animated rising sparks
      for (let s = 0; s < 5; s++) {
        const phase = (t * 0.85 + s * 0.21) % 1;
        const spX = cx + Math.sin(t * 4 + s * 2.3) * (flameW * 0.65);
        const spY = cy - phase * flameH * 1.45;
        ctx.fillStyle = `rgba(255, 224, 138, ${(1 - phase).toFixed(2)})`;
        ctx.beginPath();
        ctx.arc(spX, spY, 1.5 * (1 - phase * 0.5), 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (mode === 'BANKED') {
      const breath = 0.72 + 0.28 * Math.sin(t * 2.4);
      const cg = ctx.createRadialGradient(cx, cy, 2, cx, cy, stoneRingR * 0.85);
      cg.addColorStop(0, `rgba(255, 160, 56, ${(0.88 * breath).toFixed(2)})`);
      cg.addColorStop(0.55, `rgba(210, 68, 22, ${(0.65 * breath).toFixed(2)})`);
      cg.addColorStop(1, 'rgba(120, 35, 16, 0)');
      ctx.fillStyle = cg;
      ctx.beginPath();
      ctx.arc(cx, cy, stoneRingR * 0.85, 0, Math.PI * 2);
      ctx.fill();
    } else if (mode === 'EMBERS') {
      const pulse = 0.55 + 0.45 * Math.sin(t * 3.1);
      for (let e = 0; e < 7; e++) {
        const ang = e * 0.92;
        const dist = (e % 3) * stoneRingR * 0.22;
        ctx.fillStyle = `rgba(232, 76, 38, ${(0.45 + 0.45 * pulse).toFixed(2)})`;
        ctx.beginPath();
        ctx.arc(cx + Math.cos(ang) * dist, cy + Math.sin(ang) * dist, 2.2, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  private drawFirewoodPile(
    ctx: CanvasRenderingContext2D,
    sim: Sim,
    px: number,
    py: number,
    theme: ThemeMode,
  ): void {
    const dark = theme === 'dark';
    const kg = sim.pileKg;
    const isWet = sim.pileMoisture > sim.config.dryMoisture + 0.05;

    // Ground pad under pile
    ctx.fillStyle = dark ? 'rgba(28, 23, 18, 0.72)' : 'rgba(195, 182, 158, 0.72)';
    ctx.strokeStyle = dark ? 'rgba(240, 224, 200, 0.16)' : 'rgba(60, 48, 34, 0.24)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.ellipse(px, py + 6, 26, 11, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Stacked triangular log pyramid scaled by pileKg (0 to ~100 kg -> 0 to 15 logs)
    const logCount = kg <= 0.1 ? 0 : Math.min(15, Math.max(1, Math.ceil(kg / 6.5)));
    const rows = [5, 4, 3, 2, 1];
    let drawn = 0;
    const logR = 4.4;
    for (let rowIdx = 0; rowIdx < rows.length && drawn < logCount; rowIdx++) {
      const cols = rows[rowIdx];
      const rowY = py + 4 - rowIdx * (logR * 1.55);
      const startX = px - ((cols - 1) * (logR * 1.9)) / 2;
      for (let c = 0; c < cols && drawn < logCount; c++) {
        const lx = startX + c * (logR * 1.9);
        ctx.fillStyle = isWet ? '#6c503c' : '#9c6334';
        ctx.strokeStyle = '#24150a';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.arc(lx, rowY, logR, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        // Cut heartwood core dot
        ctx.fillStyle = isWet ? '#8e715b' : '#cfa06b';
        ctx.beginPath();
        ctx.arc(lx, rowY, logR * 0.45, 0, Math.PI * 2);
        ctx.fill();
        drawn++;
      }
    }

    // Live kg pill label
    const wetStr = isWet ? ` · ${Math.round(sim.pileMoisture * 100)}% wet` : '';
    const text = `Pile ${kg.toFixed(1)} kg${wetStr}`;
    ctx.font = '600 10px ui-monospace, Menlo, monospace';
    const tw = ctx.measureText(text).width;
    ctx.fillStyle = dark ? 'rgba(18, 15, 13, 0.85)' : 'rgba(253, 248, 240, 0.92)';
    this.roundRect(ctx, px - tw / 2 - 5, py + 15, tw + 10, 15, 4);
    ctx.fill();
    ctx.strokeStyle = isWet ? 'rgba(86, 168, 220, 0.55)' : 'rgba(232, 133, 58, 0.35)';
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.fillStyle = isWet ? '#7dc3ee' : dark ? '#eee3d2' : '#2b2218';
    ctx.fillText(text, px - tw / 2, py + 25.5);
  }

  private drawCampAgent(
    ctx: CanvasRenderingContext2D,
    sim: Sim,
    a: Agent,
    sx: number,
    sy: number,
    r: number,
    selected: boolean,
    isAway: boolean,
    effKW: number,
    neededFlux: number,
    t: number,
  ): void {
    const color = ARCHETYPE_COLORS[a.archetype] || '#e8853a';
    const cfg = sim.config;

    ctx.save();
    if (isAway) ctx.globalAlpha = 0.52;

    // Selection reticle
    if (selected) {
      const selR = r + 5 + 1.2 * Math.sin(t * 6);
      ctx.strokeStyle = '#ffe599';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.arc(sx, sy, selR, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Cold/warm rim cue when seated at night
    if (!isAway && getDayPhase(sim) !== 'Daylight') {
      const d = ringRadiusM(a.seatRing, cfg);
      const flux = effKW > 0 ? radiantFluxKWPerM2(effKW, d, cfg.radiantFraction) : 0;
      const sf = neededFlux > 1e-6 ? clamp((neededFlux - flux) / neededFlux, 0, 1) : 0;
      if (sf > 0.35) {
        ctx.strokeStyle = `rgba(116, 186, 248, ${(sf * 0.85).toFixed(2)})`;
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.arc(sx, sy, r + 2.4, 0, Math.PI * 2);
        ctx.stroke();
      }
    }

    // Agent fill circle
    ctx.fillStyle = color;
    ctx.strokeStyle = '#15120f';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(sx, sy, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Agent ID number inside circle when big enough
    if (r >= 6.8) {
      ctx.font = `700 ${r >= 8.2 ? 9 : 7.5}px ui-monospace, Menlo, monospace`;
      ctx.fillStyle = '#14110d';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(String(a.id), sx, sy + 0.5);
      ctx.textAlign = 'start';
      ctx.textBaseline = 'alphabetic';
    }

    // Carrying wood bundle
    if (a.carryKg > 0.1 || a.task === 'RETURN_WOOD') {
      this.drawWoodBundleIcon(ctx, sx + r + 3, sy - r + 2, 1.05);
    }

    // Injury marker
    if (a.injuryDaysLeft > 0) {
      ctx.fillStyle = '#e05a68';
      ctx.beginPath();
      ctx.arc(sx + r * 0.72, sy + r * 0.72, 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#fff';
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.moveTo(sx + r * 0.72 - 2, sy + r * 0.72);
      ctx.lineTo(sx + r * 0.72 + 2, sy + r * 0.72);
      ctx.moveTo(sx + r * 0.72, sy + r * 0.72 - 2);
      ctx.lineTo(sx + r * 0.72, sy + r * 0.72 + 2);
      ctx.stroke();
    }

    ctx.restore();
  }

  private drawCampHeaderPill(ctx: CanvasRenderingContext2D, sim: Sim, w: number, theme: ThemeMode): void {
    const dark = theme === 'dark';
    const { day, time } = formatTickTime(sim.tick, sim.config.ticksPerHour);
    const phase = getDayPhase(sim);
    const temp = Math.round(currentNightTempC(sim));
    const pKW = currentFirePowerKW(sim.fire, sim.config);
    const fireTag =
      sim.fire.mode === 'LIT'
        ? `LIT ${pKW.toFixed(1)} kW`
        : sim.fire.mode === 'BANKED'
          ? `BANKED ${sim.fire.fuelKg.toFixed(1)} kg`
          : sim.fire.mode === 'EMBERS'
            ? `EMBERS ${sim.fire.emberHoursLeft.toFixed(1)}h`
            : 'FIRE OUT';
    const rainTag = isRaining(sim) ? ' · RAIN' : '';
    const text = `Day ${day} · ${time} · ${phase} · ${fireTag} · ${temp}°C${rainTag}`;

    ctx.font = '600 11px ui-monospace, Menlo, monospace';
    const tw = ctx.measureText(text).width;
    const px = Math.floor((w - (tw + 20)) / 2);
    const py = 10;

    ctx.fillStyle = dark ? 'rgba(18, 15, 13, 0.82)' : 'rgba(254, 250, 242, 0.88)';
    this.roundRect(ctx, px, py, tw + 20, 22, 11);
    ctx.fill();
    ctx.strokeStyle = dark ? 'rgba(232, 133, 58, 0.35)' : 'rgba(180, 108, 42, 0.35)';
    ctx.lineWidth = 1;
    ctx.stroke();

    ctx.fillStyle = dark ? '#f0e8dc' : '#241c14';
    ctx.fillText(text, px + 10, py + 14.5);
  }

  private drawWeatherOverlay(
    ctx: CanvasRenderingContext2D,
    sim: Sim,
    ox: number,
    oy: number,
    w: number,
    h: number,
    t: number,
  ): void {
    if (isRaining(sim)) {
      ctx.fillStyle = 'rgba(42, 74, 112, 0.14)';
      ctx.fillRect(ox, oy, w, h);

      ctx.strokeStyle = 'rgba(162, 212, 252, 0.45)';
      ctx.lineWidth = 1.1;
      const dropCount = 72;
      ctx.beginPath();
      for (let i = 0; i < dropCount; i++) {
        const seedX = ((i * 73.13) % 1) * w;
        const speed = 260 + (i % 5) * 42;
        const yOff = (t * speed + i * 51.7) % (h + 24);
        const xOff = (seedX - yOff * 0.22 + w * 2) % w;
        const x = ox + xOff;
        const y = oy + yOff - 12;
        ctx.moveTo(x, y);
        ctx.lineTo(x - 3.5, y + 13);
      }
      ctx.stroke();
    }

    if (sim.tick < sim.coldUntilTick) {
      const grad = ctx.createRadialGradient(
        ox + w / 2,
        oy + h / 2,
        Math.min(w, h) * 0.32,
        ox + w / 2,
        oy + h / 2,
        Math.max(w, h) * 0.62,
      );
      grad.addColorStop(0, 'rgba(130, 198, 250, 0)');
      grad.addColorStop(1, 'rgba(130, 198, 250, 0.22)');
      ctx.fillStyle = grad;
      ctx.fillRect(ox, oy, w, h);
    }
  }

  private roundRect(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    w: number,
    h: number,
    r: number,
  ): void {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + w - r, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + r);
    ctx.lineTo(x + w, y + h - r);
    ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    ctx.lineTo(x + r, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - r);
    ctx.lineTo(x, y + r);
    ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.closePath();
  }
}
