import type { Artifact, ArtifactScope, Produced } from "../kernel"
import { assertConverter } from "./assert-converter"
import { fail } from "./diagnostics"
import { hostedIbisUrl } from "./hosted-ibis-url"
import { loadModelSource } from "./source"
import type {
  BufferModeling,
  IbisSources,
  LoadedModelSource,
  ModelSourceRequest,
  ValidatedIbisSources,
} from "./types"

/** SHA-256 hashes are written as 64 hexadecimal digits. */
const SHA256_HEX_LENGTH = 64

const HEX_DIGITS = "0123456789abcdefABCDEF"

/**
 * Validate modeling.ibisModelAssetSha256 and load every used model before any solver work, in
 * declaration order. Write the resolved inputs and source evidence under the artifact scope.
 */
export function validateIbisSources({
  models,
  ibisSources,
  modeling = {},
  scope,
}: {
  models: readonly ModelSourceRequest[]
  ibisSources: IbisSources
  modeling?: BufferModeling
  scope: ArtifactScope
}): Produced<ValidatedIbisSources> {
  assertConverter()
  const expectedHashes: unknown = modeling.ibisModelAssetSha256
  const isHashMap =
    expectedHashes !== null &&
    typeof expectedHashes === "object" &&
    !Array.isArray(expectedHashes)
  if (expectedHashes !== undefined && !isHashMap) {
    fail(
      "vendor_hash",
      "modeling.ibisModelAssetSha256 must map IBIS asset paths or HTTPS URLs to SHA-256 hashes",
    )
  }
  const hashes = expectedHashes as Record<string, unknown> | undefined
  const loaded: LoadedModelSource[] = []
  for (const model of models) {
    const path = model.ibis_model_asset.project_relative_path
    let expected: string | undefined
    if (hashes !== undefined) {
      const pinned = hashes[path]
      const isSha256 =
        typeof pinned === "string" &&
        pinned.length === SHA256_HEX_LENGTH &&
        Array.from(pinned).every((char) => HEX_DIGITS.includes(char))
      if (!isSha256) {
        // Validate before including the source key in a diagnostic.
        hostedIbisUrl(model.ibis_model_asset)
        const requirement =
          "requires an expected 64-digit SHA-256 hash for each used IBIS asset"
        fail(
          "vendor_hash",
          `${path}: modeling.ibisModelAssetSha256 ${requirement}`,
        )
      }
      expected = pinned
    }
    const source = loadModelSource({ model, sources: ibisSources })
    if (
      expected !== undefined &&
      source.evidence.sourceSha256 !== expected.toLowerCase()
    )
      fail(
        "vendor_hash",
        `${path}: IBIS asset bytes differ from modeling.ibisModelAssetSha256`,
      )
    loaded.push(source)
  }
  const artifacts: Artifact[] = loaded.map((source) =>
    scope.text(source.evidence.ibsFile, source.text),
  )
  artifacts.push(
    scope.json(
      "vendor-sources.json",
      loaded.map((source) => source.evidence),
    ),
  )
  const validated: ValidatedIbisSources = {
    models: models.map((model) => ({ pipelineId: model.pipelineId })),
    sources: loaded,
  }
  return { value: validated, artifacts }
}
