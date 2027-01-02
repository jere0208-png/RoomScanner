/**
 * Ce qui est posé sur un meuble a son ombre AU PLATEAU : ni au sol, ni dans le
 * vide au-delà du bord, ni sous ce qui est encastré ou accroché au mur.
 */
import { readFileSync } from 'fs';
import { maillageDesMeubles, modeleDe, type PoseDeMeuble } from '../src/geometry/modeles3d';
import { rendreLeModele } from '../src/geometry/vignette3d';
import { CATALOGUE } from '../src/geometry/catalogue';

const pose = (key: string, cx: number, cz: number, yb = 0, yaw = 0, plus: Partial<PoseDeMeuble> = {}): PoseDeMeuble => {
  const a = CATALOGUE.flatMap((f) => f.items).find((i) => i.key === key)!;
  return { id: `${key}-${cx}-${cz}`, category: a.category, modele: key, width: a.w, depth: a.d, height: a.h, cx, cz, yaw, yb, ...plus };
};
/** Les sommets du voile d'ombre : x, y, z, et où ils lisent le dégradé. */
const voile = (poses: PoseDeMeuble[]) => {
  const v = maillageDesMeubles(poses);
  const out: { x: number; y: number; z: number; u: number }[] = [];
  let groupes = 0;
  for (let k = 0; k + 8 <= v.length; ) {
    const [code, nS, nI] = [v[k], v[k + 6], v[k + 7]];
    k += 8;
    if (code === 9) {
      groupes++;
      for (let j = 0; j < nS; j++) out.push({ x: v[k + j * 8], y: v[k + j * 8 + 1], z: v[k + j * 8 + 2], u: v[k + j * 8 + 6] });
    }
    k += nS * 8 + nI;
  }
  return { points: out, groupes };
};

const PORTEURS: [string, string][] = [
  ['chevet', 'lampeChevet'],
  ['bureau', 'ecran'],
  ['bureau', 'lampeBureau'],
  ['meubleTv', 'tvPied'],
  ['commode', 'grandVase'],
  ['meubleBas120', 'microOndes'],
  ['tableRepas', 'bouquetSec'],
];

describe('l’ombre de ce qui est posé sur un meuble', () => {
  test.each(PORTEURS)('sur %s, %s a la sienne, au plateau et sans dépasser, tourné ou non', (sous, sur) => {
    for (const yaw of [0, 0.4, Math.PI / 2, Math.PI]) {
      const q = pose(sous, 2, 3, 0, yaw);
      for (const ecart of [0, 0.04]) {
        const p = pose(sur, 2, 3, q.height + ecart, yaw + 0.3);
        const { points, groupes } = voile([q, p]);
        expect(groupes).toBe(1);
        const siens = points.filter((s) => s.y > 0.1);
        expect(siens).toHaveLength(8);
        for (const s of siens) {
          expect(s.y).toBeGreaterThan(q.height - 0.03);
          expect(s.y).toBeLessThan(q.height + 0.01);
          const [dx, dz] = [s.x - q.cx, s.z - q.cz];
          const [x, z] = [dx * Math.cos(yaw) + dz * Math.sin(yaw), dz * Math.cos(yaw) - dx * Math.sin(yaw)];
          // Un objet plus large que le plateau, posé de biais, ne déborde que de ce qu'il dépasse lui-même.
          const [c, t] = [Math.cos(0.3), Math.sin(0.3)];
          expect(Math.abs(x)).toBeLessThan(Math.max(q.width, p.width * c + p.depth * t) / 2 + 0.001);
          expect(Math.abs(z)).toBeLessThan(Math.max(q.depth, p.width * t + p.depth * c) / 2 + 0.001);
        }
      }
    }
  });

  test('une télévision sur deux pieds laisse un voile léger et fondu, un micro-ondes une ombre franche', () => {
    const coeur = (sous: string, sur: string) => {
      const q = pose(sous, 0, 0);
      const siens = voile([q, pose(sur, 0, 0, q.height)]).points.filter((s) => s.y > 0.1);
      // La force lue dans le dégradé du natif, et la part de la largeur qu'occupe le plus sombre.
      return { force: Math.pow((1 - Math.abs(siens[0].u * 2 - 1)) / 0.25, 1.6), part: siens[1].x / siens[5].x };
    };
    const [tv, four] = [coeur('meubleTv', 'tvPied'), coeur('meubleBas120', 'microOndes')];
    expect(tv.force).toBeCloseTo(0.42);
    expect(tv.part).toBeLessThan(0.55);
    expect(four.force).toBeCloseTo(0.62);
    for (const [sous, sur] of [['chevet', 'lampeChevet'], ['bureau', 'ecran'], ['commode', 'grandVase'], ['meubleTv', 'barreDeSon']]) expect(coeur(sous, sur).force).toBeCloseTo(0.62);
  });

  test('au bord du plateau, elle s’arrête au bord', () => {
    const q = pose('commode', 0, 0);
    const p = pose('lampeChevet', q.width / 2 - 0.08, 0, q.height);
    const xs = voile([q, p]).points.filter((s) => s.y > 0.1).map((s) => s.x);
    expect(Math.max(...xs)).toBeLessThanOrEqual(q.width / 2 + 0.001);
    expect(Math.min(...xs)).toBeLessThan(p.cx - 0.05);
  });

  test('rien sous ce qui est accroché, encastré ou seul en l’air', () => {
    const bas = pose('meubleTv', 0, 0);
    const buffet = pose('meubleBas120', 4, 0);
    for (const p of [pose('tv', 0, 0, 1.0), pose('plaque', 4, 0, buffet.height - 0.02), pose('lampeChevet', 9, 9, 0.55)]) {
      expect(voile([bas, buffet, p]).points.filter((s) => s.y > 0.1)).toHaveLength(0);
    }
  });

  test('la vasque posée garde son ombre dans le même lot', () => {
    const m = pose('meubleVasque', 0, 0);
    expect(modeleDe(m).groupes.some((g) => g.mat === 'ombre')).toBe(true);
    const { points, groupes } = voile([m]);
    expect(groupes).toBe(1);
    const rond = points.filter((s) => s.y > 0.3);
    expect(rond).toHaveLength(24);
    for (const s of rond) expect(Math.abs(s.z)).toBeLessThan(m.depth / 2);
  });
});

test('dans la vignette du catalogue, le voile de la vasque ne fait pas d’anneau noir', () => {
  const m = modeleDe(pose('meubleVasque', 0, 0));
  const sans = { ...m, groupes: m.groupes.filter((g) => g.mat !== 'ombre') };
  expect(sans.groupes.length).toBe(m.groupes.length - 1);
  expect(Array.from(rendreLeModele(m, 90, 90).pixels)).toEqual(Array.from(rendreLeModele(sans, 90, 90).pixels));
});

describe('l’ombre portée et les métaux, côté iPhone', () => {
  const swift = readFileSync('modules/react-native-room-scan/ios/RoomScanVisite.swift', 'utf8');
  const meubles = swift.slice(swift.indexOf('private static func noeudsDesMeubles('), swift.indexOf('private static func jourDesSommets('));
  test('aucun lot de couleur ne porte ombre : un seul maillage la porte, et pas en visite', () => {
    expect(meubles).toContain('n.castsShadow = false');
    expect(meubles).toContain('if let porteur = ombre.noeud() { out.append(porteur) }');
    // Ni en visite, ni dans la maquette du soir : là, l'ombre est cuite, aucune lampe ne la porterait.
    expect(swift).toContain('ombrePortee: c.baies.isEmpty && duSoir == nil,');
  });
  test('l’œil ne dessine pas le porteur d’ombre', () => {
    expect(swift).toContain('n.categoryBitMask = HORS_DE_L_OEIL');
    expect(swift).toContain('cam.categoryBitMask = ~RoomScanVisite.HORS_DE_L_OEIL');
  });
  test('un métal reflète la pièce, sans lampe ni image ; le tain d’un miroir reste à part', () => {
    expect(swift).toContain('metal > 0.3, metal < 0.99, [0, 7].contains(code)');
    const reflet = swift.slice(swift.indexOf('static let nuanceurMetal'), swift.indexOf('"""', swift.indexOf('static let nuanceurMetal') + 60));
    expect(reflet).toContain('reflect(');
    expect(reflet).not.toMatch(/texture|sampler/);
  });
  test('un objet tenu emmène son ombre avec lui', () => {
    // Le soir, aucune lampe ne la porterait : son ombre est celle peinte sous lui.
    expect(swift).toContain('noeudsDesMeubles(s.flux, ambres: [], choix: choix, ombrePortee: !soir)');
  });
});
