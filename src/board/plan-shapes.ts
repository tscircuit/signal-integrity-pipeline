import type { CircuitJsonUtilObjects } from "@tscircuit/circuit-json-util"
import type { Polygon, Viewbox } from "graphics-debug"
import { buildComponentShapes } from "./build-component-shapes"
import { buildPadShapes } from "./build-pad-shapes"
import { buildPourShapes } from "./build-pour-shapes"
import type { SourcePortId } from "./ids"
import { getBoxPoints } from "./plan/get-box-points"
import type { PlanPort } from "./plan/index-plan-ports"
import type { PlanPolygon } from "./plan-visual-types"

/** Keep fills subtle since the SVG renderer draws all polygons above trace lines. */
export function buildBoardShapes({
  db,
  board,
  active,
  ports,
  unitMm,
}: {
  db: CircuitJsonUtilObjects
  board: Viewbox
  active: ReadonlySet<SourcePortId>
  ports: ReadonlyMap<SourcePortId, PlanPort>
  unitMm: number
}): PlanPolygon[] {
  const outline = db.pcb_board.getWhere({})?.outline
  let boardPoints = getBoxPoints(board)
  if (outline?.length) boardPoints = [...outline]
  const shapes: Polygon[] = [
    {
      points: boardPoints,
      fill: "rgba(248,250,252,0.16)",
      stroke: "#64748b",
      strokeWidth: unitMm * 0.6,
      layer: "board",
      label: "board",
    },
  ]
  return [
    ...shapes,
    ...buildPourShapes({ db, unitMm }),
    ...buildComponentShapes({ db, unitMm }),
    ...buildPadShapes({ db, unitMm, active, ports }),
  ]
}
