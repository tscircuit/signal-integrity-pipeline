import { fail } from "./diagnostics"
import type { ScopeChain } from "./subcircuit-shared"

/** Walks from a scope to the unscoped root and rejects cyclic ownership. */
export function scopeChain({
  parents,
  scope,
}: {
  parents: ReadonlyMap<unknown, unknown>
  scope: unknown
}): ScopeChain {
  const scopes: ScopeChain = []
  for (
    let current = scope;
    current !== undefined && current !== null;
    current = parents.get(current)
  ) {
    if (scopes.includes(current))
      fail("simulation_scope", "Cyclic subcircuit ownership")
    scopes.push(current)
  }
  return [...scopes, undefined]
}
