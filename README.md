# TrackerCut

<img src="extension/icon128.png" width="88" height="88" alt="">

Remove tracking parameters from links you read and share in Chrome and Firefox. TrackerCut cleans URLs in ChatGPT replies on screen and when you copy them. Its local inspector shows what it would remove from a URL and why.

[Français](README.fr.md) · [Article inspector](#review-an-article-before-publishing) · [Permissions](#permissions) · [Comparison](#how-it-compares) · [Screenshots](#screenshots) · [Local install](#install-for-local-testing) · [Privacy](PRIVACY.md) · [Security](SECURITY.md)

## What it does

- **Copy a clean source from ChatGPT.** TrackerCut removes `utm_source=chatgpt.com` from clickable links, URLs in text and code blocks, and URLs in supported plain-text and rich-text copies. The copied URL is cleaned even if you never open it.
- **Choose where it runs.** Enable in-page and clipboard cleaning for a site from the toolbar, then reload the page. On sites such as Claude or DeepSeek, it handles recognized parameters in links, standalone URLs in code blocks, and writes from supported copy buttons.
- **See what gets removed.** Paste an address into the inspector without opening it. For an Amazon link, it identifies `tag` as an affiliate parameter and shows the cleaned URL with `th=1` still in it.
- **Review an entire article.** Open **Inspect an article** from the toolbar and paste Markdown, plain text, or HTML from a CMS such as WordPress. Review each change before copying the result.
- **See where an X link goes.** Enable TrackerCut on X to see the full address when the post already includes that information. The click still goes through `t.co` and keeps X’s safety warnings. [X’s link service](https://help.x.com/en/using-x/url-shortener)

The rules also cover click IDs such as `gclid` and `fbclid` and eBay Partner Network parameters. TrackerCut preserves functional parameters and fragments and leaves URLs with recognized signature or sign-in markers intact. [Tracking rules and sources](RULES.md)

## Permissions

**Web-wide cleaning is off by default.** TrackerCut follows the principle of least privilege. Cleaning ChatGPT or a site you choose takes less access than cleaning every page address you open.

| Mode | Access | What it does |
| --- | --- | --- |
| Default | `chatgpt.com` and `activeTab` | Cleans ChatGPT automatically. Opening the panel grants temporary access to the current tab so TrackerCut can identify the site. |
| One site | Scripting and the selected hostname over HTTP or HTTPS, on request | Cleans supported links and copy actions on that site after you reload it. Subdomains are separate choices. |
| Across the web | All HTTP and HTTPS sites, on request | The browser applies local rules to the top-level page URL, including URLs pasted into the address bar. Page content is read only on ChatGPT and sites you have enabled separately. |

Chrome uses `declarativeNetRequestWithHostAccess` to initialize its rules engine at installation. When you enable **Across the web**, TrackerCut requests access to all HTTP and HTTPS sites and installs the navigation rules. Turning it off clears the rules and revokes that access.

Change either optional mode in the toolbar. Reload a site after turning it off to restore its original page content. TrackerCut has no account, telemetry or remote service, and it never reads the clipboard. [Site activation screenshot](publication/screenshots/popup-site-en.png) · [Privacy policy](PRIVACY.md)

## How it compares

| Tool | What it covers |
| --- | --- |
| Firefox’s built-in Copy Clean Link | A browser command for copying an individual URL without known tracking parameters. TrackerCut also cleans URLs inside supported reply copies that contain surrounding text. [Mozilla](https://support.mozilla.org/en-US/kb/enhanced-tracking-protection-firefox-desktop) |
| ClearURLs | Cleans URLs while browsing, skips some tracking redirects and handles batches of URLs. Its Firefox listing asks for access to all websites at installation. TrackerCut starts with ChatGPT and offers per-site access. [Firefox Add-ons](https://addons.mozilla.org/en-GB/firefox/addon/clearurls/) |
| ChatGPT Copy Cleaner | Cleans text copied from ChatGPT and can remove citation markers. TrackerCut also cleans URLs on screen, including those in code blocks. [Firefox Add-ons](https://addons.mozilla.org/en-US/firefox/addon/chatgpt-copy-cleaner/) |
| Clean Links | Explains the parameters in the current page’s URL. TrackerCut’s inspector takes any HTTP(S) URL you paste, without visiting it. [Edge Add-ons](https://microsoftedge.microsoft.com/addons/detail/clean-links/ijpgpoenffiefnbcbkhgpoejcgallgfg) |
| Twitter Link Deobfuscator | Replaces shortened links on X with direct links. TrackerCut displays the address while keeping the `t.co` click path. [Project README](https://github.com/theAlinP/twitter-link-deobfuscator) |

The comparison reflects documented features. Speed and rule coverage would require testing all tools on the same set of links.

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

## Review an article before publishing

- **Markdown or plain text.** Handles HTTP(S) link and image destinations, reference definitions, autolinks and bare URLs in prose. It leaves code, front matter and raw HTML markup as supplied. It preserves links if an edit would change how Markdown recognizes the destination.
- **HTML.** Handles HTTP(S) `href` values on links and image-map areas. It keeps the source markup and leaves scripts, embedded resources and comments as supplied. For WordPress, use the block editor’s **Code editor** and choose **HTML** in TrackerCut. Links in blocks with URLs in their comment metadata are preserved so the two representations stay in sync. [WordPress block markup](https://developer.wordpress.org/block-editor/getting-started/fundamentals/markup-representation-block/)

The inspector preserves relative URLs and recognized signed or login links. Both formats support documents of up to 250,000 characters. [Regression corpus](test/corpus/README.md#english)

[Markdown in Firefox](publication/screenshots/article-markdown-firefox-en.png) · [WordPress HTML in Chrome](publication/screenshots/article-html-chrome-en.png)

**Draft a report** in the preview prepares an editable note with the hostname, line number and removed parameter names for that case. The URL path, values, and fragment stay in the article. The inspector does not send the draft. [Privacy policy](PRIVACY.md)

The same engine runs from the command line on local UTF-8 files. After building, use the bundled CLI with Node.js 22 or later.

```sh
node build/trackercut-cli.mjs --check --lang en article.md
node build/trackercut-cli.mjs --diff --lang en article.md
node build/trackercut-cli.mjs --diff --lang en article.html
```

`--check` lists affected lines and removed parameter names. `--diff` shows the original and proposed URLs for each change, with its line number. Surrounding text and protected links stay out of the preview. Both commands read files without writing them. The CLI detects HTML from `.html` and `.htm`. Use `--format html` for an HTML export with a different extension. Exit codes are `0` for no proposed changes, `1` for changes, and `2` for an error.

## Build and test

Use Node.js 22 or later. The browser packages and bundled CLI run with their dependencies included.

```sh
npm ci --ignore-scripts
node build.mjs build
node --test test/*.test.mjs
```

The build copies assets, bundles the locked Markdown and HTML parsers and generates the network rules from `tracker-rules.json`. The icons can be regenerated with `python3 make-icons.py`. To package the build, ZIP the contents of each browser directory with `manifest.json` at the root.

The integration test runs in temporary browser profiles. It intercepts test pages locally and uses fixture text in the test profiles' clipboards. Set `TRACKERCUT_CHROME`, `TRACKERCUT_FIREFOX`, and `TRACKERCUT_GECKO` to the executable paths and run `node test/browser.mjs build chrome firefox`. The test needs `zip`. Set `TRACKERCUT_VISUALS` to an existing output directory to generate the screenshots.

Licensed under [MIT](LICENSE).
