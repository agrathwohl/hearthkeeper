import type { Config } from './config';
import type { Rng } from './rng';

export interface WoodGrid {
  n: number;
  cellM: number;
  campX: number;
  campY: number;
  cellAreaHa: number;
  cellCapKg: number;
  cells: Float64Array;
  /** Cell indices sorted ascending by distance from camp center. */
  cellsByDist: Int32Array;
  /** Euclidean distance (m) from camp center for each cell index. */
  distFromCamp: Float32Array;
  /** Indices inside the 20m camp clearing (kept at 0 wood). */
  campClearIndices: Int32Array;
}

const BARE_CELL_KG = 0.5;

interface GridGeometryCache {
  campX: number;
  campY: number;
  cellsByDist: Int32Array;
  distFromCamp: Float32Array;
  campClearIndices: Int32Array;
}

const GEOM_CACHE = new Map<string, GridGeometryCache>();

function getGridGeometry(n: number, cellM: number): GridGeometryCache {
  const key = `${n}:${cellM}`;
  const hit = GEOM_CACHE.get(key);
  if (hit) return hit;

  const campX = (n * cellM) / 2;
  const campY = (n * cellM) / 2;
  const total = n * n;
  const distFromCamp = new Float32Array(total);
  const indices = new Int32Array(total);
  const clearList: number[] = [];

  for (let y = 0; y < n; y++) {
    const cy = (y + 0.5) * cellM;
    const dy = cy - campY;
    for (let x = 0; x < n; x++) {
      const cx = (x + 0.5) * cellM;
      const dx = cx - campX;
      const idx = y * n + x;
      const dist = Math.sqrt(dx * dx + dy * dy);
      distFromCamp[idx] = dist;
      indices[idx] = idx;
      if (dist < 20) clearList.push(idx);
    }
  }

  indices.sort((a, b) => distFromCamp[a] - distFromCamp[b]);
  const entry: GridGeometryCache = {
    campX,
    campY,
    cellsByDist: indices,
    distFromCamp,
    campClearIndices: Int32Array.from(clearList),
  };
  GEOM_CACHE.set(key, entry);
  return entry;
}

/**
 * Create a 2D deadwood grid with smooth seeded spatial patchiness and
 * pre-sorted distance rings for fast nearest-wood queries.
 */
export function createWoodGrid(cfg: Config, rng: Rng): WoodGrid {
  const n = Math.max(4, Math.floor(cfg.worldSizeM / cfg.cellSizeM));
  const cellM = cfg.cellSizeM;
  const geom = getGridGeometry(n, cellM);
  const { campX, campY, cellsByDist, distFromCamp, campClearIndices } = geom;
  const cellAreaHa = (cellM * cellM) / 10000;
  const baseCellKg = cfg.woodStockKgPerHa * cellAreaHa;
  const cellCapKg = baseCellKg * 1.5;

  // Coarse noise grid (bilinearly interpolated) for natural forest patches
  const patchCells = 6;
  const gn = Math.ceil(n / patchCells) + 2;
  const coarse = new Float64Array(gn * gn);
  for (let i = 0; i < coarse.length; i++) {
    coarse[i] = rng.next() * 2 - 1; // [-1, 1]
  }

  const cells = new Float64Array(n * n);
  const patchiness = cfg.woodPatchiness;

  for (let y = 0; y < n; y++) {
    const gy = y / patchCells;
    const y0 = Math.floor(gy);
    const fy = gy - y0;
    const row0 = y0 * gn;
    const row1 = row0 + gn;
    const cellRow = y * n;

    for (let x = 0; x < n; x++) {
      const gx = x / patchCells;
      const x0 = Math.floor(gx);
      const fx = gx - x0;

      const v00 = coarse[row0 + x0];
      const v10 = coarse[row0 + x0 + 1];
      const v01 = coarse[row1 + x0];
      const v11 = coarse[row1 + x0 + 1];
      const top = v00 + (v10 - v00) * fx;
      const bot = v01 + (v11 - v01) * fx;
      const noise = top + (bot - top) * fy;

      const factor = 1 + patchiness * noise;
      const val = baseCellKg * (factor > 0.1 ? factor : 0.1);
      cells[cellRow + x] = val < cellCapKg ? val : cellCapKg;
    }
  }

  // Camp clearing itself (within 20m of hearth) starts cleared of deadwood
  for (let k = 0; k < campClearIndices.length; k++) {
    cells[campClearIndices[k]] = 0;
  }

  return { n, cellM, campX, campY, cellAreaHa, cellCapKg, cells, cellsByDist, distFromCamp, campClearIndices };
}

export function cellCenterX(grid: WoodGrid, idx: number): number {
  return ((idx % grid.n) + 0.5) * grid.cellM;
}

export function cellCenterY(grid: WoodGrid, idx: number): number {
  return (Math.floor(idx / grid.n) + 0.5) * grid.cellM;
}

/**
 * Find the nearest cell to camp holding at least `wantKg`.
 * If no cell holds `wantKg`, smoothly steps down to half, quarter, ... down to BARE_CELL_KG.
 */
export function findNearestWoodFromCamp(grid: WoodGrid, wantKg: number): number {
  const { cells, cellsByDist } = grid;
  const len = cellsByDist.length;
  let threshold = Math.max(BARE_CELL_KG, wantKg);
  while (true) {
    for (let k = 0; k < len; k++) {
      const idx = cellsByDist[k];
      if (cells[idx] >= threshold) return idx;
    }
    if (threshold <= BARE_CELL_KG) return -1;
    threshold = Math.max(BARE_CELL_KG, threshold * 0.5);
  }
}

/** Find the nearest viable wood cell to an arbitrary point (x, y) when a collector's current cell runs dry. */
export function findNearestWoodFromPoint(grid: WoodGrid, x: number, y: number, minKg = BARE_CELL_KG): number {
  const { n, cellM, cells } = grid;
  const gx = Math.max(0, Math.min(n - 1, Math.floor(x / cellM)));
  const gy = Math.max(0, Math.min(n - 1, Math.floor(y / cellM)));

  // Expanding Chebyshev ring search — finds nearby wood in O(ring^2) instead of full scan
  let best = -1;
  let bestD2 = Infinity;
  for (let r = 1; r < n; r++) {
    const minY = Math.max(0, gy - r);
    const maxY = Math.min(n - 1, gy + r);
    const minX = Math.max(0, gx - r);
    const maxX = Math.min(n - 1, gx + r);

    for (let cy = minY; cy <= maxY; cy++) {
      for (let cx = minX; cx <= maxX; cx++) {
        if (cy !== minY && cy !== maxY && cx !== minX && cx !== maxX) continue;
        const idx = cy * n + cx;
        if (cells[idx] >= minKg) {
          const d2 = (cx - gx) * (cx - gx) + (cy - gy) * (cy - gy);
          if (d2 < bestD2) {
            bestD2 = d2;
            best = idx;
          }
        }
      }
    }
    if (best >= 0) return best;
  }
  return -1;
}

/** Daily deadwood regrowth across all cells outside the camp clearing. Returns total kg added. */
export function regrowWoodDaily(grid: WoodGrid, cfg: Config): number {
  const addPerCell = (cfg.woodFallKgPerHaPerYear / 365) * grid.cellAreaHa;
  if (addPerCell <= 0) return 0;
  const { cells, cellCapKg, campClearIndices } = grid;
  const capMinusAdd = cellCapKg - addPerCell;
  const len = cells.length;
  let added = 0;
  for (let i = 0; i < len; i++) {
    const before = cells[i];
    if (before <= capMinusAdd) {
      cells[i] = before + addPerCell;
      added += addPerCell;
    } else if (before < cellCapKg) {
      cells[i] = cellCapKg;
      added += cellCapKg - before;
    }
  }
  // Undo regrowth on the ~4 camp clearing cells (avoids reading distFromCamp across all 6400 cells)
  for (let k = 0; k < campClearIndices.length; k++) {
    const idx = campClearIndices[k];
    added -= cells[idx];
    cells[idx] = 0;
  }
  return added;
}

export function totalWoodOnLandKg(grid: WoodGrid): number {
  let sum = 0;
  for (let i = 0; i < grid.cells.length; i++) sum += grid.cells[i];
  return sum;
}
