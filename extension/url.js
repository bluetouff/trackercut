"use strict";

const LiensClairsURL = (() => {
  const trackers = new Set([
    "utm_source", "utm_medium", "utm_campaign", "utm_term", "utm_content", "utm_id",
    "utm_source_platform", "utm_creative_format", "utm_marketing_tactic",
    "fbclid", "gclid", "dclid", "gbraid", "wbraid", "msclkid", "srsltid",
    "ttclid", "twclid", "igshid", "mc_cid", "mc_eid", "_hsenc", "_hsmi", "mkt_tok"
  ]);
  const signatures = new Set([
    "signature", "sig", "hmac", "oauth_signature", "x-amz-signature",
    "x-goog-signature", "x-oss-signature", "x-ms-signature", "policy", "key-pair-id"
  ]);

  function parameterName(parameter) {
    const separator = parameter.indexOf("=");
    const key = separator < 0 ? parameter : parameter.slice(0, separator);
    try {
      return decodeURIComponent(key.replaceAll("+", " ")).toLowerCase();
    } catch {
      return key.toLowerCase();
    }
  }

  function urlEdits(value, base) {
    if (typeof value !== "string" || (!base && !/^https?:\/\//i.test(value))) return [];
    const query = value.indexOf("?");
    const hash = value.indexOf("#");
    const end = hash < 0 ? value.length : hash;
    if (query < 0 || query >= end) return [];

    const parameters = value.slice(query + 1, end).split("&");
    const names = parameters.map(parameterName);
    if (!names.some(name => trackers.has(name)) || names.some(name => signatures.has(name))) return [];
    try {
      const { protocol } = new URL(value, base);
      if (protocol !== "http:" && protocol !== "https:") return [];
    } catch {
      return [];
    }

    const edits = [];
    let offset = query + 1;
    let removal = null;
    let kept = false;
    for (const [index, parameter] of parameters.entries()) {
      if (trackers.has(names[index])) {
        removal ??= offset;
      } else {
        if (removal !== null) edits.push([removal, offset]);
        removal = null;
        kept = true;
      }
      offset += parameter.length + 1;
    }
    if (removal !== null) {
      // Retain an explicit empty query on a query-only relative reference.
      const start = kept ? removal - 1 : query === 0 ? 1 : query;
      edits.push([start, end]);
    }
    return edits;
  }

  function applyEdits(value, edits) {
    let result = "";
    let cursor = 0;
    for (const [start, end] of edits) {
      result += value.slice(cursor, start);
      cursor = end;
    }
    return result + value.slice(cursor);
  }

  function textEdits(value) {
    if (!value.includes("?")) return [];
    const edits = [];
    for (const match of value.matchAll(/\bhttps?:\/\/[^\s<>"'`]+/gi)) {
      let url = match[0];
      if (url.length !== value.length) {
        const before = value.slice(Math.max(0, match.index - 3), match.index);
        const emphasis = before.match(/(?:\*{1,3}|_{1,3}|~~)$/)?.[0];
        if (emphasis && url.endsWith(emphasis)) url = url.slice(0, -emphasis.length);
        url = url.replace(/[.,;:!?]+$/u, "");
        // Keep punctuation that belongs to a Markdown link or prose wrapper.
        while (/[)\]}]$/.test(url)) {
          const closing = url.at(-1);
          const opening = { ")": "(", "]": "[", "}": "{" }[closing];
          if (url.split(closing).length <= url.split(opening).length) break;
          url = url.slice(0, -1).replace(/[.,;:!?]+$/u, "");
        }
      }
      for (const [start, end] of urlEdits(url)) {
        edits.push([match.index + start, match.index + end]);
      }
    }
    return edits;
  }

  return {
    cleanUrl: (value, base) => typeof value === "string" ? applyEdits(value, urlEdits(value, base)) : value,
    cleanText: value => typeof value === "string" ? applyEdits(value, textEdits(value)) : value,
    textEdits
  };
})();
