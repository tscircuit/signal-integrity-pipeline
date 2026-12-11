import { solverDiagnostics } from "./channel-transient-analysis-shared"
import { isWordCharacter } from "./is-word-character"

/** Detect a fatal diagnostic at ASCII word boundaries in ngspice's output. */
export function hasSolverDiagnostic(line: string): boolean {
  for (let start = 0; start < line.length; start++) {
    if (isWordCharacter(line[start - 1])) continue
    for (const diagnostic of solverDiagnostics) {
      const end = start + diagnostic.length
      if (
        line.slice(start, end).toLowerCase() === diagnostic &&
        !isWordCharacter(line[end])
      )
        return true
    }
  }
  return false
}
