"use strict";

(() => {
  const installed = Symbol.for("liens-clairs.general");
  if (globalThis[installed]) return;
  globalThis[installed] = true;
  const extension = globalThis.browser ?? globalThis.chrome;
  const stop = LiensClairsSite.watch();
  function handleMessage(message) {
    if (message?.type !== "liens-clairs-stop") return;
    stop();
    window.dispatchEvent(new Event("liens-clairs-stop-x"));
    delete globalThis[installed];
    extension.runtime.onMessage.removeListener(handleMessage);
  }
  extension.runtime.onMessage.addListener(handleMessage);
})();
