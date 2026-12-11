import { all_layers, type LayerRef, type PcbBoard } from "circuit-json"

/** Copper layer names in top-to-bottom order. */
export function copperLayers(board: PcbBoard): LayerRef[] {
  const boardLayers = all_layers.slice(0, board.num_layers)
  boardLayers.push(...boardLayers.splice(1, 1))
  return boardLayers
}
