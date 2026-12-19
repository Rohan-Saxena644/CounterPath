import { handle, stable } from "../../../src/backend/service.ts";
import {
  sampleContext,
  sampleQuery,
  variants,
  type Variant,
} from "../../../fixtures/procurement/context.ts";
import type { Operations } from "./contract.ts";
import { requireThat } from "../../../src/core/model.ts";
import {
  versions,
  days,
  type VersionStore,
} from "../../../src/backend/versions.ts";
import type { Query } from "../../../src/backend/context.ts";
export const local = true;
const library: VersionStore = {
  async get(key) {
    const s = localStorage.getItem(key);
    if (!s) return null;
    const item = JSON.parse(s);
    if (item.created + days * 86400000 <= Date.now()) {
      localStorage.removeItem(key);
      return null;
    }
    return item;
  },
  async list(prefix, max) {
    const rows = [];
    for (const key of Object.keys(localStorage).filter((k) =>
      k.startsWith(prefix),
    )) {
      const value = await library.get(key);
      if (value) rows.push({ key, value });
      if (rows.length === max) break;
    }
    return rows;
  },
  async create(key, value) {
    requireThat(localStorage.getItem(key) === null);
    localStorage.setItem(key, JSON.stringify(value));
  },
  async delete(key) {
    localStorage.removeItem(key);
  },
};
async function load(input: Query) {
  requireThat(
    stable(input) === stable(sampleQuery),
    "Live sources require Forge",
  );
  return sampleContext(variant);
}
let variant: Variant = "review";
export function loadSample(value: string) {
  requireThat(variants.includes(value as Variant), "Unknown fixture");
  variant = value as Variant;
  return sampleContext(variant);
}
export function invoke<K extends keyof Operations>(
  name: K,
  payload: Parameters<Operations[K]>[0],
): Promise<Awaited<ReturnType<Operations[K]>>>;
export async function invoke(
  name: keyof Operations,
  payload: unknown,
): Promise<unknown> {
  if (name === "versions")
    return versions(payload, "local-example", library, load);
  return handle(
    name,
    payload,
    "local-example",
    {
      async get(k) {
        return JSON.parse(localStorage.getItem(k) ?? "null");
      },
      async set(k, v) {
        localStorage.setItem(k, JSON.stringify(v));
      },
      async delete(k) {
        localStorage.removeItem(k);
      },
    },
    load,
  );
}
