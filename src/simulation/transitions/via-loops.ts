import type { ReferenceSurface } from "../../board"
import { hypotenuse } from "../../kernel"
import type { Copper } from "../../model"
import { MM_PER_METRE } from "./barrel-constants"
import { LIGHT_SPEED, type ReturnLoop, returnLoop } from "./return-loop"
import { type GapSignal, sharedGap } from "./shared-gap"

/** A routed inductor awaiting all signals in the same physical gap. */
export type ViaPort = Parameters<typeof returnLoop>[0] & {
  index: number
  line: number
  tag: string
  end: string
  before: readonly ReferenceSurface[]
  after: readonly ReferenceSurface[]
}

/** One SPICE self term and signed mutual inductances to other routed barrels. */
interface ViaLoop extends ReturnLoop {
  port: ViaPort
  mutual: {
    index: number
    id: ViaPort["signal"]["pcb_via_id"]
    henries: number
    coefficient: number
  }[]
}

/** Group spanning signals by actual return copper, independent of route direction. */
export function viaLoops({
  ports,
  layers,
  subdivisions,
  platingMm,
}: {
  ports: ViaPort[]
  layers: Copper["stackup"]["copperLayers"]
  subdivisions: number
  platingMm: number
}): ViaLoop[] {
  const groups: {
    low: ReferenceSurface
    high: ReferenceSurface
    height: number
    signals: (GapSignal & { port: ViaPort })[]
  }[] = []
  const loops: ViaLoop[] = []
  for (const port of ports) {
    const { before, after, signalSpan, signal } = port
    const [low, high] = [...before, ...after].sort(
      (a, b) => a.surfaceZMm - b.surfaceZMm,
    )
    const bottom = layers.find((l) => l.name === low.layer)!.zMaxMm
    const top = layers.find((l) => l.name === high.layer)!.zMinMm
    const lowerLeadMm = bottom - Math.min(...signalSpan)
    const upperLeadMm = Math.max(...signalSpan) - top
    const direction = Math.sign(signalSpan[1] - signalSpan[0])
    if (
      before.length !== 1 ||
      after.length !== 1 ||
      top <= bottom ||
      lowerLeadMm < 0 ||
      upperLeadMm < 0 ||
      direction !== Math.sign(port.returnSpan[1] - port.returnSpan[0])
    ) {
      loops.push({ port, ...returnLoop(port), mutual: [] })
      continue
    }
    let group = groups.find(
      (g) =>
        g.low.pcbCopperPourId === low.pcbCopperPourId &&
        g.high.pcbCopperPourId === high.pcbCopperPourId,
    )
    if (!group) {
      group = { low, high, height: top - bottom, signals: [] }
      groups.push(group)
    }
    group.signals.push({ port, signal, direction, lowerLeadMm, upperLeadMm })
  }
  for (const { height, signals } of groups) {
    const { port: first } = signals[0]
    // Eligibility depends only on the two pour IDs and layer span. Nearest-first order varies per signal.
    const candidates = first.candidates
    const result = sharedGap({
      signals,
      candidates,
      height,
      platingMm,
      subdivisions,
    })
    for (const [i, { port, signal }] of signals.entries()) {
      const { inductanceH, fractions } = result[i]
      loops.push({
        port,
        planeSpreading: true,
        inductanceH: inductanceH[i],
        stitches: candidates.map((via, k) => {
          const distanceMm = hypotenuse(via.x - signal.x, via.y - signal.y)
          return {
            id: via.pcb_via_id,
            currentFraction: fractions[k],
            distanceMm,
            vacuumTransitSeconds: distanceMm / (MM_PER_METRE * LIGHT_SPEED),
          }
        }),
        mutual: signals.flatMap(({ port: other }, j) => {
          if (i === j) return []
          return [
            {
              index: other.index,
              id: other.signal.pcb_via_id,
              henries: inductanceH[j],
              coefficient:
                inductanceH[j] /
                Math.sqrt(inductanceH[i] * result[j].inductanceH[j]),
            },
          ]
        }),
      })
    }
  }
  return loops
}
