/**
 * LE RIDEAU N'EST PAS LE MUR — un soir de scan, chez le patron, le mur de la
 * fenêtre est sorti brun presque noir. Sur sa photo le mur est clair, le rideau
 * est brun, et la pièce peu éclairée (voir `couleursMurs`).
 */
import type { SurfaceTexture } from 'react-native-room-scan';
import { luminance, rgbDe } from '../src/geometry/appearance';
import { mergeColinear, splitAtJunctions, weldCorners, type WallSeg } from '../src/geometry/floorplan';
import { couleursDesMurs, type Baie, type MurReleve } from '../src/geometry/couleursMurs';

const RIDEAU = '#3A332C';
/** Une peinture, avec le grain d'un vrai relevé : jamais deux cases pareilles. */
const grain = (hex: string, k: number) =>
  `#${rgbDe(hex).map((v, c) => Math.max(0, Math.min(255, v + ((k * 7 + c * 5) % 9) - 4)).toString(16).padStart(2, '0')).join('')}`.toUpperCase();
/** Une grille 6 × 4, case par case : (colonne, rangée) → teinte ; `null`, jamais vue. */
const mur = (id: string, piece: string, color: string, de: (c: number, r: number) => string | null, baies: Baie[] = [], longueur = 3.6): MurReleve => {
  const texels: string[] = [];
  for (let r = 0; r < 4; r++) for (let c = 0; c < 6; c++) { const t = de(c, r); texels.push(t ? grain(t, r * 6 + c) : color); }
  return { id, piece, longueur, hauteur: 2.5, color, texture: { cols: 6, rows: 4, texels } as SurfaceTexture, baies };
};
const FENETRE: Baie = { t0: 0.02, t1: 0.55, y0: 0.9, y1: 2.25, vitree: true };
const uni = (hex: string) => () => hex;

describe('ce qui pend devant un mur ne vote pas pour sa peinture', () => {
  it('le cas du patron : le rideau couvre la fenêtre, la moitié du mur n’a pas été vue', () => {
    const w = mur('f', 'p', RIDEAU, (c, r) => (c < 4 ? RIDEAU : r < 3 ? '#D9CFBE' : null), [FENETRE]);
    const [c] = couleursDesMurs([w, mur('g', 'p', '#DCD2C2', uni('#DCD2C2'))]).values();
    expect(luminance(c)).toBeGreaterThan(0.75);
  });

  it('RoomPlan a posé le mur au nu du rideau : le vrai mur n’a donné aucune case, le voisin répond', () => {
    const w = mur('f', 'p', RIDEAU, (c) => (c < 4 ? RIDEAU : null), [FENETRE]);
    const m = couleursDesMurs([w, mur('g', 'p', '#857863', uni('#857863'))]);
    expect(m.get('f')).toBe(m.get('g'));
    expect(luminance(m.get('f')!)).toBeGreaterThan(0.7);
    // Clair, et à peine chaud : la lumière de l'ampoule n'est pas la peinture.
    const [r, , b] = rgbDe(m.get('f')!);
    expect(r - b).toBeLessThan(26);
  });

  it('le rideau déborde loin de la fenêtre, et le reste du mur n’a pas été vu', () => {
    const w = mur('f', 'p', RIDEAU, (c) => (c < 4 ? RIDEAU : null), [{ ...FENETRE, t0: 0.37, t1: 0.63 }]);
    expect(luminance(couleursDesMurs([w, mur('g', 'p', '#857863', uni('#857863'))]).get('f')!)).toBeGreaterThan(0.7);
  });

  it('le même, dans la pénombre du soir : les murs ressortent clairs, et de la même peinture', () => {
    const w = mur('f', 'p', RIDEAU, (c, r) => (c < 4 ? RIDEAU : r < 3 ? '#83775F' : null), [FENETRE]);
    const m = couleursDesMurs([w, mur('g', 'p', '#857863', uni('#857863'))], ['#5A4632', '#332A26']);
    expect(luminance(m.get('f')!)).toBeGreaterThan(0.7);
    expect(Math.abs(luminance(m.get('f')!) - luminance(m.get('g')!))).toBeLessThan(0.05);
  });

  it('un rideau d’un bord à l’autre : le mur prend la teinte de ses voisins, sinon celle du bâti', () => {
    const w = mur('f', 'p', RIDEAU, uni(RIDEAU), [{ ...FENETRE, t0: 0.12, t1: 0.88 }]);
    const g = mur('g', 'p', '#D8D3C6', uni('#D8D3C6'));
    expect(couleursDesMurs([w, g]).get('f')).toBe(couleursDesMurs([w, g]).get('g'));
    expect(couleursDesMurs([w]).has('f')).toBe(false);
    // Un voisin d'une AUTRE pièce ne dit rien de celle-ci.
    expect(couleursDesMurs([w, { ...g, piece: 'q' }]).has('f')).toBe(false);
  });

  it('une porte sombre au milieu d’un mur clair ne compte pas non plus', () => {
    const w = mur('d', 'p', '#4B3A2C', (c) => (c >= 1 && c <= 4 ? '#4B3A2C' : '#E2DDD2'), [{ t0: 0.17, t1: 0.83, y0: 0, y1: 2.5, vitree: false }]);
    expect(luminance(couleursDesMurs([w]).get('d')!)).toBeGreaterThan(0.8);
  });
});

describe('un mur vraiment foncé le reste', () => {
  const clair = (id: string) => mur(id, 'p', '#E4DFD5', uni('#E4DFD5'));
  it('un mur d’accent anthracite, dans une pièce claire', () => {
    expect(luminance(couleursDesMurs([mur('n', 'p', '#383A3D', uni('#383A3D')), clair('e'), clair('s')]).get('n')!)).toBeLessThan(0.28);
  });
  it('le même, percé d’une fenêtre : vu à côté du rideau, il est foncé là aussi', () => {
    const w = mur('n', 'p', '#383A3D', uni('#383A3D'), [FENETRE]);
    expect(luminance(couleursDesMurs([w, clair('e')]).get('n')!)).toBeLessThan(0.28);
  });
  it('une pièce entière sombre, au sol clair : la lumière y était', () => {
    const m = couleursDesMurs(['n', 'e', 's', 'o'].map((id) => mur(id, 'p', '#3B3E42', uni('#3B3E42'))), ['#C89A66']);
    for (const c of m.values()) expect(luminance(c)).toBeLessThan(0.28);
  });
  it('un vert ou un bleu nuit ne se blanchissent pas', () => {
    for (const hex of ['#3E5A32', '#22304A', '#7A2E2A']) {
      const c = couleursDesMurs([mur('n', 'p', hex, uni(hex))]).get('n')!;
      expect(Math.abs(luminance(c) - luminance(hex))).toBeLessThan(0.06);
    }
  });
});

describe('quand le scan dit ce que vaut chaque case', () => {
  const ETOFFE = '#7A2E2A';
  /** Colonnes 0 à 3 : le rideau, devant le mur (3). Le reste : la peinture (1), ou jamais vu (0). */
  const avec = (id: string, color: string, de: (c: number) => string | null, etat: (c: number) => number, baies: Baie[] = []) => {
    const w = mur(id, 'p', color, de, baies);
    return { ...w, texture: { ...w.texture!, cases: Array.from({ length: 24 }, (_, k) => etat(k % 6)) } };
  };
  it('un rideau rouge sur un mur sans fenêtre : le mur a sa peinture', () => {
    const w = avec('f', ETOFFE, (c) => (c < 4 ? ETOFFE : '#DCD2C2'), (c) => (c < 4 ? 3 : 1));
    expect(luminance(couleursDesMurs([w]).get('f')!)).toBeGreaterThan(0.75);
  });
  it('d’un bord à l’autre : la teinte du voisin, sinon celle du bâti, jamais le rouge', () => {
    const w = avec('f', ETOFFE, () => ETOFFE, () => 3);
    const g = mur('g', 'p', '#D8D3C6', uni('#D8D3C6'));
    expect(couleursDesMurs([w, g]).get('f')).toBe(couleursDesMurs([w, g]).get('g'));
    expect(couleursDesMurs([w]).has('f')).toBe(false);
  });
  it('un mur foncé derrière un rideau clair reste foncé', () => {
    const w = avec('f', '#DCD2C2', (c) => (c < 4 ? '#DCD2C2' : '#383A3D'), (c) => (c < 4 ? 3 : 1), [FENETRE]);
    expect(luminance(couleursDesMurs([w, mur('g', 'p', '#E4DFD5', uni('#E4DFD5'))]).get('f')!)).toBeLessThan(0.28);
  });
  it('un mur parfaitement uni n’est plus pris pour un mur jamais vu', () => {
    // Vingt cases de la même teinte exacte : deviner les jetait toutes.
    const w: MurReleve = { ...mur('n', 'p', '#383A3D', uni('#383A3D')), texture: { cols: 6, rows: 4, texels: Array.from({ length: 24 }, (_, k) => (k < 20 ? '#383A3D' : '#D8D3C6')), cases: Array.from({ length: 24 }, (_, k) => (k < 20 ? 1 : 0)) } };
    expect(luminance(couleursDesMurs([w, mur('g', 'p', '#E4DFD5', uni('#E4DFD5'))]).get('n')!)).toBeLessThan(0.28);
  });
  it('un mur coupé ou réuni garde ce que valent ses cases', () => {
    const w = avec('f', ETOFFE, (c) => (c < 4 ? ETOFFE : '#DCD2C2'), (c) => (c < 4 ? 3 : 1));
    const seg = (id: string, ax: number, az: number, bx: number, bz: number): WallSeg => ({ id, type: 'wall', a: { x: ax, z: az }, b: { x: bx, z: bz }, height: 2.5, yCenter: 1.25 });
    const coupes = splitAtJunctions(weldCorners([{ ...seg('f', 0, 0, 3.6, 0), texture: w.texture }, seg('t', 1.8, 0, 1.8, 3)])).filter((x) => x.texture);
    expect(coupes).toHaveLength(2);
    for (const x of coupes) expect(x.texture!.cases).toHaveLength(x.texture!.texels.length);
    const [reuni] = mergeColinear(coupes).filter((x) => x.texture);
    expect(reuni.texture!.cases).toHaveLength(reuni.texture!.texels.length);
    reuni.texture!.cases!.forEach((e, k) => expect(e === 3).toBe(rgbDe(reuni.texture!.texels[k])[1] < 100));
  });
});

it('une pièce bien éclairée ne bouge pas', () => {
  for (const hex of ['#E8E2D6', '#C9B998', '#A9B8A4', '#9FB0C4']) {
    const c = couleursDesMurs([mur('n', 'p', hex, uni(hex))]).get('n')!;
    rgbDe(c).forEach((v, k) => expect(Math.abs(v - rgbDe(hex)[k])).toBeLessThanOrEqual(5));
  }
});
