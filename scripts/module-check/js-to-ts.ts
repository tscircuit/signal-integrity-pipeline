/** Converts the JS output path back to its TypeScript source extension. */
export function jsToTs(p: string): string {
  const extension = ".js"
  if (!p.endsWith(extension)) return p
  return `${p.slice(0, -extension.length)}.ts`
}
