const method = { resourceTypes: ["main_frame"], requestMethods: ["get"] };

function protectRule(id, regexFilter) {
  return {
    id, priority: 100,
    condition: { ...method, regexFilter, isUrlFilterCaseSensitive: false },
    action: { type: "allow" }
  };
}

function removalRule(id, priority, key, removeParams, domains) {
  return {
    id, priority,
    condition: {
      ...method,
      regexFilter: `^[^?#]+\\?(?:[^#]*&)?(?:${key}|${key.toUpperCase()})(?:[=&]|$)`,
      isUrlFilterCaseSensitive: true,
      ...(domains && { requestDomains: domains })
    },
    action: { type: "redirect", redirect: { transform: { queryTransform: { removeParams } } } }
  };
}

export function navigationRules(rules) {
  // Keep each exclusion expression within Chromium's compiled regex size limit.
  const keyPatterns = [...rules.protected, "[^#?&=]*%[0-9a-f]{2}[^#?&=]*"];
  const exclusions = keyPatterns.map(key => `[?&](?:${key})(?:[=&]|$)`);
  exclusions.push("^https?://[^/?#]*@");
  const removals = [];
  const groups = [{ tracking: rules.tracking }, ...rules.sites];
  for (const { domains, tracking } of groups) {
    const keys = domains ? [...rules.tracking, ...tracking] : tracking;
    const removeParams = [...new Set(keys.flatMap(key => [key, key.toUpperCase()]))];
    for (const key of tracking) {
      removals.push(removalRule(1000 + removals.length, domains ? 2 : 1, key, removeParams, domains));
    }
  }
  return [...exclusions.map((pattern, index) => protectRule(100 + index, pattern)), ...removals];
}
