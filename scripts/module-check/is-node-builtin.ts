/** Whether the specifier names a Node built-in covered by the module rules. */
export function isNodeBuiltin(specifier: string): boolean {
  return (
    specifier.startsWith("node:") ||
    ["fs", "child_process"].some(
      (name) => specifier === name || specifier.startsWith(`${name}/`),
    )
  )
}
