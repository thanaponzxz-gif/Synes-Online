// Hard-capped object pool. Everything is created up front (prewarm); nothing is allocated in the frame loop.
// `reservedCore` slots can only be taken by core items, so decoration can never starve a core impact.
export class ObjectPool<T> {
  readonly cap: number;
  readonly reservedCore: number;
  private readonly store: T[] = [];
  private readonly reset: (o: T) => void;
  private used = 0;
  private high = 0;
  private refused = 0;
  private coreRefused = 0;
  constructor(factory: () => T, reset: (o: T) => void, cap: number, reservedCore = 0) {
    if (cap < 1 || reservedCore < 0 || reservedCore >= cap) throw new RangeError('pool cap must exceed reservedCore');
    this.cap = cap;
    this.reservedCore = reservedCore;
    this.reset = reset;
    for (let i = 0; i < cap; i++) this.store.push(factory()); // prewarm to the hard cap
  }
  acquire(core = false): T | null {
    if (this.used >= this.cap || (!core && this.used >= this.cap - this.reservedCore)) { this.refused++; if (core) this.coreRefused++; return null; }
    const o = this.store[this.used++];
    if (this.used > this.high) this.high = this.used;
    this.reset(o);
    return o;
  }
  releaseAll(): void { this.used = 0; }
  get inUse(): number { return this.used; }
  get highWater(): number { return this.high; }
  get refusedCount(): number { return this.refused; }
  /** core requests the pool could not serve (the pool is sized so this stays 0; non-zero means a record produced more core items than planned) */
  get coreRefusedCount(): number { return this.coreRefused; }
  get created(): number { return this.store.length; }
}
