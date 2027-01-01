/**
 * LES RADIATEURS, ET CE QUI LEUR RESSEMBLE — une pièce entière filmée
 * (`inventaire.ts`), jugée sur le plan fini.
 *
 * Vrais : panneau d'acier, convecteur électrique, fonte à colonnes ; sous une
 * fenêtre ou non, un bureau ou des rideaux ouverts devant. Pièges : tout ce qui
 * se tient bas contre un mur. RoomPlan déclare un meuble une fois sur deux :
 * personne ne sait ce qu'il fait d'un meuble mince.
 *
 * Les cotes viennent des tailles courantes du commerce, pas d'un relevé réel.
 * Le banc a été écrit avant le lecteur ; ses tailles ne se règlent pas sur lui.
 */
import { CONDITIONS_DU_LOGEMENT, piece, roomplanDe, type Boite, type Bornes, type Piece, type PlanRendu, type SceneDuLogement } from './inventaire';
import type { hasard } from './scenesDuScan';

type Hasard = ReturnType<typeof hasard>;

/**
 * Trois niveaux de bruit, puis LE SEUL QUI COMPTE, calé sur le premier vrai relevé
 * (01/01/2027, même réglage que `scenesDesMurs`) : un carreau de mur nu de 20 cm y
 * tremble de 25 mm, 30 ici ; les trois autres, 5, 9 et 15, sont trop propres.
 */
export const BRUITS = ['bruit faible', 'bruit moyen', 'bruit fort', 'vrai relevé'] as const;
Object.assign(CONDITIONS_DU_LOGEMENT, {
  'bruit faible': {},
  'bruit moyen': { flou: 1, bruitLent: 0.008, grain: 0.003, moyens: 0.3 },
  'bruit fort': { flou: 2, bruitLent: 0.012, grain: 0.004, derive: 0.02, moyens: 0.5 },
  'vrai relevé': { images: 56, passages: 4, flou: 1, bruitLent: 0.018, grain: 0.004, derive: 0.05, moyens: 0.25 },
});

/** Un volume contre le mur du fond : de `x` à `x`, de `bas` à `haut`, du mur plus `jeu` à `avance`. */
const boite = (x: number, large: number, bas: number, haut: number, jeu: number, avance: number): Boite => ({ x: [x, x + large], y: [bas, haut], z: [jeu, avance] });
/** Une planche appuyée : son pied à `pied` du mur, son haut contre lui. */
const penchee = (x: number, large: number, haut: number, pied: number, epais: number): Boite[] =>
  Array.from({ length: 24 }, (_, k) => {
    const z = pied * (1 - (k + 0.5) / 24);
    return boite(x, large, (haut * k) / 24, (haut * (k + 1)) / 24, z, z + epais);
  });
const auMilieu = ([a, b]: Bornes, large: number) => (a + b - large) / 2;

type Pose = { pleins: Boite[]; objets?: { category: string; boite: Boite }[]; lui?: Boite; rideau?: { x: Bornes; bas: number; haut: number; z: number }[] };
type Faire = (h: Hasard, p: Piece, f: Bornes, i: number) => Pose;

/** Où le mettre : sous la fenêtre, ou contre un mur sans elle, du bon côté. */
const ailleurs = (h: Hasard, p: Piece, f: Bornes, large: number) => {
  const [g, d] = [f[0] - 0.1, p.L - f[1] - 0.1];
  return d >= g ? f[1] + 0.1 + h.entre(0, Math.max(0, d - large)) : h.entre(0, Math.max(0, g - large));
};

const panneau = (h: Hasard) => ({ large: h.entre(0.5, 1.6), bas: h.entre(0.1, 0.18), haut: h.entre(0.45, 0.65), jeu: h.entre(0.03, 0.05), corps: h.entre(0.05, 0.1) });
const vrai = (h: Hasard, p: Piece, x: (large: number) => number): Pose => {
  const r = panneau(h);
  const large = Math.min(r.large, p.L - 0.4);
  const b = boite(Math.max(0.05, Math.min(p.L - large - 0.05, x(large))), large, r.bas, r.bas + r.haut, r.jeu, r.jeu + r.corps);
  return { pleins: [b], lui: b };
};

export const VRAIS: Record<string, Faire> = {
  'panneau sous la fenêtre': (h, p, f) => vrai(h, p, (l) => auMilieu(f, l)),
  'panneau ailleurs': (h, p, f) => vrai(h, p, (l) => ailleurs(h, p, f, l)),
  /** Étroit, peu haut, accroché à quinze ou vingt-cinq centimètres du sol. */
  'convecteur électrique': (h, p, f, i) => {
    const [large, bas] = [h.entre(0.4, 1), h.entre(0.13, 0.25)];
    const b = boite(i % 2 ? auMilieu(f, large) : ailleurs(h, p, f, large), large, bas, bas + h.entre(0.4, 0.5), 0.02, h.entre(0.08, 0.13));
    return { pleins: [b], lui: b };
  },
  /** Des colonnes de cinq centimètres, une fente entre elles, quatre pieds. */
  'fonte sous la fenêtre': (h, p, f) => {
    const [pas, bas, jeu] = [0.06, h.entre(0.08, 0.12), h.entre(0.03, 0.05)];
    const n = Math.round(h.entre(0.6, 1.2) / pas);
    const x = auMilieu(f, n * pas);
    const [haut, avance] = [bas + h.entre(0.5, 0.75), jeu + h.entre(0.11, 0.16)];
    const pleins = Array.from({ length: n }, (_, k) => boite(x + k * pas, 0.046, bas, haut, jeu, avance));
    for (const k of [0, n - 1]) pleins.push(boite(x + k * pas, 0.04, 0, bas, jeu + 0.02, avance - 0.02));
    pleins.push(boite(x, n * pas, bas + 0.04, bas + 0.09, jeu + 0.03, avance - 0.03), boite(x, n * pas, haut - 0.09, haut - 0.04, jeu + 0.03, avance - 0.03));
    return { pleins, lui: boite(x, n * pas, bas, haut, jeu, avance) };
  },
  /** Un bureau devant la fenêtre : quatre pieds, un plateau, le radiateur dessous. */
  'sous un bureau': (h, p, f) => {
    const out = vrai(h, p, (l) => auMilieu(f, l));
    const large = h.entre(1.1, 1.5);
    const x = auMilieu(f, large);
    const [z0, z1] = [0.15, h.entre(0.75, 0.88)];
    out.pleins.push({ x: [x, x + large], y: [0.71, 0.74], z: [z0, z1] });
    for (const a of [x, x + large - 0.05]) for (const z of [z0, z1 - 0.05]) out.pleins.push({ x: [a, a + 0.05], y: [0, 0.71], z: [z, z + 0.05] });
    return { ...out, objets: [{ category: 'table', boite: { x: [x, x + large], y: [0, 0.74], z: [z0, z1] } }] };
  },
  'rideaux ouverts': (h, p, f) => ({
    ...vrai(h, p, (l) => auMilieu(f, l)),
    rideau: ([[f[0] - 0.35, f[0] + 0.02], [f[1] - 0.02, f[1] + 0.35]] as Bornes[]).map((x) => ({ x, bas: 0.03, haut: p.H - 0.1, z: h.entre(0.17, 0.22) })),
  }),
};

/** Le même meuble, dit par RoomPlan une fois sur deux. */
const dit = (i: number, category: string, b: Boite) => (i % 2 ? { objets: [{ category, boite: b }] } : {});
/** Sous la fenêtre deux fois sur trois : la place la plus trompeuse. */
const lePire = (h: Hasard, p: Piece, f: Bornes, large: number, i: number) => Math.max(0.02, Math.min(p.L - large - 0.02, i % 3 ? auMilieu(f, large) : ailleurs(h, p, f, large)));
const simple = (category: string, tirer: (h: Hasard) => { large: number; bas?: number; haut: number; avance: number; jeu?: number }): Faire => (h, p, f, i) => {
  const t = tirer(h);
  const large = Math.min(t.large, p.L - 0.1);
  const b = boite(lePire(h, p, f, large, i), large, t.bas ?? 0, t.haut, t.jeu ?? 0, t.avance);
  return { pleins: [b], ...dit(i, category, { ...b, y: [0, t.haut] }) };
};
/** Sur quatre pieds ; `retrait` : combien ils sont en arrière de la face. */
const surPieds = (category: string, tirer: (h: Hasard) => { large: number; bas: number; haut: number; avance: number }, retrait = 0): Faire => (h, p, f, i) => {
  const t = tirer(h);
  const x = lePire(h, p, f, t.large, i);
  const pleins = [boite(x, t.large, t.bas, t.haut, 0.01, t.avance)];
  for (const a of [x, x + t.large - 0.04]) for (const z of [0.01, t.avance - 0.04 - retrait]) pleins.push({ x: [a, a + 0.04], y: [0, t.bas], z: [z, z + 0.04] });
  return { pleins, ...dit(i, category, { ...pleins[0], y: [0, t.haut] }) };
};

export const PIEGES: Record<string, Faire> = {
  /** Le mur plus épais sous la fenêtre, jusqu'au sol ; une tablette dessus. */
  'allège épaisse': (h, _p, f) => {
    const [x, large, avance] = [f[0] - h.entre(0, 0.2), f[1] - f[0] + h.entre(0, 0.3), h.entre(0.06, 0.2)];
    return { pleins: [boite(x, large, 0, 0.9, 0, avance), boite(x - 0.03, large + 0.06, 0.9, 0.93, 0, avance + 0.03)] };
  },
  'tablette de fenêtre': (h, _p, f) => ({ pleins: [boite(f[0] - 0.05, f[1] - f[0] + 0.1, 0.9 - h.entre(0, 0.05), 0.94, 0, h.entre(0.12, 0.28))] }),
  /** Jusqu'au sol, ou arrêté à dix ou vingt centimètres de lui. */
  'rideau fermé': (h, p, f, i) => ({ pleins: [], rideau: [{ x: [Math.max(0.02, f[0] - 0.2), Math.min(p.L - 0.02, f[1] + 0.2)], bas: i % 2 ? 0.02 : h.entre(0.08, 0.25), haut: i % 4 < 2 ? 2.3 : p.H - 0.05, z: h.entre(0.08, 0.18) }] }),
  /** Un tissu qui commence au ras de l'appui : un cache, un jupon. */
  'tissu sous la fenêtre': (h, _p, f) => ({ pleins: [], rideau: [{ x: [f[0] - 0.05, f[1] + 0.05], bas: h.entre(0.01, 0.04), haut: 0.92, z: h.entre(0.06, 0.16) }] }),
  /** Au-dessus du matelas, jusqu'au sol derrière lui. */
  'tête de lit': (h, p, f, i) => {
    const large = h.entre(0.95, 1.7);
    const x = lePire(h, p, f, large, i);
    const [lit, tete] = [h.entre(0.4, 0.6), h.entre(0.04, 0.12)];
    const b: Boite = { x: [x, x + large], y: [i % 2 ? 0 : 0.18, lit], z: [tete, 2.05] };
    return { pleins: [boite(x, large, i % 4 < 2 ? 0 : 0.35, h.entre(0.9, 1.15), 0, tete), b], ...dit(i >> 1, 'bed', { ...b, y: [0, lit], z: [0, 2.05] }) };
  },
  /** Un lit rangé le long du mur : un sommier sur pieds, vu de côté. */
  'lit contre le mur': (h, p, f, i) => surPieds('bed', (g) => ({ large: g.entre(1.9, 2.05), bas: g.entre(0.12, 0.25), haut: g.entre(0.45, 0.6), avance: g.entre(0.85, 0.95) }))(h, p, f, i),
  'meuble bas': simple('storage', (h) => ({ large: h.entre(0.6, 1.8), haut: h.entre(0.4, 0.9), avance: h.entre(0.28, 0.45) })),
  'meuble bas mince, au sol': simple('storage', (h) => ({ large: h.entre(0.5, 1.3), haut: h.entre(0.45, 1), avance: h.entre(0.1, 0.22) })),
  'commode sur pieds': surPieds('storage', (h) => ({ large: h.entre(0.6, 1.5), bas: h.entre(0.1, 0.2), haut: h.entre(0.5, 0.9), avance: h.entre(0.3, 0.45) })),
  /** Dix-sept à vingt-deux centimètres : le plus mince des meubles à pieds. */
  'meuble à chaussures sur pieds': surPieds('storage', (h) => ({ large: h.entre(0.6, 1.1), bas: h.entre(0.08, 0.15), haut: h.entre(0.8, 1.2), avance: h.entre(0.17, 0.25) })),
  'casier à chaussures accroché': simple('storage', (h) => { const bas = h.entre(0.1, 0.3); return { large: h.entre(0.5, 1.1), bas, haut: bas + h.entre(0.38, 0.42), avance: h.entre(0.17, 0.2) }; }),
  'meuble TV suspendu': simple('storage', (h) => { const bas = h.entre(0.15, 0.35); return { large: h.entre(1, 1.8), bas, haut: bas + h.entre(0.28, 0.42), avance: h.entre(0.3, 0.45) }; }),
  'console': surPieds('table', (h) => { const haut = h.entre(0.74, 0.9); return { large: h.entre(0.8, 1.3), bas: haut - h.entre(0.03, 0.14), haut, avance: h.entre(0.2, 0.35) }; }),
  'console à tablette basse': (h, p, f, i) => {
    const out = PIEGES.console(h, p, f, i);
    const b = out.pleins[0];
    const y = h.entre(0.12, 0.3);
    return { ...out, pleins: [...out.pleins, { ...b, y: [y, y + 0.03] }] };
  },
  'plinthe épaisse': (h, p) => ({ pleins: [boite(0, p.L, 0, h.entre(0.08, 0.18), 0, h.entre(0.015, 0.05))] }),
  /** Des tuyaux cachés : bas, long, posé au sol. */
  'coffrage bas': (h, p, f, i) => ({ pleins: [boite(i % 2 ? 0 : f[0] - 0.3, i % 2 ? p.L : f[1] - f[0] + 0.6, 0, h.entre(0.18, 0.4), 0, h.entre(0.08, 0.2))] }),
  'bibliothèque': (h, p, f, i) => {
    const [large, haut, avance] = [h.entre(0.6, 1), i % 2 ? h.entre(1.8, 2.1) : h.entre(0.75, 1.1), h.entre(0.2, 0.3)];
    const x = lePire(h, p, f, large, i);
    const pleins = [boite(x, 0.02, 0, haut, 0, avance), boite(x + large - 0.02, 0.02, 0, haut, 0, avance)];
    for (let y = 0.06; y < haut; y += 0.33) {
      pleins.push(boite(x, large, y - 0.02, y, 0, avance));
      if (y + 0.25 < haut) pleins.push(boite(x + 0.04, large * h.entre(0.3, 0.9), y, y + h.entre(0.18, 0.26), 0.02, avance - h.entre(0.02, 0.08)));
    }
    return { pleins, ...dit(i >> 1, 'storage', boite(x, large, 0, haut, 0, avance)) };
  },
  /** Le canapé : son dossier au ras du mur, l'assise devant. */
  'canapé contre le mur': (h, p, f, i) => {
    const large = Math.min(h.entre(1.5, 2.2), p.L - 0.3);
    const x = lePire(h, p, f, large, i);
    const jeu = h.entre(0.02, 0.1);
    const pleins: Boite[] = [boite(x, large, 0.1, h.entre(0.7, 0.9), jeu, jeu + 0.2), boite(x, large, 0.1, 0.43, jeu, jeu + 0.88)];
    return { pleins, ...dit(i, 'sofa', boite(x, large, 0, 0.85, jeu, jeu + 0.88)) };
  },
  /** Une serviette sur sa barre. */
  'porte-serviettes': simple('storage', (h) => { const bas = h.entre(0.35, 0.8); return { large: h.entre(0.4, 0.7), bas, haut: bas + h.entre(0.4, 0.7), jeu: 0.05, avance: h.entre(0.07, 0.12) }; }),
  'carton': simple('storage', (h) => ({ large: h.entre(0.4, 1), haut: h.entre(0.3, 0.75), jeu: h.entre(0, 0.04), avance: h.entre(0.1, 0.45) })),
  /** Un carton plat, un cadre, une planche, appuyés contre le mur. */
  'planche appuyée': (h, p, f, i) => {
    const large = h.entre(0.5, 1.2);
    return { pleins: penchee(lePire(h, p, f, large, i), large, h.entre(0.5, 1.1), h.entre(0.08, 0.25), h.entre(0.01, 0.05)) };
  },
  /** Accroché bas : une télévision, un miroir, un tableau. */
  'écran ou miroir bas': simple('television', (h) => { const bas = h.entre(0.35, 0.7); return { large: h.entre(0.6, 1.4), bas, haut: bas + h.entre(0.45, 0.8), jeu: 0.01, avance: h.entre(0.03, 0.1) }; }),
  'étagère murale basse': simple('storage', (h) => { const bas = h.entre(0.25, 0.8); return { large: h.entre(0.5, 1.2), bas, haut: bas + h.entre(0.03, 0.22), avance: h.entre(0.15, 0.25) }; }),
  /** Une chaise, le dossier au mur. */
  'chaise contre le mur': (h, p, f, i) => {
    const large = h.entre(0.4, 0.5);
    const x = lePire(h, p, f, large, i);
    const jeu = h.entre(0.02, 0.12);
    const pleins: Boite[] = [boite(x, large, 0.5, 0.9, jeu, jeu + 0.03), boite(x, large, 0.42, 0.46, jeu, jeu + 0.42)];
    for (const a of [x, x + large - 0.03]) for (const z of [jeu, jeu + 0.38]) pleins.push({ x: [a, a + 0.03], y: [0, 0.42], z: [z, z + 0.03] });
    return { pleins, ...dit(i, 'chair', boite(x, large, 0, 0.9, jeu, jeu + 0.45)) };
  },
  'mur nu': () => ({ pleins: [] }),
};

export interface SceneDeRadiateur extends SceneDuLogement { nom: string; lui?: Boite }

/** Une scène entière, tirée au sort. */
export function sceneDeRadiateur(nom: string, h: Hasard, i: number): SceneDeRadiateur {
  const p = piece(h);
  const c = p.creux[0];
  c.v = [h.entre(0.85, 1.05), 2.15];
  const pose = (VRAIS[nom] ?? PIEGES[nom])(h, p, c.u, i);
  p.pleins.push(...pose.pleins);
  for (const r of pose.rideau ?? []) p.tissus.push({ x: [Math.max(0.02, r.x[0]), Math.min(p.L - 0.02, r.x[1])], y: [r.bas, r.haut], z: r.z, pli: h.entre(0.02, 0.05), onde: h.entre(50, 110) });
  const lui = pose.lui;
  return {
    nom, lui, famille: 'radiateur', piece: p, apple: roomplanDe(p), ...(pose.objets ? { objets: pose.objets } : {}),
    sien: ([x, y, z]) => !!lui && x > lui.x[0] - 0.03 && x < lui.x[1] + 0.03 && y > lui.y[0] - 0.03 && y < lui.y[1] + 0.03 && z > 0.05 && z < lui.z[1] + 0.03,
    juge: (r) => comparer(r, lui).vrais === 1,
  };
}

/** Les radiateurs du plan, contre celui de la scène. Même exigence que l'inventaire : place à 20 cm, largeur à 15. */
export function comparer(r: Pick<PlanRendu, 'objets'>, lui: Boite | undefined): { vrais: number; faux: number; ecarts?: number[] } {
  const poses = r.objets.filter((o) => /radiateur/i.test(`${o.category} ${o.modele}`));
  if (!lui) return { vrais: 0, faux: poses.length };
  const [x, large] = [(lui.x[0] + lui.x[1]) / 2, lui.x[1] - lui.x[0]];
  const bon = poses.find((o) => Math.hypot(o.c[0] - x, o.c[2] - lui.z[1] / 2) < 0.2 && Math.abs(o.large - large) < 0.15);
  return {
    vrais: bon ? 1 : 0,
    faux: poses.length - (bon ? 1 : 0),
    ...(bon ? { ecarts: [bon.c[0] - x, bon.large - large, bon.profond - lui.z[1], bon.c[1] - bon.haut / 2 - lui.y[0], bon.c[1] + bon.haut / 2 - lui.y[1]] } : {}),
  };
}
