import type { AnyCircuitElement } from "circuit-json"
import type { CircuitJson } from "../../src/board"
import {
  type RoutedPipelineSolver,
  simulationResultRecords,
} from "../../src/pipeline"

/**
 * The rendered board followed by the records `simulationResultRecords` writes for it: what a consumer
 * hands circuit-to-svg. Each experiment's own Circuit JSON is the pipeline's prepared copy, so it is not used.
 */
export function simulationResultCircuitJson({
  root,
  circuitJson,
}: {
  root: RoutedPipelineSolver
  circuitJson: CircuitJson
}): AnyCircuitElement[] {
  const experiments = root.experimentsAfter("ChannelTransientAnalysisSolver")
  return [
    ...(circuitJson as AnyCircuitElement[]),
    ...simulationResultRecords({ experiments }),
  ]
}
