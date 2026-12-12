import {
  causalLossPoles,
  crossoverPoles,
  skinCrossover,
} from "../../extraction"

/** Vacuum permeability in H/m for nonmagnetic plating. */
const PERMEABILITY = 4e-7 * Math.PI

/** Add the outer-wall skin impedance in series with barrel DC resistance, using passive R || L stages. */
export function barrelSkin({
  tag,
  height,
  diameter,
  conductivity,
  resistance,
}: {
  tag: string
  height: number
  diameter: number
  conductivity: number
  resistance: number
}): string[] {
  const skinResistance =
    (height / (Math.PI * diameter)) *
    Math.sqrt((Math.PI * PERMEABILITY) / conductivity)
  const shift = skinCrossover({ dcResistance: resistance, skinResistance })
  const poles = crossoverPoles({ poles: causalLossPoles(), shift })
  let start = `${tag}r`
  return poles.flatMap(({ rate, skin }, i) => {
    let end = `${tag}skin${i}`
    if (i === poles.length - 1) end = `${tag}end`
    const branch = `${tag}skin${i} ${start} ${end}`
    start = end
    return [
      `R${branch} ${skinResistance * skin}`,
      `L${branch} ${(skinResistance * skin) / rate}`,
    ]
  })
}
