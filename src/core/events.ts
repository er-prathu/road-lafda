/** Events are queued during a tick and delivered at its end, so listeners never change a step midway. */
export class EventQueue<T extends Record<string, unknown>> {
  private listeners = new Map<keyof T, Set<(payload: never) => void>>();
  private pending: [keyof T, T[keyof T]][] = [];
  private delivering: [keyof T, T[keyof T]][] = [];

  on<K extends keyof T>(type: K, listener: (payload: T[K]) => void): () => void {
    let set = this.listeners.get(type);
    if (!set) this.listeners.set(type, (set = new Set()));
    set.add(listener as (payload: never) => void);
    return () => void set.delete(listener as (payload: never) => void);
  }

  emit<K extends keyof T>(type: K, payload: T[K]): void {
    this.pending.push([type, payload]);
  }

  /** Events emitted by listeners are delivered on the next flush. */
  flush(): void {
    const batch = this.pending;
    this.pending = this.delivering;
    this.delivering = batch;
    for (const [type, payload] of batch) {
      for (const listener of this.listeners.get(type) ?? []) listener(payload as never);
    }
    batch.length = 0;
  }
}
