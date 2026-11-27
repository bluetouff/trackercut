"use strict";

const api = LC_API;
const msg = key => api.i18n.getMessage(key);
const hostname = document.querySelector("#hostname");
const state = document.querySelector("#state");
const detail = document.querySelector("#detail");
const toggle = document.querySelector("#toggle");

document.documentElement.lang = msg("locale");
document.title = msg("name");
for (const node of document.querySelectorAll("[data-msg]")) node.textContent = msg(node.dataset.msg);

document.querySelector("#open-article").addEventListener("click", () => {
  api.tabs.create({ url: api.runtime.getURL("article.html") }).then(() => window.close());
});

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

  const grant = tcSiteGrant(pattern);
  let active = await api.permissions.contains(grant) &&
    (await api.scripting.getRegisteredContentScripts({ ids: [lcRegistrationId(pattern)] })).length > 0;
  let explanation = "optionalSite";
  if (active) {
    const reply = await api.tabs.sendMessage(tab.id, { type: "liens-clairs-status" }).catch(() => null);
    explanation = reply?.active === true ? "enabledSite" : "reload";
  }
  show(active, active ? "active" : "inactive", explanation);
  toggle.hidden = false;
  toggle.addEventListener("click", async () => {
    toggle.disabled = true;
    try {
      // Firefox and Chrome require this request to happen within the click.
      if (!active && !await api.permissions.request(grant)) return;
      const result = await api.runtime.sendMessage({
        type: "liens-clairs-configure",
        pattern,
        enable: !active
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

async function initGlobal() {
  const control = document.querySelector("#web-toggle");
  const status = document.querySelector("#web-state");
  const description = document.querySelector("#web-detail");
  let active = await tcGlobalEnabled();
  function render() {
    status.textContent = msg(active ? "active" : "inactive");
    status.dataset.active = active;
    control.textContent = msg(active ? "webDisable" : "webEnable");
    control.dataset.active = active;
    description.textContent = msg(active ? "webEnabled" : "webAccess");
    control.hidden = false;
  }
  render();
  control.addEventListener("click", async () => {
    control.disabled = true;
    try {
      if (!active && !await api.permissions.request(TC_GLOBAL)) return;
      const response = await api.runtime.sendMessage({ type: "trackercut-configure-global", enable: !active });
      if (!response?.ok) throw new Error();
      active = await tcGlobalEnabled();
      render();
    } catch {
      description.textContent = msg("failed");
    } finally {
      control.disabled = false;
    }
  });
}

initGlobal().catch(() => {
  document.querySelector("#web-detail").textContent = msg("failed");
});
