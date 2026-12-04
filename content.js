/*
  ============================================================
  CONTENU DU PORTFOLIO — le SEUL fichier à modifier pour les textes
  ============================================================
  - Remplacez les textes marqués [À personnaliser], [Exemple], [À compléter]
    ou [À ajuster] par vos propres informations, puis supprimez la balise.
  - Gardez les guillemets "..." autour des textes et la virgule entre les éléments.
  - Types de blocs possibles dans "blocks" :
      { type: "text",     text: "..." }
      { type: "list",     title: "...", items: ["...", "..."] }
      { type: "projects", items: [{ title, text, tags: [...], link, linkLabel }] }
      { type: "skills",   groups: [{ title, items: [{ name, level (1 à 5) }] }] }
      { type: "links",    items: [{ icon, label, value, url }] }
      { type: "note",     text: "..." }
  - Les couleurs ("wall", "roof") changent la couleur de chaque maison en 3D.
  Plus de détails dans README.md.
*/
window.PORTFOLIO = {
  owner: {
    name: "Kris",
    role: "Data analyst · Power BI & automatisation",
    tagline: "Je transforme les données en tableaux de bord clairs et en processus automatisés.",
    welcome: "Bienvenue dans mon petit village ! Chaque maison raconte une partie de mon parcours. Montez sur le vélo et allez frapper aux portes."
  },

  // Affiche un bandeau « contenu d'exemple » tant que vous n'avez pas fini (mettre false ensuite).
  showPlaceholderBanner: true,

  sections: [
    {
      id: "a-propos",
      title: "À propos",
      subtitle: "Qui je suis",
      icon: "👋",
      wall: "#f9d3d6",
      roof: "#e8939b",
      blocks: [
        { type: "text", text: "[À personnaliser] Bonjour, je suis Kris, data analyst. J'aide les équipes à transformer leurs données en décisions claires grâce à Power BI et à l'automatisation." },
        { type: "list", title: "En bref", items: [
          "📍 Ville, pays — [À compléter]",
          "💼 Poste actuel — [À compléter]",
          "🎓 Formation — [À compléter]",
          "🌱 En ce moment, j'apprends — [À compléter]"
        ] },
        { type: "text", text: "[À personnaliser] Ce qui me motive : rendre la donnée simple, fiable et utile au quotidien. Racontez ici votre parcours en quelques phrases." }
      ]
    },
    {
      id: "projets",
      title: "Projets Power BI",
      subtitle: "Tableaux de bord & modèles",
      icon: "📊",
      wall: "#fde3b8",
      roof: "#f2a861",
      blocks: [
        { type: "text", text: "[À personnaliser] Une sélection de tableaux de bord conçus de la donnée brute jusqu'au rapport final." },
        { type: "projects", items: [
          {
            title: "Tableau de bord des ventes",
            text: "[Exemple] Suivi mensuel du chiffre d'affaires, des marges et des objectifs par région. Modèle en étoile et mesures DAX d'intelligence temporelle.",
            tags: ["Power BI", "DAX", "Modèle en étoile"],
            link: "#",
            linkLabel: "Voir le projet (lien à ajouter)"
          },
          {
            title: "Pilotage RH",
            text: "[Exemple] Effectifs, turnover et absentéisme, avec sécurité au niveau des lignes (RLS) pour chaque manager.",
            tags: ["Power BI", "Power Query", "RLS"],
            link: "#",
            linkLabel: "Voir le projet (lien à ajouter)"
          },
          {
            title: "Suivi des opérations",
            text: "[Exemple] Indicateurs de performance quotidiens, alertes et analyse des écarts. Projet versionné au format PBIP.",
            tags: ["PBIP", "TMDL", "Git"],
            link: "#",
            linkLabel: "Voir le projet (lien à ajouter)"
          }
        ] }
      ]
    },
    {
      id: "automatisation",
      title: "Automatisation",
      subtitle: "Python, PBIP & TMDL",
      icon: "⚙️",
      wall: "#cdeedf",
      roof: "#7fc4a4",
      blocks: [
        { type: "text", text: "[À personnaliser] J'automatise les tâches répétitives autour de Power BI pour gagner du temps et fiabiliser les livrables." },
        { type: "projects", items: [
          {
            title: "Contrôles qualité automatiques",
            text: "[Exemple] Script Python qui vérifie les données sources et le rafraîchissement des jeux de données, puis envoie un rapport.",
            tags: ["Python", "API REST", "pandas"]
          },
          {
            title: "Modèles sémantiques versionnés",
            text: "[Exemple] Modèles au format PBIP / TMDL suivis dans Git : revues de code, historique clair et déploiements maîtrisés.",
            tags: ["PBIP", "TMDL", "Git"]
          },
          {
            title: "Documentation générée",
            text: "[Exemple] Lecture des fichiers TMDL pour produire automatiquement un dictionnaire des mesures DAX et des tables.",
            tags: ["Python", "TMDL", "DAX"]
          }
        ] },
        { type: "list", title: "Ma boîte à outils", items: [
          "Python (pandas, requests) — [À ajuster]",
          "PBIP / TMDL et Git — [À ajuster]",
          "Power Automate — [À ajuster]"
        ] }
      ]
    },
    {
      id: "competences",
      title: "Compétences",
      subtitle: "Ce que je sais faire",
      icon: "🧩",
      wall: "#ddd5f5",
      roof: "#a993dd",
      blocks: [
        { type: "note", text: "[À ajuster] Niveaux indicatifs de 1 à 5 : adaptez-les à votre profil." },
        { type: "skills", groups: [
          { title: "Visualisation & BI", items: [
            { name: "Power BI", level: 5 },
            { name: "DAX", level: 4 },
            { name: "Power Query (M)", level: 4 }
          ] },
          { title: "Données", items: [
            { name: "SQL", level: 4 },
            { name: "Modélisation de données", level: 4 },
            { name: "Excel avancé", level: 4 }
          ] },
          { title: "Automatisation", items: [
            { name: "Python", level: 4 },
            { name: "PBIP / TMDL", level: 4 },
            { name: "Git", level: 3 }
          ] }
        ] },
        { type: "list", title: "Savoir-être", items: [
          "Pédagogie et vulgarisation — [À ajuster]",
          "Écoute des besoins métier — [À ajuster]",
          "Rigueur et curiosité — [À ajuster]"
        ] }
      ]
    },
    {
      id: "contact",
      title: "Contact",
      subtitle: "Écrivez-moi",
      icon: "✉️",
      wall: "#cfe2f7",
      roof: "#86ade0",
      blocks: [
        { type: "text", text: "[À personnaliser] Une question, un projet, une idée de tableau de bord ? Écrivez-moi, je réponds avec plaisir." },
        { type: "links", items: [
          { icon: "✉️", label: "E-mail", value: "votre.adresse@exemple.fr", url: "mailto:votre.adresse@exemple.fr" },
          { icon: "💼", label: "LinkedIn", value: "linkedin.com/in/votre-profil", url: "https://www.linkedin.com/in/votre-profil" },
          { icon: "💻", label: "GitHub", value: "github.com/votre-pseudo", url: "https://github.com/votre-pseudo" },
          { icon: "📄", label: "CV", value: "cv.pdf (à ajouter)", url: "#" }
        ] }
      ]
    }
  ]
};
