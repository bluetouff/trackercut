import test from "node:test";
import { strict as assert } from "node:assert";
import { readFile } from "node:fs/promises";
import { navigationRules } from "../navigation.mjs";

const source = JSON.parse(await readFile(new URL("../tracker-rules.json", import.meta.url), "utf8"));
const rules = navigationRules(source);

function matched(value) {
  const url = new URL(value);
  url.hash = "";
  return rules.filter(({ condition }) => {
    if (condition.requestDomains && !condition.requestDomains.some(
      domain => url.hostname === domain || url.hostname.endsWith("." + domain))) return false;
    return new RegExp(condition.regexFilter, condition.isUrlFilterCaseSensitive ? "" : "i").test(url.href);
  }).sort((a, b) => b.priority - a.priority)[0];
}

test("navigation only matches top-level GET requests and preserves sign-in or signed links", () => {
  assert.ok(rules.every(rule => rule.condition.resourceTypes.join() === "main_frame" &&
    rule.condition.requestMethods.join() === "get"));
  for (const url of [
    "https://example.org/a?utm_source=x&State=y",
    "https://example.org/a?X-Amz-Signature=x&utm_source=y",
    "https://example.org/a?%73ig=x&utm_source=y",
    "https://user:pass@example.org/a?utm_source=y"
  ]) assert.equal(matched(url).action.type, "allow");
  assert.equal(matched("https://example.org/a?item=one#utm_source=x"), undefined);
});

test("navigation removes store attribution only on supported domains", () => {
  const rule = matched("https://www.amazon.fr/dp/EXAMPLE?tag=demo&utM_NOT_A_TRACKER=1");
  assert.ok(rule.action.redirect.transform.queryTransform.removeParams.includes("tag"));
  assert.ok(!rule.action.redirect.transform.queryTransform.removeParams.includes("var"));
  assert.equal(matched("https://amazon.fr.example.org/?tag=keep"), undefined);
  assert.equal(matched("https://example.org/?x=gclid"), undefined);
  assert.equal(matched("https://example.org/?note=hello?utm_source=one"), undefined);
});
