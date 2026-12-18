import type { Probe } from "./probe"

/** A buffer's die pad and the die ground its single-ended waveform is measured against. */
export interface DiePad {
  readonly padNode: string
  readonly groundNode: string
  readonly groundSourceId: Probe["referenceSourceId"]
}
