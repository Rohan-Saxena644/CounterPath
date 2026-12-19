import { readFileSync, statSync } from "node:fs";
import { recheck } from "../src/backend/evidence.ts";
const file = process.argv[2];
try {
  if (!file || statSync(file).size > 1_000_000) throw Error();
  console.log(
    "Reproduced",
    await recheck(JSON.parse(readFileSync(file, "utf8"))),
  );
} catch {
  console.error(
    "Evidence missing, too large, invalid or inconsistent. Supply a Counterpath JSON export under 1 MB.",
  );
  process.exitCode = 1;
}
