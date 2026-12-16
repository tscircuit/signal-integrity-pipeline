import { simulation } from "@tscircuit/core"
import React from "react"

/** Pad heights for CK, CK#, GND and the supply, as in the DDR strobe fixture. */
const PAD_Y = [0, 0.45, -2.5, 2.5]

/**
 * A DDR3 clock pair from the AM335x to the DRAM, declared as one differential
 * signal. The AM335x drives CK and CK# from two single-ended outputs that its
 * IBIS file does not list in [Diff Pin]; the DRAM lists its CK/CK# inputs.
 * The clock toggles every 2.5 ns: Model_343 needs more than 1.25 ns to settle.
 */
export function DdrClockPair({
  lengthMm = 8,
}: {
  lengthMm?: number
} = {}): React.JSX.Element {
  return (
    <board
      width={lengthMm + 8}
      height={12}
      layers={4}
      thickness={1.6}
      fabricatorPreset="jlcpcb_standard"
      routeRemaining={false}
      schematicDisabled
      isViaInPadAllowed
    >
      {[
        {
          name: "TX",
          x: -lengthMm / 2,
          balls: ["D2", "D1", "A1", "E5"],
          models: ["Model_343", "Model_343"],
          file: "sprm552c.ibs",
          component: "am335x_zcz",
          rail: "VCC",
        },
        {
          name: "RX",
          x: lengthMm / 2,
          balls: ["J7", "K7", "B1", "A1"],
          models: ["CMD", "CMD"],
          file: "W631GG6MB-12.ibs",
          component: "W631GG6MB-12",
          rail: "RXPOWER",
        },
      ].map(({ name, x, balls, models, file, component, rail }) => (
        <React.Fragment key={name}>
          <chip
            name={name}
            pcbX={x}
            pinLabels={{ pin1: "CK", pin2: "CKN", pin3: "GND", pin4: "VCC" }}
            connections={{ GND: "net.GND", VCC: `net.${rail}` }}
            footprint={
              <footprint>
                {PAD_Y.map((y, i) => (
                  <React.Fragment key={y}>
                    <smtpad
                      portHints={[`pin${i + 1}`]}
                      pcbX={0}
                      pcbY={y}
                      width={0.3}
                      height={0.3}
                      shape="rect"
                    />
                  </React.Fragment>
                ))}
              </footprint>
            }
          />
          <via
            name={`G_${name}`}
            pcbX={x}
            pcbY={PAD_Y[2]}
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
              [balls[0]]: "CK",
              [balls[1]]: "CKN",
              [balls[2]]: "GND",
              [balls[3]]: "VCC",
            }}
            ibisPinNameToModelName={{
              [balls[0]]: models[0],
              [balls[1]]: models[1],
            }}
            ibisPinNameToReferencePortLabels={{
              [balls[0]]: {
                pullup: "VCC",
                pulldown: "GND",
                powerClamp: "VCC",
                groundClamp: "GND",
              },
              [balls[1]]: {
                pullup: "VCC",
                pulldown: "GND",
                powerClamp: "VCC",
                groundClamp: "GND",
              },
            }}
          />
          <net name={rail} />
          <copperpour
            name={`P_${name}`}
            connectsTo={`net.${rail}`}
            layer="top"
            unbroken
            outline={[
              { x: x - 1, y: 2 },
              { x: x + 1, y: 2 },
              { x: x + 1, y: 3 },
              { x: x - 1, y: 3 },
            ]}
          />
        </React.Fragment>
      ))}
      {["CK", "CKN"].map((label) => (
        <React.Fragment key={label}>
          <trace
            from={`.TX > .${label}`}
            to={`.RX > .${label}`}
            width={0.24}
            pcbPath={[`.TX > .${label}`, `.RX > .${label}`]}
          />
        </React.Fragment>
      ))}
      <net name="GND" />
      <copperpour
        name="RETURN"
        connectsTo="net.GND"
        layer="inner1"
        unbroken
        outline={[
          { x: -lengthMm / 2 - 3, y: -5 },
          { x: lengthMm / 2 + 3, y: -5 },
          { x: lengthMm / 2 + 3, y: 5 },
          { x: -lengthMm / 2 - 3, y: 5 },
        ]}
      />
      <simulation.pcbtransientchannelsimulation
        name="COMMAND"
        bitRate="400Mbps"
        duration={20e-9}
      >
        <simulation.pcbdriverreceiverchannel
          name="CLOCK"
          driverRef={{ p: ".TX > .CK", n: ".TX > .CKN" }}
          receiverRef={{ p: ".RX > .CK", n: ".RX > .CKN" }}
          pattern="clock"
        />
      </simulation.pcbtransientchannelsimulation>
    </board>
  )
}
