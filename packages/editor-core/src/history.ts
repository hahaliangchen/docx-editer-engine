export interface HistoryEntry<Op> {
  forward: readonly Op[]; inverse: readonly Op[]; before: number; after: number; time: number; key?: string
}
export class HistoryStack<Op> {
  readonly past: HistoryEntry<Op>[] = []
  readonly future: HistoryEntry<Op>[] = []
  constructor(readonly coalesceWindowMs = 650) {}
  push(entry: HistoryEntry<Op>, boundary: number) {
    const prev = this.past.at(-1)
    if (!this.future.length && prev && entry.key && prev.key === entry.key && prev.after === entry.before &&
        prev.after !== boundary && entry.time >= prev.time && entry.time - prev.time <= this.coalesceWindowMs) {
      this.past[this.past.length - 1] = { ...entry, before: prev.before,
        forward: [...prev.forward, ...entry.forward], inverse: [...entry.inverse, ...prev.inverse] }
    } else this.past.push(entry)
    this.future.length = 0
  }
}
