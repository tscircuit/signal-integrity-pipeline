import { scopeChain } from "./scope-chain"

/** Finds the nearest subcircuit containing every scope. */
export function commonScope({
  parents,
  scopes,
}: {
  parents: ReadonlyMap<unknown, unknown>
  scopes: readonly unknown[]
}): unknown {
  if (!scopes.length) return undefined
  const chains = scopes.map((scope) => scopeChain({ parents, scope }))
  return chains[0].find((scope) =>
    chains.every((other) => other.includes(scope)),
  )
}
