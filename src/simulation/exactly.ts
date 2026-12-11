import { fail } from "./diagnostics"

/** Returns the single matching record, failing when a reference matches none or several. */
export const exactly = <T>({
  items,
  label,
}: {
  items: T[]
  label: string
}): T => {
  if (items.length !== 1)
    fail(
      "simulation_reference",
      `${label}: expected exactly one record, got ${items.length}`,
    )
  return items[0]
}
