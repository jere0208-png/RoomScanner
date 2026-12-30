/**
 * LES COTES DE LA MAQUETTE NE TOMBENT JAMAIS SUR LA MAISON — contrôles design
 * du 30/12 : noir sur le noir des murs, blanc sur la façade claire, hauteur
 * barrée par une autre cote, chiffre caché sous une étiquette de surface.
 */
import { facadesACoter, type P3 } from '../src/geometry/cotes3d';
import { detectRooms, roomParts, wallQuads, type WallSeg } from '../src/geometry/floorplan';
import { facadesEpaisses } from '../src/geometry/poche';
import { avanceDeLaCible, grandissement, reculDeLOeil } from '../src/geometry/maquette3d';
import { obstaclesDesCotes, pleinsDeLaMaison, rangerLesCotes, type CoteEcran } from '../src/ui/cotesEcran';
import { rangerLesEtiquettes } from '../src/ui/etiquettes3d';

let n = 0;
const mur = (ax: number, az: number, bx: number, bz: number): WallSeg => ({
  id: `m${n++}`, type: 'wall', a: { x: ax, z: az }, b: { x: bx, z: bz }, height: 2.5, yCenter: 1.25,
});
const boucle = (...p: number[][]) => p.map((q, i) => mur(q[0], q[1], p[(i + 1) % p.length][0], p[(i + 1) % p.length][1]));
const PLANS: Record<string, WallSeg[]> = {
  'trois pièces': [
    mur(0, 0, 5, 0), mur(5, 0, 8, 0), mur(8, 0, 8, 3.6), mur(8, 3.6, 8, 6), mur(8, 6, 5, 6),
    mur(5, 6, 2.6, 6), mur(2.6, 6, 0, 6), mur(0, 6, 0, 4.2), mur(0, 4.2, 0, 0), mur(5, 0, 5, 6),
  ],
  'en L': boucle([0, 0], [7, 0], [7, 3], [4, 3], [4, 6], [0, 6]),
};

/** La projection de l'app : même recul, même grandissement. */
const oeil = (murs: WallSeg[], theta: number, tilt: number, w: number) => {
  const xs = murs.flatMap((m) => [m.a.x, m.b.x]);
  const zs = murs.flatMap((m) => [m.a.z, m.b.z]);
  const c = { x: (Math.min(...xs) + Math.max(...xs)) / 2, y: 1.25, z: (Math.min(...zs) + Math.max(...zs)) / 2 };
  const rayon = Math.hypot(Math.max(...xs) - c.x, Math.max(...zs) - c.z) + 0.9;
  const [ct, st] = [Math.cos((theta * Math.PI) / 180), Math.sin((theta * Math.PI) / 180)];
  const [cp, sp] = [Math.cos((tilt * Math.PI) / 180), Math.sin((tilt * Math.PI) / 180)];
  const scale = (w * 0.44) / rayon;
  const recul = reculDeLOeil(tilt, rayon);
  const avance = avanceDeLaCible(tilt, 2.5, c.y);
  const project = (p: P3) => {
    const [x, y, z] = [p.x - c.x, p.y - c.y, p.z - c.z];
    const rx = x * ct - z * st;
    const rz = x * st + z * ct;
    const k = grandissement(recul, rz * sp + y * cp - avance);
    return { x: w / 2 + rx * scale * k, y: w / 2 + 150 + (rz * cp - y * sp) * scale * k };
  };
  return { project, vers: { x: st, z: ct } };
};

const VUES = [0, 12, 25, 40, 55, 65].flatMap((tilt) => [0, 30, 90, 145, 230, 315].flatMap((theta) => [375, 430].map((w) => [tilt, theta, w] as const)));

describe.each(Object.entries(PLANS))('les cotes de la maquette : %s', (_nom, murs) => {
  const pieces = roomParts(murs, detectRooms(murs).map((r, i) => ({ id: `r${i}`, wallIds: r.wallIds })));
  const dessines = facadesEpaisses(murs, wallQuads(murs), pieces.map((p) => p.surface!.pts));
  const facades = facadesACoter(murs, pieces, dessines);
  const poser = (theta: number, tilt: number, w: number) => {
    const o = oeil(murs, theta, tilt, w);
    const pleins = pleinsDeLaMaison(murs, dessines, pieces.map((p) => p.surface!.pts), o.project);
    return { pleins, cotes: rangerLesCotes(facades, pleins, o.vers, o.project, { w, h: w + 300 }, tilt <= 32) };
  };
  const dans = (x: number, y: number, c: { x: number; y: number }[]) => {
    let oui = false;
    for (let i = 0, j = c.length - 1; i < c.length; j = i++) {
      if (c[i].y > y !== c[j].y > y && x < ((c[j].x - c[i].x) * (y - c[i].y)) / (c[j].y - c[i].y) + c[i].x) oui = !oui;
    }
    return oui;
  };
  const milieu = (k: CoteEcran) => {
    const r = (k.angle * Math.PI) / 180;
    return { x: k.x + Math.sin(r) * 3.8, y: k.y - Math.cos(r) * 3.8 };
  };

  it('sous aucun angle un chiffre ni une ligne ne touche la maison', () => {
    for (const [tilt, theta, w] of VUES) {
      const { pleins, cotes } = poser(theta, tilt, w);
      for (const k of cotes) {
        const sur = (t: number) => ({ x: k.a.x + (k.b.x - k.a.x) * t, y: k.a.y + (k.b.y - k.a.y) * t });
        // Quatre points d'air avec le mur TEL QU'IL EST DESSINÉ, de part et d'autre de la ligne.
        const l = Math.hypot(k.b.x - k.a.x, k.b.y - k.a.y);
        const loin = (t: number, s: number) => ({ x: sur(t).x - ((k.b.y - k.a.y) / l) * 3.9 * s, y: sur(t).y + ((k.b.x - k.a.x) / l) * 3.9 * s });
        for (const p of [loin(0.5, 1), loin(0.5, -1), sur(0.25), sur(0.5), sur(0.75), milieu(k)]) {
          expect([tilt, theta, w, k.texte, pleins.some((v) => dans(p.x, p.y, v.pts))]).toEqual([tilt, theta, w, k.texte, false]);
        }
      }
    }
  });

  it('vue du dessus, deux rangées qui se font face ont la même longueur', () => {
    for (const w of [375, 430]) {
      const { cotes } = poser(0, 0, w);
      const etendue = (haut: boolean) => {
        const l = cotes.filter((k) => Math.abs(k.a.y - k.b.y) < 1).sort((p, q) => p.a.y - q.a.y);
        const y = l[haut ? 0 : l.length - 1].a.y;
        const xs = l.filter((k) => Math.abs(k.a.y - y) < 1).flatMap((k) => [k.a.x, k.b.x]);
        return [Math.min(...xs), Math.max(...xs)];
      };
      if (_nom === 'trois pièces') etendue(true).forEach((x, i) => expect(x).toBeCloseTo(etendue(false)[i], 0));
    }
  });

  it('deux chiffres ne se touchent jamais, et presque toutes les façades restent cotées', () => {
    let posees = 0;
    for (const [tilt, theta, w] of VUES) {
      const { cotes } = poser(theta, tilt, w);
      for (const [i, p] of cotes.entries()) {
        for (const q of cotes.slice(i + 1)) {
          expect(Math.hypot(milieu(p).x - milieu(q).x, milieu(p).y - milieu(q).y)).toBeGreaterThan(10);
        }
      }
      posees += cotes.filter((k) => k.texte !== '2,50 m').length;
    }
    expect(posees / (VUES.length * facades.length)).toBeGreaterThan(0.9);
  });
});

describe('les étiquettes laissent voir les cotes', () => {
  it('une étiquette s’écarte d’un chiffre posé au bord de sa pièce', () => {
    const cote: CoteEcran = { a: { x: 100, y: 0 }, b: { x: 100, y: 90 }, rappels: [], texte: '2,93 m', x: 104, y: 45, angle: 90 };
    const e = { x: 70, y: 45, w: 60, h: 38, contour: [{ x: 0, y: 0 }, { x: 98, y: 0 }, { x: 98, y: 90 }, { x: 0, y: 90 }] };
    const [p] = rangerLesEtiquettes([e], obstaclesDesCotes([cote]));
    expect(p!.x + e.w / 2).toBeLessThanOrEqual(98);
  });
  it('faute de place, elle garde son nom seul ; sans place du tout, elle se tait', () => {
    const petite = (x: number) => ({ x, y: 20, w: 60, h: 38, contour: [{ x: x - 32, y: 0 }, { x: x + 32, y: 0 }, { x: x + 32, y: 40 }, { x: x - 32, y: 40 }] });
    expect(rangerLesEtiquettes([petite(32)])[0]).toMatchObject({ court: false });
    // Sa pièce s'est aplatie : le nom tient encore, la surface non.
    const plate = { ...petite(32), y: 14, contour: petite(32).contour.map((p) => ({ x: p.x, y: p.y * 0.7 })) };
    expect(rangerLesEtiquettes([plate], [], 20)[0]).toMatchObject({ court: true });
    const meme = Array.from({ length: 12 }, () => petite(32));
    const posees = rangerLesEtiquettes(meme, [], 20);
    expect(posees.filter((q) => q === null).length).toBeGreaterThan(0);
  });
});
