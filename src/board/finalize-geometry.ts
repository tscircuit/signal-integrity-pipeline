import { cju } from "@tscircuit/circuit-json-util"
import type { Copper } from "../model"
import { getSourcePortConnectivityMapFromCircuitJson } from "./connectivity"
import { normalizeReferencePour } from "./copper/normalize-reference-pour"
import { readCopperVia } from "./copper/read-copper-via"
import { resolvePadContacts } from "./copper-geometry-contacts"
import type { CopperGeometryExtractionOptions } from "./copper-geometry-extraction-options"
import { CHORD_TOLERANCE_MM } from "./copper-geometry-extraction-steps-shared"
import { simplifyWires } from "./copper-geometry-simplify"
import { getSoldermaskThicknessMm } from "./copper-geometry-soldermask"
import { sweepWireSections } from "./copper-geometry-sweep"
import type { CopperVia, TraceWire } from "./copper-geometry-types"
import { unionWires } from "./copper-geometry-union"
import { collectCopperVias } from "./copper-geometry-vias"
import { fail } from "./diagnostics"
import { stackupFromCircuitJson } from "./stackup"
import { uniformValue } from "./uniform-value"

/** Simplify and union the wires before computing electrical contacts and references. */
export function finalizeGeometry({
  circuit,
  copperScope,
  wires,
  embeddedVias,
  referenceEdgeLimitMm,
}: CopperGeometryExtractionOptions & {
  wires: TraceWire[]
  embeddedVias: CopperVia[]
}): Copper {
  const db = cju([...circuit])
  const declared = stackupFromCircuitJson(circuit)
  const conductivitySm = uniformValue(
    declared.copperLayers.map((layer) => layer.conductivitySm),
  )
  if (
    conductivitySm === undefined ||
    !Number.isFinite(conductivitySm) ||
    conductivitySm <= 0
  )
    fail(
      "stackup",
      "Declare uniform positive electrical_conductivity_s_per_m on every pcb_stackup copper layer",
      {
        subjects: [
          {
            kind: "option",
            id: "pcb_stackup.layers.copper.electrical_conductivity_s_per_m",
          },
        ],
      },
    )
  const stackup = {
    ...declared,
    barrelConductivitySm: conductivitySm,
    copperLayers: declared.copperLayers.map((layer) => ({
      ...layer,
      conductivitySm,
    })),
  }
  const pours = db.pcb_copper_pour.list().flatMap((pour) => {
    if (
      !copperScope.referencePcbCopperPourIds.includes(pour.pcb_copper_pour_id)
    )
      return []
    return normalizeReferencePour(pour)
  })
  const scopedVias = db.pcb_via
    .list()
    .filter((via) => copperScope.extractedPcbViaIds.includes(via.pcb_via_id))
    .map(readCopperVia)
  const board = db.pcb_board.get(stackup.pcbBoardId)
  const vias = collectCopperVias({
    scopedVias,
    embeddedVias,
    boardLayers: stackup.copperLayers.map(({ name }) => name).reverse(),
    allowsBlindVias: board?.allow_blind_and_buried_vias === true,
  })
  const simplified = simplifyWires({
    wires,
    toleranceMm: CHORD_TOLERANCE_MM,
  })
  const connectivity = getSourcePortConnectivityMapFromCircuitJson(circuit)
  const mergedWires = unionWires({
    chords: simplified.chords,
    db,
    connectivity,
  })
  const contacts = resolvePadContacts({
    db,
    connectivity,
    chords: simplified.chords,
    mergedWires,
    vias,
    copperScope,
  })
  if (
    referenceEdgeLimitMm !== undefined &&
    (!Number.isFinite(referenceEdgeLimitMm) || referenceEdgeLimitMm <= 0)
  )
    fail(
      "simulation_scope",
      "referenceEdgeLimitMm must be finite and positive",
      { subjects: [{ kind: "option", id: "referenceEdgeLimitMm" }] },
    )
  const geometry = { ...contacts, stackup, pours, vias, referenceEdgeLimitMm }
  const sections = sweepWireSections({ geometry, copperScope })
  const warnings: string[] = []
  if (referenceEdgeLimitMm !== undefined)
    warnings.push(
      `Reference edge approximation enabled within ${referenceEdgeLimitMm} mm. A displaced infinite plane replaces missing vertical coverage. Slot detours and cavity modes are not solved.`,
    )
  const [stackupRecord] = db.pcb_stackup.list()
  return {
    ...geometry,
    sections,
    warnings: [
      `Chord tolerance ${CHORD_TOLERANCE_MM} mm reduced ${wires.length} wires to ${simplified.chords.length}. Total length changed from ${simplified.originalLengthMm} to ${simplified.simplifiedLengthMm} mm.`,
      "Overlapping parallel same-net wires share one copper rectangle. The original endpoints join its centerline through ideal connections.",
      ...warnings,
      "Wires with different directions are sectioned independently.",
    ],
    maskThicknessMm: getSoldermaskThicknessMm(stackupRecord.layers),
  }
}
