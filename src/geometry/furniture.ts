import { symboleDuModele } from './symboles2d';
import { catalogItem } from './catalogue';

/** Catégories de meubles détectées par RoomPlan, normalisées. */
export type FurnKind =
  | 'bed'
  | 'sofa'
  | 'tv'
  | 'table'
  | 'chair'
  | 'storage'
  | 'appliance'
  | 'stove'
  | 'oven'
  | 'fridge'
  | 'toilet'
  | 'bathtub'
  | 'sink'
  | 'stairs'
  | 'fireplace'
  | 'other';

export function furnKind(category: string): FurnKind {
  const c = category.toLowerCase();
  if (c.includes('bed')) return 'bed';
  if (c.includes('sofa') || c.includes('couch')) return 'sofa';
  if (c.includes('television') || c === 'tv') return 'tv';
  if (c.includes('table')) return 'table';
  if (c.includes('chair')) return 'chair';
  if (c.includes('storage')) return 'storage';
  // Trois familles d'appareils, trois symboles : ce qui chauffe, ce qui se
  // range, et ce qui tourne. Sur un plan de cuisine, c'est la différence
  // entre une suite de carrés et une pièce qu'on lit.
  // Le four a sa porte, la plaque ses feux : côte à côte, ils ne se confondent pas.
  if (c.includes('oven')) return 'oven';
  if (c.includes('stove') || c.includes('cooktop')) return 'stove';
  if (c.includes('refrigerator') || c.includes('fridge')) return 'fridge';
  if (
    c.includes('washer') ||
    c.includes('dryer') ||
    c.includes('dishwasher')
  ) {
    return 'appliance';
  }
  if (c.includes('toilet')) return 'toilet';
  if (c.includes('bathtub')) return 'bathtub';
  if (c.includes('sink')) return 'sink';
  if (c.includes('stairs')) return 'stairs';
  if (c.includes('fireplace')) return 'fireplace';
  return 'other';
}

const FR: Record<FurnKind, string> = {
  bed: 'Lit',
  sofa: 'Canapé',
  tv: 'Télévision',
  table: 'Table',
  chair: 'Chaise',
  storage: 'Rangement',
  appliance: 'Lave-linge',
  stove: 'Plaque de cuisson',
  oven: 'Four',
  fridge: 'Réfrigérateur',
  toilet: 'WC',
  bathtub: 'Baignoire',
  sink: 'Évier',
  stairs: 'Escalier',
  fireplace: 'Cheminée',
  other: 'Objet',
};

/**
 * UN MICRO-ONDES, ET PAS UN FOUR : RoomPlan et le catalogue les rangent tous
 * deux sous `oven`. Sous 42 cm de haut (le critère du dessin, `modeles3d`),
 * il se branche sur une prise ordinaire et n'appelle aucun circuit spécialisé.
 */
export const estMicroOndes = (o: { category?: string; height: number }): boolean =>
  /oven/i.test(o.category ?? '') && o.height < 0.42;

// ------------------------------------------ à quoi sert cette pièce ?

/** Type de pièce déduit du mobilier qui s'y trouve. */
export type RoomKind =
  | 'kitchen'
  | 'bathroom'
  | 'wc'
  | 'bedroom'
  | 'living'
  | 'dining'
  /**
   * LA PIÈCE À VIVRE OUVERTE SUR SA CUISINE — revues « Malik » et
   * « Amandine » : l'open space d'un loft (85 m²), le studio, ressortaient
   * « Cuisine » — six socles exigés et aucune RJ45, au lieu des règles du
   * séjour. Son nom porte les deux usages : le séjour compte ses socles, la
   * cuisine y ajoute ses règles (voir `estCuisine`).
   */
  | 'sejourCuisine'
  /**
   * LE CELLIER, LA BUANDERIE — revue « Bérénice » : le congélateur, le
   * lave-linge et le sèche-linge du cellier faisaient une « Cuisine 2 ».
   */
  | 'cellier'
  /**
   * LE GARAGE — que le mobilier ne dit pas : il se reconnaît à sa porte
   * (voir `porteDeGarage`).
   */
  | 'garage';

const ROOM_FR: Record<RoomKind, string> = {
  kitchen: 'Cuisine',
  bathroom: 'Salle de bains',
  wc: 'WC',
  bedroom: 'Chambre',
  living: 'Salon',
  dining: 'Salle à manger',
  sejourCuisine: 'Séjour-cuisine',
  cellier: 'Cellier',
  garage: 'Garage',
};

/**
 * Ce qu'un meuble dit de la pièce où il se trouve, et avec quelle force.
 *
 * Un réfrigérateur ou un lit tranchent à eux seuls ; une table ou un évier
 * ne font que pencher la balance — un évier se trouve aussi bien dans une
 * cuisine que dans une salle de bains. Les indices se cumulent : four +
 * lave-vaisselle valent une cuisine, même sans réfrigérateur détecté.
 */
function votesFor(category: string): [RoomKind, number][] {
  const c = category.toLowerCase();
  if (c.includes('bed')) return [['bedroom', 3]];
  if (c.includes('bathtub') || c.includes('shower')) return [['bathroom', 3]];
  if (c.includes('toilet')) {
    return [
      ['wc', 3],
      ['bathroom', 1],
    ];
  }
  /*
    LE CONGÉLATEUR ET LE LAVE-LINGE DU CELLIER — revue « Bérénice » : un
    réfrigérateur tranchait « cuisine » à lui seul, et le cellier, avec son
    congélateur et ses deux machines, ressortait « Cuisine 2 ». Le froid
    penche aussi vers le cellier, le linge y penche franchement : sans
    rien pour cuisiner, ce sont eux qui l'emportent. À égalité, la cuisine
    garde la main (voir `PRIORITY`).
  */
  if (c.includes('refrigerator')) {
    return [
      ['kitchen', 3],
      ['cellier', 1],
    ];
  }
  if (c.includes('stove')) return [['kitchen', 3]];
  if (c.includes('oven') || c.includes('dishwasher')) return [['kitchen', 2]];
  if (c.includes('washer') || c.includes('dryer')) {
    return [
      ['cellier', 2],
      ['bathroom', 1.5],
    ];
  }
  if (c.includes('sink')) {
    return [
      ['kitchen', 1],
      ['bathroom', 1],
    ];
  }
  if (c.includes('sofa') || c.includes('couch')) return [['living', 3]];
  if (c.includes('television') || c === 'tv') return [['living', 2]];
  if (c.includes('fireplace')) return [['living', 2]];
  if (c.includes('table')) return [['dining', 1.5]];
  if (c.includes('chair')) return [['dining', 0.5]];
  return [];
}

/** Départage deux types à égalité : le plus caractéristique l'emporte. */
const PRIORITY: RoomKind[] = [
  'kitchen',
  'bathroom',
  'bedroom',
  'wc',
  'living',
  'dining',
  'cellier',
];

/** Score minimal pour oser nommer : un seul indice faible ne suffit pas. */
const MIN_SCORE = 2.5;

/**
 * Déduit le type d'une pièce d'après les meubles qu'elle contient.
 * `null` quand rien n'est assez net — l'appelant retombe alors sur
 * « Pièce 1 », « Pièce 2 »…
 */
export function deduceRoomKind(categories: string[]): RoomKind | null {
  const score = new Map<RoomKind, number>();
  for (const category of categories) {
    for (const [kind, weight] of votesFor(category)) {
      score.set(kind, (score.get(kind) ?? 0) + weight);
    }
  }
  let best: RoomKind | null = null;
  for (const kind of PRIORITY) {
    const s = score.get(kind) ?? 0;
    if (s < MIN_SCORE) continue;
    if (best === null || s > (score.get(best) ?? 0)) best = kind;
  }
  // Une cuisine ET de quoi y vivre (un canapé, un lit) : une pièce ouverte.
  const net = (k: RoomKind) => (score.get(k) ?? 0) >= MIN_SCORE;
  if (best === 'kitchen' && (net('living') || net('bedroom'))) return 'sejourCuisine';
  return best;
}

/**
 * CE QUE ROOMPLAN DIT D'UNE PIÈCE (iOS 17) — traduit dans nos types.
 *
 * Proposé comme amélioration du scan (le patron : « améliore le scan en
 * premier temps, et ce qu'il détecte »). RoomPlan classe lui-même chaque
 * partie du logement — cuisine, salle de bains, chambre, séjour, salle à
 * manger — d'après TOUT ce qu'il a vu, pas seulement les meubles qu'il a su
 * détourer : une cuisine sans réfrigérateur relevé reste une cuisine, une
 * chambre dont le lit est sous une couette froissée aussi. Le type compte
 * double ici : il donne le nom de la pièce, et il décide des règles de la
 * NF C 15-100 qu'on lui applique (prises de la cuisine, volumes de la salle
 * d'eau…).
 */
export function kindFromRoomPlan(label: string): RoomKind | null {
  const l = label.toLowerCase();
  if (l.includes('kitchen')) return 'kitchen';
  if (l.includes('bath')) return 'bathroom';
  if (l.includes('bed')) return 'bedroom';
  if (l.includes('living')) return 'living';
  if (l.includes('dining')) return 'dining';
  return null;
}

/**
 * LE TYPE D'UNE PIÈCE, des deux témoins réunis : ce que RoomPlan en dit
 * d'abord, le mobilier ensuite.
 *
 * RoomPlan ne connaît pas les WC : une pièce qu'il range en « salle de bains »
 * et dont le mobilier ne montre qu'une cuvette reste des WC. Plusieurs
 * sections dans une même pièce (un séjour ouvert sur sa cuisine) : la plus
 * caractéristique l'emporte, comme pour le mobilier.
 */
export function deduireLaPiece(labels: string[], categories: string[]): RoomKind | null {
  const meubles = deduceRoomKind(categories);
  const vus = labels.map(kindFromRoomPlan).filter((k): k is RoomKind => !!k);
  if (vus.length === 0) return meubles;
  const roomplan = PRIORITY.find((k) => vus.includes(k)) ?? vus[0];
  /*
    UNE SALLE D'EAU AVEC SON WC RESTE UNE SALLE D'EAU — revues « Amandine »
    et « Malik » : RoomPlan disait « bathroom », la pièce avait un lavabo et
    une cuvette, et elle ressortait « WC » — aucun socle exigé, volumes
    oubliés. Seule une cuvette sans rien d'autre fait des WC.
  */
  if (roomplan === 'bathroom' && meubles === 'wc' && !categories.some((c) => /sink|bathtub|shower|washer/i.test(c))) {
    return 'wc';
  }
  // La cuisine vue avec un séjour (ou un coin nuit) : une pièce ouverte.
  if (
    roomplan === 'kitchen' &&
    (vus.includes('living') || meubles === 'sejourCuisine' || deduceRoomKind(categories.filter((c) => !/refrigerator|stove|oven|dishwasher|sink/i.test(c))) === 'living')
  ) {
    return 'sejourCuisine';
  }
  return roomplan;
}

/** Nom français d'un type de pièce. */
export function roomKindLabel(kind: RoomKind): string {
  return ROOM_FR[kind];
}

/**
 * Noms proposés à la correction, dans l'ordre où on les rencontre dans un
 * logement. Plus large que ce que le mobilier permet de deviner : un couloir
 * ou une entrée n'ont pas de meuble caractéristique, mais il faut pouvoir
 * les nommer d'un geste plutôt qu'au clavier.
 */
export const ROOM_NAME_CHOICES: string[] = [
  'Séjour',
  'Salon',
  'Salle à manger',
  // Le studio : une pièce qui est tout à la fois (revue « Hugo »).
  'Pièce principale',
  'Cuisine',
  'Chambre',
  'Salle de bains',
  'Salle d’eau',
  'WC',
  'Bureau',
  'Entrée',
  'Couloir',
  'Dressing',
  'Buanderie',
  'Cellier',
  'Garage',
  'Balcon',
  'Cave',
];

/**
 * Le rayon qui part de `p` vers l'œil traverse-t-il ce meuble ?
 *
 * Sur un plan 3D, un appareil posé derrière un rangement disparaît
 * purement et simplement : rien ne dit qu'il existe, et l'électricien qui
 * fait le tour du modèle compte une prise de moins. Il faut donc savoir,
 * image par image, ce que chaque meuble masque.
 *
 * Test des tranches dans le repère du meuble : on ramène le rayon dans ses
 * axes, et on regarde s'il coupe la boîte.
 */
export function hiddenByBox(
  p: { x: number; y: number; z: number },
  dir: { x: number; y: number; z: number },
  box: {
    cx: number;
    cz: number;
    y0: number;
    y1: number;
    width: number;
    depth: number;
    yaw: number;
  },
): boolean {
  const cos = Math.cos(-box.yaw);
  const sin = Math.sin(-box.yaw);
  const rx = (p.x - box.cx) * cos - (p.z - box.cz) * sin;
  const rz = (p.x - box.cx) * sin + (p.z - box.cz) * cos;
  const dx = dir.x * cos - dir.z * sin;
  const dz = dir.x * sin + dir.z * cos;
  let t0 = 0.001;
  let t1 = Infinity;
  const tranche = (o: number, d: number, demi: number) => {
    if (Math.abs(d) < 1e-9) return Math.abs(o) <= demi;
    const a = (-demi - o) / d;
    const b = (demi - o) / d;
    t0 = Math.max(t0, Math.min(a, b));
    t1 = Math.min(t1, Math.max(a, b));
    return true;
  };
  if (!tranche(rx, dx, box.width / 2)) return false;
  if (!tranche(rz, dz, box.depth / 2)) return false;
  // La hauteur, dans le repère du monde : un meuble n'est pas incliné.
  const cy = (box.y0 + box.y1) / 2;
  if (!tranche(p.y - cy, dir.y, (box.y1 - box.y0) / 2)) return false;
  return t1 >= t0;
}

/**
 * CE QUE L'APP SAIT RECONNAÎTRE dans un meuble relevé (`deciderLesMeubles`) : la
 * clé du modèle qui le dessine, et son nom. Pas celui du catalogue : « Armoire
 * 3 portes » ou « Commode large » en diraient plus que le scan n'en a vu.
 */
export const NOMS_DEVINES: Record<string, string> = {
  armoire: 'Armoire',
  biblio: 'Bibliothèque',
  buffet: 'Buffet',
  bureau: 'Bureau',
  chevet: 'Chevet',
  colonne: 'Colonne',
  commode: 'Commode',
  commodeLarge: 'Commode',
  cumulus: 'Chauffe-eau',
  fauteuil: 'Fauteuil',
  meubleBas: 'Meuble bas',
  meubleChaussures: 'Meuble à chaussures',
  meubleTv: 'Meuble TV',
  rangement: 'Rangement',
};

/** Le modèle à dessiner, le même en 3D, sur le plan, dans le PDF et le DXF : celui du catalogue, sinon celui que l'app a reconnu. */
export const modeleVu = (o: { modele?: string; devine?: string }): string | undefined => o.modele || o.devine || undefined;

/**
 * LE NOM D'UN MEUBLE, PARTOUT LE MÊME — revue « Marc », plombier : la douche
 * à l'italienne posée du catalogue s'imprimait « Baignoire » sur les murs de
 * face, le meuble vasque « Évier », parce que le dossier ne lisait que la
 * catégorie. Celui qu'on lui a donné, sinon celui du catalogue, sinon sa
 * catégorie — et un évier relevé en salle d'eau ou au WC est un lavabo.
 */
export function nomDuMeuble(
  o: {
    nom?: string;
    modele?: string;
    devine?: string;
    category?: string;
    width?: number;
    depth?: number;
    height?: number;
    attributes?: string[];
    /** Son dessous au-dessus du sol, quand on le connaît : accroché, il n'est pas un « Meuble bas ». */
    base?: number;
  },
  piece?: RoomKind | null,
): string {
  if (o.nom) return o.nom;
  const duCatalogue = o.modele ? catalogItem(o.modele)?.label : undefined;
  if (duCatalogue) return duCatalogue;
  if (o.devine && NOMS_DEVINES[o.devine]) return NOMS_DEVINES[o.devine];
  if (furnKind(o.category ?? '') === 'sink' && (piece === 'bathroom' || piece === 'wc')) return 'Lavabo';
  return nomParLaForme(o, piece) ?? frCategory(o.category ?? '');
}

/*
  LE MEUBLE RELEVÉ SE NOMME À SA FORME — peaufinage MEUBLES. RoomPlan ne dit
  que « storage », « bed », « table » : la liste du Décorer, le dossier et la
  barre du meuble alignaient cinq « Rangement » sans dire lequel était
  l'armoire. Ses cotes, et la pièce quand on la connaît, le disent : une
  armoire est haute et profonde, une bibliothèque haute et mince, un meuble
  bas de cuisine fait 90 cm, un lit de 1,40 m est un lit double. Null quand
  la forme ne tranche pas : le nom de la catégorie reste.
*/
export function nomParLaForme(
  o: { category?: string; width?: number; depth?: number; height?: number; attributes?: string[]; base?: number },
  piece?: RoomKind | null,
): string | null {
  const w = o.width ?? 0;
  const d = o.depth ?? 0;
  const h = o.height ?? 0;
  if (!(w > 0 && d > 0 && h > 0)) return null;
  const kind = furnKind(o.category ?? '');
  const cuisine = piece === 'kitchen' || piece === 'sejourCuisine';
  if (kind === 'bed') {
    const large = Math.min(w, d);
    if (large >= 1.25) return 'Lit double';
    if (large <= 1.0) return 'Lit simple';
    return null;
  }
  if (kind === 'sofa') {
    if ((o.attributes ?? []).some((a) => /SofaType:lShaped/i.test(a))) return 'Canapé d’angle';
    const long = Math.max(w, d);
    if (long >= 2.1) return 'Canapé 3 places';
    if (long <= 1.75) return 'Canapé 2 places';
    return null;
  }
  if (kind === 'table') {
    if (h <= 0.55) return 'Table basse';
    return null;
  }
  if (kind !== 'storage') return null;
  if (cuisine) {
    if (h >= 1.8) return 'Colonne';
    if (h >= 0.7 && h <= 1.05 && d >= 0.45 && (o.base ?? 0) < 0.3) return 'Meuble bas';
    if (h <= 1.0 && d < 0.45 && (o.base ?? 1) >= 0.3) return 'Meuble haut';
    return null;
  }
  if (piece === 'bathroom') return 'Meuble de salle de bain';
  if (h >= 1.5 && d >= 0.45) return 'Armoire';
  if (h >= 1.2 && d < 0.45) return 'Bibliothèque';
  if (piece === 'bedroom' && w <= 0.6 && h <= 0.75) return 'Chevet';
  if (h >= 0.2 && h <= 0.65 && w >= 1.1 && (piece === 'living' || !piece)) return 'Meuble TV';
  // À hauteur de commode, il reste « Rangement » : le nom voté pour ce qui n'est pas dans une cuisine.
  return null;
}

export function frCategory(category: string): string {
  const kind = furnKind(category);
  /* L'électroménager se distingue : un lave-vaisselle n'est pas un
     lave-linge, et c'est lui qu'on cherche dans la liste. */
  if (kind === 'appliance') {
    if (/dishwasher/i.test(category)) return 'Lave-vaisselle';
    if (/dryer/i.test(category) && !/washer/i.test(category)) return 'Sèche-linge';
  }
  if (kind === 'other') return AUTRES[category.toLowerCase()] ?? category;
  return FR[kind];
}

/** Les catégories du catalogue que RoomPlan ne connaît pas, nommées. */
const AUTRES: Record<string, string> = {
  lampe: 'Lampe',
  pouf: 'Pouf',
  radiateur: 'Radiateur',
  climatiseur: 'Climatiseur',
  chauffeeau: 'Chauffe-eau',
  plante: 'Plante',
  tapis: 'Tapis',
  miroir: 'Miroir',
  portemanteau: 'Portemanteau',
  cadre: 'Tableau',
  horloge: 'Horloge',
  vase: 'Vase',
  objet: 'Objet',
  rideau: 'Rideaux',
  piano: 'Piano',
  aquarium: 'Aquarium',
  poele: 'Poêle',
  portant: 'Portant',
  transat: 'Transat',
  parasol: 'Parasol',
  barbecue: 'Barbecue',
  desserte: 'Desserte',
  poubelle: 'Poubelle',
  panier: 'Panier à linge',
  imprimante: 'Imprimante',
  parapluies: 'Porte-parapluies',
  ventilateur: 'Ventilateur',
  chaudiere: 'Chaudière',
  etendoir: 'Étendoir',
  repassage: 'Planche à repasser',
  etabli: 'Établi',
  pompeachaleur: 'Pompe à chaleur',
  velo: 'Vélo',
  voiture: 'Voiture',
  spa: 'Spa',
  piscine: 'Piscine',
  abri: 'Abri de jardin',
  sport: 'Appareil de sport',
  jeu: 'Table de jeu',
  animal: 'Couchage d’animal',
  barreappui: 'Barre d’appui',
  tetelit: 'Tête de lit',
  credence: 'Crédence',
  paroi: 'Paroi de douche',
  rideaudouche: 'Rideau de douche',
  porteserviettes: 'Porte-serviettes',
  portepapier: 'Porte-papier',
  claustra: 'Claustra',
  paravent: 'Paravent',
  siege: 'Siège de douche',
  fauteuilroulant: 'Fauteuil roulant',
  // La retombée qui longe le haut d'un mur (voir `geometry/caisson`).
  caisson: 'Caisson de plafond',
};

/**
 * Symbole 2D d'un meuble, en coordonnées locales centrées (x le long de la
 * largeur, y le long de la profondeur) : liste de polylignes à tracer dans
 * le rectangle w×d. Utilisé par le plan de l'app ET par le PDF.
 *
 * LE DOS DU MEUBLE EST EN +y. C'est la même convention que le volume 3D
 * (`furniture3d.ts` : l'avant en z = 0, le dos en z = 1), et l'écran du plan
 * projette +z monde vers +y écran : le dossier dessiné en −y montrait donc
 * l'EXACT OPPOSÉ de la 3D — la chaise du chantier tournait le dos au mur sur
 * le plan et à la pièce dans le volume.
 */
/**
 * DE QUEL CÔTÉ AVANCE LA MÉRIDIENNE d'un canapé d'angle — `null` pour un
 * canapé droit. Le catalogue (`canapeAngle`) ou le scan (`SofaType:lShaped`)
 * disent que c'est un angle ; `SofaAngle:gauche|droite` dit le côté, à
 * droite par défaut, comme la 3D.
 */
export function meridienneDe(o: { modele?: string; attributes?: string[] }): 'gauche' | 'droite' | null {
  const attrs = o.attributes ?? [];
  const angle = o.modele === 'canapeAngle' || attrs.some((a) => /^SofaType:lShaped$/i.test(a));
  if (!angle) return null;
  return attrs.some((a) => /^SofaAngle:gauche$/i.test(a)) ? 'gauche' : 'droite';
}

export function furnitureStrokes(
  kind: FurnKind,
  w: number,
  d: number,
  /** Le côté de la méridienne, pour un canapé d'angle (`meridienneDe`). */
  meridienne?: 'gauche' | 'droite' | null,
): { x: number; y: number }[][] {
  const hw = w / 2;
  const hd = d / 2;
  /** Un rectangle, dans le repère du meuble (fractions de sa demi-emprise). */
  const rect = (x0: number, y0: number, x1: number, y1: number) => [
    { x: hw * x0, y: hd * y0 },
    { x: hw * x1, y: hd * y0 },
    { x: hw * x1, y: hd * y1 },
    { x: hw * x0, y: hd * y1 },
    { x: hw * x0, y: hd * y0 },
  ];
  /** Un trait. */
  const trait = (x0: number, y0: number, x1: number, y1: number) => [
    { x: hw * x0, y: hd * y0 },
    { x: hw * x1, y: hd * y1 },
  ];
  /** Un cercle (douze côtés : à l'échelle d'un plan, on ne voit pas la
   *  différence, et un polygone se dessine partout — écran comme PDF). */
  const cercle = (cx: number, cy: number, r: number, cotes = 12) => {
    const m = Math.min(hw, hd) * r;
    const anneau: { x: number; y: number }[] = [];
    for (let i = 0; i <= cotes; i++) {
      const a = (i / cotes) * Math.PI * 2;
      anneau.push({ x: hw * cx + m * Math.cos(a), y: hd * cy + m * Math.sin(a) });
    }
    return anneau;
  };

  switch (kind) {
    /*
      LE LIT : deux oreillers, la couette, la tête.

      Un rectangle avec un trait en travers pouvait être n'importe quoi. Sur
      le plan d'un concurrent, un lit se reconnaît du premier coup d'œil —
      c'est ce qui rend un plan lisible sans légende, et c'est le document
      qu'on montre au client.
    */
    case 'bed':
      return [
        // La tête de lit, en bandeau, côté dos.
        rect(-1, 0.72, 1, 1),
        // Deux oreillers côte à côte.
        rect(-0.86, 0.24, -0.08, 0.66),
        rect(0.08, 0.24, 0.86, 0.66),
        // Le rabat de la couette.
        trait(-1, -0.12, 1, -0.12),
      ];

    /*
      LE CANAPÉ : dossier, accoudoirs, et le nombre d'assises que sa largeur
      permet — deux places ou trois, ça se voit sur un plan.
    */
    case 'sofa': {
      /*
        LE CANAPÉ D'ANGLE SE DESSINE EN L — revue « Yasmine » : sur le plan,
        dans le PDF et sur la vignette, il sortait en canapé droit de trois
        places. Le dossier, l'assise courte, et la méridienne qui avance
        jusqu'au bord, du côté choisi.
      */
      if (meridienne) {
        const s = meridienne === 'gauche' ? -1 : 1;
        const lx = (x: number) => s * x;
        return [
          rect(-1, 0.55, 1, 1),
          rect(lx(-1), -0.15, lx(-0.82), 0.55),
          trait(lx(-0.82), -0.15, lx(0.35), -0.15),
          rect(lx(0.35), -1, lx(1), 0.55),
          trait(lx(-0.24), -0.15, lx(-0.24), 0.55),
        ];
      }
      const dessin = [
        // Dossier, côté dos.
        rect(-1, 0.45, 1, 1),
        // Accoudoirs.
        rect(-1, -1, -0.72, 0.45),
        rect(0.72, -1, 1, 0.45),
      ];
      const places = w > 1.9 ? 3 : 2;
      for (let i = 1; i < places; i++) {
        const x = -0.72 + (1.44 * i) / places;
        dessin.push(trait(x, -1, x, 0.45));
      }
      return dessin;
    }

    case 'tv':
      // L'écran, et sa platine murale côté dos — une télé se fixe au mur.
      return [rect(-0.94, -0.4, 0.94, 0.4), trait(-0.25, 0.4, 0.25, 0.4)];

    /*
      LA TABLE : le plateau, et son piqué central pour les rondes.
    */
    case 'table':
      // Au bord de son emprise : en retrait, le plateau doublait le contour du meuble.
      return Math.abs(w - d) < 0.12 ? [cercle(0, 0, 1, 24)] : [rect(-1, -1, 1, 1)];

    case 'chair':
      // Assise et dossier : le dossier du côté du dos.
      return [rect(-0.78, -0.85, 0.78, 0.5), rect(-0.9, 0.55, 0.9, 0.95)];

    /*
      LE RANGEMENT : ses portes, avec leur poignée.

      La diagonale d'avant est la convention du bâtiment pour « placard »,
      mais elle ne dit ni le nombre de portes ni de quel côté elles s'ouvrent.
      Deux vantaux et leurs poignées le disent, et c'est ce qu'un client
      reconnaît.
    */
    case 'storage': {
      const dessin = [trait(0, -0.9, 0, 0.9)];
      // Les poignées, de part et d'autre du refend.
      dessin.push(trait(-0.12, -0.2, -0.12, 0.2));
      dessin.push(trait(0.12, -0.2, 0.12, 0.2));
      return dessin;
    }

    /*
      L'APPAREIL MÉNAGER : un hublot pour ce qui tourne, quatre feux pour ce
      qui chauffe, un refend pour ce qui se range.
    */
    case 'appliance':
      return [cercle(0, 0, 0.62), cercle(0, 0, 0.34)];

    case 'stove':
      return [
        cercle(-0.45, -0.45, 0.3),
        cercle(0.45, -0.45, 0.3),
        cercle(-0.45, 0.45, 0.3),
        cercle(0.45, 0.45, 0.3),
      ];

    // La porte, et sa barre devant.
    case 'oven':
      return [rect(-0.72, -0.5, 0.72, 0.72), trait(-0.72, -0.78, 0.72, -0.78)];

    case 'fridge':
      return [trait(-0.95, 0, 0.95, 0), trait(-0.2, -0.55, -0.2, -0.25)];

    case 'stairs': {
      // Marches : autant que la longueur en donne, et la flèche de montée.
      const marches = Math.max(3, Math.min(9, Math.round(w / 0.28)));
      const steps: { x: number; y: number }[][] = [];
      for (let i = 1; i < marches; i++) {
        const x = -1 + (2 * i) / marches;
        steps.push(trait(x, -0.94, x, 0.94));
      }
      steps.push(trait(-0.8, 0, 0.8, 0));
      steps.push(trait(0.55, -0.25, 0.8, 0));
      steps.push(trait(0.55, 0.25, 0.8, 0));
      return steps;
    }

    /*
      LA BAIGNOIRE : la cuve en retrait, et la bonde.
    */
    case 'bathtub':
      // Relevée en long, sa bonde reste au bout, pas contre le flanc : comme en 3D.
      return hd > hw * 1.15 ? [rect(-0.78, -0.86, 0.78, 0.86), cercle(0, -0.62, 0.12)] : [rect(-0.86, -0.78, 0.86, 0.78), cercle(0.62, 0, 0.12)];

    /*
      LE WC : la cuvette et son réservoir — vu de dessus, c'est ça qu'on
      dessine sur un plan, pas un rond. Le réservoir est au mur, donc en +y,
      comme tous les dos : il était dessiné devant, côté pièce.
    */
    case 'toilet':
      return [
        // Réservoir, contre le mur.
        rect(-0.8, 0.55, 0.8, 1),
        // Cuvette : un ovale qui touche son réservoir, jusqu'au bord de l'emprise.
        Array.from({ length: 21 }, (_, i) => {
          const a = (i / 20) * Math.PI * 2;
          return { x: hw * 0.74 * Math.cos(a), y: hd * (-0.22 + 0.77 * Math.sin(a)) };
        }),
      ];

    /*
      L'ÉVIER ou la vasque : la cuve, et la robinetterie au bord, côté mur (+y).
    */
    case 'sink':
      return [rect(-0.8, -0.86, 0.8, 0.55), cercle(0, 0.78, 0.16)];

    default:
      return [];
  }
}

/**
 * LE SYMBOLE PLEIN D'UN MEUBLE, partagé par l'écran et le dossier.
 *
 * `corps` : son emprise se trace (un plan de travail, un lit). Une chaise, une
 * table ronde, un WC, une plante ONT leur forme : cernés en plus de leur
 * rectangle, ils se lisaient comme une boîte dans une boîte. Les tracés fermés
 * se remplissent, les autres restent des traits.
 */
export function symboleDuMeuble(
  category: string,
  w: number,
  d: number,
  meridienne?: 'gauche' | 'droite' | null,
  /** L'article du catalogue : son tracé à lui passe devant celui de sa catégorie. */
  modele?: string,
): { corps: boolean; traits: { x: number; y: number }[][] } {
  const aLui = symboleDuModele(modele, w, d);
  if (aLui) return aLui;
  const c = category.toLowerCase();
  const m = Math.min(w, d) / 2;
  const rond = (r: number, n = 24) =>
    Array.from({ length: n + 1 }, (_, i) => {
      const a = (i / n) * Math.PI * 2;
      return { x: m * r * Math.cos(a), y: m * r * Math.sin(a) };
    });
  if (c === 'plante') {
    // Le feuillage vu de dessus : huit feuilles autour du pot.
    const feuilles = Array.from({ length: 65 }, (_, i) => {
      const a = (i / 64) * Math.PI * 2;
      const r = m * (0.72 + 0.28 * Math.abs(Math.cos(4 * a)));
      return { x: r * Math.cos(a), y: r * Math.sin(a) };
    });
    feuilles[64] = feuilles[0];
    return { corps: false, traits: [feuilles, rond(0.3, 16)] };
  }
  if (c === 'pouf' || c === 'vase' || c === 'poele') return { corps: false, traits: [rond(1), rond(0.55)] };
  if (c === 'lampe') {
    const t = m * 0.45;
    return {
      corps: false,
      traits: [rond(1), [{ x: -t, y: 0 }, { x: t, y: 0 }], [{ x: 0, y: -t }, { x: 0, y: t }]],
    };
  }
  const kind = furnKind(category);
  return {
    corps: kind !== 'table' && kind !== 'chair' && kind !== 'toilet' && kind !== 'tv',
    traits: furnitureStrokes(kind, w, d, meridienne),
  };
}

/** Un tracé qui revient à son départ se remplit. */
export function traceFerme(t: readonly { x: number; y: number }[]): boolean {
  const z = t[t.length - 1];
  return t.length > 3 && Math.abs(t[0].x - z.x) < 1e-3 && Math.abs(t[0].y - z.y) < 1e-3;
}
