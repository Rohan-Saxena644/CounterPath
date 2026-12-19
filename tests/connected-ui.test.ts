// @vitest-environment jsdom
// The Bridge transport is replaced for this test. No Atlassian site is involved.
import { webcrypto } from "node:crypto";
import { expect, it, vi } from "vitest";
import { execute, type Request } from "../src/backend/service.ts";
import { sampleContext, sampleQuery } from "../fixtures/procurement/context.ts";

const bridge = vi.hoisted(() => vi.fn());
vi.mock("@transport", () => ({
  local: false,
  invoke: bridge,
  loadSample: vi.fn(),
}));

it("validates source IDs, blocks an unavailable page and clears previous connected data after a failed refresh", async () => {
  vi.stubGlobal("crypto", webcrypto);
  document.body.innerHTML = '<div id="root"></div>';
  const snapshot = {
    ...(await sampleContext("review")),
    origin: "atlassian" as const,
  };
  const importData = vi
    .fn()
    .mockResolvedValueOnce({
      ...snapshot,
      policy: null,
      checks: { ...snapshot.checks, policy: "Access denied" },
    })
    .mockResolvedValueOnce(snapshot)
    .mockResolvedValueOnce({ failure: "Rate limited" });
  bridge.mockImplementation((name: string, request: Request) => {
    if (name === "verify")
      return execute(request, request.source ? snapshot : undefined);
    if (name === "context") return importData(request);
    throw Error("Unexpected request");
  });
  await import("../static/counterpath-ui/src/main.tsx");
  const has = (s: string, selector = "body") =>
    vi.waitFor(() =>
      expect(document.querySelector(selector)?.textContent).toContain(s),
    );
  const button = (s: string) =>
    Array.from(document.querySelectorAll("button")).find(
      (b) => b.textContent?.trim() === s,
    );
  async function press(s: string) {
    await vi.waitFor(() => expect(button(s)?.disabled).toBe(false));
    button(s)!.click();
  }
  const enter = (index: number, value: string) => {
    const field = document.querySelectorAll<HTMLInputElement>(
      ".source-fields input",
    )[index];
    Object.getOwnPropertyDescriptor(
      HTMLInputElement.prototype,
      "value",
    )!.set!.call(field, value);
    field.dispatchEvent(new Event("input", { bubbles: true }));
  };
  await has("Stale authorization");
  await press("Context explorer");
  await has("Connected context");
  enter(0, "invalid/key");
  await has("Enter a Jira key", "[role=alert]");
  expect(button("Import / refresh")?.disabled).toBe(true);
  expect(importData).not.toHaveBeenCalled();
  enter(0, " demo-1 ");
  enter(1, sampleQuery.page);
  enter(2, sampleQuery.amountField);
  await press("Import / refresh");
  await has("Check Confluence installation", ".source-checks");
  expect(importData).toHaveBeenCalledWith(sampleQuery);
  expect(button("Require selected review")?.disabled).toBe(true);
  expect(button("Model without review")?.disabled).toBe(true);
  await press("Import / refresh");
  await has("Procurement controls", ".policy-note");
  await has("Validators returned", "details");
  await press("Require selected review");
  await has("Revised amount supplied by");
  await press("Run verification");
  await has("Missing security review");
  await press("Context explorer");
  await press("Import / refresh");
  await has("Rate limited. Wait before refreshing.", "[role=alert]");
  expect(document.body.textContent).not.toContain("Procurement controls");
  expect(document.querySelector(".source-checks")).toBeNull();
  await press("Overview");
  await has("Recent runs");
  expect(document.body.textContent).not.toContain(sampleQuery.issue);
  expect(importData).toHaveBeenCalledTimes(3);
});
