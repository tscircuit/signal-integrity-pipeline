import { execFile } from "node:child_process"
import { promisify } from "node:util"
import { findNgspice } from "./find-ngspice"
import type { LocalSolvers } from "./local-solvers"
import { ngspiceVersion } from "./ngspice-version"

const exec = promisify(execFile)

/** Leave at most two seconds for the executable version probe. */
const VERSION_TIMEOUT_MS = 2000

/** A version banner must fit in 64 KiB of output. */
const MAX_VERSION_BYTES = 65536

/** Probe the fixed ngspice executable on the server's PATH. */
export async function detectLocalSolvers(): Promise<LocalSolvers> {
  const executable = await findNgspice()
  if (!executable) return { ngspice: { available: false } }
  let output: string
  try {
    const probe = await exec(executable, ["--version"], {
      timeout: VERSION_TIMEOUT_MS,
      maxBuffer: MAX_VERSION_BYTES,
      env: { ...process.env, OMP_NUM_THREADS: "1" },
    })
    output = `${probe.stdout}${probe.stderr}`
  } catch (error) {
    const probe = error as {
      stdout?: string
      stderr?: string
    }
    output = `${probe.stdout ?? ""}${probe.stderr ?? ""}`
  }
  const version = ngspiceVersion(output)
  return { ngspice: { available: true, version } }
}
