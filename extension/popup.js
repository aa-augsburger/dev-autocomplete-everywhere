(async () => {
  const s = await chrome.storage.sync.get(VA_DEFAULTS);
  const save = (patch) => chrome.storage.sync.set(patch);

  document.querySelectorAll("[data-k]").forEach((el) => {
    const k = el.dataset.k;
    if (el.type === "checkbox") el.checked = !!s[k];
    else el.value = s[k];
    el.addEventListener("change", () => {
      let v = el.type === "checkbox" ? el.checked : el.value;
      if (el.type === "number") v = Math.max(1, Math.min(6, parseInt(v, 10) || 2));
      save({ [k]: v });
    });
  });

  // « Mes mots »
  const ta = document.getElementById("words"), wc = document.getElementById("wc");
  const countWords = (v) => v.split(/[\s,;]+/).filter(Boolean).length;
  const showCount = () => { const n = countWords(ta.value); wc.textContent = n ? n + " mot" + (n > 1 ? "s" : "") : ""; };
  ta.value = s.customWords || ""; showCount();
  // mots ajoutés pendant que le menu est ouvert (clic droit, Alt+Maj+A)
  chrome.storage.onChanged.addListener((ch) => {
    if (ch.customWords && document.activeElement !== ta) { ta.value = ch.customWords.newValue || ""; showCount(); }
  });
  let t = null;
  ta.addEventListener("input", () => {
    showCount();
    clearTimeout(t);
    t = setTimeout(() => {
      save({ customWords: ta.value }).catch(() => { wc.textContent = "trop long pour être synchronisé"; });
    }, 300);
  });

  let host = null;
  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    host = tab && tab.url ? new URL(tab.url).hostname : null;
  } catch (e) {}
  const siteEl = document.getElementById("site");
  const toggle = document.getElementById("siteToggle");
  if (!host) { siteEl.textContent = "cette page"; toggle.disabled = true; return; }
  siteEl.textContent = host;
  toggle.checked = !s.disabledSites.includes(host);
  toggle.addEventListener("change", async () => {
    const cur = (await chrome.storage.sync.get(VA_DEFAULTS)).disabledSites.filter((h) => h !== host);
    if (!toggle.checked) cur.push(host);
    save({ disabledSites: cur });
  });
})();
