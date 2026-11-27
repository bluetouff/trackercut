"use strict";

const messages = (globalThis.browser ?? globalThis.chrome).i18n;
const form = document.querySelector("#inspector");
const input = document.querySelector("#inspect-url");
const status = document.querySelector("#inspect-status");
const parameters = document.querySelector("#inspect-parameters");
const result = document.querySelector("#inspect-result");
const outputLabel = document.querySelector("#inspect-output-label");

form.addEventListener("submit", event => {
  event.preventDefault();
  const value = input.value.trim();
  result.hidden = outputLabel.hidden = parameters.hidden = true;
  result.value = "";
  parameters.replaceChildren();
  try {
    const parsed = new URL(value);
    if (!/^https?:\/\//i.test(value) || !["http:", "https:"].includes(parsed.protocol)) throw new Error();
    const inspected = LiensClairsURL.inspect(value);
    const key = inspected.protected ? "inspectProtected"
      : inspected.removed.length ? "inspectRemoved" : "inspectUnchanged";
    status.textContent = messages.getMessage(key);
    if (!inspected.removed.length) return;
    for (const name of inspected.removed) {
      const item = document.createElement("li");
      const code = document.createElement("code");
      const context = document.createElement("span");
      const category = name.startsWith("utm_") ? "inspectCampaign" :
        trackerRules.sites.some(site => site.tracking.includes(name)) ? "inspectAffiliate" : "inspectTracking";
      code.textContent = name;
      context.textContent = " · " + messages.getMessage(category);
      item.append(code, context);
      parameters.append(item);
    }
    result.value = inspected.url;
    result.hidden = outputLabel.hidden = parameters.hidden = false;
  } catch {
    status.textContent = messages.getMessage("inspectInvalid");
  }
});
