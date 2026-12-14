import { type ExecFileException, execFile } from "node:child_process"
import {
  mkdir,
  mkdtemp,
  readFile,
  realpath,
  rm,
  writeFile,
} from "node:fs/promises"
import { tmpdir } from "node:os"
import { dirname, join } from "node:path"
import { promisify } from "node:util"
import type { DiagnosticInit } from "../kernel"
import type { SolverRequest, SolverResult } from "../solver"
import { contained } from "./contained"
import { fail } from "./diagnostics"
import type { NativeSolverOptions } from "./native-solver-options"
import { relativeFile } from "./relative-file"

const exec = promisify(execFile)

/** Execute one request in an isolated directory after admission by an adapter. */
export async function runNativeRequest({
  request,
  tools = {},
  signal,
}: Pick<NativeSolverOptions, "tools"> & {
  request: SolverRequest
  signal?: AbortSignal
}): Promise<SolverResult> {
  if (request.solver !== "ngspice") fail("native_solver", "Unknown solver")
  for (const path of [...Object.keys(request.files), ...request.outputFiles])
    relativeFile(path)
  const directory = await mkdtemp(join(tmpdir(), "pcb-spice-"))
  try {
    for (const [path, body] of Object.entries(request.files)) {
      const target = join(directory, path)
      await mkdir(dirname(target), { recursive: true })
      await writeFile(target, body, { signal })
    }
    signal?.throwIfAborted()
    const env: NodeJS.ProcessEnv = { ...process.env, OMP_NUM_THREADS: "1" }
    if (request.nativeBinaryRaw) delete env.SPICE_ASCIIRAWFILE
    else env.SPICE_ASCIIRAWFILE = "1"
    const pending = exec(tools.ngspice ?? "ngspice", request.args, {
      cwd: directory,
      maxBuffer: Infinity,
      signal,
      killSignal: "SIGKILL",
      env,
    })
    // execFile can reject on abort before the process has exited.
    const closed = new Promise<void>((resolve) =>
      pending.child.once("close", resolve),
    )
    let run: Pick<SolverResult, "stdout" | "stderr">
    try {
      run = await pending
    } catch (error) {
      signal?.throwIfAborted()
      const detail = error as ExecFileException
      const logs = `\n${detail.stdout ?? ""}\n${detail.stderr ?? ""}`
      const code = detail.code ?? detail.signal
      let upstream: DiagnosticInit["upstream"]
      if (code != null) upstream = { source: request.solver, code }
      fail("native_solver", `${request.solver}: ${detail.message}${logs}`, {
        cause: error,
        subjects: [{ kind: "solver", id: request.solver }],
        upstream,
      })
    } finally {
      await closed
    }
    signal?.throwIfAborted()
    const files: Record<string, string> = Object.create(null)
    const root = await realpath(directory)
    for (const path of request.outputFiles) {
      try {
        let encoding: BufferEncoding = "utf8"
        if (request.nativeBinaryRaw && path === "waveform.raw")
          encoding = "base64"
        files[path] = await readFile(
          contained({ root, path: await realpath(join(directory, path)) }),
          { encoding, signal },
        )
      } catch (error) {
        if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error
        // The pipeline validates required outputs and solver diagnostics.
      }
    }
    return { ...run, files }
  } finally {
    await rm(directory, { recursive: true, force: true })
  }
}
