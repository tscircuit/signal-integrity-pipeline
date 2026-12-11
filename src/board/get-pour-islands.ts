import type { Polygon as CopperPolygon, Face } from "@flatten-js/core"

/** Keep the declared island when its clearances fit within the remaining copper. */
export function getPourIslands(polygon: CopperPolygon): CopperPolygon[] {
  const [outer, ...holes] = polygon.faces as Iterable<Face>
  if (!outer) return []
  if (holes.length === 0) return [polygon]

  const outerArea = outer.area()
  const holeOrientation = -outer.orientation()
  const island = outer.toPolygon()
  holes.sort((a, b) => b.area() - a.area())
  for (const hole of holes) {
    if (
      hole.area() >= outerArea ||
      hole.orientation() !== holeOrientation ||
      !outer.box.contains(hole.box) ||
      !island.contains(hole.first.start)
    )
      return polygon.splitToIslands()
    // The first point can be inside even if the ring crosses another boundary.
    if (
      island.edges.search(hole.box).length > 0 &&
      island.intersect(hole.toPolygon()).length > 0
    )
      return polygon.splitToIslands()
    island.addFace(hole.shapes)
  }
  return [island]
}
