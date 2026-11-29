// Monde isolé : lit chrome.storage et transmet les réglages au script de page (monde MAIN).
(() => {
  const DEFAULTS = {
    enabled: true, vim: true, monacoVim: true, autocomplete: true, acInEditors: true,
    singleLine: false, startMode: "insert", clipboard: true, showBadge: true, minChars: 2, acEnter: true, acMonaco: true, customWords: "", disabledSites: []
  };
  const send = (s) =>
    document.dispatchEvent(new CustomEvent("vimanywhere:settings", { detail: JSON.stringify(s) }));
  const load = () => {
    try { chrome.storage.sync.get(DEFAULTS, send); } catch (e) { /* contexte invalidé */ }
  };
  document.addEventListener("vimanywhere:request", load);
  chrome.storage.onChanged.addListener(load);
  load();
})();
