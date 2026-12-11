import type { CircuitJsonUtilObjects } from "@tscircuit/circuit-json-util"
import type { Line } from "graphics-debug"
import { getWirePoint } from "./copper/get-wire-point"
import { toBoardPoint } from "./copper/to-board-point"
import { drawSectionLabel } from "./copper-geometry-label"
import type { ReferencePour, WireSection } from "./copper-geometry-types"
import type { SectionMarks } from "./copper-geometry-visual-shared"
import { drawSectionBoundary } from "./draw-section-boundary"
import { getTraceColor } from "./plan-visual-types"

/** Draw one section with the layer and net of its reference. */
export function drawSection({
  section,
  pours,
  index,
  db,
  unitMm,
}: {
  section: WireSection
  pours: readonly ReferencePour[]
  index: number
  db: CircuitJsonUtilObjects
  unitMm: number
}): SectionMarks {
  const { startMm, endMm, wires, references } = section
  const color = getTraceColor(index)
  const label = references
    .map(({ layer, sourceNetId, lateralGapMm }) => {
      const name = db.source_net.get(sourceNetId)?.name || sourceNetId
      if (lateralGapMm === undefined) return `${name} (${layer})`
      return `${name} edge (${layer})`
    })
    .join(" / ")
  const lines = wires.flatMap((wire): Line[] => [
    {
      points: [startMm, endMm].map((positionMm) =>
        toBoardPoint(getWirePoint({ wire, positionMm })),
      ),
      strokeWidth: wire.widthMm,
      strokeColor: color,
      label: `${wire.layer} wire · ${label}`,
    },
    ...[startMm, endMm].flatMap((positionMm) =>
      drawSectionBoundary({ wire, positionMm, unitMm }),
    ),
  ])
  return {
    lines,
    text: drawSectionLabel({ section, pours, label, color, unitMm }),
  }
}
