import test from "node:test";
import { strict as assert } from "node:assert";
import { readFile } from "node:fs/promises";
import vm from "node:vm";

const script = await readFile(new URL("../extension/general.js", import.meta.url), "utf8");

test("a site cleaner only accepts status and stop messages from TrackerCut, with scoped stops", () => {
  const id = "trackercut-test";
  const events = [];
  let listener;
  vm.runInNewContext(script, {
    location: new URL("https://example.org/page"),
    browser: { runtime: { id, onMessage: {
      addListener: handler => { listener = handler; },
      removeListener: () => { listener = undefined; }
    } } },
    LiensClairsSite: { watch: () => () => events.push("stop") },
    window: { dispatchEvent: event => events.push(event.type) },
    Event
  });
  let active;
  const status = { type: "liens-clairs-status" };
  const reply = result => { active = result.active; };
  listener(status, { id: "other-extension" }, reply);
  assert.equal(active, undefined);
  listener(status, { id }, reply);
  assert.equal(active, true);
  const stop = { type: "liens-clairs-stop", pattern: "https://example.org/*" };
  listener(stop, { id: "other-extension" });
  listener({ ...stop, pattern: "https://another.example/*" }, { id });
  listener({ ...stop, pattern: "https://*/*" }, { id });
  assert.deepEqual(events, []);
  listener(stop, { id });
  assert.deepEqual(events, ["stop", "trackercut-stop-page", "liens-clairs-stop-x"]);
  assert.equal(listener, undefined);
});
