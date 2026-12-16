import { test } from "bun:test"
import assert from "node:assert/strict"
import { cloneCircuitJson } from "../../../src/board"
import { compileBuffers, validateIbisSources } from "../../../src/buffers"
import { rootScope } from "../../../src/kernel"
import {
  generalDeclarations,
  modelRunDefinition,
} from "../../../src/simulation"
import { renderTwoTraceExperiment } from "../../fixtures/channel-netlist"
import { routedVisualIbis } from "../../fixtures/routed-visual-fixture"
import { inverterModelPath } from "../../fixtures/two-trace-plan-input"

test("missing_run_state names the component, physical pin and IBIS signal for bound pins without a run state", async () => {
  const input = await renderTwoTraceExperiment()
  const modelRecord = input.circuitJson
    .filter((record) => record.type === "simulation_ibis_model")
    .at(0)
  assert.ok(modelRecord)
  const circuitJson = [
    ...cloneCircuitJson(input.circuitJson).map((record) => {
      if (
        record.type !== "simulation_ibis_model" ||
        record.simulation_ibis_model_id !== modelRecord.simulation_ibis_model_id
      ) {
        return record
      }
      return {
        ...record,
        ibis_pin_name_to_source_port_id: {
          ...record.ibis_pin_name_to_source_port_id,
          N4: "source_port_347",
        },
      }
    }),
    {
      type: "source_port" as const,
      source_port_id: "source_port_347",
      source_component_id: modelRecord.source_component_id,
      name: "DDR_DQS0",
      port_hints: ["DDR_DQS0", "N4"],
    },
  ]
  const component = circuitJson
    .filter((record) => record.type === "source_component")
    .find(
      (record) =>
        record.source_component_id === modelRecord.source_component_id,
    )
  assert.ok(component)
  const ibisSources = {
    [inverterModelPath]: routedVisualIbis.replace(
      "5 VCC POWER\n",
      "5 VCC POWER\nN4 DDR_DQS0 LVC1G04_IN_33\n",
    ),
  }
  const declarations = generalDeclarations({
    circuit: cloneCircuitJson(circuitJson),
    receiverPaths: input.receiverPaths,
    traceContacts: input.traceContacts,
    modeling: input.modeling,
    controls: input.controls,
  })
  const validated = validateIbisSources({
    models: declarations.models,
    ibisSources,
    scope: rootScope("buffers"),
  })
  assert.throws(
    () =>
      compileBuffers<
        (typeof declarations.models)[number],
        (typeof declarations.experiments)[number]
      >({
        validated: validated.value,
        plans: declarations.experiments,
        define: (args) => {
          const built = modelRunDefinition(args)
          return {
            ...built,
            definition: {
              ...built.definition,
              pinMap: {
                ...built.definition.pinMap,
                N4: "source_port_347",
              },
            },
          }
        },
        circuitJson,
      }),
    {
      code: "ibis_model",
      upstream: { source: "ibis-to-spice", code: "missing_run_state" },
      subjects: [
        { kind: "model", id: modelRecord.simulation_ibis_model_id },
        { kind: "record", id: "source_port_347" },
      ],
      text: `${component.name}.N4 (IBIS DDR_DQS0): explicit compatible input/output state is required (source_port_347); set ibisPinStates (e.g. { isOutput: false })`,
    },
  )
})
