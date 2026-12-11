import { artifactPath } from "./artifact-path"

/** Joins a file name onto its scope's prefix and validates the result. */
export function scopePath({
  prefix,
  name,
}: {
  prefix: string
  name: string
}): string {
  if (!prefix) return artifactPath(name)
  return artifactPath(`${prefix}/${name}`)
}
