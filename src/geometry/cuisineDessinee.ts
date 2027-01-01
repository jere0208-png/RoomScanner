/**
 * LA CUISINE D'UN SEUL TENANT, AU DESSIN.
 *
 * RoomPlan rend chaque élément à sa mesure : le lave-vaisselle à 84 cm, son
 * voisin à 90, l'évier à 92, deux centimètres devant. Le plan de travail
 * montait et descendait des marches, le lave-vaisselle était de chêne dans une
 * cuisine beige, et la poignée d'un placard se coinçait dans l'angle.
 * Une cuisine se pose sous UN plan, au même nu, de la même teinte.
 *
 * Rien ne s'écrit dans le plan : les cotes relevées restent celles du relevé,
 * et les plans déjà faits en profitent. Un élément ne bouge que de quelques
 * centimètres ; au-delà, c'est qu'il n'est pas de cette rangée.
 */
import type { ObjectData } from 'react-native-room-scan';
import { rgbDe, versLab } from './appearance';
import { pointOnSeg, type WallSeg } from './floorplan';
import { SOUS_PLAN } from './modeles3d';

/** Où s'arrêtent les façades, à gauche et à droite : « Coin:0.62,0 » (m). Le reste est pris dans l'angle. */
export const COIN = 'Coin';

/** Le meuble tel qu'on le dessine. `habille` : il porte la façade de la cuisine, et non sa couleur d'appareil. */
export interface Dessine<O> {
  objet: O;
  habille?: boolean;
}

type Lu = ObjectData & { attributes?: string[]; teinte?: string };
/** Une boîte dans le repère d'une autre : `u` le long, `v` vers le fond (l'avant est en −v). */
interface Boite {
  u0: number;
  u1: number;
  v0: number;
  v1: number;
}

const RANGEMENT = /storage|cabinet/i;
const FROID = /refrigerator|fridge/i;
const SALLE_D_EAU = /toilet|bathtub|shower/i;
const CUISSON_OU_EAU = /stove|cooktop|oven|dishwasher|sink/i;
/** Les modules que le rangement du scan a nommés (voir `cuisineRelevee`). */
const MODULES = /^(evier|evierDouble|plaque|plaque80)$/;
/** Ce qu'un élément peut bouger pour rejoindre sa rangée (m). */
const MARCHE = 0.12;
const NU = 0.08;
const JEU = 0.08;
/** Dans l'angle, la bande lisse qui laisse s'ouvrir les portes (m). */
const FILEUR = 0.045;

const dessous = (o: ObjectData) => o.transform[13] - o.height / 2;
const sommet = (o: ObjectData) => o.transform[13] + o.height / 2;
const axes = (o: ObjectData) => {
  const t = o.transform;
  const [lx, lz] = [Math.hypot(t[0], t[2]) || 1, Math.hypot(t[8], t[10]) || 1];
  return { ux: t[0] / lx, uz: t[2] / lx, vx: t[8] / lz, vz: t[10] / lz };
};
/** `b` vue de `a` ; `null` si elles ne sont ni parallèles ni d'équerre. `sens` : 1 même face, −1 dos à dos, 0 d'équerre. */
function vue(a: ObjectData, b: ObjectData): (Boite & { sens: -1 | 0 | 1 }) | null {
  const [r, q] = [axes(a), axes(b)];
  const cos = r.ux * q.ux + r.uz * q.uz;
  if (Math.abs(cos) < 0.985 && Math.abs(cos) > 0.17) return null;
  const droit = Math.abs(cos) < 0.5;
  const [du, dv] = droit ? [b.depth / 2, b.width / 2] : [b.width / 2, b.depth / 2];
  const [dx, dz] = [b.transform[12] - a.transform[12], b.transform[14] - a.transform[14]];
  const [u, v] = [dx * r.ux + dz * r.uz, dx * r.vx + dz * r.vz];
  return { u0: u - du, u1: u + du, v0: v - dv, v1: v + dv, sens: droit ? 0 : cos > 0 ? 1 : -1 };
}
/** La boîte déplacée et retaillée, dans son propre repère. */
function retailler<O extends ObjectData>(o: O, b: Boite): O {
  if (Math.abs(b.u0 + o.width / 2) + Math.abs(b.u1 - o.width / 2) + Math.abs(b.v0 + o.depth / 2) + Math.abs(b.v1 - o.depth / 2) < 1e-5) return o;
  const r = axes(o);
  const [u, v] = [(b.u0 + b.u1) / 2, (b.v0 + b.v1) / 2];
  const t = [...o.transform];
  t[12] += r.ux * u + r.vx * v;
  t[14] += r.uz * u + r.vz * v;
  return { ...o, width: b.u1 - b.u0, depth: b.v1 - b.v0, transform: t };
}
/** Du même dessous au même dessus : le meuble lui-même. Sinon au centième de millimètre, pour que l'altitude du relevé n'y change rien. */
const entre = <O extends ObjectData>(o: O, bas: number, haut: number): O => {
  if (Math.abs(bas - dessous(o)) < 1e-5 && Math.abs(haut - sommet(o)) < 1e-5) return o;
  const t = [...o.transform];
  t[13] = (bas + haut) / 2;
  return { ...o, height: Math.round((haut - bas) * 1e5) / 1e5, transform: t };
};
const avecAttribut = <O extends ObjectData>(o: O, cle: string, valeur: string): O =>
  ({ ...o, attributes: [...((o as Lu).attributes ?? []).filter((a) => !a.startsWith(`${cle}:`)), `${cle}:${valeur}`] });
const memeTeinte = (a?: string, b?: string) => {
  if (!a || !b) return true;
  const [x, y] = [versLab(...rgbDe(a)), versLab(...rgbDe(b))];
  return Math.hypot(x[0] - y[0], x[1] - y[1], x[2] - y[2]) < 12;
};
/** La porte d'un appareil, telle qu'elle se vend : le scan de nuit ne sait pas mieux (voir `teinteDAppareil`). */
const porteVisible = (lue: string): string => {
  const [l] = versLab(...rgbDe(lue));
  return l < 26 ? '#3A3C40' : l > 82 ? '#F1F0EC' : '#B9BDBF';
};
const plusLarge = <O extends ObjectData>(os: O[]): O => os.reduce((m, o) => (o.width > m.width ? o : m));

/** Un élément posé sous le plan de travail, tel que le scan l'a rendu. */
function estSousLePlan(o: Lu, sol: number): boolean {
  const haut = sommet(o) - sol;
  if (dessous(o) - sol > 0.15 || haut < 0.78 || haut > 1.05 || o.depth < 0.45) return false;
  if (o.modele) return MODULES.test(o.modele);
  return RANGEMENT.test(o.category) || /dishwasher|stove|cooktop|oven|sink/i.test(o.category) || (o.attributes ?? []).some((a) => a.startsWith(SOUS_PLAN));
}

/** Ce meuble est-il couvert d'un plan de travail ? Un meuble de cuisine du catalogue, ou un élément bas d'une cuisine relevée. */
export function sousLePlanDeTravail(o: ObjectData, objets: readonly ObjectData[], sol: number): boolean {
  if (o.modele) return /^(meubleBas|meubleAngle|ilot$|fourBas|lv|frigoBas|caveVin|evier)/.test(o.modele) && o.height < 1.1;
  const siens = objets.filter((x) => x.roomId === o.roomId);
  if (siens.some((x) => SALLE_D_EAU.test(x.category)) || !siens.some((x) => x !== o && (CUISSON_OU_EAU.test(x.category) || FROID.test(x.category)))) return false;
  const haut = sommet(o) - sol;
  return estSousLePlan(o, sol) || (/washer|dryer/i.test(o.category) && dessous(o) - sol <= 0.15 && haut >= 0.78 && haut <= 1.05);
}

/**
 * Les éléments de cuisine d'une pièce, tels qu'on les dessine. Une salle d'eau,
 * un salon sans évier ni cuisson n'en ont pas : rien ne change.
 */
export function dessinerLaCuisine<O extends ObjectData>(objets: readonly O[], walls: readonly WallSeg[], sol: number): Map<O, Dessine<O>> {
  const out = new Map<O, Dessine<O>>();
  if (objets.some((o) => SALLE_D_EAU.test(o.category)) || !objets.some((o) => CUISSON_OU_EAU.test(o.category) || FROID.test(o.category))) return out;
  const maintenant = (o: O): O => out.get(o)?.objet ?? o;
  const poser = (o: O, objet: O, habille?: boolean) => out.set(o, { objet, habille: habille ?? out.get(o)?.habille });

  // LES RANGÉES : ce qui se touche, côte à côte ou d'équerre.
  const bas = objets.filter((o) => estSousLePlan(o, sol));
  const seTouchent = (a: O, b: O) => {
    const q = vue(a, b);
    if (!q || q.sens === -1) return false;
    const [du, dv] = [Math.max(q.u0 - a.width / 2, -a.width / 2 - q.u1), Math.max(q.v0 - a.depth / 2, -a.depth / 2 - q.v1)];
    if (q.sens === 0) return du <= 0.1 && dv <= 0.1;
    return du <= JEU && -dv > Math.min(a.depth, b.depth) / 2;
  };
  const libres = new Set(bas);
  const rangees: O[][] = [];
  for (const depart of bas) {
    if (!libres.delete(depart)) continue;
    const suite = [depart];
    for (let k = 0; k < suite.length; k++) for (const o of [...libres]) if (seTouchent(suite[k], o)) { libres.delete(o); suite.push(o); }
    rangees.push(suite);
  }
  const loinDesMurs = (o: O) => o.depth >= 0.7 && walls.every((w) => pointOnSeg({ x: o.transform[12], z: o.transform[14] }, w.a, w.b).dist > o.depth / 2 + 0.45);
  const ilots = rangees.filter((r) => r.every(loinDesMurs));
  // Une ligne sans appareil en est une aussi, à la profondeur d'une cuisine : un buffet de salon fait quarante-cinq.
  const lignes = rangees.filter((r) => !ilots.includes(r) && r.some((o) => o.depth >= 0.55 || CUISSON_OU_EAU.test(o.category) || ((o as Lu).attributes ?? []).some((a) => a.startsWith(SOUS_PLAN))));
  const habit = (r: readonly O[]): O | undefined => {
    const meubles = r.filter((o) => RANGEMENT.test(o.category) || /^evier/.test(o.modele ?? ''));
    return meubles.length > 0 ? plusLarge(meubles) : undefined;
  };
  /** La teinte de la rangée, sauf sur ce qu'on a repeint et sur un meuble franchement d'une autre couleur. */
  const habiller = (o: O, modele: O): { objet: O; habille: boolean } => {
    const objet = maintenant(o);
    const lu = objet as Lu;
    const teinte = (modele as Lu).teinte;
    // Le lave-vaisselle dont la porte n'est pas de la couleur des façades en est un qu'on voit : blanc, noir ou inox.
    if (!lu.teinte && /dishwasher/i.test(o.category) && !memeTeinte(o.color, modele.color)) return { objet: { ...objet, teinte: porteVisible(o.color!) }, habille: false };
    if (lu.teinte || (RANGEMENT.test(o.category) && !memeTeinte(o.color, modele.color)) || /washer|dryer/i.test(o.category.replace(/dishwasher/i, ''))) return { objet, habille: false };
    return { objet: { ...objet, color: modele.color, ...(teinte ? { teinte } : {}) }, habille: true };
  };

  for (const rangee of [...lignes, ...ilots]) {
    const ilot = ilots.includes(rangee);
    const plan = sommet(habit(rangee) ?? plusLarge(rangee));
    for (const o of rangee) if (Math.abs(sommet(o) - plan) <= MARCHE) poser(o, entre(o, sol, plan));
    // AU MÊME NU, ET SANS JOUR ENTRE EUX, le long de chaque mur.
    const vus = new Set<O>();
    for (const o of rangee) {
      if (vus.has(o)) continue;
      const ligne = rangee.filter((b) => b === o || (vue(o, b)?.sens === 1 && Math.abs((vue(o, b)!.v0 + vue(o, b)!.v1) / 2) < 0.3));
      ligne.forEach((b) => vus.add(b));
      const r = habit(ligne) ?? plusLarge(ligne);
      const places = ligne.map((b) => ({ b, q: b === r ? { u0: -r.width / 2, u1: r.width / 2, v0: -r.depth / 2, v1: r.depth / 2 } : vue(r, b)! })).sort((a, b) => a.q.u0 + a.q.u1 - b.q.u0 - b.q.u1);
      const neuves = places.map(({ q }) => ({
        ...q,
        v0: Math.abs(q.v0 + r.depth / 2) <= NU ? -r.depth / 2 : q.v0,
        v1: Math.abs(q.v1 - r.depth / 2) <= NU ? r.depth / 2 : q.v1,
      }));
      for (let k = 1; k < neuves.length; k++) {
        const [a, b] = [neuves[k - 1], neuves[k]];
        if (Math.abs(b.u0 - a.u1) <= JEU) a.u1 = b.u0 = (a.u1 + b.u0) / 2;
      }
      places.forEach(({ b }, k) => {
        const q = vue(b, r) ?? { u0: 0, u1: 0, v0: 0, v1: 0 };
        // Du repère de la rangée à celui de l'élément : mêmes axes, une translation.
        const [du, dv] = b === r ? [0, 0] : [(q.u0 + q.u1) / 2, (q.v0 + q.v1) / 2];
        const n = neuves[k];
        poser(b, retailler(maintenant(b), { u0: n.u0 + du, u1: n.u1 + du, v0: n.v0 + dv, v1: n.v1 + dv }));
      });
    }
    // L'ANGLE : un des deux plans court jusqu'au mur, l'autre vient buter contre lui.
    for (const o of rangee) {
      for (const p of rangee) {
        const [a, b] = [maintenant(o), maintenant(p)];
        const q = vue(a, b);
        if (!q || q.sens !== 0 || o === p) continue;
        const [demi, avant] = [a.width / 2, -a.depth / 2];
        const droite = q.u0 + q.u1 > 0;
        // De combien le bout de `o` passe derrière la façade de `p`, et de combien il s'en faut de son dos.
        const entree = droite ? demi - q.u0 : q.u1 + demi;
        const manque = droite ? q.u1 - demi : -demi - q.u0;
        if (entree < -0.1 || Math.abs(q.v1 - avant) > 0.1 || manque < -0.15) continue;
        // `p` s'arrête au nu de `o` ; `o` va jusqu'au dos de `p`, s'il y est presque.
        const ecart = avant - q.v1;
        const s = axes(b);
        const r = axes(a);
        const versO = s.ux * r.vx + s.uz * r.vz > 0 ? 1 : -1;
        poser(p, retailler(b, { u0: -b.width / 2 - (versO < 0 ? ecart : 0), u1: b.width / 2 + (versO > 0 ? ecart : 0), v0: -b.depth / 2, v1: b.depth / 2 }));
        const plus = manque < b.depth + 0.1 && entree > 0.1 ? Math.max(0, Math.min(manque, 0.15)) : 0;
        const allonge = retailler(a, { u0: -demi - (droite ? 0 : plus), u1: demi + (droite ? plus : 0), v0: avant, v1: -avant });
        // La façade s'arrête avant l'angle ; celle d'en face aussi, d'une bande lisse.
        poser(o, arreter(allonge, droite, Math.max(0, entree) + plus + FILEUR));
        poser(p, arreter(maintenant(p), versO > 0, FILEUR));
      }
    }
    // Ce qui est encastré dans le plan suit le plan : une plaque au-dessus d'un four, une cuve.
    for (const p of objets) {
      if (p.modele || p.height > 0.45 || !/stove|cooktop|sink/i.test(p.category)) continue;
      const sous = rangee.find((o) => {
        const q = vue(o, p);
        return !!q && Math.abs(q.u0 + q.u1) < o.width && Math.abs(q.v0 + q.v1) < o.depth && Math.abs(sommet(p) - sommet(o)) < 0.12;
      });
      const monte = sous ? sommet(maintenant(sous)) + 0.006 - sommet(p) : 0;
      if (Math.abs(monte) > 0.003) poser(p, entre(p, dessous(p) + monte, sommet(p) + monte));
    }
    const modele = habit(rangee);
    for (const o of rangee) {
      const { objet: vetu, habille } = modele ? habiller(o, modele) : { objet: maintenant(o), habille: false };
      // Ce qui ne touche aucun mur se voit de dos (voir `cuisineBas`).
      const r = axes(vetu);
      const dos = { x: vetu.transform[12] + (r.vx * vetu.depth) / 2, z: vetu.transform[14] + (r.vz * vetu.depth) / 2 };
      const objet = walls.every((w) => pointOnSeg(dos, w.a, w.b).dist > 0.3) ? avecAttribut(vetu, 'Dos', 'libre') : vetu;
      poser(o, RANGEMENT.test(o.category) && !o.modele ? { ...objet, modele: ilot ? 'ilot' : 'meubleBas' } : objet, habille);
    }
  }

  // L'ÎLOT regarde la cuisine, et son plan déborde du côté des tabourets.
  for (const ilot of ilots) {
    const o = plusLarge(ilot);
    const cote = (b: ObjectData) => { const q = vue(o, b); return q ? (q.v0 + q.v1) / 2 : 0; };
    const assis = objets.filter((b) => /chair/i.test(b.category)).filter((b) => {
      const r = axes(o);
      const [dx, dz] = [b.transform[12] - o.transform[12], b.transform[14] - o.transform[14]];
      const [u, v] = [dx * r.ux + dz * r.uz, dx * r.vx + dz * r.vz];
      return Math.abs(u) < o.width / 2 && Math.abs(v) < o.depth / 2 + 0.6;
    }).map((b) => {
      const r = axes(o);
      return (b.transform[12] - o.transform[12]) * r.vx + (b.transform[14] - o.transform[14]) * r.vz;
    });
    const poids = assis.length > 0 ? assis.reduce((s, v) => s + v, 0) : -lignes.flat().reduce((s, b) => s + cote(b), 0);
    for (const b of ilot) {
      let objet = maintenant(b);
      if (poids < -0.01) objet = { ...objet, transform: objet.transform.map((x, k) => (k === 0 || k === 2 || k === 8 || k === 10 ? -x : x)) };
      if (ilot.length === 1 && assis.length > 0 && o.depth >= 0.8 && !b.modele) objet = { ...objet, modele: 'ilotRepas' };
      poser(b, objet);
    }
  }
  if (lignes.length === 0) return out;

  const cuisine = lignes.flat();
  const modele = habit(cuisine);
  const contre = (o: O, autres: readonly O[], jeu = 0.1) =>
    autres.some((b) => { const q = vue(o, b); return b !== o && !!q && Math.max(q.u0 - o.width / 2, -o.width / 2 - q.u1) <= jeu && Math.max(q.v0 - o.depth / 2, -o.depth / 2 - q.v1) <= jeu; });
  /*
    LES COLONNES, et le réfrigérateur qui se cache derrière une façade.
    L'APPAREIL QUE LA PERSONNE VOIT CHEZ ELLE RESTE VISIBLE : il faut qu'il monte
    à 2,05 m (aucun modèle en pose libre n'y va), du même haut, au même nu et de
    la même teinte qu'une colonne qui le touche. Une seule de ces mesures manque,
    et c'est un réfrigérateur posé.
  */
  const hauts = objets.filter((o) => (!o.modele || o.modele === 'colonneFour') && dessous(o) - sol < 0.15 && o.height >= 1.8 && o.depth >= 0.5 && o.depth <= 0.75);
  const placards = hauts.filter((o) => RANGEMENT.test(o.category) || o.modele === 'colonneFour');
  const froids = hauts.filter((o) => FROID.test(o.category));
  const derriereUneFacade = (f: O, p: O) => {
    const q = vue(f, p);
    return q?.sens === 1 && contre(f, [p], 0.05) && Math.abs(sommet(p) - sommet(f)) <= 0.08 && Math.abs(q.v0 + f.depth / 2) <= 0.05 && !!f.color && !!p.color && memeTeinte(f.color, p.color);
  };
  const encastres = froids.filter((f) => sommet(f) - sol >= 2.05 && f.width <= 0.72 && placards.some((p) => derriereUneFacade(f, p)));
  const colonnes = [...placards.filter((p) => p.width <= 0.75 && contre(p, [...cuisine, ...hauts])), ...encastres];
  if (colonnes.length > 0) {
    const tete = plusLarge(colonnes.filter((o) => RANGEMENT.test(o.category) || o.modele).concat(colonnes).slice(0, 1));
    for (const o of colonnes) {
      const q = vue(tete, o);
      let objet = entre(o, sol, Math.abs(sommet(o) - sommet(tete)) <= MARCHE ? sommet(tete) : sommet(o));
      if (q?.sens === 1 && o !== tete) {
        const ecart = q.v0 + tete.depth / 2;
        if (Math.abs(ecart) <= NU) objet = retailler(objet, { u0: -o.width / 2, u1: o.width / 2, v0: -o.depth / 2 - ecart, v1: o.depth / 2 });
      }
      poser(o, { ...objet, modele: o.modele ?? (FROID.test(o.category) ? 'frigoEncastre' : 'colonneCuisine') });
      const habille = habiller(o, modele ?? tete);
      poser(o, habille.objet, habille.habille);
    }
  }

  // LES MEUBLES HAUTS : même dessous, même dessus, même nu.
  const suspendus = objets.filter((o) => !o.modele && RANGEMENT.test(o.category) && dessous(o) - sol > 1.1 && o.height >= 0.3 && o.height <= 1.3 && o.depth <= 0.5);
  if (suspendus.length > 0) {
    const r = plusLarge(suspendus);
    for (const o of suspendus) {
      const proche = (a: number, b: number) => (Math.abs(a - b) <= 0.1 ? b : a);
      let objet = entre(o, proche(dessous(o), dessous(r)), proche(sommet(o), sommet(r)));
      const ecart = r.depth - o.depth;
      if (Math.abs(ecart) <= NU) objet = retailler(objet, { u0: -o.width / 2, u1: o.width / 2, v0: -o.depth / 2 - ecart, v1: o.depth / 2 });
      poser(o, objet);
      if (modele) {
        const { objet: h, habille } = habiller(o, memeTeinte(o.color, modele.color) ? modele : r);
        poser(o, h, habille);
      }
    }
  }
  return out;
}

/** Les façades de ce meuble s'arrêtent à `l` de son bout. */
function arreter<O extends ObjectData>(o: O, droite: boolean, l: number): O {
  const dit = ((o as Lu).attributes ?? []).find((a) => a.startsWith(`${COIN}:`))?.slice(COIN.length + 1).split(',').map(Number) ?? [0, 0];
  const [g, d] = droite ? [dit[0], Math.max(dit[1], l)] : [Math.max(dit[0], l), dit[1]];
  return avecAttribut(o, COIN, `${g.toFixed(3)},${d.toFixed(3)}`);
}
