import { readFile } from "node:fs/promises"
import type { ServerResponse } from "node:http"
import { join } from "node:path"
import {
  boardAsset,
  modelAssets,
  type SolverMiddlewareContext,
} from "./solver-middleware-shared"
import { writeErrorResponse } from "./write-error-response"
import { writeJsonResponse } from "./write-json-response"

/** Send only explicitly allowed local assets. */
export async function writeLocalAssetResponse({
  response,
  name,
  context: { boardFile, modelDirectory },
}: {
  response: ServerResponse
  name: string
  context: SolverMiddlewareContext
}): Promise<void> {
  let file: string | undefined
  if (name === boardAsset) file = boardFile
  if (modelAssets.includes(name)) file = join(modelDirectory, name)
  if (!file) {
    let missingAsset = name
    if (name === boardAsset) missingAsset = "SI_DDR3_BOARD (unset)"
    return writeErrorResponse({
      response,
      status: 404,
      message: `missing local asset: ${missingAsset}`,
    })
  }
  try {
    writeJsonResponse({
      response,
      status: 200,
      body: { text: await readFile(file, "utf8") },
    })
  } catch {
    writeErrorResponse({
      response,
      status: 404,
      message: `missing local asset: ${file}`,
    })
  }
}
