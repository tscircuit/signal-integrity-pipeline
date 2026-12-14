import log from "@stdlib/math/base/special/ln/lib/index.js"
import type { PcbVia } from "circuit-json"
import type { PlaneAntipad } from "./plane-antipad"

/** Equivalent coax diameter whose capacitance equals the sum over neighboring plane regions. */
export function spanAntipad({
  planes,
  lowMm,
  highMm,
  diameterMm,
  viaId,
  span,
  explicitMm,
}: {
  planes: readonly PlaneAntipad[]
  lowMm: number
  highMm: number
  diameterMm: number
  viaId: PcbVia["pcb_via_id"]
  span: "barrel" | "topStub" | "bottomStub"
  explicitMm?: number
}): number {
  const crossed = planes.filter(
    ({ heightMm }) => heightMm >= lowMm && heightMm <= highMm,
  )
  const path = `viaCoaxDiameterMm["${viaId}"].${span}`
  if (!crossed.length || crossed.some((p) => p.irregular)) {
    if (
      explicitMm === undefined ||
      !Number.isFinite(explicitMm) ||
      explicitMm <= diameterMm
    )
      throw new Error(
        `${path} is required for a span without a measured round opening. Supply a finite equivalent outer diameter in mm greater than the plated barrel diameter (${diameterMm} mm).`,
      )
    return explicitMm
  }
  if (explicitMm !== undefined)
    throw new Error(`Remove ${path}. This span has measured circular openings.`)
  if (crossed.length === 1) return crossed[0].antipadMm

  // Assign each slice of the barrel to the nearest plane with a measured clearance.
  // Coax capacitances add, so weight inverse log diameter ratios by slice length.
  let startMm = lowMm
  let lengthOverLogMm = 0
  for (const [index, plane] of crossed.entries()) {
    const next = crossed[index + 1]
    let endMm = highMm
    if (next) endMm = (plane.heightMm + next.heightMm) / 2
    lengthOverLogMm += (endMm - startMm) / log(plane.antipadMm / diameterMm)
    startMm = endMm
  }
  return diameterMm * Math.exp((highMm - lowMm) / lengthOverLogMm)
}
