import { test } from "bun:test"
import assert from "node:assert/strict"
import { sha256 } from "../../../src/kernel"
import { receiverThreshold } from "../../../src/simulation"
import { ibisNumber } from "../../../src/simulation/waveform/ibis-number"
import { modelThreshold } from "../../../src/simulation/waveform/model-threshold"
import { thresholdModel } from "../../../src/simulation/waveform/threshold-model"

type RouteBuffer = Parameters<typeof receiverThreshold>[0]["models"][number]

test("modelThreshold skips Vinl/Vinh subparameters like Vinl_dc and Vinh+ to read Vinl and Vinh", () => {
  const section = [
    "RX_BUF",
    "Model_type Input",
    "Vinl_dc = 0.7V",
    "Vinl- = 0.65V",
    "Vinl = 0.8V",
    "Vinh+ = 2.15V",
    "Vinh_ac = 2.1V",
    "Vinh = 2.0V",
  ].join("\n")

  assert.equal(modelThreshold({ section, name: "Vinl" }), 0.8)
  assert.equal(modelThreshold({ section, name: "Vinh" }), 2.0)
})

test("thresholdModel ignores file preamble text before the first [Model] header", () => {
  const text = [
    "RX_BUF preamble line before any model header",
    "Vinl = 0.1V",
    "Vinh = 0.2V",
    "[Model] RX_BUF",
    "Model_type Input",
    "Vinl = 0.8V",
    "Vinh = 2.0V",
    "[End]",
  ].join("\n")

  const section = thresholdModel({ text, model: "RX_BUF" })
  assert.equal(modelThreshold({ section, name: "Vinl" }), 0.8)
  assert.equal(modelThreshold({ section, name: "Vinh" }), 2.0)

  const missingText = ["PREAMBLE_TOKEN", "Vinl = 0.1V", "[Model] OTHER"].join(
    "\n",
  )
  assert.equal(
    thresholdModel({ text: missingText, model: "PREAMBLE_TOKEN" }),
    undefined,
  )
})

test("ibisNumber parses trailing decimal exponents/units and rejects non-finite overflow", () => {
  assert.equal(ibisNumber("1.e-1"), 0.1)
  assert.equal(ibisNumber("800.mV"), 0.8)
  assert.equal(ibisNumber("1e999"), undefined)
})

test("receiverThreshold resolves Vinl/Vinh across preamble and Model Spec subparameters", () => {
  const text = [
    "RX_IN file header",
    "[Model] RX_IN",
    "Model_type Input",
    "[Model Spec]",
    "Vinl_dc 0.7V NA NA",
    "Vinh+ 2.1V NA NA",
    "Vinl = 800.mV",
    "Vinh = 2.e0V",
    "[End]",
  ].join("\n")

  const model = {
    name: "U",
    source: "",
    spicePinMapping: {},
    warnings: [],
    sourceEvidence: [],
    metadata: {
      sourceSha256: sha256(text),
      pins: [{ port: "rx", model: "RX_IN", modelType: "Input" }],
    },
  } as unknown as RouteBuffer

  assert.deepEqual(
    receiverThreshold({
      ibisSources: { "models/rx.ibs": text },
      models: [model],
      receivers: new Set(["rx"]),
    }),
    { low: 0.8, high: 2 },
  )
})
