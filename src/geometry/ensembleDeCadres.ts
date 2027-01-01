/**
 * UN MUR DE CADRES, COMPOSÉ — plusieurs cadres, chacun à son image, rangés d'un
 * geste : en ligne, en grille, en escalier ou mêlés. Tant qu'on ne les sépare pas, ils
 * se glissent, se règlent et se retirent ensemble ; séparés, chacun est un cadre comme
 * un autre.
 *
 * Ce qui les tient ensemble est écrit sur chacun (`Ensemble:`, `Rang:`, `Disposition:`,
 * `Ecart:`, `Format:`) : rien d'autre dans le plan, et un cadre supprimé ailleurs ne
 * casse rien. Ce fichier range ; il ne connaît ni l'écran, ni le magasin.
 */
import type { ObjectData } from 'react-native-room-scan';
import { catalogItem } from './catalogue';
import { avecPrecision, precision } from './precisions';
import { objetSurLaFace, poseSurLeMur, type FaceDePose, type Pose } from './poserAuMur';
import { appliquerLeReglage, reglagesDuMeuble, type Reglage } from './reglagesDuMeuble';
import { estVerrouille } from './alignement';

export type Disposition = 'nuage' | 'ligne' | 'grille' | 'escalier';
export const DISPOSITIONS: { valeur: Disposition; nom: string }[] = [
  { valeur: 'nuage', nom: 'Mêlés' },
  { valeur: 'ligne', nom: 'En ligne' },
  { valeur: 'grille', nom: 'En grille' },
  { valeur: 'escalier', nom: 'En escalier' },
];
export interface Composition {
  disposition: Disposition;
  nombre: number;
  /** Entre deux cadres (m). */
  ecart: number;
  /** Le format de base, largeur × hauteur (m). */
  w: number;
  h: number;
}
/** L'article du tiroir qui ouvre une composition. */
export const ARTICLE = 'murDeCadres';
const CADRE = 'affiche';
export const NOMBRE = { min: 2, max: 9 };
const ECART = { min: 0.02, max: 0.2, pas: 0.01 };
const FORMATS: [number, number][] = [[20, 30], [30, 40], [40, 50], [50, 70]];
const IMAGES = ['lignes', 'botanique', 'formes', 'paysage', 'aplats', 'photo', 'soleil'];
/** Chaque cadre à son image. */
const MELEES = 'melees';
export const DEPART: Composition = { disposition: 'nuage', nombre: 5, ecart: 0.05, w: 0.3, h: 0.4 };
/** Le milieu d'un mur de cadres, à hauteur des yeux (m). */
export const MILIEU = 1.55;

export interface Rectangle {
  x0: number;
  y0: number;
  w: number;
  h: number;
}
/** Les formats qui se mêlent : grand, couché, carré, petit. */
const MELES: ((w: number, h: number) => [number, number])[] = [
  (w, h) => [w, h],
  (w, h) => [h, w],
  (w, h) => [w * 1.3, h * 1.3],
  (w) => [w, w],
  (w, h) => [w * 0.8, h * 0.8],
];

/** LES CADRES, du bas à gauche de l'ensemble (m). Ils ne se touchent jamais : l'écart les sépare partout. */
export function disposer(c: Composition): { w: number; h: number; cadres: Rectangle[] } {
  const au = (v: number) => Math.round(v * 1000) / 1000;
  const e = c.ecart;
  const tailles = Array.from({ length: c.nombre }, (_, i): [number, number] => (c.disposition === 'nuage' ? MELES[i % MELES.length](c.w, c.h) : [c.w, c.h]));
  const rangee = (l: [number, number][]) => l.reduce((n, [w]) => n + w, 0) + e * (l.length - 1);
  const cadres: Rectangle[] = [];
  if (c.disposition === 'ligne' || c.disposition === 'escalier') {
    // D'un cadre à l'autre, une marche : la pente d'un vrai escalier, à peu près.
    const marche = c.disposition === 'escalier' ? au(Math.min(c.h * 0.5, (c.w + e) * 0.7)) : 0;
    tailles.forEach(([w, h], i) => cadres.push({ x0: i * (c.w + e), y0: i * marche, w, h }));
  } else {
    /*
      DEUX RANGÉES AUTOUR D'UN AXE, pour les cadres mêlés : ceux du haut s'y posent,
      ceux du bas y pendent. La grille, elle, range tout en lignes égales.
    */
    const parRang = c.disposition === 'nuage' ? Math.ceil(c.nombre / 2) : c.nombre <= 3 ? c.nombre : Math.ceil(c.nombre / (c.nombre > 6 ? 3 : 2));
    const rangs: [number, number][][] = [];
    for (let i = 0; i < tailles.length; i += parRang) rangs.push(tailles.slice(i, i + parRang));
    const large = Math.max(...rangs.map(rangee));
    let y = 0;
    [...rangs].reverse().forEach((r, k) => {
      const haut = Math.max(...r.map(([, h]) => h));
      const bas = c.disposition === 'nuage' && rangs.length === 2 && k === 0;
      let x = (large - rangee(r)) / 2;
      const ligne = r.map(([w, h]) => {
        const q = { x0: x, y0: bas ? y + haut - h : y, w, h };
        x += w + e;
        return q;
      });
      cadres.unshift(...ligne);
      y += haut + e;
    });
  }
  const [x0, x1] = [Math.min(...cadres.map((r) => r.x0)), Math.max(...cadres.map((r) => r.x0 + r.w))];
  const [y0, y1] = [Math.min(...cadres.map((r) => r.y0)), Math.max(...cadres.map((r) => r.y0 + r.h))];
  return { w: au(x1 - x0), h: au(y1 - y0), cadres: cadres.map((r) => ({ x0: au(r.x0 - x0), y0: au(r.y0 - y0), w: au(r.w), h: au(r.h) })) };
}

// ------------------------------------------------- ce que le plan en sait

export const ensembleDe = (o: Pick<ObjectData, 'attributes'>): string | undefined => precision(o.attributes, 'Ensemble');
const rang = (o: ObjectData) => Number(precision(o.attributes, 'Rang') ?? 0);
const NOTES = ['Ensemble', 'Rang', 'Disposition', 'Ecart', 'Format'];

/** La composition lue sur ses cadres. */
export function lire(cadres: ObjectData[]): Composition {
  const a = cadres[0]?.attributes;
  const [w, h] = (precision(a, 'Format') ?? '').split('x').map((v) => Number(v) / 100);
  const ecart = Number(precision(a, 'Ecart')) / 100;
  const d = precision(a, 'Disposition') as Disposition | undefined;
  return {
    disposition: DISPOSITIONS.some((x) => x.valeur === d) ? d! : DEPART.disposition,
    nombre: cadres.length,
    ecart: ecart > 0 ? ecart : DEPART.ecart,
    w: w > 0 ? w : DEPART.w,
    h: h > 0 ? h : DEPART.h,
  };
}

/** L'ensemble, comme un seul objet qu'on prend : sa boîte, son nom, son verrou. */
export function enUnSeul(cadres: ObjectData[], face: FaceDePose, solY: number): ObjectData {
  const p = cadres.map((o) => poseSurLeMur(face, o, solY));
  const [x0, x1] = [Math.min(...p.map((q) => q.x - q.w / 2)), Math.max(...p.map((q) => q.x + q.w / 2))];
  const [y0, y1] = [Math.min(...p.map((q) => q.y)), Math.max(...p.map((q) => q.y + q.h))];
  const pose: Pose = { x: (x0 + x1) / 2, y: y0, w: x1 - x0, h: y1 - y0, d: Math.max(...p.map((q) => q.d)) };
  const un = { ...cadres[0] };
  delete un.nom;
  delete un.teinte;
  return {
    ...objetSurLaFace(un, face, pose, solY),
    id: `ensemble-${ensembleDe(cadres[0])}`,
    modele: ARTICLE,
    attributes: [],
    ...(cadres.some(estVerrouille) ? { verrou: true } : {}),
  } as ObjectData;
}

/** Ce que le doigt peut prendre : un cadre d'un ensemble prend les autres avec lui. */
export function regrouper(objets: ObjectData[], face: FaceDePose, solY: number): { o: ObjectData; cadres?: ObjectData[] }[] {
  const par = new Map<string, ObjectData[]>();
  for (const o of objets) {
    const e = ensembleDe(o);
    if (e) par.set(e, [...(par.get(e) ?? []), o]);
  }
  const vus = new Set<string>();
  return objets.flatMap((o) => {
    const e = ensembleDe(o);
    const cadres = e ? par.get(e)! : undefined;
    // Il n'en reste qu'un : c'est un cadre comme un autre.
    if (!e || !cadres || cadres.length < 2) return [{ o }];
    if (vus.has(e)) return [];
    vus.add(e);
    cadres.sort((a, b) => rang(a) - rang(b));
    return [{ o: enUnSeul(cadres, face, solY), cadres }];
  });
}

/** Chaque cadre suit l'ensemble : mêmes écarts, autre place. */
export function suivreLEnsemble(cadres: ObjectData[], vers: ObjectData, face: FaceDePose, solY: number): ObjectData[] {
  const [a, b] = [poseSurLeMur(face, enUnSeul(cadres, face, solY), solY), poseSurLeMur(face, vers, solY)];
  return cadres.map((o) => {
    const p = poseSurLeMur(face, o, solY);
    return objetSurLaFace(o, face, { ...p, x: p.x + b.x - a.x, y: p.y + b.y - a.y }, solY);
  });
}

/** Séparés : chacun redevient un cadre seul, où il est. */
export const separer = (cadres: ObjectData[]): ObjectData[] =>
  cadres.map((o) => ({ ...o, attributes: NOTES.reduce<string[]>((a, n) => avecPrecision(a, n, null), o.attributes ?? []) }));

/**
 * LES CADRES D'UNE COMPOSITION, posés dans la boîte `p`. Ceux d'avant gardent leur
 * identité, leur image et leur bois ; les neufs prennent les images suivantes.
 */
export function composer(c: Composition, p: Pose, face: FaceDePose, solY: number, piece: string, o: { avant?: ObjectData[]; ensemble: string; numero: () => string }): ObjectData[] {
  const item = catalogItem(CADRE)!;
  const d = disposer(c);
  const avant = o.avant ?? [];
  const bois = precision(avant[0]?.attributes, 'Cadre');
  const sujets = new Set(avant.map((x) => precision(x.attributes, 'Sujet')));
  /** Tous à la même image : les neufs aussi. */
  const commun = avant.length > 1 && sujets.size === 1 ? [...sujets][0] : undefined;
  return d.cadres.map((r, i) => {
    const vieux = avant[i];
    const base: ObjectData =
      vieux ??
      ({
        id: o.numero(), category: item.category, modele: item.key, matiere: item.matiere, roomId: piece, capAuto: true,
        width: r.w, height: r.h, depth: item.d, transform: [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1],
        attributes: [`Sujet:${commun ?? IMAGES[i % IMAGES.length]}`, ...(bois ? [`Cadre:${bois}`] : [])],
      } as ObjectData);
    const notes: [string, string | number][] = [
      ['Ensemble', o.ensemble], ['Rang', i], ['Disposition', c.disposition], ['Ecart', Math.round(c.ecart * 100)], ['Format', `${Math.round(c.w * 100)}x${Math.round(c.h * 100)}`],
    ];
    return objetSurLaFace(
      { ...base, attributes: notes.reduce((a, [n, v]) => avecPrecision(a, n, v), base.attributes ?? []) },
      face,
      { x: p.x - p.w / 2 + r.x0 + r.w / 2, y: p.y + r.y0, w: r.w, h: r.h, d: base.depth },
      solY,
    );
  });
}

// --------------------------------------------------------------- ses réglages

export function reglagesDeLEnsemble(cadres: ObjectData[]): Reglage[] {
  const c = lire(cadres);
  const format = `${Math.round(c.w * 100)} × ${Math.round(c.h * 100)}`;
  const duCadre = reglagesDuMeuble(cadres[0]);
  const bois = duCadre.find((r) => r.cle === 'Cadre');
  const images = duCadre.find((r) => r.cle === 'Sujet');
  const vues = new Set(cadres.map((o) => precision(o.attributes, 'Sujet')));
  return [
    { sorte: 'choix', cle: 'Disposition', nom: 'Disposition', choix: DISPOSITIONS, valeur: c.disposition },
    { sorte: 'nombre', cle: 'Nombre', nom: 'Cadres', valeur: c.nombre, min: NOMBRE.min, max: NOMBRE.max, pas: 1, unite: '' },
    { sorte: 'choix', cle: 'Format', nom: 'Format', choix: FORMATS.map(([w, h]) => `${w} × ${h}`).map((v) => ({ valeur: v, nom: v })), valeur: format },
    { sorte: 'nombre', cle: 'Ecart', nom: 'Écart', valeur: Math.round(c.ecart * 100), min: ECART.min * 100, max: ECART.max * 100, pas: ECART.pas * 100, unite: 'cm' },
    ...(images?.sorte === 'choix' ? [{ ...images, nom: 'Images', choix: [{ valeur: MELEES, nom: 'Mêlées' }, ...images.choix], valeur: vues.size === 1 ? [...vues][0] ?? null : MELEES }] : []),
    ...(bois ? [bois] : []),
  ];
}

/** Un réglage changé : la composition voulue, ou les mêmes cadres dans un autre bois. */
export function reglerLEnsemble(cadres: ObjectData[], cle: string, valeur: string | number): { composition: Composition } | { cadres: ObjectData[] } {
  const c = lire(cadres);
  if (cle === 'Disposition') return { composition: { ...c, disposition: valeur as Disposition } };
  if (cle === 'Nombre') return { composition: { ...c, nombre: Number(valeur) } };
  if (cle === 'Ecart') return { composition: { ...c, ecart: Number(valeur) / 100 } };
  if (cle === 'Format') {
    const [w, h] = String(valeur).split(' × ').map((v) => Number(v) / 100);
    return { composition: { ...c, w, h } };
  }
  return {
    cadres: cadres.map((o, i) => {
      const r = appliquerLeReglage(o, cle, valeur === MELEES ? IMAGES[i % IMAGES.length] : valeur);
      return { ...o, attributes: r.attributes, ...(r.sansTeinte ? { teinte: undefined } : {}) };
    }),
  };
}

/**
 * CE QU'ON ESSAIE QUAND LA COMPOSITION VOULUE NE TIENT PAS, de la plus proche à la plus
 * modeste. Ce qu'on vient de choisir (`cle`) ne cède pas : une disposition ou un nombre
 * prend des cadres plus petits, puis en retire ; un format en retire ; un écart se
 * resserre. Posée à l'instant, la composition garde son format aussi longtemps qu'elle peut.
 */
export function compositionsAEssayer(c: Composition, cle?: string): Composition[] {
  const jusque = (n: number, min: number) => Array.from({ length: Math.max(1, Math.round(n - min) + 1) }, (_, i) => n - i);
  const nombres = jusque(c.nombre, NOMBRE.min);
  const formats = [{ w: c.w, h: c.h }, ...FORMATS.map(([w, h]) => ({ w: w / 100, h: h / 100 })).filter((f) => f.w * f.h < c.w * c.h - 1e-6).reverse()];
  if (cle === 'Ecart') return jusque(Math.round(c.ecart * 100), ECART.min * 100).map((e) => ({ ...c, ecart: e / 100 }));
  if (cle === 'Format') return nombres.map((nombre) => ({ ...c, nombre }));
  if (!cle) return formats.flatMap((f) => nombres.map((nombre) => ({ ...c, ...f, nombre })));
  return nombres.flatMap((nombre) => formats.map((f) => ({ ...c, ...f, nombre })));
}

/** Ces cadres sont-ils déjà rangés ainsi ? */
export const memeComposition = (c: Composition, cadres: ObjectData[]): boolean => {
  const l = lire(cadres);
  return l.disposition === c.disposition && l.nombre === c.nombre && [l.ecart - c.ecart, l.w - c.w, l.h - c.h].every((e) => Math.abs(e) < 1e-6);
};

/** Ce que l'app a posé à la place de ce qu'on voulait, en une phrase. */
export function phraseDeLaPlace(voulue: Composition, posee: Composition, dejaLa: boolean): string {
  const ecart = Math.round(posee.ecart * 100);
  if (ecart !== Math.round(voulue.ecart * 100)) return `${ecart} cm d’écart au plus ici.`;
  if (dejaLa) return `${posee.nombre} cadres au plus ici.`;
  const format = posee.w === voulue.w && posee.h === voulue.h ? '' : ` de ${Math.round(posee.w * 100)} × ${Math.round(posee.h * 100)}`;
  const combien = posee.nombre === voulue.nombre ? 'Cadres' : `${posee.nombre} cadres`;
  return `${format ? `${combien}${format}` : `Posé avec ${posee.nombre} cadres`} : c’est la place libre.`;
}
