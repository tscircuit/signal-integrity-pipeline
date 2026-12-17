/** Encode fresh native-endian samples under a two-row, two-column header. */
export function binaryWaveform(samples: number[]): Buffer {
  const header = Buffer.from(
    "Title: test\nFlags: real\nNo. Variables: 2\nNo. Points: 2\nVariables:\n0 time time\n1 v(y) voltage\nBinary:\n",
  )
  return Buffer.concat([header, Buffer.from(new Float64Array(samples).buffer)])
}
