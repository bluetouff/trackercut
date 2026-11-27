import { strict as assert } from "node:assert";
import { spawn, execFileSync } from "node:child_process";
import { once } from "node:events";
import { cp, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { createServer } from "node:net";
import { createServer as createHTTPServer } from "node:http";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { setTimeout as delay } from "node:timers/promises";
import { demoPages } from "../publication/demos.mjs";
import { navigationRules } from "../navigation.mjs";

const build = resolve(process.argv[2] ?? "build");
const fixture = await readFile(new URL("./fixture.html", import.meta.url), "utf8");
const xFixture = await readFile(new URL("./x.html", import.meta.url), "utf8");
const origin = "https://chatgpt.com";
const clean = "https://example.org/destination?x=a%20b";
const tracked = "https://example.org/destination?utm_source=chatgpt.com&x=a%20b";
const temporary = await mkdtemp(join(tmpdir(), "trackercut-test-"));
const browsers = process.argv.slice(3);
const env = process.env;
const visualDirectory = env.TRACKERCUT_VISUALS;
const demos = visualDirectory ? await demoPages() : new Map();
const mockedHosts = ["chatgpt.com", "example.org", "x.com", "t.co", "www.amazon.fr", "www.ebay.de"];
const received = [];
const networkServer = createHTTPServer((request, response) => {
  received.push(request.url);
  response.writeHead(200, { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" });
  response.end("<!doctype html><link rel=icon href=data:,><title>TrackerCut local network test</title>");
}).listen(0, "127.0.0.1");
await once(networkServer, "listening");
const networkPort = networkServer.address().port;
let shortRequests = 0;
const postData = new Map([
  ["TweetDetail", { url: "https://t.co/meta1", expanded_url: "https://example.org/rapport?gclid=abc&lang=fr" }],
  ["UserTweets", { url: "https://t.co/card1", expanded_url: "https://example.org/source",
    unwound_url: "https://example.org/source-officielle?fbclid=abc#data" }],
  ["DirectMessages", { url: "https://t.co/ignored", expanded_url: "https://example.org/not-a-post" }]
]);

function mockResponse(value) {
  const url = new URL(value);
  const data = postData.get(url.pathname.split("/").at(-1));
  if (url.hostname === "t.co") {
    shortRequests++;
    return { code: 403, type: "text/plain", body: "" };
  }
  if (url.hostname === "x.com" && data) return {
    code: 200, type: "application/json", body: JSON.stringify({ data: { entities: { urls: [data] } } })
  };
  if (demos.has(url.href)) {
    return { code: 200, type: "text/html; charset=utf-8", body: demos.get(url.href).html };
  }
  return { code: 200, type: "text/html; charset=utf-8", body: url.hostname === "x.com" ? xFixture : fixture };
}

async function permissionFixture(browser, global = false) {
  const path = join(temporary, browser + (global ? "-global" : "-permission") + "-fixture");
  await cp(join(build, browser), path, { recursive: true });
  if (browser === "chrome" && env.TRACKERCUT_SCREENSHOT_EN) {
    await rm(join(path, "_locales", "fr"), { recursive: true });
  }
  const file = join(path, "manifest.json");
  const manifest = JSON.parse(await readFile(file, "utf8"));
  // Model an already granted origin so the test can drive actual registration in headless browsers.
  const selected = global ? "declarativeNetRequestWithHostAccess" : "scripting";
  manifest.permissions.push(selected);
  manifest.optional_permissions = manifest.optional_permissions.filter(permission => permission !== selected);
  if (global) {
    manifest.host_permissions = ["https://*/*", "http://*/*"];
    // Exercise the same generated shopping rules against local HTTP traffic.
    const rules = JSON.parse(await readFile(new URL("../tracker-rules.json", import.meta.url), "utf8"));
    rules.sites[0].domains.push("127.0.0.1");
    rules.sites[1].domains.push("localhost");
    await writeFile(join(path, "navigation-rules.js"), `const tcNavigationRules = ${JSON.stringify(navigationRules(rules))};`);
  } else {
    manifest.host_permissions = ["https://x.com/*", "https://example.org/*"];
  }
  await writeFile(file, JSON.stringify(manifest));
  return path;
}

async function chromeReviewPath() {
  const path = join(build, "chrome");
  if (!env.TRACKERCUT_SCREENSHOT_EN) return path;
  const english = join(temporary, "chrome-english-review");
  await cp(path, english, { recursive: true });
  // Exercise the English fallback on a host whose UI language may be French.
  await rm(join(english, "_locales", "fr"), { recursive: true });
  return english;
}

await Promise.resolve().then(async () => {
  if (browsers.includes("chrome")) await testChrome();
  if (browsers.includes("firefox")) await testFirefox();
}).finally(async () => {
  networkServer.closeAllConnections();
  await new Promise(resolve => networkServer.close(resolve));
  await rm(temporary, { recursive: true, force: true });
});

function protocol(send) {
  let id = 0;
  const pending = new Map();
  const events = new Map();
  return {
    call(method, params = {}, sessionId) {
      return new Promise((resolve, reject) => {
        const key = ++id;
        const timer = setTimeout(() => {
          pending.delete(key);
          reject(new Error(method + " timed out"));
        }, 12000);
        pending.set(key, { resolve, reject, timer });
        send({ id: key, method, params, ...(sessionId && { sessionId }) });
      });
    },
    on(method, handler) { events.set(method, handler); },
    receive(message) {
      if (message.id) {
        const operation = pending.get(message.id);
        if (!operation) return;
        pending.delete(message.id);
        clearTimeout(operation.timer);
        if (message.error) operation.reject(new Error(JSON.stringify(message)));
        else operation.resolve(message.result);
      } else {
        const handler = events.get(message.method);
        if (handler) Promise.resolve(handler(message.params, message.sessionId)).catch(console.error);
      }
    }
  };
}

async function until(callback) {
  for (let count = 0; count < 50; count++) {
    const result = await callback();
    if (result) return result;
    await delay(100);
  }
  throw new Error("Browser state did not settle");
}

async function finish(child) {
  if (child.exitCode !== null || child.signalCode !== null) return;
  const closed = once(child, "exit");
  child.kill();
  await Promise.race([closed, delay(1000).then(() => child.kill("SIGKILL"))]);
}

async function verifyPage(evaluate, click) {
  assert.equal(await until(() => evaluate("document.querySelector('#original')?.href")),
    clean + "#section");
  assert.equal(await evaluate("document.querySelector('#plain').textContent"), "https://example.org/article");
  assert.equal(await evaluate("document.querySelector('#split').textContent"), "https://example.org/rapport?x=7");
  assert.equal(await evaluate("document.querySelector('#split b').textContent"), "x=7");
  assert.equal(await evaluate("document.querySelector('#user').textContent"),
    "https://example.org/question?utm_source=chatgpt.com");
  await evaluate(`(document.querySelector("#dynamic").textContent = "${tracked}", true)`);
  await until(async () => (await evaluate("document.querySelector('#dynamic').textContent")) === clean);

  await click("#rewrite");
  assert.equal(await evaluate("document.body.dataset.clicked"), "true");
  assert.equal(await evaluate("document.body.dataset.setter"), clean);
  assert.equal(await evaluate("document.body.dataset.attribute"), clean);
}

async function verifyX(evaluate) {
  const label = selector => evaluate(`document.querySelector(${JSON.stringify(selector + " [data-liens-clairs-label]")})?.textContent`);
  assert.equal(await until(() => label("#title")), "https://example.org/guide");
  assert.equal(await until(() => label("#meta")), "https://example.org/rapport?lang=fr");
  assert.equal(await until(() => label("#card")), "https://example.org/source-officielle#data");
  assert.equal(await until(() => label("#preloaded")), "https://example.org/precharge");
  for (const id of ["unknown", "invalid", "ignored", "lookalike"]) assert.equal(await label("#" + id) ?? null, null);
  assert.equal(await evaluate("document.querySelector('#meta').href"), "https://t.co/meta1");
  assert.equal(await evaluate("document.querySelector('#meta').getAttribute('aria-label')"),
    "https://example.org/rapport?lang=fr");
  assert.equal(await evaluate("getComputedStyle(document.querySelector('#meta > span:first-child')).display"), "none");
  assert.equal(await evaluate("document.querySelector('#card em').textContent"), "Aperçu de la source");
  assert.equal(await evaluate("document.querySelector('#direct').getAttribute('href')"), "/info?language=fr#part");
  assert.equal(await evaluate("document.body.dataset.fetch"), "1");
  assert.equal(await evaluate("document.body.dataset.xhr"), "intact");
  assert.equal(shortRequests, 0);
  await evaluate("window.dispatchEvent(new Event('liens-clairs-stop-x'))");
  assert.equal(await label("#meta") ?? null, null);
  assert.equal(await evaluate("document.querySelector('#meta').getAttribute('aria-label')"), null);
}

async function verifyGeneric(navigate, evaluate, click) {
  await navigate("https://example.org/fixture?active");
  await until(async () => (await evaluate("document.querySelector('#plain')?.textContent")) ===
    "https://example.org/article");
  await click("#copy");
  await until(() => evaluate("document.body.dataset.copied"));
  assert.equal(await evaluate("navigator.clipboard.readText()"), clean);
  await click("#rewrite");
  assert.equal(await evaluate("document.body.dataset.setter"), clean);
}

async function verifyNavigation(navigate, evaluate) {
  const local = "http://127.0.0.1:" + networkPort;
  const localhost = "http://localhost:" + networkPort;
  const cases = [
    [local + "/notes?utm_source=test&lang=en#data", local + "/notes?lang=en#data"],
    [local + "/dp/DEMO?tag=test-21&th=1&gclid=demo", local + "/dp/DEMO?th=1"],
    [localhost + "/itm/123?var=45&campid=1&fbclid=demo", localhost + "/itm/123?var=45"],
    [local + "/download?X-Amz-Signature=demo&gclid=demo", local + "/download?X-Amz-Signature=demo&gclid=demo"]
  ];
  for (const [start, expected] of cases) {
    const count = received.length;
    await navigate(start);
    try {
      await until(async () => (await evaluate("location.href")) === expected);
    } catch {
      assert.equal(await evaluate("location.href"), expected);
    }
    const { pathname, search } = new URL(expected);
    const requests = received.slice(count).filter(url => url.split("?")[0] === pathname);
    assert.deepEqual(requests, [pathname + search]);
  }
}
async function testChrome() {
  const child = spawn(env.TRACKERCUT_CHROME, [
    "--headless", "--disable-background-networking", "--no-first-run", "--lang=en-US",
    "--remote-debugging-pipe", "--enable-unsafe-extension-debugging",
    "--user-data-dir=" + join(temporary, "chrome"), "about:blank"
  ], { stdio: ["ignore", "ignore", "ignore", "pipe", "pipe"] });
  const api = protocol(message => child.stdio[3].write(JSON.stringify(message) + "\0"));
  let incoming = "";
  child.stdio[4].setEncoding("utf8");
  child.stdio[4].on("data", chunk => {
    incoming += chunk;
    const parts = incoming.split("\0");
    incoming = parts.pop();
    for (const part of parts) api.receive(JSON.parse(part));
  });
  try {
    const { product } = await api.call("Browser.getVersion");
    const original = await api.call("Extensions.loadUnpacked", { path: await chromeReviewPath() });
    const { targetId } = await api.call("Target.createTarget", { url: "about:blank" });
    const { sessionId } = await api.call("Target.attachToTarget", { targetId, flatten: true });
    const call = (method, params) => api.call(method, params, sessionId);
    await call("Page.enable");
    await call("Fetch.enable", { patterns: mockedHosts.map(host =>
      ({ urlPattern: "https://" + host + "/*" })) });
    api.on("Fetch.requestPaused", (event, session) => {
      const { code, type, body } = mockResponse(event.request.url);
      return api.call("Fetch.fulfillRequest", {
        requestId: event.requestId, responseCode: code,
        responseHeaders: [{ name: "Content-Type", value: type }],
        body: Buffer.from(body).toString("base64")
      }, session);
    });
    await api.call("Browser.grantPermissions", { origin, permissions: ["clipboardReadWrite", "clipboardSanitizedWrite"] });
    await api.call("Browser.grantPermissions", { origin: "https://example.org", permissions: ["clipboardReadWrite", "clipboardSanitizedWrite"] });
    const navigate = url => call("Page.navigate", { url });
    await navigate(origin + "/fixture");
    const evaluate = async expression => {
      const response = await call("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true, userGesture: true });
      if (response.exceptionDetails) throw new Error(JSON.stringify(response.exceptionDetails));
      return response.result.value;
    };
    const click = selector => evaluate(`document.querySelector(${JSON.stringify(selector)}).click(); true`);
    async function openPopup(extensionId) {
      const url = await evaluate("location.href");
      const { targetInfos: tabs } = await api.call("Target.getTargets", { filter: [{ type: "tab" }] });
      const tab = tabs.find(entry => entry.url === url);
      assert.ok(tab, "Could not find the current tab");
      await api.call("Extensions.triggerAction", { id: extensionId, targetId: tab.targetId });
      const popup = await until(async () => {
        const { targetInfos } = await api.call("Target.getTargets");
        return targetInfos.find(target => target.url === `chrome-extension://${extensionId}/popup.html`);
      });
      const { sessionId } = await api.call("Target.attachToTarget", { targetId: popup.targetId, flatten: true });
      const popupCall = (method, params) => api.call(method, params, sessionId);
      return {
        call: popupCall,
        evaluate: async expression => {
          const response = await popupCall("Runtime.evaluate", { expression, returnByValue: true, userGesture: true });
          if (response.exceptionDetails) throw new Error(JSON.stringify(response.exceptionDetails));
          return response.result.value;
        },
        close: () => api.call("Target.closeTarget", { targetId: popup.targetId })
      };
    }
    await verifyPage(evaluate, click);
    await click("#copy");
    await until(() => evaluate("document.body.dataset.copied"));
    assert.equal(await evaluate("navigator.clipboard.readText()"), clean);
    await click("#copy-rich");
    await until(() => evaluate("document.body.dataset.richCopied ?? document.body.dataset.richError"));
    assert.equal(await evaluate("document.body.dataset.richCopied"), "true");
    assert.equal(await evaluate("navigator.clipboard.readText()"), clean);
    const html = await evaluate(`(async () => (await (await navigator.clipboard.read())[0].getType("text/html")).text())()`);
    assert.ok(html.includes("Source primaire") && html.includes(clean) && !html.includes("utm_source"), html);
    async function captureDemos(host) {
      if (!visualDirectory) return;
      await call("Emulation.setDeviceMetricsOverride", { width: 1280, height: 800, deviceScaleFactor: 1, mobile: false });
      for (const [url, view] of demos) {
        if (new URL(url).hostname !== host) continue;
        await navigate(url);
        const selector = host === "x.com" ? "#demo-output [data-liens-clairs-label]" : "#demo-output";
        await until(async () => (await evaluate(`document.querySelector(${JSON.stringify(selector)})?.textContent`)) === view.expected);
        const capture = await call("Page.captureScreenshot", { format: "png" });
        await writeFile(join(visualDirectory, view.filename), Buffer.from(capture.data, "base64"));
      }
    }

    if (visualDirectory) {
        await captureDemos("chatgpt.com");
        const popup = await openPopup(original.id);
        const { call: popupCall, evaluate: popupEvaluate } = popup;
        await until(async () => (await popupEvaluate("document.querySelector('#hostname')?.textContent")) === "chatgpt.com");
        await until(async () => (await popupEvaluate("document.querySelector('#state')?.dataset.active")) === "true");
        const { result: width } = await popupCall("Runtime.evaluate", {
          expression: "document.body.getBoundingClientRect().width", returnByValue: true
        });
        assert.ok(width.value >= 280, "The popup collapsed below its readable width");
        assert.equal(await popupEvaluate("document.querySelector('h1').textContent"), "TrackerCut");
        const language = await popupEvaluate("document.documentElement.lang");
        assert.ok(["en", "fr"].includes(language));
        if (env.TRACKERCUT_SCREENSHOT_EN) assert.equal(language, "en");
        await until(async () => (await popupEvaluate("document.querySelector('#web-state').dataset.active")) === "false");
        const cspProbe = "/extension-csp-probe";
        const outbound = await popupCall("Runtime.evaluate", {
          expression: `fetch(${JSON.stringify("http://127.0.0.1:" + networkPort + cspProbe)}).then(() => true, () => false)`,
          awaitPromise: true, returnByValue: true
        });
        assert.equal(outbound.result.value, false);
        assert.equal(received.includes(cspProbe), false);
        const { data } = await popupCall("Page.captureScreenshot", { format: "png" });
        await writeFile(join(visualDirectory, `popup-chatgpt-${language}.png`), Buffer.from(data, "base64"));
        await popupEvaluate(`(() => {
          document.querySelector("details").open = true;
          document.querySelector("#inspect-url").value = "https://www.amazon.fr/dp/DEMO?tag=sample-21&th=1";
          document.querySelector("#inspector").requestSubmit();
        })()`);
        assert.equal(await popupEvaluate("document.querySelector('#inspect-result').value"),
          "https://www.amazon.fr/dp/DEMO?th=1");
        assert.equal(await popupEvaluate("document.querySelector('#inspect-parameters code').textContent"), "tag");
        await delay(220);
        const inspected = await popupCall("Page.captureScreenshot", { format: "png" });
        await writeFile(join(visualDirectory, `popup-inspector-${language}.png`), Buffer.from(inspected.data, "base64"));
        await popup.close();
    }
    await call("Page.navigate", { url: "https://example.org/fixture" });
    await until(async () => (await evaluate("location.hostname")) === "example.org");
    assert.equal(await until(() => evaluate("document.querySelector('#original')?.href")), tracked + "#section");
    await call("Page.navigate", { url: "https://x.com/fixture" });
    assert.equal(await until(() => evaluate("document.querySelector('#title')?.href")), "https://t.co/inline1");
    assert.equal(await evaluate("document.querySelector('[data-liens-clairs-label]') !== null"), false);
    await navigate("https://example.org/fixture?open");
    assert.equal(await evaluate("document.querySelector('#original').href"), tracked + "#section");
    await api.call("Extensions.uninstall", { id: original.id });
    const siteFixture = await api.call("Extensions.loadUnpacked", { path: await permissionFixture("chrome") });
    await delay(500);
    assert.equal(await evaluate("document.querySelector('#original').href"), tracked + "#section");
    await verifyGeneric(navigate, evaluate, click);
    const activePopup = await openPopup(siteFixture.id);
    const siteActive = popup => popup.evaluate("document.querySelector('#state')?.dataset.active");
    const siteDetailIs = (popup, key) => popup.evaluate(
      `document.querySelector('#detail')?.textContent === chrome.i18n.getMessage(${JSON.stringify(key)})`);
    await until(() => siteDetailIs(activePopup, "enabledSite"));
    await activePopup.evaluate("document.querySelector('#toggle').click()");
    // Chromium refuses to remove a required test grant. The cleaner must still stop.
    await until(() => siteDetailIs(activePopup, "failed"));
    await click("#rewrite");
    assert.equal(await evaluate("document.body.dataset.setter"), tracked);
    await activePopup.close();
    const sitePopup = await openPopup(siteFixture.id);
    await until(async () => (await siteActive(sitePopup)) === "false");
    await sitePopup.evaluate("document.querySelector('#toggle').click()");
    await until(() => siteDetailIs(sitePopup, "reload"));
    assert.equal(await siteActive(sitePopup), "true");
    await click("#rewrite");
    assert.equal(await evaluate("document.body.dataset.setter"), tracked);
    if (visualDirectory) {
      const language = await sitePopup.evaluate("document.documentElement.lang");
      const screenshot = await sitePopup.call("Page.captureScreenshot", { format: "png" });
      await writeFile(join(visualDirectory, `popup-site-${language}.png`), Buffer.from(screenshot.data, "base64"));
    }
    await sitePopup.close();
    await verifyGeneric(navigate, evaluate, click);
    await navigate("https://www.amazon.fr/fixture");
    assert.equal(await evaluate("document.querySelector('#original').href"), tracked + "#section");
    await call("Page.navigate", { url: "https://x.com/fixture/status/123" });
    await verifyX(evaluate);
    await captureDemos("x.com");
    await api.call("Extensions.uninstall", { id: siteFixture.id });
    await api.call("Extensions.loadUnpacked", { path: await permissionFixture("chrome", true) });
    await delay(550);
    await verifyNavigation(navigate, evaluate);
    await call("Fetch.disable");
    console.log(product + " · ChatGPT, clipboard, generic site, X, web-wide navigation");
    if (env.TRACKERCUT_LIVE) {
      await call("Page.navigate", { url: "https://x.com/Reuters/status/2050353369177366835" });
      await delay(4800);
      console.log("X public · " + JSON.stringify(await evaluate(`({
        title: document.title,
        links: document.querySelectorAll('a[href*="t.co/"]').length,
        full: Array.from(document.querySelectorAll('[data-liens-clairs-label]'), el => el.textContent)
      })`)));
      await call("Page.navigate", { url: "https://chatgpt.com/share/683c39e8-5fd0-8004-93f0-b3ac9b6ce595" });
      await delay(4800);
      console.log("ChatGPT public · " + JSON.stringify(await evaluate(`({
        title: document.title, answers: document.querySelectorAll('[data-message-author-role="assistant"]').length,
        tracked: document.querySelectorAll('a[href*="utm_source=chatgpt.com"]').length
      })`)));
    }
  } finally {
    await finish(child);
  }
}

async function unusedPort() {
  const server = createServer().listen(0, "127.0.0.1");
  await once(server, "listening");
  const { port } = server.address();
  await new Promise(resolve => server.close(resolve));
  return port;
}

async function testFirefox() {
  const port = await unusedPort();
  const websocketPort = await unusedPort();
  const driver = spawn(env.TRACKERCUT_GECKO, ["--port", String(port), "--websocket-port", String(websocketPort)], {
    stdio: env.TRACKERCUT_DEBUG ? "inherit" : "ignore"
  });
  const request = async (path, method = "GET", body) => {
    const response = await fetch(`http://127.0.0.1:${port}${path}`, {
      method, headers: { "Content-Type": "application/json" }, signal: AbortSignal.timeout(20000),
      ...(body && { body: JSON.stringify(body) })
    });
    const { value } = await response.json();
    if (!response.ok) throw new Error(JSON.stringify(value));
    return value;
  };
  let sessionId;
  let socket;
  try {
    await until(() => request("/status").catch(() => null));
    const session = await request("/session", "POST", { capabilities: { alwaysMatch: {
      browserName: "firefox",
      webSocketUrl: true,
      "moz:firefoxOptions": { binary: env.TRACKERCUT_FIREFOX, args: ["-headless"], prefs: {
        "dom.events.testing.asyncClipboard": true
      } }
    } } });
    sessionId = session.sessionId;
    const command = (path, method, body) => request("/session/" + sessionId + path, method, body);
    const install = async (name, path) => {
      const addon = join(temporary, name + ".zip");
      execFileSync("zip", ["-qr", addon, "."], { cwd: path });
      return command("/moz/addon/install", "POST", { path: addon, temporary: true });
    };
    const original = await install("trackercut", join(build, "firefox"));

    socket = new WebSocket(session.capabilities.webSocketUrl);
    const opened = new Promise((resolve, reject) => {
      socket.addEventListener("open", resolve, { once: true });
      socket.addEventListener("error", reject, { once: true });
    });
    await opened;
    const bidi = protocol(message => socket.send(JSON.stringify(message)));
    socket.addEventListener("message", event => bidi.receive(JSON.parse(event.data)));
    await bidi.call("session.subscribe", { events: ["network.beforeRequestSent"] });
    await bidi.call("network.addIntercept", {
      phases: ["beforeRequestSent"],
      urlPatterns: mockedHosts.map(hostname => ({ type: "pattern", protocol: "https", hostname }))
    });
    bidi.on("network.beforeRequestSent", event => {
      if (!event.isBlocked) return;
      const { code, type, body } = mockResponse(event.request.url);
      return bidi.call("network.provideResponse", {
        request: event.request.request,
        statusCode: code,
        headers: [{ name: "Content-Type", value: { type: "string", value: type } }],
        body: { type: "base64", value: Buffer.from(body).toString("base64") }
      });
    });
    const navigate = url => command("/url", "POST", { url });
    await navigate(origin + "/fixture");
    const evaluate = expression => command("/execute/sync", "POST", { script: `return (${expression});`, args: [] });
    const click = async selector => {
      const result = await command("/element", "POST", { using: "css selector", value: selector });
      const id = result["element-6066-11e4-a52e-4f735466cecf"];
      await command("/element/" + id + "/click", "POST", {});
    };
    await verifyPage(evaluate, click);
    await click("#copy");
    await until(() => evaluate("document.body.dataset.copied"));
    assert.equal(await evaluate("navigator.clipboard.readText()"), clean);
    await click("#copy-rich");
    await until(() => evaluate("document.body.dataset.richCopied ?? document.body.dataset.richError"));
    assert.equal(await evaluate("document.body.dataset.richCopied"), "true");
    assert.equal(await evaluate("navigator.clipboard.readText()"), clean);
    const html = await evaluate(`(async () => (await (await navigator.clipboard.read())[0].getType("text/html")).text())()`);
    assert.ok(html.includes("Source primaire") && html.includes(clean) && !html.includes("utm_source"), html);
    await command("/url", "POST", { url: "https://example.org/fixture" });
    assert.equal(await evaluate("document.querySelector('#original').href"), tracked + "#section");
    await command("/url", "POST", { url: "https://x.com/fixture" });
    assert.equal(await evaluate("document.querySelector('[data-liens-clairs-label]') !== null"), false);
    await navigate("https://example.org/fixture?open");
    assert.equal(await evaluate("document.querySelector('#original').href"), tracked + "#section");
    await command("/moz/addon/uninstall", "POST", { id: original });
    const siteFixture = await install("trackercut-domain", await permissionFixture("firefox"));
    await delay(500);
    assert.equal(await evaluate("document.querySelector('#original').href"), tracked + "#section");
    await verifyGeneric(navigate, evaluate, click);
    await navigate("https://www.amazon.fr/fixture");
    assert.equal(await evaluate("document.querySelector('#original').href"), tracked + "#section");
    await command("/url", "POST", { url: "https://x.com/fixture/status/123" });
    await verifyX(evaluate);
    await command("/moz/addon/uninstall", "POST", { id: siteFixture });
    await install("trackercut-global", await permissionFixture("firefox", true));
    await delay(550);
    await verifyNavigation(navigate, evaluate);
    console.log("Firefox " + session.capabilities.browserVersion +
      " · ChatGPT, clipboard, generic site, X, web-wide navigation");
  } finally {
    socket?.close();
    if (sessionId) await request("/session/" + sessionId, "DELETE").catch(() => {});
    await finish(driver);
  }
}
