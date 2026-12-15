/**
 * kernel — the only module every other module may import.
 * Owns: the diagnostic model, artifact values + the single-writer ledger, safe ids,
 * hashing. No domain knowledge.
 * Imports: nothing in src/ except ../modules.generated.
 */

export type { Artifact } from "./artifact"
export { ArtifactLedger } from "./artifact-ledger"
export { artifactPath } from "./artifact-path"
export type { ArtifactScope } from "./artifact-scope"
export { Diagnostic } from "./diagnostic"
export type { DiagnosticInit } from "./diagnostic-init"
export type { DiagnosticSubject } from "./diagnostic-subject"
export { diagnostics } from "./diagnostics"
export type { FileMap } from "./file-map"
export { sha256 } from "./hash"
export { hypotenuse } from "./hypotenuse"
export { safeId } from "./ids"
export { jsonBody } from "./json-body"
export { type Matrix, symmetrize } from "./matrix"
export type { Produced } from "./produced"
export { rootScope } from "./root-scope"

export { snapshot } from "./snapshot"
