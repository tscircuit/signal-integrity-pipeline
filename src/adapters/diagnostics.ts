import { type DiagnosticInit, diagnostics } from "../kernel"

/** Reuse the buffers module's IBIS asset diagnostic for hosted model failures. */
const raise = diagnostics("adapters", [
  "file_path",
  "ibis_asset",
  "native_solver",
] as const)
export type AdaptersCode = Parameters<typeof raise>[0]
/** Declared as a function so `never` narrows control flow at call sites. */
export function fail(
  code: AdaptersCode,
  text: string,
  init?: DiagnosticInit,
): never {
  return raise(code, text, init)
}
