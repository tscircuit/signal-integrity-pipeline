import { readFileSync } from "node:fs"
import { dirname, resolve } from "node:path"
import ts from "typescript"
import { resolveTarget } from "./resolve-target"
import type { ImportEdge } from "./types"

/** Lists a file's import specifiers, resolving relative ones to absolute targets. */
export function importsOf(file: string): ImportEdge[] {
  const info = ts.preProcessFile(readFileSync(file, "utf8"), true, true)
  return info.importedFiles.map(({ fileName }): ImportEdge => {
    let target: string | undefined
    if (fileName.startsWith("."))
      target = resolveTarget(resolve(dirname(file), fileName))
    return { file, specifier: fileName, target }
  })
}
