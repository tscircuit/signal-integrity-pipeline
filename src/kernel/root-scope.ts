import type { DomainName } from "../modules.generated"
import type { ArtifactScope } from "./artifact-scope"
import { scope } from "./scope"

/** Top-level scope (empty prefix) for one owner; every other scope is derived from it with child() or handTo(). */
export function rootScope(owner: DomainName): ArtifactScope {
  return scope({ owner, prefix: "" })
}
