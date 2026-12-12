import { crc32 } from "node:zlib"
import { type Entry, fromBufferPromise } from "yauzl"
import { MAX_IBIS_BYTES, readLimited } from "./read-limited"

/** Limit archive metadata work even for tiny entries. */
const MAX_ENTRIES = 512

/** Keep plain bytes intact or read the only model from a vendor archive in memory. */
export async function extractIbis(bytes: Buffer): Promise<Buffer> {
  if (!bytes.subarray(0, 2).equals(Buffer.from("PK"))) return bytes
  // TI scem216c appends one 0xff after the 22-byte, comment-free ZIP footer.
  const footer = bytes.subarray(-23)
  const padded =
    footer.length === 23 &&
    footer.readUInt32LE(0) === 0x06054b50 &&
    footer.readUInt16LE(20) === 0 &&
    footer[22] === 0xff
  let archive = bytes
  if (padded) archive = bytes.subarray(0, -1)
  const zip = await fromBufferPromise(archive, {
    strictFileNames: true,
  })
  try {
    if (zip.entryCount > MAX_ENTRIES)
      throw new Error("Too many IBIS ZIP entries")
    let model: Entry | undefined
    for await (const entry of zip.eachEntry()) {
      if (!entry.fileName.toLowerCase().endsWith(".ibs")) continue
      if (model) throw new Error("Multiple .ibs files in ZIP. Supply one model")
      model = entry
    }
    if (!model) throw new Error("No .ibs file in ZIP")
    if (model.uncompressedSize > MAX_IBIS_BYTES)
      throw new Error("IBIS model exceeds 16 MiB")
    const data = await readLimited(await zip.openReadStreamPromise(model))
    if (crc32(data) !== model.crc32)
      throw new Error("Invalid IBIS ZIP checksum")
    return data
  } finally {
    zip.close()
  }
}
