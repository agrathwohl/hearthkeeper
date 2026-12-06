/**
 * Fast, deterministic PRNG (Mulberry32) with Gaussian and utility draws.
 * State is a single uint32 so snapshots and hashing are trivial.
 */
export class Rng {
  private state: number;

  constructor(seed: number) {
    // Mix seed with Murmur3 finalizer so nearby seeds (1, 2, 3) diverge immediately.
    let s = (seed >>> 0) ^ 0x9e3779b9;
    s = Math.imul(s ^ (s >>> 16), 0x85ebca6b);
    s = Math.imul(s ^ (s >>> 13), 0xc2b2ae35);
    this.state = (s ^ (s >>> 16)) >>> 0;
  }

  getState(): number {
    return this.state;
  }

  setState(s: number): void {
    this.state = s >>> 0;
  }

  /** Uniform float in [0, 1). */
  next(): number {
    let t = (this.state = (this.state + 0x6d2b79f5) >>> 0);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  /** Integer in [0, max). */
  int(max: number): number {
    return Math.floor(this.next() * max);
  }

  /** Bernoulli draw with probability p. */
  chance(p: number): boolean {
    if (p <= 0) return false;
    if (p >= 1) return true;
    return this.next() < p;
  }

  /** Standard normal draw N(0, 1) via Box-Muller. */
  normal(mean = 0, sd = 1): number {
    const u1 = Math.max(1e-12, this.next());
    const u2 = this.next();
    const z = Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2);
    return mean + z * sd;
  }
}

/** Named independent RNG substreams so toggling one mechanism never perturbs unrelated draws. */
export interface RngStreams {
  world: Rng;
  agents: Rng;
  forage: Rng;
  decide: Rng;
  fire: Rng;
  social: Rng;
  learn: Rng;
}

export function createStreams(seed: number): RngStreams {
  const base = seed >>> 0;
  return {
    world: new Rng(base + 11),
    agents: new Rng(base + 23),
    forage: new Rng(base + 37),
    decide: new Rng(base + 53),
    fire: new Rng(base + 71),
    social: new Rng(base + 97),
    learn: new Rng(base + 131),
  };
}
