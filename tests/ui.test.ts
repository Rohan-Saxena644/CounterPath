// @vitest-environment jsdom
import { webcrypto } from "node:crypto";
import { it, expect, vi } from "vitest";
it("renders a generated trace and steps through actual state changes", async () => {
  vi.stubGlobal("crypto", webcrypto);
  document.body.innerHTML = '<div id="root"></div>';
  await import("../static/counterpath-ui/src/main.tsx");
  const has = (s: string) => expect(document.body.textContent).toContain(s);
  await vi.waitFor(() => has("Stale authorization"));
  const click = (selector: string) =>
    document.querySelector<HTMLButtonElement>(selector)!.click();
  click("[title=Reset]");
  await vi.waitFor(() => has("Initial state"));
  click("[title=Next]");
  await vi.waitFor(() => has("Guard passed"));
  click("[title=Next]");
  await vi.waitFor(() => has("Step 2 / 3"));
  expect(document.querySelector(".changed")!.textContent).toContain("$24,000");
  click(".notice button");
  await vi.waitFor(() => has("Safe with progress"));
  Array.from(document.querySelectorAll("button"))
    .find((b) => b.textContent?.includes("Disable issuance"))!
    .click();
  await vi.waitFor(() => has("No valid completion"));
  const press = (name: string) =>
    Array.from(document.querySelectorAll("button"))
      .find((b) => b.textContent?.includes(name))!
      .click();
  press("Replay candidate");
  await vi.waitFor(() => has("No progress possible"));
  press("Back to comparison");
  await vi.waitFor(() => has("Candidate repairs"));
  press("Check approval revision");
  await vi.waitFor(() => has("Safe with progress"));
  press("Replay candidate");
  await vi.waitFor(() => has("A policy-preserving path"));
  const picker = document.querySelector<HTMLSelectElement>(
    '[aria-label="Process"]',
  )!;
  picker.value = "onboarding";
  picker.dispatchEvent(new Event("change", { bubbles: true }));
  await vi.waitFor(() => has("Static cycle"));
  press("Run verification");
  await vi.waitFor(() => has("Premature closure"));
  const failure = document.querySelector<HTMLSelectElement>(
    '[aria-label="Select finding"]',
  )!;
  failure.value = "1";
  failure.dispatchEvent(new Event("change", { bubbles: true }));
  await vi.waitFor(() => has("No progress possible"));
});
