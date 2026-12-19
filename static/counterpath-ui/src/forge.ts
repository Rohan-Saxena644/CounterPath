import { makeInvoke } from "@forge/bridge";
import type { Operations } from "./contract.ts";

export const local = false;
export const invoke = makeInvoke<Operations>();
export function loadSample(_variant: string): never {
  throw Error("Samples are available only in the standalone preview");
}
