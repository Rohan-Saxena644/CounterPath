// @vitest-environment jsdom
import { it, vi, expect } from "vitest";
import { webcrypto } from "node:crypto";
it("loads synthetic relationships, confirms a review and compares two amounts", async () => {
  vi.stubGlobal("crypto", webcrypto);
  document.body.innerHTML = '<div id="root"></div>';
  await import("../static/counterpath-ui/src/main.tsx");
  const has = async (s: string) =>
    vi.waitFor(() => expect(document.body.textContent).toContain(s));
  async function press(label: string) {
    const button = await vi.waitFor(() => {
      const b = Array.from(document.querySelectorAll("button")).find(
        (b) => b.textContent?.includes(label) && !b.disabled,
      );
      if (!b) throw Error("Button unavailable " + label);
      return b;
    });
    button.click();
  }
  await has("Stale authorization");
  await press("Context explorer");
  await press("Load sample");
  await has("Fixture · Teamwork Graph");
  await press("Require selected review");
  await has("Revised amount supplied by");
  await press("Run verification");
  await has("Missing security review");
  await has("16 states · 2 findings");
  await has("8 states · 1 finding");
  await press("Repair laboratory");
  await press("Check approval revision");
  await has("Violations remain");
  await press("Apply in sandbox");
  await has("Violations remain. Partial coverage.");
  await has("Missing security review");
  expect(document.querySelector(".metrics .green")).toBeNull();
  await press("Run original model");
  await has("16 states · 2 findings");
  await press("Repair laboratory");
  await press("Apply all safeguards");
  await press("Apply in sandbox");
  await has("Inconclusive");
  await has("Partial coverage. Review missing behavior.");
  expect(document.querySelector(".metrics .green")).toBeNull();
  await press("Context explorer");
  const picker = await vi.waitFor(() => {
    const field = document.querySelector<HTMLSelectElement>(
      '[aria-label="Fixture snapshot"]',
    );
    if (!field) throw Error("Open explorer");
    return field;
  });
  picker.value = "below";
  picker.dispatchEvent(new Event("change", { bubbles: true }));
  await has("Load the new selection");
  await press("Load sample");
  await press("Require selected review");
  await has("Revised amount supplied by");
  await press("Run verification");
  await has("16 states · 1 finding");
  await has("A $12,000 purchase");
  expect(document.body.textContent).not.toContain("Missing security review");
});
