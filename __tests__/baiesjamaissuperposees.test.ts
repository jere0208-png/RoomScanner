/**
 * DEUX FENÊTRES NE FINISSENT JAMAIS L'UNE SUR L'AUTRE.
 *
 * Constat (02/01/2027) : 3,50 tapé au mur nord du séjour de l'exemple, et ses
 * deux fenêtres de 1,40 se recouvraient de huit centimètres, sans un mot.
 * Chaque geste rabattait la dernière sur le bout du mur, une par une : aucune ne
 * regardait sa voisine, ni l'épaisseur du mur d'angle. Ici : tous les murs,
 * des deux côtés, à toutes les longueurs, et tous les gestes qui raccourcissent.
 */
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(async () => undefined),
  removeItem: jest.fn(async () => undefined),
}));

import { useScanStore } from '../src/store/scanStore';
import { useAstuce } from '../src/ui/astuce';
import { ouverturesAuMur } from '../src/geometry/apresLeGeste';
import { espacerLesBaies } from '../src/geometry/espacerLesBaies';
import { roomParts, segLength } from '../src/geometry/floorplan';
import { baiesEnFaute } from '../tools/epreuves/baiesEnFaute';

const st = () => useScanStore.getState();
const PLANS: Record<string, () => void> = {
  exemple: () => st().ouvrirExemple(),
  studio: () => st().ouvrirLogement('studio'),
  t2: () => st().ouvrirLogement('t2'),
  t3: () => st().ouvrirLogement('t3'),
};
const mot = () => [useAstuce.getState().courante, ...useAstuce.getState().file].map((a) => a?.texte ?? '').join(' ').trim();
const taire = () => { while (useAstuce.getState().courante) useAstuce.getState().fermer(); };
const photo = () => JSON.stringify([st().walls, st().openings, st().rooms, st().objects, st().fixtures, st().ceiling]);
const LONGUEURS = [1.2, 2, 2.6, 3, 3.5, 4.2, 5.5];

/** Joue le geste ; rend ce qui cloche, et si le plan a bougé. */
const jouer = (quoi: string, geste: () => void): { mal: string[]; bouge: boolean } => {
  const avant = photo();
  const deja = new Set(baiesEnFaute(st().walls, st().openings));
  const combien = st().openings.length;
  taire();
  geste();
  const bouge = photo() !== avant;
  const mal = baiesEnFaute(st().walls, st().openings).filter((m) => !deja.has(m));
  if (st().openings.length !== combien) mal.push(`${combien} ouvertures, puis ${st().openings.length}`);
  if (!bouge && !mot()) mal.push('rien n’a bougé, et rien n’est dit');
  if (bouge) {
    st().undo();
    if (photo() !== avant) mal.push('« Annuler » ne rend pas tout');
  }
  return { mal: mal.map((m) => `${quoi} : ${m}`), bouge };
};

it('le cas signalé : 3,50 m au mur nord du séjour, deux fenêtres de 1,40 m côte à côte', () => {
  st().ouvrirExemple();
  const nord = st().walls.find((w) => w.a.z === 0 && w.b.z === 0 && Math.min(w.a.x, w.b.x) < 0.1)!;
  taire();
  st().coterLeMurEntier(nord.id, 3.5);
  const baies = st().openings.filter((o) => o.a.z === 0 && o.a.x < 3.5).sort((v, w) => v.a.x - w.a.x);
  expect(baies.map((o) => segLength(o).toFixed(2))).toEqual(['1.40', '1.40']);
  expect(baiesEnFaute(st().walls, st().openings)).toEqual([]);
  // Une vraie largeur de mur entre les deux, et l'app le dit.
  expect(baies[1].a.x - baies[0].b.x).toBeGreaterThan(0.1);
  expect(mot()).toMatch(/^Fenêtres rapprochées\. Bureau change aussi de taille\.$/);
});

it('trop court pour leurs largeurs : elles se réduisent ensemble, et l’app le dit', () => {
  st().ouvrirLogement('studio');
  const nord = st().walls.find((w) => w.a.z === 0 && w.b.z === 0)!;
  taire();
  st().coterLeMurEntier(nord.id, 2.6);
  const baies = st().openings.filter((o) => o.a.z === 0);
  expect(baiesEnFaute(st().walls, st().openings)).toEqual([]);
  if (roomParts(st().walls, st().rooms)[0].surface!.area < 20) {
    expect(baies.map((o) => segLength(o).toFixed(2))).toEqual([segLength(baies[0]).toFixed(2), segLength(baies[0]).toFixed(2)]);
    expect(mot()).toMatch(/réduites/);
  }
});

describe.each(Object.keys(PLANS))('%s', (plan) => {
  it('chaque mur, vu de chaque pièce, à chaque longueur', () => {
    PLANS[plan]();
    const mal: string[] = [];
    let n = 0;
    for (const r of st().rooms) for (const id of r.wallIds ?? []) for (const L of LONGUEURS) {
      n++;
      mal.push(...jouer(`${r.name}, ${id} à ${L}`, () => st().coterLeMurEntier(id, L, r.id)).mal);
    }
    expect(n).toBeGreaterThan(60);
    expect(mal).toEqual([]);
  });

  it('chaque mur bougé, des deux côtés', () => {
    PLANS[plan]();
    const mal: string[] = [];
    for (const r of st().rooms) for (const id of r.wallIds ?? []) for (const d of [-2, -1.2, -0.7, -0.3, 0.3, 0.7, 1.2, 2]) {
      const w = st().walls.find((x) => x.id === id)!;
      const L = segLength(w);
      mal.push(...jouer(`${r.name}, ${id} de ${d}`, () => st().bougerLeMur(id, (-(w.b.z - w.a.z) / L) * d, ((w.b.x - w.a.x) / L) * d, r.id)).mal);
    }
    expect(mal).toEqual([]);
  });

  it('« Mesures » de chaque pièce', () => {
    PLANS[plan]();
    const mal: string[] = [];
    // Le séjour en L du studio ne se retaille pas à deux nombres : rien à y mesurer ici.
    for (const r of st().rooms.filter((x) => plan !== 'studio' || x.name === 'Salle d’eau')) for (const l of [1.5, 2.4, 3.5]) for (const p of [1.5, 2.6, 3.5]) mal.push(...jouer(`${r.name} à ${l} × ${p}`, () => st().resizeRoom(r.id, l, p)).mal);
    expect(mal).toEqual([]);
  });
});

it('ne regarder que les ouvertures près du geste donne le même plan que les regarder toutes', () => {
  let [differents, rangees, essais] = [0, 0, 0];
  for (const ouvrir of Object.values(PLANS)) {
    ouvrir();
    const { walls: avant, openings } = st();
    for (const { id } of avant.filter((w) => w.type === 'wall')) {
      for (const [dx, dz] of [[0.4, 0], [-0.9, 0], [0, 0.6], [0, -1.3]]) {
        st().bougerLeMur(id, dx, dz, null);
        const apres = st().walls;
        if (apres === avant) continue;
        st().undo();
        essais++;
        const posees = ouverturesAuMur(avant, apres, openings, openings);
        const [pres, toutes] = [false, true].map((t) => espacerLesBaies(avant, apres, openings, posees, t));
        if (JSON.stringify(pres) !== JSON.stringify(toutes)) differents++;
        if (toutes.openings !== posees || toutes.impossible) rangees++;
      }
    }
  }
  expect(differents).toBe(0);
  // L'épreuve ne vaut que si le rangement a eu à faire.
  expect(essais).toBeGreaterThan(60);
  expect(rangees).toBeGreaterThan(5);
});
