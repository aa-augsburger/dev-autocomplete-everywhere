// Vim Anywhere + Autocomplete — script de page (monde MAIN)
(() => {
  if (window.__vimAnywhere) return;
  window.__vimAnywhere = true;

  /* ───────────────────────── Réglages ───────────────────────── */
  const DEFAULTS = {
    enabled: true, vim: true, monacoVim: true, autocomplete: true, acInEditors: true,
    singleLine: false, startMode: "insert", clipboard: true, showBadge: true, minChars: 2, acEnter: true, acMonaco: true, acPageWords: true, customWords: "", disabledSites: []
  };
  let S = { ...DEFAULTS };
  let siteOff = false;
  const active = () => S.enabled && !siteOff;
  const IS_MAC = /Mac|iPhone|iPad/.test(navigator.platform);

  document.addEventListener("vimanywhere:settings", (e) => {
    try {
      S = { ...DEFAULTS, ...JSON.parse(e.detail) };
      siteOff = (S.disabledSites || []).includes(location.hostname);
      onSettingsChanged();
    } catch (err) {}
  });
  document.dispatchEvent(new CustomEvent("vimanywhere:request"));

  /* ───────────────────────── Texte ───────────────────────── */
  const T = {
    ls(s, p) { return p <= 0 ? 0 : s.lastIndexOf("\n", p - 1) + 1; },
    le(s, p) { const i = s.indexOf("\n", p); return i < 0 ? s.length : i; },
    lineNo(s, p) { let n = 0; for (let i = s.indexOf("\n"); i >= 0 && i < p; i = s.indexOf("\n", i + 1)) n++; return n; },
    lineStartOf(s, n) { let p = 0; while (n-- > 0) { const i = s.indexOf("\n", p); if (i < 0) return p; p = i + 1; } return p; },
    lineCount(s) { let n = 1; for (let i = s.indexOf("\n"); i >= 0; i = s.indexOf("\n", i + 1)) n++; return n; },
    fnb(s, p) { const a = T.ls(s, p), e = T.le(s, a); let i = a; while (i < e && (s[i] === " " || s[i] === "\t")) i++; return i; },
  };
  const cls = (ch, big) => {
    if (ch === undefined) return -1;
    if (/\s/.test(ch)) return 0;
    if (big) return 1;
    return /[\wÀ-ɏ]/.test(ch) ? 1 : 2;
  };
  function clampN(s, p) {
    p = Math.max(0, Math.min(p, s.length));
    const a = T.ls(s, p), e = T.le(s, p);
    if (p >= e && e > a) p = e - 1;
    return p;
  }
  function wordFwd(s, p, big) {
    const n = s.length; if (p >= n) return n;
    const c = cls(s[p], big);
    if (c > 0) while (p < n && cls(s[p], big) === c) p++;
    while (p < n && cls(s[p], big) === 0) { if (s[p] === "\n" && s[p + 1] === "\n") return p + 1; p++; }
    return p;
  }
  function wordEnd(s, p, big) {
    const n = s.length; p++;
    while (p < n && cls(s[p], big) === 0) p++;
    if (p >= n) return Math.max(0, n - 1);
    const c = cls(s[p], big);
    while (p + 1 < n && cls(s[p + 1], big) === c) p++;
    return p;
  }
  function wordBack(s, p, big) {
    if (p <= 0) return 0; p--;
    while (p > 0 && cls(s[p], big) === 0) { if (s[p] === "\n" && s[p - 1] === "\n") return p; p--; }
    const c = cls(s[p], big);
    while (p > 0 && cls(s[p - 1], big) === c) p--;
    return p;
  }
  function wordEndBack(s, p, big) {
    if (p <= 0) return 0;
    const c0 = cls(s[p], big);
    while (p > 0 && c0 > 0 && cls(s[p - 1], big) === c0) p--;
    p--;
    while (p > 0 && cls(s[p], big) === 0) p--;
    return Math.max(0, p);
  }
  function matchPair(s, p) {
    const e = T.le(s, p), pairs = "()[]{}";
    let i = p; while (i < e && !pairs.includes(s[i])) i++;
    if (i >= e) return null;
    const ch = s[i], k = pairs.indexOf(ch), open = k % 2 === 0, other = pairs[open ? k + 1 : k - 1];
    let d = 0;
    if (open) { for (let j = i; j < s.length; j++) { if (s[j] === ch) d++; else if (s[j] === other && --d === 0) return j; } }
    else { for (let j = i; j >= 0; j--) { if (s[j] === ch) d++; else if (s[j] === other && --d === 0) return j; } }
    return null;
  }
  const BRACKETS = { "(": "()", ")": "()", b: "()", "{": "{}", "}": "{}", B: "{}", "[": "[]", "]": "[]", "<": "<>", ">": "<>" };
  function textObj(s, p, spec) {
    const kind = spec[0], ch = spec.slice(1);
    if (ch === "w" || ch === "W") {
      const big = ch === "W", a0 = T.ls(s, p), e = T.le(s, p);
      if (e === a0) return { from: p, to: p };
      const c = cls(s[p], big); let a = p, b = p + 1;
      while (a > a0 && cls(s[a - 1], big) === c) a--;
      while (b < e && cls(s[b], big) === c) b++;
      if (kind === "a") {
        if (c !== 0) {
          let x = b; while (x < e && cls(s[x], big) === 0) x++;
          if (x > b) b = x; else while (a > a0 && cls(s[a - 1], big) === 0) a--;
        } else {
          const c2 = cls(s[b], big); while (b < e && cls(s[b], big) === c2 && c2 > 0) b++;
        }
      }
      return { from: a, to: b };
    }
    if (BRACKETS[ch]) {
      const [o, c] = BRACKETS[ch];
      let d = 0, i = s[p] === c ? p - 1 : p;
      if (s[p] !== o) {
        for (; i >= 0; i--) { if (s[i] === c) d++; else if (s[i] === o) { if (d === 0) break; d--; } }
        if (i < 0) return null;
      } else i = p;
      const open = i; d = 0; let j = open + 1;
      for (; j < s.length; j++) { if (s[j] === o) d++; else if (s[j] === c) { if (d === 0) break; d--; } }
      if (j >= s.length) return null;
      if (kind === "a") return { from: open, to: j + 1 };
      let from = open + 1, to = j;
      if (s[from] === "\n") { from++; const lc = T.ls(s, j); if (lc >= from && s.slice(lc, j).trim() === "") to = lc; }
      return { from, to: Math.max(from, to) };
    }
    if (ch === '"' || ch === "'" || ch === "`") {
      const a0 = T.ls(s, p), e = T.le(s, p), q = [];
      for (let i = a0; i < e; i++) if (s[i] === ch && s[i - 1] !== "\\") q.push(i);
      for (let k = 0; k + 1 < q.length; k += 2) {
        const a = q[k], b = q[k + 1];
        if (p <= b) {
          if (kind === "i") return { from: a + 1, to: b };
          let to = b + 1; while (to < e && (s[to] === " " || s[to] === "\t")) to++;
          return { from: a, to };
        }
      }
      return null;
    }
    return null;
  }
  function caseX(op, t) {
    if (op === "gu") return t.toLowerCase();
    if (op === "gU") return t.toUpperCase();
    return [...t].map((c) => (c === c.toLowerCase() ? c.toUpperCase() : c.toLowerCase())).join("");
  }
  function detectIndent(s) {
    if (/^\t/m.test(s)) return "\t";
    const m = s.match(/^ +(?=\S)/gm);
    if (m && m.length) { const min = Math.min(...m.map((x) => x.length)); if (min === 2) return "  "; }
    return "    ";
  }
  const esc = (x) => x.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  function reFind(s, p, re, dir) {
    re.lastIndex = 0;
    if (dir > 0) {
      re.lastIndex = Math.min(p + 1, s.length);
      let m = re.exec(s);
      if (!m) { re.lastIndex = 0; m = re.exec(s); }
      return m ? m.index : null;
    }
    let last = null, before = null, m;
    while ((m = re.exec(s))) {
      if (m.index < p) before = m.index;
      last = m.index;
      if (m[0] === "") re.lastIndex++;
    }
    return before ?? last;
  }

  /* ───────────────────────── Registre / état global ───────────────────────── */
  const REG = { text: "", linewise: false };
  const G = { lastSearch: null, lastFind: null, engines: new Set() };
  let SYNTH = false;
  function fireKey(el, key, mods) {
    SYNTH = true;
    try {
      el.dispatchEvent(new KeyboardEvent("keydown", {
        key, bubbles: true, cancelable: true,
        ctrlKey: !!mods.ctrl, metaKey: !!mods.meta, shiftKey: !!mods.shift,
        code: "Key" + key.toUpperCase()
      }));
    } finally { SYNTH = false; }
  }

  /* ───────────────────────── Adaptateurs d'éditeurs ───────────────────────── */
  const CARET_PROPS = ["direction", "boxSizing", "width", "height", "overflowX", "overflowY", "borderTopWidth",
    "borderRightWidth", "borderBottomWidth", "borderLeftWidth", "borderStyle", "paddingTop", "paddingRight",
    "paddingBottom", "paddingLeft", "fontStyle", "fontVariant", "fontWeight", "fontStretch", "fontSize",
    "fontSizeAdjust", "lineHeight", "fontFamily", "textAlign", "textTransform", "textIndent", "textDecoration",
    "letterSpacing", "wordSpacing", "tabSize"];
  function caretCoords(el, pos) {
    const div = document.createElement("div");
    (document.body || document.documentElement).appendChild(div);
    const st = div.style, cs = getComputedStyle(el), isInput = el.nodeName === "INPUT";
    st.whiteSpace = isInput ? "pre" : "pre-wrap";
    if (!isInput) st.wordWrap = "break-word";
    st.position = "absolute"; st.visibility = "hidden"; st.top = "0"; st.left = "-9999px";
    CARET_PROPS.forEach((p) => (st[p] = cs[p]));
    st.overflow = "hidden";
    div.textContent = el.value.substring(0, pos);
    const span = document.createElement("span");
    span.textContent = el.value.substring(pos) || ".";
    div.appendChild(span);
    const r = el.getBoundingClientRect();
    const top = span.offsetTop + parseFloat(cs.borderTopWidth) - el.scrollTop;
    const left = span.offsetLeft + parseFloat(cs.borderLeftWidth) - el.scrollLeft;
    const lh = parseFloat(cs.lineHeight) || parseFloat(cs.fontSize) * 1.3;
    div.remove();
    return { left: r.left + left, top: r.top + top, bottom: r.top + top + lh, lh };
  }

  function textareaAdapter(el) {
    const single = el.nodeName === "INPUT";
    const ad = {
      kind: single ? "input" : "textarea", el, container: el, singleLine: single,
      vimAllowed: () => S.vim && (!single || S.singleLine),
      acAllowed: () => !single,
      focus: () => el.focus({ preventScroll: true }),
      getText: () => el.value,
      getSel: () => el.selectionDirection === "backward"
        ? { anchor: el.selectionEnd, head: el.selectionStart }
        : { anchor: el.selectionStart, head: el.selectionEnd },
      setSel(a, h) {
        if (h >= a) el.setSelectionRange(a, h, "forward"); else el.setSelectionRange(h, a, "backward");
        ad.ensureVisible(h);
      },
      ensureVisible(pos) {
        if (single) return;
        try {
          const c = caretCoords(el, pos), r = el.getBoundingClientRect();
          if (c.top < r.top) el.scrollTop -= r.top - c.top + c.lh;
          else if (c.bottom > r.bottom) el.scrollTop += c.bottom - r.bottom + c.lh;
        } catch (e) {}
      },
      replace(from, to, text, cursor) {
        if (from === to && !text) { if (cursor != null) el.setSelectionRange(cursor, cursor); return; }
        if (document.activeElement !== el) el.focus({ preventScroll: true });
        el.setSelectionRange(from, to);
        let ok = text ? document.execCommand("insertText", false, text) : document.execCommand("delete");
        if (!ok) {
          el.setRangeText(text, from, to, "end");
          el.dispatchEvent(new Event("input", { bubbles: true }));
        }
        if (cursor != null) el.setSelectionRange(cursor, cursor);
      },
      undo: () => document.execCommand("undo"),
      redo: () => document.execCommand("redo"),
      coords: (pos) => caretCoords(el, pos),
      nativePopup: () => false,
    };
    return ad;
  }

  function findCM6View(root) {
    const content = root.querySelector(".cm-content");
    if (!content) return null;
    for (const k of Object.keys(content)) {
      const v = content[k];
      if (!v || typeof v !== "object") continue;
      const cand = [v.view, v.rootView && v.rootView.view, v.root && v.root.view];
      for (const c of cand) if (c && c.state && typeof c.dispatch === "function") return c;
    }
    return null;
  }
  function cm6Adapter(v) {
    return {
      kind: "cm6", el: v.contentDOM, container: v.dom, singleLine: false,
      vimAllowed: () => S.vim, acAllowed: () => S.acInEditors,
      focus: () => v.focus(),
      getText: () => v.state.doc.toString(),
      getSel: () => { const m = v.state.selection.main; return { anchor: m.anchor, head: m.head }; },
      setSel: (a, h) => v.dispatch({ selection: { anchor: a, head: h }, scrollIntoView: true }),
      replace(from, to, text, cursor) {
        const spec = { changes: { from, to, insert: text }, scrollIntoView: true, userEvent: text ? "input.type" : "delete" };
        if (cursor != null) spec.selection = { anchor: cursor };
        v.dispatch(spec);
      },
      undo: () => fireKey(v.contentDOM, "z", IS_MAC ? { meta: true } : { ctrl: true }),
      redo: () => IS_MAC ? fireKey(v.contentDOM, "z", { meta: true, shift: true }) : fireKey(v.contentDOM, "y", { ctrl: true }),
      coords: (pos) => { const c = v.coordsAtPos(pos); return c && { left: c.left, top: c.top, bottom: c.bottom }; },
      nativePopup: () => !!v.dom.querySelector(".cm-tooltip-autocomplete") || !!document.querySelector(".cm-tooltip-autocomplete"),
    };
  }
  function cm5Adapter(cm) {
    const P = (i) => cm.posFromIndex(i), I = (p) => cm.indexFromPos(p);
    return {
      kind: "cm5", lang: () => { const m = cm.getOption("mode"); return typeof m === "string" ? m : m && m.name; },
      el: cm.getInputField(), container: cm.getWrapperElement(), singleLine: false,
      vimAllowed: () => S.vim, acAllowed: () => S.acInEditors,
      focus: () => cm.focus(),
      getText: () => cm.getValue("\n"),
      getSel: () => { const r = cm.listSelections()[0]; return { anchor: I(r.anchor), head: I(r.head) }; },
      setSel: (a, h) => { cm.setSelection(P(a), P(h)); cm.scrollIntoView(P(h)); },
      replace(from, to, text, cursor) {
        cm.replaceRange(text, P(from), P(to), "+input");
        if (cursor != null) cm.setCursor(P(cursor));
      },
      undo: () => cm.undo(), redo: () => cm.redo(),
      coords: (pos) => { const c = cm.charCoords(P(pos), "window"); return { left: c.left, top: c.top, bottom: c.bottom }; },
      nativePopup: () => !!document.querySelector(".CodeMirror-hints"),
    };
  }
  function aceAdapter(ed) {
    const doc = () => ed.session.doc;
    const P = (i) => doc().indexToPosition(i), I = (p) => doc().positionToIndex(p);
    return {
      kind: "ace", lang: () => ed.session.$modeId || "",
      el: ed.textInput && ed.textInput.getElement ? ed.textInput.getElement() : ed.container,
      container: ed.container, singleLine: false,
      vimAllowed: () => S.vim, acAllowed: () => S.acInEditors,
      focus: () => ed.focus(),
      getText: () => ed.session.getValue(),
      getSel: () => ({ anchor: I(ed.selection.getSelectionAnchor()), head: I(ed.selection.getSelectionLead()) }),
      setSel(a, h) {
        const A = P(a), H = P(h);
        ed.selection.moveTo(A.row, A.column);
        if (a !== h) ed.selection.selectTo(H.row, H.column);
        ed.renderer.scrollCursorIntoView(H);
      },
      replace(from, to, text, cursor) {
        const A = P(from), B = P(to);
        if (from !== to) doc().remove({ start: A, end: B });
        if (text) doc().insert(A, text);
        if (cursor != null) { const C = P(cursor); ed.selection.moveTo(C.row, C.column); }
      },
      undo: () => ed.undo(), redo: () => ed.redo(),
      coords: (pos) => {
        const p = P(pos), c = ed.renderer.textToScreenCoordinates(p.row, p.column);
        return { left: c.pageX, top: c.pageY, bottom: c.pageY + ed.renderer.lineHeight };
      },
      nativePopup: () => [...document.querySelectorAll(".ace_autocomplete")].some((n) => n.offsetParent && getComputedStyle(n).display !== "none"),
    };
  }

  const adCache = new WeakMap();
  function cached(key, make) {
    let a = adCache.get(key);
    if (a === undefined) { a = make(); adCache.set(key, a); }
    return a;
  }
  function adapterFor(t) {
    if (!t || t.nodeType !== 1 || UI.owns(t)) return null;
    if (t.closest(".monaco-editor")) return null; // géré par monaco-vim
    const ace = t.closest(".ace_editor");
    if (ace && ace.env && ace.env.editor) {
      return cached(ace, () => {
        const ed = ace.env.editor;
        const h = ed.getKeyboardHandler && ed.getKeyboardHandler();
        if (h && /vim/.test(h.$id || "")) return null; // vim natif déjà actif
        if (S.vim && window.ace && window.ace.require) {
          try { if (window.ace.require("ace/keyboard/vim")) { ed.setKeyboardHandler("ace/keyboard/vim"); return null; } } catch (e) {}
        }
        return aceAdapter(ed);
      });
    }
    const cm5 = t.closest(".CodeMirror");
    if (cm5 && cm5.CodeMirror) {
      return cached(cm5, () => {
        const cm = cm5.CodeMirror;
        if (cm.getOption("keyMap") === "vim") return null;
        const CM = cm.constructor;
        if (S.vim && CM && CM.keyMap && CM.keyMap.vim) { cm.setOption("keyMap", "vim"); return null; }
        return cm5Adapter(cm);
      });
    }
    const cm6 = t.closest(".cm-editor");
    if (cm6) {
      if (cm6.querySelector(".cm-vimMode, .cm-vim-panel") || cm6.classList.contains("cm-vimMode")) return null;
      return cached(cm6, () => { const v = findCM6View(cm6); return v ? cm6Adapter(v) : null; });
    }
    if (t.nodeName === "TEXTAREA" && !t.readOnly && !t.disabled) return cached(t, () => textareaAdapter(t));
    if (t.nodeName === "INPUT" && /^(text|search|url|email|)$/i.test(t.type || "") && !t.readOnly && !t.disabled)
      return cached(t, () => textareaAdapter(t));
    return null;
  }

  /* ───────────────────────── Moteur Vim ───────────────────────── */
  const INC = { incomplete: true };
  const MOTIONS = new Set(["h", "j", "k", "l", "w", "W", "b", "B", "e", "E", "0", "^", "$", "G", "{", "}", "%",
    ";", ",", "n", "N", "*", "#", "+", "-", "_", "|", " ", "<Left>", "<Right>", "<Up>", "<Down>", "<BS>", "<CR>",
    "<Home>", "<End>", "<C-d>", "<C-u>", "<PageDown>", "<PageUp>"]);

  class Vim {
    constructor(a) {
      this.a = a;
      this.mode = S.startMode === "normal" ? "normal" : "insert";
      this.keys = [];
      this.goal = null;
      this.vAnchor = 0; this.vHead = 0;
      this.lastChange = null; this.insSnap = null; this.replaying = false; this.curTokens = null;
      G.engines.add(this);
    }
    get label() {
      const m = { insert: "-- INSERT --", normal: "NORMAL", visual: "-- VISUAL --", vline: "-- V-LINE --" }[this.mode];
      return this.keys.length ? `${m}  ${this.keys.join("")}` : m;
    }
    setMode(m) { this.mode = m; UI.badge(this); }
    cur() { const { anchor, head } = this.a.getSel(); return Math.min(anchor, head); }

    renderN(p) {
      const s = this.a.getText();
      p = clampN(s, p);
      const end = p < s.length && s[p] !== "\n" ? p + 1 : p;
      this.a.setSel(p, end);
    }
    renderV() {
      const s = this.a.getText(), A = this.vAnchor, H = this.vHead;
      if (this.mode === "vline") {
        const lo = Math.min(A, H), hi = Math.max(A, H), a = T.ls(s, lo), b = T.le(s, hi);
        const bb = Math.min(s.length, b + 1);
        if (H >= A) this.a.setSel(a, bb); else this.a.setSel(bb, a);
      } else if (H >= A) this.a.setSel(A, Math.min(s.length, H + 1));
      else this.a.setSel(Math.min(s.length, A + 1), H);
    }
    onFocus() {
      if (this.mode === "normal") this.renderN(this.cur());
      UI.badge(this);
    }
    resync() {
      // après un clic souris
      const { anchor, head } = this.a.getSel();
      if (Math.abs(anchor - head) > 1) {
        this.vAnchor = anchor; this.vHead = head > anchor ? head - 1 : head;
        this.setMode("visual"); this.renderV();
      } else if (this.mode !== "insert") {
        if (this.mode !== "normal") this.setMode("normal");
        this.renderN(Math.min(anchor, head));
      }
    }

    handleKey(key) {
      if (this.mode === "insert") {
        if (key === "<Esc>") { this.exitInsert(); return true; }
        return false;
      }
      if (/^<(D-|A-)/.test(key)) return false;
      if (/^<C-/.test(key) && !/^<C-[rdujk]>$/.test(key)) return false;
      if (key === "<Tab>" || /^<F\d+>$/.test(key)) return false;
      if (key === "<CR>" && this.a.singleLine) return false;
      if (key === "<Esc>") {
        if (this.keys.length) { this.keys = []; UI.badge(this); return true; }
        if (this.mode !== "normal") { this.setMode("normal"); this.renderN(this.vHead); return true; }
        return false; // laisse passer (ex. fermer une modale)
      }
      this.keys.push(key);
      let r = "done";
      try { r = this.exec(this.keys); } catch (err) { console.warn("[vim-anywhere]", err); }
      if (r !== "incomplete") this.keys = [];
      UI.badge(this);
      return true;
    }

    exec(tk) {
      let i = 0;
      const peek = () => { if (i >= tk.length) throw INC; return tk[i]; };
      const next = () => { const t = peek(); i++; return t; };
      const readCount = () => {
        let c = "";
        while (i < tk.length && /^[0-9]$/.test(tk[i]) && !(c === "" && tk[i] === "0")) c += tk[i++];
        if (c !== "" && i >= tk.length) throw INC;
        return c === "" ? null : +c;
      };
      try {
        this.curTokens = tk.slice();
        const c1 = readCount();
        const kStart = i;
        const k = next();
        const s = this.a.getText();
        if (this.mode !== "normal") return this.execVisual(k, c1, next, peek, s, () => { i = kStart; });
        const p = clampN(s, this.cur());

        // opérateurs
        let op = null;
        if (k.length === 1 && "dcy<>".includes(k)) op = k;
        else if (k === "g") { const k2 = peek(); if (k2 === "u" || k2 === "U" || k2 === "~") { next(); op = "g" + k2; } }
        if (op) {
          const c2 = readCount();
          const n = (c1 || 1) * (c2 || 1), cg = c1 != null || c2 != null;
          const k2 = peek();
          if (k2 === op[op.length - 1]) {
            next();
            const last = T.lineStartOf(s, T.lineNo(s, p) + n - 1);
            this.applyOp(op, p, last, true, s, p);
            return this.changed(op);
          }
          const m = this.parseMotion(next, peek, true);
          if (!m) return "done";
          const r = this.rangeFor(op, m, n, cg, p, s);
          if (!r) return "done";
          this.applyOp(op, r.from, r.to, r.lw, s, p);
          return this.changed(op);
        }

        const n = c1 || 1;
        const ls = T.ls(s, p), le = T.le(s, p);
        const lastLine = () => T.lineStartOf(s, T.lineNo(s, p) + n - 1);
        switch (k) {
          case "i": this.enterInsert(p); return "done";
          case "a": this.enterInsert(le > ls ? Math.min(p + 1, le) : p); return "done";
          case "I": this.enterInsert(T.fnb(s, p)); return "done";
          case "A": this.enterInsert(le); return "done";
          case "o": case "O": {
            let ind = s.slice(ls, T.fnb(s, ls));
            if (k === "o" && /[:{[(]\s*$/.test(s.slice(ls, le))) ind += detectIndent(s);
            if (k === "o") { this.a.replace(le, le, "\n" + ind, le + 1 + ind.length); this.enterInsert(le + 1 + ind.length); }
            else { this.a.replace(ls, ls, ind + "\n", ls + ind.length); this.enterInsert(ls + ind.length); }
            return "done";
          }
          case "x": case "<Del>": if (le > ls) this.applyOp("d", p, Math.min(le, p + n), false, s, p); return this.changed("d");
          case "X": if (p > ls) this.applyOp("d", Math.max(ls, p - n), p, false, s, p); return this.changed("d");
          case "s": this.applyOp("c", p, Math.min(le, p + n), false, s, p); return "done";
          case "S": this.applyOp("c", p, lastLine(), true, s, p); return "done";
          case "D": this.applyOp("d", p, T.le(s, lastLine()), false, s, p); return this.changed("d");
          case "C": this.applyOp("c", p, T.le(s, lastLine()), false, s, p); return "done";
          case "Y": this.applyOp("y", p, lastLine(), true, s, p); return "done";
          case "p": case "P": this.put(p, n, k === "P"); return this.changed("p");
          case "r": {
            const ch = next();
            if (ch === "<Esc>" || p + n > le) return "done";
            if (ch === "<CR>") { this.a.replace(p, p + n, "\n"); this.renderN(p + 1); return this.changed("r"); }
            if (ch.length !== 1) return "done";
            this.a.replace(p, p + n, ch.repeat(n)); this.renderN(p + n - 1);
            return this.changed("r");
          }
          case "J": this.join(p, Math.max(2, n)); return this.changed("J");
          case "~": {
            const e = Math.min(le, p + n);
            if (e > p) { this.a.replace(p, e, caseX("g~", s.slice(p, e))); this.renderN(e); }
            return this.changed("~");
          }
          case "u": for (let j = 0; j < n; j++) this.a.undo(); this.renderN(this.cur()); return "done";
          case "<C-r>": for (let j = 0; j < n; j++) this.a.redo(); this.renderN(this.cur()); return "done";
          case ".": this.repeat(); return "done";
          case "v": this.startVisual("visual", p); return "done";
          case "V": this.startVisual("vline", p); return "done";
          case "/": case "?": case ":": UI.prompt(this, k); return "done";
          case "z": case "Z": next(); return "done";
        }
        i = kStart;
        const m = this.parseMotion(next, peek, false);
        if (!m) return "done";
        const r = this.target(m, n, c1 != null, p, s, false);
        if (r) this.moveTo(r, m);
        return "done";
      } catch (e) {
        if (e === INC) return "incomplete";
        throw e;
      }
    }

    execVisual(k, c1, next, peek, s, rewind) {
      const n = c1 || 1, A = this.vAnchor, H = this.vHead;
      const lo = Math.min(A, H), hi = Math.max(A, H), lw = this.mode === "vline";
      const toNormal = () => { this.mode = "normal"; };
      const op = (o, forceLw) => {
        toNormal();
        if (lw || forceLw) this.applyOp(o, lo, hi, true, s, lo);
        else this.applyOp(o, lo, Math.min(s.length, hi + 1), false, s, lo);
        UI.badge(this);
      };
      switch (k) {
        case "v": if (this.mode === "visual") { this.setMode("normal"); this.renderN(H); } else { this.setMode("visual"); this.renderV(); } return "done";
        case "V": if (this.mode === "vline") { this.setMode("normal"); this.renderN(H); } else { this.setMode("vline"); this.renderV(); } return "done";
        case "o": this.vAnchor = H; this.vHead = A; this.renderV(); return "done";
        case "d": case "x": case "<Del>": op("d"); return "done";
        case "X": case "D": op("d", true); return "done";
        case "c": case "s": op("c"); return "done";
        case "S": case "C": case "R": op("c", true); return "done";
        case "y": op("y"); return "done";
        case ">": case "<": toNormal(); this.indent(lo, hi, k === ">" ? 1 : -1, n); UI.badge(this); return "done";
        case "~": op("g~"); return "done";
        case "u": op("gu"); return "done";
        case "U": op("gU"); return "done";
        case "J": toNormal(); this.join(lo, Math.max(2, T.lineNo(s, hi) - T.lineNo(s, lo) + 1)); UI.badge(this); return "done";
        case "p": case "P": {
          const from = lw ? T.ls(s, lo) : lo, to = lw ? T.le(s, hi) : Math.min(s.length, hi + 1);
          const old = s.slice(from, to); let t = REG.text;
          if (lw && t.endsWith("\n")) t = t.slice(0, -1);
          toNormal(); this.a.replace(from, to, t); this.renderN(from + Math.max(0, t.length - 1));
          REG.text = old + (lw ? "\n" : ""); REG.linewise = lw; UI.badge(this);
          return "done";
        }
        case "r": {
          const ch = next(); if (ch.length !== 1) return "done";
          const from = lw ? T.ls(s, lo) : lo, to = lw ? T.le(s, hi) : Math.min(s.length, hi + 1);
          toNormal(); this.a.replace(from, to, s.slice(from, to).replace(/[^\n]/g, ch)); this.renderN(from); UI.badge(this);
          return "done";
        }
        case "i": case "a": {
          const ch = next();
          const o = textObj(s, H, k + ch);
          if (o && o.to > o.from) { this.vAnchor = o.from; this.vHead = o.to - 1; this.renderV(); }
          return "done";
        }
        case ":": case "/": case "?": UI.prompt(this, k); return "done";
      }
      rewind();
      const m = this.parseMotion(next, peek, false);
      if (!m) return "done";
      const r = this.target(m, n, c1 != null, H, s, false);
      if (r) this.moveTo(r, m);
      return "done";
    }

    parseMotion(next, peek, withObj) {
      const k = next();
      if (MOTIONS.has(k)) return { m: k };
      if (k === "g") { const k2 = next(); return ["g", "e", "E", "_"].includes(k2) ? { m: "g" + k2 } : null; }
      if (k.length === 1 && "fFtT".includes(k)) { const c = next(); return c.length === 1 ? { m: k, arg: c } : null; }
      if (withObj && (k === "i" || k === "a")) { const c = next(); return { m: "obj", arg: k + c }; }
      return null;
    }

    target(m, n, cg, p, s, forOp) {
      const ls = T.ls(s, p), le = T.le(s, p);
      const vert = (dir, fnb) => {
        const total = T.lineCount(s);
        let ln = Math.max(0, Math.min(total - 1, T.lineNo(s, p) + dir * n));
        const st = T.lineStartOf(s, ln), e = T.le(s, st);
        if (fnb) return { pos: T.fnb(s, st), lw: true };
        if (this.goal == null) this.goal = p - ls;
        const col = this.goal;
        return { pos: Math.min(st + (col === Infinity ? 1e9 : col), forOp ? e : Math.max(st, e - 1)), lw: true, keepGoal: true };
      };
      let q = p;
      switch (m.m) {
        case "h": case "<Left>": return { pos: Math.max(ls, p - n) };
        case "<BS>": return { pos: Math.max(0, p - n) };
        case "l": case "<Right>": case " ": return { pos: forOp ? Math.min(le, p + n) : Math.min(Math.max(ls, le - 1), p + n) };
        case "j": case "<Down>": return vert(1, false);
        case "k": case "<Up>": return vert(-1, false);
        case "+": case "<CR>": return vert(1, true);
        case "-": return vert(-1, true);
        case "_": n = n - 1; return vert(1, true);
        case "<C-d>": case "<PageDown>": n = 15 * n; return vert(1, false);
        case "<C-u>": case "<PageUp>": n = 15 * n; return vert(-1, false);
        case "w": case "W": for (let j = 0; j < n; j++) q = wordFwd(s, q, m.m === "W"); return { pos: forOp ? q : clampN(s, q) };
        case "b": case "B": for (let j = 0; j < n; j++) q = wordBack(s, q, m.m === "B"); return { pos: q };
        case "e": case "E": for (let j = 0; j < n; j++) q = wordEnd(s, q, m.m === "E"); return { pos: q, inc: true };
        case "ge": case "gE": for (let j = 0; j < n; j++) q = wordEndBack(s, q, m.m === "gE"); return { pos: q, inc: true };
        case "0": case "<Home>": return { pos: ls };
        case "^": return { pos: T.fnb(s, p) };
        case "|": return { pos: Math.min(ls + n - 1, Math.max(ls, le - 1)) };
        case "$": case "<End>": {
          const st = T.lineStartOf(s, T.lineNo(s, p) + n - 1), e = T.le(s, st);
          this.goal = Infinity;
          return forOp ? { pos: e, keepGoal: true } : { pos: Math.max(st, e - 1), keepGoal: true };
        }
        case "gg": return { pos: T.fnb(s, T.lineStartOf(s, cg ? n - 1 : 0)), lw: true };
        case "G": return { pos: T.fnb(s, T.lineStartOf(s, cg ? n - 1 : T.lineCount(s) - 1)), lw: true };
        case "g_": { const st = T.lineStartOf(s, T.lineNo(s, p) + n - 1); let e = T.le(s, st) - 1; while (e > st && /\s/.test(s[e])) e--; return { pos: Math.max(st, e), inc: true }; }
        case "f": case "F": case "t": case "T":
          G.lastFind = { cmd: m.m, ch: m.arg };
          return this.findChar(s, p, m.arg, m.m, n, false);
        case ";": case ",": {
          if (!G.lastFind) return null;
          let cmd = G.lastFind.cmd;
          if (m.m === ",") cmd = { f: "F", F: "f", t: "T", T: "t" }[cmd];
          return this.findChar(s, p, G.lastFind.ch, cmd, n, true);
        }
        case "%": { const j = matchPair(s, p); return j == null ? null : { pos: j, inc: true }; }
        case "}": for (let j = 0; j < n; j++) { const x = s.indexOf("\n\n", T.le(s, q)); q = x < 0 ? s.length : x + 1; } return { pos: forOp ? q : clampN(s, q) };
        case "{": for (let j = 0; j < n; j++) { const a = T.ls(s, q); const x = a >= 2 ? s.lastIndexOf("\n\n", a - 2) : -1; q = x < 0 ? 0 : x + 1; } return { pos: q };
        case "n": case "N": {
          if (!G.lastSearch) return null;
          const pos = reFind(s, p, G.lastSearch.re, G.lastSearch.dir * (m.m === "N" ? -1 : 1));
          return pos == null ? null : { pos };
        }
        case "*": case "#": {
          const o = textObj(s, p, "iw");
          if (!o || o.to <= o.from || cls(s[o.from]) === 0) return null;
          const w = s.slice(o.from, o.to);
          const re = new RegExp((cls(w[0]) === 1 ? "\\b" : "") + esc(w) + (cls(w[w.length - 1]) === 1 ? "\\b" : ""), "g");
          const dir = m.m === "*" ? 1 : -1;
          G.lastSearch = { re, dir };
          const pos = reFind(s, dir > 0 ? o.to - 1 : o.from, re, dir);
          return pos == null ? null : { pos };
        }
      }
      return null;
    }

    findChar(s, p, ch, cmd, n, rep) {
      const ls = T.ls(s, p), le = T.le(s, p), fwd = cmd === "f" || cmd === "t";
      let q = p;
      for (let k = 0; k < n; k++) {
        if (fwd) {
          const start = q + (cmd === "t" && rep && k === 0 ? 2 : 1);
          const i = s.indexOf(ch, start); if (i < 0 || i >= le) return null; q = i;
        } else {
          const start = q - (cmd === "T" && rep && k === 0 ? 2 : 1);
          const i = start < ls ? -1 : s.lastIndexOf(ch, start); if (i < ls) return null; q = i;
        }
      }
      return { pos: cmd === "t" ? q - 1 : cmd === "T" ? q + 1 : q, inc: fwd };
    }

    rangeFor(op, m, n, cg, p, s) {
      if (m.m === "obj") {
        const o = textObj(s, p, m.arg);
        return o && o.to > o.from ? { from: o.from, to: o.to, lw: false } : null;
      }
      if (op === "c" && (m.m === "w" || m.m === "W") && cls(s[p], m.m === "W") > 0) {
        const big = m.m === "W"; let q = p;
        for (let j = 0; j < n; j++) {
          if (j === 0) { while (q + 1 < s.length && cls(s[q + 1], big) === cls(s[q], big)) q++; }
          else q = wordEnd(s, q, big);
        }
        return { from: p, to: Math.min(s.length, q + 1), lw: false };
      }
      const t = this.target(m, n, cg, p, s, true);
      if (!t) return null;
      let pos = t.pos;
      if ((m.m === "w" || m.m === "W") && pos > T.le(s, p)) {
        const lt = T.ls(s, pos);
        if (s.slice(lt, pos).trim() === "") pos = Math.max(p, lt - 1);
      }
      if (t.lw) return { from: Math.min(p, pos), to: Math.max(p, pos), lw: true };
      const from = Math.min(p, pos), to = Math.max(p, pos) + (t.inc ? 1 : 0);
      return { from, to: Math.min(to, s.length), lw: false };
    }

    moveTo(r, m) {
      if (!r.keepGoal) this.goal = null;
      if (this.mode === "normal") this.renderN(r.pos);
      else { this.vHead = Math.max(0, Math.min(r.pos, this.a.getText().length)); this.renderV(); }
    }

    setReg(text, lw) { REG.text = text; REG.linewise = lw; }
    yank(text, lw) {
      this.setReg(text, lw);
      if (S.clipboard && navigator.clipboard) navigator.clipboard.writeText(text).catch(() => {});
    }

    applyOp(op, from, to, lw, s, p) {
      if (op === ">" || op === "<") { this.indent(from, lw ? to : Math.max(from, to - 1), op === ">" ? 1 : -1, 1); return; }
      if (lw) {
        const a = T.ls(s, from), b = T.le(s, to), text = s.slice(a, b) + "\n";
        if (op === "y") { this.yank(text, true); this.renderN(T.ls(s, p) === a ? p : from); return; }
        if (op === "d") {
          this.setReg(text, true);
          let x = a, y = b;
          if (b < s.length) y = b + 1; else if (a > 0) x = a - 1;
          this.a.replace(x, y, "");
          const s2 = this.a.getText();
          this.renderN(T.fnb(s2, Math.min(x, s2.length)));
          return;
        }
        if (op === "c") {
          this.setReg(text, true);
          const ind = s.slice(a, T.fnb(s, a));
          this.a.replace(a, b, ind, a + ind.length);
          this.enterInsert(a + ind.length);
          return;
        }
        this.a.replace(a, b, caseX(op, s.slice(a, b))); this.renderN(p);
        return;
      }
      const text = s.slice(from, to);
      if (op === "y") { this.yank(text, false); this.renderN(from); return; }
      if (op === "d") { this.setReg(text, false); this.a.replace(from, to, ""); this.renderN(from); return; }
      if (op === "c") { this.setReg(text, false); this.a.replace(from, to, "", from); this.enterInsert(from); return; }
      this.a.replace(from, to, caseX(op, text)); this.renderN(from);
    }

    indent(from, to, dir, n) {
      const s = this.a.getText(), a = T.ls(s, from), b = T.le(s, to), unit = detectIndent(s);
      const out = s.slice(a, b).split("\n").map((l) => {
        if (!l.trim()) return l;
        if (dir > 0) return unit.repeat(n) + l;
        let r = l;
        for (let k = 0; k < n; k++) {
          if (r.startsWith("\t")) { r = r.slice(1); continue; }
          let m = 0; const w = unit === "\t" ? 4 : unit.length;
          while (m < w && r[m] === " ") m++;
          r = r.slice(m);
        }
        return r;
      }).join("\n");
      if (out !== s.slice(a, b)) this.a.replace(a, b, out);
      this.renderN(T.fnb(this.a.getText(), a));
    }

    join(p, count) {
      let q = p, at = p;
      for (let k = 0; k < count - 1; k++) {
        const s = this.a.getText(), e = T.le(s, q);
        if (e >= s.length) break;
        let f = e + 1; while (f < s.length && (s[f] === " " || s[f] === "\t")) f++;
        let lead = e; const ls = T.ls(s, q);
        while (lead > ls && (s[lead - 1] === " " || s[lead - 1] === "\t")) lead--;
        const nx = s[f];
        const sep = nx === undefined || nx === "\n" || nx === ")" || lead === ls ? "" : " ";
        this.a.replace(lead, f, sep);
        at = lead; q = lead;
      }
      this.renderN(at);
    }

    put(p, n, before) {
      const s = this.a.getText(); if (!REG.text) return;
      const t = REG.text.repeat(n);
      if (REG.linewise) {
        const body = t.endsWith("\n") ? t.slice(0, -1) : t;
        if (before) { const a = T.ls(s, p); this.a.replace(a, a, body + "\n"); this.renderN(T.fnb(this.a.getText(), a)); }
        else { const e = T.le(s, p); this.a.replace(e, e, "\n" + body); this.renderN(T.fnb(this.a.getText(), e + 1)); }
      } else {
        const a = T.ls(s, p), e = T.le(s, p);
        const at = before ? p : e > a ? Math.min(p + 1, e) : p;
        this.a.replace(at, at, t); this.renderN(at + t.length - 1);
      }
    }

    startVisual(mode, p) { this.vAnchor = p; this.vHead = p; this.goal = null; this.setMode(mode); this.renderV(); }

    enterInsert(pos) {
      this.setMode("insert");
      this.a.setSel(pos, pos);
      this.insSnap = this.replaying ? null : { keys: this.curTokens, text: this.a.getText() };
    }
    exitInsert() {
      if (this.insSnap) {
        const before = this.insSnap.text, after = this.a.getText();
        let pre = 0; const m = Math.min(before.length, after.length);
        while (pre < m && before[pre] === after[pre]) pre++;
        let suf = 0;
        while (suf < m - pre && before[before.length - 1 - suf] === after[after.length - 1 - suf]) suf++;
        this.lastChange = { keys: this.insSnap.keys, insert: after.slice(pre, after.length - suf) };
        this.insSnap = null;
      }
      AC.hide();
      this.setMode("normal");
      const s = this.a.getText(), { head } = this.a.getSel();
      this.renderN(head > T.ls(s, head) ? head - 1 : head);
    }
    changed(op) {
      if (op !== "y" && !this.replaying && this.mode === "normal") this.lastChange = { keys: this.curTokens };
      return "done";
    }
    repeat() {
      const lc = this.lastChange; if (!lc || !lc.keys) return;
      this.replaying = true;
      try {
        this.exec(lc.keys.slice());
        if (this.mode === "insert") {
          const { head } = this.a.getSel();
          if (lc.insert) this.a.replace(head, head, lc.insert, head + lc.insert.length);
          this.exitInsert();
        }
      } finally { this.replaying = false; }
    }

    // recherche / commandes « : »
    runPrompt(kind, val) {
      const s = this.a.getText();
      const p = this.mode === "normal" ? this.cur() : this.vHead;
      if (kind === ":") {
        const v = val.trim();
        if (/^\d+$/.test(v)) {
          const pos = T.fnb(s, T.lineStartOf(s, Math.max(0, +v - 1)));
          this.moveTo({ pos }, { m: "G" });
        } else if (v === "noh" || v === "nohl") { /* rien */ }
        return;
      }
      if (!val) { if (!G.lastSearch) return; }
      else {
        const smart = val === val.toLowerCase() ? "i" : "";
        let re; try { re = new RegExp(val, "g" + smart); } catch (e) { re = new RegExp(esc(val), "g" + smart); }
        G.lastSearch = { re, dir: kind === "/" ? 1 : -1 };
      }
      const pos = reFind(s, p, G.lastSearch.re, G.lastSearch.dir);
      if (pos != null) this.moveTo({ pos }, { m: "n" });
    }
  }

  const engines = new WeakMap();
  function engineFor(ad) {
    let v = engines.get(ad);
    if (!v) { v = new Vim(ad); engines.set(ad, v); }
    return v;
  }

  /* ───────────────────────── Autocomplétion ───────────────────────── */
  const KW = {
    python: "False None True and as assert async await break class continue def del elif else except finally for from global if import in is lambda nonlocal not or pass raise return try while with yield self cls " +
      "print input range len enumerate zip sorted reversed dict list set frozenset tuple str int float bool bytes complex max min sum abs round pow divmod map filter any all iter next isinstance issubclass type hasattr getattr setattr id hash repr format open object super property staticmethod classmethod " +
      "append extend pop insert remove clear copy count index sort reverse items keys values get setdefault update add discard union intersection difference " +
      "join split rsplit splitlines strip lstrip rstrip replace find rfind startswith endswith upper lower capitalize title isdigit isalpha isalnum isspace zfill center ljust rjust encode decode " +
      "Exception ValueError TypeError KeyError IndexError ZeroDivisionError AttributeError NameError RuntimeError StopIteration FileNotFoundError NotImplementedError " +
      "collections defaultdict Counter deque OrderedDict namedtuple most_common popleft appendleft heapq heappush heappop heapify heappushpop nlargest nsmallest bisect bisect_left bisect_right insort " +
      "functools lru_cache cache reduce partial itertools permutations combinations product accumulate chain groupby math inf sqrt gcd ceil floor log pi random randint choice shuffle string ascii_lowercase digits " +
      "dataclass field typing Optional List Dict Set Tuple Union Any Callable ListNode TreeNode Solution __init__ __name__ __main__ __str__ __repr__ __len__ __eq__ __lt__",
    sql: "SELECT FROM WHERE AND OR NOT IN IS NULL LIKE ILIKE BETWEEN EXISTS DISTINCT AS ON USING JOIN INNER LEFT RIGHT FULL OUTER CROSS NATURAL GROUP BY ORDER ASC DESC HAVING LIMIT OFFSET FETCH UNION ALL INTERSECT EXCEPT " +
      "INSERT INTO VALUES UPDATE SET DELETE CREATE TABLE VIEW INDEX ALTER ADD COLUMN DROP RENAME TRUNCATE PRIMARY KEY FOREIGN REFERENCES UNIQUE CHECK DEFAULT CONSTRAINT CASCADE AUTO_INCREMENT SERIAL " +
      "COUNT SUM AVG MIN MAX ROUND ABS UPPER LOWER LENGTH SUBSTRING SUBSTR TRIM CONCAT COALESCE NULLIF IFNULL CAST CASE WHEN THEN ELSE END " +
      "NOW CURRENT_DATE CURRENT_TIMESTAMP EXTRACT DATE_PART STRFTIME YEAR MONTH DAY " +
      "INTEGER INT BIGINT SMALLINT DECIMAL NUMERIC REAL FLOAT DOUBLE VARCHAR CHAR TEXT DATE TIME TIMESTAMP BOOLEAN BLOB TRUE FALSE " +
      "WITH RECURSIVE OVER PARTITION ROW_NUMBER RANK DENSE_RANK LAG LEAD ANY SOME BEGIN COMMIT ROLLBACK TRANSACTION GRANT REVOKE",
    js: "function const let var return if else for while break continue switch case default new this class extends super import export from async await try catch finally throw typeof instanceof undefined null true false console log length push pop shift unshift slice splice map filter reduce forEach includes indexOf join split sort Math floor ceil max min abs Number String Array Object Map Set keys values entries JSON stringify parse Infinity interface type number string boolean Promise resolve document querySelector addEventListener",
    java: "public private protected static final void int long double boolean char String class new return if else for while break continue import package try catch throw throws extends implements interface null true false this super List ArrayList Map HashMap Set HashSet TreeMap Deque ArrayDeque Queue LinkedList PriorityQueue Stack Arrays Collections Integer Long Character StringBuilder MAX_VALUE MIN_VALUE Math System out println size add get put containsKey getOrDefault isEmpty poll offer peek charAt toCharArray length append toString",
    cpp: "include using namespace std int long double bool char void auto const return if else for while break continue class struct public private vector string unordered_map unordered_set map set pair make_pair push_back emplace_back pop_back size empty begin end sort reverse min max priority_queue queue stack deque INT_MAX INT_MIN LLONG_MAX nullptr true false cout cin endl first second insert erase find count front back top push pop",
    go: "func package import var const type struct interface map chan go defer return if else for range break continue switch case default nil true false make append len cap fmt Println Printf Sprintf int int64 string bool byte rune error sort strings strconv",
    rust: "fn let mut const struct enum impl trait pub use mod match if else loop while for in return break continue Some None Ok Err Vec String Option Result HashMap HashSet BTreeMap VecDeque self Self usize isize i32 i64 u32 u64 f64 bool len push pop iter into_iter collect into unwrap clone as_str to_string max min",
  };
  const KWSET = {};
  for (const k in KW) KWSET[k] = KW[k].split(" ");
  // langage déclaré par l'éditeur (Ace / CodeMirror / Monaco) → nos listes
  function normLang(id) {
    id = String(id || "").toLowerCase().split("/").pop().replace(/^x-/, "");
    if (!id) return null;
    if (id.startsWith("python") || id === "py") return "python";
    if (/sql/.test(id)) return "sql";
    if (id === "c_cpp" || id === "cpp" || id === "c" || /c\+\+|clike/.test(id)) return "cpp";
    if (id === "java") return "java";
    if (/javascript|typescript|^js$|^ts$|jsx|tsx/.test(id)) return "js";
    if (id === "go" || id === "golang") return "go";
    if (id === "rust") return "rust";
    return null;
  }
  function guessLang(s) {
    if (/^\s*def \w+\(|\bself\b|\belif\b|^\s*import \w+$/m.test(s)) return "python";
    if (/\b(select\s[\s\S]*\bfrom|insert\s+into|create\s+table|update\s+\w+\s+set|delete\s+from)\b/i.test(s)) return "sql";
    if (/#include|std::|\bvector</.test(s)) return "cpp";
    if (/\bfn \w+|\blet mut\b/.test(s)) return "rust";
    if (/^package \w+|\bfunc \w+\(|:=/m.test(s)) return "go";
    if (/\bpublic\s+(class|static|int|void|boolean|String)|System\.out/.test(s)) return "java";
    if (/\bfunction\b|=>|\bconst\s+\w+\s*=|console\./.test(s)) return "js";
    return null;
  }
  // Caractères de mot : lettres de toutes les langues (é, ü, ß…), chiffres, _ et $
  const WCH = /[\p{L}\p{N}_$]/u;
  const TOKEN_RE = () => /[\p{L}_$][\p{L}\p{N}_$]*/gu;

  // mots perso du menu : séparés par espaces, virgules, retours à la ligne ; "table.colonne" ajoute aussi "table" et "colonne"
  let customCache = { src: null, words: [], members: new Map() };
  function customData() {
    const src = S.customWords || "";
    if (customCache.src === src) return customCache;
    const set = new Set(), members = new Map();
    for (const raw of src.split(/[\s,;]+/)) {
      const w = raw.trim(); if (!w) continue;
      set.add(w);
      if (w.includes(".")) {
        const parts = w.split(".").filter(Boolean);
        parts.forEach((x) => set.add(x));
        for (let k = 0; k + 1 < parts.length; k++) {
          if (!members.has(parts[k])) members.set(parts[k], new Set());
          members.get(parts[k]).add(parts[k + 1]);
        }
      }
    }
    customCache = { src, words: [...set], members };
    return customCache;
  }
  const customWords = () => customData().words;

  // mots visibles sur la page (énoncé d'exercice, schéma de base de données…), mis en cache 4 s
  let pageCache = { t: 0, words: new Set() };
  function pageWords() {
    if (!S.acPageWords) return new Set();
    if (Date.now() - pageCache.t < 4000) return pageCache.words;
    const set = new Set();
    try {
      const txt = ((document.body && document.body.innerText) || "").slice(0, 200000);
      for (const m of txt.matchAll(TOKEN_RE())) if (m[0].length > 2 && m[0].length < 40) set.add(m[0]);
    } catch (e) {}
    pageCache = { t: Date.now(), words: set };
    return set;
  }

  // « objet. » → membres connus : mes mots (etudiant.nom) + occurrences « objet.x » dans le code
  function membersOf(obj, s) {
    const out = new Set(customData().members.get(obj) || []);
    const re = new RegExp("(?<![\\p{L}\\p{N}_$])" + esc(obj) + "\\.([\\p{L}_$][\\p{L}\\p{N}_$]*)", "gu");
    for (const m of s.matchAll(re)) out.add(m[1]);
    return out;
  }

  function fuzzy(w, p) {
    if (w[0].toLowerCase() !== p[0].toLowerCase()) return false;
    let i = 0; const lw = w.toLowerCase(), lp = p.toLowerCase();
    for (const c of lw) if (c === lp[i]) i++;
    return i === lp.length;
  }

  // Classement commun (textarea / CodeMirror / Ace et Monaco)
  // src : "member" > "buf" (dans le code) = "mine" (mes mots) > "page" > "kw"
  const SRC_RANK = { member: 4, buf: 3, mine: 3, page: 2, kw: 1 };
  function collectCandidates(prefix, s, start, langId) {
    let text = s, offset = 0;
    if (s.length > 300000) { offset = Math.max(0, start - 150000); text = s.slice(offset, start + 150000); }
    const cand = new Map(); // mot → { c, src }
    const put = (w, src, c = 0) => {
      const cur = cand.get(w);
      if (!cur) cand.set(w, { c, src });
      else { cur.c += c; if (SRC_RANK[src] > SRC_RANK[cur.src]) cur.src = src; }
    };
    for (const m of text.matchAll(TOKEN_RE())) {
      if (m[0].length < 2 || m.index + offset === start) continue; // ignore le mot en cours de frappe
      put(m[0], "buf", 1);
    }
    for (const w of customWords()) put(w, "mine");
    for (const w of pageWords()) put(w, "page");
    const lang = normLang(langId) || guessLang(s);
    let kws = lang ? KWSET[lang] : [];
    if (lang === "sql" && prefix === prefix.toLowerCase()) kws = kws.map((k) => k.toLowerCase());
    for (const k of kws) put(k, "kw");
    // après un point : membres de l'objet
    let obj = null;
    if (s[start - 1] === ".") {
      let j = start - 1; while (j > 0 && WCH.test(s[j - 1])) j--;
      obj = s.slice(j, start - 1) || null;
      if (obj) for (const w of membersOf(obj, s)) put(w, "member");
    }
    return { cand, obj };
  }
  function rankWords(prefix, s, start, langId, limit) {
    const { cand, obj } = collectCandidates(prefix, s, start, langId);
    const lp = prefix.toLowerCase(), out = [];
    for (const [w, info] of cand) {
      if (w === prefix) continue;
      if (obj && !prefix && info.src !== "member") continue; // « etudiant. » sans rien : seulement les colonnes
      let sc = 0;
      if (!prefix) sc = 3;
      else if (w.startsWith(prefix)) sc = 3;
      else if (w.toLowerCase().startsWith(lp)) sc = 2;
      else if (prefix.length >= 2 && fuzzy(w, prefix)) sc = 1;
      if (sc) out.push({ w, sc, c: info.c, src: info.src });
    }
    out.sort((a, b) => b.sc - a.sc || SRC_RANK[b.src] - SRC_RANK[a.src] || b.c - a.c || a.w.length - b.w.length || a.w.localeCompare(b.w));
    return limit ? out.slice(0, limit) : out;
  }

  const AC = {
    open: false, ad: null, items: [], sel: 0, moved: false, start: 0, end: 0, timer: null,
    // Mise à jour planifiée : les éditeurs (CodeMirror 6 surtout) appliquent la frappe un peu après
    // le keydown, donc on recalcule aussi sur l'événement input et une 2e fois peu après.
    schedule(ad, key) {
      if (key == null || key.length === 1 || key === "<BS>") {
        clearTimeout(this.timer);
        this.timer = setTimeout(() => { this.update(ad, false); this.timer = setTimeout(() => this.update(ad, false, true), 60); }, 10);
      } else if (this.open) this.hide();
    },
    update(ad, force, quiet) {
      try {
        if (!active() || !S.autocomplete || !ad.acAllowed()) return this.hide();
        if (ad.nativePopup()) return this.hide();
        const s = ad.getText(), sel = ad.getSel();
        if (sel.anchor !== sel.head) return this.hide();
        const p = sel.head;
        let i = p; while (i > 0 && WCH.test(s[i - 1])) i--;
        const prefix = s.slice(i, p);
        const afterDot = s[i - 1] === "." && i >= 2 && WCH.test(s[i - 2]);
        if (/^\d/.test(prefix)) return this.hide();
        if (!force && !afterDot && prefix.length < S.minChars) return this.hide();
        this.ad = ad;
        const items = rankWords(prefix, s, i, ad.lang ? ad.lang() : null, 15);
        if (!items.length) return this.hide();
        // évite de reconstruire le popup si rien n'a changé (2e passe)
        if (quiet && this.open && this.start === i && this.end === p) return;
        const keepSel = this.open && this.moved && this.items[this.sel] ? items.findIndex((x) => x.w === this.items[this.sel].w) : -1;
        this.items = items; this.sel = keepSel >= 0 ? keepSel : 0; this.moved = keepSel >= 0; this.start = i; this.end = p;
        const c = ad.coords(i);
        if (!c) return this.hide();
        this.open = true;
        UI.showAC(items, this.sel, c, prefix);
        setTimeout(() => { if (this.open && ad.nativePopup()) this.hide(); }, 180);
      } catch (e) { this.hide(); }
    },
    handleKey(key, ad) {
      if (key === "<C- >") { this.update(ad, true); return true; }
      if (!this.open || this.ad !== ad) return false;
      switch (key) {
        case "<Down>": case "<C-j>": case "<C-n>": this.move(1); return true;
        case "<Up>": case "<C-k>": case "<C-p>": this.move(-1); return true;
        case "<Tab>": this.accept(); return true;
        case "<CR>": if (S.acEnter || this.moved) { this.accept(); return true; } this.hide(); return false;
        case "<Esc>": this.hide(); return true;
      }
      if (key.length > 1 && key !== "<BS>") this.hide();
      return false;
    },
    move(d) {
      this.sel = (this.sel + d + this.items.length) % this.items.length; this.moved = true;
      UI.selectAC(this.sel);
    },
    accept(idx) {
      const it = this.items[idx ?? this.sel], ad = this.ad;
      this.hide();
      if (!it || !ad) return;
      const { head } = ad.getSel();
      ad.replace(this.start, head, it.w, this.start + it.w.length);
    },
    hide() { if (this.open) { this.open = false; UI.hideAC(); } clearTimeout(this.timer); },
  };

  /* ───────────────────────── Interface (shadow DOM) ───────────────────────── */
  const UI = {
    host: null, root: null, badgeEl: null, acEl: null, promptWrap: null, promptIn: null, promptCb: null,
    owns(n) { return this.host && (n === this.host || this.host.contains(n)); },
    // Affiche un élément dans la « top layer » du navigateur (au-dessus des modales et du plein écran du site)
    show(el, display = "block", raise = false) {
      el.style.display = display;
      if (!el.showPopover) return;
      try {
        const open = el.matches(":popover-open");
        if (open && raise) el.hidePopover();
        if (!open || raise) el.showPopover();
      } catch (e) {}
    },
    hide(el) {
      if (!el) return;
      el.style.display = "none";
      try { if (el.hidePopover && el.matches(":popover-open")) el.hidePopover(); } catch (e) {}
    },
    toast(msg) {
      this.ensure();
      const t = this.root.querySelector(".toast");
      t.textContent = msg;
      this.show(t, "block", true);
      clearTimeout(this.toastTimer);
      this.toastTimer = setTimeout(() => this.hide(t), 1800);
    },
    ensure() {
      if (this.host && this.host.isConnected) return;
      this.host = document.createElement("vim-anywhere-ui");
      this.host.style.cssText = "all:initial;position:fixed;top:0;left:0;width:0;height:0;z-index:2147483647;";
      this.root = this.host.attachShadow({ mode: "open" });
      this.root.innerHTML = `<style>
        :host{all:initial}
        .b{position:fixed;font:600 11px/1 ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;padding:4px 7px;border-radius:5px;
           background:#198754;color:#fff;pointer-events:none;opacity:.92;box-shadow:0 1px 4px #0004;letter-spacing:.3px;display:none;white-space:pre}
        .b.ins{background:#0d6efd}.b.vis{background:#d63384}
        .b,.ac,.pw,.toast{inset:auto;margin:0}
        .b,.toast{border:0}
        .ac{position:fixed;display:none;min-width:180px;max-width:420px;max-height:min(340px,45vh);overflow-y:auto;overscroll-behavior:contain;background:#1f2328;color:#e6edf3;border:1px solid #3d444d;
            border-radius:6px;box-shadow:0 6px 24px #0009;font:13px/1.2 ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;padding:3px;scrollbar-width:thin}
        .it{display:flex;justify-content:space-between;gap:12px;padding:4px 8px;border-radius:4px;cursor:pointer;white-space:nowrap}
        .it.on{background:#1f6feb;color:#fff}
        .it b{color:#7ee787;font-weight:700}.it.on b{color:#fff}
        .tag{opacity:.55;font-size:11px}
        .tag.mine,.tag.member{opacity:.9;color:#f2cc60}.it.on .tag{color:#fff}
        .toast{position:fixed;display:none;right:16px;bottom:16px;left:auto;top:auto;background:#198754;color:#fff;padding:8px 12px;border-radius:6px;
               font:600 12px system-ui,sans-serif;box-shadow:0 4px 16px #0006;pointer-events:none;max-width:360px}
        .pw{position:fixed;display:none;background:#1f2328;border:1px solid #3d444d;border-radius:6px;padding:4px 6px;box-shadow:0 6px 24px #0007;
            font:13px ui-monospace,Menlo,Consolas,monospace;color:#e6edf3;align-items:center;gap:4px}
        .pw input{all:unset;width:240px;font:inherit;color:#e6edf3;caret-color:#7ee787}
      </style><div class="b" popover="manual"></div><div class="ac" popover="manual"></div><div class="pw" popover="manual"><span class="pk"></span><input spellcheck="false"></div><div class="toast" popover="manual"></div>`;
      (document.documentElement || document.body).appendChild(this.host);
      this.badgeEl = this.root.querySelector(".b");
      this.acEl = this.root.querySelector(".ac");
      this.promptWrap = this.root.querySelector(".pw");
      this.promptIn = this.root.querySelector(".pw input");
      this.acEl.addEventListener("mousedown", (e) => {
        e.preventDefault();
        const it = e.target.closest(".it"); if (it) AC.accept(+it.dataset.i);
      });
      this.promptIn.addEventListener("keydown", (e) => {
        e.stopPropagation();
        if (e.key === "Enter" || e.key === "Escape") {
          e.preventDefault();
          const cb = this.promptCb; this.promptCb = null;
          this.hide(this.promptWrap);
          if (cb) cb(e.key === "Enter" ? this.promptIn.value : null);
        }
      });
      this.promptIn.addEventListener("blur", () => {
        setTimeout(() => { if (this.promptCb) { const cb = this.promptCb; this.promptCb = null; this.hide(this.promptWrap); cb(null); } }, 0);
      });
    },
    badgeTarget: null,
    badge(v) {
      if (!v || !S.showBadge || !active()) { this.hide(this.badgeEl); this.badgeTarget = null; return; }
      this.ensure();
      this.badgeTarget = v;
      const b = this.badgeEl;
      b.textContent = v.label;
      b.className = "b" + (v.mode === "insert" ? " ins" : v.mode === "normal" ? "" : " vis");
      const r = v.a.container.getBoundingClientRect();
      this.show(b);
      const w = b.offsetWidth, h = b.offsetHeight;
      let top = Math.min(r.bottom - h - 4, window.innerHeight - h - 4);
      let left = Math.min(r.right - w - 4, window.innerWidth - w - 4);
      if (r.height < h + 8) top = r.bottom + 2; // champ d'une ligne : sous le champ
      b.style.top = Math.max(0, top) + "px";
      b.style.left = Math.max(0, left) + "px";
    },
    hideBadge() { this.hide(this.badgeEl); this.badgeTarget = null; },
    showAC(items, sel, c, prefix) {
      this.ensure();
      const e = this.acEl;
      e.innerHTML = "";
      items.forEach((it, i) => {
        const d = document.createElement("div");
        d.className = "it" + (i === sel ? " on" : ""); d.dataset.i = i;
        const name = document.createElement("span");
        if (it.sc >= 2 && prefix) { const b = document.createElement("b"); b.textContent = it.w.slice(0, prefix.length); name.append(b, it.w.slice(prefix.length)); }
        else name.textContent = it.w;
        const tag = document.createElement("span"); tag.className = "tag"; tag.className = "tag " + it.src; tag.textContent = { member: "membre", buf: "code", mine: "perso", page: "page", kw: "mot-clé" }[it.src] || "";
        d.append(name, tag); e.appendChild(d);
      });
      this.show(e, "block", true);
      e.scrollTop = 0;
      const h = e.offsetHeight, w = e.offsetWidth;
      let top = c.bottom + 2;
      // pas la place en dessous → au-dessus du curseur ; pas la place non plus → contre le bas de l'écran
      if (top + h > window.innerHeight) top = c.top - h - 2 >= 0 ? c.top - h - 2 : Math.max(0, window.innerHeight - h - 4);
      e.style.top = top + "px";
      e.style.left = Math.max(0, Math.min(c.left, window.innerWidth - w - 4)) + "px";
    },
    selectAC(i) {
      const e = this.acEl;
      e.querySelectorAll(".it").forEach((n, k) => n.classList.toggle("on", k === i));
      const n = e.children[i]; if (!n) return;
      if (n.offsetTop < e.scrollTop) e.scrollTop = n.offsetTop - 3;
      else if (n.offsetTop + n.offsetHeight > e.scrollTop + e.clientHeight) e.scrollTop = n.offsetTop + n.offsetHeight - e.clientHeight + 3;
    },
    hideAC() { this.hide(this.acEl); },
    prompt(v, kind) {
      this.ensure();
      const r = v.a.container.getBoundingClientRect();
      this.root.querySelector(".pk").textContent = kind;
      this.promptIn.value = "";
      this.show(this.promptWrap, "flex", true);
      const h = this.promptWrap.offsetHeight;
      this.promptWrap.style.left = Math.max(0, r.left + 4) + "px";
      this.promptWrap.style.top = Math.max(0, Math.min(r.bottom - h - 4, window.innerHeight - h - 4)) + "px";
      this.promptCb = (val) => {
        v.a.focus();
        if (val != null) v.runPrompt(kind, val);
        else if (v.mode === "normal") v.renderN(v.cur());
        else v.renderV();
        this.badge(v);
      };
      setTimeout(() => this.promptIn.focus(), 0);
    },
  };

  /* ───────────────────────── Clavier ───────────────────────── */
  const SPECIAL = { Escape: "<Esc>", Enter: "<CR>", Backspace: "<BS>", Tab: "<Tab>", ArrowLeft: "<Left>", ArrowRight: "<Right>",
    ArrowUp: "<Up>", ArrowDown: "<Down>", Delete: "<Del>", Home: "<Home>", End: "<End>", PageUp: "<PageUp>", PageDown: "<PageDown>" };
  function normKey(e) {
    let k = e.key;
    if (!k || ["Shift", "Control", "Alt", "Meta", "CapsLock", "AltGraph", "OS"].includes(k)) return null;
    const altGr = e.ctrlKey && e.altKey && k.length === 1 && !IS_MAC; // AltGr (claviers suisses/fr)
    if (k === "Dead") { // touches mortes ^ ` ~ (clavier suisse)
      if (e.code === "Equal") k = e.shiftKey ? "`" : (e.altKey ? "~" : "^");
      else if (e.code === "Backquote") k = e.shiftKey ? "~" : "`";
      else if (e.code === "Digit6") k = "^";
      else return null;
      return k;
    }
    if (e.ctrlKey && k === "[" ) return "<Esc>";
    if (e.metaKey) return "<D-" + k + ">";
    if (e.ctrlKey && !altGr) return "<C-" + (k.length === 1 ? k.toLowerCase() : k) + ">";
    if (e.altKey && !IS_MAC && !altGr && k.length === 1) return "<A-" + k + ">";
    return SPECIAL[k] || (k.length === 1 ? k : "<" + k + ">");
  }
  const stop = (e) => { e.preventDefault(); e.stopImmediatePropagation(); };
  const targetOf = (e) => { const p = e.composedPath && e.composedPath(); return (p && p[0]) || e.target; };

  // Mot à ajouter à « Mes mots » : la sélection, sinon le mot sous le curseur (avec table.colonne)
  function wordAround(text, pos) {
    const W = /[\p{L}\p{N}_$.]/u;
    let a = pos, b = pos;
    while (a > 0 && W.test(text[a - 1])) a--;
    while (b < text.length && W.test(text[b])) b++;
    return text.slice(a, b).replace(/^\.+|\.+$/g, "");
  }
  function wordForShortcut(t) {
    // Monaco (LeetCode)
    const m = window.monaco;
    if (m && m.editor && m.editor.getEditors && t.closest && t.closest(".monaco-editor")) {
      const ed = m.editor.getEditors().find((x) => x.hasTextFocus && x.hasTextFocus());
      if (ed) {
        const model = ed.getModel(), sel = ed.getSelection();
        if (sel && !sel.isEmpty()) return model.getValueInRange(sel);
        return wordAround(model.getValue(), model.getOffsetAt(ed.getPosition()));
      }
    }
    const ad = adapterFor(t);
    if (ad) {
      const s = ad.getText(), { anchor, head } = ad.getSel();
      const v = engines.get(ad);
      if (anchor !== head && !(v && v.mode === "normal")) return s.slice(Math.min(anchor, head), Math.max(anchor, head));
      return wordAround(s, v && v.mode === "normal" ? Math.min(anchor, head) + 1 : head);
    }
    return String(window.getSelection() || "");
  }
  function requestAddWords(text) {
    text = (text || "").trim();
    if (!text) { UI.toast("Aucun mot sous le curseur"); return; }
    document.dispatchEvent(new CustomEvent("vimanywhere:addwords", { detail: text }));
  }
  document.addEventListener("vimanywhere:added", (e) => {
    try {
      const r = JSON.parse(e.detail);
      if (r.error) UI.toast("Impossible d'enregistrer : " + r.error);
      else if (!r.added.length) UI.toast("Déjà dans mes mots : " + r.words.join(", "));
      else UI.toast("Ajouté à mes mots : " + r.added.join(", "));
    } catch (err) {}
  });

  function onKeyDown(e) {
    if (SYNTH || !active() || e.isComposing || e.keyCode === 229) return;
    const t = targetOf(e);
    if (UI.owns(t)) return;
    // Alt+Maj+A : ajouter la sélection / le mot sous le curseur à « Mes mots »
    if (e.altKey && e.shiftKey && !e.ctrlKey && !e.metaKey && e.code === "KeyA") {
      stop(e);
      requestAddWords(wordForShortcut(t));
      return;
    }
    const ad = adapterFor(t);
    if (!ad) { AC.hide(); return; }
    const key = normKey(e);
    if (!key) return;
    const vim = ad.vimAllowed() ? engineFor(ad) : null;
    const inInsert = !vim || vim.mode === "insert";
    if (inInsert && S.autocomplete && ad.acAllowed()) {
      if (AC.handleKey(key, ad)) {
        stop(e);
        if (key === "<Esc>" && vim) vim.exitInsert();
        return;
      }
    }
    if (vim && vim.handleKey(key)) { stop(e); return; }
    if (inInsert && S.autocomplete && ad.acAllowed()) AC.schedule(ad, key);
  }
  window.addEventListener("keydown", onKeyDown, true);
  window.addEventListener("input", (e) => {
    if (!active() || !S.autocomplete || SYNTH) return;
    const t = targetOf(e);
    if (UI.owns(t)) return;
    const ad = adapterFor(t);
    if (!ad || !ad.acAllowed()) return;
    const v = engines.get(ad);
    if (v && v.mode !== "insert") return;
    if (e.inputType && !/^(insertText|insertCompositionText|deleteContentBackward|insertReplacementText)$/.test(e.inputType)) return;
    AC.schedule(ad, null);
  }, true);

  // en mode normal, rien ne doit être tapé (sécurité IME / beforeinput)
  window.addEventListener("beforeinput", (e) => {
    if (!active()) return;
    const ad = adapterFor(targetOf(e)); if (!ad || !ad.vimAllowed()) return;
    const v = engines.get(ad);
    if (v && v.mode !== "insert" && e.isTrusted && /^insert(Text|CompositionText|FromComposition)$/.test(e.inputType)) e.preventDefault();
  }, true);

  window.addEventListener("focusin", (e) => {
    if (!active()) return;
    const t = targetOf(e);
    if (UI.owns(t)) return;
    const ad = adapterFor(t);
    if (ad && ad.vimAllowed()) setTimeout(() => engineFor(ad).onFocus(), 0);
    else if (!UI.promptCb) UI.hideBadge();
  }, true);
  window.addEventListener("focusout", () => {
    setTimeout(() => {
      const ae = document.activeElement;
      if (UI.promptCb || (ae && UI.owns(ae))) return;
      const b = UI.badgeTarget;
      if (b && !(ae && b.a.container.contains(ae)) && !(b.a.el === ae)) UI.hideBadge();
      if (AC.open && AC.ad && !(ae && (AC.ad.container.contains(ae) || AC.ad.el === ae))) AC.hide();
    }, 0);
  }, true);
  window.addEventListener("mouseup", (e) => {
    if (!active()) return;
    const ad = adapterFor(targetOf(e)); if (!ad || !ad.vimAllowed()) return;
    const v = engines.get(ad);
    if (v && v.mode !== "insert") setTimeout(() => { v.resync(); UI.badge(v); }, 0);
  }, true);
  window.addEventListener("mousedown", (e) => { if (!UI.owns(targetOf(e))) AC.hide(); }, true);
  let raf = 0;
  const reposition = () => {
    if (raf) return;
    raf = requestAnimationFrame(() => { raf = 0; if (UI.badgeTarget) UI.badge(UI.badgeTarget); AC.hide(); });
  };
  window.addEventListener("scroll", reposition, true);
  window.addEventListener("resize", reposition);

  /* ───────────────────────── Monaco (LeetCode…) ───────────────────────── */
  const monacoAttached = new Map();
  let monacoHooked = false;
  function attachMonaco(ed) {
    if (monacoAttached.has(ed)) return;
    const dom = ed.getDomNode && ed.getDomNode();
    if (!dom) return;
    const bar = document.createElement("div");
    bar.className = "vim-anywhere-monaco-status";
    bar.style.cssText = "position:absolute;right:14px;bottom:4px;z-index:20;font:600 11px ui-monospace,Menlo,Consolas,monospace;" +
      "background:#198754;color:#fff;padding:3px 7px;border-radius:5px;opacity:.9;pointer-events:auto;";
    if (!S.showBadge) bar.style.display = "none";
    dom.appendChild(bar);
    try {
      const vm = window.MonacoVim.initVimMode(ed, bar);
      monacoAttached.set(ed, { vm, bar });
      ed.onDidDispose && ed.onDidDispose(() => { monacoAttached.delete(ed); });
    } catch (err) { bar.remove(); console.warn("[vim-anywhere] monaco", err); }
  }
  function detachMonaco() {
    for (const [ed, { vm, bar }] of monacoAttached) { try { vm.dispose(); } catch (e) {} bar.remove(); }
    monacoAttached.clear();
  }
  // Autocomplétion Monaco : on fournit nos suggestions (mots du code + mots-clés) au popup natif de Monaco
  let monacoProvider = false;
  const monacoOrig = new Map(); // options d'origine de l'éditeur, restaurées si on désactive
  function monacoWords(model, position) {
    const m = window.monaco;
    if (!active() || !S.autocomplete || !S.acMonaco) return { suggestions: [] };
    const w = model.getWordUntilPosition(position);
    const prefix = w.word || "";
    const text = model.getValue();
    const start = model.getOffsetAt({ lineNumber: position.lineNumber, column: w.startColumn });
    const afterDot = text[start - 1] === ".";
    if (/^\d/.test(prefix) || (!afterDot && prefix.length < Math.min(S.minChars, 2))) return { suggestions: [] };
    const range = { startLineNumber: position.lineNumber, endLineNumber: position.lineNumber, startColumn: w.startColumn, endColumn: w.endColumn };
    const langId = model.getLanguageId ? model.getLanguageId() : model.getModeId && model.getModeId();
    const K = m.languages.CompletionItemKind;
    const KIND = { member: K.Field, buf: K.Text, mine: K.Variable, page: K.Reference, kw: K.Keyword };
    const LABEL = { member: "membre", buf: "", mine: "perso", page: "page", kw: "" };
    // Monaco filtre et trie lui-même ; on lui donne tous les candidats, dans notre ordre de préférence
    const items = rankWords(prefix, text, start, langId, 400);
    return {
      suggestions: items.map((it, i) => ({
        label: it.w, kind: KIND[it.src], detail: LABEL[it.src] || undefined, insertText: it.w, range,
        sortText: String(i).padStart(4, "0"),
      })),
    };
  }
  function syncMonacoAC(m) {
    if (!m.languages || !m.languages.registerCompletionItemProvider) return;
    if (!monacoProvider) {
      monacoProvider = true;
      try { m.languages.registerCompletionItemProvider("*", { triggerCharacters: ["."], provideCompletionItems: monacoWords }); } catch (e) {}
    }
    const on = active() && S.autocomplete && S.acMonaco;
    const EO = m.editor.EditorOption || {};
    for (const ed of (m.editor.getEditors ? m.editor.getEditors() : [])) {
      try {
        if (!monacoOrig.has(ed)) {
          monacoOrig.set(ed, {
            quickSuggestions: EO.quickSuggestions != null ? ed.getOption(EO.quickSuggestions) : undefined,
            acceptSuggestionOnEnter: EO.acceptSuggestionOnEnter != null ? ed.getOption(EO.acceptSuggestionOnEnter) : undefined,
            stamp: null,
          });
        }
        const o = monacoOrig.get(ed), stamp = on + "|" + S.acEnter;
        if (o.stamp === stamp) continue;
        o.stamp = stamp;
        if (on) ed.updateOptions({ quickSuggestions: { other: true, comments: false, strings: false }, suggestOnTriggerCharacters: true, acceptSuggestionOnEnter: S.acEnter ? "on" : "off", tabCompletion: "off" });
        else {
          const r = {};
          if (o.quickSuggestions !== undefined) r.quickSuggestions = o.quickSuggestions;
          if (o.acceptSuggestionOnEnter !== undefined) r.acceptSuggestionOnEnter = o.acceptSuggestionOnEnter;
          ed.updateOptions(r);
        }
      } catch (e) {}
    }
  }
  function syncMonaco() {
    const m = window.monaco;
    if (m && m.editor) syncMonacoAC(m);
    const want = active() && S.monacoVim;
    if (!want) { if (monacoAttached.size) detachMonaco(); return; }
    if (!m || !m.editor) return;
    if (!window.MonacoVim && !(window.__vaInstallMonacoVim && window.__vaInstallMonacoVim())) return;
    if (m.editor.getEditors) m.editor.getEditors().forEach(attachMonaco);
    if (!monacoHooked && m.editor.onDidCreateEditor) {
      monacoHooked = true;
      m.editor.onDidCreateEditor((ed) => setTimeout(() => { if (active() && S.monacoVim) attachMonaco(ed); }, 50));
    }
    for (const { bar } of monacoAttached.values()) bar.style.display = S.showBadge ? "" : "none";
  }
  setInterval(syncMonaco, 1500);

  /* ───────────────────────── Changement de réglages ───────────────────────── */
  function onSettingsChanged() {
    syncMonaco();
    if (!active() || !S.autocomplete) AC.hide();
    for (const v of G.engines) {
      const off = !active() || !v.a.vimAllowed();
      if (off && v.mode !== "insert") {
        v.mode = "insert";
        try { const { head } = v.a.getSel(); v.a.setSel(head, head); } catch (e) {}
      }
    }
    if (UI.badgeTarget) {
      if (!active() || !UI.badgeTarget.a.vimAllowed()) UI.hideBadge(); else UI.badge(UI.badgeTarget);
    }
  }
})();
