/** Quality tiers from PERFORMANCE_BUDGET.md, and the rule that trades sharpness for frame rate. */
/** `lodScale` shortens the distances at which detail drops. `lightCar` uses the coarser full-detail car. */
export interface Tier {
  name: "high" | "mobile" | "low"; fps: number; pixelRatio: number; shadowSize: number; lodScale: number; lightCar: boolean;
}

export const TIERS: Record<Tier["name"], Tier> = {
  high: { name: "high", fps: 60, pixelRatio: 1, shadowSize: 2048, lodScale: 1, lightCar: false },
  mobile: { name: "mobile", fps: 30, pixelRatio: 1.35, shadowSize: 1024, lodScale: 0.75, lightCar: true },
  low: { name: "low", fps: 30, pixelRatio: 0.7, shadowSize: 0, lodScale: 0.55, lightCar: true },
};

/** `?tier=` locks a tier. Otherwise touch screens start on mobile and everything else on high. */
export function pickTier(query: string | null, coarsePointer: boolean): { tier: Tier; locked: boolean } {
  if (query && query in TIERS) return { tier: TIERS[query as Tier["name"]], locked: true };
  return { tier: coarsePointer ? TIERS.mobile : TIERS.high, locked: false };
}

/** Lowers render scale in 10% steps to 60%, then drops shadows. Recovers slowly. Never touches physics. */
export class Governor {
  scale = 1;
  shadows = true;
  private bad = 0;
  private good = 0;

  constructor(private readonly targetFps: number) {}

  /** Feed an average frame rate over `seconds`. Returns true when the settings changed. */
  update(fps: number, seconds: number): boolean {
    const slow = fps < this.targetFps * 0.92;
    this.bad = slow ? this.bad + seconds : 0;
    this.good = slow ? 0 : this.good + seconds;
    if (this.bad >= 3) {
      this.bad = 0;
      if (this.scale > 0.6) this.scale = Math.max(0.6, Math.round((this.scale - 0.1) * 10) / 10);
      else if (this.shadows) this.shadows = false;
      else return false;
      return true;
    }
    if (this.good >= 20) {
      this.good = 0;
      if (!this.shadows) this.shadows = true;
      else if (this.scale < 1) this.scale = Math.min(1, Math.round((this.scale + 0.1) * 10) / 10);
      else return false;
      return true;
    }
    return false;
  }
}
