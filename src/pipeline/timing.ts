import type { DriverPattern } from "../board"
import { channelEndSeconds } from "./channel-end-seconds"

/** Returns the latest end time after one pattern per channel, with quiet levels starting at t=0. */
export function defaultDurationSeconds(
  channels: readonly DriverPattern[],
): number {
  return Math.max(...channels.map(channelEndSeconds))
}

export { prbsPatterns } from "./timing-shared"
