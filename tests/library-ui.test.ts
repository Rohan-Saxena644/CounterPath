// @vitest-environment jsdom
import { webcrypto } from "node:crypto";
import { vi, it, expect } from "vitest";
it("saves and compares the original and a promoted repair, then tests blocked progress", async () => {
  vi.stubGlobal("crypto", webcrypto);
  document.body.innerHTML = '<div id="root"></div>';
  vi.stubGlobal(
    "localStorage",
    (globalThis as typeof globalThis & { jsdom: { window: Window } }).jsdom
      .window.localStorage,
  );
  localStorage.clear();
  await import("../static/counterpath-ui/src/main.tsx");
  const has = (text: string, selector = "body") =>
    vi.waitFor(() =>
      expect(document.querySelector(selector)?.textContent).toContain(text),
    );
  const press = async (name: string, selector = "body") => {
    const b = await vi.waitFor(() => {
      const match = Array.from(
        document.querySelectorAll<HTMLButtonElement>(selector + " button"),
      ).find((el) => el.textContent?.trim() === name && !el.disabled);
      if (!match) throw Error("Unavailable button " + name);
      return match;
    });
    b.click();
  };
  await has("Stale authorization");
  await press("Evidence center");
  await press("Save version");
  await has("1 of 8 versions");
  await press("Repair laboratory");
  await has("Check approval revision");
  await press("Apply in sandbox");
  await has("All invariants hold and valid completion is reachable.");
  await has("Verified within model", ".metrics");
  await has("Valid completion", "div.notice.good h3");
  await press("Evidence center");
  await press("Save version");
  await has("2 of 8 versions");
  await press("Compare", ".library-entry + .library-entry");
  await has("Action · Issue", ".comparison");
  await has("CurrentApproval", ".comparison");
  await has("VERIFIED_WITHIN_MODEL", ".comparison");
  await press("Open and rerun", ".library-entry + .library-entry");
  await has("Stale authorization");
  await press("Test repairs");
  const block = await vi.waitFor(() => {
    const item = Array.from(
      document.querySelectorAll<HTMLButtonElement>(".candidate"),
    ).find((b) => b.textContent?.includes("Disable issuance"));
    if (!item) throw Error();
    return item;
  });
  block.click();
  await has("No valid completion", ".cards");
  await press("Apply in sandbox");
  await has("Progress blocked.");
  await has("No progress possible");
  await press("Run original model");
  await has("Stale authorization");
  await press("Evidence center");
  await has("2 of 8 versions");
  document
    .querySelector<HTMLButtonElement>('[aria-label^="Delete version"]')!
    .click();
  await press("Confirm delete");
  await has("1 of 8 versions");
  expect(localStorage.length).toBe(1);
}, 10000);
