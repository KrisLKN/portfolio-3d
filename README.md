# Le village portfolio de Kris

Un portfolio en 3D : un petit village sur une île, vu d'en haut. On se promène sur un vélo de
coursier jaune, et chaque maison présente une partie du portfolio (À propos, Projets Power BI,
Automatisation, Compétences, Contact). Une **version simple** (liste classique, sans 3D) est
toujours disponible pour l'accessibilité et les appareils modestes.

Tout est fait en HTML, CSS et JavaScript, sans installation ni étape de compilation.
Three.js (le moteur 3D) est chargé depuis un CDN, en version figée **0.160.0**.

---

## 1. Les fichiers

| Fichier | À quoi il sert | À modifier ? |
|---|---|---|
| `content.js` | **Tous les textes** du portfolio (nom, sections, projets, compétences, liens) | **Oui** |
| `index.html` | Structure de la page | Rarement |
| `style.css` | Couleurs, polices, mise en page | Si vous voulez changer le style |
| `ui.js` | Fiches, boutons, version simple, joystick | Non |
| `world.js` | Le village 3D et le vélo | Non (sauf réglages, voir plus bas) |
| `MECHANICS.md`, `mechanics.json` | Les réglages (vitesse, caméra…) documentés | Non |

---

## 2. Voir le site sur votre ordinateur

Le site doit être ouvert **via un petit serveur local** (un double-clic sur `index.html` ne
suffit pas : les navigateurs bloquent le chargement des scripts depuis un fichier).

**Avec Python** (souvent déjà installé) — ouvrez un terminal dans ce dossier puis :

```
python main.py
```

Le navigateur s'ouvre tout seul sur <http://localhost:8000>. Arrêtez avec `Ctrl + C`.
(Équivalent : `python -m http.server 8000`, puis ouvrir l'adresse à la main.)

`main.py` sait aussi faire une capture d'écran (`python main.py --screenshot capture.png`) ou
une balade automatique de vérification (`python main.py --self-test resultat.json`) avec
Chrome ou Edge. Ce fichier n'est pas nécessaire en ligne : vous pouvez le publier ou non.

**Avec VS Code** : installez l'extension « Live Server », faites un clic droit sur
`index.html` → « Open with Live Server ».

---

## 3. Modifier le contenu (`content.js`)

Ouvrez `content.js` avec un éditeur de texte (VS Code, Notepad++, Bloc-notes…).

### Les textes d'exemple
Les textes à remplacer sont marqués **`[À personnaliser]`**, **`[Exemple]`**, **`[À compléter]`**
ou **`[À ajuster]`**. Sur le site, ces balises apparaissent en **rose** pour qu'on les repère.
Remplacez le texte, puis **supprimez la balise** entre crochets.

Quand tout est rempli, passez `showPlaceholderBanner: true` à `false` pour retirer le bandeau
« Contenu d'exemple ».

### Règles de base (pour ne rien casser)
- Gardez les **guillemets** autour des textes : `"Mon texte"`.
- Pour mettre une apostrophe dans un texte, aucun souci : `"J'aime la data"`.
- Pour mettre des guillemets dans un texte, utilisez « » : `"Le projet « Ventes »"`.
- Gardez la **virgule** entre deux éléments d'une liste.
- Après une modification, rechargez la page (`F5`). Si la page reste vide, une virgule ou un
  guillemet manque probablement : appuyez sur `F12` → onglet « Console » pour voir la ligne en cause.

### Votre identité
```js
owner: {
  name: "Kris",
  role: "Data analyst · Power BI & automatisation",
  tagline: "Phrase d'accroche affichée dans la version simple",
  welcome: "Texte du message d'accueil dans le village"
},
```

### Une section (= une maison)
```js
{
  id: "projets",              // identifiant (sans espace ni accent), sert aussi de lien : index.html#projets
  title: "Projets Power BI",  // nom affiché sur la maison et la fiche
  subtitle: "Tableaux de bord & modèles",
  icon: "📊",                 // un emoji
  wall: "#fde3b8",            // couleur des murs de la maison
  roof: "#f2a861",            // couleur du toit
  blocks: [ ... ]             // le contenu de la fiche (voir ci-dessous)
}
```
L'ordre des sections donne l'ordre des maisons (et les touches 1 à 5). Le village est prévu
pour **5 maisons** ; vous pouvez en mettre 4 à 6, elles se répartissent automatiquement en cercle.

### Les blocs de contenu
| Type | Exemple |
|---|---|
| Paragraphe | `{ type: "text", text: "Mon texte." }` |
| Encadré jaune | `{ type: "note", text: "Une remarque." }` |
| Liste | `{ type: "list", title: "En bref", items: ["Point 1", "Point 2"] }` |
| Projets | `{ type: "projects", items: [{ title: "Nom", text: "Description", tags: ["DAX"], link: "https://…", linkLabel: "Voir le projet" }] }` |
| Compétences | `{ type: "skills", groups: [{ title: "BI", items: [{ name: "Power BI", level: 5 }] }] }` (niveau de 1 à 5) |
| Liens / contact | `{ type: "links", items: [{ icon: "✉️", label: "E-mail", value: "moi@exemple.fr", url: "mailto:moi@exemple.fr" }] }` |

Pour un projet sans lien, retirez simplement `link` et `linkLabel`.
Pour ajouter votre CV, déposez `cv.pdf` dans ce dossier et mettez `url: "cv.pdf"`.

---

## 4. Publier le site (gratuit)

Le site est entièrement **statique** : il suffit d'envoyer le dossier tel quel.

### Option A — GitHub Pages
1. Créez un compte sur <https://github.com> puis un nouveau dépôt (par ex. `portfolio`).
2. « Add file » → « Upload files » : glissez **tous les fichiers de ce dossier**
   (`index.html` doit être à la racine du dépôt). Validez avec « Commit changes ».
3. « Settings » → « Pages » → « Branch : main » / « / (root) » → « Save ».
4. Après une minute, le site est en ligne à l'adresse `https://votre-pseudo.github.io/portfolio/`.

### Option B — Netlify (glisser-déposer)
1. Allez sur <https://app.netlify.com/drop>.
2. Glissez **le dossier entier** dans la page. Le site est en ligne immédiatement.
3. Créez un compte pour garder le site et choisir un nom d'adresse.

### Autres hébergeurs
Cloudflare Pages, Vercel, OVH, o2switch… : téléversez le dossier tel quel, **sans réglage
de compilation** (pas de « build command », dossier de publication = la racine).

Pour mettre à jour : modifiez `content.js`, puis renvoyez le fichier (GitHub : « Upload
files » à nouveau ; Netlify : glissez de nouveau le dossier).

---

## 5. Accessibilité et confort

- **Version simple** : bouton « Version simple » en haut à droite, lien d'évitement au premier
  appui sur `Tab`, ou adresse `index.html?simple`. Le choix est mémorisé sur l'appareil.
  Elle s'affiche aussi automatiquement si la 3D n'est pas disponible (appareil ancien,
  WebGL désactivé, CDN injoignable).
- **Clavier** : flèches / ZQSD / WASD pour rouler, `1` à `5` pour aller à une maison, `Entrée`
  pour ouvrir la fiche proche, `Échap` pour la fermer, `Tab` pour parcourir les boutons des
  maisons (Entrée sur un bouton ouvre directement la fiche), `H` pour l'aide.
- **Mobile** : joystick en bas à gauche, boutons des maisons en bas de l'écran.
- **Animations réduites** : si le système demande de réduire les animations, le village
  devient quasiment immobile.
- **Liens directs** : `index.html#contact` ouvre directement la maison Contact.

---

## 6. Réglages avancés (facultatif)

- **Vitesse, caméra, zoom** : objet `T` en haut de `world.js` (valeurs expliquées dans `MECHANICS.md`).
- **Couleurs de l'interface** : variables en haut de `style.css` (`--yellow`, `--ink`…).
- **Version de Three.js** : dans `index.html`, ligne `"three": "https://cdn.jsdelivr.net/npm/three@0.160.0/…"`.
  Gardez une version figée : une nouvelle version peut demander des ajustements.

Toutes les formes 3D sont construites dans le code (aucun modèle, image ou logo externe).
