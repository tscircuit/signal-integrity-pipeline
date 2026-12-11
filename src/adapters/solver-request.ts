import type { SolverRequest } from "../solver"
import { hasExternalDirective } from "./has-external-directive"
import { relativeFile } from "./relative-file"
import { requestSchema } from "./solver-middleware-shared"

/** Admit the pipeline's fixed batch arguments and contained file references, never arbitrary CLI flags. */
export function solverRequest(body: unknown): SolverRequest {
  const request = requestSchema.parse(body)
  const inputPaths = Object.keys(request.files)
  for (const path of [...inputPaths, ...request.outputFiles]) relativeFile(path)
  if (
    JSON.stringify(request.args) !==
      '["-n","-b","-r","waveform.raw","simulation.cir"]' ||
    JSON.stringify(request.outputFiles) !== '["waveform.raw"]' ||
    JSON.stringify(inputPaths) !== '["simulation.cir"]'
  )
    throw new Error("Expected a self-contained routed ngspice batch request")
  // The routed compiler emits an inlined .save/.tran deck. Control scripts can
  // invoke shells, change cwd or load external modules, so they are never IO.
  if (hasExternalDirective(request.files["simulation.cir"]))
    throw new Error(
      "External ngspice files, modules and control scripts are disabled",
    )

  return request
}
