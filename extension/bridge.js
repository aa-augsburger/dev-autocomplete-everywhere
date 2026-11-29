// Monde isolé : relaie les réglages chrome.storage vers le script de page (monde MAIN),
// et fait le lien avec le service worker pour « Ajouter à mes mots ».
(() => {
  const DEFAULTS = {
    enabled: true, vim: true, monacoVim: true, autocomplete: true, acInEditors: true,
    singleLine: false, startMode: "insert", clipboard: true, showBadge: true, minChars: 2,
    acEnter: true, acMonaco: true, acPageWords: true, customWords: "", disabledSites: []
  };
  const send = (s) =>
    document.dispatchEvent(new CustomEvent("vimanywhere:settings", { detail: JSON.stringify(s) }));
  const load = () => {
    try { chrome.storage.sync.get(DEFAULTS, send); } catch (e) { /* contexte invalidé (extension rechargée) */ }
  };
  document.addEventListener("vimanywhere:request", load);
  chrome.storage.onChanged.addListener(load);
  load();

  const notify = (result) =>
    document.dispatchEvent(new CustomEvent("vimanywhere:added", { detail: JSON.stringify(result) }));

  // Raccourci Alt+Maj+A (détecté dans main.js) → service worker
  document.addEventListener("vimanywhere:addwords", (e) => {
    try {
      chrome.runtime.sendMessage({ type: "va-add", text: String(e.detail || "") }, (r) => {
        if (chrome.runtime.lastError) notify({ error: "extension rechargée, recharge la page" });
        else if (r) notify(r);
      });
    } catch (err) { notify({ error: "extension rechargée, recharge la page" }); }
  });

  // Résultat d'un ajout fait par le menu clic droit
  chrome.runtime.onMessage.addListener((m) => {
    if (m && m.type === "va-added") notify(m.result);
  });

  // Clic droit : on repère le mot sous la souris pour l'entrée « Ajouter « mot » à mes mots »
  const W = /[\p{L}\p{N}_$.]/u;
  function wordAt(text, off) {
    let a = off, b = off;
    while (a > 0 && W.test(text[a - 1])) a--;
    while (b < text.length && W.test(text[b])) b++;
    return text.slice(a, b).replace(/^\.+|\.+$/g, "");
  }
  function wordAtPoint(e) {
    const path = e.composedPath ? e.composedPath() : [e.target];
    const el = path[0];
    if (el && (el.tagName === "TEXTAREA" || el.tagName === "INPUT")) {
      if (el.selectionStart !== el.selectionEnd) return { hasSel: true };
      let off = el.selectionStart;
      try {
        const p = document.caretPositionFromPoint && document.caretPositionFromPoint(e.clientX, e.clientY);
        if (p && p.offsetNode === el) off = p.offset;
      } catch (err) {}
      return { word: wordAt(el.value || "", off || 0) };
    }
    if (String(window.getSelection() || "").trim()) return { hasSel: true };
    let node = null, off = 0;
    try {
      const p = document.caretPositionFromPoint && document.caretPositionFromPoint(e.clientX, e.clientY);
      if (p && p.offsetNode && p.offsetNode.nodeType === 3) { node = p.offsetNode; off = p.offset; }
      else {
        const r = document.caretRangeFromPoint && document.caretRangeFromPoint(e.clientX, e.clientY);
        if (r && r.startContainer.nodeType === 3) { node = r.startContainer; off = r.startOffset; }
      }
    } catch (err) {}
    return node ? { word: wordAt(node.data, off) } : {};
  }
  const report = (e) => {
    if (e.type === "mousedown" && e.button !== 2) return;
    try { chrome.runtime.sendMessage({ type: "va-ctx", ...wordAtPoint(e) }); } catch (err) {}
  };
  window.addEventListener("mousedown", report, true);
  window.addEventListener("contextmenu", report, true);
})();
