/**
 * LES NOMS DEVINÉS — tour 7, essai au doigt sur un relevé : une salle d'eau
 * de 7,19 m² s'appelait « WC », et la pièce où donne la porte du logement
 * « Pièce 5 ». La première se dit à sa taille, la seconde à sa porte. Un nom
 * faux étant pire qu'un numéro, l'entrée se tait au moindre doute.
 */
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(async () => undefined),
  removeItem: jest.fn(async () => undefined),
}));

import type { ObjectData, ScanResult, SurfaceData } from 'react-native-room-scan';
import { roomUse } from '../src/geometry/nfc15100';
import { useAccountStore } from '../src/store/accountStore';
import { useScanStore } from '../src/store/scanStore';

const st = () => useScanStore.getState();
type Seg = [number, number, number, number];
/** Un mur ou une baie, de A vers B, comme RoomPlan le livre. */
const surface = (id: string, type: string, [ax, az, bx, bz]: Seg, height: number): SurfaceData => {
  const L = Math.hypot(bx - ax, bz - az);
  const [c, s] = [(bx - ax) / L, (bz - az) / L];
  return {
    id, type, length: L, height,
    transform: [c, 0, s, 0, 0, 1, 0, 0, -s, 0, c, 0, (ax + bx) / 2, height / 2, (az + bz) / 2, 1],
  } as SurfaceData;
};
const meuble = (category: string, x: number, z: number, i: number): ObjectData => ({
  id: `obj-${i}`, category, width: 0.5, height: 0.8, depth: 0.5,
  transform: [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, x, 0.4, z, 1],
});
/**
 * Un T2 de 8 × 6 m : séjour en haut à gauche, chambre en haut à droite, et
 * sous eux une pièce de service, l'entrée (sa porte au sud), la salle d'eau.
 */
const MURS: Seg[] = [
  [0, 0, 8, 0], [8, 0, 8, 6], [8, 6, 0, 6], [0, 6, 0, 0],
  [5, 0, 5, 6], [0, 4.2, 5, 4.2], [2.6, 4.2, 2.6, 6], [5, 3.6, 8, 3.6],
];
const PALIER: Seg = [3.4, 6, 4.3, 6];
const DEDANS: Seg[] = [[3.2, 4.2, 4, 4.2], [5, 4.6, 5, 5.4], [5, 1, 5, 1.8], [2.6, 4.8, 2.6, 5.6]];
const T2: [string, number, number][] = [['sofa', 1, 1], ['bed', 6.5, 1.5], ['toilet', 7.5, 5.4]];
const releve = (o: { portes?: Seg[]; meubles?: [string, number, number][]; murs?: Seg[] } = {}): ScanResult =>
  ({
    surfaces: [
      ...(o.murs ?? MURS).map((s, i) => surface(`w${i}`, 'wall', s, 2.5)),
      ...(o.portes ?? [PALIER, ...DEDANS]).map((s, i) => surface(`p${i}`, 'door', s, 2.05)),
    ],
    objects: (o.meubles ?? T2).map(([c, x, z], i) => meuble(c, x, z, i)),
  }) as never;
/** Le nom de la pièce qui contient ce point. */
const nomEn = (x: number, z: number) => {
  const dans = (id: string) => {
    const ws = st().walls.filter((w) => st().rooms.find((r) => r.id === id)!.wallIds!.includes(w.id));
    const xs = ws.flatMap((w) => [w.a.x, w.b.x]);
    const zs = ws.flatMap((w) => [w.a.z, w.b.z]);
    return x > Math.min(...xs) && x < Math.max(...xs) && z > Math.min(...zs) && z < Math.max(...zs);
  };
  return st()
    .rooms.filter((r) => dans(r.id))
    .sort((a, b) => a.wallIds!.length - b.wallIds!.length)
    .map((r) => r.name);
};
const noms = () => st().rooms.map((r) => r.name).sort();

beforeEach(() => {
  useAccountStore.setState({ plansUtilises: 0, pro: true, bonusEssais: 0 });
  st().reset();
  useScanStore.setState({ saves: [], currentSaveId: null });
});

describe('la salle d’eau dont on n’a vu que la cuvette', () => {
  it('au-delà de 3 m², elle s’appelle « Salle d’eau », et l’électricité la lit pareil', () => {
    st().finalize(releve());
    const r = st().rooms.find((x) => x.name === 'Salle d’eau')!;
    expect(noms()).not.toContain('WC');
    expect(r.kind).toBe('bathroom');
    expect(roomUse(r.name!, r.kind)).toBe('sdb');
    expect(roomUse('', r.kind)).toBe('sdb');
  });

  it('un cabinet de toilette reste « WC »', () => {
    // La cloison du bas à 1,4 m : 1,4 × 1,8 m.
    const murs = MURS.map((m, i): Seg => (i === 6 ? [1.4, 4.2, 1.4, 6] : m));
    st().finalize(releve({ murs, meubles: [['sofa', 1, 1], ['bed', 6.5, 1.5], ['toilet', 0.7, 5]] }));
    expect(noms()).toContain('WC');
    expect(noms()).not.toContain('Salle d’eau');
  });
});

describe('la pièce où donne la porte du logement', () => {
  it('s’appelle « Entrée »', () => {
    st().finalize(releve());
    expect(nomEn(3.8, 5.1)).toContain('Entrée');
    expect(noms().filter((n) => n === 'Entrée')).toHaveLength(1);
    expect(roomUse('Entrée')).toBe('circulation');
  });

  it('un canapé, un lit, un évier : ce n’est pas une entrée', () => {
    for (const c of ['sofa', 'bed', 'sink']) {
      st().reset();
      st().finalize(releve({ meubles: [...T2, [c, 3.8, 5.2]] }));
      expect(noms()).not.toContain('Entrée');
    }
  });

  it('la porte ouvre dans le séjour : il reste un séjour', () => {
    st().finalize(releve({ portes: [[1, 0, 1.9, 0], ...DEDANS] }));
    expect(noms()).toContain('Séjour');
    expect(noms()).not.toContain('Entrée');
  });

  it('un studio encore vide, la porte dans la grande pièce : pas d’« Entrée »', () => {
    const murs: Seg[] = [[0, 0, 5.2, 0], [5.2, 0, 5.2, 4.1], [5.2, 4.1, 0, 4.1], [0, 4.1, 0, 0], [3.4, 2.2, 3.4, 4.1], [3.4, 2.2, 5.2, 2.2]];
    st().finalize(releve({ murs, portes: [[1, 4.1, 1.9, 4.1], [3.4, 2.7, 3.4, 3.5]], meubles: [['toilet', 4.8, 3.6]] }));
    expect(st().rooms).toHaveLength(2);
    expect(noms()).not.toContain('Entrée');
  });

  it('deux pièces ouvrent dehors : rien ne dit laquelle, on se tait', () => {
    st().finalize(releve({ portes: [PALIER, [1, 0, 1.9, 0], ...DEDANS] }));
    expect(noms()).not.toContain('Entrée');
  });

  it('elle ne mène nulle part : ce n’est pas l’entrée du logement', () => {
    st().finalize(releve({ portes: [PALIER, [5, 1, 5, 1.8]] }));
    expect(noms()).not.toContain('Entrée');
  });

  it('un nom donné à la main ne change pas, ni celui d’un plan déjà enregistré', () => {
    st().finalize(releve());
    const id = st().rooms.find((r) => r.name === 'Entrée')!.id;
    st().setRoomName(id, 'Pièce 5');
    const eau = st().rooms.find((r) => r.name === 'Salle d’eau')!.id;
    st().setRoomName(eau, 'WC');
    const avant = noms();
    st().redetectRooms();
    expect(noms()).toEqual(avant);
  });
});
