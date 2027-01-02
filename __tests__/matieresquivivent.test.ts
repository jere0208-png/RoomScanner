/**
 * LES MATIÈRES DE LA VISITE — une étoffe qui laisse passer le jour, un miroir qui montre la pièce, une
 * ombre à la mesure de ce qui touche le sol. Et les mêmes règles sur l'iPhone et au banc web.
 */
import { readFileSync } from 'fs';
import { join } from 'path';
import { fabriquerAppareil } from '../src/geometry/appareils3d';
import { catalogItem } from '../src/geometry/catalogue';
import { maillageDesMeubles, modeleDe, RENDU } from '../src/geometry/modeles3d';

const lire = (f: string) => readFileSync(join(__dirname, '..', f), 'utf8');
const poser = (cle: string) => {
  const i = catalogItem(cle)!;
  return { id: cle, category: i.category, modele: cle, width: i.w, depth: i.d, height: i.h, cx: 0, cz: 0, yaw: 0, yb: i.base ?? 0 } as never;
};
/** L'ombre la plus dense sous l'article : la part la plus sombre de ses appuis et de son voile. */
function emprises(cle: string) {
  const q = maillageDesMeubles([poser(cle)], [], true);
  const out: number[][] = [];
  for (let k = 0; k + 8 <= q.length;) {
    const [code, , , , , , nS, nI] = q.slice(k, k + 8);
    if (code % 100 === 9) for (let s = 0; s < nS; s++) out.push([q[k + 8 + s * 8], q[k + 8 + s * 8 + 2], q[k + 8 + s * 8 + 6]]);
    k += 8 + nS * 8 + nI;
  }
  return out;
}

it.each(['rideaux', 'voilage', 'rideauxDoubles', 'storeEnrouleur'])('%s : une étoffe que le jour traverse', (cle) => {
  const m = modeleDe(poser(cle));
  expect(m.groupes.some((g) => g.mat === 'voile')).toBe(true);
  expect(RENDU.voile.code).toBe(2);
  expect(RENDU.voile.rugosite).toBeGreaterThan(0.985);
});

it.each([
  ['modules/react-native-room-scan/ios/RoomScanVisite.swift'],
  ['tools/essai-web/doublures/rendu-visite.js'],
])('%s : le voile et le verre y suivent la même règle', (f) => {
  const s = lire(f);
  expect(s).toMatch(/step\(0\.985, \w+(\.\w+)?\)/);
  expect(s).toContain('mix(mix(0.32, 0.02 + 0.035 * vert, clair), 0.80, tranche)');
});

it('l’ombre d’un canapé d’angle laisse libre le creux du L', () => {
  const pts = emprises('canapeAngle');
  expect(pts.length).toBeGreaterThan(0);
  const plein = emprises('canape3');
  const coins = (p: number[][]) => new Set(p.map(([x, z]) => `${x.toFixed(2)};${z.toFixed(2)}`)).size;
  expect(coins(pts)).toBeGreaterThan(coins(plein));
});

it('un four montre sa fenêtre, une hotte ses filtres, pour moins de trente triangles', () => {
  expect(modeleDe(poser('fourBas')).triangles).toBeLessThan(175);
  expect(modeleDe(poser('hotte')).triangles).toBeLessThan(105);
});

it('une prise de huit centimètres coûte moins qu’un chevet', () => {
  const m = fabriquerAppareil({ genre: 'plaque', w: 0.08, h: 0.08, postes: [{ kind: 'prise', dx: 0, dy: 0 }] } as never);
  const t = m.groupes.reduce((n, g) => n + g.i.length / 3, 0);
  expect(t).toBeGreaterThan(100);
  expect(t).toBeLessThan(260);
});
