"use strict";

export function createUrlCleaner(trackerRules) {
  const trackers = new Set(trackerRules.tracking);
  const signatures = new Set(trackerRules.protected);
  const empty = { edits: [], removed: [], protected: false };

  function parameterName(parameter) {
    const separator = parameter.indexOf("=");
    const key = separator < 0 ? parameter : parameter.slice(0, separator);
    try {
      return decodeURIComponent(key.replaceAll("+", " ")).toLowerCase();
    } catch {
      return key.toLowerCase();
    }
  }

  function analyze(value, base) {
    if (typeof value !== "string" || (!base && !/^https?:\/\//i.test(value))) return empty;
    const query = value.indexOf("?");
    const hash = value.indexOf("#");
    const end = hash < 0 ? value.length : hash;
    if (query < 0 || query >= end) return empty;
    let url;
    try {
      url = new URL(value, base);
      if (url.protocol !== "http:" && url.protocol !== "https:") return empty;
    } catch {
      return empty;
    }

    const parameters = value.slice(query + 1, end).split("&");
    const names = parameters.map(parameterName);
    if (url.username || url.password || names.some(name => signatures.has(name))) {
      return { ...empty, protected: true };
    }
    const hostname = url.hostname.replace(/\.$/, "");
    const site = trackerRules.sites.find(rule => rule.domains.some(domain =>
      hostname === domain || hostname.endsWith("." + domain)));
    const isTracker = name => trackers.has(name) || Boolean(site?.tracking.includes(name));
    const removed = [...new Set(names.filter(isTracker))];
    if (!removed.length) return empty;
    const edits = [];
    let offset = query + 1;
    let removal = null;
    let kept = false;
    for (const [index, parameter] of parameters.entries()) {
      if (isTracker(names[index])) {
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
    return { edits, removed, protected: false };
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
      for (const [start, end] of analyze(url).edits) {
        edits.push([match.index + start, match.index + end]);
      }
    }
    return edits;
  }

  return {
    analyze,
    cleanUrl: (value, base) => typeof value === "string" ? applyEdits(value, analyze(value, base).edits) : value,
    inspect: value => {
      const { edits, removed, protected: isProtected } = analyze(value);
      return { url: applyEdits(value, edits), removed, protected: isProtected };
    },
    cleanText: value => typeof value === "string" ? applyEdits(value, textEdits(value)) : value,
    textEdits
  };
}
