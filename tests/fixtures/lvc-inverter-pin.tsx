import { simulation } from "@tscircuit/core"
import type { LayerRef } from "circuit-json"
import type React from "react"

/** Where one LVC1G04 sits and which of its pins and IBIS models the channel uses. */
export interface LvcPart {
  name: string
  x: number
  y: number
  pin: string
  label: string
  model: string
}

/** One LVC1G04 pin on the DATA net with its supply pads, supply vias and IBIS mapping. */
export function LvcInverterPin({
  part,
  viaLayers,
}: {
  part: LvcPart
  viaLayers: readonly LayerRef[]
}): React.JSX.Element {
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
        layers={[...viaLayers]}
        holeDiameter={0.15}
        outerDiameter={0.3}
        connectsTo={`.${name} > .GND`}
      />
      <via
        name={`P_${name}`}
        pcbX={x}
        pcbY={y + 2}
        layers={[...viaLayers]}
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
