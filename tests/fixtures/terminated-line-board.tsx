import { simulation } from "@tscircuit/core"
import type React from "react"
import { LvcInverterPin, type LvcPart } from "./lvc-inverter-pin"

/** The line is long enough that its round trip outlasts the driver's edge. */
const LINE_MM = 150

/** The termination resistor sits this far past the receiver pad. */
const TERMINATION_OFFSET_MM = 4

/** The pipeline's 2D solve gives the 0.15 mm top-layer line 54.5 ohm over inner1. */
export const LINE_OHMS = 54.5

/** Half the 3.3 V supply, the usual Thevenin termination voltage. */
export const TERMINATION_VOLTS = 1.65

/** Capture until the line's reflections have settled. */
const RECORDING_SECONDS = 20e-9

/** The supply vias span the four-layer stackup. */
const THROUGH = ["top", "inner1", "inner2", "bottom"] as const

const driver: LvcPart = {
  name: "TX",
  x: -LINE_MM / 2,
  y: 0,
  pin: "4",
  label: "Y",
  model: "LVC1G04_OUT_33",
}
const receiver: LvcPart = {
  name: "RX",
  x: LINE_MM / 2,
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

/**
 * A routed line from an LVC1G04 driver to a receiver. With `terminated`, a resistor equal to the
 * line impedance runs from the receiver pad to a termination supply that nothing else touches,
 * so the simulation can reach that supply only through the resistor.
 */
export function TerminatedLineBoard({
  terminated,
}: {
  terminated: boolean
}): React.JSX.Element {
  const width = LINE_MM + 20
  const height = 20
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
        pcbPath={[".TX > .Y", ".RX > .A"]}
      />
      {terminated && (
        <>
          <resistor
            name="RT"
            resistance={LINE_OHMS}
            footprint="0402"
            pcbX={receiver.x + TERMINATION_OFFSET_MM}
            pcbY={0}
            connections={{ pin2: "net.VTT" }}
          />
          <trace
            from=".RX > .A"
            to=".RT > .pin1"
            width={0.15}
            pcbPath={[".RX > .A", ".RT > .pin1"]}
          />
          <voltagesource
            name="TERMINATION_SUPPLY"
            voltage={TERMINATION_VOLTS}
            connections={{ pin1: "net.VTT", pin2: "net.GND" }}
          />
          <net name="VTT" />
        </>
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
        name="POWER"
        net="net.VCC"
        layer="inner2"
        width={width}
        height={height}
      />
      <simulation.pcbtransientchannelsimulation
        name="TERMINATED"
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
