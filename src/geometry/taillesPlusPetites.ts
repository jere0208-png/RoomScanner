/**
 * LE MÊME MEUBLE, PLUS PETIT — règle du patron (02/01/2027 : « on va au plus
 * logique ») : un canapé de quatre places refusé dans une pièce où le deux
 * places tient, c'était à la personne de chercher. D'abord les tailles du même
 * modèle, puis ses frères du catalogue, du plus grand au plus petit.
 */
import { catalogItem, type CatalogItem } from './catalogue';
import { taillesDuModele } from './reglagesDuMeuble';

/** Une taille de repli, et comment la dire : « Canapé 2 places », « Buffet de 1,20 m ». */
export interface PlusPetit {
  item: CatalogItem;
  dit: string;
}

/** Les largeurs de vente de ce qui n'a pas de réglage de taille (m), et la profondeur quand elle suit. */
const LARGEURS: Record<string, [number, number?][]> = {
  litCoffre: [[1.46, 1.99], [1.26, 1.99], [0.96, 1.99]],
  buffet: [[1.5], [1.2], [0.9]],
  meubleTv: [[1.5], [1.2], [1]],
  dressing: [[1.5], [1.2], [1]],
  armoireCoulissante: [[1.8], [1.5], [1.2]],
  console: [[0.8], [0.6]],
  tableOvale: [[1.6, 0.9], [1.4, 0.8]],
  tableExtensible: [[1.8, 0.9], [1.4, 0.8], [1.2, 0.8]],
  tableBasse: [[1, 0.6], [0.8, 0.5]],
  tableBasseGalet: [[1, 0.6], [0.8, 0.5]],
  tableBasseVerre: [[0.9, 0.55], [0.7, 0.45]],
  tableBasseBloc: [[1, 0.65], [0.8, 0.5]],
  tableHaute: [[1, 0.6], [0.8, 0.6]],
  tableJardin: [[1.2, 0.7], [0.8, 0.7]],
  bancTable: [[1.2], [1]],
  bancLit: [[1], [0.8]],
  ilot: [[1, 0.7], [0.8, 0.6]],
  portant: [[1], [0.8]],
  coiffeuse: [[0.8]],
  bureau: [[1, 0.6], [0.8, 0.5]],
  bureauAngle: [[1.4, 1.2]],
  bureauDebout: [[1.2, 0.7], [1, 0.6]],
  doubleVasque: [[1]],
  baignoire: [[1.6], [1.5], [1.4]],
  baignoireDouche: [[1.6], [1.5], [1.4]],
  baignoireIlot: [[1.6], [1.5], [1.4]],
  baignoireAngle: [[1.3, 1.3], [1.2, 1.2]],
  doucheItalienne: [[1, 0.8], [0.8, 0.8]],
  douche: [[0.8, 0.8], [0.7, 0.7]],
  doucheAngle: [[0.8, 0.8], [0.7, 0.7]],
  billard: [[2.1, 1.2], [1.8, 1]],
  piscine: [[3.6, 3.6], [3, 3], [2.4, 2.4]],
  spa: [[1.8, 1.8], [1.5, 1.5]],
  abri: [[2, 1.5], [1.5, 1.2]],
  parasol: [[1.5, 1.5]],
};

/** Plus petit, c'est un autre article : chacun le suivant de l'autre. */
const SUITES: string[][] = [
  ['canapePanoramique', 'canapeAngle', 'canape3', 'canape2'],
  ['canape4', 'canape3', 'canape2'],
  ['lit180', 'lit160', 'lit140', 'lit120', 'lit90'],
  ['armoire', 'armoire2p'],
  ['commodeLarge', 'commode'],
  ['casiers4', 'casiers2'],
  ['bureauAngle', 'bureau160', 'bureau'],
  ['ilotRepas', 'ilot'],
  ['evierDouble', 'evier'],
  ['doubleVasque', 'lavabo'],
  ['meubleBas120', 'meubleBas80', 'meubleBas', 'meubleBas40'],
  ['meubleHaut120', 'meubleHaut', 'meubleHaut40'],
  ['frigoUs', 'frigo', 'frigoBas'],
  ['tableJardin', 'tableJardinRonde'],
];

const metres = (v: number) => `${v.toFixed(2).replace('.', ',')}\u00a0m`;
const aire = (i: { w: number; d: number }) => i.w * i.d;

export function taillesPlusPetites(pris: CatalogItem): PlusPetit[] {
  const duModele = (i: CatalogItem): PlusPetit[] => [
    ...(LARGEURS[i.key] ?? []).map(([w, d]) => ({ w, d, nom: '', h: undefined as number | undefined })),
    ...taillesDuModele(i.key).map((t) => ({ w: t.w, d: t.d, h: t.h, nom: t.nom })),
  ].map((t) => ({
    item: { ...i, w: t.w, d: t.d ?? i.d, h: t.h ?? i.h },
    // Un lit se dit par son couchage, le reste par sa longueur.
    dit: /^lit/.test(i.key) ? `${i.label.replace(/ \d+$/, '')} ${t.nom || Math.round((t.w - 0.06) * 100)}` : `${i.label} de ${metres(Math.max(t.w, t.d ?? 0))}`,
  }));
  const freres = SUITES.filter((s) => s.includes(pris.key)).flatMap((s) => s.slice(s.indexOf(pris.key) + 1));
  const autres = freres.flatMap((k): PlusPetit[] => {
    const i = catalogItem(k);
    return i ? [{ item: i, dit: i.label }, ...duModele(i)] : [];
  });
  const plusPetit = (p: PlusPetit, que: { w: number; d: number }) =>
    Math.max(p.item.w, p.item.d) <= Math.max(que.w, que.d) + 1e-6 && Math.min(p.item.w, p.item.d) <= Math.min(que.w, que.d) + 1e-6 && aire(p.item) < aire(que) - 0.005;
  const descendre = (l: PlusPetit[]) => l.filter((p) => plusPetit(p, pris)).sort((a, b) => aire(b.item) - aire(a.item));
  return [...descendre(duModele(pris)), ...descendre(autres)];
}

/** Ce qu'on a posé à la place de l'article pris, tel qu'on le dit ; `null` : c'est bien lui. */
export function tailleDeRepli(pris: CatalogItem, o: { modele?: string; width: number; depth: number }): string | null {
  const meme = (i: CatalogItem) => i.key === o.modele && Math.abs(i.w - o.width) < 0.005 && Math.abs(i.d - o.depth) < 0.005;
  return meme(pris) ? null : taillesPlusPetites(pris).find((p) => meme(p.item))?.dit ?? null;
}
