// Réglages par défaut (partagés entre bridge.js et popup.js)
const VA_DEFAULTS = {
  enabled: true,        // interrupteur global
  vim: true,            // mode vim dans textarea / CodeMirror / Ace
  monacoVim: true,      // mode vim dans Monaco (LeetCode…) via monaco-vim
  autocomplete: true,   // popup d'autocomplétion
  acInEditors: true,    // autocomplétion aussi dans CodeMirror / Ace (si pas de popup natif)
  acMonaco: true,       // autocomplétion dans Monaco (LeetCode)
  acEnter: true,        // Entrée valide la suggestion
  acPageWords: true,    // mots visibles sur la page (énoncé, schéma de BD…)
  customWords: "",      // mots perso (tables, colonnes…) ajoutés à l'autocomplétion
  singleLine: false,    // vim aussi dans les <input> d'une ligne
  startMode: "insert",  // mode au focus : "insert" ou "normal"
  clipboard: true,      // y (yank) copie aussi dans le presse-papiers système
  showBadge: true,      // indicateur de mode
  minChars: 2,          // nb de caractères avant d'ouvrir l'autocomplétion
  disabledSites: []     // hostnames désactivés
};
