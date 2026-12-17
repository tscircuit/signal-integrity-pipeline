import { simulation } from "@tscircuit/core"
import React from "react"

/** Controller data driver (10% supply model) and DRAM on-die termination (5% supply model). */
const devices = [
  {
    name: "TX",
    x: -4,
    ball: "M3",
    groundPin: "A1",
    powerPin: "E5",
    model: "Model_336",
    file: "sprm552c.ibs",
    component: "am335x_zcz",
  },
  {
    name: "RX",
    x: 4,
    ball: "E3",
    groundPin: "B1",
    powerPin: "A1",
    model: "ODT_60",
    file: "W631GG6MB-12.ibs",
    component: "W631GG6MB-12",
  },
]

/**
 * One DDR3 data lane whose controller and DRAM share a supply net, optionally
 * set by a declared source returning to `supplyReturn`.
 */
export function SharedSupplyCoupon({
  supplyVolts,
  supplyReturn = "GND",
}: {
  supplyVolts?: number
  supplyReturn?: "GND" | "VTT"
}): React.JSX.Element {
  return (
    <board
      width={16}
      height={12}
      layers={4}
      thickness={1.6}
      fabricatorPreset="jlcpcb_standard"
      routeRemaining={false}
      schematicDisabled
      isViaInPadAllowed
    >
      {devices.map(
        ({ name, x, ball, groundPin, powerPin, model, file, component }) => (
          <React.Fragment key={name}>
            <chip
              name={name}
              pcbX={x}
              pinLabels={{ pin1: "DQ", pin2: "GND", pin3: "VCC" }}
              connections={{ GND: "net.GND", VCC: "net.VCC" }}
              footprint={
                <footprint>
                  <smtpad
                    portHints={["pin1"]}
                    pcbX={0}
                    pcbY={0}
                    width={0.2}
                    height={0.2}
                    shape="rect"
                  />
                  <smtpad
                    portHints={["pin2"]}
                    pcbX={0}
                    pcbY={-2.5}
                    width={0.4}
                    height={0.4}
                    shape="rect"
                  />
                  <smtpad
                    portHints={["pin3"]}
                    pcbX={0}
                    pcbY={2.5}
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
              pcbY={-2.5}
              fromLayer="top"
              toLayer="bottom"
              holeDiameter={0.15}
              outerDiameter={0.3}
              connectsTo={`.${name} > .GND`}
            />
            <simulation.ibismodel
              componentRef={`.${name}`}
              ibisModelUrl={`./models/${file}`}
              ibisComponentName={component}
              ibisPinNameToPortLabel={{
                [ball]: "DQ",
                [groundPin]: "GND",
                [powerPin]: "VCC",
              }}
              ibisPinNameToModelName={{ [ball]: model }}
              ibisPinNameToReferencePortLabels={{
                [ball]: {
                  pullup: "VCC",
                  pulldown: "GND",
                  powerClamp: "VCC",
                  groundClamp: "GND",
                },
              }}
            />
          </React.Fragment>
        ),
      )}
      <trace
        from=".TX > .DQ"
        to=".RX > .DQ"
        width={0.1}
        pcbPath={[".TX > .DQ", ".RX > .DQ"]}
      />
      <net name="GND" />
      <net name="VCC" />
      <net name="VTT" />
      {supplyVolts !== undefined && (
        <voltagesource
          name="VDDQ"
          voltage={supplyVolts}
          connections={{ pin1: "net.VCC", pin2: `net.${supplyReturn}` }}
        />
      )}
      <copperpour
        name="POWER"
        connectsTo="net.VCC"
        layer="top"
        unbroken
        outline={[
          { x: -7, y: 2 },
          { x: 7, y: 2 },
          { x: 7, y: 5 },
          { x: -7, y: 5 },
        ]}
      />
      <copperpour
        name="RETURN"
        connectsTo="net.GND"
        layer="bottom"
        unbroken
        outline={[
          { x: -7, y: -5 },
          { x: 7, y: -5 },
          { x: 7, y: 5 },
          { x: -7, y: 5 },
        ]}
      />
      <simulation.pcbtransientchannelsimulation
        name="WRITE"
        bitRate="1066Mbps"
        duration={20e-9}
      >
        <simulation.pcbdriverreceiverchannel
          name="DQ"
          driverRef=".TX > .DQ"
          receiverRef=".RX > .DQ"
          pattern="prbs7"
          seed={37}
        />
      </simulation.pcbtransientchannelsimulation>
    </board>
  )
}
