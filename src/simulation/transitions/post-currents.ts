/** Solve for one field excitation on the zero-net-current subspace by conjugate gradients. */
export function postCurrents({
  rows,
  stride,
  port,
}: {
  rows: Float64Array[]
  stride: number
  port: number
}): number[] {
  const n = rows.length
  const current = new Float64Array(n)
  const residual = new Float64Array(n)
  const count = n / stride
  // Only the constant coefficient on each post contributes to net current.
  for (let i = 0; i < n; i += stride) residual[i] = -1 / count
  residual[port * stride] += 1
  const direction = residual.slice()
  const field = new Float64Array(n)
  let norm = residual.reduce((s, x) => s + x * x, 0)
  // A relative sqrt(machine epsilon) residual targets roundoff in the energy,
  // which is stationary to first order at the current solution.
  const tolerance = norm * Number.EPSILON
  for (let iteration = 0; iteration < n && norm > tolerance; iteration++) {
    field.fill(0)
    for (let i = 0; i < n; i++) {
      const row = rows[i]
      const x = direction[i]
      let sum = row[i] * x
      for (let j = 0; j < i; j++) {
        sum += row[j] * direction[j]
        field[j] += row[j] * x
      }
      field[i] = sum
    }
    // Remove the common potential. Only differences drive closed loops.
    let total = 0
    for (let i = 0; i < n; i += stride) total += field[i]
    const mean = total / count
    for (let i = 0; i < n; i += stride) field[i] -= mean
    let energy = 0
    for (let i = 0; i < n; i++) energy += direction[i] * field[i]
    if (!(energy > 0)) throw new Error("Nonpositive via field energy")
    const step = norm / energy
    let next = 0
    for (let i = 0; i < n; i++) {
      current[i] += step * direction[i]
      residual[i] -= step * field[i]
      next += residual[i] ** 2
    }
    for (let i = 0; i < n; i++)
      direction[i] = residual[i] + (next / norm) * direction[i]
    norm = next
  }
  if (!(norm <= tolerance))
    throw new Error("Via field currents did not converge")
  // Stationary energy 2 b·x − x·Kx = b·x + x·residual. Its error is
  // quadratic in the current error, even when CG loses orthogonality.
  const correction = current.reduce((s, x, i) => s + x * residual[i], 0)
  const scale = (current[port * stride] + correction) / current[port * stride]
  return Array.from({ length: count }, (_, i) => scale * current[i * stride])
}
