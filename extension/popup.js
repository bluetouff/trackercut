"use strict";

const api = LC_API;
const msg = key => api.i18n.getMessage(key);
const hostname = document.querySelector("#hostname");
const state = document.querySelector("#state");
const detail = document.querySelector("#detail");
const toggle = document.querySelector("#toggle");

document.documentElement.lang = api.i18n.getUILanguage();
document.title = msg("name");
for (const node of document.querySelectorAll("[data-msg]")) node.textContent = msg(node.dataset.msg);

function show(active, label, explanation) {
  state.textContent = msg(label);
  state.dataset.active = active;
  detail.textContent = msg(explanation);
  toggle.textContent = msg(active ? "disable" : "enable");
  toggle.dataset.active = active;
}

async function init() {
  const [tab] = await api.tabs.query({ active: true, currentWindow: true });
  const pattern = lcSitePattern(tab?.url);
  if (!pattern) {
    hostname.textContent = msg("unavailable");
    detail.textContent = msg("restricted");
    return;
  }
  hostname.textContent = new URL(tab.url).hostname;
  if (pattern === LC_CHATGPT) {
    const reply = await api.tabs.sendMessage(tab.id, { type: "liens-clairs-status" }).catch(() => null);
    const active = reply?.active === true;
    show(active, active ? "automatic" : "inactive", active ? "chatgpt" : "chatgptAccess");
    return;
  }

  let active = await api.permissions.contains({ origins: [pattern] }) &&
    (await api.scripting.getRegisteredContentScripts({ ids: [lcRegistrationId(pattern)] })).length > 0;
  show(active, active ? "active" : "inactive", active ? "enabledSite" : "optionalSite");
  toggle.hidden = false;
  toggle.addEventListener("click", async () => {
    toggle.disabled = true;
    try {
      // Firefox and Chrome require this request to happen within the click.
      if (!active && !await api.permissions.request({ origins: [pattern] })) return;
      const result = await api.runtime.sendMessage({
        type: "liens-clairs-configure",
        pattern,
        enable: !active,
        tabId: tab.id
      });
      if (!result?.ok) throw new Error();
      active = !active;
      show(active, active ? "active" : "inactive", active
        ? (result.reload ? "reload" : "enabledSite")
        : "optionalSite");
    } catch {
      detail.textContent = msg("failed");
    } finally {
      toggle.disabled = false;
    }
  });
}

init().catch(() => {
  hostname.textContent = msg("unavailable");
  detail.textContent = msg("failed");
});
