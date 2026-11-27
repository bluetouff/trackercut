import { readFile, stat } from "node:fs/promises";
import { parseArgs } from "node:util";
import { inspectArticle, maxArticleLength } from "./article-engine.mjs";

const language = /^fr\b|^fr[_-]/i.test(process.env.LC_ALL || process.env.LC_MESSAGES || process.env.LANG || "")
  ? "fr" : "en";
const messages = {
  en: {
    usage: "Usage: node cli.mjs [--check | --diff] [--lang en|fr] [--format markdown|html] file …",
    notFile: "Expected a regular file",
    readFailed: "Could not read or inspect the file",
    tooLarge: "Text exceeds the article inspector’s size limit",
    clean: "No changes",
    protected: "Protected links"
  },
  fr: {
    usage: "Syntaxe · node cli.mjs [--check | --diff] [--lang en|fr] [--format markdown|html] fichier …",
    notFile: "Un fichier ordinaire est attendu",
    readFailed: "Lecture ou analyse du fichier impossible",
    tooLarge: "Le texte dépasse la taille acceptée par l’inspecteur d’article",
    clean: "Aucune modification",
    protected: "Liens protégés"
  }
};
// Escape controls and bidi overrides before emitting untrusted text to a terminal.
const visible = value => value.replace(/[\u0000-\u001f\u007f-\u009f\u200e\u200f\u2028-\u202e\u2066-\u2069]/gu,
  char => "\\u" + char.charCodeAt(0).toString(16).padStart(4, "0"));

function showDiff(path, changes) {
  for (const { line, before, after } of changes) {
    console.log(`${path}:${line}\n-${visible(before)}\n+${visible(after)}`);
  }
}

async function main() {
  let options;
  try {
    options = parseArgs({
      allowPositionals: true,
      options: {
        check: { type: "boolean" },
        diff: { type: "boolean" },
        lang: { type: "string" },
        format: { type: "string" },
        help: { type: "boolean", short: "h" }
      }
    });
  } catch {
    console.error(messages[language].usage);
    return 2;
  }
  const { values, positionals } = options;
  const locale = values.lang ?? language;
  if ((locale !== "en" && locale !== "fr") || (values.check && values.diff) ||
      (values.format !== undefined && values.format !== "markdown" && values.format !== "html")) {
    console.error(messages[language].usage);
    return 2;
  }
  const labels = messages[locale];
  if (values.help) {
    console.log(labels.usage);
    return 0;
  }
  if (!positionals.length) {
    console.error(labels.usage);
    return 2;
  }

  let status = 0;
  for (const file of positionals) {
    const path = visible(file);
    try {
      const info = await stat(file);
      if (!info.isFile() || info.size > maxArticleLength * 3 + 3) {
        console.error(`${path} · ${info.isFile() ? labels.tooLarge : labels.notFile}`);
        status = 2;
        continue;
      }
      const raw = await readFile(file);
      const text = new TextDecoder("utf-8", { fatal: true, ignoreBOM: true }).decode(raw);
      if (text.length > maxArticleLength) {
        console.error(`${path} · ${labels.tooLarge}`);
        status = 2;
        continue;
      }
      const format = values.format ?? (/\.html?$/i.test(file) ? "html" : "markdown");
      const result = inspectArticle(text, format);
      if (result.protected.length) console.log(`${path} · ${labels.protected} · ${result.protected.length}`);
      if (!result.changes.length) {
        console.log(`${path} · ${labels.clean}`);
        continue;
      }
      status = Math.max(status, 1);
      if (values.diff) showDiff(path, result.changes);
      else {
        for (const { line, removed } of result.changes) console.log(`${path}:${line} · ${removed.join(", ")}`);
      }
    } catch {
      console.error(`${path} · ${labels.readFailed}`);
      status = 2;
    }
  }
  return status;
}

process.exitCode = await main();
