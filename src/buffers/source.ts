import { containsHtmlOpening } from "./contains-html-opening"
import { fail } from "./diagnostics"
import { failInvalidIbisSource } from "./fail-invalid-ibis-source"
import { hashLoadedIbisSource } from "./hash-loaded-ibis-source"
import { hostedIbisUrl } from "./hosted-ibis-url"
import { relativeFile } from "./relative-file"
import type {
  IbisSources,
  LoadedModelSource,
  ModelSourceRequest,
} from "./types"

/** ZIP archive headers begin with the ASCII characters P and K. */
const ZIP_SIGNATURE = [0x50, 0x4b]

/**
 * Validates the caller-supplied IBIS bytes for one model: checks the path, format and UTF-8 text,
 * then records the SHA-256 evidence. Nothing is ever downloaded from the declared URL.
 */
export function loadModelSource({
  model,
  sources,
}: {
  model: ModelSourceRequest
  sources: IbisSources
}): LoadedModelSource {
  const asset = model.ibis_model_asset
  // A hosted declaration keys supplied bytes by URL. It never becomes a filesystem path.
  const path = asset.project_relative_path
  if (!hostedIbisUrl(asset)) relativeFile(path)
  if (!sources || !Object.hasOwn(sources, path))
    fail("ibis_asset_missing", `Supply IBIS bytes for ${path} in ibisSources`)
  const source = sources[path]
  if (typeof source !== "string" && !(source instanceof Uint8Array))
    failInvalidIbisSource(path)
  let bytes: Uint8Array
  if (typeof source === "string") {
    bytes = new TextEncoder().encode(source)
  } else {
    bytes = source
  }
  if (ZIP_SIGNATURE.every((byte, index) => bytes[index] === byte)) {
    fail(
      "ibis_asset",
      "IBIS asset must be a plain .ibs file; extract ZIP archives explicitly",
    )
  }
  const text = new TextDecoder("utf-8", {
    fatal: true,
    ignoreBOM: true,
  }).decode(bytes)
  if (containsHtmlOpening(text))
    fail("ibis_asset", "IBIS asset contains HTML instead of model data")
  const id = model.pipelineId
  const sourceSha256 = hashLoadedIbisSource({ sources, path, bytes })
  const ibsFile = `inputs/ibis/${id}.ibs`
  return {
    text,
    bytes,
    evidence: {
      simulationIbisModelId: id,
      ibisModelAsset: asset,
      resolvedFrom: "provided",
      ibsFile,
      sourceSha256,
      rawSourceFile: ibsFile,
      rawSourceSha256: sourceSha256,
    },
  }
}
