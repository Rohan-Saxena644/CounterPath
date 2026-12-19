export const sdk = [
  "@forge/api",
  "@forge/resolver",
  "@forge/kvs",
  "@forge/bridge",
];

// The CLI currently accepts these two LTS lines. Setup follows the project's .nvmrc.
export function supportedNode(release: string) {
  if (!/^\d+\.\d+\.\d+$/.test(release)) return false;
  const [major, minor, patch] = release.split(".").map(Number);
  return (
    (major === 24 && (minor > 22 || (minor === 22 && patch >= 1))) ||
    (major === 22 && (minor > 23 || (minor === 23 && patch >= 4)))
  );
}

export function preparation(
  dependencies: Record<string, string>,
  cli: boolean,
) {
  // npm install also restores the lockfile's existing dependencies on a fresh clone.
  const missing = sdk.filter((name) => !dependencies[name]);
  return [
    missing.length ? ["install", "--save-exact", ...missing] : ["install"],
    ...(cli ? [] : [["install", "-g", "@forge/cli"]]),
    ["run", "build:forge"],
    ["run", "verify:local"],
  ];
}
