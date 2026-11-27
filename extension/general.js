"use strict";

(() => {
  const installed = Symbol.for("liens-clairs.general");
  if (globalThis[installed]) return;
  globalThis[installed] = true;
  const extension = globalThis.browser ?? globalThis.chrome;
  const selector = "pre,code";
  function scanText(node) {
    const element = node.nodeType === Node.TEXT_NODE ? node.parentElement : node;
    const block = element?.closest?.(selector);
    const blocks = block ? [block] : element?.querySelectorAll?.(selector) ?? [];
    for (const item of blocks) {
      if (item.closest('[contenteditable="true"]')) continue;
      const content = item.textContent.trim();
      if (/^https?:\/\/[^\s<>"']+$/i.test(content)) cleanTextBlock(item);
    }
  }
  const stop = LiensClairsSite.watch({ scanText });
  function handleMessage(message) {
    if (message?.type !== "liens-clairs-stop") return;
    stop();
    window.dispatchEvent(new Event("trackercut-stop-page"));
    window.dispatchEvent(new Event("liens-clairs-stop-x"));
    delete globalThis[installed];
    extension.runtime.onMessage.removeListener(handleMessage);
  }
  extension.runtime.onMessage.addListener(handleMessage);
})();
