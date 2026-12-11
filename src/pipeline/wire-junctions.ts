import {
  COPPER_TOLERANCE_MM,
  type CopperContact,
  type CopperGroup,
  type WireJunctions,
} from "./topology-copper-shared"

/** Collapse overlapping contact intervals and keep the order of disjoint junctions on a wire. */
export function wireJunctions(contacts: CopperContact[]): WireJunctions {
  const [first, ...rest] = contacts.toSorted((a, b) => a.start - b.start)
  let current = first
  const route = [first.key]
  const groups: CopperGroup[] = []
  for (const contact of rest) {
    if (contact.start <= current.end + COPPER_TOLERANCE_MM) {
      groups.push([current.key, contact.key])
      if (contact.end > current.end) current = contact
      continue
    }
    route.push(contact.key)
    current = contact
  }
  return { route, groups }
}
