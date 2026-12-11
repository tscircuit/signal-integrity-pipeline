import type { SourceComponentBase, SourceGroup } from "circuit-json"
import { fail } from "./diagnostics"

/** Finds a modeled component's subcircuit through its groups, or returns null at board level. */
export function componentScope({
  id,
  components,
  groups,
}: {
  id: SourceComponentBase["source_component_id"] | undefined
  components: readonly SourceComponentBase[]
  groups: ReadonlyMap<SourceGroup["source_group_id"], SourceGroup>
}): NonNullable<SourceComponentBase["subcircuit_id"]> | null {
  const component = components.find(
    (record) => record.source_component_id === id,
  )
  if (!component)
    fail("simulation_scope", "Missing component for scoped physical port")
  if (component.subcircuit_id) return component.subcircuit_id
  let groupId = component.source_group_id
  const visited = new Set<SourceGroup["source_group_id"]>()
  while (groupId) {
    if (visited.has(groupId))
      fail("simulation_scope", "Cyclic source-group ownership")
    visited.add(groupId)
    const group = groups.get(groupId)
    if (!group)
      fail("simulation_scope", "Missing source group for modeled component")
    if (group.subcircuit_id) return group.subcircuit_id
    groupId = group.parent_source_group_id
  }
  return null
}
