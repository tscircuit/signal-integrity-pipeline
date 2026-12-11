import type { CircuitJsonUtilObjects } from "@tscircuit/circuit-json-util"
import type { GraphicsObject } from "graphics-debug"
import type { Copper } from "../model"
import { drawJoin } from "./copper/draw-join"
import { toBoardPoint } from "./copper/to-board-point"
import { drawContacts } from "./copper-geometry-marks"
import { drawBoard } from "./draw-board"
import { drawOriginalWires } from "./draw-original-wires"
import { drawSection } from "./draw-section"
import { drawPlanPolygon } from "./plan/draw-plan-polygon"
import { getBoardBounds } from "./plan/get-board-bounds"
import { planColors, planPourFills } from "./plan-visual-types"

/** Fit annotation and marker sizes to the physical board width. */
const BOARD_UNITS = 80

/** Draw physical reference copper, section boundaries, contacts, vias and joins. */
export function drawCopperGeometry({
  db,
  geometry,
  error,
}: {
  db: CircuitJsonUtilObjects
  geometry?: Copper
  error?: string
}): GraphicsObject {
  const board = getBoardBounds(db)
  const unitMm = (board.maxX - board.minX) / BOARD_UNITS || 0.1
  const drawing = drawBoard({ db, board, unitMm, error })
  if (!geometry) return drawing

  const sections = geometry.sections.map((section, index) =>
    drawSection({ section, pours: geometry.pours, index, db, unitMm }),
  )
  const joins = geometry.wires.flatMap((wire) => wire.joins || [])
  const pcbTraceIds = new Set(
    geometry.wires.flatMap(
      (wire) => wire.contributingPcbTraceIds || [wire.pcbTraceId],
    ),
  )
  const pours = geometry.pours.flatMap(({ polygon }) => {
    const [outer, ...holes] = polygon
    if (!outer?.length) return []
    return drawPlanPolygon({
      points: outer.map(toBoardPoint),
      holes: holes.map((ring) => ring.map(toBoardPoint)),
      fill: planPourFills.pink,
      stroke: planColors.rail,
      strokeWidth: unitMm * 0.12,
    })
  })
  return {
    ...drawing,
    polygons: [...(drawing.polygons || []), ...pours],
    lines: [
      ...drawOriginalWires({ db, pcbTraceIds, unitMm }),
      ...sections.flatMap(({ lines }) => lines),
      ...joins.flatMap((join) => drawJoin({ join, unitMm })),
    ],
    circles: drawContacts({ geometry, unitMm }),
    texts: [
      ...(drawing.texts || []),
      ...sections.flatMap(({ text }) => {
        if (text) return [text]
        return []
      }),
    ],
  }
}
