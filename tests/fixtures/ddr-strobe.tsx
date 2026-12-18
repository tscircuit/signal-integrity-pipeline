import { simulation } from "@tscircuit/core"
import React from "react"

/** Data lanes alongside a differential strobe, sharing one package and supply per end. */
export function DdrStrobe({
  lengthMm = 8,
  seed = 37,
  lanes = 1,
  splitReferences = false,
  parallel = false,
  slowStrobe = false,
  probeAtReceiverDie = false,
}: {
  lengthMm?: number
  seed?: number
  lanes?: 1 | 2 | 8
  splitReferences?: boolean
  parallel?: boolean
  slowStrobe?: boolean
  probeAtReceiverDie?: boolean
} = {}): React.JSX.Element {
  const extraData = ["M4", "N1", "N2", "N3", "N4", "P3", "P4"].slice(
    0,
    lanes - 1,
  )
  const receivers = ["F7", "F2", "F8", "H3", "H8", "G2", "H7"].slice(
    0,
    lanes - 1,
  )
  const traces = ["DQ", "P", "N", ...extraData.map((_, i) => "DQ" + (i + 1))]
  let groundY = -2.5
  if (lanes === 8) groundY = -4.55
  const heights = [
    -0.7,
    0,
    0.45,
    ...extraData.map((_, i) => -1.15 - 0.45 * i),
    groundY,
    2.5,
  ]
  let driverModels = ["Model_351", "Model_663", "Model_855"]
  if (slowStrobe) driverModels = ["Model_351", "Model_599", "Model_791"]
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
          power: "F5 G5 H5 J5 K5 L5",
          ground:
            "A18 F8 G11 G12 G8 G9 H10 H12 H6 H7 H8 H9 J10 J11 J6 J7 J8 J9 K10 K11 K7 K9 L10 L11 L12 L13 M10 M12 M6 M7 M8 M9 N10 N11 N7 V1 V18",
          x: -lengthMm / 2,
          balls: ["M3", "P1", "P2", ...extraData, "A1", "E5"],
          models: [...driverModels, ...extraData.map(() => "Model_351")],
          file: "sprm552c.ibs",
          component: "am335x_zcz",
          rail: "VCC",
        },
        {
          name: "RX",
          power: "A8 C1 C9 D2 E9 F1 H2 H9",
          ground: "B9 D1 D8 E2 E8 F9 G1 G9",
          x: lengthMm / 2,
          balls: ["E3", "F3", "G3", ...receivers, "B1", "A1"],
          models: traces.map(() => "ODT_60"),
          file: "W631GG6MB-12.ibs",
          component: "W631GG6MB-12",
          rail: "RXPOWER",
        },
      ].map(
        ({ name, x, balls, models, file, component, rail, power, ground }) => {
          const labels = [...traces, "GND", "VCC"]
          const mapping = Object.fromEntries(
            balls.map((ball, i) => [ball, labels[i]]),
          )
          const connections: Record<string, string> = {
            GND: "net.GND",
            VCC: `net.${rail}`,
          }
          const extra: string[] = []
          if (parallel) {
            for (const ball of [...power.split(" "), ...ground.split(" ")]) {
              const label = "BALL" + ball
              extra.push(label)
              mapping[ball] = label
              let net = "net.GND"
              if (power.split(" ").includes(ball)) net = `net.${rail}`
              connections[label] = net
            }
          }
          let clockPower = "VCC"
          if (splitReferences && name === "TX") clockPower = "BALLF5"
          const powerLabels = [
            "VCC",
            clockPower,
            clockPower,
            ...extraData.map(() => "VCC"),
          ]
          return (
            <React.Fragment key={name}>
              <chip
                name={name}
                pcbX={x}
                pinLabels={Object.fromEntries(
                  [...labels, ...extra].map((label, i) => [
                    `pin${i + 1}`,
                    label,
                  ]),
                )}
                connections={connections}
                footprint={
                  <footprint>
                    {heights.map((y, i) => (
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
                    {extra.map((label, i) => (
                      <React.Fragment key={label}>
                        <smtpad
                          portHints={[`pin${i + labels.length + 1}`]}
                          pcbX={
                            Math.sign(x) * (0.5 + 0.45 * Math.floor(i / 10))
                          }
                          pcbY={-2.25 + 0.45 * (i % 10)}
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
                pcbY={groundY}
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
                ibisPinNameToPortLabel={mapping}
                ibisPinNameToModelName={Object.fromEntries(
                  models.map((model, i) => [balls[i], model]),
                )}
                ibisPinNameToReferencePortLabels={Object.fromEntries(
                  models.map((_, i) => [
                    balls[i],
                    {
                      pullup: powerLabels[i],
                      pulldown: "GND",
                      powerClamp: powerLabels[i],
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
        },
      )}
      {traces.map((label) => (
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
        name="WRITE"
        bitRate="800Mbps"
        duration="20ns"
        probeAtReceiverDie={probeAtReceiverDie}
      >
        <simulation.pcbdriverreceiverchannel
          name="DATA"
          driverRef=".TX > .DQ"
          receiverRef=".RX > .DQ"
          pattern="prbs7"
          seed={seed}
        />
        {extraData.map((ball, i) => (
          <simulation.pcbdriverreceiverchannel
            key={ball}
            name={`DATA${i + 1}`}
            driverRef={`.TX > .DQ${i + 1}`}
            receiverRef={`.RX > .DQ${i + 1}`}
            pattern="prbs7"
            seed={seed + i + 1}
          />
        ))}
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
