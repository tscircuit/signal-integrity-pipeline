import type { Polygon as CopperPolygon, Face } from "@flatten-js/core"
import type { FacePolygons } from "./plan-shapes-shared"
import { sampleFacePoints } from "./sample-face-points"

/** Use the outer copper loops, keeping separate islands in separate polygons. */
export function getFacePolygons(polygon: CopperPolygon): FacePolygons {
  return polygon.splitToIslands().flatMap((island) => {
    const [face] = island.faces as Iterable<Face>
    if (!face) return []
    return [sampleFacePoints(face)]
  })
}
