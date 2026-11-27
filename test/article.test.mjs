import test from "node:test";
import { strict as assert } from "node:assert";
import markdown from "./corpus/markdown.json" with { type: "json" };
import html from "./corpus/html.json" with { type: "json" };
import { inspectArticle, maxArticleLength } from "../article-engine.mjs";

for (const [format, cases] of Object.entries({ markdown, html })) {
  for (const fixture of cases) {
    test(format + " · " + fixture.id, () => {
      const result = inspectArticle(fixture.input, format);
      assert.equal(result.text, fixture.expected ?? fixture.input);
      assert.deepEqual(result.changes.map(change => change.removed), fixture.removed);
      assert.equal(result.protected.length, fixture.protected ?? 0);
      if (fixture.reasons) assert.deepEqual(result.protected.map(link => link.reason), fixture.reasons);
      for (const { start, end, line, before } of result.changes) {
        assert.equal(fixture.input.slice(start, end), before);
        assert.equal(fixture.input.slice(0, start).split(/\r\n|[\r\n]/).length, line);
      }
      assert.deepEqual(inspectArticle(result.text, format).changes, []);
    });
  }
}

test("oversized input fails instead of producing partial edits", () => {
  assert.throws(() => inspectArticle("a".repeat(maxArticleLength + 1)), RangeError);
});
