import { SOURCE_EXTENSIONS } from "./constants"

/** Strip a JS/TS extension so `x.js` (specifier) and `x.ts` (file on disk) compare equal. */
export function stem(p: string): string {
  const ext = SOURCE_EXTENSIONS.find((extension) => p.endsWith(extension))
  if (!ext) return p
  return p.slice(0, -ext.length)
}
