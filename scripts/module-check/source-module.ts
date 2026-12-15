import { relative, resolve } from "node:path"
import { toPosix } from "./to-posix"

/** The module owning an absolute path, if one exists. */
export function sourceModule({
  src,
  absolute,
  names,
}: {
  src: string
  absolute: string
  names: ReadonlySet<string>
}): string | undefined {
  const parts = toPosix(relative(resolve(src), absolute)).split("/")
  if (parts.length > 1 && names.has(parts[0])) return parts[0]
  return undefined
}
