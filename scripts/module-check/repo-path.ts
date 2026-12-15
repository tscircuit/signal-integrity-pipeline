import { relative, resolve } from "node:path"
import { toPosix } from "./to-posix"

/** Forms a stable path relative to the repo for diagnostics and legacy matching. */
export function repoPath({
  repo,
  file,
}: {
  repo: string
  file: string
}): string {
  return toPosix(relative(repo, resolve(file)))
}
