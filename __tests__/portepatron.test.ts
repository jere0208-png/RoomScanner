/**
 * LE WC DU PATRON, D'UN BOUT À L'AUTRE — relevé du 01/01/2027 : sur l'exemple,
 * un WC ajouté puis poussé devant l'entrée, une porte à galandage sur ce mur.
 * « Lors de la visite je la trouvais beaucoup trop fine. J'ai essayé de
 * modifier sa largeur et c'était impossible. Elle reste fixe. »
 *
 * Elle naissait à 39 cm ; demander 93 la ramenait à 36, sans un mot. Le mur
 * était coupé en deux là où le WC s'était d'abord posé, et rien ne le disait.
 */
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(async () => undefined),
  removeItem: jest.fn(async () => undefined),
}));

import { useScanStore } from '../src/store/scanStore';
import { CATALOGUE, ficheDe, logementQuiManque } from '../src/geometry/modelesOuvertures';
import * as place from '../src/geometry/placeDesOuvertures';
import { segLength, type WallSeg } from '../src/geometry/floorplan';
import { buildScene } from '../src/geometry/scene3d';
import { ecrireCm, lireCote } from '../src/components/MurNeufSheet';
import { wcDuPatron } from '../tools/epreuves/wcDuPatron';
import { MAQUETTE, matieresDesSols, plinthesDesPieces } from '../src/ui/maquette';

const st = () => useScanStore.getState();
const baie = (id: string) => st().openings.find((o) => o.id === id)!;
const poser = (...a: unknown[]) => (st().addOpening as (...x: unknown[]) => string | undefined)(...a);

/** L'exemple, son WC, et la porte que le patron y a mise. */
function leCasDuPatron(modele = 'galandage') {
  const { wc, mur } = wcDuPatron(useScanStore);
  return { wc, mur, id: poser(mur.id, modele, [0, 1], true)! };
}
const scene = () =>
  buildScene(st().walls, st().openings, st().objects as never, {
    palette: MAQUETTE, showSurfaces: true, showSol: true, rooms: st().rooms as never,
    matieres: matieresDesSols(st().rooms), plinthes: plinthesDesPieces(st().rooms),
  } as never);

it('la porte naît assez large pour qu’on y passe, franchit la coupe du trait, et ne rétrécit jamais', () => {
  const { id } = leCasDuPatron();
  const l0 = segLength(baie(id));
  expect(l0).toBeGreaterThanOrEqual(0.63);
  for (const v of [0.83, 0.93, 1.2]) {
    st().resizeOpening(id, v);
    expect(segLength(baie(id))).toBeGreaterThanOrEqual(l0 - 1e-6);
  }
});

it('quand le mur ne va pas plus loin, l’app le dit ; et les pastilles ne proposent que ce qui tient', () => {
  const { id } = leCasDuPatron();
  const max = place.largeurMaxDe(baie(id), st().walls, st().openings);
  expect(place.motDuMaximum(0.93, max)).toBe(`${Math.round(segLength(baie(id)) * 100)} cm au plus sur ce mur.`);
  expect(place.motDuMaximum(0.63, max)).toBeNull();
  for (const v of place.largeursPossibles([0.63, 0.73, 0.83, 0.93], max)) expect(v).toBeLessThanOrEqual(max + 1e-6);
  // Et le galandage, là où il « n'y en avait pas », s'est rangé de lui-même dans le prolongement du mur.
  const conseil = () => place.conseilDeLaPorte(baie(id), st().walls, st().openings, st().rooms);
  expect(logementQuiManque(baie(id), st().walls, st().openings)).toBeNull();
  expect(conseil()?.manque).toBeUndefined();
  // Le mur coupé net de part et d'autre, rien n'est possible : on le chiffre, et l'on propose ce qui bat.
  const o = baie(id);
  const [x0, x1] = [Math.min(o.a.x, o.b.x) - 0.08, Math.max(o.a.x, o.b.x) + 0.08];
  const mur = { ...st().walls.find((w) => w.type === 'wall')!, id: 'seul', a: { x: x0, z: o.a.z }, b: { x: x1, z: o.a.z } };
  expect(place.conseilDeLaPorte(o, [mur], [o])).toMatchObject({ manque: true, modele: 'porte', mot: expect.stringMatching(/^Pas de quoi la ranger sur ce mur : il faut \d+ cm à côté, il (y en a \d+ cm|n’y en a pas)\.$/) });
  st().setModeleOuverture(id, 'porte');
  expect(conseil()).toBeNull();
});

it('en volume, le passage a la largeur demandée, et rien ne le barre', () => {
  for (const { cle, type } of CATALOGUE) {
    if (type === 'window') continue;
    const { id } = leCasDuPatron(cle);
    const o = baie(id);
    const L = segLength(o);
    const [x0, x1] = [Math.min(o.a.x, o.b.x), Math.max(o.a.x, o.b.x)];
    const { faces, meubles } = scene();
    const barre = faces.filter((f) => f.plinthe && Math.max(...f.pts.map((p) => p.y)) > 0.02 && f.pts.every((p) => p.y < 0.1 && Math.abs(p.z - 6.07) < 0.16) &&
      Math.min(...f.pts.map((p) => p.x)) < x1 - 0.06 && Math.max(...f.pts.map((p) => p.x)) > x0 + 0.06 &&
      Math.max(...f.pts.map((p) => p.x)) - Math.min(...f.pts.map((p) => p.x)) > 0.05);
    expect([cle, barre.length]).toEqual([cle, 0]);
    // Et son seuil va d'un bord à l'autre, par-dessus la coupe du trait.
    const seuil = faces.filter((f) => f.pts.every((p) => p.y < 0.021 && p.y > 0.0005 && p.x > x0 - 0.02 && p.x < x1 + 0.02 && Math.abs(p.z - 6.07) < 0.1)).flatMap((f) => f.pts.map((p) => p.x));
    expect([cle, Math.max(...seuil) - Math.min(...seuil) > L - 0.03]).toEqual([cle, true]);
    const porte = meubles!.find((m) => m.category === 'porte3d' && Math.hypot(m.cx - (x0 + x1) / 2, m.cz - 6.0) < 0.25);
    if (type === 'door' && cle !== 'garage' && cle !== 'placard') {
      expect([cle, !!porte]).toEqual([cle, true]);
      expect([cle, Math.abs(porte!.width - L) < 0.011]).toEqual([cle, true]);
    }
  }
});

it('une porte neuve ne se pose pas où l’on ne passe pas : à côté s’il y a la place, sinon l’app dit pourquoi', () => {
  st().ouvrirExemple();
  const fiche = ficheDe('porte');
  const mots = new Set<string>();
  for (const w of st().walls as WallSeg[]) {
    const pose = place.placeDeLaPose(w, st().walls, st().openings, fiche, { aCote: true, rooms: st().rooms });
    const avant = st().openings.length;
    const id = poser(w.id, 'porte', undefined, true);
    expect(!!id).toBe(pose.ok);
    if (id) {
      expect(segLength(baie(id))).toBeGreaterThanOrEqual(0.63 - 1e-6);
      st().undo();
    } else {
      const mot = place.motDeLaPlace(pose, fiche);
      expect(mot).toBeTruthy();
      mots.add(mot!);
    }
    expect(st().openings).toHaveLength(avant);
  }
  for (const m of mots) expect(m.length).toBeLessThan(110);
});

it('ce que la feuille écrit, elle le relit pareil : « Appliquer » sans rien changer ne bouge rien', () => {
  for (let mm = 0; mm <= 3000; mm++) expect(Math.abs(lireCote(ecrireCm(mm / 1000))! - mm / 1000)).toBeLessThanOrEqual(0.0051);
});
