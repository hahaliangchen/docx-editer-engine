import type { DocumentAdapter } from './adapter'
import { HistoryStack } from './history'
export interface Transaction<Op> { ops: readonly Op[]; expectedRevision?: number; coalesceKey?: string; time?: number }
export class EditorStore<Doc, Op, Selection = unknown, OutlineItem = unknown> {
  #doc: Doc
  #revision = 0
  #state = 0
  #saved = 0
  #listeners = new Set<() => void>()
  #history: HistoryStack<Op>
  constructor(readonly adapter: DocumentAdapter<Doc, Op, Selection, OutlineItem>, doc: Doc, coalesceWindowMs?: number) {
    this.#doc = doc
    this.#history = new HistoryStack(coalesceWindowMs)
  }
  get doc() { return this.#doc }
  get revision() { return this.#revision }
  get checkpoint() { return this.#state }
  get dirty() { return this.#state !== this.#saved }
  get canUndo() { return this.#history.past.length > 0 }
  get canRedo() { return this.#history.future.length > 0 }
  subscribe(fn: () => void) { this.#listeners.add(fn); return () => { this.#listeners.delete(fn) } }
  #emit() { for (const fn of this.#listeners) fn() }
  markSaved(checkpoint = this.#state) { this.#saved = checkpoint; this.#emit() }
  dispatch(tx: Transaction<Op>) {
    if (tx.expectedRevision !== undefined && tx.expectedRevision !== this.#revision) throw new Error('Revision conflict')
    if (!tx.ops.length) return
    const { doc, inverseOps } = this.adapter.apply(this.#doc, tx.ops)
    if (doc === this.#doc) return
    const next = ++this.#revision
    this.#history.push({ forward: [...tx.ops], inverse: inverseOps, before: this.#state, after: next,
      time: tx.time ?? Date.now(), key: tx.coalesceKey }, this.#saved)
    this.#doc = doc; this.#state = next; this.#emit()
  }
  undo() { return this.#move(true) }
  redo() { return this.#move(false) }
  #move(back: boolean) {
    const { past, future } = this.#history
    const [from, to] = back ? [past, future] : [future, past]
    const entry = from.at(-1)
    if (!entry) return false
    const { doc } = this.adapter.apply(this.#doc, back ? entry.inverse : entry.forward)
    from.pop(); to.push(entry)
    this.#doc = doc; this.#state = back ? entry.before : entry.after; this.#revision++; this.#emit()
    return true
  }
}
