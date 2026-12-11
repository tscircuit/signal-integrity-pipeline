import { Box } from "@flatten-js/core"
import type { Copper, Dielectric, Rlgc, Scope } from "../model"
import { buildCrossSection, calculateCapacitanceMatrix } from "../rlgc"
import { allotObliqueLengths } from "./allot-oblique-lengths"
import { nearestRouteNode } from "./nearest-route-node"
import { obliqueRecord } from "./oblique-record"
import type { RouteLadder } from "./route-ladder"
import type { ObliqueCandidate, ObliqueEncounter } from "./route-oblique-shared"
import { findClosestWirePoints } from "./wire-proximity"

/** Serialized cross-section geometry used to reuse capacitance solves. */
type CrossSectionKey = string

/** Tolerance for locating contacts on the extracted geometry (mm). */
const CONTACT_TOLERANCE = 1e-6

/** Ignore pairs whose angle sine is effectively zero. */
const MIN_ANGLE_SINE = 1e-6

/** Allow one picometre when testing whether a plane intersects a conductor (mm). */
const PLANE_TOLERANCE = 1e-9

/** Ignore corrections below this capacitance (F). */
const MIN_OBLIQUE_CAPACITANCE = 1e-23

/** Micrometres per millimetre, used to round gaps outward. */
const MICROMETRES_PER_MM = 1000

/** Panel count used when the route does not specify a field resolution. */
const DEFAULT_OBLIQUE_PANELS = 12

/** The approximation estimates coupling on the same or adjacent copper layers only. */
const MAX_OBLIQUE_LAYER_DISTANCE = 1

/** SPICE lines, encounter records and solve statistics for oblique route coupling. */
type ObliqueRouteCorrection = {
  lines: string[]
  records: ObliqueEncounter[]
  solveMilliseconds: number
  solves: number
}

/** Bounded weak-coupling electrostatic correction for oblique encounters; no silent angular rejection. */
export function routeOblique({
  geometry,
  extracted,
  ladder,
  scope,
  materials,
  panels = DEFAULT_OBLIQUE_PANELS,
}: {
  geometry: Copper
  extracted: Rlgc
  ladder: RouteLadder
  scope: Scope
  materials: Dielectric
  panels?: number
}): ObliqueRouteCorrection {
  const records: ObliqueEncounter[] = []
  const candidates: ObliqueCandidate[] = []
  const cache = new Map<CrossSectionKey, number>()
  let solveMilliseconds = 0
  const selected = new Set(scope.channelPcbTraceIds)
  const layers = geometry.stackup.copperLayers
  const active = geometry.wires
    .filter((wire) => ladder.wireNodes.has(wire.wireIndex))
    .map((wire) => {
      const {
        startPoint: [startX, startY],
        endPoint: [endX, endY],
        widthMm,
      } = wire
      const radiusMm = widthMm / 2
      const bounds = new Box(
        Math.min(startX, endX) - radiusMm,
        Math.min(startY, endY) - radiusMm,
        Math.max(startX, endX) + radiusMm,
        Math.max(startY, endY) + radiusMm,
      )
      return {
        wire,
        bounds,
        searchBounds: bounds.extend(scope.nearbyGapMm + CONTACT_TOLERANCE),
        layerIndex: layers.findIndex((layer) => layer.name === wire.layer),
        isSelected: selected.has(wire.pcbTraceId),
      }
    })
  for (const [i, firstWire] of active.entries()) {
    const { wire: a, layerIndex: la } = firstWire
    for (let j = i + 1; j < active.length; j++) {
      const secondWire = active[j]
      const { wire: b, layerIndex: lb } = secondWire
      if (a.sourceTraceId === b.sourceTraceId) continue
      if (!firstWire.isSelected && !secondWire.isSelected) continue
      if (Math.abs(la - lb) > MAX_OBLIQUE_LAYER_DISTANCE) continue
      // Disjoint expanded copper bounds cannot meet the exact centerline gap.
      if (!firstWire.searchBounds.intersect(secondWire.bounds)) continue
      const sine = Math.abs(
        a.direction[0] * b.direction[1] - a.direction[1] * b.direction[0],
      )
      if (sine < MIN_ANGLE_SINE) continue
      const near = findClosestWirePoints({ firstWire: a, secondWire: b })
      if (near.distanceMm - (a.widthMm + b.widthMm) / 2 > scope.nearbyGapMm)
        continue
      const position =
        near.firstPoint[0] * a.direction[0] +
        near.firstPoint[1] * a.direction[1]
      const slice = extracted.solvedWireSections.find((slice) => {
        const inSlice =
          position >= slice.startMm - CONTACT_TOLERANCE &&
          position <= slice.endMm + CONTACT_TOLERANCE
        return (
          inSlice && slice.wires.some((wire) => wire.wireIndex === a.wireIndex)
        )
      })
      if (!slice) continue
      if (
        a.layer === b.layer &&
        near.distanceMm < (a.widthMm + b.widthMm) / 2 + CONTACT_TOLERANCE
      ) {
        records.push({
          wires: [a.wireIndex, b.wireIndex],
          policy:
            "touching endpoint/bend copper: no parallel-strip substitution",
          distanceMm: near.distanceMm,
        })
        continue
      }
      // Quantisation is explicit and limited to 1 um transverse spacing, below route-file precision.
      const distanceMm =
        Math.ceil(near.distanceMm * MICROMETRES_PER_MM) / MICROMETRES_PER_MM
      const section = buildCrossSection({
        geometry,
        wireSection: {
          ...slice,
          wires: [
            { ...a, lateralOffsetMm: 0 },
            { ...b, lateralOffsetMm: distanceMm },
          ],
        },
        materials,
      })
      const shielded = section.conductors.some((conductor) => {
        const bottom = conductor.zMm - PLANE_TOLERANCE
        const top = conductor.zMm + conductor.thicknessMm + PLANE_TOLERANCE
        return section.planes.some(
          (plane) => plane.zMm >= bottom && plane.zMm <= top,
        )
      })
      if (shielded) {
        records.push({
          wires: [a.wireIndex, b.wireIndex],
          policy:
            "intervening local reference shields oblique surrogate; finite plane-edge/aperture fringing omitted",
          references: slice.references,
          distanceMm: near.distanceMm,
        })
        continue
      }
      const key = JSON.stringify(section)
      let capacitancePerM = cache.get(key)
      if (capacitancePerM === undefined) {
        const start = performance.now()
        try {
          capacitancePerM = Math.max(
            0,
            -calculateCapacitanceMatrix({
              crossSection: section,
              options: { panelsPerEdge: panels },
            })[0][1],
          )
        } catch (error) {
          throw Object.assign(error as Error, {
            routeSection: section,
            wires: [a, b],
            obliqueSolves: cache.size,
            solveMilliseconds,
          })
        }
        solveMilliseconds += performance.now() - start
        cache.set(key, capacitancePerM)
      }
      const layerHeight = (layers[la].zMaxMm + layers[la].zMinMm) / 2
      const referenceGap = Math.min(
        ...slice.references.map((ref) =>
          Math.abs(ref.surfaceZMm - layerHeight),
        ),
      )
      const lengthLimitMm = Math.min(
        a.longitudinalMaxMm - a.longitudinalMinMm,
        b.longitudinalMaxMm - b.longitudinalMinMm,
        (2 * referenceGap) / sine,
      )
      const first = nearestRouteNode({
        wire: a,
        point: near.firstPoint,
        wireNodes: ladder.wireNodes,
      })
      const second = nearestRouteNode({
        wire: b,
        point: near.secondPoint,
        wireNodes: ladder.wireNodes,
      })
      const candidate: ObliqueCandidate = {
        recordIndex: records.length,
        firstWire: a,
        secondWire: b,
        angleSine: sine,
        distanceMm: near.distanceMm,
        lengthLimitMm,
        capacitancePerM,
        first,
        second,
      }
      candidates.push(candidate)
      // Placeholder until the candidate's length is allotted below.
      records.push(obliqueRecord({ candidate, lengthMm: 0 }))
    }
  }
  const lengthsMm = allotObliqueLengths({ geometry, extracted, candidates })
  const lines: string[] = []
  for (const [index, candidate] of candidates.entries()) {
    const record = obliqueRecord({ candidate, lengthMm: lengthsMm[index] })
    records[candidate.recordIndex] = record
    const { first, second } = candidate
    if (first.node === second.node) continue
    if (record.capacitanceF <= MIN_OBLIQUE_CAPACITANCE) continue
    lines.push(
      `COB${candidate.recordIndex} ${first.node} ${second.node} ${record.capacitanceF}`,
    )
  }
  return {
    lines,
    records,
    solveMilliseconds,
    solves: cache.size,
  }
}
