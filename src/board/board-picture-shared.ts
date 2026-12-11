import type { PcbColorOverrides } from "circuit-to-svg"
import type { CircuitJson } from "./schema"

/** Include nearby PCB records so their shapes can extend into the camera. */
const CROP_MARGIN = 0.1

/** Bound the number of stored crops and SVGs per board. */
const CACHED_CAMERAS_PER_BOARD = 6

/** Serialized camera bounds used to cache cropped Circuit JSON. */
type CameraKey = string

const crops = new WeakMap<CircuitJson, Map<CameraKey, CircuitJson>>()

/** Serialized bounds and dimensions used to cache board SVGs. */
type BoardSvgKey = string

const boards = new WeakMap<CircuitJson, Map<BoardSvgKey, string>>()

export {
  crops,
  type CameraKey,
  CROP_MARGIN,
  CACHED_CAMERAS_PER_BOARD,
  boards,
  type BoardSvgKey,
}

/** Dark, desaturated board colours so bright stage overlays stand out on a realistic top view. */
export const boardColors = {
  background: "#0c0f12",
  overrides: {
    copper: { top: "#8c7a4e", bottom: "#8c7a4e" },
    drill: "#07090a",
    silkscreen: { top: "#5d665f", bottom: "#5d665f" },
    boardOutline: "#58665e",
    soldermask: { top: "#0f2a1e", bottom: "#0f2a1e" },
    soldermaskOverCopper: { top: "#1d4532", bottom: "#1d4532" },
    soldermaskWithCopperUnderneath: { top: "#163a29", bottom: "#163a29" },
  } satisfies PcbColorOverrides,
}
