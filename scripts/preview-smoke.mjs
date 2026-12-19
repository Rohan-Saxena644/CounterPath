// Exercise the trusted bundle produced by npm run build. jsdom does not run module
// scripts, so execute this self-contained bundle as a classic script after #root.
import { strict as assert } from "node:assert";
import { readFileSync } from "node:fs";
import { webcrypto } from "node:crypto";
import { setTimeout as wait } from "node:timers/promises";
import { JSDOM } from "jsdom";

const html = readFileSync(
  "static/counterpath-ui/preview/Counterpath.html",
  "utf8",
);
const bundle = html.match(/<script type="module">([\s\S]*?)<\/script>/);
assert(bundle, "Missing inline preview bundle");
const documentText = html
  .replace(bundle[0], "")
  .replace("</body>", () => "<script>" + bundle[1] + "</script></body>");
function boot(entries = []) {
  return new JSDOM(documentText, {
    url: "https://preview.local",
    runScripts: "dangerously",
    beforeParse(window) {
      Object.defineProperty(window, "crypto", { value: webcrypto });
      window.TextEncoder = TextEncoder;
      for (const [k, v] of entries) window.localStorage.setItem(k, v);
    },
  }).window;
}
let page = boot();
async function until(description, find) {
  for (let i = 0; i < 200; i++) {
    const found = find();
    if (found) return found;
    await wait(20);
  }
  throw Error("Missing " + description);
}
async function press(label, scope = "#root") {
  const button = await until(label, () =>
    [...page.document.querySelectorAll(scope + " button")].find(
      (b) => !b.disabled && b.textContent.trim() === label,
    ),
  );
  button.click();
}
// The inline script in body contains the same labels before React mounts.
const contains = (text, selector = "#root") =>
  until(text, () =>
    page.document.querySelector(selector)?.textContent.includes(text),
  );

try {
  await contains("Stale authorization");
  await press("Evidence center");
  await press("Save version");
  await contains("1 of 8 versions");
  await press("Repair laboratory");
  await press("Apply in sandbox");
  await contains("Verified within model", ".metrics");
  await press("Evidence center");
  await press("Save version");
  await contains("2 of 8 versions");
  const entries = Object.entries(page.localStorage);
  assert.equal(entries.length, 2);
  page.close();
  page = boot(entries);
  await contains("Stale authorization");
  await press("Evidence center");
  await contains("2 of 8 versions");
  await press("Compare", ".library-entry");
  await contains("Action · Issue", ".comparison");
  await contains("VERIFIED_WITHIN_MODEL", ".comparison");
  await press("Open and rerun", ".library-entry");
  await contains("Verified within model", ".metrics");
  console.log(
    "Built preview in jsdom passed · saved two versions, reloaded, compared and reran the repair",
  );
} finally {
  page.close();
}
