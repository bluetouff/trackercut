import { parse, postprocess, preprocess } from "micromark";
import { frontmatter } from "micromark-extension-frontmatter";
import { gfm } from "micromark-extension-gfm";
import { decodeString } from "micromark-util-decode-string";
import trackerRules from "./tracker-rules.json" with { type: "json" };
import { createUrlCleaner } from "./url-engine.mjs";
import { htmlDestinations } from "./html-destinations.mjs";

export const maxArticleLength = 250_000;
const cleaner = createUrlCleaner(trackerRules);
const explicitDestinations = new Set(["resourceDestinationString", "definitionDestinationString"]);
const extensions = [frontmatter(["yaml", "toml"]), gfm()];
const identity = index => index;

function markdownDestinations(text) {
  // The tokenizer discards the BOM. Keep source positions relative to the original.
  const bom = Number(text.startsWith("\uFEFF"));
  const events = postprocess(parse({ extensions }).document().write(preprocess()(text.slice(bom), undefined, true)));
  const tokens = [];
  for (const [event, token] of events) {
    if (event !== "enter") continue;
    if (!explicitDestinations.has(token.type) && token.type !== "autolinkProtocol" &&
        token.type !== "literalAutolinkHttp") continue;
    tokens.push({ type: token.type, start: token.start.offset + bom, end: token.end.offset + bom, line: token.start.line });
  }
  return tokens;
}

function decodeDestination(raw, html) {
  // Record atomic escapes so editing the decoded URL never splits source markup.
  const escapes = [];
  let offset = 0;
  const pattern = html ? /&(?:#[xX][\da-fA-F]{1,6}|#\d{1,7}|[a-zA-Z][\da-zA-Z]{1,31});/g :
    /\\[!-/:-@[-`{-~]|&(?:#[xX][\da-fA-F]{1,6}|#\d{1,7}|[a-zA-Z][\da-zA-Z]{1,31});/g;
  const value = raw.replace(pattern,
    (source, index) => {
      const decoded = decodeString(source);
      if (decoded !== source) {
        const start = index - offset;
        const savings = source.length - decoded.length;
        escapes.push({ start, end: start + decoded.length, savings });
        offset += savings;
      }
      return decoded;
    });
  return {
    value,
    rawOffset(index) {
      let delta = 0;
      for (const { start, end, savings } of escapes) {
        if (index <= start) break;
        if (index < end) return null;
        delta += savings;
      }
      return index + delta;
    }
  };
}

export function inspectArticle(text, format = "markdown") {
  if (text.length > maxArticleLength) throw new RangeError("Article too large");
  const html = format === "html";
  const destinations = html ? htmlDestinations : markdownDestinations;
  const result = { text, changes: [], protected: [] };
  let candidates = [];
  let lastEnd = 0;
  for (const { type, start, end, line, value: parsedValue, blockProtected } of destinations(text)) {
    const explicit = html || explicitDestinations.has(type);
    const before = text.slice(start, end);
    const decoded = decodeDestination(before, html);
    if (html && decoded.value !== parsedValue) continue;
    const { value, rawOffset } = explicit ? decoded : { value: before, rawOffset: identity };
    const information = cleaner.analyze(value);
    // An entity-escaped signature can be intentional even in a literal URL.
    const protectedUrl = information.protected ||
      (decoded.value !== before && cleaner.analyze(explicit ? before : decoded.value).protected);
    if (!protectedUrl && !information.edits.length) continue;

    let hostname;
    try {
      ({ hostname } = new URL(value));
    } catch {
      continue;
    }
    if (protectedUrl || blockProtected) {
      result.protected.push({ line, hostname, reason: protectedUrl ? "url" : "metadata" });
      continue;
    }

    const edits = information.edits.map(([first, last]) => [rawOffset(first), rawOffset(last)]);
    if (edits.some(edit => edit.includes(null)) || start < lastEnd) continue;
    let cursor = 0;
    const parts = [];
    for (const [first, last] of edits) {
      parts.push(before.slice(cursor, first));
      cursor = last;
    }
    parts.push(before.slice(cursor));
    const after = parts.join("");
    lastEnd = end;
    candidates.push({ type, start, end, line, hostname, before, after, removed: information.removed });
  }

  // GFM may trim punctuation newly exposed by removing a query from a bare URL.
  // Confirm the new source contains the entire destination at the same position.
  for (let pass = 0; candidates.length && pass < 2; pass++) {
    let cursor = 0;
    const output = [];
    for (const change of candidates) {
      output.push(text.slice(cursor, change.start), change.after);
      cursor = change.end;
    }
    const cleaned = output.join("") + text.slice(cursor);
    const byStart = new Map(destinations(cleaned).map(token => [token.start, token]));
    let removedLength = 0;
    const stable = candidates.filter(change => {
      const token = byStart.get(change.start - removedLength);
      removedLength += change.before.length - change.after.length;
      return token?.type === change.type && token.end - token.start === change.after.length;
    });
    if (stable.length === candidates.length) {
      result.text = cleaned;
      result.changes = stable.map(({ type, ...change }) => change);
      break;
    }
    candidates = stable;
  }
  return result;
}
