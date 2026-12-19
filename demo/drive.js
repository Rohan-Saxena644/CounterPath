// Loaded only in a temporary copy of the real single-file preview.
// Keep Firefox's load-based screenshot pending until React finishes the requested steps.
let settled = false;
function waitForCapture() {
  if (settled) return;
  const delay = document.createElement("script");
  delay.src = "hold.js";
  delay.onload = () => {
    delay.remove();
    waitForCapture();
  };
  document.head.append(delay);
}
waitForCapture();

async function recordFrame(shot) {
  const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
  const root = document.querySelector("#root");
  const all = (sel) => [...root.querySelectorAll(sel)];
  const until = async (check, label) => {
    for (let i = 0; i < 140; i++) {
      const result = check();
      if (result) return result;
      await sleep(20);
    }
    throw Error("Missing " + label);
  };
  const has = (text) => until(() => root.innerText.includes(text), text);
  const click = async (text, sel = "button") => {
    const target = await until(
      () =>
        all(sel).find(
          (el) =>
            !el.disabled && (el.innerText.includes(text) || el.title === text),
        ),
      text,
    );
    target.click();
    await sleep(55);
  };
  function choose(name, value) {
    const input = root.querySelector('[aria-label="' + name + '"]');
    input.value = value;
    input.dispatchEvent(new Event("change", { bubbles: true }));
  }
  await has("Stale authorization");
  const [scene, step] = shot.split("-");
  if (scene === "trace") {
    await click("Reset");
    await has("Initial state");
    for (let i = 0; i < Number(step); i++) await click("Next");
    await has("Step " + step + " / 3");
  }
  if (scene === "overview") await click("Overview");
  if (scene === "studio" || scene === "race") {
    await click("Configure");
    if (scene === "race") {
      await click("Split read and commit", "label");
      if (step !== "input") {
        await click("Run verification");
        await has("Read approval");
        if (step === "lab") await click("Test repairs");
        else if (step === "fix") {
          await click("Test repairs");
          await click("Check approval revision");
          await has("Violations remain");
        } else if (step === "alternate") {
          await click("Test repairs");
          await click("Check approval revision");
          await click("Apply in sandbox");
          await has("Obsolete snapshot");
        } else {
          await click("Reset");
          for (let i = 0; i < Number(step); i++) await click("Next");
          await has("Step " + step + " / 4");
        }
      }
    }
  }
  if (scene === "context") {
    await click("Context explorer");
    if (step === "below") {
      choose("Fixture snapshot", "below");
      await sleep(60);
    }
    if (step !== "start") {
      await click("Load sample");
      await has("Fixture · Teamwork Graph");
      if (step !== "links") {
        await click("Require selected review");
        await has("Revised amount supplied by");
        if (step !== "confirm") {
          await click("Run verification");
          await has(
            step === "below"
              ? "16 states · 1 finding"
              : "16 states · 2 findings",
          );
          if (step === "review") {
            choose("Select finding", "1");
            await has("purchase reached issuance");
          }
        }
      }
    }
  }
  if (scene === "repair" || scene === "library") {
    if (scene === "library") {
      await click("Evidence center");
      await click("Save version");
      await has("1 of 8 versions");
      await click("Repair laboratory");
    } else await click("Test repairs");
    await click(
      step === "block" || step === "stuck"
        ? "Disable issuance"
        : "Check approval revision",
    );
    if (step === "stuck" || step === "preview") await click("Replay candidate");
    if (["apply", "table"].includes(step) || scene === "library") {
      await click("Apply in sandbox");
      await has("Verified within model");
      if (step === "table") await click("Repair laboratory");
      if (scene === "library") {
        await click("Evidence center");
        await click("Save version");
        await has("2 of 8 versions");
        if (step === "compare") {
          await click("Compare", ".library-entry + .library-entry button");
          await has("Action · Issue");
        }
      }
    }
  }
  if (scene === "hire") {
    choose("Process", "onboarding");
    await has("Static cycle");
    if (step !== "input") {
      await click("Run verification");
      await has("Premature closure");
      if (step !== "early") {
        choose("Select finding", "1");
        await has("No progress possible");
        if (["guard", "fix", "finish"].includes(step)) {
          await click("Test repairs");
          await click(
            step === "guard"
              ? "Require all prerequisites"
              : "Order IT before Facilities",
          );
          if (step === "finish") {
            await click("Apply in sandbox");
            await has("Verified within model");
          }
        }
      }
    }
  }
  if (scene === "evidence") {
    await click("Evidence center");
    await click(
      step === "bench" ? "Local benchmark" : "Model and evidence",
      "summary",
    );
    if (step === "json") {
      // Read exactly the bytes supplied to the browser download.
      let artifact;
      const original = URL.createObjectURL;
      URL.createObjectURL = function (data) {
        data.text().then((text) => {
          artifact = text;
        });
        return original.call(URL, data);
      };
      // The app creates an unattached download link. Do not prompt for a file.
      HTMLAnchorElement.prototype.click = function () {
        if (this.download !== "counterpath.json")
          throw Error("Unexpected download");
      };
      await click("Export evidence");
      await until(() => artifact, "JSON evidence");
      dump("ARTIFACT " + JSON.stringify(artifact) + "\n");
    }
  }
  await sleep(180);
  if (root.querySelector("[role=alert]"))
    throw Error(root.querySelector("[role=alert]").innerText);
  const boxes = all(
    "h2,h3,summary,button,.metrics,.notice,.mapping,.board,.inspect,.comparison,.library,.policy-note,.tree,pre",
  ).map((el) => {
    const { x, y, width, height } = el.getBoundingClientRect();
    return [
      el.title || el.innerText.slice(0, 38),
      ...[x, y, width, height].map(Math.round),
    ];
  });
  dump("FRAME " + JSON.stringify({ shot, boxes, text: root.innerText }) + "\n");
}
recordFrame(location.hash.slice(1))
  .catch((error) => dump("FAILED " + error.message + "\n"))
  .finally(() => {
    settled = true;
  });
