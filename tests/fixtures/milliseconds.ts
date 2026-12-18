/** Milliseconds in one second. */
const MILLISECONDS_PER_SECOND = 1000

/** Simulation time props are milliseconds; fixtures keep their timing in seconds. */
export function milliseconds(seconds: number): number
export function milliseconds(seconds: number | undefined): number | undefined
export function milliseconds(seconds: number | undefined): number | undefined {
  if (seconds === undefined) return undefined
  return seconds * MILLISECONDS_PER_SECOND
}
