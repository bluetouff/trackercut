"use strict";

if (typeof importScripts === "function") importScripts("sites.js");

const api = LC_API;
const generalScripts = ["site-content.js"];
const operations = new Map();

function concretePattern(pattern) {
  return typeof pattern === "string" && !pattern.slice(0, -1).includes("*") &&
    pattern === lcSitePattern(pattern) && pattern !== LC_CHATGPT;
}

async function isRegistered(pattern) {
  const id = lcRegistrationId(pattern);
  return api.scripting.getRegisteredContentScripts({ ids: [id, id + "-x"] });
}

async function register(pattern) {
  const id = lcRegistrationId(pattern);
  const scripts = [{
    id,
    matches: [pattern],
    js: generalScripts,
    runAt: "document_start"
  }];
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

async function startInTab(pattern, tab) {
  if (lcSitePattern(tab?.url) !== pattern) return false;
  await api.scripting.executeScript({ target: { tabId: tab.id }, files: generalScripts });
  return true;
}

function sequence(pattern, operation) {
  const next = (operations.get(pattern) ?? Promise.resolve()).catch(() => {}).then(operation);
  operations.set(pattern, next);
  return next.finally(() => {
    if (operations.get(pattern) === next) operations.delete(pattern);
  });
}

async function configure(message) {
  const { pattern, enable, tabId } = message;
  if (!concretePattern(pattern) || typeof enable !== "boolean" || !Number.isInteger(tabId)) return { ok: false };

  return sequence(pattern, async () => {
    if (enable) {
      if (!await api.permissions.contains({ origins: [pattern] })) return { ok: false };
      try {
        await register(pattern);
      } catch (error) {
        await api.permissions.remove({ origins: [pattern] });
        throw error;
      }
      try {
        const started = await startInTab(pattern, await api.tabs.get(tabId));
        return { ok: true, reload: !started || lcIsX(pattern) };
      } catch {
        return { ok: true, reload: true };
      }
    }

    await unregister(pattern);
    const tabs = await api.tabs.query({ url: pattern });
    await Promise.allSettled(tabs.map(tab => api.tabs.sendMessage(tab.id, { type: "liens-clairs-stop" })));
    await api.permissions.remove({ origins: [pattern] });
    return { ok: true };
  });
}

api.runtime.onMessage.addListener((message, sender, respond) => {
  if (message?.type !== "liens-clairs-configure" ||
      sender.url !== api.runtime.getURL("popup.html")) return false;
  configure(message).then(respond, () => respond({ ok: false }));
  return true;
});

api.permissions.onAdded.addListener(({ origins = [] }) => {
  for (const pattern of origins.filter(concretePattern)) {
    sequence(pattern, async () => {
      if (!await api.permissions.contains({ origins: [pattern] })) return;
      await register(pattern);
      const [tab] = await api.tabs.query({ active: true, lastFocusedWindow: true });
      await startInTab(pattern, tab);
    }).catch(() => {});
  }
});

api.runtime.onInstalled.addListener(() => {
  api.permissions.getAll().then(({ origins = [] }) =>
    Promise.allSettled(origins.filter(concretePattern).map(pattern =>
      sequence(pattern, async () => {
        if (await api.permissions.contains({ origins: [pattern] })) await register(pattern);
      })
    ))
  ).catch(() => {});
});

api.permissions.onRemoved.addListener(({ origins = [] }) => {
  for (const pattern of origins.filter(concretePattern)) {
    sequence(pattern, async () => {
      if (!await api.permissions.contains({ origins: [pattern] })) await unregister(pattern);
    }).catch(() => {});
  }
});
