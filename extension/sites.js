"use strict";

const LC_API = globalThis.browser ?? globalThis.chrome;
const LC_CHATGPT = "https://chatgpt.com/*";
const TC_GLOBAL = {
  permissions: (LC_API.runtime.getManifest().optional_permissions ?? [])
    .filter(permission => permission === "declarativeNetRequestWithHostAccess"),
  origins: ["https://*/*", "http://*/*"]
};
const TC_NAVIGATION = "navigation";

async function tcGlobalEnabled() {
  if (!await LC_API.permissions.contains(TC_GLOBAL)) return false;
  return (await LC_API.declarativeNetRequest.getDynamicRules()).length > 0;
}

function lcSitePattern(value) {
  try {
    const url = new URL(value);
    if (!["http:", "https:"].includes(url.protocol) || !url.hostname) return null;
    return `${url.protocol}//${url.hostname}/*`;
  } catch {
    return null;
  }
}

function lcRegistrationId(pattern) {
  return `site-${btoa(pattern).replaceAll("+", "-").replaceAll("/", "_").replace(/=+$/, "")}`;
}

function lcIsX(pattern) {
  return /^https:\/\/(?:www\.)?(?:x\.com|twitter\.com)\/\*$/.test(pattern);
}

function tcSiteGrant(pattern) {
  return { permissions: ["scripting"], origins: [pattern] };
}
