import type { GraphicsObject } from "graphics-debug"
import { buildPlanLegend } from "./build-plan-legend"
import { buildSearchEnvelope } from "./build-search-envelope"
import { buildViaShapes } from "./plan/build-via-shapes"
import { clipPlanLines } from "./plan/clip-plan-lines"
import { clipPlanPolygons } from "./plan/clip-plan-polygons"
import { drawPlanPolygon } from "./plan/draw-plan-polygon"
import { getBoardBounds } from "./plan/get-board-bounds"
import { getBoxPoints } from "./plan/get-box-points"
import { getCopperSearchBox } from "./plan/get-copper-search-box"
import { getEndpointRadiusMm } from "./plan/get-endpoint-radius-mm"
import { getPointBounds } from "./plan/get-point-bounds"
import { drawCopper } from "./plan-copper"
import { buildPlanHeader } from "./plan-header"
import { placePlanLabels } from "./plan-labels"
import { buildBoardShapes } from "./plan-shapes"
import { buildPlanFrame } from "./plan-view"
import {
  type PlanPolygon,
  type PlanVisualScene,
  planColors,
} from "./plan-visual-types"
import { renderContactMarks } from "./render-contact-marks"
import { renderOverlays } from "./render-overlays"

/** Draw one attempted simulation with a separate centered text band. */
export function renderPlanDrawing(scene: PlanVisualScene): GraphicsObject {
  const { db, copperScope, faultSourcePortIds, ports } = scene
  const board = getBoardBounds(db)
  const active = new Set([
    ...scene.endpoints.map((end) => end.sourcePortId),
    ...faultSourcePortIds,
  ])
  for (const { fromSourcePortId, toSourcePortId } of [
    ...scene.traces,
    ...scene.overlays,
  ]) {
    active.add(fromSourcePortId)
    active.add(toSourcePortId)
  }
  const searchBox = copperScope && getCopperSearchBox({ board, copperScope })
  const frame = buildPlanFrame({ board, focus: searchBox })
  const { unitMm, crop } = frame
  const copper = drawCopper({ scene, ports, unitMm })
  const lines = [...copper.lines]
  if (searchBox) lines.push(buildSearchEnvelope({ searchBox, board, unitMm }))
  const polygons: PlanPolygon[] = [
    ...buildBoardShapes({ db, board, active, ports, unitMm }),
    ...buildViaShapes({ db, copperScope, unitMm }),
    ...copper.chevrons,
  ]
  const overlays = renderOverlays({ scene, unitMm })
  lines.push(...overlays.lines)
  polygons.push(...overlays.polygons)
  const radiusMm = getEndpointRadiusMm({
    unitMm,
    ports: [...ports.values()].filter(({ sourcePortId }) =>
      active.has(sourcePortId),
    ),
  })
  polygons.push(
    ...renderContactMarks({ scene, radiusMm, traceFaults: copper.faults }),
  )
  const boardPolygons = clipPlanPolygons({ polygons, crop })
  const boardLines = clipPlanLines({ lines, crop })
  const labels = placePlanLabels({
    scene,
    frame,
    ports,
    radiusMm,
    polygons: boardPolygons,
    lines: boardLines,
  })
  const extent = getPointBounds([
    ...labels.backgrounds.flatMap(({ points }) => points),
    ...labels.texts,
    ...boardPolygons.flatMap(({ points }) => points),
    ...boardLines.flatMap(({ points }) => points),
    ...getBoxPoints(frame.box),
  ])
  const rows = [...scene.rows]
  if (scene.summary) {
    const { text, scopedText } = scene.summary
    let summary = text
    if (
      scopedText &&
      searchBox &&
      (searchBox.minX > board.minX ||
        searchBox.maxX < board.maxX ||
        searchBox.minY > board.minY ||
        searchBox.maxY < board.maxY)
    )
      summary = scopedText
    rows.unshift({ text: summary, color: planColors.quiet })
  }
  let boardTopMm = frame.box.maxY
  if (extent) boardTopMm = extent.maxY
  const header = buildPlanHeader({
    scene: { ...scene, rows },
    frame,
    boardTopMm,
    legend: [
      ...buildPlanLegend({ scene, polygons: boardPolygons, lines: boardLines }),
      ...labels.pourLegendEntries,
    ],
  })
  return {
    title: scene.title,
    coordinateSystem: "cartesian",
    lines: [...boardLines, ...labels.leaders, ...header.lines],
    polygons: [
      ...boardPolygons.flatMap(drawPlanPolygon),
      ...labels.backgrounds,
    ],
    texts: [...labels.texts, ...header.texts],
    rects: header.rects,
  }
}
