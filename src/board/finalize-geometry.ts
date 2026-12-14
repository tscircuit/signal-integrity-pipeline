import { cju } from "@tscircuit/circuit-json-util"
import type { Copper } from "../model"
import { getSourcePortConnectivityMapFromCircuitJson } from "./connectivity"
import { normalizeReferencePour } from "./copper/normalize-reference-pour"
import { readCopperVia } from "./copper/read-copper-via"
import { resolvePadContacts } from "./copper-geometry-contacts"
import type { CopperGeometryExtractionOptions } from "./copper-geometry-extraction-options"
import { CHORD_TOLERANCE_MM } from "./copper-geometry-extraction-steps-shared"
import { MAX_REFERENCE_EDGE_DISTANCE_MM } from "./copper-geometry-reference-range"
import { simplifyWires } from "./copper-geometry-simplify"
import { getSoldermaskThicknessMm } from "./copper-geometry-soldermask"
import { sweepWireSections } from "./copper-geometry-sweep"
import type { CopperVia, TraceWire } from "./copper-geometry-types"
import { unionWires } from "./copper-geometry-union"
import { collectCopperVias } from "./copper-geometry-vias"
import { fail } from "./diagnostics"
import { stackupFromCircuitJson } from "./stackup"

/** Simplify and union the wires before computing electrical contacts and references. */
export function finalizeGeometry({
  circuit,
  copperScope,
  wires,
  embeddedVias,
  copperConductivitySm,
}: CopperGeometryExtractionOptions & {
  wires: TraceWire[]
  embeddedVias: CopperVia[]
}): Copper {
  const db = cju([...circuit])
  const declared = stackupFromCircuitJson(circuit)
  if (!Number.isFinite(copperConductivitySm) || copperConductivitySm <= 0)
    fail("stackup", "Specify positive copperConductivitySm")
  const stackup = {
    ...declared,
    barrelConductivitySm: copperConductivitySm,
    copperLayers: declared.copperLayers.map((layer) => ({
      ...layer,
      conductivitySm: layer.conductivitySm ?? copperConductivitySm,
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
  const geometry = { ...contacts, stackup, pours, vias }
  const [stackupRecord] = db.pcb_stackup.list()
  return {
    ...geometry,
    sections: sweepWireSections({ geometry, copperScope }),
    warnings: [
      `Chord tolerance ${CHORD_TOLERANCE_MM} mm reduced ${wires.length} wires to ${simplified.chords.length}. Total length changed from ${simplified.originalLengthMm} to ${simplified.simplifiedLengthMm} mm.`,
      "Overlapping parallel same-net wires share one copper rectangle. The original endpoints join its centerline through ideal connections.",
      `When no reference lies above or below a wire, a pour edge within ${MAX_REFERENCE_EDGE_DISTANCE_MM} mm supplies an effective reference surface. The distance combines the vertical gap and lateral gap.`,
      "Wires with different directions are sectioned independently.",
    ],
    maskThicknessMm: getSoldermaskThicknessMm(stackupRecord.layers),
  }
}
