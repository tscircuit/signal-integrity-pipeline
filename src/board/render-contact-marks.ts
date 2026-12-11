import { buildEndpointShape } from "./plan/build-endpoint-shape"
import { buildRing } from "./plan/build-ring"
import {
  type PlanPolygon,
  type PlanVisualScene,
  planColors,
} from "./plan-visual-types"

/** Draw declared endpoints and replace faulted endpoint glyphs with fault markers. */
export function renderContactMarks({
  scene,
  radiusMm,
  traceFaults,
}: {
  scene: PlanVisualScene
  radiusMm: number
  traceFaults: readonly PlanPolygon[]
}): PlanPolygon[] {
  const { ports, faultSourcePortIds } = scene
  const polygons: PlanPolygon[] = []
  for (const endpoint of scene.endpoints) {
    const point = ports.get(endpoint.sourcePortId)
    if (point && !faultSourcePortIds.has(endpoint.sourcePortId))
      polygons.push(
        ...buildEndpointShape({ point, endpoint, radiusMm, ports }).map(
          (shape) => ({
            ...shape,
            endpointKind: endpoint.kind,
          }),
        ),
      )
  }
  polygons.push(...traceFaults)
  for (const sourcePortId of faultSourcePortIds) {
    const port = ports.get(sourcePortId)
    if (!port) continue
    const label = `Fault port · ${port.label} (${sourcePortId})`
    polygons.push(
      {
        points: buildRing({ center: port, radiusMm: radiusMm * 1.08 }),
        fill: "#fff",
        stroke: planColors.failure,
        strokeWidth: radiusMm * 0.34,
        label,
        layer: "failure",
      },
      {
        points: buildRing({ center: port, radiusMm: radiusMm * 0.36 }),
        fill: planColors.failure,
        stroke: "none",
        label,
        layer: "failure",
      },
    )
  }
  return polygons
}
