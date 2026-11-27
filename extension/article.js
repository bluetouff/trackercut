"use strict";

const api = globalThis.browser ?? globalThis.chrome;
const msg = (key, substitutions) => api.i18n.getMessage(key, substitutions);
const byId = id => document.getElementById(id);
const form = byId("article-form");
const input = byId("article-input");
const format = byId("article-format");
const output = byId("article-output");
const copy = byId("copy-article");
const status = byId("article-status");
const review = byId("article-review");
const changes = byId("article-changes");
const more = byId("show-more");
const report = byId("article-report");
const reportText = byId("report-text");
const analyze = byId("analyze");
const locale = msg("locale");
const number = new Intl.NumberFormat(locale);
const pageSize = 25;
let job;
let rows = [];

document.documentElement.lang = locale;
document.title = msg("articleTitle") + " · TrackerCut";
for (const node of document.querySelectorAll("[data-msg]")) node.textContent = msg(node.dataset.msg);
for (const node of document.querySelectorAll("[data-placeholder]")) node.placeholder = msg(node.dataset.placeholder);

function element(tag, text, className) {
  const node = document.createElement(tag);
  if (text !== undefined) node.textContent = text;
  if (className) node.className = className;
  return node;
}

function stopAnalysis() {
  job?.worker.terminate();
  clearTimeout(job?.timeout);
  job = undefined;
  analyze.disabled = false;
}

function resetPreview() {
  stopAnalysis();
  rows = [];
  output.value = reportText.value = "";
  status.textContent = byId("copy-status").textContent = byId("report-status").textContent = "";
  status.removeAttribute("data-error");
  changes.replaceChildren();
  review.hidden = report.hidden = copy.disabled = true;
}

function prepareReport(row) {
  reportText.value = [
    msg("articleReportHost", row.hostname),
    msg("articleReportLine", number.format(row.line)),
    row.before ? msg("articleReportParameters", row.removed.join(", ")) : preservedReason(row),
    "",
    msg("articleReportExpected")
  ].join("\n");
  byId("report-status").textContent = "";
  report.hidden = false;
  reportText.focus();
}

function preservedReason(row) {
  return msg(row.reason === "metadata" ? "articleBlockMetadata" : "articlePreserved");
}

function renderRow(row) {
  const item = element("li", undefined, "panel");
  const heading = element("div", undefined, "change-title");
  heading.append(element("strong", msg("articleLine", [number.format(row.line), row.hostname])));
  const button = element("button", msg("articleReport"), "secondary");
  button.type = "button";
  button.addEventListener("click", () => prepareReport(row));
  heading.append(button);
  item.append(heading);

  if (!row.before) {
    item.append(element("p", preservedReason(row)));
    return item;
  }

  const comparison = element("dl", undefined, "comparison");
  for (const side of ["before", "after"]) {
    const block = element("div", undefined, side);
    block.append(element("dt", msg(side === "before" ? "articleBefore" : "articleAfter")),
      element("dd", row[side]));
    comparison.append(block);
  }
  const removed = element("ul", undefined, "changes");
  for (const name of row.removed) removed.append(element("li", name));
  item.append(comparison, removed);
  return item;
}

function showNextPage() {
  const start = changes.childElementCount;
  changes.append(...rows.slice(start, start + pageSize).map(renderRow));
  more.hidden = changes.childElementCount >= rows.length;
}

function showResult(result) {
  stopAnalysis();
  if (result.error) {
    status.dataset.error = "";
    const substitutions = result.limit ? number.format(result.limit) : undefined;
    status.textContent = msg(result.error, substitutions);
    return;
  }

  output.value = result.text;
  copy.disabled = false;
  rows = [...result.changes, ...result.protected].sort((a, b) => a.line - b.line);
  byId("changed-count").textContent = number.format(result.changes.length);
  byId("protected-count").textContent = number.format(result.protected.length);
  status.textContent = msg(result.changes.length ? "articleDone" : "articleUnchanged");
  review.hidden = false;
  showNextPage();
}

form.addEventListener("submit", event => {
  event.preventDefault();
  resetPreview();
  analyze.disabled = true;
  status.textContent = msg("articleWorking");
  try {
    const worker = new Worker("article-worker.js");
    job = { worker, timeout: setTimeout(() => showResult({ error: "articleTimedOut" }), 6000) };
    worker.addEventListener("message", event => {
      if (job?.worker === worker) showResult(event.data);
    }, { once: true });
    worker.addEventListener("error", () => {
      if (job?.worker === worker) showResult({ error: "articleFailed" });
    }, { once: true });
    worker.postMessage({ text: input.value, format: format.value });
  } catch {
    showResult({ error: "articleFailed" });
  }
});

form.addEventListener("reset", resetPreview);
input.addEventListener("input", resetPreview);
format.addEventListener("change", resetPreview);
more.addEventListener("click", showNextPage);

async function copyText(field, feedback) {
  try {
    await navigator.clipboard.writeText(field.value);
    feedback.textContent = msg("articleCopied");
  } catch {
    field.focus();
    field.select();
    feedback.textContent = msg("articleCopyManual");
  }
}

copy.addEventListener("click", () => copyText(output, byId("copy-status")));
byId("copy-report").addEventListener("click", () => copyText(reportText, byId("report-status")));
