import type { CircuitJsonUtilObjects } from "@tscircuit/circuit-json-util"
import { type PlanHeaderRow, planColors } from "../../board"
import { buildCompactRows } from "./build-compact-rows"
import { buildDetailedRows } from "./build-detailed-rows"
import { buildPartialRows } from "./build-partial-rows"
import { buildPathRow } from "./build-path-row"
import type { PlanFault } from "./fault"
import { measureTraces } from "./measure"
import { orderExtraTraces } from "./order-extra-traces"
import type { PlanPath } from "./visual"
import type { PlanTopology } from "./visual-topology"

/** Keep the header legible by summarizing longer paths. */
const MAX_DETAILED_PATH_ROWS = 4

/** List the resolved route, leading with the bypass when one bypasses it. */
export function buildPathRows({
  topology,
  paths,
  fault,
  db,
}: {
  topology?: PlanTopology
  paths: readonly PlanPath[]
  fault: PlanFault
  db: CircuitJsonUtilObjects
}): PlanHeaderRow[] {
  if (!paths.length) return []
  const measures = measureTraces(db)
  if (!topology) return buildPartialRows({ paths, fault, measures, db })
  const bypassRows = fault.overlays
    .filter(({ kind }) => kind === "short")
    .map((overlay) => {
      const isReversed = paths.some(
        ({ fromSourcePortId, toSourcePortId }) =>
          overlay.toSourcePortId === fromSourcePortId &&
          overlay.fromSourcePortId === toSourcePortId,
      )
      if (isReversed)
        return buildPathRow({
          fromSourcePortId: overlay.toSourcePortId,
          toSourcePortId: overlay.fromSourcePortId,
          legLabel: "Bypass",
          detail: "ideal connection",
          color: planColors.failure,
          db,
        })
      return buildPathRow({
        ...overlay,
        legLabel: "Bypass",
        detail: "ideal connection",
        color: planColors.failure,
        db,
      })
    })
  const extras = orderExtraTraces(topology)
  const rows = buildDetailedRows({ topology, extras, measures, db })
  const limit = MAX_DETAILED_PATH_ROWS
  if (rows.length + bypassRows.length <= limit) return [...bypassRows, ...rows]
  return [
    ...bypassRows,
    ...buildCompactRows({
      topology,
      extraTraceCount: extras.length,
      limit,
      measures,
      db,
    }),
  ]
}
