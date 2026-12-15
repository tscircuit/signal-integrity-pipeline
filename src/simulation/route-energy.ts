/** A stored column and its coefficient in a sparse route energy row. */
type RouteEnergyEntry = [column: number, coefficient: number]

/** Sparse energy rows retain only terms integrated from a common physical slice. */
export class RouteEnergy {
  readonly rows: Map<number, number>[]

  /** Allocate one sparse row per node or cell. */
  constructor({ size }: { size: number }) {
    this.rows = Array.from({ length: size }, () => new Map())
  }
  /** Preserve integration order exactly; structural zeros consume no storage. */
  add({
    row,
    column,
    coefficient,
  }: {
    row: number
    column: number
    coefficient: number
  }): void {
    if (coefficient === 0) return
    this.set({
      row,
      column,
      coefficient: (this.rows[row].get(column) ?? 0) + coefficient,
    })
  }
  /** Replace hybrid terms without changing their floating-point evaluation. */
  set({
    row,
    column,
    coefficient,
  }: {
    row: number
    column: number
    coefficient: number
  }): void {
    const entries = this.rows[row]
    if (!Number.isFinite(coefficient))
      throw new Error("Route energy requires finite coefficients")
    if (coefficient === 0) {
      entries.delete(column)
      return
    }
    entries.set(column, coefficient)
  }
  /** Stable column order preserves the dense deck's text and floating-point summation. */
  entries(i: number): RouteEnergyEntry[] {
    return [...this.rows[i]].sort(([a], [b]) => a - b)
  }
  /** Temporary scaled matrices share the assembled sparsity, without dense allocation. */
  scaled(scale: number): RouteEnergy {
    const result = new RouteEnergy({ size: this.rows.length })
    for (const [i, row] of this.rows.entries()) {
      for (const [j, coefficient] of row) {
        result.set({ row: i, column: j, coefficient: coefficient * scale })
      }
    }
    return result
  }
}
