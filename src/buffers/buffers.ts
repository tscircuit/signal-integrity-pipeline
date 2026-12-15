import * as converter from "@tscircuit/ibis-to-spice"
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
  M extends {
    pipelineId: string
    ibis_component_name: string
  },
  P extends { readonly models: readonly M[] },
>({
  validated,
  plans,
  define,
  ibisSwitchingCoefficientTolerance,
}: {
  validated: ValidatedIbisSources
  plans: readonly P[]
  ibisSwitchingCoefficientTolerance?: number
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
      const result = withIbisDiagnostic({
        modelId: model.pipelineId,
        read: () =>
          converter.convertIbisModelToSpice(
            source.bytes,
            input.definition,
            input.run,
            {
              sourceLabel: source.evidence.ibisModelAsset.project_relative_path,
            },
          ),
      })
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
