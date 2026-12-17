import { expect, test } from "bun:test"
import { parseIbis } from "@tscircuit/ibis-to-spice"
import { editIbisText } from "../../site/workbench/model/ibis-text"

test("a workbench corner edit keeps the typical value where the corner column is NA", () => {
  const source = `[IBIS Ver] 4.2
[Model] OUT
Model_type Output
C_comp 1.2p NA NA
[Voltage Range] 1.5 1.425 1.575
[Pulldown]
-1.5 -.03 NA NA
0 0 NA NA
3 .06 NA NA
[Ramp]
dV/dt_r .45/.24n NA NA
dV/dt_f .45/.24n NA NA
[End]
`
  const edited = parseIbis(
    editIbisText({ source, edit: { name: "OUT", corner: "minimum" } }),
  ).getBuffer("OUT")
  expect(edited.capacitance[0]).toBe(1.2e-12)
  expect(edited.voltage?.[0]).toBe(1.425)
  expect(edited.ramp?.rising[0]).toEqual({
    voltage: 0.45,
    timeSeconds: 0.24e-9,
  })
})
