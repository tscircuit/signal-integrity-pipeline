import { fail } from "./diagnostics"
import { INVALID_SAMPLE_FIELDS } from "./spice-vectors-shared"

/** A missing field also converts to NaN and indicates a truncated capture. */
export function readSample(nextField: () => string | undefined): number {
  const value = Number(nextField())
  if (!Number.isFinite(value)) fail("waveform", INVALID_SAMPLE_FIELDS)
  return value
}
