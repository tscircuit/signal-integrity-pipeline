import type { sourceNetMembers } from "../board"

/** First mapped pin and board net for one package matrix pin. */
interface MappedPackageRail {
  packagePinName: string
  netMembers: ReturnType<typeof sourceNetMembers>
}

export type { MappedPackageRail }
