/**
 * LES MEUBLES, ÉCRITS D'UN TRAIT — demande du patron : « un réalisme en
 * gardant une fluidité maximale ».
 *
 * L'envoi des meubles au natif s'écrit en une passe, tailles comptées
 * d'avance. Il doit rendre EXACTEMENT ce que rendait l'assemblage par
 * morceaux, gardé ici comme référence. Et l'ombre d'un meuble posé sur un
 * tapis se pose sur le tapis : dessous, elle ne se voyait pas.
 */
import { readFileSync } from 'fs';
import { join } from 'path';
import {
  adoucirLeBlanc,
  CODE_APPAREIL,
  CODE_OMBRE,
  ENTETE_GROUPE,
  EN_HAUTEUR,
  jourDuBas,
  maillageDesMeubles,
  modeleDe,
  PAR_SOMMET,
  RENDU,
  sensDuFil,
  type GroupeLocal,
  type PoseDeMeuble,
} from '../src/geometry/modeles3d';

const pose = (id: string, modele: string, category: string, cx: number, cz: number, width: number, depth: number, height: number, yaw = 0, yb = 0): PoseDeMeuble => ({
  id, modele, category, cx, cz, width, depth, height, yaw, yb,
});

const rgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255) as [number, number, number];

/** L'assemblage d'avant, morceau par morceau. */
function reference(poses: PoseDeMeuble[], deja: GroupeLocal[]): number[] {
  const groupes = new Map<string, { tete: number[]; v: number[]; i: number[] }>();
  const groupe = (cle: string, tete: number[]) => {
    if (!groupes.has(cle)) groupes.set(cle, { tete, v: [], i: [] });
    return groupes.get(cle)!;
  };
  for (const p of poses) {
    const c = Math.cos(p.yaw);
    const s = Math.sin(p.yaw);
    for (const gl of modeleDe(p).groupes) {
      const r = RENDU[gl.mat];
      const g = groupe(`${gl.mat}|${gl.couleur}`, [r.code, ...(gl.mat === 'lumiere' ? rgb(gl.couleur) : adoucirLeBlanc(rgb(gl.couleur))), r.rugosite, r.metal]);
      const base = g.v.length / PAR_SOMMET;
      for (let k = 0; k < gl.v.length; k += PAR_SOMMET) {
        const [x, y, z, nx, ny, nz, u, v] = gl.v.slice(k, k + PAR_SOMMET);
        // Le pied d'un meuble posé s'assombrit vers le sol ; un bois dit où court son fil dans la pièce.
        const assombri = r.code < 3 && p.yb < EN_HAUTEUR && !/tapis/.test(p.category);
        g.v.push(
          p.cx + x * c - z * s, p.yb + y, p.cz + x * s + z * c, nx * c - nz * s, ny, nx * s + nz * c,
          assombri ? u * jourDuBas(y, ny) : u, gl.mat === 'bois' ? sensDuFil(p.yaw, v) : v,
        );
      }
      for (const i of gl.i) g.i.push(base + i);
    }
  }
  for (const gl of deja) {
    if (gl.i.length === 0) continue;
    const r = RENDU[gl.mat];
    const lampe = gl.lampe !== undefined && gl.lampe >= 0 ? gl.lampe : null;
    const nu = r.code === 0 ? CODE_APPAREIL : r.code;
    const code = lampe !== null ? nu + 100 * (lampe + 1) : nu;
    const g = groupe(lampe === null ? `app|${gl.mat}|${gl.couleur}` : `${gl.mat}|${gl.couleur}|L${lampe}`, [
      code, ...(gl.mat === 'lumiere' ? rgb(gl.couleur) : adoucirLeBlanc(rgb(gl.couleur))), r.rugosite, r.metal,
    ]);
    const base = g.v.length / PAR_SOMMET;
    g.v.push(...gl.v);
    for (const i of gl.i) g.i.push(base + i);
  }
  return [...groupes.values()].flatMap((g) => [...g.tete, g.v.length / PAR_SOMMET, g.i.length, ...g.v, ...g.i]);
}

/** L'ombre d'un meuble au milieu des autres : la hauteur de ses sommets. */
const ombre = (p: PoseDeMeuble, avec: PoseDeMeuble[]) => {
  const flux = maillageDesMeubles([p, ...avec.filter((q) => /tapis/.test(q.category))]);
  if (flux[0] !== CODE_OMBRE) return NaN;
  const ys = Array.from({ length: flux[6] }, (_, n) => flux[ENTETE_GROUPE + n * PAR_SOMMET + 1]);
  expect(Math.max(...ys) - Math.min(...ys)).toBeLessThan(1e-9);
  return ys[0];
};
/** L'envoi sans son groupe d'ombres. */
const sansOmbres = (flux: number[]) => (flux[0] === CODE_OMBRE ? flux.slice(ENTETE_GROUPE + flux[6] * PAR_SOMMET + flux[7]) : flux);

const MEUBLES = [
  pose('t', 'tapis', 'tapis', 2, 2, 2.4, 1.6, 0.02, 0.4),
  pose('a', 'canape3', 'sofa', 2, 1, 2.1, 0.9, 0.85, 0.4),
  pose('b', 'tableBasse', 'table', 2.1, 2, 1.1, 0.6, 0.4, 0.4),
  pose('c', 'armoire', 'storage', 6, 4, 1.8, 0.6, 2.1, -1.2),
  pose('d', 'canape3', 'sofa', 9, 9, 2.1, 0.9, 0.85, 3),
];

describe('l’envoi des meubles s’écrit d’un trait', () => {
  it('rend les mêmes nombres que l’assemblage par morceaux', () => {
    const appareils: GroupeLocal[] = [
      { mat: 'laque', couleur: '#F4F4F2', v: [0, 0, 0, 0, 0, 1, 0, 0, 1, 0, 0, 0, 0, 1, 1, 0, 0, 1, 0, 0, 0, 1, 0, 1], i: [0, 1, 2] },
      { mat: 'lumiere', couleur: '#FFF1D8', lampe: 2, v: [0, 2, 0, 0, 0, 1, 0, 0, 1, 2, 0, 0, 0, 1, 1, 0, 0, 3, 0, 0, 0, 1, 0, 1], i: [2, 1, 0] },
      { mat: 'verre', couleur: '#DDE6E8', v: [], i: [] },
    ];
    const flux = maillageDesMeubles(MEUBLES, appareils);
    expect(flux.every((x) => Number.isFinite(x))).toBe(true);
    expect(sansOmbres(flux)).toEqual(reference(MEUBLES, appareils));
    expect(flux[0]).toBe(CODE_OMBRE);
  });

  it('le bas d’un meuble s’assombrit, son dessus jamais ; un fil debout ne tourne pas avec le meuble', () => {
    expect(jourDuBas(0, 0)).toBeCloseTo(0.78, 6);
    expect(jourDuBas(0.5, 0)).toBe(1);
    expect(jourDuBas(0.02, 1)).toBe(1);
    expect(sensDuFil(1.1, 1)).toBe(sensDuFil(0, 1));
    expect(sensDuFil(0.4, 0)).toBeCloseTo(0.4, 6);
    // Un fil n'a pas de sens : un demi-tour ne change rien.
    expect(sensDuFil(0.4 - Math.PI, 0)).toBeCloseTo(0.4, 6);
    expect(sensDuFil(-1.2, 2)).toBeGreaterThanOrEqual(0);
  });

  it('rien à poser, rien à envoyer', () => {
    expect(maillageDesMeubles([])).toEqual([]);
  });
});

describe('l’ombre se pose sur le tapis', () => {
  it('au-dessus du tapis pour ce qui le touche, au sol pour le reste', () => {
    const [, canape, basse, armoire, loin] = MEUBLES.map((p) => ombre(p, MEUBLES));
    expect(canape).toBeCloseTo(0.018, 6);
    expect(basse).toBeCloseTo(0.018, 6);
    expect(armoire).toBeCloseTo(0.003, 6);
    expect(loin).toBeCloseTo(0.003, 6);
  });

  it('un tapis d’un autre étage ne compte pas', () => {
    const haut = { ...MEUBLES[0], yb: 2.7 };
    expect(ombre(MEUBLES[2], [haut])).toBeCloseTo(0.003, 6);
  });
});

describe('la visite ne travaille que pour être vue', () => {
  const lire = (f: string) => readFileSync(join(__dirname, '..', f), 'utf8');
  const swift = lire('modules/react-native-room-scan/ios/RoomScanVisite.swift');

  it('fermée, elle ne refait pas la maison à chaque retouche', () => {
    expect(lire('src/components/Exploration.tsx')).toContain('if (!natif || !visible || walls.length === 0) return null;');
  });

  it('tous les liserés partent en un seul dessin', () => {
    const f = swift.slice(swift.indexOf('private static func noeudsDesMeubles('), swift.indexOf('private static func source('));
    expect(f.match(/noeudDeContour\(/g)).toHaveLength(1);
    expect(f.indexOf('noeudDeContour(')).toBeGreaterThan(f.lastIndexOf('out.append(n)'));
  });

  it('la maquette qui tourne se dessine à la demande, une fois la première image annoncée', () => {
    const f = swift.slice(swift.indexOf('private func placerOrbite()'), swift.indexOf('private func lever()'));
    expect(f).toContain('if premiereAnnoncee { vue.setNeedsDisplay() } else { reveiller(0.2) }');
  });
});
