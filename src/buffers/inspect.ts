import { cju } from "@tscircuit/circuit-json-util"
import { parseIbis } from "@tscircuit/ibis-to-spice"
import type { CircuitJson, SimulationIbisModel, SourcePortId } from "../board"
import { fail } from "./diagnostics"
import type { PinBinding } from "./inspect-shared"
import type { InspectedIbisSource } from "./inspected-ibis-source"
import type { InspectedPin } from "./inspected-pin"
import { referenceRails } from "./reference-rails"
import { selectedModelName } from "./selected-model-name"
import { loadModelSource } from "./source"
import type { IbisSources } from "./types"
import { withIbisDiagnostic } from "./with-ibis-diagnostic"

/** Circuit and assets to inspect for the requested source ports. */
type PinInspectionOptions = {
  circuit: CircuitJson
  corner?: InspectedPin["corner"]
  sources: IbisSources
  ports: ReadonlySet<SourcePortId>
}

/** Inspected IBIS pins keyed by the selected source port IDs. */
export type InspectedPins = Map<SourcePortId, InspectedPin>

/** Project-relative path of an IBIS model asset. */
type IbisAssetPath =
  SimulationIbisModel["ibis_model_asset"]["project_relative_path"]

/** Resolve selected signal ports and their reference rails, loading only their model declarations. */
export function inspectPins({
  circuit,
  sources,
  ports,
  corner = "typical",
}: PinInspectionOptions): InspectedPins {
  const pins: InspectedPins = new Map()
  const inspectedSources = new Map<IbisAssetPath, InspectedIbisSource>()
  const boundPorts = new Set<SourcePortId>()
  for (const model of cju([...circuit]).simulation_ibis_model.list()) {
    const selected = Object.entries(
      model.ibis_pin_name_to_source_port_id,
    ).filter(([, port]) => ports.has(port))
    if (!selected.length) continue

    const path = model.ibis_model_asset.project_relative_path
    let ibisSource = inspectedSources.get(path)
    if (ibisSource === undefined) {
      const { text, evidence } = loadModelSource({
        model: { ...model, pipelineId: model.simulation_ibis_model_id },
        sources,
      })
      ibisSource = {
        document: withIbisDiagnostic({
          modelId: model.simulation_ibis_model_id,
          read: () => parseIbis(text),
        }),
        sourceSha256: evidence.sourceSha256,
      }
      inspectedSources.set(path, ibisSource)
    }
    const { document } = ibisSource
    const component = document.components[model.ibis_component_name]
    if (!component)
      fail(
        "ibis_component_missing",
        `IBIS component ${model.ibis_component_name} is missing`,
        { subjects: [{ kind: "model", id: model.simulation_ibis_model_id }] },
      )
    for (const [pin, port] of selected) {
      if (boundPorts.has(port))
        fail(
          "ibis_pin_bound_twice",
          `${port}: more than one IBIS pin binding`,
          { subjects: [{ kind: "record", id: port }] },
        )
      boundPorts.add(port)
      const binding: PinBinding = { corner, port, pin, model, component }
      const name = selectedModelName({ binding, selectors: document.selectors })
      if (name === undefined) continue
      const buffer = withIbisDiagnostic({
        modelId: model.simulation_ibis_model_id,
        port,
        read: () => document.getBuffer(name),
      })
      pins.set(port, {
        ...binding,
        ibisSource,
        buffer,
        references: referenceRails({ binding, buffer }),
      })
    }
  }
  return pins
}
