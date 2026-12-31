/**
 * QUATRE MURS FAUX DU MÊME POUR CENT, C'EST L'ÉCHELLE — le diagnostic garde
 * l'écart de chaque longueur retapée contre celle du scan, et rien d'autre.
 */
const mockDisque = new Map<string, string>();
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async (k: string) => mockDisque.get(k) ?? null),
  setItem: jest.fn(async (k: string, v: string) => void mockDisque.set(k, v)),
  removeItem: jest.fn(async (k: string) => void mockDisque.delete(k)),
}));

import { Platform } from 'react-native';
import { cotesRetapees } from '../src/diagnostic/cotesRetapees';
import { instantané } from '../src/diagnostic/envoi';
import { segLength } from '../src/geometry/floorplan';
import { useScanStore } from '../src/store/scanStore';

const st = () => useScanStore.getState();
const uuid = (n: number) => `00000000-0000-4000-8000-00000000000${n}`;
const surface = (i: number, [ax, az, bx, bz]: number[]) => {
  const L = Math.hypot(bx - ax, bz - az);
  const ux = (bx - ax) / L;
  const uz = (bz - az) / L;
  return {
    id: uuid(i), type: 'wall', length: L, height: 2.5, confidence: 'high',
    transform: [ux, 0, uz, 0, 0, 1, 0, 0, -uz, 0, ux, 0, (ax + bx) / 2, 1.25, (az + bz) / 2, 1],
  };
};
/** Une pièce scannée de 5 × 4 m. */
const scanner = () => {
  st().reset();
  st().finalize({ surfaces: [[0, 0, 5, 0], [5, 0, 5, 4], [5, 4, 0, 4], [0, 4, 0, 0]].map((s, i) => surface(i + 1, s)), objects: [] } as never);
};
const murAuZ = (z: number) => st().walls.find((w) => Math.abs(w.a.z - z) < 0.2 && Math.abs(w.b.z - z) < 0.2)!;
const ecarts = async () => (await cotesRetapees())?.ecarts ?? null;

beforeEach(() => {
  mockDisque.clear();
  scanner();
  // Le témoin : sans ces longueurs-là, les pour cent d'en dessous ne prouvent rien.
  expect(segLength(murAuZ(0))).toBeCloseTo(5, 3);
});

it('l’écart part en pour cent avec la version d’iOS, et sans rien du plan', async () => {
  const mur = murAuZ(0).id;
  st().setWallLength(mur, 4.93);
  const envoye = (await instantané()).cotesRetapees;
  expect(envoye).toEqual({ ios: String(Platform.Version), ecarts: [-1.4] });
  expect(JSON.stringify(envoye)).not.toMatch(/0000|4\.93|mur|releve/);
});

it('une faute de frappe corrigée ne compte qu’une fois, contre le scan', async () => {
  const mur = murAuZ(0).id;
  st().setWallLength(mur, 3);
  st().setWallLength(mur, 4.93);
  expect(await ecarts()).toEqual([-1.4]);
});

it('le mur d’en face, emmené par le premier, se compare au scan lui aussi', async () => {
  st().setWallLength(murAuZ(0).id, 4.93);
  // La pièce est restée un rectangle : il fait déjà 4,93.
  expect(segLength(murAuZ(4))).toBeCloseTo(4.93, 3);
  st().setWallLength(murAuZ(4).id, 4.95);
  expect(await ecarts()).toEqual([-1.4, -1]);
});

it('un autre relevé repart à neuf : deux chantiers ne se mêlent pas', async () => {
  st().setWallLength(murAuZ(0).id, 4.93);
  scanner();
  st().setWallLength(murAuZ(0).id, 5.1);
  expect(await ecarts()).toEqual([2]);
});

it('un mur dessiné, ou d’un plan qui n’est pas un relevé, ne dit rien de l’échelle', async () => {
  st().reset();
  st().ouvrirExemple();
  st().setWallLength('refend', 4);
  expect(await cotesRetapees()).toBeNull();
});

it('un carnet illisible ne coûte pas le diagnostic', async () => {
  mockDisque.set('echoplan.cotesRetapees.v1', '{abîmé');
  expect((await instantané()).cotesRetapees).toBeNull();
});
