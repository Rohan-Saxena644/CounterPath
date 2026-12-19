// Run only the trusted production-mode assets built in this repository.
// Simulate the host's bridge boundary, never use real credentials or tenant data.
import { strict as assert } from "node:assert";
import { readFileSync } from "node:fs";
import { webcrypto } from "node:crypto";
import { join } from "node:path";
import { setTimeout as wait } from "node:timers/promises";
import { SourceTextModule } from "node:vm";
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
    assert.match(document.body.textContent, /Working…/);
    release();
    await until(
      () => document.body.textContent.includes("Stale authorization"),
      "Missing procurement result after resolver call",
    );
    console.log(
      "Forge build in jsdom passed · shell mounted before response and compiled resolver returned stale authorization via simulated bridge",
    );
  } finally {
    release();
    window.close();
  }
}
