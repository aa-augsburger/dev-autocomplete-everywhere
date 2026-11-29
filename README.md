# dev-autocomplete-everywhere

Extension Chrome (Manifest V3) qui ajoute un **mode Vim** et une **autocomplétion** dans les champs de texte et les éditeurs de code du navigateur : LeetCode, CodeRunner (Moodle), Codewars, zones de texte classiques…

Aucune IA et aucun appel réseau : l'autocomplétion propose les mots déjà présents dans le code, les mots-clés du langage et tes propres mots. Tout tourne en local dans la page.

## Installation
1. Clone le repo (ou télécharge le ZIP depuis GitHub et dézippe-le).
2. `chrome://extensions` → active **Mode développeur** (en haut à droite).
3. **Charger l'extension non empaquetée** → sélectionne le dossier **`extension/`** (celui qui contient `manifest.json`).
4. Recharge les onglets déjà ouverts.

Pour une mise à jour : `git pull`, puis le bouton ↻ de l'extension dans `chrome://extensions`.

## Où ça marche
| Éditeur | Vim | Autocomplétion |
|---|---|---|
| Monaco (LeetCode, éditeurs type VS Code) | monaco-vim (vrai moteur Vim de CodeMirror) | popup natif de Monaco, alimenté par l'extension |
| CodeMirror 5 (Codewars…) | keymap vim natif si présent, sinon moteur intégré | intégrée |
| CodeMirror 6 | moteur intégré | intégrée (masquée si l'éditeur a la sienne) |
| Ace (HackerEarth…) | vim natif d'Ace si chargé, sinon moteur intégré | intégrée (idem) |
| `<textarea>` (GitHub, forums…) | moteur intégré | intégrée |
| `<input>` une ligne | optionnel (réglage) | non |

Pas supporté : les éditeurs riches `contenteditable` (Notion, Gmail, Google Docs).

## Vim (moteur intégré)
Au focus tu es en **INSERT** (réglable) : tu tapes normalement, **Échap** ou **Ctrl-[** passe en NORMAL.
Un 2e Échap en NORMAL est laissé au site (fermer une modale, etc.).

- Mouvements : `h j k l w W b B e E ge 0 ^ $ g_ gg G f F t T ; , % { } Ctrl-d Ctrl-u`, comptes (`3w`, `5j`)
- Opérateurs : `d c y > < gu gU g~` + mouvement, doublés (`dd cc yy >> guu`), objets texte `iw aw i( a{ i" i' i[ i<`…
- Édition : `x X s S D C Y p P r J ~ u Ctrl-r .` · `i a I A o O` (`o` reprend l'indentation)
- Visuel : `v V`, `o`, puis `d c y > < ~ u U J p r`, `iw`/`i(`… pour étendre
- Recherche : `/` `?` (regex, smartcase) `n N * #` · `:42` va à la ligne 42
- `y` copie aussi dans le presse-papiers système (désactivable)

## Autocomplétion
Mots du texte courant + mots-clés du langage (Python, SQL, JS/TS, Java, C++, Go, Rust).
Le langage est lu dans l'éditeur (Ace, CodeMirror, Monaco) ; sinon il est deviné d'après le code.
En SQL, les mots-clés suivent ta casse : `sel` → `select`, `SEL` → `SELECT`.

**Tab** ou **Entrée** acceptent (Entrée désactivable dans le popup) · **↑ ↓** ou **Ctrl-j / Ctrl-k** naviguent · **Ctrl-Espace** force · **Échap** ferme.

## Mes mots
Dans le menu de l'extension, la zone **Mes mots** sert à enregistrer des noms qui reviennent souvent : tables et colonnes d'une base de données, variables, etc. Ils sont proposés dans tous les champs (tag « perso »).
Séparés par espaces, virgules ou retours à la ligne. `etudiant.nom` propose `etudiant.nom`, `etudiant` et `nom`.
Sauvegarde automatique, synchronisée avec ton compte Chrome (limite d'environ 8 Ko, soit plusieurs centaines de mots).

## Remarques
- Sur LeetCode, si tu actives aussi le mode Vim dans les réglages de l'éditeur LeetCode, désactive « Vim dans Monaco » ici pour éviter les doublons.
- Clavier suisse : `^` et `` ` `` sont des touches mortes ; elles sont gérées en mode NORMAL, mais `0` / `_` restent plus fiables que `^`.
- Le popup de l'extension permet de couper l'extension par site.

## Structure

```
extension/
  manifest.json      Manifest V3
  main.js            moteur Vim, adaptateurs d'éditeurs, autocomplétion, interface (monde MAIN de la page)
  bridge.js          relaie les réglages chrome.storage vers main.js (monde isolé)
  popup.html/.js     menu de réglages
  defaults.js        réglages par défaut
  monaco-vim.js      monaco-vim (MIT) emballé pour être chargé à la demande — généré, ne pas éditer
  icons/
scripts/
  build-monaco-vim.js  régénère extension/monaco-vim.js depuis npm
tests/
  run.js             tests du moteur Vim et de l'autocomplétion (jsdom)
```

## Développement

```bash
npm install
npm test                  # moteur Vim + autocomplétion dans jsdom
npm run build:monaco-vim  # après une mise à jour de monaco-vim
npm run zip               # dist/dev-autocomplete-everywhere.zip
```

## Licence

MIT. Inclut [monaco-vim](https://github.com/brijeshb42/monaco-vim) (MIT), lui-même basé sur le keymap Vim de CodeMirror (MIT).
