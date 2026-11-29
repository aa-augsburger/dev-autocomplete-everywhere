// Service worker : menu clic droit « Ajouter à mes mots » + enregistrement des mots.

const MENU_SEL = "va-add-selection";
const MENU_WORD = "va-add-word";
const MAX_LEN = 7800; // chrome.storage.sync limite chaque valeur à ~8 Ko

function createMenus() {
  chrome.contextMenus.removeAll(() => {
    chrome.contextMenus.create({ id: MENU_SEL, title: "Ajouter « %s » à mes mots", contexts: ["selection"] });
    chrome.contextMenus.create({ id: MENU_WORD, title: "Ajouter le mot à mes mots", contexts: ["editable", "page"], visible: false });
  });
}
chrome.runtime.onInstalled.addListener(createMenus);
chrome.runtime.onStartup.addListener(createMenus);

// Découpe un texte en mots : séparés par espaces/virgules ; on retire la ponctuation autour
function splitWords(text) {
  return String(text || "")
    .split(/[\s,;()\[\]{}"'`=<>+*\/]+/)
    .map((w) => w.replace(/^[^\p{L}\p{N}_$]+|[^\p{L}\p{N}_$]+$/gu, ""))
    .filter((w) => w && w.length <= 64 && /[\p{L}_$]/u.test(w))
    .slice(0, 100);
}

async function addWords(text) {
  const words = [...new Set(splitWords(text))];
  if (!words.length) return { words: [], added: [], error: "aucun mot valide" };
  const { customWords = "" } = await chrome.storage.sync.get({ customWords: "" });
  const existing = new Set(customWords.split(/[\s,;]+/).filter(Boolean));
  const added = words.filter((w) => !existing.has(w));
  if (!added.length) return { words, added };
  const next = (customWords.trim() ? customWords.replace(/\s+$/, "") + "\n" : "") + added.join(" ");
  if (next.length > MAX_LEN) return { words, added: [], error: "liste pleine (~8 Ko), fais du tri dans le menu" };
  try {
    await chrome.storage.sync.set({ customWords: next });
  } catch (e) {
    return { words, added: [], error: e.message || "erreur de stockage" };
  }
  return { words, added };
}

function flashBadge(tabId, text, color) {
  try {
    chrome.action.setBadgeBackgroundColor({ color, tabId });
    chrome.action.setBadgeText({ text, tabId });
    setTimeout(() => chrome.action.setBadgeText({ text: "", tabId }), 1500);
  } catch (e) {}
}

// Mot sous la souris au moment du clic droit (envoyé par bridge.js)
const lastCtx = new Map();

chrome.runtime.onMessage.addListener((m, sender, reply) => {
  if (!m) return;
  if (m.type === "va-ctx") {
    const tabId = sender.tab && sender.tab.id;
    lastCtx.set(tabId, m);
    chrome.contextMenus.update(MENU_WORD, {
      visible: !!m.word && !m.hasSel,
      title: m.word ? `Ajouter « ${m.word.slice(0, 40)} » à mes mots` : "Ajouter le mot à mes mots",
    }, () => void chrome.runtime.lastError);
    return;
  }
  if (m.type === "va-add") {
    addWords(m.text).then((r) => {
      if (sender.tab) flashBadge(sender.tab.id, r.error ? "!" : r.added.length ? "+" + r.added.length : "=", r.error ? "#d63384" : "#198754");
      reply(r);
    });
    return true; // réponse asynchrone
  }
});

chrome.contextMenus.onClicked.addListener(async (info, tab) => {
  let text = "";
  if (info.menuItemId === MENU_SEL) text = info.selectionText;
  else if (info.menuItemId === MENU_WORD) text = (lastCtx.get(tab && tab.id) || {}).word;
  else return;
  const r = await addWords(text);
  if (!tab) return;
  flashBadge(tab.id, r.error ? "!" : r.added.length ? "+" + r.added.length : "=", r.error ? "#d63384" : "#198754");
  chrome.tabs.sendMessage(tab.id, { type: "va-added", result: r }, { frameId: info.frameId || 0 }, () => void chrome.runtime.lastError);
});
