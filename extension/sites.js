"use strict";

const LC_API = globalThis.browser ?? globalThis.chrome;
const LC_CHATGPT = "https://chatgpt.com/*";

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
