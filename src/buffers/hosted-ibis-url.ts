import { fail } from "./diagnostics"
import type { ModelSourceRequest } from "./types"

/** Only a declared URL can key hosted bytes. Local assets may also have a vendor URL. */
export function hostedIbisUrl({
  project_relative_path: path,
  url,
}: ModelSourceRequest["ibis_model_asset"]): boolean {
  if (typeof path !== "string") fail("file_path", "Expected an IBIS asset path")
  if (!path.includes(":")) return false
  const location = URL.parse(path)
  // The key appears in evidence. Keep credentials and signed links out of it.
  if (
    !path.toLowerCase().startsWith("https://") ||
    path !== url ||
    path.includes("\\") ||
    Array.from(path).some(
      (character) => character <= " " || character === "\u007f",
    ) ||
    !location ||
    location.username ||
    location.password ||
    path.includes("?") ||
    path.includes("#") ||
    !location.pathname.toLowerCase().endsWith(".ibs")
  )
    fail(
      "file_path",
      "Expected a safe project-relative file path or direct HTTPS .ibs URL without credentials, query or fragment",
    )
  return true
}
