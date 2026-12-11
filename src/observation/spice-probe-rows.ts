import { fail } from "./diagnostics"
import { nodeVoltage } from "./node-voltage"
import { parseSpiceVectors } from "./spice-vectors"

/** The ngspice nodes whose voltage difference is sampled by one probe. */
interface SpiceProbeNodes {
  signalNode: string
  referenceNode: string
}

/** An adaptive sample's time in seconds followed by voltages in probe order. */
export type SpiceProbeRow = [timestampSeconds: number, ...voltages: number[]]

/** Difference receiver and reference vectors at the actual adaptive sample times. */
export function spiceProbeRows({
  text,
  probes,
}: {
  text: string
  probes: readonly SpiceProbeNodes[]
}): SpiceProbeRow[] {
  const vectors = new Map(
    parseSpiceVectors(text).map((vector) => [vector.name, vector.values]),
  )
  const timesSeconds = vectors.get("time")
  if (!timesSeconds) return fail("waveform", "Missing ngspice time vector")
  if (
    timesSeconds.some(
      (timeSeconds, i) => i > 0 && timeSeconds < timesSeconds[i - 1],
    )
  ) {
    fail("waveform", "Expected increasing actual solver timestamps")
  }
  const rows: SpiceProbeRow[] = []
  for (const [sample, timeSeconds] of timesSeconds.entries()) {
    if (
      sample < timesSeconds.length - 1 &&
      timeSeconds === timesSeconds[sample + 1]
    )
      continue
    const voltages = probes.map(({ signalNode, referenceNode }) => {
      const signalVoltage = nodeVoltage({ name: signalNode, sample, vectors })
      const referenceVoltage = nodeVoltage({
        name: referenceNode,
        sample,
        vectors,
      })
      return signalVoltage - referenceVoltage
    })
    rows.push([timeSeconds, ...voltages])
  }
  return rows
}
