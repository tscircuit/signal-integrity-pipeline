/** Model bytes that serialize as exact UTF-8 in exported solver inputs. */
export class IbisModelBytes extends Uint8Array {
  /** Decode only when exporting captured model bytes as JSON. */
  toJSON(): string {
    return new TextDecoder("utf-8", { fatal: true, ignoreBOM: true }).decode(
      this,
    )
  }
}
