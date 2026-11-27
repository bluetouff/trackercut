import { parseFragment } from "parse5";

const htmlNamespace = "http://www.w3.org/1999/xhtml";
const blockMarker = /^\s*(\/?)wp:([a-z0-9_-]+(?:\/[a-z0-9_-]+)?)(?:\s+(.*?))?\s*$/s;
const linkAttribute = /^href[\t\n\r\f ]*=[\t\n\r\f ]*(?:"([^"]*)"|'([^']*)'|([^\t\n\r\f >]+))$/id;

function hasLinkMetadata(attributes) {
  if (!attributes) return false;
  try {
    const pending = [JSON.parse(attributes)];
    while (pending.length) {
      const item = pending.pop();
      if (typeof item === "string" && /(?:https?:\/\/|(?:^|\s)\/\/|\bhref\s*=)/i.test(item)) return true;
      if (item && typeof item === "object") {
        for (const child of Object.values(item)) pending.push(child);
      }
    }
    return false;
  } catch {
    return true;
  }
}

export function htmlDestinations(text) {
  const nodes = [parseFragment(text, { sourceCodeLocationInfo: true })];
  const tokens = [];
  while (nodes.length) {
    const node = nodes.pop();
    for (const child of node.childNodes ?? []) nodes.push(child);
    if (node.nodeName === "#comment") {
      const marker = node.data.match(blockMarker);
      if (!marker) continue;
      const [, close, name, attributes] = marker;
      if (attributes?.trimEnd().endsWith("/")) continue;
      tokens.push({
        start: node.sourceCodeLocation.startOffset,
        marker: { close: Boolean(close), name, protected: !close && hasLinkMetadata(attributes) }
      });
      continue;
    }
    if (node.namespaceURI !== htmlNamespace || (node.tagName !== "a" && node.tagName !== "area")) continue;
    const location = node.sourceCodeLocation?.attrs?.href;
    const value = node.attrs.find(attribute => attribute.name === "href")?.value;
    if (!location || !value || /[\u0000-\u0020\u007f]/u.test(value)) continue;
    const source = text.slice(location.startOffset, location.endOffset);
    const match = source.match(linkAttribute);
    if (!match) continue;
    const [first, last] = match.indices.slice(1).find(Boolean);
    if (/[\r\n]/u.test(source.slice(first, last))) continue;
    const line = location.startLine + source.slice(0, first).split(/\r\n|[\r\n]/).length - 1;
    tokens.push({ type: "htmlHref", start: location.startOffset + first, end: location.startOffset + last, line, value });
  }

  // Gutenberg validates HTML against block attributes, some of which also contain URLs.
  tokens.sort((a, b) => a.start - b.start);
  const blocks = [];
  let protectedBlocks = 0;
  const links = [];
  for (const { marker, ...token } of tokens) {
    if (!marker) {
      links.push({ ...token, blockProtected: protectedBlocks > 0 });
    } else if (!marker.close) {
      blocks.push(marker);
      protectedBlocks += Number(marker.protected);
    } else if (blocks.at(-1)?.name === marker.name) {
      protectedBlocks -= Number(blocks.pop().protected);
    }
  }
  return links;
}
