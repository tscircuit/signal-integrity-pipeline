import { simulation } from "@tscircuit/core"
import type React from "react"
import { milliseconds } from "./milliseconds"

/** Each leg is long enough that its round trip outlasts the driver's edge. */
const LEG_MM = 150

/** The two branch receivers sit this far above and below the trunk. */
const BRANCH_OFFSET_MM = 6

/** Capture until every reflection on the three legs has settled. */
const RECORDING_SECONDS = 20e-9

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
const junction: Part = {
  name: "MID",
  x: 0,
  y: 0,
  pin: "2",
  label: "A",
  model: "LVC1G04_IN_33",
}
const upper: Part = {
  name: "RX1",
  x: LEG_MM,
  y: BRANCH_OFFSET_MM,
  pin: "2",
  label: "A",
  model: "LVC1G04_IN_33",
}
const lower: Part = {
  name: "RX2",
  x: LEG_MM,
  y: -BRANCH_OFFSET_MM,
  pin: "2",
  label: "A",
  model: "LVC1G04_IN_33",
}

/** One LVC1G04 pin with its supply pads, ground via and IBIS mapping. */
function Inverter({ part }: { part: Part }): React.JSX.Element {
  const { name, x, y, pin, label, model } = part
  return (
    <>
      <chip
        name={name}
        pcbX={x}
        pcbY={y}
        pinLabels={{ pin2: "A", pin3: "GND", pin4: "Y", pin5: "VCC" }}
        connections={{ GND: "net.GND", VCC: "net.VCC" }}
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
        fromLayer="top"
        toLayer="bottom"
        holeDiameter={0.15}
        outerDiameter={0.3}
        connectsTo={`.${name} > .GND`}
      />
      <via
        name={`P_${name}`}
        pcbX={x}
        pcbY={y + 2}
        fromLayer="top"
        toLayer="bottom"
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

/** A routed trunk that splits at a receiver pad into two equal branches, or continues as one line. */
export function TeeJunctionBoard({
  branched,
}: {
  branched: boolean
}): React.JSX.Element {
  const receivers = [junction, upper]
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
        <Inverter key={part.name} part={part} />
      ))}
      <trace
        from=".TX > .Y"
        to=".MID > .A"
        width={0.15}
        pcbPath={[".TX > .Y", ".MID > .A"]}
      />
      <trace
        from=".MID > .A"
        to=".RX1 > .A"
        width={0.15}
        pcbPath={[".MID > .A", { x: 4, y: upper.y }, ".RX1 > .A"]}
      />
      {branched && (
        <trace
          from=".MID > .A"
          to=".RX2 > .A"
          width={0.15}
          pcbPath={[".MID > .A", { x: 4, y: lower.y }, ".RX2 > .A"]}
        />
      )}
      <net name="GND" />
      <net name="VCC" />
      <copperpour
        name="RETURN"
        connectsTo="net.GND"
        layer="inner1"
        unbroken
        outline={[
          { x: -width / 2, y: -height / 2 },
          { x: width / 2, y: -height / 2 },
          { x: width / 2, y: height / 2 },
          { x: -width / 2, y: height / 2 },
        ]}
      />
      <copperpour
        name="POWER"
        connectsTo="net.VCC"
        layer="inner2"
        unbroken
        outline={[
          { x: -width / 2, y: -height / 2 },
          { x: width / 2, y: -height / 2 },
          { x: width / 2, y: height / 2 },
          { x: -width / 2, y: height / 2 },
        ]}
      />
      <simulation.pcbtransientchannelsimulation
        name="TEE"
        bitRate="100Mbps"
        duration={milliseconds(RECORDING_SECONDS)}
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
