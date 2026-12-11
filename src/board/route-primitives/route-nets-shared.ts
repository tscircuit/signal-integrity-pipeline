import type { Point } from "graphics-debug"

/** A route name and its stage-specific display color. */
interface RouteCopperNet {
  label: string
  color: string
}

/** Contiguous points with the same copper layer and width. */
interface RouteRun {
  points: Point[]
  layer: string
  width: number
}

/** A stage can derive a copper tone from a richer net style. */
type RouteNetColor<Net extends RouteCopperNet> = (
  net: Net | undefined,
) => string

export type { RouteCopperNet, RouteRun, RouteNetColor }
