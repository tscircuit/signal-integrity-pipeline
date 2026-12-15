import { existsSync, statSync } from "node:fs"
import { join } from "node:path"

/** Imports are extensionless; a directory import (`../board`) means its index file. */
export function resolveTarget(abs: string): string {
  if (existsSync(abs) && statSync(abs).isDirectory()) return join(abs, "index")
  return abs
}
