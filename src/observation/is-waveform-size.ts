import { MINIMUM_WAVEFORM_SIZE } from "./spice-vector-format"

/** Check that the raw header declares a usable integer count. */
export function isWaveformSize(count: number): boolean {
  return Number.isSafeInteger(count) && count >= MINIMUM_WAVEFORM_SIZE
}
