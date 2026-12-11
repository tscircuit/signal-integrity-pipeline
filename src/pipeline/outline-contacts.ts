import { outlineContact } from "./outline-contact"
import { projectedContact } from "./projected-contact"
import {
  COPPER_TOLERANCE_MM,
  type CopperFeature,
  type CopperGroup,
  type CopperRegion,
  type CopperWire,
  type OutlineContacts,
} from "./topology-copper-shared"

/** Find coplanar outline contacts with a sweep along each layer's x axis. */
export function outlineContacts({
  wires,
  regions,
}: {
  wires: CopperWire[]
  regions: CopperRegion[]
}): OutlineContacts {
  const features: CopperFeature[] = [...wires, ...regions]
    .map((copper) => ({
      copper,
      box: copper.outline.box,
    }))
    .sort(
      (a, b) =>
        a.copper.layer.localeCompare(b.copper.layer) || a.box.xmin - b.box.xmin,
    )
  const wireContacts = new Map(wires.map((wire) => [wire, [...wire.contacts]]))
  const groups: CopperGroup[] = []
  for (const [index, { copper: a, box }] of features.entries()) {
    const search = box.extend(COPPER_TOLERANCE_MM)
    for (
      let otherIndex = index + 1;
      otherIndex < features.length;
      otherIndex++
    ) {
      const { copper: b, box: bounds } = features[otherIndex]
      if (a.layer !== b.layer || search.xmax < bounds.xmin) break
      if (!search.intersect(bounds)) continue
      const points = outlineContact({ a: a.outline, b: b.outline })
      if (!points.length) continue
      if ("key" in a) {
        if ("key" in b) groups.push([a.key, b.key])
        else
          wireContacts
            .get(b)!
            .push(projectedContact({ wire: b, key: a.key, points }))
        continue
      }
      if ("key" in b) {
        wireContacts
          .get(a)!
          .push(projectedContact({ wire: a, key: b.key, points }))
        continue
      }
      const key = `contact:${index}:${otherIndex}`
      wireContacts.get(a)!.push(projectedContact({ wire: a, key, points }))
      wireContacts.get(b)!.push(projectedContact({ wire: b, key, points }))
    }
  }
  return { wireContacts, groups }
}
