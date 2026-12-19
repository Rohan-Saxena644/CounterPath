import { writeFileSync } from "node:fs";
import { example, execute } from "../src/backend/service.ts";
import { report } from "../src/backend/evidence.ts";
for (const scenario of ["procurement", "onboarding"] as const) {
  const run = await execute({ ...example, scenario });
  writeFileSync(
    "fixtures/" + scenario + "/evidence.json",
    JSON.stringify(run, null, 2) + "\n",
  );
  writeFileSync("fixtures/" + scenario + "/report.txt", report(run) + "\n");
}
const fixed = await execute({ ...example, repair: "Check approval revision" });
writeFileSync(
  "fixtures/procurement/repaired-evidence.json",
  JSON.stringify(fixed, null, 2) + "\n",
);
writeFileSync("fixtures/procurement/repaired-report.txt", report(fixed) + "\n");
