"use strict";

function cleanTextBlock(line) {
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
