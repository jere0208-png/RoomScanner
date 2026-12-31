/**
 * LE DRESSING, SES PORTES ET LEUR BLANC — retour du patron sur sa façade :
 * blanche chez lui, grise dans la visite. Et la pièce derrière elle s'appelait
 * « Pièce 2 ». Et un placard a aussi des portes qui battent.
 */
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(async () => undefined),
  removeItem: jest.fn(async () => undefined),
}));
import { readFileSync } from 'fs';
import { join } from 'path';
import type { ObjectData, SurfaceData } from 'react-native-room-scan';
import { buildDxf } from '../src/export/dxf';
import { segLength, type WallSeg } from '../src/geometry/floorplan';
import { jointsDeFace, nomDuModele, panneauxDe, panneauxSuivants, traitsCoulissants } from '../src/geometry/modelesOuvertures';
import { ENTETE_GROUPE, PAR_SOMMET, TEINTES, adoucirLeBlanc, maillageDesMeubles, modeleDe as volumeDe } from '../src/geometry/modeles3d';
import { buildScene } from '../src/geometry/scene3d';
import { useScanStore } from '../src/store/scanStore';
import { MAQUETTE } from '../src/ui/maquette';

const SOL = -1.3;
let n = 0;
const surf = (type: string, [ax, az, bx, bz]: number[], h: number, bas = 0, open = false): SurfaceData => {
  const L = Math.hypot(bx - ax, bz - az);
  const [ux, uz] = [(bx - ax) / L, (bz - az) / L];
  return {
    id: `${type}-${++n}`, type, length: L, height: h, confidence: 'high',
    category: type === 'door' ? `door(isOpen: ${open})` : type,
    transform: [ux, 0, uz, 0, 0, 1, 0, 0, -uz, 0, ux, 0, (ax + bx) / 2, SOL + bas + h / 2, (az + bz) / 2, 1],
  } as unknown as SurfaceData;
};
const obj = (category: string, x: number, z: number, width: number, depth: number, height: number): ObjectData =>
  ({ id: `o${++n}`, category, width, depth, height, transform: [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, x, SOL + height / 2, z, 1] }) as ObjectData;
const st = () => useScanStore.getState();
const scan = (surfaces: SurfaceData[], objects: ObjectData[] = []) => {
  useScanStore.setState({ walls: [], openings: [], objects: [], rooms: [], fixtures: [], ceiling: [], saves: [], niveauCourant: 0 } as never);
  st().finalize({ modelPath: '', surfaces, objects, trajet: [] } as never);
};


/**
 * Une chambre de 4 × 3,8 au sud, une petite pièce au nord (profondeur `p`),
 * et entre elles une porte de `L` × `h`.
 */
const deux = (o: { L?: number; h?: number; p?: number; objets?: ObjectData[]; plus?: SurfaceData[]; type?: string; open?: boolean } = {}) => {
  const { L = 2, h = 2.15, p = 1.7, objets = [], plus = [], type = 'door', open = false } = o;
  scan(
    [
      surf('wall', [0, -p, 4, -p], 2.5), surf('wall', [4, -p, 4, 0], 2.5), surf('wall', [4, 0, 0, 0], 2.5), surf('wall', [0, 0, 0, -p], 2.5),
      surf('wall', [4, 0, 4, 3.8], 2.5), surf('wall', [4, 3.8, 0, 3.8], 2.5), surf('wall', [0, 3.8, 0, 0], 2.5),
      surf('window', [2.6, 3.8, 1.4, 3.8], 1.35, 0.9), surf('door', [4, 2.6, 4, 3.43], 2.04),
      surf(type, [2 - L / 2, 0, 2 + L / 2, 0], h, 0, open), ...plus,
    ],
    objets,
  );
  const petite = [...st().rooms].sort((a, b) => cz(a.id) - cz(b.id))[0];
  return st().rooms.length < 2 ? null : petite.name;
};
/** Le milieu nord-sud d'une pièce. */
const cz = (id: string) => {
  const r = st().rooms.find((x) => x.id === id)!;
  const ws = st().walls.filter((w) => r.wallIds!.includes(w.id));
  return ws.reduce((t, w) => t + w.a.z + w.b.z, 0) / ws.length;
};
const penderie = () => obj('storage', 2, -1.4, 3.2, 0.5, 2.1);

describe('la petite pièce derrière la double porte s’appelle « Dressing »', () => {
  it.each([
    ['rangée, deux panneaux', { objets: [penderie()] }],
    ['vide et petite', {}],
    ['double porte de 1,40', { L: 1.4, objets: [penderie()] }],
    ['porte restée ouverte pendant le scan', { open: true, objets: [penderie()] }],
    ['11 m², rangée', { p: 2.8, objets: [penderie()] }],
  ])('%s', (_, o) => {
    expect(deux(o)).toBe('Dressing');
  });
  it.each([
    ['une porte simple', { L: 0.83, objets: [penderie()] }],
    ['un passage libre', { type: 'opening' }],
    ['une fenêtre', { plus: [surf('window', [1.4, -1.7, 2.6, -1.7], 1, 0.9)] }],
    ['une deuxième porte', { plus: [surf('door', [0, -1.3, 0, -0.5], 2.04)] }],
    ['un canapé dedans', { objets: [obj('sofa', 2, -0.9, 1.8, 0.8, 0.8)] }],
    ['11 m² sans rien vu dedans', { p: 2.8 }],
  ])('dans le doute, son numéro : %s', (_, o) => {
    expect(deux(o)).not.toBe('Dressing');
  });
  it('une cuvette la nomme d’abord ; un nom donné à la main reste', () => {
    expect(deux({ objets: [obj('toilet', 0.6, -1.3, 0.4, 0.6, 0.8)] })).toMatch(/WC|Salle/);
  });
});

/** Une chambre et sa façade de placard de largeur `L`. */
const facade = (L = 2) => {
  scan(
    [
      surf('wall', [0, 0, 4, 0], 2.5), surf('wall', [4, 0, 4, 3.5], 2.5), surf('wall', [4, 3.5, 0, 3.5], 2.5), surf('wall', [0, 3.5, 0, 0], 2.5),
      surf('window', [1.5, 0, 2.6, 0], 1.35, 0.9), surf('door', [4, 0.3, 4, 1.13], 2.04), surf('door', [0.3 + L, 3.5, 0.3, 3.5], 2.48),
    ],
    [obj('bed', 2.6, 1.6, 2, 1.4, 0.5)],
  );
  return placard();
};
const placard = (): WallSeg => st().openings.find((o) => o.placard)!;
const poses = () => buildScene(st().walls, st().openings, st().objects as never, { palette: MAQUETTE, rooms: st().rooms as never, showSurfaces: true }).meubles!;
const pose = () => poses().find((m) => m.id === `porte-${placard().id}`)!;

describe('un placard à portes battantes', () => {
  it('des portes de 65 cm au plus, par deux ; au scan, il coulisse', () => {
    const o = facade();
    expect([o.battant, panneauxDe(o)]).toEqual([undefined, 2]);
    st().setFacadeDePlacard(o.id, { battant: true, panneaux: undefined });
    expect([panneauxDe(placard()), jointsDeFace(placard()), nomDuModele(placard())]).toEqual([4, [0.25, 0.5, 0.75], 'Placard à portes battantes']);
    const n1 = (L: number) => panneauxDe({ ...placard(), b: { x: placard().a.x - L, z: placard().a.z } });
    expect([0.6, 0.8, 1.2, 1.8, 2.4, 3, 3.6].map(n1)).toEqual([1, 2, 2, 4, 4, 6, 6]);
    for (let L = 0.4; L <= 4; L += 0.1) expect(L / n1(L)).toBeLessThanOrEqual(0.66);
  });
  it('le nombre change d’un appui et revient ; sa largeur et sa hauteur ne bougent pas', () => {
    const o = facade();
    st().setFacadeDePlacard(o.id, { battant: true });
    const vus = [4];
    for (let k = 0; k < 2; k++) {
      st().setFacadeDePlacard(o.id, { panneaux: panneauxSuivants(placard()) });
      vus.push(panneauxDe(placard()));
    }
    expect(vus).toEqual([4, 6, 4]);
    expect([segLength(placard()), placard().height]).toEqual([segLength(o), o.height]);
    st().undo();
    st().setFacadeDePlacard(o.id, { battant: undefined, panneaux: undefined });
    expect(panneauxDe(placard())).toBe(2);
    expect('battant' in placard()).toBe(false);
  });
  it('au plan, autant de portes entrouvertes, du côté de la pièce, dans la largeur ; au DXF aussi', () => {
    const o = facade();
    const baie = { a: o.a, b: o.b, n: { x: 0, z: 1 }, plus: 0.07, moins: 0.07, coeur: 0 };
    const avant = buildDxf(st() as never);
    st().setFacadeDePlacard(o.id, { battant: true });
    for (const sens of [1, -1]) {
      const traits = traitsCoulissants(placard(), baie, { x: 0, z: sens })!;
      expect(traits).toHaveLength(4);
      const pts = traits.flatMap((t) => t.pts);
      const xs = pts.map((p) => p.x);
      expect(Math.min(...xs)).toBeGreaterThanOrEqual(Math.min(o.a.x, o.b.x) - 0.02);
      expect(Math.max(...xs)).toBeLessThanOrEqual(Math.max(o.a.x, o.b.x) + 0.02);
      const loin = pts.map((p) => (p.z - o.a.z) * sens);
      expect(Math.min(...loin)).toBeGreaterThan(0.05);
      expect(Math.max(...loin)).toBeLessThan(0.4);
    }
    expect(buildDxf(st() as never)).not.toBe(avant);
  });
  it('en volume : ses portes, une barre chacune, sous le budget', () => {
    const o = facade();
    st().setFacadeDePlacard(o.id, { battant: true });
    const v = volumeDe(pose());
    expect(v.triangles).toBeLessThan(500);
    const barres = v.groupes.filter((g) => g.mat === 'inox').flatMap((g) => Array.from({ length: g.v.length / PAR_SOMMET }, (_, k) => g.v[k * PAR_SOMMET]));
    expect(new Set(barres.map((x) => Math.round(x * 4))).size).toBeGreaterThanOrEqual(2);
    st().setFacadeDePlacard(o.id, { miroir: true });
    expect(volumeDe(pose()).groupes.some((g) => g.mat === 'miroir')).toBe(true);
  });
});

describe('le blanc des portes, dans la visite', () => {
  type Groupe = { code: number; rgb: number[] };
  const lire = (flux: number[]) => {
    const out: Groupe[] = [];
    for (let k = 0; k < flux.length; k += ENTETE_GROUPE + flux[k + 6] * PAR_SOMMET + flux[k + 7]) out.push({ code: flux[k], rgb: flux.slice(k + 1, k + 4) });
    return out;
  };
  const laque = [1, 3, 5].map((i) => parseInt(TEINTES.laque.slice(i, i + 2), 16) / 255);
  const armoire = { id: 'a', modele: 'radiateur', category: 'radiateur', cx: 2, cz: 2, width: 0.8, depth: 0.1, height: 0.6, yaw: 0, yb: 0.1 };

  it('portes, fenêtres et placard ont la teinte de la plinthe, et leur propre lumière', () => {
    facade();
    const siens = lire(maillageDesMeubles(poses().filter((m) => /3d$/.test(m.category)), [], true)).filter((g) => g.code === 8);
    expect(siens).toHaveLength(1);
    siens[0].rgb.forEach((v, k) => expect(v).toBeCloseTo(laque[k], 6));
    expect(MAQUETTE.plinthe).toBe(TEINTES.laque);
  });
  it('un meuble blanc est blanc comme elles, un meuble foncé et la maquette ne changent pas d’un nombre', () => {
    facade();
    // L'armoire de laque, la baignoire sortaient d'un gris de béton contre un mur clair.
    const blanc = lire(maillageDesMeubles([armoire], [], true)).find((g) => g.code === 8)!;
    blanc.rgb.forEach((v, k) => expect(v).toBeCloseTo(laque[k], 6));
    const fonce = { ...armoire, id: 'f', color: '#3A4A5A' };
    expect(maillageDesMeubles([fonce], [], true)).toEqual(maillageDesMeubles([fonce]));
    expect(lire(maillageDesMeubles([...poses(), armoire])).some((g) => g.code === 8)).toBe(false);
    const enMaquette = lire(maillageDesMeubles([armoire])).find((g) => g.rgb[0] > 0.8)!;
    expect(enMaquette.rgb[0]).toBeCloseTo(adoucirLeBlanc(laque as [number, number, number])[0], 6);
  });
  it('un meuble blanc garde l’ombre de son bas : il pèse toujours sur le sol', () => {
    const jour = (visite: boolean) => {
      const flux = maillageDesMeubles([{ ...armoire, modele: 'armoire', category: 'storage', width: 1, depth: 0.6, height: 2, yb: 0 }], [], visite);
      const out: number[] = [];
      for (let k = 0; k < flux.length; k += ENTETE_GROUPE + flux[k + 6] * PAR_SOMMET + flux[k + 7]) {
        if (flux[k] !== 9) for (let i = 0; i < flux[k + 6]; i++) out.push(flux[k + ENTETE_GROUPE + i * PAR_SOMMET + 6]);
      }
      return out.sort((p, q) => p - q);
    };
    expect(jour(true)).toEqual(jour(false));
    expect(jour(true)[0]).toBeLessThan(0.8);
  });
  it('une porte peinte en couleur garde sa matière', () => {
    facade();
    const peintes = poses().filter((m) => /^porte3d$/.test(m.category)).map((m) => ({ ...m, color: '#3A4A5A' }));
    expect(lire(maillageDesMeubles(peintes, [], true)).some((g) => g.code === 8)).toBe(false);
  });
  it('l’iPhone et le banc lisent le même code, sans jamais dépasser la teinte', () => {
    const lu = (...p: string[]) => readFileSync(join(__dirname, '..', ...p), 'utf8');
    const swift = lu('modules', 'react-native-room-scan', 'ios', 'RoomScanVisite.swift');
    expect(swift).toContain('if code == 8 {');
    expect(swift).toContain('min(mix(_surface.diffuse.rgb, _output.color.rgb, 0.35), _surface.diffuse.rgb)');
    expect(lu('tools', 'essai-web', 'doublures', 'rendu-visite.js')).toContain('min(mix(diffuseColor.rgb, outgoingLight + diffuseColor.rgb * 0.16, 0.35), diffuseColor.rgb)');
    expect(lu('src', 'components', 'Exploration.tsx')).toMatch(/\.\.\.\(ouvrages \?\? \[\]\)\],\s+true,/);
  });
});
