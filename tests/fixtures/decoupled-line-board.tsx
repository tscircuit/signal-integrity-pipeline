import { simulation } from "@tscircuit/core"
import type React from "react"
import { LvcInverterPin, type LvcPart } from "./lvc-inverter-pin"

/** The bottom run between the two signal vias. */
const LINE_MM = 60

/** Each signal via sits this far inside its chip's pad, on the line. */
const VIA_INSET_MM = 2

/** The decoupling capacitor sits this far beside its signal via. */
const CAPACITOR_OFFSET_MM = 1

/** Half the pitch of an 0402 capacitor's two pads. */
const CAPACITOR_PAD_HALF_PITCH_MM = 0.5

/** Capture until the line's reflections have settled. */
const RECORDING_SECONDS = 20e-9

/** All vias span the four-layer stackup. */
const THROUGH = ["top", "inner1", "inner2", "bottom"] as const

const driver: LvcPart = {
  name: "TX",
  x: -LINE_MM / 2 - VIA_INSET_MM,
  y: 0,
  pin: "4",
  label: "Y",
  model: "LVC1G04_OUT_33",
}
const receiver: LvcPart = {
  name: "RX",
  x: LINE_MM / 2 + VIA_INSET_MM,
  y: 0,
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

/** A 100 nF 0402 capacitor from VCC to GND with a via in each pad. */
function DecouplingCapacitor({
  name,
  x,
  y,
}: {
  name: string
  x: number
  y: number
}): React.JSX.Element {
  return (
    <>
      <capacitor
        name={name}
        capacitance="100nF"
        footprint="0402"
        pcbX={x}
        pcbY={y}
        connections={{ pin1: "net.VCC", pin2: "net.GND" }}
      />
      <via
        name={`${name}_VCC`}
        pcbX={x - CAPACITOR_PAD_HALF_PITCH_MM}
        pcbY={y}
        layers={[...THROUGH]}
        holeDiameter={0.15}
        outerDiameter={0.3}
        connectsTo={`.${name} > .pin1`}
      />
      <via
        name={`${name}_GND`}
        pcbX={x + CAPACITOR_PAD_HALF_PITCH_MM}
        pcbY={y}
        layers={[...THROUGH]}
        holeDiameter={0.15}
        outerDiameter={0.3}
        connectsTo={`.${name} > .pin2`}
      />
    </>
  )
}

/**
 * A four-layer board with ground on inner1 and VCC on inner2. The line leaves
 * the driver on top, runs on the bottom layer over the VCC plane, and comes
 * back to the top beside the receiver. Each signal via changes the line's
 * reference between VCC and ground, and each has a decoupling capacitor
 * beside it.
 */
export function DecoupledLineBoard(): React.JSX.Element {
  const width = LINE_MM + 20
  const height = 20
  const start = -LINE_MM / 2
  const end = LINE_MM / 2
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
      {[driver, receiver].map((part) => (
        <LvcInverterPin key={part.name} part={part} viaLayers={THROUGH} />
      ))}
      <trace
        from=".TX > .Y"
        to=".RX > .A"
        width={0.15}
        // pcbPath points are relative to the driver pad.
        pcbPath={[
          ".TX > .Y",
          {
            x: VIA_INSET_MM,
            y: 0,
            via: true,
            fromLayer: "top",
            toLayer: "bottom",
          },
          { x: VIA_INSET_MM + LINE_MM / 2, y: 0 },
          {
            x: VIA_INSET_MM + LINE_MM,
            y: 0,
            via: true,
            fromLayer: "bottom",
            toLayer: "top",
          },
          ".RX > .A",
        ]}
      />
      <DecouplingCapacitor name="C1" x={start} y={CAPACITOR_OFFSET_MM} />
      <DecouplingCapacitor name="C2" x={end} y={CAPACITOR_OFFSET_MM} />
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
        name="POWER"
        net="net.VCC"
        layer="inner2"
        width={width}
        height={height}
      />
      <simulation.pcbtransientchannelsimulation
        name="DECOUPLED"
        bitRate="100Mbps"
        duration={RECORDING_SECONDS}
      >
        <simulation.pcbdriverreceiverchannel
          name="DATA"
          driverRef=".TX > .Y"
          receiverRef=".RX > .A"
          pattern="01"
        />
      </simulation.pcbtransientchannelsimulation>
    </board>
  )
}
