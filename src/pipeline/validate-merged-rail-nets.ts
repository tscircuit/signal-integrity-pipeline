import { type ConnectivityMap, sourceNetMembers } from "../board"
import { fail } from "./diagnostics"
import type { MappedPackageRail } from "./ibis-package-bindings-shared"

/** Reject mapped rail pins that would join distinct board nets at one package branch. */
export function validateMergedRailNets({
  connectivity,
  sourcePortIdByPackagePinName,
  mergedPins,
  componentName,
}: {
  connectivity: ConnectivityMap
  sourcePortIdByPackagePinName: Readonly<Record<string, string>>
  mergedPins: Readonly<Record<string, string>>
  componentName: string
}): void {
  const railsByMatrixPinName = new Map<string, MappedPackageRail>()
  for (const [packagePinName, matrixPinName] of Object.entries(mergedPins)) {
    let rail = railsByMatrixPinName.get(matrixPinName)
    if (rail === undefined) {
      let firstMappedPinName = matrixPinName
      if (sourcePortIdByPackagePinName[matrixPinName] === undefined)
        firstMappedPinName = packagePinName
      rail = {
        packagePinName: firstMappedPinName,
        netMembers: sourceNetMembers({
          connectivity,
          memberId: sourcePortIdByPackagePinName[firstMappedPinName],
        }),
      }
      railsByMatrixPinName.set(matrixPinName, rail)
    }
    if (!rail.netMembers.has(sourcePortIdByPackagePinName[packagePinName]))
      fail(
        "supply_short",
        `${componentName}: merged package pins ${packagePinName} and ${rail.packagePinName} require the same board net`,
        {
          subjects: [
            {
              kind: "record",
              id: sourcePortIdByPackagePinName[packagePinName],
            },
            {
              kind: "record",
              id: sourcePortIdByPackagePinName[rail.packagePinName],
            },
          ],
        },
      )
  }
}
