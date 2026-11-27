import test from "node:test";
import { strict as assert } from "node:assert";
import { readFile } from "node:fs/promises";
import { setImmediate } from "node:timers/promises";
import vm from "node:vm";

const sources = await Promise.all(["sites.js", "background.js"].map(file =>
  readFile(new URL("../extension/" + file, import.meta.url), "utf8")));

function environment() {
  const listeners = {};
  const event = name => ({ addListener: callback => { listeners[name] = callback; } });
  const registered = new Map();
  const grants = new Set();
  const enabled = new Set();
  const calls = [];
  const popup = "extension://development/popup.html";
  const id = "trackercut-test";
  const api = {
    runtime: {
      id,
      getURL: path => "extension://development/" + path,
      onMessage: event("message"), onInstalled: event("installed")
    },
    permissions: {
      onAdded: event("added"), onRemoved: event("removed"),
      contains: async ({ origins = [], permissions = [] }) =>
        permissions.every(permission => grants.has(permission)) &&
        origins.every(origin => grants.has(origin) || grants.has(origin.split(":")[0] + "://*/*")),
      getAll: async () => ({ origins: [...grants] }),
      remove: async ({ origins = [], permissions = [] }) => {
        for (const grant of [...origins, ...permissions]) grants.delete(grant);
      }
    },
    declarativeNetRequest: {
      getDynamicRules: async () => [...enabled].map(id => ({ id })),
      updateDynamicRules: async ({ addRules = [], removeRuleIds = [] }) => {
        for (const id of removeRuleIds) enabled.delete(id);
        for (const { id } of addRules) enabled.add(id);
      }
    },
    scripting: {
      getRegisteredContentScripts: async ({ ids } = { ids: [...registered.keys()] }) =>
        ids.map(id => registered.get(id)).filter(Boolean),
      registerContentScripts: async scripts => scripts.forEach(script => registered.set(script.id, script)),
      unregisterContentScripts: async ({ ids }) => ids.forEach(id => registered.delete(id))
    },
    tabs: {
      query: async () => [{ id: 2 }, { id: 3 }],
      sendMessage: async (id, message) => calls.push([message.type, id, message.pattern])
    }
  };
  vm.runInNewContext(sources.join("\n"), { browser: api, URL, btoa, tcNavigationRules: [{ id: 1 }] });
  const configure = (pattern, enable, sender = { url: popup, id }) => new Promise(resolve => {
    const result = listeners.message({ type: "liens-clairs-configure", pattern, enable }, sender, resolve);
    if (result === false) resolve(null);
  });
  const global = enable => new Promise(resolve => listeners.message({
    type: "trackercut-configure-global", enable
  }, { url: popup, id }, resolve));
  return { listeners, registered, grants, calls, configure, enabled, global, popup, id };
}

test("does not register a site without a grant or accept authorizations from a webpage", async () => {
  const e = environment();
  assert.equal(await e.configure("https://x.com/*", true, { url: "https://x.com/home", id: e.id }), null);
  assert.equal(await e.configure("https://x.com/*", true, { url: e.popup, id: "other-extension" }), null);
  assert.equal((await e.configure("https://x.com/*", true)).ok, false);
  e.grants.add("https://*/*");
  assert.equal((await e.configure("https://*/*", true)).ok, false);
  assert.equal(e.registered.size, 0);
});

test("grants just one site and stops open tabs before revoking it", async () => {
  const e = environment();
  const pattern = "https://x.com/*";
  e.grants.add("scripting");
  e.grants.add(pattern);
  e.listeners.added({ origins: [pattern] });
  assert.equal((await e.configure(pattern, true)).reload, true);
  assert.equal(e.registered.size, 3);
  assert.deepEqual(e.calls, []);
  for (const script of e.registered.values()) assert.equal(script.matches.join(), pattern);
  assert.equal([...e.registered.values()].find(script => script.id.endsWith("-x")).css.join(), "x.css");
  assert.equal((await e.configure(pattern, false)).ok, true);
  assert.equal(e.grants.has(pattern), false);
  assert.equal(e.registered.size, 0);
  assert.deepEqual(e.calls, [["liens-clairs-stop", 2, pattern], ["liens-clairs-stop", 3, pattern]]);
});

test("a generic site gets origin-bound scripts at document start even with a global grant", async () => {
  const e = environment();
  const pattern = "https://example.org/*";
  e.grants.add("scripting");
  e.grants.add("https://*/*");
  assert.equal((await e.configure(pattern, true)).reload, true);
  assert.equal(e.registered.size, 2);
  const [registration, pageHooks] = e.registered.values();
  for (const script of [registration, pageHooks]) {
    assert.equal(script.matches.join(), pattern);
    assert.equal(script.runAt, "document_start");
  }
  assert.equal(registration.world, undefined);
  assert.equal(registration.js.join(), "site-content.js");
  assert.equal(pageHooks.world, "MAIN");
  assert.equal(pageHooks.js.join(), "site-page.js");
  assert.deepEqual(e.calls, []);
});

test("revoking a broad grant stops only registrations that lose their host access", async () => {
  const e = environment();
  const retained = "https://x.com/*";
  const revoked = "https://example.org/*";
  for (const grant of ["scripting", "https://*/*", retained]) e.grants.add(grant);
  assert.equal((await e.configure(retained, true)).ok, true);
  assert.equal((await e.configure(revoked, true)).ok, true);
  e.grants.delete("https://*/*");
  e.listeners.removed({ origins: ["https://*/*"] });
  await setImmediate();
  assert.equal(e.registered.size, 3);
  for (const script of e.registered.values()) assert.equal(script.matches.join(), retained);
  assert.deepEqual(e.calls, [["liens-clairs-stop", 2, revoked], ["liens-clairs-stop", 3, revoked]]);
});

test("revoking an individual grant unregisters its scripts with global access still granted", async () => {
  const e = environment();
  const pattern = "https://example.org/*";
  for (const grant of ["scripting", "https://*/*", pattern]) e.grants.add(grant);
  assert.equal((await e.configure(pattern, true)).ok, true);
  e.grants.delete(pattern);
  e.listeners.removed({ origins: [pattern] });
  await setImmediate();
  assert.equal(e.registered.size, 0);
  assert.deepEqual(e.calls, [["liens-clairs-stop", 2, pattern], ["liens-clairs-stop", 3, pattern]]);
});

test("revoking scripting requests a stop for open optional sites without needing host access", async () => {
  const e = environment();
  e.listeners.removed({ permissions: ["scripting"] });
  await setImmediate();
  assert.deepEqual(e.calls, [["liens-clairs-stop", 2, undefined], ["liens-clairs-stop", 3, undefined]]);
});

test("web-wide navigation requires explicit access without registering page scripts globally", async () => {
  const e = environment();
  assert.equal((await e.global(true)).ok, false);
  for (const grant of ["https://*/*", "http://*/*", "declarativeNetRequestWithHostAccess"]) e.grants.add(grant);
  assert.equal((await e.global(true)).ok, true);
  assert.deepEqual([...e.enabled], [1]);
  assert.equal(e.registered.size, 0);
  assert.equal((await e.global(false)).ok, true);
  assert.equal(e.enabled.size, 0);
  assert.equal(e.grants.size, 0);
});
