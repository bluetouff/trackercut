import { inspectArticle, maxArticleLength } from "../article-engine.mjs";

globalThis.addEventListener("message", ({ data }) => {
  const { text, format } = data;
  if (text.length > maxArticleLength) {
    globalThis.postMessage({ error: "articleTooLarge", limit: maxArticleLength });
    return;
  }
  try {
    globalThis.postMessage(inspectArticle(text, format));
  } catch {
    globalThis.postMessage({ error: "articleFailed" });
  }
});
