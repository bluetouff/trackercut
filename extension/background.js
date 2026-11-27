"use strict";

if (typeof importScripts === "function") importScripts("sites.js", "navigation-rules.js");

const api = LC_API;
const generalScripts = ["site-content.js"];
const generalPageScripts = ["site-page.js"];
const operations = new Map();

function concretePattern(pattern) {
  return typeof pattern === "string" && !pattern.slice(0, -1).includes("*") &&
    pattern === lcSitePattern(pattern) && pattern !== LC_CHATGPT;
}

async function isRegistered(pattern) {
  const id = lcRegistrationId(pattern);
  if (!api.scripting) return [];
  return api.scripting.getRegisteredContentScripts({ ids: [id, id + "-page", id + "-x"] });
}

async function register(pattern) {
  const id = lcRegistrationId(pattern);
  const scripts = [
    { id, matches: [pattern], js: generalScripts, runAt: "document_start" },
    { id: id + "-page", matches: [pattern], js: generalPageScripts, world: "MAIN", runAt: "document_start" }
  ];
  if (lcIsX(pattern)) scripts.push({
    id: id + "-x",
    matches: [pattern],
    js: ["x-content.js"],
    css: ["x.css"],
    world: "MAIN",
    runAt: "document_start"
  });
  const registered = new Set((await isRegistered(pattern)).map(script => script.id));
  const missing = scripts.filter(script => !registered.has(script.id));
  if (missing.length) await api.scripting.registerContentScripts(missing);
}

async function unregister(pattern) {
  const ids = (await isRegistered(pattern)).map(script => script.id);
  if (ids.length) await api.scripting.unregisterContentScripts({ ids });
}

async function stopInOpenTabs(pattern) {
  // The tab URL may no longer be visible after an origin grant is revoked.
  const tabs = await api.tabs.query({});
  await Promise.allSettled(tabs.map(({ id }) =>
    api.tabs.sendMessage(id, { type: "liens-clairs-stop", pattern })
  ));
}

function sequence(pattern, operation) {
  const next = (operations.get(pattern) ?? Promise.resolve()).catch(() => {}).then(operation);
  operations.set(pattern, next);
  return next.finally(() => {
    if (operations.get(pattern) === next) operations.delete(pattern);
  });
}

async function configure(message) {
  const { pattern, enable } = message;
  if (!concretePattern(pattern) || typeof enable !== "boolean") return { ok: false };

  return sequence(pattern, async () => {
    if (enable) {
      if (!await api.permissions.contains(tcSiteGrant(pattern))) return { ok: false };
      try {
        await register(pattern);
      } catch (error) {
        await api.permissions.remove({ origins: [pattern] });
        throw error;
      }
      return { ok: true, reload: true };
    }

    await unregister(pattern);
    await stopInOpenTabs(pattern);
    await api.permissions.remove({ origins: [pattern] });
    return { ok: true };
  });
}

function configureGlobal(enable) {
  if (typeof enable !== "boolean") return Promise.resolve({ ok: false });
  return sequence(TC_NAVIGATION, async () => {
    if (enable) {
      if (!await api.permissions.contains(TC_GLOBAL)) return { ok: false };
      try {
        await setNavigationRules(true);
      } catch (error) {
        await api.permissions.remove(TC_GLOBAL);
        throw error;
      }
    } else {
      await setNavigationRules(false);
      await api.permissions.remove(TC_GLOBAL);
    }
    return { ok: true };
  });
}

async function setNavigationRules(enable) {
  const network = api.declarativeNetRequest;
  if (!network) throw new Error("Navigation rules API is unavailable");
  const current = await network.getDynamicRules();
  await network.updateDynamicRules({
    removeRuleIds: current.map(rule => rule.id),
    addRules: enable ? tcNavigationRules : []
  });
}

api.runtime.onMessage.addListener((message, sender, respond) => {
  if (sender.id !== api.runtime.id || sender.url !== api.runtime.getURL("popup.html")) return false;
  let action;
  if (message?.type === "liens-clairs-configure") action = configure(message);
  else if (message?.type === "trackercut-configure-global") action = configureGlobal(message.enable);
  else return false;
  action.then(respond, () => respond({ ok: false }));
  return true;
});

api.permissions.onAdded.addListener(({ origins = [], permissions = [] }) => {
  if (origins.some(origin => TC_GLOBAL.origins.includes(origin)) ||
      permissions.some(permission => TC_GLOBAL.permissions.includes(permission))) {
    configureGlobal(true).catch(() => {});
  }
  for (const pattern of origins.filter(concretePattern)) {
    sequence(pattern, async () => {
      if (!await api.permissions.contains(tcSiteGrant(pattern))) return;
      await register(pattern);
    }).catch(() => {});
  }
});

api.runtime.onInstalled.addListener(() => {
  configureGlobal(true).catch(() => {});
  api.permissions.getAll().then(({ origins = [] }) =>
    Promise.allSettled(origins.filter(concretePattern).map(pattern =>
      sequence(pattern, async () => {
        if (await api.permissions.contains(tcSiteGrant(pattern))) await register(pattern);
      })
    ))
  ).catch(() => {});
});

async function removeUncoveredSites() {
  if (!api.scripting) return;
  const scripts = await api.scripting.getRegisteredContentScripts();
  const patterns = new Set(scripts.map(script => script.matches[0]).filter(concretePattern));
  await Promise.allSettled([...patterns].map(pattern => sequence(pattern, async () => {
    if (await api.permissions.contains(tcSiteGrant(pattern))) return;
    await unregister(pattern);
    await stopInOpenTabs(pattern);
  })));
}

api.permissions.onRemoved.addListener(({ origins = [], permissions = [] }) => {
  if (origins.some(origin => TC_GLOBAL.origins.includes(origin))) {
    sequence(TC_NAVIGATION, async () => {
      if (api.declarativeNetRequest && !await api.permissions.contains(TC_GLOBAL)) {
        await setNavigationRules(false);
      }
    }).catch(() => {});
    removeUncoveredSites().catch(() => {});
  }
  if (permissions.includes("scripting")) stopInOpenTabs().catch(() => {});
  for (const pattern of origins.filter(concretePattern)) {
    sequence(pattern, async () => {
      await unregister(pattern);
      await stopInOpenTabs(pattern);
    }).catch(() => {});
  }
});
