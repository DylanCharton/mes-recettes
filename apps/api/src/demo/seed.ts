import type { RecipeInput } from '@mes-recettes/shared';

/**
 * Bibliothèque copiée dans chaque compte de démonstration. Deux recettes viennent de la
 * bibliothèque réelle (Poulet au curry, Pâtes au pesto), les autres ont été écrites pour la démo :
 * aucun texte ni photo de Jow n'est repris.
 */
export const DEMO_RECIPES: RecipeInput[] = [
  {
    title: 'Poulet au curry',
    description: 'Un curry tout doux, tout simple.',
    servings: 2,
    prepMinutes: 5,
    cookMinutes: 15,
    totalMinutes: 20,
    ingredients: [
      {
        text: '2 escalopes de poulet',
      },
      {
        text: '2 c. à café de curry en poudre',
      },
      {
        text: '200 ml de lait de coco',
      },
      {
        text: '150 g de riz basmati',
      },
      {
        text: '0,5 botte de coriandre',
      },
      {
        text: 'Sel, poivre',
        isPantry: true,
      },
    ],
    steps: [
      'Lancer le riz.',
      'Couper le poulet en dés et le dorer à la poêle.',
      'Ajouter le curry, mélanger 1 minute.',
      'Verser le lait de coco, laisser mijoter 8 minutes.',
      'Servir avec le riz et la coriandre.',
    ],
    tags: ['Rapide'],
    seasons: ['spring', 'summer', 'autumn', 'winter'],
    isFavorite: true,
    status: 'validated',
    notes: 'Ajouter un peu de citron vert.',
  },
  {
    title: 'Pâtes au pesto',
    description: 'Le plat des soirs pressés.',
    servings: 2,
    prepMinutes: 5,
    cookMinutes: 12,
    totalMinutes: 17,
    ingredients: [
      {
        text: '200 g de pâtes',
      },
      {
        text: '60 g de pesto au basilic',
      },
      {
        text: '30 g de parmesan',
      },
      {
        text: '20 g de pignons de pin',
      },
    ],
    steps: [
      'Cuire les pâtes al dente.',
      'Torréfier les pignons à sec.',
      "Mélanger pâtes, pesto et un peu d'eau de cuisson.",
      'Parsemer de parmesan et de pignons.',
    ],
    tags: ['Rapide', 'Végétarien'],
    seasons: ['spring', 'summer'],
    isFavorite: false,
    status: 'validated',
  },
  {
    title: 'Velouté potimarron et châtaignes',
    description: 'Doux, épais, sans éplucher la courge.',
    servings: 4,
    prepMinutes: 15,
    cookMinutes: 30,
    totalMinutes: 45,
    ingredients: [
      {
        text: '1 potimarron',
      },
      {
        text: '200 g de châtaignes cuites',
      },
      {
        text: '1 oignon',
      },
      {
        text: '1 l de bouillon de légumes',
      },
      {
        text: '10 cl de crème liquide',
      },
      {
        text: 'Muscade',
      },
    ],
    steps: [
      'Couper le potimarron en cubes avec la peau.',
      "Faire revenir l'oignon, ajouter courge et châtaignes.",
      'Couvrir de bouillon, cuire 25 minutes.',
      'Mixer avec la crème, relever de muscade.',
    ],
    tags: ['Végétarien', 'Batch cooking'],
    seasons: ['autumn', 'winter'],
    isFavorite: true,
    status: 'validated',
  },
  {
    title: 'Gratin de courgettes à la feta',
    description: 'Fondant, légèrement salé par la feta.',
    servings: 4,
    prepMinutes: 15,
    cookMinutes: 35,
    totalMinutes: 50,
    ingredients: [
      {
        text: '4 courgettes',
      },
      {
        text: '200 g de feta',
      },
      {
        text: '3 œufs',
      },
      {
        text: '20 cl de crème liquide',
      },
      {
        text: "1 gousse d'ail",
      },
      {
        text: 'Menthe',
      },
    ],
    steps: [
      'Couper les courgettes en rondelles et les faire suer.',
      'Battre œufs, crème, ail et menthe.',
      'Disposer courgettes et feta émiettée dans un plat.',
      'Napper et enfourner 30 minutes à 190 °C.',
    ],
    tags: ['Végétarien'],
    seasons: ['summer'],
    isFavorite: false,
    status: 'to_try',
  },
  {
    title: 'Risotto aux champignons',
    description: 'Champignons de Paris et un peu de cèpes séchés.',
    servings: 2,
    prepMinutes: 10,
    cookMinutes: 25,
    totalMinutes: 35,
    ingredients: [
      {
        text: '160 g de riz arborio',
      },
      {
        text: '250 g de champignons de Paris',
      },
      {
        text: '10 g de cèpes séchés',
      },
      {
        text: '1 échalote',
      },
      {
        text: '75 cl de bouillon de légumes',
      },
      {
        text: '40 g de parmesan',
      },
      {
        text: '20 g de beurre',
      },
    ],
    steps: [
      'Réhydrater les cèpes dans le bouillon chaud.',
      "Nacrer le riz avec l'échalote.",
      'Ajouter le bouillon louche par louche, 18 minutes.',
      'Poêler les champignons, les incorporer.',
      'Hors du feu, ajouter le beurre et le parmesan.',
    ],
    tags: ['Végétarien', 'Plat réconfort'],
    seasons: ['autumn'],
    isFavorite: true,
    status: 'validated',
  },
  {
    title: 'Tarte fine tomates moutarde',
    description: "La tarte de l'été, avec une pâte feuilletée du commerce.",
    servings: 4,
    prepMinutes: 10,
    cookMinutes: 30,
    totalMinutes: 40,
    ingredients: [
      {
        text: '1 pâte feuilletée',
      },
      {
        text: '5 tomates',
      },
      {
        text: "2 c. à soupe de moutarde à l'ancienne",
      },
      {
        text: '100 g de comté râpé',
      },
      {
        text: 'Thym',
      },
    ],
    steps: [
      'Étaler la pâte, la piquer.',
      'Tartiner de moutarde, parsemer de comté.',
      'Couvrir de rondelles de tomates et de thym.',
      'Cuire 30 minutes à 200 °C.',
    ],
    tags: ['Végétarien'],
    seasons: ['summer'],
    isFavorite: false,
    status: 'to_try',
  },
  {
    title: 'Dahl de lentilles corail',
    description: 'Épicé, crémeux, prêt en une casserole.',
    servings: 4,
    prepMinutes: 10,
    cookMinutes: 20,
    totalMinutes: 30,
    ingredients: [
      {
        text: '250 g de lentilles corail',
      },
      {
        text: '400 ml de lait de coco',
      },
      {
        text: '400 g de tomates concassées',
      },
      {
        text: '1 oignon',
      },
      {
        text: '2 c. à café de garam masala',
      },
      {
        text: '1 cm de gingembre frais',
      },
    ],
    steps: [
      "Faire revenir l'oignon, le gingembre et les épices.",
      "Ajouter les lentilles, les tomates, le lait de coco et 30 cl d'eau.",
      'Cuire 20 minutes en remuant.',
      'Servir avec du riz ou du pain naan.',
    ],
    tags: ['Végétarien', 'Batch cooking', 'Rapide'],
    seasons: ['spring', 'summer', 'autumn', 'winter'],
    isFavorite: true,
    status: 'validated',
  },
  {
    title: 'Saumon au four, poireaux fondants',
    description: 'Un plat complet en un seul plat.',
    servings: 2,
    prepMinutes: 10,
    cookMinutes: 25,
    totalMinutes: 35,
    ingredients: [
      {
        text: '2 pavés de saumon',
      },
      {
        text: '3 poireaux',
      },
      {
        text: '10 cl de crème liquide',
      },
      {
        text: '0,5 citron',
      },
      {
        text: 'Aneth',
      },
    ],
    steps: [
      'Émincer les poireaux et les fondre 10 minutes.',
      'Ajouter la crème, verser dans un plat.',
      'Poser le saumon dessus, arroser de citron.',
      "Enfourner 15 minutes à 200 °C, finir à l'aneth.",
    ],
    tags: ['Plat réconfort'],
    seasons: ['autumn', 'winter'],
    isFavorite: false,
    status: 'validated',
  },
  {
    title: 'Salade pois chiches, concombre, menthe',
    description: 'Fraîche, sans cuisson.',
    servings: 2,
    prepMinutes: 15,
    cookMinutes: 0,
    totalMinutes: 15,
    ingredients: [
      {
        text: '400 g de pois chiches cuits',
      },
      {
        text: '1 concombre',
      },
      {
        text: '100 g de feta',
      },
      {
        text: '1 oignon rouge',
      },
      {
        text: '0,5 botte de menthe',
      },
      {
        text: '1 citron',
      },
    ],
    steps: [
      'Rincer les pois chiches.',
      "Couper le concombre et l'oignon en petits dés.",
      'Mélanger avec la feta et la menthe ciselée.',
      "Assaisonner de citron et d'huile d'olive.",
    ],
    tags: ['Végétarien', 'Rapide'],
    seasons: ['spring', 'summer'],
    isFavorite: false,
    status: 'validated',
  },
  {
    title: 'Gnocchis poêlés, courge et sauge',
    description: 'Gnocchis dorés au beurre noisette.',
    servings: 2,
    prepMinutes: 10,
    cookMinutes: 20,
    totalMinutes: 30,
    ingredients: [
      {
        text: '500 g de gnocchis',
      },
      {
        text: '300 g de courge butternut',
      },
      {
        text: '30 g de beurre',
      },
      {
        text: '8 feuilles de sauge',
      },
      {
        text: '30 g de parmesan',
      },
    ],
    steps: [
      'Couper la courge en petits cubes, la rôtir 15 minutes à la poêle.',
      'Dorer les gnocchis dans le beurre.',
      'Ajouter la sauge et la laisser croustiller.',
      'Mélanger avec la courge, parsemer de parmesan.',
    ],
    tags: ['Végétarien', 'Rapide'],
    seasons: ['autumn'],
    isFavorite: false,
    status: 'validated',
  },
  {
    title: 'Bowl riz, tofu sauté, sésame',
    description: 'Tofu croustillant, sauce soja et miel.',
    servings: 2,
    prepMinutes: 15,
    cookMinutes: 15,
    totalMinutes: 30,
    ingredients: [
      {
        text: '150 g de riz',
      },
      {
        text: '200 g de tofu ferme',
      },
      {
        text: '1 carotte',
      },
      {
        text: '0,5 chou rouge',
      },
      {
        text: '2 c. à soupe de sauce soja',
      },
      {
        text: '1 c. à soupe de graines de sésame',
      },
    ],
    steps: [
      'Cuire le riz.',
      'Couper le tofu en dés, le dorer à la poêle.',
      'Laquer avec la sauce soja et un peu de miel.',
      'Servir sur le riz avec les légumes râpés et le sésame.',
    ],
    tags: ['Végétarien', 'Rapide'],
    seasons: ['spring', 'summer', 'autumn', 'winter'],
    isFavorite: false,
    status: 'to_try',
  },
  {
    title: 'Crumble pommes poires',
    description: 'Le dessert du dimanche.',
    servings: 6,
    prepMinutes: 15,
    cookMinutes: 35,
    totalMinutes: 50,
    ingredients: [
      {
        text: '4 pommes',
      },
      {
        text: '2 poires',
      },
      {
        text: '100 g de farine',
      },
      {
        text: '80 g de beurre',
      },
      {
        text: '80 g de sucre roux',
      },
      {
        text: 'Cannelle',
      },
    ],
    steps: [
      'Couper les fruits en dés dans un plat.',
      'Sabler la farine, le beurre froid et le sucre.',
      'Répartir la pâte sur les fruits.',
      'Cuire 35 minutes à 180 °C.',
    ],
    tags: ['Dessert'],
    seasons: ['autumn', 'winter'],
    isFavorite: true,
    status: 'validated',
  },
  {
    title: 'Chili sin carne',
    description: 'Haricots rouges, maïs et un peu de chocolat.',
    servings: 4,
    prepMinutes: 15,
    cookMinutes: 40,
    totalMinutes: 55,
    ingredients: [
      {
        text: "400 g d'haricots rouges",
      },
      {
        text: '150 g de maïs',
      },
      {
        text: '800 g de tomates concassées',
      },
      {
        text: '1 poivron rouge',
      },
      {
        text: '1 oignon',
      },
      {
        text: '2 c. à café de cumin',
      },
      {
        text: '10 g de chocolat noir',
      },
    ],
    steps: [
      "Faire revenir l'oignon et le poivron.",
      'Ajouter les épices, les tomates, les haricots et le maïs.',
      'Mijoter 35 minutes.',
      'Ajouter le chocolat en fin de cuisson.',
    ],
    tags: ['Végétarien', 'Batch cooking', 'Plat réconfort'],
    seasons: ['winter'],
    isFavorite: false,
    status: 'validated',
  },
  {
    title: 'Omelette aux asperges vertes',
    description: 'Les premières asperges du marché.',
    servings: 2,
    prepMinutes: 10,
    cookMinutes: 10,
    totalMinutes: 20,
    ingredients: [
      {
        text: '6 œufs',
      },
      {
        text: '8 asperges vertes',
      },
      {
        text: '30 g de parmesan',
      },
      {
        text: 'Ciboulette',
      },
    ],
    steps: [
      "Cuire les pointes d'asperges 4 minutes à la poêle.",
      'Battre les œufs avec le parmesan.',
      'Verser sur les asperges, cuire doucement.',
      'Plier et parsemer de ciboulette.',
    ],
    tags: ['Végétarien', 'Rapide'],
    seasons: ['spring'],
    isFavorite: false,
    status: 'to_try',
  },
];

/**
 * « Je viens de la faire ! » pré-remplis pour la frise de l'accueil : titre de la recette et
 * nombre de jours avant la création du compte.
 */
export const DEMO_COOKS: { title: string; daysAgo: number }[] = [
  { title: 'Crumble pommes poires', daysAgo: 23 },
  { title: 'Poulet au curry', daysAgo: 16 },
  { title: 'Dahl de lentilles corail', daysAgo: 11 },
  { title: 'Risotto aux champignons', daysAgo: 6 },
  { title: 'Velouté potimarron et châtaignes', daysAgo: 2 },
];
