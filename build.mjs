import { cp, mkdir, readFile, readdir, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { build, transform } from "esbuild";
import { navigationRules } from "./navigation.mjs";
import packageInfo from "./package.json" with { type: "json" };

const source = fileURLToPath(new URL("./extension/", import.meta.url));
const destination = resolve(process.argv[2] ?? "build");
const matches = ["https://chatgpt.com/*"];
const navigationPermission = "declarativeNetRequestWithHostAccess";
const trackerRules = JSON.parse(await readFile(new URL("./tracker-rules.json", import.meta.url), "utf8"));
const manifest = {
  manifest_version: 3,
  version: packageInfo.version,
  name: "__MSG_name__",
  description: "__MSG_description__",
  default_locale: "en",
  permissions: ["activeTab"],
  optional_permissions: ["scripting", navigationPermission],
  optional_host_permissions: ["https://*/*", "http://*/*"],
  content_security_policy: {
    extension_pages: "default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self'; object-src 'none'; connect-src 'none'; base-uri 'none'; form-action 'none'"
  },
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
    // Chrome initializes the rules engine when it loads the extension. Host access is still optional.
    permissions: [...manifest.permissions, navigationPermission],
    optional_permissions: ["scripting"],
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
    background: { scripts: ["sites.js", "navigation-rules.js", "background.js"] }
  }
};

const bundles = {
  "chatgpt-page.js": ["page.js", "chatgpt-page-entry.js"],
  "chatgpt-content.js": ["site.js", "text-block.js", "chatgpt.js"],
  "site-content.js": ["site.js", "text-block.js", "general.js"],
  "site-page.js": ["page.js", "general-page.js"],
  "popup-url.js": ["inspector.js"],
  "x-content.js": ["x.js"]
};
const parts = new Set([...Object.values(bundles).flat(), "article-worker.mjs"]);
const files = (await readdir(source)).filter(file => !parts.has(file));
const { code: urlEngine } = await transform(
  await readFile(new URL("./url-engine.mjs", import.meta.url), "utf8"),
  { format: "iife", globalName: "TrackerCutURL", sourcefile: "url-engine.mjs" }
);
const project = fileURLToPath(new URL("./", import.meta.url));
const { outputFiles: [articleWorker], metafile } = await build({
  absWorkingDir: project,
  entryPoints: [resolve(source, "article-worker.mjs")],
  bundle: true,
  format: "iife",
  platform: "browser",
  conditions: ["worker"],
  target: ["chrome111", "firefox140"],
  legalComments: "eof",
  metafile: true,
  write: false
});
const { outputFiles: [cli], metafile: cliMetafile } = await build({
  absWorkingDir: project,
  entryPoints: ["cli.mjs"],
  bundle: true,
  format: "esm",
  platform: "node",
  target: "node22",
  banner: { js: "import { createRequire as trackerCutCreateRequire } from 'node:module';\nconst require = trackerCutCreateRequire(import.meta.url);" },
  legalComments: "eof",
  metafile: true,
  write: false
});
const installedPackages = new Set();
for (const input of [...Object.keys(metafile.inputs), ...Object.keys(cliMetafile.inputs)]) {
  const modules = input.lastIndexOf("node_modules/");
  if (modules === -1) continue;
  const names = input.slice(modules + "node_modules/".length).split("/");
  installedPackages.add(resolve(project, input.slice(0, modules),
    "node_modules", names[0].startsWith("@") ? names.slice(0, 2).join("/") : names[0]));
}
const projectLicense = await readFile(new URL("./LICENSE", import.meta.url), "utf8");
const notices = await Promise.all([...installedPackages].sort().map(async directory => {
  const pkg = JSON.parse(await readFile(resolve(directory, "package.json"), "utf8"));
  const license = (await readdir(directory)).find(name => /^licen[cs]e(?:\.[a-z]+)?$/i.test(name));
  // format 0.2.2 ships its MIT notice in the README, without a LICENSE file.
  if (!license && pkg.name === "format" && pkg.version === "0.2.2") {
    const readme = await readFile(resolve(directory, "Readme.md"), "utf8");
    const copyright = readme.match(/^Copyright .*Sami Samhuri.*$/m)?.[0];
    if (!copyright) throw new Error("Missing copyright for format");
    return `${pkg.name} ${pkg.version}\n\n${projectLicense.replace(/^Copyright .*$/m, copyright).trim()}`;
  }
  if (!license) throw new Error("Missing license for " + pkg.name);
  return `${pkg.name} ${pkg.version}\n\n${(await readFile(resolve(directory, license), "utf8")).trim()}`;
}));
const licenses = notices.join("\n\n" + "-".repeat(72) + "\n\n") + "\n";
await mkdir(destination, { recursive: true });
await writeFile(resolve(destination, "trackercut-cli.mjs"),
  cli.text + "\n/*\n" + (projectLicense + "\n" + licenses).replaceAll("*/", "* /") + "*/\n");

for (const [browser, settings] of Object.entries(browsers)) {
  const directory = resolve(destination, browser);
  await mkdir(directory, { recursive: true });
  await Promise.all(files.map(file => cp(resolve(source, file), resolve(directory, file), { recursive: true })));
  await cp(new URL("./LICENSE", import.meta.url), resolve(directory, "LICENSE"));
  await writeFile(resolve(directory, "article-worker.js"), articleWorker.contents);
  await writeFile(resolve(directory, "THIRD-PARTY-LICENSES.txt"), licenses);
  await writeFile(resolve(directory, "navigation-rules.js"),
    `"use strict";\n\nconst tcNavigationRules = ${JSON.stringify(navigationRules(trackerRules), null, 2)};\n`);
  for (const [file, names] of Object.entries(bundles)) {
    const scripts = await Promise.all(names.map(name => readFile(resolve(source, name), "utf8")));
    const body = scripts.map(script => script.replace(/^"use strict";\s*/, "").trimEnd()).join("\n\n");
    const rules = JSON.stringify(trackerRules);
    await writeFile(resolve(directory, file), `(() => {\n"use strict";\n\nconst trackerRules = ${rules};\n${urlEngine}\nconst LiensClairsURL = TrackerCutURL.createUrlCleaner(trackerRules);\n\n${body}\n})();\n`);
  }
  const contents = JSON.stringify({ ...manifest, ...settings }, null, 2);
  await writeFile(resolve(directory, "manifest.json"), contents + "\n");
}
