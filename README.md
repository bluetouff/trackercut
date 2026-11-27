# TrackerCut

<img src="extension/icon128.png" width="88" height="88" alt="TrackerCut icon">

A Chrome and Firefox extension for removing tracking parameters from links. It cleans URLs in place, shows you which parameters it removed, and runs entirely in your browser.

[Français](README.fr.md) · [Privacy policy](PRIVACY.md) · [MIT license](LICENSE)

## What it does

- **ChatGPT** · Cleans clickable links, URLs shown as text or in code blocks, and URLs copied from a reply.
- **Sites you select** · Cleans links, standalone URLs in code blocks, and URLs copied through the site's copy controls. Works on AI assistants, social networks, shops and ordinary websites.
- **Across the web** · An optional mode that strips recognized tracking parameters from page URLs before navigation, even when you paste a URL into the address bar. It uses browser rules and asks for your permission to access HTTP and HTTPS sites.
- **X** · On an enabled site, shows the full address behind t.co when X provides it. Opening the link keeps X’s safety checks.
- **Inspect a link** · Paste an address into the toolbar panel. TrackerCut shows which parameters it would remove and the resulting address, without opening it.

The rules cover standard campaign tags and click IDs, including `utm_source`, `gclid` and `fbclid`. Store-specific rules cover Amazon’s tracking `tag` and eBay Partner Network parameters. Product variants, fragments, and other parameters are preserved. Recognized signature and sign-in markers cause the link to be left intact. [Tracking rules and sources](RULES.md)

## Screenshots

<img src="publication/screenshots/popup-chatgpt-en.png" width="340" alt="TrackerCut toolbar showing ChatGPT active and web-wide navigation off">
<img src="publication/screenshots/popup-inspector-en.png" width="340" alt="TrackerCut's local inspector removing an Amazon tracking tag and preserving the product variant">

The toolbar and inspector are captured from Chrome. The demos below use test pages so the changes can be seen without exposing anyone’s conversations or browsing data.

![TrackerCut cleans a URL in a ChatGPT response](publication/screenshots/chatgpt-en.png)

![TrackerCut shows the destination behind a t.co URL on X](publication/screenshots/x-en.png)

## Install for local testing

1. Build the packages with the command below.
2. In **Chrome**, open `chrome://extensions`, turn on **Developer mode**, select **Load unpacked**, and choose `build/chrome`.
3. In **Firefox**, open `about:debugging#/runtime/this-firefox`, select **Load Temporary Add-on**, and choose `build/firefox/manifest.json`. Firefox removes the temporary add-on on restart.
4. Reload open tabs. On X, enable the site separately in the toolbar and reload it.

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
