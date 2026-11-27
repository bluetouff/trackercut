import { cp, mkdir, readFile, readdir, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";

const source = fileURLToPath(new URL("./extension/", import.meta.url));
const destination = resolve(process.argv[2] ?? "build");
const matches = ["https://chatgpt.com/*"];
const manifest = {
  manifest_version: 3,
  version: "1.0.0",
  name: "__MSG_name__",
  description: "__MSG_description__",
  default_locale: "fr",
  permissions: ["activeTab", "scripting"],
  optional_host_permissions: ["https://*/*", "http://*/*"],
  icons: { 16: "icon16.png", 32: "icon32.png", 48: "icon48.png", 128: "icon128.png" },
  action: {
    default_title: "__MSG_name__",
    default_popup: "popup.html",
    default_icon: { 16: "icon16.png", 32: "icon32.png" }
  },
  content_scripts: [
    { matches, js: ["chatgpt-page.js"], run_at: "document_start", world: "MAIN" },
    { matches, js: ["chatgpt-content.js"], run_at: "document_start" }
  ]
};

const browsers = {
  chrome: {
    minimum_chrome_version: "111",
    background: { service_worker: "background.js" }
  },
  firefox: {
    browser_specific_settings: {
      gecko: {
        id: "{4ea69357-6ff3-4b49-a6c1-f16e376ea191}",
        strict_min_version: "140.0",
        data_collection_permissions: { required: ["none"] }
      }
    },
    background: { scripts: ["sites.js", "background.js"] }
  }
};

const bundles = {
  "chatgpt-page.js": ["url.js", "page.js"],
  "chatgpt-content.js": ["url.js", "site.js", "chatgpt.js"],
  "site-content.js": ["url.js", "site.js", "general.js"],
  "x-content.js": ["url.js", "x.js"]
};
const parts = new Set(Object.values(bundles).flat());
const files = (await readdir(source)).filter(file => !parts.has(file));

for (const [browser, settings] of Object.entries(browsers)) {
  const directory = resolve(destination, browser);
  await mkdir(directory, { recursive: true });
  await Promise.all(files.map(file => cp(resolve(source, file), resolve(directory, file), { recursive: true })));
  await cp(new URL("./LICENSE", import.meta.url), resolve(directory, "LICENSE"));
  for (const [file, names] of Object.entries(bundles)) {
    const scripts = await Promise.all(names.map(name => readFile(resolve(source, name), "utf8")));
    const body = scripts.map(script => script.replace(/^"use strict";\s*/, "").trimEnd()).join("\n\n");
    await writeFile(resolve(directory, file), `(() => {\n"use strict";\n\n${body}\n})();\n`);
  }
  const contents = JSON.stringify({ ...manifest, ...settings }, null, 2);
  await writeFile(resolve(directory, "manifest.json"), contents + "\n");
}
