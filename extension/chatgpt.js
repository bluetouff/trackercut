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

  function cleanLine(line) {
    const walker = document.createTreeWalker(line, NodeFilter.SHOW_TEXT);
    const nodes = [];
    let value = "";
    while (walker.nextNode()) {
      const node = walker.currentNode;
      nodes.push({ node, start: value.length });
      value += node.data;
    }
    const edits = LiensClairsURL.textEdits(value);
    if (!edits.length) return;
    let editIndex = 0;
    for (const { node, start } of nodes) {
      const end = start + node.length;
      let cleaned = "";
      let cursor = start;
      while (editIndex < edits.length && edits[editIndex][0] < end) {
        const [from, to] = edits[editIndex];
        cleaned += node.data.slice(cursor - start, Math.max(cursor, from) - start);
        cursor = Math.min(to, end);
        if (to > end) break;
        editIndex++;
      }
      cleaned += node.data.slice(cursor - start);
      if (cleaned !== node.data) node.data = cleaned;
    }
  }

  function scanText(root) {
    if (root.nodeType === Node.TEXT_NODE) {
      cleanNode(root);
    } else if (root.textContent?.includes("?")) {
      const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
      while (walker.nextNode()) cleanNode(walker.currentNode);
    }
    for (const line of pendingLines) cleanLine(line);
    pendingLines.clear();
  }

  LiensClairsSite.watch({ scanText, changeAttributes: ["data-message-author-role"] });
  const extension = globalThis.browser ?? globalThis.chrome;
  extension.runtime.onMessage.addListener((message, _sender, reply) => {
    if (message?.type === "liens-clairs-status") reply({ active: true });
  });
})();
