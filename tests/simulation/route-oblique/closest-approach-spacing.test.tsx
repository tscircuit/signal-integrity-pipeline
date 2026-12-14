import { expect, test } from "bun:test"
import { cju } from "@tscircuit/circuit-json-util"
import { syntheticPhysics } from "../../../examples/synthetic-physics"
import {
  channelCopperScope,
  extractCopperGeometry,
  getSourcePortConnectivityMapFromCircuitJson,
  sourceNetMembers,
} from "../../../src/board"
import type { Dielectric } from "../../../src/model"
import {
  buildCrossSection,
  calculateCapacitanceMatrix,
  TransmissionLineRlgcSolver,
} from "../../../src/rlgc"
import { routeLadder, routeOblique } from "../../../src/simulation"
import { RoutedBoard } from "../../fixtures/routed-2d"
import { fixtureExperiment } from "../../fixtures/routed-copper"
import { renderCoreSignals } from "../../support/core-render"

test("a diverging pair couples less than at constant closest spacing", async () => {
  const circuit = await renderCoreSignals(
    <RoutedBoard oblique spacingMm={0.3501} />,
  )
  const db = cju(circuit)
  const component = db.source_component.getWhere({ name: "A" })
  const groundNet = db.source_net.getWhere({ name: "GND" })
  if (!component || !groundNet) {
    throw new Error("Expected RoutedBoard source component A and GND net")
  }
  const port = db.source_port.getWhere({
    source_component_id: component.source_component_id,
  })
  if (!port) {
    throw new Error("Expected RoutedBoard source port on component A")
  }
  const connectivity = getSourcePortConnectivityMapFromCircuitJson(circuit)
  const scope = channelCopperScope({
    circuit,
    connectivity,
    channelSourceIds: sourceNetMembers({
      connectivity,
      memberId: port.source_port_id,
    }),
    referenceSourceIds: sourceNetMembers({
      connectivity,
      memberId: groundNet.source_net_id,
    }),
    railSourceIds: new Set(),
    distanceMm: 1,
  })
  const geometry = extractCopperGeometry({
    copperConductivitySm: syntheticPhysics.materials.copperConductivitySm,
    circuit,
    copperScope: scope,
  })
  const materials: Dielectric = {
    ...syntheticPhysics.materials,
    maskThicknessMm: 0.02,
    maskRelativePermittivity: 3.3,
    maskLossTangent: 0.025,
    laminateLossTangent: 0.02,
  }
  const rlgcSolver = new TransmissionLineRlgcSolver({
    ...fixtureExperiment({ circuitJson: circuit, copperScope: scope }),
    copper: { ...geometry, maskThicknessMm: null },
    materials,
    artifactPrefix: "test",
  })
  rlgcSolver.solve()
  const extracted = rlgcSolver.getOutput().rlgc!
  const ladder = routeLadder({
    extracted,
    endpoint: ({ wire, point }) =>
      `n${wire.wireIndex}_${point[0]}_${point[1]}`
        .replaceAll("-", "_")
        .replaceAll(".", "_"),
    riseSeconds: 230e-12,
  })
  const oblique = routeOblique({
    geometry,
    extracted,
    ladder,
    scope,
    materials,
  })
  const coupledRecord = oblique.records.find(
    (record) => record.capacitanceF !== undefined,
  )
  expect(coupledRecord).toBeDefined()
  if (!coupledRecord || coupledRecord.lengthMm === undefined) {
    throw new Error("Expected unshielded oblique encounter record")
  }
  const [firstWireIndex, secondWireIndex] = coupledRecord.wires
  const firstWire = geometry.wires[firstWireIndex]
  const secondWire = geometry.wires[secondWireIndex]
  const referenceSlice = extracted.solvedWireSections.find((section) =>
    section.wires.some((wire) => wire.wireIndex === firstWireIndex),
  )
  if (!firstWire || !secondWire || !referenceSlice) {
    throw new Error("Expected solved wire section for oblique encounter")
  }
  expect(coupledRecord.distanceMm).toBeCloseTo(0.3501, 12)
  const expectedSection = buildCrossSection({
    geometry,
    wireSection: {
      ...referenceSlice,
      wires: [
        { ...firstWire, lateralOffsetMm: 0 },
        { ...secondWire, lateralOffsetMm: coupledRecord.distanceMm },
      ],
    },
    materials,
  })
  const expectedCapacitancePerM = -calculateCapacitanceMatrix({
    crossSection: expectedSection,
    options: { panelsPerEdge: 12 },
  })[0][1]
  const expectedCapacitanceF =
    (expectedCapacitancePerM * coupledRecord.lengthMm) / 1000
  expect(coupledRecord.capacitanceF).toBeLessThan(expectedCapacitanceF)
  // Fixed 12-panel field mesh, 16 integration subintervals per segment on ohmx-box.
  const referenceF = 8.864873917828847e-15
  const refined = routeOblique({
    geometry,
    extracted,
    ladder,
    scope,
    materials,
    refinement: 2,
  })
  const refinedF = refined.records.find(
    (record) => record.capacitanceF !== undefined,
  )!.capacitanceF!
  expect(Math.abs(refinedF - referenceF)).toBeLessThan(
    Math.abs(coupledRecord.capacitanceF! - referenceF),
  )
  expect(coupledRecord.capacitanceF! * 1e15).toBeCloseTo(referenceF * 1e15, 1)
}, 30000)
