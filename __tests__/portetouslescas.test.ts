/**
 * UNE PORTE, UNE FENÊTRE, DANS TOUS LES CAS — relevé du patron (01/01/2027) :
 * une porte à galandage posée sur un WC ajouté à l'exemple, « beaucoup trop
 * fine », et « impossible de modifier sa largeur. Elle reste fixe. » Puis :
 * « vérifier dans tous les cas possibles que tout est bien faisable ».
 *
 * Le tableau : les quinze modèles × chaque sorte de mur × chaque sorte de plan,
 * et pour chacun la vie entière — poser, élargir, rétrécir, hausser, baisser,
 * changer de modèle, annuler, fermer et rouvrir. Une case ne passe que si la
 * demande donne sa cote, ou la plus grande que le mur permette : jamais moins
 * qu'avant quand on demande plus. Ce que le mur permet, l'épreuve le mesure
 * elle-même, sans rien demander à l'app.
 */
const mockDisque = new Map<string, string>();
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async (k: string) => mockDisque.get(k) ?? null),
  setItem: jest.fn(async (k: string, v: string) => void mockDisque.set(k, v)),
  removeItem: jest.fn(async (k: string) => void mockDisque.delete(k)),
}));

import type { SurfaceData } from 'react-native-room-scan';
import { useScanStore } from '../src/store/scanStore';
import { CATALOGUE, ficheDe, modeleDe, type CleModele } from '../src/geometry/modelesOuvertures';
import { demiFacesDe, murPorteurDe, niveauDe, roomOf, segLength, type Pt, type WallSeg } from '../src/geometry/floorplan';
import { conseilDeLaPorte, copieDOuverture, MOT_DEHORS, motDuDeplacement, rangerLaPorte } from '../src/geometry/placeDesOuvertures';
import { wcDuPatron } from '../tools/epreuves/wcDuPatron';
import { planDeReference } from '../tools/epreuves/plansDeReference';

const st = () => useScanStore.getState();
const baie = (id: string) => st().openings.find((o) => o.id === id)!;
const large = (id: string) => segLength(baie(id));
/**
 * CE QUI GLISSE SE RANGE AUSSI (02/01/2027) : il ne prend pas tout le vide, et
 * l'app dit ce qu'elle a dû adapter. Rangée, et elle le resterait de dix
 * centimètres de plus ? Alors le mur permettait davantage.
 */
const coulisse = (cle: CleModele) => cle === 'galandage' || cle === 'coulissante';
const auPlusLarge = (id: string): boolean => {
  const o = baie(id);
  const [l, k] = [segLength(o), (segLength(o) + 0.1) / segLength(o)];
  const m = { x: (o.a.x + o.b.x) / 2, z: (o.a.z + o.b.z) / 2 };
  const loin = (p: Pt) => ({ x: m.x + (p.x - m.x) * k, z: m.z + (p.z - m.z) * k });
  if (conseilDeLaPorte(o, st().walls, st().openings, st().rooms)?.manque) return true;
  const r = rangerLaPorte({ ...o, a: loin(o.a), b: loin(o.b) }, st().walls, st().openings, st().rooms, { largeurFixe: true });
  return !r || r.largeur < l + 0.05;
};

// ------------------------------------------------------------------ les plans
const uuid = (k: number) => `00000000-0000-4000-8000-${String(k).padStart(12, '0')}`;
const releve = (k: number, type: string, [ax, az, bx, bz]: number[], h = 2.5, yc = 1.25): SurfaceData => {
  const L = Math.hypot(bx - ax, bz - az);
  const [ux, uz] = [(bx - ax) / L, (bz - az) / L];
  return { id: uuid(k), type, length: L, height: h, confidence: 'high', category: type, transform: [ux, 0, uz, 0, 0, 1, 0, 0, -uz, 0, ux, 0, (ax + bx) / 2, yc, (az + bz) / 2, 1] } as unknown as SurfaceData;
};
/** Un scan : des murs à un centimètre près, une façade rendue en deux morceaux, une porte à l'étroit contre un refend. */
const SCAN = [
  [0, 0, 3.1, 0.01], [3.1, 0.01, 7.01, 0], [7.01, 0, 7, 4.2], [7, 4.2, 0, 4.21], [0, 4.21, 0, 0], [4.02, 0, 4, 4.2], [4, 2.1, 7, 2.11], [5.3, 2.1, 5.31, 4.2],
].map((m, i) => releve(i + 1, 'wall', m)).concat([releve(20, 'door', [4.01, 2.3, 4, 3.1], 2.04, 1.02), releve(21, 'window', [1, 0, 2.2, 0], 1.15, 1.5)]);

const vider = () => useScanStore.setState({ walls: [], openings: [], objects: [], rooms: [], fixtures: [], ceiling: [], niveauCourant: 0 } as never);
const PLANS: Record<string, () => void> = {
  vierge: () => {
    st().commencerAuClavier();
    st().arreterPiece(st().addRoomLibre(4, 3, 'Séjour', { auNu: true })!);
    st().arreterPiece(st().addRoomLibre(1.4, 1, 'WC', { auNu: true })!);
  },
  // Le plan du patron : un WC ajouté à l'exemple, puis poussé là où l'on entre.
  'exemple, WC poussé': () => void wcDuPatron(useScanStore),
  'T2 tout prêt': () => st().ouvrirLogement('t2'),
  scanné: () => {
    vider();
    st().finalize({ modelPath: '', passages: 1, surfaces: SCAN, objects: [] } as never);
  },
  'maison à étage': () => {
    vider();
    useScanStore.setState({ ...planDeReference('maison'), niveauCourant: 1, screen: 'result' } as never);
  },
};

// ------------------------------------------------- ce que le mur permet, mesuré ici
const projete = (w: WallSeg, p: Pt) => {
  const L = segLength(w);
  const u = { x: (w.b.x - w.a.x) / L, z: (w.b.z - w.a.z) / L };
  return { t: (p.x - w.a.x) * u.x + (p.z - w.a.z) * u.z, d: (p.z - w.a.z) * u.x - (p.x - w.a.x) * u.z };
};
const memeNiveau = (x: WallSeg, y: WallSeg) => niveauDe(x) === niveauDe(y);
/** Ce que les murs en laissent, une fois par plan et par mur : ils ne bougent pas quand une porte bouge. */
const murs0 = new WeakMap<object, Map<string, { droits: [number, number][]; pris: [number, number][] }>>();
function desMurs(w: WallSeg) {
  const plan = st().walls;
  if (!murs0.has(plan)) murs0.set(plan, new Map());
  const deja = murs0.get(plan)!.get(w.id);
  if (deja) return deja;
  const droits: [number, number][] = [];
  const pris: [number, number][] = [];
  const murs = plan.filter((x) => memeNiveau(x, w) && x.type === 'wall');
  for (const m of murs) {
    const [a, b] = [projete(w, m.a), projete(w, m.b)];
    if (Math.abs(a.d - b.d) < 0.05 * segLength(m)) {
      if (Math.abs(a.d) < 0.06 && Math.abs(b.d) < 0.06) droits.push([Math.min(a.t, b.t) - 0.03, Math.max(a.t, b.t) + 0.03]);
    } else if (Math.min(a.d, b.d) < 0.2 && Math.max(a.d, b.d) > -0.2) {
      const t = a.t + (b.t - a.t) * Math.min(1, Math.max(0, -a.d / (b.d - a.d)));
      // Sa face de chaque côté : celle d'un mur relevé d'un côté est son trait, ou toute son épaisseur.
      const f = demiFacesDe(plan, m);
      const versB = (projete(m, w.b).d - projete(m, w.a).d) > 0;
      pris.push(versB ? [t - f.moins, t + f.plus] : [t - f.plus, t + f.moins]);
    }
  }
  murs0.get(plan)!.set(w.id, { droits, pris });
  return { droits, pris };
}
/** Au pas du centimètre, de part et d'autre de `c`, tant qu'il y a du mur et rien en travers. */
function videAutour(w: WallSeg, c: number, sauf?: string): number {
  const { droits, pris: murees } = desMurs(w);
  const pris = [...murees];
  for (const o of st().openings) {
    if (o.id === sauf || !memeNiveau(o, w)) continue;
    const [a, b] = [projete(w, o.a), projete(w, o.b)];
    if (Math.abs(a.d) < 0.2 && Math.abs(b.d) < 0.2) pris.push([Math.min(a.t, b.t), Math.max(a.t, b.t)]);
  }
  const libre = (t: number) => droits.some(([x, y]) => t >= x && t <= y) && !pris.some(([x, y]) => t > x && t < y);
  if (!libre(c)) return 0;
  let [g, d] = [c, c];
  while (libre(g - 0.01)) g -= 0.01;
  while (libre(d + 0.01)) d += 0.01;
  return d - g;
}
/** Un centimètre de pas, et deux de mur entre deux menuiseries voisines. */
const JEU = 0.055;
const bords = (w: WallSeg) => st().rooms.filter((r) => r.wallIds?.includes(w.id)).length;
const percee = (w: WallSeg) =>
  st().openings.some((o) => {
    const [a, b] = [projete(w, o.a), projete(w, o.b)];
    return memeNiveau(o, w) && Math.abs(a.d) < 0.2 && Math.abs(b.d) < 0.2 && Math.max(a.t, b.t) > 0 && Math.min(a.t, b.t) < segLength(w);
  });
/** Un bout de ce mur n'est qu'une coupe du trait : le mur continue, et rien n'y arrive. */
const decoupe = (w: WallSeg) => videAutour(w, segLength(w) / 2) > segLength(w) + 0.1;

/** Une sorte de mur, et le premier du plan qui en est. `ici` : le bout touché. */
const LIEUX: Record<string, { lequel: (w: WallSeg) => boolean; ici?: [number, number] }> = {
  long: { lequel: (w) => segLength(w) > 2.9 && !percee(w) },
  court: { lequel: (w) => segLength(w) > 0.95 && segLength(w) < 2 && !percee(w) },
  'très court': { lequel: (w) => segLength(w) < 0.9 && !decoupe(w) },
  découpé: { lequel: (w) => decoupe(w) && !percee(w) },
  mitoyen: { lequel: (w) => bords(w) === 2 },
  'au coin': { lequel: (w) => segLength(w) > 1.9 && !percee(w), ici: [0, 0.25] },
  'avec une voisine': { lequel: (w) => percee(w) && segLength(w) > 1 },
};

type Case = 'posée' | 'refusée';
const tableau: Record<string, number> = {};
const defauts: string[] = [];

beforeAll(() => {
  // Les fiches du catalogue se posent toutes ; aucune n'a été oubliée.
  expect(CATALOGUE).toHaveLength(15);
});

describe.each(Object.keys(PLANS))('%s', (plan) => {
  it('chaque modèle, sur chaque sorte de mur : se pose, se règle dans les deux sens, s’annule', () => {
    PLANS[plan]();
    const niveau = st().niveauCourant;
    for (const [lieu, { lequel, ici }] of Object.entries(LIEUX)) {
      const mur = st().walls.find((w) => w.type === 'wall' && niveauDe(w) === niveau && lequel(w));
      if (!mur) continue;
      for (const { cle, type } of CATALOGUE) {
        const ou = `${plan} / ${lieu} / ${cle}`;
        const faux = (quoi: string) => defauts.push(`${ou} : ${quoi}`);
        const avant = JSON.stringify(st().openings);
        const id = (st().addOpening as (...a: unknown[]) => string | undefined)(mur.id, cle, ici, true);
        const issue: Case = id ? 'posée' : 'refusée';
        tableau[`${lieu} ${issue}`] = (tableau[`${lieu} ${issue}`] ?? 0) + 1;
        const passage = type === 'window' ? 0.39 : 0.63;
        if (!id) {
          if (JSON.stringify(st().openings) !== avant) faux('refusée, et le plan a changé');
          // Refusée à tort ? On cherche un vide assez large sur ce morceau.
          let mieux = 0;
          for (let t = 0.05; t < segLength(mur) * (ici ? 0 : 1); t += 0.05) mieux = Math.max(mieux, videAutour(mur, t));
          if (mieux >= Math.max(passage, Math.min(0.8, ficheDe(cle).largeur / 2)) + 0.04) faux(`refusée, et il y a ${mieux.toFixed(2)} m`);
          continue;
        }
        if (large(id) < passage - 1e-6) faux(`née à ${(large(id) * 100).toFixed(0)} cm`);
        const centre = () => {
          const [a, b] = [projete(mur, baie(id).a), projete(mur, baie(id).b)];
          return { de: Math.min(a.t, b.t), c: (a.t + b.t) / 2, d: Math.max(Math.abs(a.d), Math.abs(b.d)) };
        };
        const dansLeMur = (quand: string) => {
          const vide = videAutour(mur, centre().c, id);
          if (centre().d > 0.06 || large(id) > vide + 0.03) faux(`${quand}, elle sort de son vide (${large(id).toFixed(2)} pour ${vide.toFixed(2)})`);
        };
        dansLeMur('posée');
        const permis = videAutour(mur, centre().c, id);
        const rond = cle === 'hublot';
        // En plus : ce qu'on demande, ou tout ce que le mur permet.
        for (const plus of [0.1, 0.2, 0.63, 2]) {
          const w0 = large(id);
          const voulue = Math.round((w0 + plus) * 100) / 100;
          st().resizeOpening(id, voulue);
          const w1 = large(id);
          const possible = Math.min(voulue, rond ? Math.min(permis, baie(id).height + 0.001) : permis);
          if (w1 < w0 - 1e-6) faux(`${voulue.toFixed(2)} demandés, elle RÉTRÉCIT de ${w0.toFixed(2)} à ${w1.toFixed(2)}`);
          else if (coulisse(cle) && w1 < voulue - 1e-6 && w1 < possible - JEU ? !st().adaptee?.mot || !auPlusLarge(id) : w1 < possible - JEU || w1 > voulue + 1e-6) faux(`${voulue.toFixed(2)} demandés, ${w1.toFixed(2)} obtenus, ${possible.toFixed(2)} possibles`);
        }
        dansLeMur('élargie');
        // En moins, toujours.
        for (const v of [large(id) - 0.07, 0.63]) {
          if (v > large(id)) continue;
          st().resizeOpening(id, v);
          if (Math.abs(large(id) - v) > 1e-3) faux(`${v.toFixed(2)} demandés en moins, ${large(id).toFixed(2)} obtenus`);
        }
        // La hauteur, dans les deux sens, sous le plafond, le bas en place.
        const bas = () => baie(id).yCenter - baie(id).height / 2;
        const b0 = bas();
        const { sol, hauteur } = murPorteurDe(baie(id), st().walls.filter((w) => niveauDe(w) === niveau));
        for (const v of [1.1, 2, 9]) {
          if (rond) break;
          st().resizeOpening(id, undefined, v);
          const attendu = Math.min(v, hauteur - (b0 - sol));
          if (Math.abs(baie(id).height - attendu) > 0.01 || Math.abs(bas() - b0) > 1e-6) faux(`${v} m de haut demandés, ${baie(id).height.toFixed(2)} obtenus`);
        }
        // La feuille des cotes donne la même réponse que le bouton « Largeur ».
        const w0 = large(id);
        st().coterOuverture(id, { largeur: 9, hauteur: 2, allege: 0, depuis: Math.max(0, centre().de) });
        if (large(id) < Math.min(permis, 8) - JEU && !(coulisse(cle) && st().adaptee && auPlusLarge(id))) faux(`feuille des cotes : ${large(id).toFixed(2)} au plus, ${permis.toFixed(2)} possibles (partie de ${w0.toFixed(2)})`);
        dansLeMur('cotée');
        // Tout s'annule, jusqu'à la pose.
        for (let k = 0; k < 40 && st().openings.some((o) => o.id === id); k++) st().undo();
        if (JSON.stringify(st().openings) !== avant) faux('« Annuler » n’a pas tout rendu');
      }
    }
    expect(defauts.splice(0)).toEqual([]);
  });

  it('chaque modèle devient chacun des autres, et l’on passe encore par la porte', () => {
    PLANS[plan]();
    const niveau = st().niveauCourant;
    const mur = st().walls.find((w) => w.type === 'wall' && niveauDe(w) === niveau && LIEUX.long.lequel(w)) ?? st().walls.find((w) => niveauDe(w) === niveau && segLength(w) > 2.5)!;
    for (const de of CATALOGUE) {
      const id = st().addOpening(mur.id, de.cle)!;
      for (const vers of CATALOGUE) {
        const w0 = large(id);
        const a0 = baie(id);
        st().setModeleOuverture(id, vers.cle);
        const { sol } = murPorteurDe(baie(id), st().walls.filter((w) => niveauDe(w) === niveau));
        const quoi = `${plan} / ${de.cle} → ${vers.cle}`;
        if (modeleDe(baie(id), sol) !== vers.cle) defauts.push(`${quoi} : reste ${modeleDe(baie(id), sol)}`);
        if (vers.type !== 'window' && large(id) < 0.63 - 1e-6) defauts.push(`${quoi} : ${large(id).toFixed(2)} m, on n’y passe pas`);
        if (w0 >= 0.63 && Math.abs(large(id) - w0) > 1e-6 && !(coulisse(vers.cle) && large(id) < w0 && st().adaptee?.id === id)) defauts.push(`${quoi} : sa largeur a changé`);
        if (vers.cle !== modeleDe(a0, sol)) {
          st().undo();
          if (JSON.stringify(baie(id)) !== JSON.stringify(a0)) defauts.push(`${quoi} : « Annuler » ne la rend pas`);
        }
      }
      st().removeOpening(id);
    }
    expect(defauts.splice(0)).toEqual([]);
  });

  /*
    DÉPLACER, COTER SA PLACE, DUPLIQUER : elle a ses mesures, elle les garde.
    Elle va où on la mène dès qu'elle y tient entière ; sinon elle reste, et
    l'on dit de combien il s'en faut. Jamais plus étroite sans qu'on le sache.
  */
  it('chaque modèle, menée sur chaque mur, cotée à une autre place, dupliquée : entière, ou l’on dit pourquoi', () => {
    PLANS[plan]();
    const niveau = st().niveauCourant;
    const murs = st().walls.filter((w) => w.type === 'wall' && niveauDe(w) === niveau);
    const depart = murs.find((w) => LIEUX.long.lequel(w)) ?? [...murs].sort((x, y) => segLength(y) - segLength(x))[0];
    /** Le plus grand vide de ce mur, et son milieu, sans celle qu'on mène. */
    const vides = murs.map((w) => {
      let mieux = { t: segLength(w) / 2, fin: 0, l: 0 };
      for (let t = 0.05; t < segLength(w); t += 0.05) {
        const l = videAutour(w, t);
        if (l > mieux.l + 0.02) mieux = { t, fin: t, l };
        else if (Math.abs(l - mieux.l) < 0.02 && t - mieux.fin < 0.06) mieux.fin = t;
      }
      return { w, t: mieux.fin ? (mieux.t + mieux.fin) / 2 : mieux.t, l: mieux.l };
    });
    for (const { cle } of CATALOGUE) {
      const ou = `${plan} / ${cle}`;
      const id = st().addOpening(depart.id, cle)!;
      // Sa teinte doit la suivre (et ses cotes ne font plus un seul geste avec la pose).
      st().setTeintePorte(id, '#AA8866');
      const o0 = baie(id);
      // Au millième de millimètre : un calcul refait n'est pas un déplacement.
      const ecrit = () => JSON.stringify(st().openings, (_k, v) => (typeof v === 'number' ? Math.round(v * 1e6) / 1e6 + 0 : v));
      const tout = ecrit();
      const surLeMur = (w: WallSeg, o: WallSeg) => Math.max(Math.abs(projete(w, o.a).d), Math.abs(projete(w, o.b).d)) < 0.07;
      const entiere = (quand: string, k = id, l0 = segLength(o0)) => {
        const o = baie(k);
        if ((Math.abs(segLength(o) - l0) > 1e-4 && !(coulisse(cle) && st().adaptee?.id === k)) || Math.abs(o.height - o0.height) > 1e-6) defauts.push(`${ou}, ${quand} : ${segLength(o0).toFixed(2)} × ${o0.height} devient ${segLength(o).toFixed(2)} × ${o.height}`);
        const w = murs.find((m) => surLeMur(m, o) && projete(m, { x: (o.a.x + o.b.x) / 2, z: (o.a.z + o.b.z) / 2 }).t > -0.01 && projete(m, { x: (o.a.x + o.b.x) / 2, z: (o.a.z + o.b.z) / 2 }).t < segLength(m) + 0.01);
        if (!w) return void defauts.push(`${ou}, ${quand} : hors des murs`);
        const c = (projete(w, o.a).t + projete(w, o.b).t) / 2;
        if (segLength(o) > videAutour(w, c, k) + 0.03) defauts.push(`${ou}, ${quand} : déborde de son vide (${videAutour(w, c, k).toFixed(2)})`);
        for (const c2 of ['modele', 'teintePorte', 'type'] as const) if ((o as never)[c2] !== (o0 as never)[c2]) defauts.push(`${ou}, ${quand} : ${c2} a changé`);
        const chez = st().rooms.find((r) => r.id === roomOf(o));
        if (chez?.wallIds?.length && !murs.some((m) => chez.wallIds!.includes(m.id) && surLeMur(m, o))) defauts.push(`${ou}, ${quand} : rangée dans une pièce que son mur ne borde pas`);
      };
      const annuler = (quand: string) => {
        st().undo();
        if (ecrit() !== tout) defauts.push(`${ou}, ${quand} : un « Annuler » ne rend pas tout`);
      };
      // ——— Au doigt, vers chaque mur ; puis au ras de chaque bout.
      for (const { w, t, l } of vides) {
        for (const cible of [t, 0.02, segLength(w) - 0.02]) {
          const L = segLength(w);
          const p = { x: w.a.x + ((w.b.x - w.a.x) * cible) / L, z: w.a.z + ((w.b.z - w.a.z) * cible) / L };
          const mot = st().deplacerOuverture(id, p);
          const quand = `menée en ${p.x.toFixed(2)} ; ${p.z.toFixed(2)}`;
          const bouge = ecrit() !== tout;
          tableau[`déplacée ${mot ? 'refusée' : 'tenue'}`] = (tableau[`déplacée ${mot ? 'refusée' : 'tenue'}`] ?? 0) + 1;
          entiere(quand);
          if (cible === t) {
            const la = surLeMur(w, baie(id));
            if (!la && !mot) defauts.push(`${ou}, ${quand} : elle n’y va pas, et l’on ne dit rien`);
            if (!la && mot !== MOT_DEHORS && l > segLength(o0) + JEU) defauts.push(`${ou}, ${quand} : elle n’y va pas, et il y a ${l.toFixed(2)}`);
            if (mot && mot !== MOT_DEHORS && !/Descendue|une porte y reste|reste à sa place|se range/.test(mot) && bouge) defauts.push(`${ou}, ${quand} : refusée, et elle a bougé quand même`);
            if (!la && mot && mot !== MOT_DEHORS && !/\d+ cm.*\d+ cm/.test(mot)) defauts.push(`${ou}, ${quand} : « ${mot} » ne chiffre rien`);
          }
          if (bouge) annuler(quand);
        }
      }
      for (const v of vides) {
        // Sur chaque mur où elle tient, refends et voisines compris.
        if (v.w.id !== depart.id) {
          st().deplacerOuverture(id, { x: v.w.a.x + ((v.w.b.x - v.w.a.x) * v.t) / segLength(v.w), z: v.w.a.z + ((v.w.b.z - v.w.a.z) * v.t) / segLength(v.w) });
          if (!surLeMur(v.w, baie(id))) {
            if (ecrit() !== tout) st().undo();
            continue;
          }
        }
        const la = ecrit();
        // Une porte qui glisse s'est peut-être faite plus étroite en arrivant ici, et on l'a dit.
        const l0 = large(id);
        // ——— « Position » : la même largeur, d'un bout à l'autre du mur, et loin dehors.
        for (const part of [0, 0.25, 0.5, 0.75, 1, 20]) {
          const depuis = Math.round(part * segLength(v.w) * 100) / 100;
          const { sol } = murPorteurDe(baie(id), murs);
          st().coterOuverture(id, { largeur: l0, hauteur: baie(id).height, allege: baie(id).yCenter - baie(id).height / 2 - sol, depuis });
          const l = segLength(baie(id));
          if (Math.abs(l - l0) > 0.006 && !(coulisse(cle) && st().adaptee)) defauts.push(`${ou}, cotée à ${depuis.toFixed(2)} : de ${l0.toFixed(2)} à ${l.toFixed(2)}`);
          if (l > videAutour(v.w, (projete(v.w, baie(id).a).t + projete(v.w, baie(id).b).t) / 2, id) + 0.03) defauts.push(`${ou}, cotée à ${depuis.toFixed(2)} : déborde`);
          if (ecrit() !== la) st().undo();
          if (ecrit() !== la) defauts.push(`${ou}, cotée à ${depuis.toFixed(2)} : un « Annuler » ne rend pas tout`);
        }
        // ——— « Dupliquer », jusqu'à remplir le mur : toutes pareilles, jamais l'une sur l'autre.
        let combien = 0;
        for (let k = st().dupliquerOuverture(id); k && combien < 12; k = st().dupliquerOuverture(id)) {
          combien++;
          entiere(`copie ${combien}`, k, l0);
          if (k === id || st().openings.filter((x) => x.id === k).length !== 1) defauts.push(`${ou} : copie sans nom à elle`);
        }
        // Refusée à tort ? Un autre vide, sur ce morceau, l'aurait prise.
        let libre = 0;
        for (let t = 0.05; t < segLength(v.w); t += 0.05) libre = Math.max(libre, videAutour(v.w, t));
        if (combien < 12 && libre > l0 + JEU + (coulisse(cle) ? 0.03 : 0)) defauts.push(`${ou} : plus de copie, et il y a encore ${libre.toFixed(2)}`);
        const faute = copieDOuverture(baie(id), st().walls, st().openings, st().rooms);
        if (combien < 12 && (faute.ok || !/\d+ cm.*\d+ cm/.test(motDuDeplacement(faute) ?? ''))) defauts.push(`${ou} : plus de place, et l’on ne dit pas combien`);
        tableau['copies'] = (tableau['copies'] ?? 0) + combien;
        for (let k = 0; k < combien; k++) st().undo();
        if (ecrit() !== la) defauts.push(`${ou} : « Annuler » ne retire pas les copies`);
        if (la !== tout) st().undo();
      }
      st().removeOpening(id);
    }
    expect(defauts.splice(0)).toEqual([]);
  });

  it('fermé puis rouvert, chaque porte et chaque fenêtre a gardé ses cotes', () => {
    for (const modeles of [['porte', 'galandage', 'un'], ['coulissante', 'vitree', 'hublot'], ['double', 'deux', 'passage']] as CleModele[][]) {
      PLANS[plan]();
      const niveau = st().niveauCourant;
      const murs = st().walls.filter((w) => w.type === 'wall' && niveauDe(w) === niveau);
      murs.forEach((w, i) => {
        const id = (st().addOpening as (...a: unknown[]) => string | undefined)(w.id, modeles[i % 3], undefined, true);
        if (id) st().resizeOpening(id, large(id) + 0.3);
      });
      const lire = () => st().openings.map((o) => `${o.id} ${o.modele ?? o.type} ${segLength(o).toFixed(2)} ${o.a.x.toFixed(2)} ${o.a.z.toFixed(2)} ${o.pivot ?? ''} ${roomOf(o)}`).sort();
      const avant = lire();
      st().commitCurrent();
      const garde = st().currentSaveId!;
      st().reset();
      st().openSave(garde);
      expect(lire()).toEqual(avant);
      st().deleteSave(garde);
    }
  });
});

describe('menée sur un autre mur', () => {
  const mur = (a: Pt, b: Pt) => st().walls.find((w) => [[w.a, w.b], [w.b, w.a]].some(([p, q]) => Math.hypot(p.x - a.x, p.z - a.z) < 0.05 && Math.hypot(q.x - b.x, q.z - b.z) < 0.05))!;
  const poser = () => {
    vider();
    st().commencerAuClavier();
    st().arreterPiece(st().addRoomLibre(4, 3, 'Séjour')!);
    const coins = st().walls.map((w) => w.a);
    const [x0, x1, z0, z1] = [Math.min(...coins.map((p) => p.x)), Math.max(...coins.map((p) => p.x)), Math.min(...coins.map((p) => p.z)), Math.max(...coins.map((p) => p.z))];
    return { x0, x1, z0, z1, haut: mur({ x: x0, z: z0 }, { x: x1, z: z0 }), droite: mur({ x: x1, z: z0 }, { x: x1, z: z1 }), bas: mur({ x: x0, z: z1 }, { x: x1, z: z1 }), gauche: mur({ x: x0, z: z0 }, { x: x0, z: z1 }) };
  };
  it('vue de la pièce, sa poignée reste du même côté, et elle bat toujours chez elle', () => {
    const { x0, x1, z0, z1, haut } = poser();
    const c = { x: (x0 + x1) / 2, z: (z0 + z1) / 2 };
    for (const pivot of ['a', 'b'] as const) {
      const id = st().addOpening(haut.id, 'porte')!;
      useScanStore.setState({ openings: st().openings.map((o) => (o.id === id ? { ...o, pivot } : o)) });
      const main = () => {
        const o = baie(id);
        return Math.sign((o.b.x - o.a.x) * (c.z - o.a.z) - (o.b.z - o.a.z) * (c.x - o.a.x)) * (o.pivot === 'b' ? -1 : 1);
      };
      const m0 = main();
      for (const p of [{ x: x1, z: c.z }, { x: c.x, z: z1 }, { x: x0, z: c.z }, { x: c.x, z: z0 }]) {
        expect(st().deplacerOuverture(id, p)).toBeNull();
        expect(Math.hypot((baie(id).a.x + baie(id).b.x) / 2 - p.x, (baie(id).a.z + baie(id).b.z) / 2 - p.z)).toBeLessThan(0.01);
        expect([pivot, p, main()]).toEqual([pivot, p, m0]);
      }
      st().removeOpening(id);
    }
  });
  it('sous un plafond plus bas, une fenêtre descend et l’on dit de combien ; une porte trop haute reste, et l’on dit pourquoi', () => {
    const { x1, z0, z1, haut, droite } = poser();
    const sol = droite.yCenter - droite.height / 2;
    const fenetre = st().addOpening(haut.id, 'un')!;
    const porte = st().addOpening(haut.id, 'porte', [0, 1], true)!;
    useScanStore.setState({ walls: st().walls.map((w) => (w.id === droite.id ? { ...w, height: 1.9, yCenter: sol + 0.95 } : w)) });
    const [f0, p0] = [baie(fenetre), baie(porte)];
    const la = { x: x1, z: (z0 + z1) / 2 };
    expect(st().deplacerOuverture(porte, la)).toBe(`Mur trop bas : 190 cm, il en faut ${Math.round(p0.height * 100)} cm.`);
    expect(baie(porte).height).toBe(p0.height);
    expect(Math.abs(baie(porte).a.z - p0.a.z)).toBeLessThan(0.01);
    const mot = st().deplacerOuverture(fenetre, la);
    const bas = baie(fenetre).yCenter - f0.height / 2 - sol;
    expect(baie(fenetre).height).toBe(f0.height);
    expect(bas + f0.height).toBeLessThanOrEqual(1.9 + 1e-6);
    expect(mot).toBe(`Descendue à ${Math.round(bas * 100)} cm du sol, pour tenir sous ce plafond.`);
  });
});

afterAll(() => {
  // Chaque sorte de mur a été essayée, et l'on s'est posé partout où l'on passe.
  for (const lieu of Object.keys(LIEUX)) expect((tableau[`${lieu} posée`] ?? 0) + (tableau[`${lieu} refusée`] ?? 0)).toBeGreaterThanOrEqual(15);
  if (process.env.TABLEAU) console.log(tableau);
});
