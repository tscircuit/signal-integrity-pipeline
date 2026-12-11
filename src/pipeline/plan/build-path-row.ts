import type { CircuitJsonUtilObjects } from "@tscircuit/circuit-json-util"
import { getPinName, type PlanHeaderRow } from "../../board"
import type { PlanPath } from "./visual"

/** A path segment with its on-board endpoints. */
export function buildPathRow({
  legLabel,
  fromSourcePortId,
  toSourcePortId,
  detail,
  color,
  db,
}: Pick<PlanPath, "legLabel" | "fromSourcePortId" | "toSourcePortId"> & {
  detail: string
  color: string
  db: CircuitJsonUtilObjects
}): PlanHeaderRow {
  return {
    text: `${legLabel}: ${getPinName({ sourcePortId: fromSourcePortId, db })} → ${getPinName({ sourcePortId: toSourcePortId, db })} (${detail})`,
    color,
  }
}
