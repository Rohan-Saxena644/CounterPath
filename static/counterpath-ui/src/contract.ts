import type { ImportResult, Query } from "../../../src/backend/context.ts";
import type { Request, Run } from "../../../src/backend/service.ts";
import type {
  VersionCommand,
  versions,
} from "../../../src/backend/versions.ts";

// Only actual resolver operations cross Bridge. Sample data stays in local.ts.
type Empty = Record<string, never>;
export type Operations = {
  context: (input: Query) => ImportResult;
  verify: (input: Request) => Run;
  versions: (input: VersionCommand) => ReturnType<typeof versions>;
  save: (input: Request) => boolean;
  restore: (input: Empty) => Request | null;
  delete: (input: Empty) => boolean;
};
