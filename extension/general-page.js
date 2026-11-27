"use strict";

(() => {
  const installed = Symbol.for("trackercut.site-page");
  if (globalThis[installed]) return;
  const stop = installPageHooks({ links: true });
  globalThis[installed] = true;
  window.addEventListener("trackercut-stop-page", () => {
    stop();
    delete globalThis[installed];
  }, { once: true });
})();
