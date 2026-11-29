const { JSDOM } = require("jsdom");
const fs = require("fs");
const path = require("path");
const src = fs.readFileSync(path.join(__dirname, "..", "extension", "main.js"), "utf8");
let fails = 0;
function run(name, text, cursor, keys, expText, expCur, opts = {}) {
  const dom = new JSDOM(`<textarea id=t></textarea>`, { runScripts: "outside-only", pretendToBeVisual: true });
  const w = dom.window;
  w.document.execCommand = () => false;
  w.navigator.clipboard = { writeText: () => Promise.resolve() };
  w.eval(src);
  w.document.dispatchEvent(new w.CustomEvent("vimanywhere:settings", { detail: JSON.stringify({ startMode: "normal", ...opts }) }));
  const t = w.document.getElementById("t");
  t.value = text; t.focus(); t.setSelectionRange(cursor, cursor);
  const toks = keys.match(/<[^>]+>|./gs);
  for (const k of toks) {
    let key = k, init = { bubbles: true, cancelable: true };
    const map = { "<Esc>": "Escape", "<CR>": "Enter", "<BS>": "Backspace", "<Tab>": "Tab" };
    if (map[k]) key = map[k]; else if (/^<C-(.)>$/.test(k)) { key = k[3]; init.ctrlKey = true; }
    const ev = new w.KeyboardEvent("keydown", { key, ...init });
    const notPrevented = t.dispatchEvent(ev);
    if (notPrevented && key.length === 1) { // simulate typing in insert mode
      const s = t.selectionStart, e = t.selectionEnd; t.setRangeText(key, s, e, "end");
    }
  }
  const got = t.value, cur = Math.min(t.selectionStart, t.selectionEnd);
  const ok = got === expText && (expCur == null || cur === expCur);
  if (!ok) { fails++; console.log("FAIL", name, JSON.stringify(got), cur, "expected", JSON.stringify(expText), expCur); }
  else console.log("ok  ", name);
}
const L = "foo bar baz\nqux quux\n";
run("x", "abc", 0, "x", "bc", 0);
run("dw", "foo bar baz", 0, "dw", "bar baz", 0);
run("dw last word", "foo bar\nbaz", 4, "dw", "foo \nbaz", 3);
run("cw", "foo bar", 0, "cwhi<Esc>", "hi bar", 1);
run("ciw", "foo bar baz", 5, "ciwX<Esc>", "foo X baz", 4);
run("dd", L, 0, "dd", "qux quux\n", 0);
run("dd last", "a\nb", 2, "dd", "a", 0);
run("2dd", "a\nb\nc", 0, "2dd", "c", 0);
run("yyp", "a\nb", 0, "yyp", "a\na\nb", 2);
run("D", "hello world", 5, "D", "hello", 4);
run("d$ empty line", "a\n\nb", 2, "d$", "a\n\nb", 2);
run("A", "abc", 0, "Ade<Esc>", "abcde", 4);
run("o indent", "  if x:", 0, "oy<Esc>", "  if x:\n    y", 12);
run("dot", "a b c d", 0, "dw.", "c d", 0);
run("dot insert", "x\nx", 0, "Ahi<Esc>j.", "xhi\nxhi", null);
run("di(", "f(a, b)", 3, "di(", "f()", 2);
run("ci\"", 'x = "hello"', 0, 'ci"yo<Esc>', 'x = "yo"', 6);
run("da{ multi", "if {\n  a\n}\nz", 6, "di{", "if {\n}\nz", null);
run("f/;", "a,b,c,d", 0, "f,;x", "a,bc,d", null);
run("dt)", "f(abc)", 2, "dt)", "f()", 2);
run("J", "a\n   b", 0, "J", "a b", 1);
run("visual d", "hello world", 0, "vlld", "lo world", 0);
run("V y P", "a\nb", 2, "VykP", "b\na\nb", 0);
run(">>", "a", 0, ">>", "    a", 4);
run("gUiw", "foo bar", 0, "gUiw", "FOO bar", 0);
run("~", "abc", 0, "~~", "ABc", 2);
run("r", "abc", 1, "rX", "aXc", 1);
run("p char", "ab", 0, "ylp", "aab", 1);
run("G", "a\nb\nc", 0, "Gx", "a\nb\n", null);
run("gg", "a\nb\nc", 4, "ggx", "\nb\nc", 0);
run("3w", "a b c d e", 0, "3wx", "a b c  e", 6);
run("e", "foo bar", 0, "ex", "fo bar", 2);
run("b", "foo bar", 6, "bx", "foo ar", 4);
run("cc", "  abc\nd", 3, "ccx<Esc>", "  x\nd", 2);
run("%", "(a(b)c)", 0, "%x", "(a(b)c", null);
run("count x", "abcdef", 0, "3x", "def", 0);
run("insert esc moves left", "abc", 3, "Z<Esc>x", "abc", null, { startMode: "insert" });
run("search", "foo bar foo", 0, "/", "foo bar foo", 0);
run("*", "foo bar foo", 0, "*x", "foo bar oo", 8);
run("u textarea no crash", "abc", 0, "xu", "bc", null);

// ── Autocomplétion ──
function acTest(name, text, typed, settings, check, pageHtml = "") {
  return new Promise((resolve) => {
    const dom = new JSDOM(`${pageHtml}<textarea id=t></textarea>`, { runScripts: "outside-only", pretendToBeVisual: true });
    const w = dom.window; w.document.execCommand = () => false;
    Object.defineProperty(w.HTMLElement.prototype, "innerText", { get() { return this.textContent; } });
    w.eval(src);
    if (settings) w.document.dispatchEvent(new w.CustomEvent("vimanywhere:settings", { detail: JSON.stringify(settings) }));
    const t = w.document.getElementById("t");
    t.value = text; t.focus(); t.setSelectionRange(text.length, text.length);
    if (typed) t.dispatchEvent(new w.KeyboardEvent("keydown", { key: typed, bubbles: true, cancelable: true }));
    else t.dispatchEvent(new w.InputEvent("input", { bubbles: true, inputType: "insertText", data: "o" }));
    setTimeout(() => {
      const host = w.document.querySelector("vim-anywhere-ui");
      const items = host ? [...host.shadowRoot.querySelectorAll(".it")].map((n) => n.firstChild.textContent) : [];
      const press = (key) => t.dispatchEvent(new w.KeyboardEvent("keydown", { key, bubbles: true, cancelable: true }));
      const ok = check(items, press, t);
      if (!ok) { fails++; console.log("FAIL", name, items, JSON.stringify(t.value)); } else console.log("ok  ", name);
      resolve();
    }, 120);
  });
}
(async () => {
  await acTest("ac python Tab", "def f(nums):\n    total = 0\n    to", "o", null,
    (items, press, t) => items[0] === "total" && (press("Tab"), t.value.endsWith("    total")));
  await acTest("ac sql Enter (casse minuscule)", "select nom from eleves\nord", "d", null,
    (items, press, t) => items.includes("order") && (press("Enter"), t.value.endsWith("order")));
  await acTest("ac Enter désactivé", "select nom from eleves\nord", "d", { acEnter: false },
    (items, press, t) => items.length > 0 && (press("Enter"), t.value.endsWith("ord")));
  await acTest("ac mes mots", "select * from et", "t", { customWords: "etudiant, inscription\netudiant.id_etudiant" },
    (items) => items[0] === "etudiant" && items.includes("etudiant.id_etudiant"));
  await acTest("ac mes mots table.colonne", "where id", "d", { customWords: "etudiant.id_etudiant" },
    (items) => items.includes("id_etudiant"));
  await acTest("ac membres après « table. » (mes mots)", "select etudiant.", ".", { customWords: "etudiant.nom etudiant.prenom cours.titre" },
    (items) => items.length === 2 && items.includes("nom") && items.includes("prenom"));
  await acTest("ac membres après « obj. » (code)", "df.groupby(x)\ndf.", ".", null,
    (items) => items[0] === "groupby");
  await acTest("ac mots accentués", "année = 1\nann", "n", null,
    (items, press, t) => items[0] === "année" && (press("Tab"), t.value.endsWith("année")));
  await acTest("ac mots de la page (énoncé)", "select * from ins", "s", null,
    (items) => items.includes("inscriptions"), "<p>Tables : etudiants(id, nom), inscriptions(id_etudiant, id_cours)</p>");
  await acTest("ac mots de la page désactivés", "select * from ins", "s", { acPageWords: false },
    (items) => !items.includes("inscriptions"), "<p>Tables : inscriptions</p>");
  await acTest("ac déclenché par l'événement input", "total = 1\nto", "", null,
    (items) => items[0] === "total");
  await acTest("ac garde le défilement / 15 résultats max", Array.from({ length: 30 }, (_, i) => "var" + i).join(" ") + "\nva", "r", null,
    (items) => items.length === 15);
  await shortcutTest();
  await backgroundTest();
  console.log(fails ? fails + " échec(s)" : "tous les tests passent");
  process.exit(fails ? 1 : 0);
})();

// ── Raccourci Alt+Maj+A ──
function shortcutTest() {
  return new Promise((resolve) => {
    const dom = new JSDOM(`<textarea id=t></textarea>`, { runScripts: "outside-only", pretendToBeVisual: true });
    const w = dom.window; w.document.execCommand = () => false; w.eval(src);
    const t = w.document.getElementById("t");
    t.value = "select * from etudiant.nom where"; t.focus(); t.setSelectionRange(17, 17);
    let got = null;
    w.document.addEventListener("vimanywhere:addwords", (e) => (got = e.detail));
    t.dispatchEvent(new w.KeyboardEvent("keydown", { key: "A", code: "KeyA", altKey: true, shiftKey: true, bubbles: true, cancelable: true }));
    if (got !== "etudiant.nom") { fails++; console.log("FAIL raccourci Alt+Maj+A", got); } else console.log("ok   raccourci Alt+Maj+A (mot sous le curseur)");
    resolve();
  });
}

// ── Service worker : enregistrement des mots ──
async function backgroundTest() {
  const vm = require("vm");
  const store = { customWords: "etudiant" };
  const listeners = {};
  const ev = (name) => ({ addListener: (f) => (listeners[name] = f) });
  const chrome = {
    contextMenus: { removeAll: (cb) => cb(), create() {}, update(_, __, cb) { cb && cb(); }, onClicked: ev("click") },
    runtime: { onInstalled: ev("installed"), onStartup: ev("startup"), onMessage: ev("message"), lastError: null },
    storage: { sync: { get: async (d) => ({ ...d, ...store }), set: async (o) => Object.assign(store, o) } },
    action: { setBadgeBackgroundColor() {}, setBadgeText() {} },
    tabs: { sendMessage() {} },
  };
  vm.runInNewContext(fs.readFileSync(path.join(__dirname, "..", "extension", "background.js"), "utf8"), { chrome, setTimeout, console });
  const send = (text) => new Promise((res) => listeners.message({ type: "va-add", text }, { tab: { id: 1 } }, res));
  const r1 = await send("SELECT nom, etudiant FROM inscription;");
  const r2 = await send("nom");
  const ok = r1.added.join() === "SELECT,nom,FROM,inscription" && store.customWords === "etudiant\nSELECT nom FROM inscription" && r2.added.length === 0;
  if (!ok) { fails++; console.log("FAIL service worker", r1, r2, JSON.stringify(store.customWords)); } else console.log("ok   service worker : ajout sans doublons");
}
