import { simulation } from "@tscircuit/core"
import React from "react"

/** Recording includes the vendor waveform lead-in and settling. */
const RECORDING_SECONDS = 40e-9

/** Simulation time props are milliseconds. */
const MILLISECONDS_PER_SECOND = 1000

/** Centre-to-centre spacing of the two parallel traces. */
const TRACE_SPACING_MM = 0.35

const transmitter = {
  prefix: "TX",
  x: -4,
  pin: "4",
  label: "Y",
  model: "LVC1G04_OUT_33",
}
const receiver = {
  prefix: "RX",
  x: 4,
  pin: "2",
  label: "A",
  model: "LVC1G04_IN_33",
}

const inverter = {
  file: "sn74lvc1g04.ibs",
  component: "LVC1G04_DCK",
  groundPin: "3",
  powerPin: "5",
  rail: "net.VCC",
}
const cmos = [
  { ...transmitter, ...inverter, ball: transmitter.pin },
  { ...receiver, ...inverter, ball: receiver.pin },
]
// Each lane represents a separate package. The IBIS corner supplies differ.
const ddr = [
  {
    ...transmitter,
    ball: "M3",
    groundPin: "A1",
    powerPin: "E5",
    model: "Model_336",
    file: "sprm552c.ibs",
    component: "am335x_zcz",
    rail: "net.VCC",
  },
  {
    ...receiver,
    ball: "E3",
    groundPin: "B1",
    powerPin: "A1",
    model: "ODT_60",
    file: "W631GG6MB-12.ibs",
    component: "W631GG6MB-12",
    rail: "net.RXPOWER",
  },
]

interface TwoTraceBoardProps {
  "ddr-coupon"?: boolean
  "forwarded-clock"?: boolean
  "bit-rate"?: string
  "duration-seconds"?: number
  "data-pattern"?: string
}

/** Two physical 8 mm traces with a switching driver and a quiet victim or forwarded clock. */
export function TwoTraceBoard({
  "ddr-coupon": ddrCoupon = false,
  "forwarded-clock": forwardedClock = false,
  "bit-rate": bitRate = "50Mbps",
  "duration-seconds": durationSeconds = RECORDING_SECONDS,
  "data-pattern": dataPattern = "01",
}: TwoTraceBoardProps = {}): React.JSX.Element {
  let second = { name: "VICTIM", pattern: "0", offset: "0UI" }
  if (forwardedClock)
    second = { name: "STROBE", pattern: "clock", offset: "0.5UI" }
  let devices = cmos
  let right = 7
  let seed: number | undefined
  if (ddrCoupon) {
    devices = ddr
    right = -2
    seed = 37
  }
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
      {[0, 1].map((index) => (
        <React.Fragment key={index}>
          {devices.map((device) => {
            const { prefix, x, pin, label, model } = device
            const { ball, file, component, groundPin, powerPin, rail } = device
            const name = `${prefix}${index}`
            const y = index * TRACE_SPACING_MM
            const ground = -2.5 - index
            const power = 2.5 + index
            return (
              <React.Fragment key={name}>
                <chip
                  name={name}
                  pcbX={x}
                  pcbY={y}
                  pinLabels={{
                    pin2: "A",
                    pin3: "GND",
                    pin4: "Y",
                    pin5: "VCC",
                  }}
                  connections={{ GND: "net.GND", VCC: rail }}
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
                        pcbY={ground}
                        width={0.4}
                        height={0.4}
                        shape="rect"
                      />
                      <smtpad
                        portHints={["pin5"]}
                        pcbX={0}
                        pcbY={power}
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
                  pcbY={y + ground}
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
                    [ball]: label,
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
            )
          })}
          <trace
            from={`.TX${index} > .Y`}
            to={`.RX${index} > .A`}
            width={0.1}
            pcbPath={[`.TX${index} > .Y`, `.RX${index} > .A`]}
          />
        </React.Fragment>
      ))}
      <net name="GND" />
      {ddrCoupon && (
        <copperpour
          name="RXP"
          connectsTo="net.RXPOWER"
          layer="top"
          unbroken
          outline={[
            { x: 2, y: 2.3 },
            { x: 7, y: 2.3 },
            { x: 7, y: 5 },
            { x: 2, y: 5 },
          ]}
        />
      )}
      <net name="VCC" />
      {ddrCoupon && <net name="RXPOWER" />}
      <copperpour
        name="POWER"
        connectsTo="net.VCC"
        layer="top"
        unbroken
        outline={[
          { x: -7, y: 2.3 },
          { x: right, y: 2.3 },
          { x: right, y: 5 },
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
        name="TWO"
        bitRate={bitRate}
        duration={durationSeconds * MILLISECONDS_PER_SECOND}
      >
        <simulation.pcbdriverreceiverchannel
          name="DATA"
          driverRef=".TX0 > .Y"
          receiverRef=".RX0 > .A"
          pattern={dataPattern}
          seed={seed}
        />
        <simulation.pcbdriverreceiverchannel
          {...second}
          driverRef=".TX1 > .Y"
          receiverRef=".RX1 > .A"
        />
      </simulation.pcbtransientchannelsimulation>
    </board>
  )
}
