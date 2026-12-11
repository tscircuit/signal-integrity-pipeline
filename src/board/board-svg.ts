import { convertCircuitJsonToPcbSvg } from "circuit-to-svg"
import type { Viewbox } from "graphics-debug"
import {
  type BoardSvgKey,
  boardColors,
  boards,
  CACHED_CAMERAS_PER_BOARD,
} from "./board-picture-shared"
import { cropCircuit } from "./crop-circuit"
import type { CircuitJson } from "./schema"

/** circuit-to-svg is the slow part on large boards, so keep the last few cameras per board. */
export function boardSvg({
  circuit,
  view,
  width,
  height,
}: {
  circuit: CircuitJson
  view: Viewbox
  width: number
  height: number
}): string {
  const cache = boards.get(circuit) ?? new Map<BoardSvgKey, string>()
  boards.set(circuit, cache)
  const key = JSON.stringify([view, width, height])
  const svg =
    cache.get(key) ??
    convertCircuitJsonToPcbSvg(cropCircuit({ circuit, view }), {
      width,
      height,
      viewport: view,
      layer: "top",
      showSolderMask: true,
      showFabricationNotes: false,
      backgroundColor: boardColors.background,
      colorOverrides: boardColors.overrides,
    })
  cache.set(key, svg)
  if (cache.size > CACHED_CAMERAS_PER_BOARD)
    cache.delete(cache.keys().next().value!)
  return svg
}
