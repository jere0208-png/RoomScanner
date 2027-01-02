/**
 * DES PIÈCES ACCOLÉES PARTOUT, AU HASARD (graine) — demande du patron (02/01/2027) :
 * un mur va d'un angle à l'autre, et chaque geste le garde d'un seul tenant. Chaque
 * mur est bougé de ±15 cm, puis ceux que coupe une pièce accolée sont cotés.
 */
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(async () => undefined),
  removeItem: jest.fn(async () => undefined),
}));
import { combienDeMurs, longueurDuMur, memeMur, murEntier, type MurEntier } from '../src/geometry/murEntier';
import { niveauDe, pointOnSeg, roomParts, segLength } from '../src/geometry/floorplan';
import { useScanStore } from '../src/store/scanStore';
import { PRETS, RELEVES, hasard } from '../tools/epreuves/plansReleves';

const st = () => useScanStore.getState();
const parts = () => roomParts(st().walls, st().rooms);
const geometrie = () => JSON.stringify([st().walls, st().openings, st().objects, st().rooms, st().fixtures]);
const plans: Record<string, () => void> = {
  ...PRETS,
  ...Object.fromEntries(Object.entries(RELEVES).map(([n, f]) => [n, () => f(3, 7)])),
};
const enLAir = () =>
  st().openings.filter((o) => !st().walls.some((w) => niveauDe(w) === niveauDe(o) && Math.max(pointOnSeg(o.a, w.a, w.b).dist, pointOnSeg(o.b, w.a, w.b).dist) < 0.05)).length;

it.each(Object.keys(plans))('%s : bougé ou coté, aucun mur ne se coupe, aucune pièce ne s’ouvre, « Annuler » rend tout', (nom) => {
  const h = hasard(nom.length * 13 + 1);
  plans[nom]();
  for (let i = 0; i < 4; i++) {
    const murs = st().walls.filter((w) => w.type === 'wall' && niveauDe(w) === st().niveauCourant);
    const id = st().poserUnePiece(1 + h() * 2, 1 + h() * 1.5, ['WC', 'Dressing', 'Cellier', 'Bureau'][i], { mur: murs[Math.floor(h() * murs.length)].id });
    if (id) st().arreterPiece(id);
  }
  const etat = st();
  const avant = geometrie();
  const ps = parts();
  const combien = ps.map((p) => combienDeMurs(etat.walls, ps, p));
  const fermees = ps.filter((p) => p.surface?.exact).length;
  const lAir = enLAir();
  const defauts: string[] = [];
  let [essais, refus] = [0, 0];
  for (const p of ps) {
    const vus: MurEntier[] = [];
    for (const w of p.walls) {
      const e = murEntier(etat.walls, ps, w.id, p.roomId)!;
      if (e.piece !== p.roomId || vus.some((v) => memeMur(v, e))) continue;
      vus.push(e);
      const L = segLength(w);
      const n = { x: -(w.b.z - w.a.z) / L, z: (w.b.x - w.a.x) / L };
      const juger = (quoi: string, cotes: boolean) => {
        essais++;
        if (geometrie() === avant) return void refus++;
        const la = parts();
        if (la.filter((q) => q.surface?.exact).length < fermees) defauts.push(`${quoi} : une pièce s'ouvre`);
        if (enLAir() > lAir) defauts.push(`${quoi} : une baie hors de son mur`);
        // Sur un plan de biais, le coin glisse hors d'équerre et fait un vrai décroché chez la voisine.
        if (!cotes && !/biais/.test(nom) && la.some((q, i) => combienDeMurs(st().walls, la, q) > combien[i])) defauts.push(`${quoi} : un mur coupé en deux`);
        st().undo();
        if (geometrie() !== avant) {
          defauts.push(`${quoi} : « Annuler » ne rend pas le plan`);
          useScanStore.setState(etat);
        }
      };
      for (const d of [0.15, -0.15]) {
        st().bougerLeMur(w.id, n.x * d, n.z * d, p.roomId);
        juger(`${w.id} bougé de ${d}`, false);
      }
      if (e.ids.length < 2) continue;
      for (const d of [0.3, -0.3]) {
        const voulue = Math.round((longueurDuMur(etat.walls, e, ps) + d) * 100) / 100;
        st().coterLeMurEntier(w.id, voulue, p.roomId);
        const la = parts();
        const lue = longueurDuMur(st().walls, murEntier(st().walls, la, w.id, p.roomId)!, la);
        if (geometrie() !== avant && Math.abs(lue - voulue) > 0.011) defauts.push(`${w.id} coté ${voulue} : lu ${lue.toFixed(2)}`);
        juger(`${w.id} coté ${voulue}`, true);
      }
    }
  }
  expect(defauts).toEqual([]);
  // Un geste impossible ne fait rien, et l'app le dit : il doit rester rare.
  expect(refus / essais).toBeLessThan(0.15);
}, 60000);
