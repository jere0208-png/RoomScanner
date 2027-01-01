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
import { planDeReference } from '../tools/epreuves/plansDeReference';

const st = () => useScanStore.getState();
const baie = (id: string) => st().openings.find((o) => o.id === id)!;
const large = (id: string) => segLength(baie(id));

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
  // Le geste du patron : un WC ajouté à l'exemple, puis poussé là où l'on entre.
  'exemple, WC poussé': () => {
    st().ouvrirExemple();
    const wc = st().addRoomLibre(1.4, 1, 'WC', { auNu: true })!;
    st().arreterPiece(wc);
    st().moveRoom(wc, 1.5, 0);
  },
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
/** Au pas du centimètre, de part et d'autre de `c`, tant qu'il y a du mur et rien en travers. */
function videAutour(w: WallSeg, c: number, sauf?: string): number {
  const murs = st().walls.filter((x) => memeNiveau(x, w) && x.type === 'wall');
  const droits: [number, number][] = [];
  const pris: [number, number][] = [];
  for (const m of murs) {
    const [a, b] = [projete(w, m.a), projete(w, m.b)];
    if (Math.abs(a.d - b.d) < 0.05 * segLength(m)) {
      if (Math.abs(a.d) < 0.06 && Math.abs(b.d) < 0.06) droits.push([Math.min(a.t, b.t) - 0.03, Math.max(a.t, b.t) + 0.03]);
    } else if (Math.min(a.d, b.d) < 0.2 && Math.max(a.d, b.d) > -0.2) {
      const t = a.t + (b.t - a.t) * Math.min(1, Math.max(0, -a.d / (b.d - a.d)));
      // Sa face de chaque côté : celle d'un mur relevé d'un côté est son trait, ou toute son épaisseur.
      const f = demiFacesDe(st().walls, m);
      const versB = (projete(m, w.b).d - projete(m, w.a).d) > 0;
      pris.push(versB ? [t - f.moins, t + f.plus] : [t - f.plus, t + f.moins]);
    }
  }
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
          else if (w1 < possible - JEU || w1 > voulue + 1e-6) faux(`${voulue.toFixed(2)} demandés, ${w1.toFixed(2)} obtenus, ${possible.toFixed(2)} possibles`);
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
        if (large(id) < Math.min(permis, 8) - JEU) faux(`feuille des cotes : ${large(id).toFixed(2)} au plus, ${permis.toFixed(2)} possibles (partie de ${w0.toFixed(2)})`);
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
        if (w0 >= 0.63 && Math.abs(large(id) - w0) > 1e-6) defauts.push(`${quoi} : sa largeur a changé`);
        if (vers.cle !== modeleDe(a0, sol)) {
          st().undo();
          if (JSON.stringify(baie(id)) !== JSON.stringify(a0)) defauts.push(`${quoi} : « Annuler » ne la rend pas`);
        }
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

afterAll(() => {
  // Chaque sorte de mur a été essayée, et l'on s'est posé partout où l'on passe.
  for (const lieu of Object.keys(LIEUX)) expect((tableau[`${lieu} posée`] ?? 0) + (tableau[`${lieu} refusée`] ?? 0)).toBeGreaterThanOrEqual(15);
  if (process.env.TABLEAU) console.log(tableau);
});
