import { test } from "bun:test"
import assert from "node:assert/strict"
import { IdealContacts } from "../../../src/simulation/ideal-contacts"

test("ideal contacts preserve connectivity without redundant voltage constraints", () => {
  const contacts = new IdealContacts()
  contacts.join({ from: "a", to: "b" })
  contacts.join({ from: "b", to: "c" })
  contacts.join({ from: "C", to: "A" })
  contacts.join({ from: "a", to: "a" })
  assert.deepEqual(contacts.lines, ["VCONTACT0 a b 0", "VCONTACT1 b c 0"])
})
