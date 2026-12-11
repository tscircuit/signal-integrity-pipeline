const thresholdUnits = new Map([
  ["k", 1e3],
  ["K", 1e3],
  ["m", 1e-3],
  ["M", 1e-3],
  ["u", 1e-6],
  ["U", 1e-6],
  ["n", 1e-9],
  ["N", 1e-9],
  ["p", 1e-12],
  ["P", 1e-12],
])

/** JavaScript line boundaries accepted in IBIS source text. */
const LINE_ENDINGS = "\r\n\u2028\u2029"

export { thresholdUnits, LINE_ENDINGS }
