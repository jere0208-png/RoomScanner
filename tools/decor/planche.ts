/**
 * LES AMBIANCES EN IMAGES, sans navigateur : une pièce meublée, une vignette par ambiance.
 *   node tools/eclairage/lancer.mjs ../decor/planche.ts <dossier neuf> [pièce de l'exemple…]
 * Pour juger les couleurs entre elles ; la lumière, elle, se juge dans l'app.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { appartementExemple } from '../../src/data/exemple';
import { AMBIANCES, avecLAmbiance } from '../../src/geometry/ambiances';
import { roomParts } from '../../src/geometry/floorplan';
import { modeleDe, type GroupeLocal } from '../../src/geometry/modeles3d';
import { buildScene } from '../../src/geometry/scene3d';
import { encoderPng, rendreLeModele, type ImageRGBA } from '../../src/geometry/vignette3d';
import { MUR_RELEVE, PEINTURES } from '../../src/ui/peintures';
import { SOLS } from '../../src/ui/habillage';

const [dossier, ...noms] = process.argv.slice(2);
mkdirSync(dossier);
const [W, H, PAR] = [460, 340, 4];
const vue = { lacet: (-35 * Math.PI) / 180, tangage: (34 * Math.PI) / 180 };
const PAL = new Proxy({}, { get: () => '#CCCCCC' }) as never;

/** Une boîte d'aplomb, ses six faces. */
const boite = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, couleur: string): GroupeLocal => {
  const g: GroupeLocal = { mat: 'laque' as never, couleur, v: [], i: [] };
  const face = (pts: number[][], n: number[]) => { const k = g.v.length / 8; for (const p of pts) g.v.push(...p, ...n, 1, 1); g.i.push(k, k + 1, k + 2, k, k + 2, k + 3); };
  for (const [x, s] of [[x0, -1], [x1, 1]]) face([[x, y0, z0], [x, y1, z0], [x, y1, z1], [x, y0, z1]], [s, 0, 0]);
  for (const [y, s] of [[y0, -1], [y1, 1]]) face([[x0, y, z0], [x1, y, z0], [x1, y, z1], [x0, y, z1]], [0, s, 0]);
  for (const [z, s] of [[z0, -1], [z1, 1]]) face([[x0, y0, z], [x1, y0, z], [x1, y1, z], [x0, y1, z]], [0, 0, s]);
  return g;
};

const ex = appartementExemple();
const planche = (nom: string) => {
  const piece = ex.rooms.find((r) => r.name === nom)!;
  const pts = roomParts(ex.walls, ex.rooms as never).find((p) => p.roomId === piece.id)!.surface!.pts;
  const [xs, zs] = [pts.map((p) => p.x), pts.map((p) => p.z)];
  const [x0, x1, z0, z1] = [Math.min(...xs), Math.max(...xs), Math.min(...zs), Math.max(...zs)];
  const grande: ImageRGBA = { largeur: W * PAR, hauteur: H * 2, pixels: new Uint8Array(W * PAR * H * 2 * 4).fill(255) };
  [AMBIANCES[AMBIANCES.length - 1], ...AMBIANCES.slice(0, -1)].forEach((a, k) => {
    const mur = (a.palette ? PEINTURES.find((p) => p.cle === a.peinture) : MUR_RELEVE)!.hex;
    const sol = SOLS.find((s) => s.cle === a.sol)!.hex;
    const plan = { ...ex, ...avecLAmbiance(ex as never, [piece.id], a.palette ? a.peinture : null, a.palette ? a.sol : null) } as typeof ex;
    const poses = buildScene(plan.walls, plan.openings, plan.objects.filter((o) => o.roomId === piece.id), { palette: PAL, rooms: plan.rooms as never }).meubles!.filter((m) => plan.objects.some((o) => o.id === m.id));
    const e = 0.08;
    const groupes = [
      boite(x0, x1, -e, 0, z0, z1, sol),
      // Les deux murs du fond.
      boite(x0 - e, x0, -e, 2.5, z0, z1, mur), boite(x0 - e, x1, -e, 2.5, z1, z1 + e, mur),
      ...poses.flatMap((p) => modeleDe(p).groupes.map((g) => {
        const [c, s] = [Math.cos(p.yaw), Math.sin(p.yaw)];
        const v = [...g.v];
        for (let i = 0; i < v.length; i += 8) {
          const [x, z, nx, nz] = [v[i], v[i + 2], v[i + 3], v[i + 5]];
          v[i] = p.cx + x * c - z * s; v[i + 1] += p.yb; v[i + 2] = p.cz + x * s + z * c;
          v[i + 3] = nx * c - nz * s; v[i + 5] = nx * s + nz * c;
        }
        return { ...g, v };
      })),
    ];
    const img = rendreLeModele({ groupes, triangles: 0 }, W, H, 10, 2, vue);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const [i, o] = [(y * W + x) * 4, ((Math.floor(k / PAR) * H + y) * W * PAR + (k % PAR) * W + x) * 4];
      const t = img.pixels[i + 3] / 255;
      for (let q = 0; q < 3; q++) grande.pixels[o + q] = Math.round(img.pixels[i + q] * t + 245 * (1 - t));
    }
  });
  writeFileSync(`${dossier}/${nom.replace(/\W+/g, '-')}.png`, encoderPng(grande));
};
for (const n of noms.length ? noms : ['Séjour-cuisine', 'Chambre']) planche(n);
