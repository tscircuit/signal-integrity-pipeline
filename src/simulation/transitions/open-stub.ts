/** Four equal pi sections approximate the first quarter-wave resonance within 1% on an ideal line. */
const CELLS = 4

/** Lossy open barrel with per-section DC plating resistance and half shunt capacitance at either end. */
export function openStub({
  tag,
  tap,
  resistance,
  inductance,
  capacitance,
}: {
  tag: string
  tap: string
  resistance: number
  inductance: number
  capacitance: number
}): string[] {
  const lines = [`C${tag}in ${tap} 0 ${capacitance / (2 * CELLS)}`]
  let start = tap
  for (let i = 1; i <= CELLS; i++) {
    const end = `${tag}n${i}`
    let shunt = capacitance / CELLS
    if (i === CELLS) shunt /= 2
    lines.push(
      `R${end} ${start} ${end}r ${resistance / CELLS}`,
      `L${end} ${end}r ${end} ${inductance / CELLS}`,
      `C${end} ${end} 0 ${shunt}`,
    )
    start = end
  }
  return lines
}
