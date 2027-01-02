/**
 * LES LAMPES, CHERCHÉES PARMI LES MEUBLES. « Lustre », « applique » ou « spot »
 * répondaient « Aucun meuble à ce nom » : elles se posent au plafond et aux murs,
 * par les idées d'éclairage. Celui qui cherche ne sait pas où l'app les range.
 *
 * Chaque mot tapé doit désigner une lampe, ou dire où elle va : « lampe de
 * chevet » et « lampe de bureau » restent des meubles, qui se posent.
 */
import { LUMINAIRES, type ModeleDeLuminaire } from './luminaires';

const propre = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/œ/g, 'oe');
const singulier = (m: string) => (m.length > 3 && /[sx]$/.test(m) ? m.slice(0, -1) : m);

type Genre = 'pend' | 'plafond' | 'mur' | 'spot' | 'ruban';
const genreDe = (m: ModeleDeLuminaire): Genre =>
  /^(spot|rail)/.test(m.id) ? 'spot' : m.pose === 'mural' ? 'mur' : m.pose === 'ruban' ? 'ruban' : m.pose === 'plafond' ? 'plafond' : 'pend';

const TOUS: Genre[] = ['pend', 'plafond', 'mur', 'spot', 'ruban'];
const MOTS: Record<string, Genre[]> = {
  lustre: ['pend'], suspension: ['pend'], pendant: ['pend'],
  plafonnier: ['plafond'],
  applique: ['mur'], liseuse: ['mur'],
  spot: ['spot'], encastre: ['spot'], projecteur: ['spot'],
  ruban: ['ruban'], led: ['ruban', 'spot'], bandeau: ['ruban'], corniche: ['ruban'],
  lampe: TOUS, luminaire: TOUS, eclairage: TOUS, lumiere: TOUS, ampoule: TOUS,
};
/** Ils ne désignent pas de lampe, mais n'en écartent pas : « applique murale », « lustre pour le salon ». */
const AUTOUR = /^(de|du|des|d|l|la|le|les|un|une|a|au|aux|en|pour|mural|murale|plafond|mur|salon|sejour|cuisine|chambre|entree|couloir|salle|manger|eau|bain|interieur|petit|petite|grand|grande|design|moderne)$/;

/** Une lettre oubliée, en trop ou remplacée : « plafonier », « aplique ». */
function aUneLettrePres(a: string, b: string): boolean {
  if (Math.min(a.length, b.length) < 5 || Math.abs(a.length - b.length) > 1) return false;
  let i = 0;
  while (i < a.length && a[i] === b[i]) i++;
  const [x, y] = [a.slice(i), b.slice(i)];
  return x.slice(1) === y.slice(1) || x === y.slice(1) || x.slice(1) === y;
}
/** Le mot entier, son début dès quatre lettres, ou à une faute près. */
const dit = (tape: string, mot: string) => tape === mot || (tape.length >= 4 && mot.startsWith(tape)) || aUneLettrePres(tape, mot);

/** Les modèles que ces mots désignent ; vide : on ne cherche pas une lampe. */
export function lampesCherchees(quete: string): ModeleDeLuminaire[] {
  const mots = propre(quete).split(/[\s'’-]+/).filter(Boolean).map(singulier);
  let nomme = false;
  let reste = LUMINAIRES;
  for (const m of mots) {
    const genres = new Set(Object.entries(MOTS).flatMap(([mot, g]) => (dit(m, mot) ? g : [])));
    const siens = reste.filter((l) => genres.has(genreDe(l)) || (m.length >= 4 && propre(l.nom).split(/[\s'’-]+/).some((n) => singulier(n) === m)));
    if (genres.size > 0 && siens.length > 0) nomme = true;
    else if (siens.length === 0 || !genres.size) {
      if (AUTOUR.test(m)) continue;
      // « Globe », « rail », « abat-jour » : le nom d'un modèle suffit ; « table » ou « verre », non.
      if (siens.length === 0 || !/^(globe|rail|abat|jour|opalin|anneau|tambour)$/.test(m)) return [];
      nomme = true;
    }
    reste = siens;
  }
  return nomme ? reste : [];
}

const TITRES: Record<Genre, string> = { pend: 'Lustres et suspensions', plafond: 'Plafonniers', mur: 'Appliques', spot: 'Spots', ruban: 'Rubans lumineux' };
/** Comment les appeler d'un mot : leur sorte, s'il n'y en a qu'une. */
export function titreDesLampes(lampes: readonly ModeleDeLuminaire[]): string {
  const sortes = new Set(lampes.map(genreDe));
  return sortes.size === 1 ? TITRES[[...sortes][0]] : 'Lampes du plafond et des murs';
}

/** Quelques-unes à montrer, une de chaque sorte d'abord. */
export function quelquesLampes(lampes: readonly ModeleDeLuminaire[], combien: number): ModeleDeLuminaire[] {
  const vues = new Set<Genre>();
  const premieres = lampes.filter((l) => !vues.has(genreDe(l)) && vues.add(genreDe(l)));
  return [...premieres, ...lampes.filter((l) => !premieres.includes(l))].slice(0, combien);
}
