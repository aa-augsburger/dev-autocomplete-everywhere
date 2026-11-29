// Régénère extension/monaco-vim.js à partir du paquet npm monaco-vim (build UMD).
// Le code est enveloppé dans une fonction appelée seulement quand window.monaco existe,
// et define/exports/module sont masqués pour que le loader AMD de Monaco ne l'intercepte pas.
const fs = require("fs");
const path = require("path");
const src = fs
  .readFileSync(path.join(__dirname, "..", "node_modules", "monaco-vim", "dist", "monaco-vim.umd.js"), "utf8")
  .replace(/\/\/# sourceMappingURL=.*$/m, "");
const out = `/* monaco-vim (MIT, https://github.com/brijeshb42/monaco-vim) — chargé à la demande quand window.monaco existe */
window.__vaInstallMonacoVim = function () {
  if (window.MonacoVim) return true;
  if (!window.monaco) return false;
  (function (define, exports, module) {
${src}
  }).call(window, undefined, undefined, undefined);
  return !!window.MonacoVim;
};
`;
fs.writeFileSync(path.join(__dirname, "..", "extension", "monaco-vim.js"), out);
console.log("extension/monaco-vim.js régénéré");
