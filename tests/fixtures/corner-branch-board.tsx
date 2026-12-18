import { simulation } from "@tscircuit/core"
import type React from "react"
import { LvcInverterPin, type LvcPart } from "./lvc-inverter-pin"

/** Each leg is long enough that its round trip outlasts the driver's edge. */
const LEG_MM = 150

/** The two receivers sit this far above and below the trunk. */
const BRANCH_OFFSET_MM = 6

/** Both legs turn toward their receivers this far past the junction. */
const TURN_MM = 4

/** Capture until every reflection on the three legs has settled. */
const RECORDING_SECONDS = 20e-9

/** The supply vias span the four-layer stackup. */
const THROUGH = ["top", "inner1", "inner2", "bottom"] as const

const driver: LvcPart = {
  name: "TX",
  x: -LEG_MM,
  y: 0,
  pin: "4",
  label: "Y",
  model: "LVC1G04_OUT_33",
}
const upper: LvcPart = {
  name: "RX1",
  x: LEG_MM,
  y: BRANCH_OFFSET_MM,
  pin: "2",
  label: "A",
  model: "LVC1G04_IN_33",
}
const lower: LvcPart = {
  name: "RX2",
  x: LEG_MM,
  y: -BRANCH_OFFSET_MM,
  pin: "2",
  label: "A",
  model: "LVC1G04_IN_33",
}

/** A full-board plane on one layer. */
function Plane({
  name,
  net,
  layer,
  width,
  height,
}: {
  name: string
  net: string
  layer: "inner1" | "inner2"
  width: number
  height: number
}): React.JSX.Element {
  return (
    <copperpour
      name={name}
      connectsTo={net}
      layer={layer}
      unbroken
      outline={[
        { x: -width / 2, y: -height / 2 },
        { x: width / 2, y: -height / 2 },
        { x: width / 2, y: height / 2 },
        { x: -width / 2, y: height / 2 },
      ]}
    />
  )
}

/**
 * A trunk that passes straight through a route point at the board centre on its way to a
 * receiver. With `branched`, a port-to-net trace from a second receiver ends on that route
 * point, between two segments of the trunk rather than on a pad or via.
 */
export function CornerBranchBoard({
  branched,
}: {
  branched: boolean
}): React.JSX.Element {
  const receivers = [upper]
  if (branched) receivers.push(lower)
  const width = 2 * LEG_MM + 20
  const height = 2 * BRANCH_OFFSET_MM + 12
  return (
    <board
      width={width}
      height={height}
      layers={4}
      thickness={1.6}
      fabricatorPreset="jlcpcb_standard"
      routeRemaining={false}
      schematicDisabled
      isViaInPadAllowed
    >
      {[driver, ...receivers].map((part) => (
        <LvcInverterPin key={part.name} part={part} viaLayers={THROUGH} />
      ))}
      <trace
        from=".TX > .Y"
        to=".RX1 > .A"
        width={0.15}
        pcbPath={[
          ".TX > .Y",
          { x: LEG_MM - TURN_MM, y: 0 },
          { x: LEG_MM, y: 0 },
          { x: LEG_MM + TURN_MM, y: BRANCH_OFFSET_MM },
          ".RX1 > .A",
        ]}
      />
      {branched && (
        <trace
          from=".RX2 > .A"
          to="net.DATA"
          width={0.15}
          pcbPath={[
            ".RX2 > .A",
            { x: TURN_MM - LEG_MM, y: 0 },
            { x: -LEG_MM, y: BRANCH_OFFSET_MM },
          ]}
        />
      )}
      <net name="GND" />
      <net name="VCC" />
      <net name="DATA" />
      <Plane
        name="RETURN"
        net="net.GND"
        layer="inner1"
        width={width}
        height={height}
      />
      <Plane
        name="SUPPLY"
        net="net.VCC"
        layer="inner2"
        width={width}
        height={height}
      />
      <simulation.pcbtransientchannelsimulation
        name="CORNER"
        bitRate="100Mbps"
        duration={RECORDING_SECONDS}
      >
        <simulation.pcbdriverreceiverchannel
          name="DATA"
          driverRef=".TX > .Y"
          receiverRef={receivers.map(({ name }) => `.${name} > .A`)}
          pattern="01"
        />
      </simulation.pcbtransientchannelsimulation>
    </board>
  )
}
