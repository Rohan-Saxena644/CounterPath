// Run only the trusted production-mode assets built in this repository.
// Simulate the host's bridge boundary, never use real credentials or tenant data.
import { strict as assert } from "node:assert";
import { readFileSync } from "node:fs";
import { resolveObjectURL } from "node:buffer";
import { webcrypto } from "node:crypto";
import { join } from "node:path";
import { setTimeout as wait } from "node:timers/promises";
import { SourceTextModule } from "node:vm";
import { recheck } from "../src/backend/evidence.ts";
import { JSDOM } from "jsdom";

export async function checkForgeUi(directory, handler) {
  const read = (name) => readFileSync(join(directory, name), "utf8");
  const dom = new JSDOM(read("index.html"), {
    url: "https://assets.example.invalid/workbench/index.html",
    runScripts: "outside-only",
  });
  const { window } = dom;
  const { document } = window;
  let call;
  let release;
  const gate = new Promise((resolve) => {
    release = resolve;
  });
  try {
    const script = document.querySelector('script[type="module"][src]');
    const style = document.querySelector('link[rel="stylesheet"]');
    for (const [el, attr] of [
      [script, "src"],
      [style, "href"],
    ]) {
      const file = el?.getAttribute(attr);
      assert.match(
        file,
        /^\.\/assets\/[\w.-]+$/,
        "Expected relative Custom UI asset",
      );
      assert.ok(read(file).length);
    }
    Object.defineProperty(window, "crypto", { value: webcrypto });
    window.TextEncoder = TextEncoder;
    window.__bridge = {
      async callBridge(method, options) {
        call = { method, functionKey: options?.functionKey };
        if (
          method !== "invoke" ||
          options?.functionKey !== "verify" ||
          options.payload?.source
        )
          throw Error("Unexpected bridge request");
        await gate;
        const request = JSON.parse(JSON.stringify(options));
        const result = await handler(
          { call: request, context: {} },
          { principal: { accountId: "offline-example" } },
        );
        return window.JSON.parse(JSON.stringify(result));
      },
    };
    const entry = new SourceTextModule(read(script.getAttribute("src")), {
      context: dom.getInternalVMContext(),
      identifier: script.src,
      initializeImportMeta(meta) {
        meta.url = script.src;
      },
    });
    await entry.link(() => {
      throw Error("Unexpected static module import");
    });
    await entry.evaluate();
    async function until(test, message) {
      for (let i = 0; i < 150; i++) {
        if (test()) return;
        await wait(20);
      }
      throw Error(message);
    }
    await until(() => call, "Custom UI did not contact the bridge");
    assert.deepEqual(call, { method: "invoke", functionKey: "verify" });
    assert.match(document.body.textContent, /Forge workspace/);
    // React can commit the pending state after the first bridge request begins.
    // Hold the response until the user-visible loading state has actually painted.
    await until(
      () => document.body.textContent.includes("Working…"),
      "No pending state while the bridge was waiting",
    );
    release();
    await until(
      () => document.body.textContent.includes("Stale authorization"),
      "Missing procurement result after resolver call",
    );
    const shows = (text) =>
      until(() => document.body.textContent.includes(text), "Missing " + text);
    async function press(text) {
      const button = () =>
        [...document.querySelectorAll("button")].find(
          (el) =>
            !el.disabled &&
            (el.title === text || el.textContent.includes(text)),
        );
      await until(button, "Missing button " + text);
      button().click();
    }
    function select(label, value) {
      const field = document.querySelector('[aria-label="' + label + '"]');
      assert.ok(field && !field.disabled, "Unavailable picker " + label);
      field.value = value;
      field.dispatchEvent(new window.Event("change", { bubbles: true }));
    }

    // Intercept the download only. Recheck the exact bytes the app hands to the browser.
    const downloads = [];
    window.Blob = Blob;
    window.URL.createObjectURL = URL.createObjectURL;
    window.URL.revokeObjectURL = URL.revokeObjectURL;
    window.HTMLAnchorElement.prototype.click = function () {
      assert.equal(this.download, "counterpath.json");
      downloads.push(resolveObjectURL(this.href));
    };
    async function exported(classification) {
      await press("Export evidence");
      await until(() => downloads.length, "Expected JSON export");
      const run = JSON.parse(await downloads.shift().text());
      assert.equal(await recheck(run), classification);
      return run.result;
    }

    const baseline = await exported("VIOLATION_FOUND");
    assert.equal(baseline.states, 8);
    await press("Reset");
    await shows("Initial state");
    for (let step = 1; step <= 3; step++) {
      await press("Next");
      await shows("Step " + step + " / 3");
    }
    await press("Test repairs");
    await press("Disable issuance");
    await shows("No valid completion");
    await press("Apply in sandbox");
    await shows("Progress blocked.");
    await shows("No progress possible");
    const blocked = await exported("VERIFIED_WITHIN_MODEL");
    assert.ok(!blocked.completion && blocked.deadlocks > 0);
    await press("Run original model");
    await shows("Stale authorization");
    await press("Test repairs");
    await press("Check approval revision");
    await shows("Safe with progress");
    await press("Apply in sandbox");
    await shows("All invariants hold and valid completion is reachable.");
    const repaired = await exported("VERIFIED_WITHIN_MODEL");
    assert.equal(repaired.states, 7);
    assert.ok(repaired.completion && repaired.deadlocks === 0);

    select("Process", "onboarding");
    await shows("Static cycle");
    await press("Run verification");
    await shows("Premature closure");
    select("Select finding", "1");
    await shows("No progress possible");
    assert.ok((await exported("VIOLATION_FOUND")).deadlocks > 0);
    console.log(
      "Forge build in jsdom passed · simulated bridge, procurement replay, blocked and viable repairs, onboarding deadlock and four JSON rechecks",
    );
  } finally {
    release();
    window.close();
  }
}
