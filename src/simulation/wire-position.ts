import type { TraceWire } from "../board"
import type { ArcWire } from "./route-ladder-steps-shared"

/** Project arc distance onto the wire's signed longitudinal axis. */
export function wirePosition({
  wire,
  entry,
  distance,
}: {
  wire: TraceWire
  entry: ArcWire
  distance: number
}): number {
  if (entry.sign > 0) return wire.longitudinalMinMm + distance - entry.offset
  return wire.longitudinalMaxMm - distance + entry.offset
}
