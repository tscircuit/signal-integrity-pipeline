/** True when `rel` (posix, relative to the repo root) is a listed legacy file or lies in a listed legacy dir. */
export const isLegacy = (rel: string, legacy: readonly string[]): boolean =>
  legacy.some((p) =>
    p.endsWith("/") ? rel === p.slice(0, -1) || rel.startsWith(p) : rel === p,
  )
