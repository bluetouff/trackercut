import test from "node:test";
import { strict as assert } from "node:assert";
import { readFile } from "node:fs/promises";
import vm from "node:vm";

const sources = await Promise.all(["sites.js", "background.js"].map(file =>
  readFile(new URL("../extension/" + file, import.meta.url), "utf8")));

function environment() {
  const listeners = {};
  const event = name => ({ addListener: callback => { listeners[name] = callback; } });
  const registered = new Map();
  const grants = new Set();
  const calls = [];
  const popup = "extension://development/popup.html";
  const tab = { id: 2, url: "https://x.com/home" };
  const api = {
    runtime: {
      getURL: path => "extension://development/" + path,
      onMessage: event("message"), onInstalled: event("installed")
    },
    permissions: {
      onAdded: event("added"), onRemoved: event("removed"),
      contains: async ({ origins }) => origins.every(origin => grants.has(origin)),
      getAll: async () => ({ origins: [...grants] }),
      remove: async ({ origins }) => origins.every(grant => grants.delete(grant))
    },
    scripting: {
      getRegisteredContentScripts: async ({ ids }) => ids.map(id => registered.get(id)).filter(Boolean),
      registerContentScripts: async scripts => scripts.forEach(script => registered.set(script.id, script)),
      unregisterContentScripts: async ({ ids }) => ids.forEach(id => registered.delete(id)),
      executeScript: async ({ target }) => calls.push(["start", target.tabId])
    },
    tabs: {
      get: async () => tab, query: async () => [tab],
      sendMessage: async (id, message) => calls.push([message.type, id])
    }
  };
  vm.runInNewContext(sources.join("\n"), { browser: api, URL, btoa });
  const configure = (pattern, enable, url = popup) => new Promise(resolve => {
    const result = listeners.message({ type: "liens-clairs-configure", pattern, enable, tabId: tab.id }, { url }, resolve);
    if (result === false) resolve(null);
  });
  return { listeners, registered, grants, calls, configure };
}

test("does not register a site without a grant or accept authorizations from a webpage", async () => {
  const e = environment();
  assert.equal(await e.configure("https://x.com/*", true, "https://x.com/home"), null);
  assert.equal((await e.configure("https://x.com/*", true)).ok, false);
  e.grants.add("https://*/*");
  assert.equal((await e.configure("https://*/*", true)).ok, false);
  assert.equal(e.registered.size, 0);
});

test("grants just one site and stops open tabs before revoking it", async () => {
  const e = environment();
  const pattern = "https://x.com/*";
  e.grants.add(pattern);
  e.listeners.added({ origins: [pattern] });
  assert.equal((await e.configure(pattern, true)).reload, true);
  assert.equal(e.registered.size, 2);
  for (const script of e.registered.values()) assert.equal(script.matches.join(), pattern);
  assert.equal([...e.registered.values()].find(script => script.world === "MAIN").css.join(), "x.css");
  assert.equal((await e.configure(pattern, false)).ok, true);
  assert.equal(e.grants.has(pattern), false);
  assert.equal(e.registered.size, 0);
  assert.deepEqual(e.calls.at(-1), ["liens-clairs-stop", 2]);
});

test("a generic site gets only the isolated link cleaner", async () => {
  const e = environment();
  const pattern = "https://example.org/*";
  e.grants.add(pattern);
  assert.equal((await e.configure(pattern, true)).ok, true);
  assert.equal(e.registered.size, 1);
  const [registration] = e.registered.values();
  assert.equal(registration.world, undefined);
  assert.equal(registration.js.join(), "site-content.js");
});
