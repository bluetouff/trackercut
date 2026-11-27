# TrackerCut

<img src="extension/icon128.png" width="88" height="88" alt="">

Remove tracking parameters from links in Chrome and Firefox. TrackerCut cleans links you see and copy, and lets you inspect a URL to see what it would remove. It runs entirely in your browser.

[Français](README.fr.md) · [Screenshots](#screenshots) · [Local install](#install-for-local-testing) · [Privacy](PRIVACY.md) · [Security](SECURITY.md)

## What it does

- **ChatGPT** · Cleans clickable links, URLs shown as text or in code blocks, and URLs copied from a reply.
- **Other sites** · Enable an AI assistant such as Claude or DeepSeek, a social network, or a shop from the toolbar. TrackerCut cleans recognized parameters in clickable links, standalone URLs in code blocks, and URLs written by the site's copy controls.
- **X** · Enable the site to see the full address behind a `t.co` link when X supplies it. Opening the link keeps X’s safety checks.
- **Inspect a link** · Paste a URL into the toolbar panel to see the parameters TrackerCut would remove, what they’re used for, and the resulting address. The inspector processes the URL in memory without opening it.

For example, TrackerCut removes `utm_source=chatgpt.com` while preserving `lang=en#details`. It also handles click IDs such as `gclid` and `fbclid`, Amazon's tracking `tag` on supported domains, and eBay Partner Network parameters. It preserves product variants and leaves URLs with recognized signature or sign-in markers intact. [Tracking rules and sources](RULES.md)

## Permissions

**Web-wide cleaning is off by default.** TrackerCut follows the principle of least privilege. Cleaning ChatGPT or a site you choose takes less access than cleaning every page address you open.

| Mode | Access | What it does |
| --- | --- | --- |
| Default | `chatgpt.com` and `activeTab` | Cleans ChatGPT automatically. Opening the panel grants temporary access to the current tab so TrackerCut can identify the site. |
| One site | Scripting and the selected hostname over HTTP or HTTPS, on request | Cleans supported links and copy actions on that site after you reload it. Subdomains are separate choices. |
| Across the web | All HTTP and HTTPS sites, on request | The browser applies local rules to the top-level page URL, including URLs pasted into the address bar. Page content is read only on ChatGPT and sites you have enabled separately. |

Change either optional mode in the toolbar. Reload a site after turning it off to restore its original page content. TrackerCut has no account, telemetry or remote service, and it never reads the clipboard. [Site activation screenshot](publication/screenshots/popup-site-en.png) · [Privacy policy](PRIVACY.md)

## Screenshots

The Chrome panel shows the current site's access and the web-wide setting. The inspector below removes an Amazon affiliate tag and keeps the product variant.

<img src="publication/screenshots/popup-chatgpt-en.png" width="320" alt="TrackerCut panel with ChatGPT cleaning active and web-wide cleaning off">
<img src="publication/screenshots/popup-inspector-en.png" width="320" alt="TrackerCut inspector removing the Amazon tag and preserving the th parameter">

The two page demos use fixtures and the working extension.

![TrackerCut cleans a URL in a ChatGPT response](publication/screenshots/chatgpt-en.png)

![TrackerCut shows the destination behind a t.co URL on X](publication/screenshots/x-en.png)

## Install for local testing

1. Build the packages with the command below.
2. In **Chrome**, open `chrome://extensions`, turn on **Developer mode**, select **Load unpacked**, and choose `build/chrome`.
3. In **Firefox**, open `about:debugging#/runtime/this-firefox`, select **Load Temporary Add-on**, and choose `build/firefox/manifest.json`. Firefox removes the temporary add-on on restart.
4. Reload open ChatGPT tabs. To clean another site, open the TrackerCut panel there, enable it, and reload the page.

Declared minimum versions are Chrome 111 and Firefox 140.

## Build and test

Use Node.js 22 or later. TrackerCut has no runtime dependencies.

```sh
node build.mjs build
node --test test/*.test.mjs
```

The build copies assets, bundles readable scripts and generates the network rules from `tracker-rules.json`. The icons can be regenerated with `python3 make-icons.py`. To package the build, ZIP the contents of each browser directory with `manifest.json` at the root.

The integration test runs in temporary browser profiles. It intercepts test pages locally and uses fixture text in the test profiles' clipboards. Set `TRACKERCUT_CHROME`, `TRACKERCUT_FIREFOX`, and `TRACKERCUT_GECKO` to the executable paths and run `node test/browser.mjs build chrome firefox`. The test needs `zip`. Set `TRACKERCUT_VISUALS` to an existing output directory to generate the screenshots.

Licensed under [MIT](LICENSE).
