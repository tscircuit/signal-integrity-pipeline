import { simulation } from "@tscircuit/core"
import type React from "react"

/** Each leg is long enough that its round trip outlasts the driver's edge. */
const LEG_MM = 150

/** The near receiver sits this far past the junction via, on the top layer. */
const NEAR_RECEIVER_MM = 2

/** The branch receiver sits this far below the trunk. */
const BRANCH_OFFSET_MM = 6

/** The trunk and the branch leave their pads through a via this far along the leg. */
const ACCESS_VIA_MM = 2

/** The branch turns toward the junction this far before it, clear of the near receiver's supply vias. */
const APPROACH_MM = 4

/** Capture until every reflection on the three legs has settled. */
const RECORDING_SECONDS = 20e-9

/** Every via in the fixture spans the whole stackup. */
const THROUGH = [
  "top",
  "inner1",
  "inner2",
  "inner3",
  "inner4",
  "bottom",
] as const

interface Part {
  name: string
  x: number
  y: number
  pin: string
  label: string
  model: string
}

const driver: Part = {
  name: "TX",
  x: -LEG_MM,
  y: 0,
  pin: "4",
  label: "Y",
  model: "LVC1G04_OUT_33",
}
const near: Part = {
  name: "RX1",
  x: NEAR_RECEIVER_MM,
  y: 0,
  pin: "2",
  label: "A",
  model: "LVC1G04_IN_33",
}
const branch: Part = {
  name: "RX2",
  x: LEG_MM,
  y: -BRANCH_OFFSET_MM,
  pin: "2",
  label: "A",
  model: "LVC1G04_IN_33",
}

/** One LVC1G04 pin with its supply pads, supply vias and IBIS mapping. */
function Inverter({ part }: { part: Part }): React.JSX.Element {
  const { name, x, y, pin, label, model } = part
  return (
    <>
      <chip
        name={name}
        pcbX={x}
        pcbY={y}
        pinLabels={{ pin2: "A", pin3: "GND", pin4: "Y", pin5: "VCC" }}
        connections={{ GND: "net.GND", VCC: "net.VCC", [label]: "net.DATA" }}
        footprint={
          <footprint>
            <smtpad
              portHints={[`pin${pin}`]}
              pcbX={0}
              pcbY={0}
              width={0.2}
              height={0.2}
              shape="rect"
            />
            <smtpad
              portHints={["pin3"]}
              pcbX={0}
              pcbY={-2}
              width={0.4}
              height={0.4}
              shape="rect"
            />
            <smtpad
              portHints={["pin5"]}
              pcbX={0}
              pcbY={2}
              width={0.4}
              height={0.4}
              shape="rect"
            />
          </footprint>
        }
      />
      <via
        name={`G_${name}`}
        pcbX={x}
        pcbY={y - 2}
        layers={[...THROUGH]}
        holeDiameter={0.15}
        outerDiameter={0.3}
        connectsTo={`.${name} > .GND`}
      />
      <via
        name={`P_${name}`}
        pcbX={x}
        pcbY={y + 2}
        layers={[...THROUGH]}
        holeDiameter={0.15}
        outerDiameter={0.3}
        connectsTo={`.${name} > .VCC`}
      />
      <simulation.ibismodel
        componentRef={`.${name}`}
        ibisModelUrl="./models/sn74lvc1g04.ibs"
        ibisComponentName="LVC1G04_DCK"
        ibisPinNameToPortLabel={{ [pin]: label, "3": "GND", "5": "VCC" }}
        ibisPinNameToModelName={{ [pin]: model }}
        ibisPinNameToReferencePortLabels={{
          [pin]: {
            pullup: "VCC",
            pulldown: "GND",
            powerClamp: "VCC",
            groundClamp: "GND",
          },
        }}
      />
    </>
  )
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
  layer: "inner1" | "inner4" | "bottom"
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
 * A trunk on inner2 that rises through a via to a receiver pad on top. With `branched`, a
 * port-to-net trace on inner2 leaves that via for a second receiver, as an autorouter draws a
 * termination branch: it ends where the trunk meets the via, not on a pad.
 */
export function ViaEndBranchBoard({
  branched,
}: {
  branched: boolean
}): React.JSX.Element {
  const receivers = [near]
  if (branched) receivers.push(branch)
  const width = 2 * LEG_MM + 20
  const height = 2 * BRANCH_OFFSET_MM + 12
  return (
    <board
      width={width}
      height={height}
      layers={6}
      thickness={1.6}
      fabricatorPreset="jlcpcb_standard"
      routeRemaining={false}
      schematicDisabled
      isViaInPadAllowed
      allowBlindAndBuriedVias
    >
      {[driver, ...receivers].map((part) => (
        <Inverter key={part.name} part={part} />
      ))}
      <trace
        from=".TX > .Y"
        to=".RX1 > .A"
        width={0.15}
        pcbPath={[
          ".TX > .Y",
          { x: ACCESS_VIA_MM, y: 0 },
          {
            x: ACCESS_VIA_MM,
            y: 0,
            via: true,
            fromLayer: "top",
            toLayer: "inner2",
          },
          { x: ACCESS_VIA_MM, y: 0 },
          { x: LEG_MM, y: 0 },
          { x: LEG_MM, y: 0, via: true, fromLayer: "inner2", toLayer: "top" },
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
            { x: -ACCESS_VIA_MM, y: 0 },
            {
              x: -ACCESS_VIA_MM,
              y: 0,
              via: true,
              fromLayer: "top",
              toLayer: "inner2",
            },
            { x: -ACCESS_VIA_MM, y: 0 },
            { x: -APPROACH_MM - LEG_MM, y: 0 },
            { x: -LEG_MM, y: BRANCH_OFFSET_MM },
          ]}
        />
      )}
      <net name="GND" />
      <net name="VCC" />
      <net name="DATA" />
      <Plane
        name="UPPER"
        net="net.GND"
        layer="inner1"
        width={width}
        height={height}
      />
      <Plane
        name="LOWER"
        net="net.GND"
        layer="inner4"
        width={width}
        height={height}
      />
      <Plane
        name="SUPPLY"
        net="net.VCC"
        layer="bottom"
        width={width}
        height={height}
      />
      <simulation.pcbtransientchannelsimulation
        name="BRANCH"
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
