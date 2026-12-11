import {
  circlePolygon,
  getTraceSegmentPolygon,
} from "@tscircuit/circuit-json-util"
import { clampFraction } from "./clamp-fraction"
import type { WireOutline } from "./copper-geometry-contact-outlines"
import { CONTACT_TOLERANCE_MM } from "./copper-geometry-pad-contact"
import type { TraceWire } from "./copper-geometry-types"

/** Split physical copper at union boundaries while keeping overhang at the chord ends. */
export function getWireOutline({
  modeledWire,
  physicalWire,
  chord,
}: {
  modeledWire: TraceWire
  chord: TraceWire
  physicalWire: TraceWire
}): WireOutline | undefined {
  const [axisX, axisY] = modeledWire.direction
  const [startX, startY] = physicalWire.startPoint
  const [endX, endY] = physicalWire.endPoint
  const dx = endX - startX
  const dy = endY - startY
  const startMm = startX * axisX + startY * axisY
  const endMm = endX * axisX + endY * axisY
  const physicalMinMm = Math.min(startMm, endMm)
  const physicalMaxMm = Math.max(startMm, endMm)
  const { longitudinalMinMm, longitudinalMaxMm } = modeledWire
  let contactMinMm = longitudinalMinMm
  let contactMaxMm = longitudinalMaxMm
  if (longitudinalMinMm <= chord.longitudinalMinMm + CONTACT_TOLERANCE_MM)
    contactMinMm = Math.min(contactMinMm, physicalMinMm)
  if (longitudinalMaxMm >= chord.longitudinalMaxMm - CONTACT_TOLERANCE_MM)
    contactMaxMm = Math.max(contactMaxMm, physicalMaxMm)
  if (
    physicalMaxMm < contactMinMm - CONTACT_TOLERANCE_MM ||
    physicalMinMm > contactMaxMm + CONTACT_TOLERANCE_MM
  )
    return undefined

  const isForward =
    modeledWire.startPoint[0] * axisX + modeledWire.startPoint[1] * axisY <
    modeledWire.endPoint[0] * axisX + modeledWire.endPoint[1] * axisY
  let intervalStartMm = longitudinalMinMm
  let intervalEndMm = longitudinalMaxMm
  let contactStartMm = contactMinMm
  let contactEndMm = contactMaxMm
  if (!isForward) {
    intervalStartMm = longitudinalMaxMm
    intervalEndMm = longitudinalMinMm
    contactStartMm = contactMaxMm
    contactEndMm = contactMinMm
  }
  let startFraction = 0
  let endFraction = 1
  if (startMm !== endMm) {
    startFraction = clampFraction(
      (contactStartMm - startMm) / (endMm - startMm),
    )
    endFraction = clampFraction((contactEndMm - startMm) / (endMm - startMm))
  }
  const start = {
    x: startX + dx * startFraction,
    y: startY + dy * startFraction,
  }
  const end = { x: startX + dx * endFraction, y: startY + dy * endFraction }
  const outline: WireOutline = {
    modeledWire,
    physicalWire,
    outline: getTraceSegmentPolygon(start, end, physicalWire.widthMm),
  }
  const radiusMm = physicalWire.widthMm / 2
  const startProjectionMm = Math.min(
    longitudinalMaxMm,
    Math.max(longitudinalMinMm, start.x * axisX + start.y * axisY),
  )
  const endProjectionMm = Math.min(
    longitudinalMaxMm,
    Math.max(longitudinalMinMm, end.x * axisX + end.y * axisY),
  )
  if (Math.abs(startProjectionMm - intervalStartMm) <= CONTACT_TOLERANCE_MM)
    outline.startCap = circlePolygon(start, radiusMm)
  if (Math.abs(endProjectionMm - intervalEndMm) <= CONTACT_TOLERANCE_MM)
    outline.endCap = circlePolygon(end, radiusMm)
  return outline
}
