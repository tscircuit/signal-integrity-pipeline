import { evaluateLogDistanceIntegral } from "./cross-section-integrals"
import { evaluateLogDistanceDoubleIntegral } from "./evaluate-log-distance-double-integral"
import { evaluateNormalFieldDoubleIntegral } from "./evaluate-normal-field-double-integral"

/** Exact potential or upward field primitive at one endpoint pair. */
export function evaluateParallelPanelIntegral({
  x,
  v,
  tangentX,
  tangentZ,
  isNormalField,
}: {
  x: number
  v: number
  tangentX: number
  tangentZ: number
  isNormalField: boolean
}): number {
  if (isNormalField)
    return (
      tangentZ * evaluateLogDistanceIntegral({ x, y: v }) +
      tangentX * evaluateNormalFieldDoubleIntegral({ x, y: v })
    )
  return -evaluateLogDistanceDoubleIntegral({ x, y: v })
}
