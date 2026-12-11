import {
  formatCapacitanceSignWarnings,
  resolveCoupledPackage,
} from "@tscircuit/ibis-to-spice"
import type { ConnectivityMap } from "../board"
import type { InspectedPins } from "../buffers"
import { validateMergedRailNets } from "./validate-merged-rail-nets"

/** Validate mapped packages against board nets and return capacitance sign warnings. */
export function validateIbisPackageBindings({
  pins,
  connectivity,
}: {
  pins: InspectedPins
  connectivity: ConnectivityMap
}): string[] {
  const warnings = new Set<string>()
  const inspectedPinsByModel = new Map(
    [...pins.values()].map((pin) => [pin.model, pin]),
  )
  for (const [model, inspectedPin] of inspectedPinsByModel) {
    const { component, ibisSource } = inspectedPin
    if (component.coupledPackage === undefined) continue
    const sourcePortIdByPackagePinName = model.ibis_pin_name_to_source_port_id
    const coupledPackage = resolveCoupledPackage({
      document: ibisSource.document,
      component,
      pins: Object.keys(sourcePortIdByPackagePinName),
    })
    if (coupledPackage === undefined) continue
    validateMergedRailNets({
      connectivity,
      sourcePortIdByPackagePinName,
      mergedPins: coupledPackage.mergedPins,
      componentName: model.ibis_component_name,
    })
    const ibisAssetPath = model.ibis_model_asset.project_relative_path
    for (const warning of formatCapacitanceSignWarnings({
      selected: coupledPackage,
      file: ibisAssetPath,
      sourceSha256: ibisSource.sourceSha256,
    }))
      warnings.add(warning)
  }
  return [...warnings]
}
