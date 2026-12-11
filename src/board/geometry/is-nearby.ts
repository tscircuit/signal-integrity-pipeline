import {
  ADJACENT_LAYER_OFFSET,
  type CopperProximity,
} from "./channel-copper-scope-with-bounds-shared"
import type { CopperBox } from "./copper-box"

/** Euclidean distance between bounding boxes is a lower bound on copper distance. */
export function isNearby({
  candidate,
  proximity,
}: {
  candidate: CopperBox
  proximity: CopperProximity
}): boolean {
  const { channelBoxes, nearbyGapMm } = proximity
  return channelBoxes.some((channelBox) => {
    const adjacentLayers =
      candidate.firstLayer <= channelBox.lastLayer + ADJACENT_LAYER_OFFSET &&
      channelBox.firstLayer <= candidate.lastLayer + ADJACENT_LAYER_OFFSET
    if (!adjacentLayers) return false

    const xGap = Math.max(
      0,
      channelBox.xy.xmin - candidate.xy.xmax,
      candidate.xy.xmin - channelBox.xy.xmax,
    )
    const yGap = Math.max(
      0,
      channelBox.xy.ymin - candidate.xy.ymax,
      candidate.xy.ymin - channelBox.xy.ymax,
    )
    return Math.hypot(xGap, yGap) <= nearbyGapMm
  })
}
