/* ==========================================================================
   CONTENU DU CALENDRIER DE L'AVENT
   --------------------------------------------------------------------------
   C'est le SEUL fichier à modifier pour personnaliser le calendrier.

   1) ADVENT_SETTINGS : textes généraux (titre, sous-titre, signature…)
   2) ADVENT_GIFTS    : les 24 surprises (une par jour)

   Champs disponibles pour chaque surprise :
     day          (obligatoire) numéro du jour, de 1 à 24
     title        (obligatoire) titre de la surprise
     message      court message affiché sous la zone à gratter
     longMessage  texte plus long affiché après la révélation (facultatif)
                  → les retours à la ligne "\n" sont respectés
     image        chemin ou URL d'une image (facultatif)
                  ex. "images/jour-05.jpg" (crée un dossier /images à côté)
     imageAlt     description de l'image pour l'accessibilité (facultatif)
     icon         un emoji ou un symbole (facultatif)
     category     petite étiquette, ex. "Sortie", "Mot doux" (facultatif)
     ctaLabel     texte du bouton (facultatif)
     ctaUrl       lien du bouton (facultatif — sans lien, pas de bouton)

   Tous les champs facultatifs peuvent rester vides : "".
   ========================================================================== */

const ADVENT_SETTINGS = {
  // Année du calendrier : les portes s'ouvrent du 1er au 24 décembre de cette année.
  year: 2026,

  // Petit texte au-dessus du titre (laisse "" pour « Décembre 2026 » automatique).
  eyebrow: "",

  // Titre sur deux lignes (la seconde est en italique).
  titleLine1: "24 jours",
  titleLine2: "rien que pour toi",

  subtitle:
    "Chaque jour jusqu’à Noël, une petite surprise t’attend derrière l’une de ces portes. Gratte doucement l’or pour la découvrir.",

  // Signature en bas de page.
  signature: "Avec tout mon amour",

  // Message affiché dans l'en-tête à partir du 25 décembre.
  christmasMessage:
    "Joyeux Noël, mon amour. Toutes tes surprises restent ici, à portée de cœur."
};

const ADVENT_GIFTS = [
  {
    day: 1,
    title: "Une première surprise…",
    message: "Parce que décembre mérite de commencer avec le sourire ❤️",
    longMessage: "",
    image: "",
    icon: "❤️",
    category: "Mot doux",
    ctaLabel: "",
    ctaUrl: ""
  },
  {
    day: 2,
    title: "Un chocolat chaud rien que pour nous",
    message: "Ce soir, plaid, chocolat chaud et ton film de Noël préféré.",
    longMessage: "Tu choisis le film, je m’occupe de tout le reste : la chantilly, les guimauves et les câlins.",
    image: "",
    icon: "☕",
    category: "Douceur",
    ctaLabel: "",
    ctaUrl: ""
  },
  {
    day: 3,
    title: "Notre chanson",
    message: "Mets tes écouteurs, ferme les yeux… et pense à nous.",
    longMessage: "",
    image: "",
    icon: "🎶",
    category: "Souvenir",
    ctaLabel: "Écouter",
    ctaUrl: "https://open.spotify.com/"
  },
  {
    day: 4,
    title: "Un petit mot caché",
    message: "Regarde dans la poche de ton manteau préféré…",
    longMessage: "",
    image: "",
    icon: "💌",
    category: "Jeu de piste",
    ctaLabel: "",
    ctaUrl: ""
  },
  {
    day: 5,
    title: "Balade sous les lumières",
    message: "Ce soir, on part se promener au milieu des illuminations.",
    longMessage: "Habille-toi chaudement : écharpe, bonnet, et ta main dans la mienne.",
    image: "",
    icon: "✨",
    category: "Sortie",
    ctaLabel: "",
    ctaUrl: ""
  },
  {
    day: 6,
    title: "Petit-déjeuner au lit",
    message: "Demain matin, ne te lève pas. Je m’occupe de tout.",
    longMessage: "",
    image: "",
    icon: "🥐",
    category: "Douceur",
    ctaLabel: "",
    ctaUrl: ""
  },
  {
    day: 7,
    title: "Trois choses que j’aime chez toi",
    message: "Une petite liste, très loin d’être complète.",
    longMessage: "1. Ton rire, surtout quand tu essaies de le retenir.\n2. La façon dont tu prends soin des autres.\n3. Toi, tout simplement.",
    image: "",
    icon: "🌹",
    category: "Mot doux",
    ctaLabel: "",
    ctaUrl: ""
  },
  {
    day: 8,
    title: "Soirée cocooning",
    message: "Bain moussant, bougies et une playlist toute douce.",
    longMessage: "",
    image: "",
    icon: "🕯️",
    category: "Bien-être",
    ctaLabel: "",
    ctaUrl: ""
  },
  {
    day: 9,
    title: "Un bon pour un massage",
    message: "Valable ce soir, ou quand tu le souhaites. Sans date d’expiration.",
    longMessage: "",
    image: "",
    icon: "🤍",
    category: "Bon cadeau",
    ctaLabel: "",
    ctaUrl: ""
  },
  {
    day: 10,
    title: "Atelier biscuits de Noël",
    message: "Tablier obligatoire, farine sur le nez fortement conseillée.",
    longMessage: "",
    image: "",
    icon: "🍪",
    category: "Activité",
    ctaLabel: "",
    ctaUrl: ""
  },
  {
    day: 11,
    title: "Un souvenir à revivre",
    message: "Tu te souviens de notre premier rendez-vous ?",
    longMessage: "Ce soir, on y retourne. Même endroit, même table si possible… et toujours le même petit trac.",
    image: "",
    icon: "📸",
    category: "Souvenir",
    ctaLabel: "",
    ctaUrl: ""
  },
  {
    day: 12,
    title: "Le marché de Noël",
    message: "Vin chaud, gaufres et chalets en bois : on y va ensemble.",
    longMessage: "",
    image: "",
    icon: "🎄",
    category: "Sortie",
    ctaLabel: "",
    ctaUrl: ""
  },
  {
    day: 13,
    title: "Une lettre pour toi",
    message: "Quelques mots écrits à la main, à lire au calme.",
    longMessage: "",
    image: "",
    icon: "✉️",
    category: "Mot doux",
    ctaLabel: "",
    ctaUrl: ""
  },
  {
    day: 14,
    title: "Dîner aux chandelles",
    message: "Ce soir, c’est moi le chef. Tenue élégante bienvenue.",
    longMessage: "",
    image: "",
    icon: "🍷",
    category: "Soirée",
    ctaLabel: "",
    ctaUrl: ""
  },
  {
    day: 15,
    title: "Une journée sans contrainte",
    message: "Aujourd’hui, c’est toi qui décides de tout. Absolument tout.",
    longMessage: "",
    image: "",
    icon: "👑",
    category: "Bon cadeau",
    ctaLabel: "",
    ctaUrl: ""
  },
  {
    day: 16,
    title: "Un petit paquet",
    message: "Il t’attend sous l’oreiller.",
    longMessage: "",
    image: "",
    icon: "🎁",
    category: "Cadeau",
    ctaLabel: "",
    ctaUrl: ""
  },
  {
    day: 17,
    title: "Soirée jeux de société",
    message: "Je te laisse gagner… ou peut-être pas.",
    longMessage: "",
    image: "",
    icon: "🎲",
    category: "Activité",
    ctaLabel: "",
    ctaUrl: ""
  },
  {
    day: 18,
    title: "Nos rêves pour l’année prochaine",
    message: "Ce soir, on écrit ensemble tout ce qu’on veut vivre à deux.",
    longMessage: "",
    image: "",
    icon: "🌙",
    category: "À deux",
    ctaLabel: "",
    ctaUrl: ""
  },
  {
    day: 19,
    title: "Une douceur sucrée",
    message: "Ta pâtisserie préférée t’attend dans le frigo.",
    longMessage: "",
    image: "",
    icon: "🧁",
    category: "Douceur",
    ctaLabel: "",
    ctaUrl: ""
  },
  {
    day: 20,
    title: "Pourquoi toi",
    message: "Parce que chaque jour avec toi a un goût de fête.",
    longMessage: "",
    image: "",
    icon: "💛",
    category: "Mot doux",
    ctaLabel: "",
    ctaUrl: ""
  },
  {
    day: 21,
    title: "La plus longue nuit",
    message: "Pour la nuit la plus longue de l’année : une soirée sous les étoiles.",
    longMessage: "",
    image: "",
    icon: "⭐",
    category: "Sortie",
    ctaLabel: "",
    ctaUrl: ""
  },
  {
    day: 22,
    title: "Emballons les cadeaux",
    message: "Musique de Noël, rubans dorés et pauses câlins.",
    longMessage: "",
    image: "",
    icon: "🎀",
    category: "Activité",
    ctaLabel: "",
    ctaUrl: ""
  },
  {
    day: 23,
    title: "Presque Noël…",
    message: "Une dernière nuit avant le grand jour. Prépare-toi à être gâtée.",
    longMessage: "",
    image: "",
    icon: "🔔",
    category: "Mot doux",
    ctaLabel: "",
    ctaUrl: ""
  },
  {
    day: 24,
    title: "Joyeux Noël, mon amour",
    message: "La plus belle surprise de cette année, c’est d’être à tes côtés.",
    longMessage: "Merci pour chaque jour, chaque sourire et chaque instant partagé. Ton dernier cadeau t’attend sous le sapin.",
    image: "",
    icon: "🎄",
    category: "Noël",
    ctaLabel: "",
    ctaUrl: ""
  }
];
