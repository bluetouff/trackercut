import test from "node:test";
import { strict as assert } from "node:assert";
import { execFile } from "node:child_process";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";

const cli = fileURLToPath(new URL("../cli.mjs", import.meta.url));
const run = promisify(execFile);
const invoke = (...args) => run(process.execPath, [cli, ...args]).then(
  output => ({ ...output, code: 0 }),
  error => ({ stdout: error.stdout, stderr: error.stderr, code: error.code })
);

test("CLI checks and previews a Markdown file without writing it", async t => {
  const directory = await mkdtemp(join(tmpdir(), "trackercut-cli-"));
  t.after(() => rm(directory, { recursive: true, force: true }));
  const file = join(directory, "article.md");
  const original = "# Titre\r\n\r\n[Lien](https://example.org/?gclid=private-value&lang=fr)\r\n";
  await writeFile(file, original);

  const checked = await invoke("--check", file);
  assert.equal(checked.code, 1);
  assert.match(checked.stdout, /article\.md:3 · gclid/);
  assert.doesNotMatch(checked.stdout, /private-value/);
  const preview = await invoke("--diff", file);
  assert.equal(preview.code, 1);
  assert.match(preview.stdout, /article\.md:3\n-https:\/\/example\.org\/\?gclid=private-value&lang=fr\n\+https:\/\/example\.org\/\?lang=fr/);
  assert.equal(await readFile(file, "utf8"), original);
});

test("CLI reports protected links, localizes messages and rejects bad input", async t => {
  const directory = await mkdtemp(join(tmpdir(), "trackercut-cli-"));
  t.after(() => rm(directory, { recursive: true, force: true }));
  const file = join(directory, "signed.md");
  await writeFile(file, "<https://example.org/?sig=private-value&gclid=keep>");
  const checked = await invoke("--lang", "fr", file);
  assert.equal(checked.code, 0);
  assert.match(checked.stdout, /Liens protégés · 1/);
  assert.match(checked.stdout, /Aucune modification/);
  assert.doesNotMatch(checked.stdout, /private-value/);
  const invalid = await invoke("--lang", "en", file + ".missing");
  assert.equal(invalid.code, 2);
  assert.match(invalid.stderr, /Could not read or inspect the file/);
  assert.equal((await invoke("--check", "--diff", file)).code, 2);
  const binary = join(directory, "invalid.md");
  await writeFile(binary, Buffer.from([0xff]));
  assert.equal((await invoke(binary)).code, 2);
});

test("CLI diff omits surrounding text and escapes control characters in paths", async t => {
  const directory = await mkdtemp(join(tmpdir(), "trackercut-cli-"));
  t.after(() => rm(directory, { recursive: true, force: true }));
  const file = join(directory, "article-\u202e.md");
  await writeFile(file, "Private text <https://example.org/?sig=placeholder&gclid=keep> <https://example.org/?gclid=demo>");
  const preview = await invoke("--lang", "en", "--diff", file);
  assert.equal(preview.code, 1);
  assert.match(preview.stdout, /Protected links · 1/);
  assert.match(preview.stdout, /article-\\u202e\.md:1/);
  assert.doesNotMatch(preview.stdout, /[\u001b\u202e]|Private text|sig=|placeholder/u);
});

test("CLI detects HTML files and supports an explicit format for exports", async t => {
  const directory = await mkdtemp(join(tmpdir(), "trackercut-cli-"));
  t.after(() => rm(directory, { recursive: true, force: true }));
  const original = "<!-- wp:paragraph -->\n<p><a href='https://example.org/?fbclid=demo'>Source</a></p>\n<!-- /wp:paragraph -->";
  const html = join(directory, "article.html");
  const text = join(directory, "article.txt");
  await Promise.all([writeFile(html, original), writeFile(text, original)]);
  const checked = await invoke("--lang", "en", html);
  assert.equal(checked.code, 1);
  assert.match(checked.stdout, /article\.html:2 · fbclid/);
  const preview = await invoke("--format", "html", "--diff", text);
  assert.equal(preview.code, 1);
  assert.match(preview.stdout, /\+https:\/\/example\.org\/\n/);
  assert.equal(await readFile(text, "utf8"), original);
  assert.equal((await invoke("--format", "unknown", html)).code, 2);
});
