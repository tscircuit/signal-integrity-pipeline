import { constants } from "node:fs"
import { access } from "node:fs/promises"
import { delimiter, join } from "node:path"

/** Find the first executable named ngspice on PATH. */
export async function findNgspice(): Promise<string | undefined> {
  for (const directory of (process.env.PATH ?? "").split(delimiter)) {
    if (!directory) continue
    const executable = join(directory, "ngspice")
    try {
      await access(executable, constants.X_OK)
      return executable
    } catch {}
  }
}
