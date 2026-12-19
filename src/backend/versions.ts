import { requireThat, shape } from "#core/model";
import { version } from "#core/search";
import {
  execute,
  fingerprint,
  stable,
  validateRequest,
  type Request,
  type Run,
} from "#backend/service";
import type { Context, Query } from "#backend/context";

// Keep fixed-size metadata and a reproducible recipe, never a search graph or page body.
export const limit = 8;
export const days = 30;
const lifetime = days * 86400000;
const hex = (x: unknown): x is string =>
  typeof x === "string" && /^[0-9a-f]{64}$/.test(x);
function summary(run: Run) {
  const r = run.result;
  return {
    classification: r.classification,
    states: r.states,
    findings: r.findings.map((w) => w.id),
    deadlocks: r.deadlocks,
    completion: !!r.completion,
    exhaustive: r.exhaustive,
  };
}
type Entry = {
  schema: 1;
  owner: string;
  engine: string;
  request: Request;
  digest: string;
  summary: ReturnType<typeof summary>;
  created: number;
};
export type VersionInfo = {
  id: string;
  created: number;
  origin: "example" | "fixture" | "atlassian";
  // Never send cached context information in a list response.
  example?: {
    scenario: Request["scenario"];
    repair?: string;
    summary: Entry["summary"];
  };
};
export interface VersionStore {
  get: (key: string) => Promise<unknown>;
  list: (
    prefix: string,
    limit: number,
  ) => Promise<{ key: string; value: unknown }[]>;
  create: (key: string, value: Entry) => Promise<unknown>;
  delete: (key: string) => Promise<unknown>;
}
export type VersionCommand =
  | { op: "list" }
  | { op: "save"; request: Request; digest: string }
  | { op: "open" | "delete"; id: string };

async function identifier(entry: Entry) {
  const { owner, schema, engine, request, digest, summary } = entry;
  return fingerprint({ owner, schema, engine, request, digest, summary });
}
async function checked(raw: unknown, owner: string, id: string) {
  shape(raw, "owner schema engine request digest summary created");
  const e = raw as Entry;
  requireThat(
    e.schema === 1 &&
      e.owner === owner &&
      hex(e.digest) &&
      typeof e.engine === "string" &&
      Number.isSafeInteger(e.created) &&
      e.created >= 0,
  );
  validateRequest(e.request);
  requireThat((await identifier(e)) === id, "Invalid saved version");
  return e;
}
function describe(e: Entry, id: string): VersionInfo {
  if (e.request.source)
    return { id, created: e.created, origin: e.request.source.origin };
  const { scenario, repair } = e.request;
  return {
    id,
    created: e.created,
    origin: "example",
    example: { scenario, ...(repair ? { repair } : {}), summary: e.summary },
  };
}

export async function versions(
  raw: unknown,
  user: string | undefined,
  store: VersionStore,
  load: (input: Query) => Promise<Context>,
  now = Date.now(),
) {
  requireThat(typeof user === "string" && user.length > 0, "Sign in required");
  shape(raw, "op", "request digest id");
  const owner = await fingerprint(user);
  const prefix = "counterpath-v1-" + owner + "-";
  const active = (e: Entry) =>
    e.created <= now + 60000 && now < e.created + lifetime;
  async function list() {
    const rows = await store.list(prefix, limit);
    const entries: VersionInfo[] = [];
    for (const row of rows) {
      requireThat(row.key.startsWith(prefix));
      const id = row.key.slice(prefix.length);
      requireThat(hex(id));
      const e = await checked(row.value, owner, id);
      if (active(e)) entries.push(describe(e, id));
    }
    return entries.sort(
      (a, b) => b.created - a.created || a.id.localeCompare(b.id),
    );
  }
  async function rerun(req: Request) {
    return execute(req, req.source ? await load(req.source.input) : undefined);
  }
  switch (raw.op) {
    case "list":
      shape(raw, "op");
      return list();
    case "save": {
      shape(raw, "op request digest");
      validateRequest(raw.request);
      requireThat(hex(raw.digest));
      const run = await rerun(raw.request);
      requireThat(raw.digest === run.digest, "Model has changed");
      const entry: Entry = {
        schema: 1,
        owner,
        engine: version,
        request: run.request,
        digest: run.digest,
        summary: summary(run),
        created: now,
      };
      requireThat(
        new TextEncoder().encode(stable(entry)).byteLength <= 8192,
        "Version too large",
      );
      const id = await identifier(entry);
      const key = prefix + id;
      const existing = async () => {
        const stored = await store.get(key);
        if (stored == null) return null;
        const saved = await checked(stored, owner, id);
        requireThat(active(saved), "Expired version");
        return describe(saved, id);
      };
      const duplicate = await existing();
      if (duplicate) return duplicate;
      if ((await list()).length >= limit) return { full: true as const };
      try {
        await store.create(key, entry);
      } catch (error) {
        // A racing save or a retried response may have committed the same version.
        const prior = await existing();
        if (prior) return prior;
        throw error;
      }
      return describe(entry, id);
    }
    case "delete":
    case "open": {
      shape(raw, "op id");
      requireThat(hex(raw.id));
      const key = prefix + raw.id;
      if (raw.op === "delete") {
        // A revoked reference must still be deletable without reading it.
        await store.delete(key);
        return true;
      }
      const e = await checked(await store.get(key), owner, raw.id);
      requireThat(active(e) && e.engine === version, "Version unavailable");
      const run = await rerun(e.request);
      requireThat(
        run.digest === e.digest && stable(summary(run)) === stable(e.summary),
        "Version cannot be reproduced",
      );
      return run;
    }
    default:
      throw Error("Unsupported version operation");
  }
}
