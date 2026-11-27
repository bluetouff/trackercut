"use strict";

(() => {
  const answer = '[data-message-author-role="assistant"]';
  const ignored = 'script,style,noscript,textarea,input,[contenteditable="true"]:not([aria-readonly="true"]):not(.cm-content)';
  const literalLine = ".cm-line,code";
  const pendingLines = new Set();

  function cleanNode(node) {
    const parent = node.parentElement;
    if (!parent?.closest(answer) || parent.closest(ignored)) return;
    const line = parent.closest(literalLine);
    if (line) pendingLines.add(line);
    else {
      const clean = LiensClairsURL.cleanText(node.data);
      if (clean !== node.data) node.data = clean;
    }
  }

  function scanText(root) {
    if (root.nodeType === Node.TEXT_NODE) {
      cleanNode(root);
    } else if (root.textContent?.includes("?")) {
      const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
      while (walker.nextNode()) cleanNode(walker.currentNode);
    }
    for (const line of pendingLines) cleanTextBlock(line);
    pendingLines.clear();
  }

  LiensClairsSite.watch({ scanText, changeAttributes: ["data-message-author-role"] });
  const extension = globalThis.browser ?? globalThis.chrome;
  extension.runtime.onMessage.addListener((message, _sender, reply) => {
    if (message?.type === "liens-clairs-status") reply({ active: true });
  });
})();
