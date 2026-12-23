import * as converter from "@tscircuit/ibis-to-spice"
import type { CircuitJson } from "../board"
import {
  type BufferModelDescriptor,
  describeRunStateError,
} from "./describe-run-state-error"
import { thinIbisSwitchingBreakpoints } from "./switching-breakpoints"
import type {
  CompiledIbisComponentsByPlan,
  ModelRunDefinition,
  ValidatedIbisSources,
} from "./types"
import { withIbisDiagnostic } from "./with-ibis-diagnostic"

/**
 * Convert the IBIS components in plan order using their validated source bytes.
 */
export function compileBuffers<
  M extends BufferModelDescriptor,
  P extends { readonly models: readonly M[] },
>({
  validated,
  plans,
  define,
  ibisSwitchingCoefficientTolerance,
  circuitJson,
}: {
  validated: ValidatedIbisSources
  plans: readonly P[]
  ibisSwitchingCoefficientTolerance?: number
  circuitJson?: Readonly<CircuitJson>
  define: (input: { model: M; plan: P }) => ModelRunDefinition
}): CompiledIbisComponentsByPlan {
  return plans.map((plan) =>
    plan.models.map((model) => {
      const index = validated.models.findIndex(
        (selected) => selected.pipelineId === model.pipelineId,
      )
      const definition = define({ model, plan })
      const source = validated.sources[index]
      const input: ModelRunDefinition = {
        ...definition,
        definition: {
          ...definition.definition,
          source: {
            file: source.evidence.ibsFile,
            sha256: source.evidence.sourceSha256,
          },
        },
      }
      let result: ReturnType<typeof converter.convertIbisModelToSpice>
      try {
        result = converter.convertIbisModelToSpice(
          source.bytes,
          input.definition,
          input.run,
          {
            sourceLabel: source.evidence.ibisModelAsset.project_relative_path,
          },
        )
      } catch (error) {
        const described = describeRunStateError({
          error,
          model,
          definition: input.definition,
          sourceText: source.text,
          circuitJson,
        })
        result = withIbisDiagnostic({
          modelId: model.pipelineId,
          port: described.port,
          read: () => {
            throw described.error
          },
        })
      }
      return {
        ...result,
        source: thinIbisSwitchingBreakpoints({
          source: result.source,
          tolerance: ibisSwitchingCoefficientTolerance,
        }),
        name: model.ibis_component_name,
        pipelineId: model.pipelineId,
        input,
        sourceEvidence: validated.sources[index].evidence,
      }
    }),
  )
}
