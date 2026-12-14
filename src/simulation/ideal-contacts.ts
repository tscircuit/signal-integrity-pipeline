/** A spanning forest of zero-volt shorts for coincident pads and unioned copper. */
export class IdealContacts {
  readonly lines: string[] = []
  private readonly parents = new Map<string, string>()
  /** SPICE node labels are case insensitive. */
  private root(node: string): string {
    let key = node.toLowerCase()
    while (this.parents.has(key)) key = this.parents.get(key)!
    return key
  }
  /** A redundant voltage constraint would leave its branch current undefined. */
  join({ from, to }: { from: string; to: string }): void {
    const a = this.root(from)
    const b = this.root(to)
    if (a === b) return
    this.parents.set(a, b)
    this.lines.push(`VCONTACT${this.lines.length} ${from} ${to} 0`)
  }
}
