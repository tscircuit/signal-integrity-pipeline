import type { DomainName } from "../modules.generated"
import type { ArtifactScope } from "./artifact-scope"
import { jsonBody } from "./json-body"
import { scopePath } from "./scope-path"

/** Builds the scope object; every artifact it creates is stamped with `owner` and has its path validated. */
export function scope({
  owner,
  prefix,
}: {
  owner: DomainName
  prefix: string
}): ArtifactScope {
  return {
    owner,
    prefix,
    child: (...segments) =>
      scope({ owner, prefix: [prefix, ...segments].filter(Boolean).join("/") }),
    handTo: (next) => scope({ owner: next, prefix }),
    json: (name, value) => ({
      owner,
      path: scopePath({ prefix, name }),
      body: jsonBody(value),
    }),
    text: (name, body) => ({ owner, path: scopePath({ prefix, name }), body }),
  }
}
