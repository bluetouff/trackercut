"use strict";

(() => {
  const linkSelector = 'a[href*="t.co/"]';
  const rendered = "data-liens-clairs-expanded";
  const labelAttribute = "data-liens-clairs-label";
  const destinations = new Map();
  const decorations = new WeakMap();
  const inspectedScripts = new WeakSet();
  const xHosts = new Set(["x.com", "www.x.com", "twitter.com", "www.twitter.com", "api.x.com", "api.twitter.com"]);
  const operations = new Set([
    "HomeTimeline", "HomeLatestTimeline", "TweetDetail", "TweetResultByRestId", "UserTweets",
    "UserTweetsAndReplies", "SearchTimeline", "ListLatestTweetsTimeline", "Bookmarks", "Likes"
  ]);
  let active = true;
  let scheduled = false;

  function shortKey(value) {
    if (typeof value !== "string" || !/^https?:\/\/t\.co\//i.test(value)) return null;
    try {
      const url = new URL(value);
      if (url.hostname === "t.co" && !url.username && !url.password &&
          (url.protocol === "https:" || url.protocol === "http:") &&
          /^\/[A-Za-z0-9]+\/?$/.test(url.pathname)) return url.pathname.replace(/\/$/, "");
    } catch {}
    return null;
  }

  function destination(value) {
    if (typeof value !== "string" || /[\s\u200e\u200f\u202a-\u202e\u2066-\u2069]/u.test(value)) return null;
    try {
      const url = new URL(value);
      if (url.hostname === "t.co" || url.username || url.password ||
          !["http:", "https:"].includes(url.protocol)) return null;
      return LiensClairsURL.cleanUrl(value);
    } catch {
      return null;
    }
  }

  function clearDecoration(link) {
    const saved = decorations.get(link);
    if (!saved) return;
    saved.label.remove();
    if (link.getAttribute("aria-label") === saved.url) {
      if (saved.aria === null) link.removeAttribute("aria-label");
      else link.setAttribute("aria-label", saved.aria);
    }
    link.removeAttribute(rendered);
    decorations.delete(link);
  }

  function decorate(link) {
    const key = shortKey(link.href);
    const saved = decorations.get(link);
    if (saved && saved.key !== key) clearDecoration(link);
    if (!key) return;
    const current = decorations.get(link);
    const visible = current ? "" : link.textContent.trim();
    const inline = Boolean(link.closest('[data-testid="tweetText"]')) || shortKey(visible) === key;
    const url = destinations.get(key) ||
      destination(link.getAttribute("data-expanded-url")) ||
      (inline && (destination(link.getAttribute("title")) ||
        (!/(?:…|\.{3})/.test(visible) && destination(visible)))) ||
      current?.url;
    if (!url || (current?.url === url && current.label.isConnected)) return;
    clearDecoration(link);

    const label = document.createElement("span");
    label.setAttribute(labelAttribute, "");
    label.dir = "ltr";
    label.textContent = url;
    const aria = link.getAttribute("aria-label");
    link.setAttribute(rendered, inline ? "inline" : "card");
    if (inline) link.setAttribute("aria-label", url);
    link.append(label);
    decorations.set(link, { key, label, aria, url });
  }

  function scheduleScan() {
    if (!active || scheduled) return;
    scheduled = true;
    requestAnimationFrame(() => {
      scheduled = false;
      if (!active) return;
      readEmbeddedPost();
      document.querySelectorAll(`${linkSelector},a[${rendered}]`).forEach(decorate);
    });
  }

  function receive(data) {
    if (!active || !data || typeof data !== "object") return;
    const pending = [data];
    let inspected = 0;
    let changed = false;
    while (pending.length && inspected++ < 60000) {
      const item = pending.pop();
      const key = shortKey(item.url);
      const url = key && (destination(item.unwound_url) || destination(item.expanded_url));
      if (url && destinations.get(key) !== url) {
        destinations.set(key, url);
        if (destinations.size > 1500) destinations.delete(destinations.keys().next().value);
        changed = true;
      }
      for (const child of Object.values(item)) {
        if (child && typeof child === "object") pending.push(child);
      }
    }
    if (changed) scheduleScan();
  }

  function postResponse(value) {
    try {
      const url = new URL(value);
      const graphql = /^\/(?:i\/api\/)?graphql\/[^/]+\/([^/]+)$/.exec(url.pathname);
      return url.protocol === "https:" && xHosts.has(url.hostname) && operations.has(graphql?.[1]);
    } catch {
      return false;
    }
  }

  function readEmbeddedPost() {
    if (!/\/status\/\d+(?:\/|$)/.test(location.pathname)) return;
    for (const script of document.scripts) {
      if (script.src || inspectedScripts.has(script) || !script.textContent) continue;
      inspectedScripts.add(script);
      const source = script.textContent;
      const first = script.hasAttribute("data-tsr-stream-part") && source.includes("graphqlRequestStream:");
      const streamed = /^\(\$R=>\$R\[\d+\]\.next\(/.test(source);
      if (!first && !streamed) continue;
      // X embeds preloaded results as JSON strings inside its router scripts.
      // Parse those strings as data and leave the surrounding JS untouched.
      for (const [, encoded] of source.matchAll(/kind:"Result\.Ok",value:("(?:[^"\\]|\\.)*")/g)) {
        try { receive(JSON.parse(JSON.parse(encoded))); } catch {}
      }
    }
  }

  // Observe responses the site already requested. Resolve only post-link metadata.
  const fetchPage = window.fetch;
  const observeFetch = function (...args) {
    const response = fetchPage.apply(this, args);
    response.then(result => {
      if (active && result.ok && postResponse(result.url)) return result.clone().json().then(receive);
    }).catch(() => {});
    return response;
  };
  window.fetch = observeFetch;

  const xhrSend = XMLHttpRequest.prototype.send;
  const observeXHR = function (...args) {
    this.addEventListener("load", () => {
      if (!active || !postResponse(this.responseURL)) return;
      try {
        if (this.responseType === "json") receive(this.response);
        else if (this.responseType === "" || this.responseType === "text") receive(JSON.parse(this.responseText));
      } catch {}
    }, { once: true });
    return xhrSend.apply(this, args);
  };
  XMLHttpRequest.prototype.send = observeXHR;

  const observer = new MutationObserver(scheduleScan);
  observer.observe(document, {
    subtree: true, childList: true, characterData: true, attributes: true,
    attributeFilter: ["href", "data-expanded-url", "title", "data-testid"]
  });
  scheduleScan();

  window.addEventListener("liens-clairs-stop-x", () => {
    active = false;
    observer.disconnect();
    if (window.fetch === observeFetch) window.fetch = fetchPage;
    if (XMLHttpRequest.prototype.send === observeXHR) XMLHttpRequest.prototype.send = xhrSend;
    document.querySelectorAll(`a[${rendered}]`).forEach(clearDecoration);
    destinations.clear();
  }, { once: true });
})();
