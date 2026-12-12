import { readFile, realpath } from "node:fs/promises"
import { resolve } from "node:path"
import type { CircuitJson } from "../board"
import { hostedIbisUrl, type IbisSources } from "../buffers"
import { contained } from "./contained"
import { fail } from "./diagnostics"
import { downloadIbis } from "./download-ibis"
import { relativeFile } from "./relative-file"

/** Bound total remote work per board, counting shared models once. */
const MAX_HOSTED_MODELS = 8

/** Load contained local files and, only when explicitly enabled, hosted HTTPS models. */
export async function loadIbisSources({
  circuitJson,
  baseDir,
  allowRemote = false,
}: {
  circuitJson: CircuitJson
  baseDir: string
  allowRemote?: boolean
}): Promise<IbisSources> {
  let root: string | undefined
  const sources: IbisSources = Object.create(null)
  const hosted = new Set<string>()
  for (const record of circuitJson) {
    if (record.type !== "simulation_ibis_model") continue
    const path = record.ibis_model_asset.project_relative_path
    if (hostedIbisUrl(record.ibis_model_asset)) {
      if (allowRemote !== true)
        fail(
          "file_path",
          "Expected a safe project-relative file path. For trusted designs, enable hosted IBIS models with allowRemote: true.",
        )
      hosted.add(path)
      continue
    }
    relativeFile(path)
    if (Object.hasOwn(sources, path)) continue
    root ??= await realpath(baseDir)
    const target = await realpath(resolve(root, path))
    sources[path] = await readFile(contained({ root, path: target }))
  }
  if (hosted.size > MAX_HOSTED_MODELS)
    fail(
      "ibis_asset",
      `At most ${MAX_HOSTED_MODELS} hosted IBIS models per board`,
    )
  for (const url of hosted) sources[url] = await downloadIbis(url)
  return sources
}
