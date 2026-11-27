import test from "node:test";
import { strict as assert } from "node:assert";
import { readFile } from "node:fs/promises";
import vm from "node:vm";

const source = await readFile(new URL("../extension/url.js", import.meta.url), "utf8");
const trackerRules = JSON.parse(await readFile(new URL("../tracker-rules.json", import.meta.url), "utf8"));
const { cleanUrl, cleanText, inspect } = vm.runInNewContext(source + "\nLiensClairsURL", { URL, trackerRules });

const cases = [
  ["https://example.org/a?utm_source=chatgpt.com", "https://example.org/a"],
  ["https://example.org/a?fbclid=1&twclid=2#x", "https://example.org/a#x"],
  ["https://example.org/P%20A?utm_source=chatgpt.com&x=a%20b&gclid=1&x=a+b&%75tm_id=1#%E9",
    "https://example.org/P%20A?x=a%20b&x=a+b#%E9"],
  ["https://example.org/a?UTM_SOURCE=1&purpose=referrer&source=manual&ref=123",
    "https://example.org/a?purpose=referrer&source=manual&ref=123"],
  ["https://example.org/a?X-Amz-Signature=1&utm_source=2", "https://example.org/a?X-Amz-Signature=1&utm_source=2"],
  ["https://example.org/a?sv=2026&sig=1&utm_source=2", "https://example.org/a?sv=2026&sig=1&utm_source=2"],
  ["https://example.org/a?#p?utm_source=2", "https://example.org/a?#p?utm_source=2"],
  ["https://example.org/a?redirect=x%3Futm_source%3D2", "https://example.org/a?redirect=x%3Futm_source%3D2"],
  ["javascript:alert('?utm_source=2')", "javascript:alert('?utm_source=2')"],
  ["https://[broken]?utm_source=2", "https://[broken]?utm_source=2"],
  ["mailto:a@example.org?utm_source=2", "mailto:a@example.org?utm_source=2"],
  ["/a?utm_source=2", "/a?utm_source=2"]
];

for (const [input, expected] of cases) {
  test(input, () => {
    assert.equal(cleanUrl(input), expected);
    assert.equal(cleanUrl(expected), expected);
  });
}

test("cleans multiple URLs in Markdown and preserves punctuation", () => {
  assert.equal(cleanText("Voir [A](https://example.org/(A)?utm_source=chatgpt.com), https://example.net/b?fbclid=1."),
    "Voir [A](https://example.org/(A)), https://example.net/b.");
});

test("preserves terminal punctuation that belongs to a standalone address", () => {
  assert.equal(cleanText("https://example.org/?utm_source=chatgpt.com&name=A!"),
    "https://example.org/?name=A!");
});

test("keeps Markdown emphasis around a copied URL", () => {
  assert.equal(cleanText("**https://example.org/a?utm_source=test** et ~~https://example.org/b?gclid=2~~"),
    "**https://example.org/a** et ~~https://example.org/b~~");
});

test("cleans relative links without inheriting the current page query", () => {
  const base = "https://example.org/path?item=one";
  assert.equal(cleanUrl("?utm_source=chatgpt.com#part", base), "?#part");
  assert.equal(cleanUrl("./other?utm_source=chatgpt.com&item=two", base), "./other?item=two");
  assert.equal(cleanUrl("//example.net/a?gclid=one#section", base), "//example.net/a#section");
  assert.equal(cleanUrl("javascript:alert('?utm_source=2')", base), "javascript:alert('?utm_source=2')");
});

test("scopes shopping tags to the store domains and preserves product variations", () => {
  assert.equal(cleanUrl("https://www.amazon.fr/dp/TEST?tag=sample-21&th=1&psc=1"),
    "https://www.amazon.fr/dp/TEST?th=1&psc=1");
  assert.equal(cleanUrl("https://www.ebay.de/itm/123?var=45&campid=1&mkevt=1#one"),
    "https://www.ebay.de/itm/123?var=45#one");
  assert.equal(cleanUrl("https://not-amazon.fr/h?tag=topic"), "https://not-amazon.fr/h?tag=topic");
});

test("the inspector reports names only and respects authentication parameters", () => {
  const source = "https://www.amazon.com/dp/TEST?tag=sample-20&utm_source=origin&tag=x";
  const result = inspect(source);
  assert.deepEqual(Array.from(result.removed), ["tag", "utm_source"]);
  assert.equal(result.url, "https://www.amazon.com/dp/TEST");
  const protectedUrl = "https://example.org/login?CoDe=secret&utm_source=origin";
  assert.equal(inspect(protectedUrl).protected, true);
  assert.equal(cleanUrl(protectedUrl), protectedUrl);
  assert.equal(inspect("https://u:p@example.org/?gclid=x").protected, true);
});
