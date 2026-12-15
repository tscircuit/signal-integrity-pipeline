import { Fragment } from "react"
import type { CircuitJson } from "../../src/board"
import { renderCoreBoard } from "../support/core-render"
import { CopperTrace } from "./copper-geometry-board"

/**
 * A six-layer, 1 mm coupon with one 0.20 mm pad / 0.10 mm drill through via.
 * `stitches` places GND vias. `routedStitches` routes GND traces S1, S2 and
 * so on, each through one via.
 */
export function renderViaAntipadCoupon({
  topAntipadMm,
  bottomAntipadMm,
  stitches = [],
  routedStitches = [],
  innerPlanes = false,
  adjacent = false,
  powerReference = false,
}: {
  topAntipadMm: number
  bottomAntipadMm: number
  stitches?: number[]
  routedStitches?: number[]
  innerPlanes?: boolean
  adjacent?: boolean
  powerReference?: boolean
}): Promise<CircuitJson> {
  const padMm = 0.2
  let lowerNet = "net.GND"
  if (powerReference) lowerNet = "net.VCC"
  return renderCoreBoard({
    tree: (
      <board
        width={12}
        height={8}
        layers={6}
        thickness={1}
        fabricatorPreset="jlcpcb_standard"
        pcbStyle={{ viaPadDiameter: padMm, viaHoleDiameter: 0.1 }}
        routeRemaining={false}
        schematicDisabled
      >
        <net name="GND" />
        <net name="SIGNAL" />
        {powerReference && <net name="VCC" />}
        {adjacent && (
          <via
            name="ADJ"
            pcbX={0}
            pcbY={0.4}
            layers={["top", "inner1", "inner2", "inner3", "inner4", "bottom"]}
            holeDiameter={0.1}
            outerDiameter={0.2}
            connectsTo="net.SIGNAL"
          />
        )}
        {stitches.map((y, index) => (
          <Fragment key={y}>
            <via
              name={`G${index + 1}`}
              pcbX={0}
              pcbY={y}
              layers={["top", "inner1", "inner2", "inner3", "inner4", "bottom"]}
              holeDiameter={0.1}
              outerDiameter={0.2}
              connectsTo="net.GND"
            />
          </Fragment>
        ))}
        {routedStitches.map((y, index) => (
          <Fragment key={y}>
            <CopperTrace
              name={`S${index + 1}`}
              net="net.GND"
              startX={-1}
              endX={1}
              startY={y}
              endLayer="bottom"
              width={0.1}
              points={[{ x: 1, y: 0, via: true, toLayer: "bottom" }]}
            />
          </Fragment>
        ))}
        {innerPlanes &&
          (["inner2", "inner3"] as const).map((layer) => (
            <Fragment key={layer}>
              <copperpour
                connectsTo="net.GND"
                layer={layer}
                clearance={(topAntipadMm - padMm) / 2}
                boardEdgeMargin={0.25}
                unbroken
              />
            </Fragment>
          ))}
        <CopperTrace
          name="DDR"
          endLayer="bottom"
          width={0.1}
          points={[{ x: 4, y: 0, via: true, toLayer: "bottom" }]}
        />
        <copperpour
          connectsTo="net.GND"
          layer="inner1"
          clearance={(topAntipadMm - padMm) / 2}
          boardEdgeMargin={0.25}
          unbroken
        />
        <copperpour
          connectsTo={lowerNet}
          layer="inner4"
          clearance={(bottomAntipadMm - padMm) / 2}
          boardEdgeMargin={0.25}
          unbroken
        />
      </board>
    ),
  })
}
