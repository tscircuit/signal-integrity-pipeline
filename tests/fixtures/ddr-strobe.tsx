import { simulation } from "@tscircuit/core"
import React from "react"

/** One data lane alongside a differential strobe, sharing one package and supply per end. */
export function DdrStrobe(): React.JSX.Element {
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
      {[
        {
          name: "TX",
          x: -4,
          balls: ["M3", "P1", "P2", "A1", "E5"],
          models: ["Model_351", "Model_663", "Model_855"],
          file: "sprm552c.ibs",
          component: "am335x_zcz",
          rail: "VCC",
        },
        {
          name: "RX",
          x: 4,
          balls: ["E3", "F3", "G3", "B1", "A1"],
          models: ["ODT_60", "ODT_60", "ODT_60"],
          file: "W631GG6MB-12.ibs",
          component: "W631GG6MB-12",
          rail: "RXPOWER",
        },
      ].map(({ name, x, balls, models, file, component, rail }) => {
        const labels = ["DQ", "P", "N", "GND", "VCC"]
        return (
          <React.Fragment key={name}>
            <chip
              name={name}
              pcbX={x}
              pinLabels={{
                pin1: "DQ",
                pin2: "P",
                pin3: "N",
                pin4: "GND",
                pin5: "VCC",
              }}
              connections={{ GND: "net.GND", VCC: `net.${rail}` }}
              footprint={
                <footprint>
                  {[-0.7, 0, 0.45, -2.5, 2.5].map((y, i) => (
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
              ibisPinNameToPortLabel={Object.fromEntries(
                balls.map((ball, i) => [ball, labels[i]]),
              )}
              ibisPinNameToModelName={Object.fromEntries(
                models.map((model, i) => [balls[i], model]),
              )}
              ibisPinNameToReferencePortLabels={Object.fromEntries(
                models.map((_, i) => [
                  balls[i],
                  {
                    pullup: "VCC",
                    pulldown: "GND",
                    powerClamp: "VCC",
                    groundClamp: "GND",
                  },
                ]),
              )}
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
        )
      })}
      {["DQ", "P", "N"].map((label) => (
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
          { x: -7, y: -5 },
          { x: 7, y: -5 },
          { x: 7, y: 5 },
          { x: -7, y: 5 },
        ]}
      />
      <simulation.pcbtransientchannelsimulation
        name="WRITE"
        bitRate="800Mbps"
        duration={20e-9}
      >
        <simulation.pcbdriverreceiverchannel
          name="DATA"
          driverRef=".TX > .DQ"
          receiverRef=".RX > .DQ"
          pattern="prbs7"
          seed={37}
        />
        <simulation.pcbdriverreceiverchannel
          name="DQS"
          driverRef={{ p: ".TX > .P", n: ".TX > .N" }}
          receiverRef={{ p: ".RX > .P", n: ".RX > .N" }}
          pattern="clock"
          offset="0.5UI"
        />
      </simulation.pcbtransientchannelsimulation>
    </board>
  )
}
