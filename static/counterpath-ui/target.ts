import { resolve } from "node:path";

// Reject a mismatched output before Vite can clear the destination.
export function checkOutput(root: string, directory: string, hosted: boolean) {
  const target = hosted ? "dist" : "preview";
  if (resolve(root, directory) !== resolve(root, target))
    throw Error("This build must target " + target);
}

export function checkTransport(ids: Iterable<string>, hosted: boolean) {
  const files = Array.from(ids, (id) => id.replaceAll("\\", "/").split("?")[0]);
  const has = (suffix: string) =>
    files.some((id) => id.endsWith("/counterpath-ui/src/" + suffix + ".ts"));
  const bridge = files.some((id) => id.includes("/@forge/bridge/"));
  const sample = files.some((id) => id.includes("/fixtures/"));
  if (
    hosted
      ? !has("forge") || !bridge || has("local") || sample
      : !has("local") || bridge || has("forge")
  )
    throw Error("Unexpected Counterpath transport or fixtures in build");
}
