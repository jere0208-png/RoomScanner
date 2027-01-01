/**
 * POUSSER UNE PIÈCE NE LAISSE RIEN DANS LE MUR QU'ELLE QUITTE.
 *
 * Accrochée, une pièce coupe le mur de sa voisine aux bouts de la cloison
 * commune. Poussée, elle emporte sa copie de la cloison : la coupe restait
 * derrière elle, que rien de réel ne marque, et la porte qu'on y posait
 * naissait à 39 cm (relevé du patron, 01/01/2027).
 *
 * Le tableau : chaque plan × chaque pièce, celles du plan et une neuve ×
 * quatre directions. Une coupe qui était là AVANT, dans un plan dessiné ou
 * scanné, y reste : ce n'est pas au geste de la juger.
 */
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(async () => undefined),
  removeItem: jest.fn(async () => undefined),
}));

import { useScanStore } from '../src/store/scanStore';
import { niveauDe, pointOnSeg, segLength, soucheDuMur, type Pt, type WallSeg } from '../src/geometry/floorplan';
import { horsDuMur } from '../src/geometry/apresLeGeste';
import { planDeReference } from '../tools/epreuves/plansDeReference';
import type { SurfaceData } from 'react-native-room-scan';

const st = () => useScanStore.getState();
const uuid = (k: number) => `00000000-0000-4000-8000-${String(k).padStart(12, '0')}`;
const releve = (k: number, type: string, [ax, az, bx, bz]: number[], h = 2.5, yc = 1.25): SurfaceData => {
  const L = Math.hypot(bx - ax, bz - az);
  const [ux, uz] = [(bx - ax) / L, (bz - az) / L];
  return { id: uuid(k), type, length: L, height: h, confidence: 'high', category: type, transform: [ux, 0, uz, 0, 0, 1, 0, 0, -uz, 0, ux, 0, (ax + bx) / 2, yc, (az + bz) / 2, 1] } as unknown as SurfaceData;
};
/** Un scan : une façade rendue en deux morceaux, et un refend. */
const SCAN = [
  [0, 0, 3.1, 0.01], [3.1, 0.01, 7.01, 0], [7.01, 0, 7, 4.2], [7, 4.2, 0, 4.21], [0, 4.21, 0, 0], [4.02, 0, 4, 4.2], [4, 2.1, 7, 2.11],
].map((m, i) => releve(i + 1, 'wall', m)).concat([releve(20, 'door', [4.01, 2.3, 4, 3.1], 2.04, 1.02), releve(21, 'window', [1, 0, 2.2, 0], 1.15, 1.5)]);
const PLANS: Record<string, () => void> = {
  vierge: () => {
    st().commencerAuClavier();
    st().arreterPiece(st().addRoomLibre(4, 3, 'Séjour', { auNu: true })!);
  },
  exemple: () => st().ouvrirExemple(),
  studio: () => st().ouvrirLogement('studio'),
  T3: () => st().ouvrirLogement('t3'),
  scanné: () => {
    st().reset();
    useScanStore.setState({ walls: [], openings: [], objects: [], rooms: [], fixtures: [], ceiling: [], niveauCourant: 0 } as never);
    st().finalize({ modelPath: '', passages: 1, surfaces: SCAN, objects: [] } as never);
    // Deux murs relevés bout à bout, que l'app a laissés séparés (deux images, deux confiances).
    const long = st().walls.filter((w) => w.type === 'wall').sort((x, y) => segLength(y) - segLength(x))[0];
    const m = { x: (2 * long.a.x + long.b.x) / 3, z: (2 * long.a.z + long.b.z) / 3 };
    useScanStore.setState({
      walls: [...st().walls.map((w) => (w === long ? { ...w, b: m } : w)), { ...long, id: uuid(99), a: m }],
      rooms: st().rooms.map((r) => (r.wallIds?.includes(long.id) ? { ...r, wallIds: [...r.wallIds, uuid(99)] } : r)),
    });
  },
  'maison à étage': () => {
    st().reset();
    useScanStore.setState({ ...planDeReference('maison'), niveauCourant: 1, screen: 'result' } as never);
  },
};

const garde = () => {
  const { walls, openings, rooms, fixtures, photos, objects, ceiling, notes, mesures } = st();
  return { walls, openings, rooms, fixtures, photos, objects, ceiling, notes, mesures };
};
/** Les points où deux morceaux d'un même mur se touchent, et où rien d'autre n'arrive. */
function coupes(): Pt[] {
  const murs = st().walls.filter((w) => w.type === 'wall');
  const bords = (w: WallSeg) => st().rooms.filter((r) => r.wallIds?.includes(w.id)).map((r) => r.id).join();
  const out: Pt[] = [];
  for (const w of murs)
    for (const p of [w.a, w.b]) {
      const ici = murs.filter((x) => niveauDe(x) === niveauDe(w) && pointOnSeg(p, x.a, x.b).dist < 0.002);
      if (ici.length !== 2 || out.some((q) => Math.hypot(q.x - p.x, q.z - p.z) < 0.002)) continue;
      const [x, y] = ici;
      const sinus = Math.abs((x.b.x - x.a.x) * (y.b.z - y.a.z) - (x.b.z - x.a.z) * (y.b.x - y.a.x)) / (segLength(x) * segLength(y));
      if (sinus > 0.01 || bords(x) !== bords(y) || (x.nature ?? null) !== (y.nature ?? null) || Math.abs(x.height - y.height) > 0.01) continue;
      out.push(p);
    }
  return out;
}
const ou = (murs: WallSeg[], f: { wallId: string; along: number }): Pt => {
  const w = murs.find((x) => x.id === f.wallId)!;
  const k = f.along / segLength(w);
  return { x: w.a.x + (w.b.x - w.a.x) * k, z: w.a.z + (w.b.z - w.a.z) * k };
};
const nouvelles = (avant: Pt[]) => coupes().filter((p) => !avant.some((q) => Math.hypot(p.x - q.x, p.z - q.z) < 0.01));
const PAS: [number, number][] = [[0.6, 0], [-0.6, 0], [0, 0.6], [0, -0.6], [2.2, 0.35], [-3, -3]];

describe.each(Object.keys(PLANS))('%s', (plan) => {
  it('chaque pièce poussée de chaque côté : aucune coupe nouvelle, rien de perdu', () => {
    PLANS[plan]();
    const depart = garde();
    const mal: string[] = [];
    const vu = { poussees: 0 };
    const pieces = [...depart.rooms.filter((r) => niveauDe(r) === st().niveauCourant).map((r) => r.id), 'neuve', 'neuve à gauche'];
    for (const quoi of pieces)
      for (const [dx, dz] of PAS) {
        useScanStore.setState(depart);
        const avantTout = coupes();
        let id = quoi;
        if (quoi.startsWith('neuve')) {
          const mur = st().walls.filter((w) => w.type === 'wall' && niveauDe(w) === st().niveauCourant).sort((x, y) => segLength(y) - segLength(x))[quoi === 'neuve' ? 0 : 1];
          id = st().poserUnePiece(1, 1.4, 'WC', { mur: mur.id })!;
        }
        // De quoi perdre : une prise au milieu de chaque mur.
        for (const w of st().walls) if (w.type === 'wall' && niveauDe(w) === st().niveauCourant) st().addFixture('prise', w.id, segLength(w) / 2);
        const avant = garde();
        st().moveRoom(id, dx, dz, true);
        vu.poussees++;
        const cas = `${quoi} ${dx},${dz}`;
        const n = nouvelles(avantTout);
        // La façade que l'iPhone a rendue en deux murs reste en deux murs.
const la = (k: string) => st().walls.some((w) => soucheDuMur(w.id) === k);
        if (plan === 'scanné' && !(la(uuid(99)) && la(depart.walls.find((w) => Math.hypot(w.b.x - avantTout[0].x, w.b.z - avantTout[0].z) < 1e-6)!.id))) mal.push(`${cas} : deux murs relevés n’en font plus qu’un`);
        // Ce qui n'est pas à la pièce ne bouge pas (un mur coupé tient sa prise à cinq centimètres du coin neuf).
        const sienne = new Set(avant.rooms.find((r) => r.id === id)?.wallIds);
        for (const f of avant.fixtures) {
          const g = st().fixtures.find((x) => x.id === f.id);
          if (sienne.has(f.wallId) || !g) continue;
          const [p, q] = [ou(avant.walls, f), ou(st().walls, g)];
          if (Math.hypot(p.x - q.x, p.z - q.z) > 0.055) mal.push(`${cas} : une prise a bougé de ${Math.hypot(p.x - q.x, p.z - q.z).toFixed(2)}`);
        }
        // Une seule « Annuler » rend tout.
        st().undo();
        if (JSON.stringify(st().walls) !== JSON.stringify(avant.walls) || JSON.stringify(st().fixtures) !== JSON.stringify(avant.fixtures)) mal.push(`${cas} : « Annuler » ne rend pas tout`);
        st().redo();
        if (n.length && coupes().length > avantTout.length) mal.push(`${cas} : ${n.length} coupe(s), ${n.map((p) => `${p.x.toFixed(2)};${p.z.toFixed(2)}`).join(' ')}`);
        // Une ouverture perdue n'est perdue que si une autre est déjà là.
        for (const o of st().openings) if (horsDuMur(o, st().walls) > 0.2) mal.push(`${cas} : ${o.type} ${o.id} en l’air`);
        if (st().objects.length !== avant.objects.length) mal.push(`${cas} : un meuble perdu`);
        if (st().fixtures.length !== avant.fixtures.length) mal.push(`${cas} : une prise perdue`);
        for (const f of st().fixtures) if (!st().walls.some((w) => w.id === f.wallId)) mal.push(`${cas} : prise sans mur`);
        for (const r of st().rooms) for (const w of r.wallIds ?? []) if (!st().walls.some((x) => x.id === w)) mal.push(`${cas} : ${r.name} borde un mur parti`);
      }
    if (process.env.TABLEAU) console.warn(plan, JSON.stringify(vu), mal.length);
    expect([...new Set(mal)]).toEqual([]);
  });
});
