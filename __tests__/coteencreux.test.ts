/**
 * LA COTE D'UNE FAÇADE EN CREUX SE POSE CÔTÉ PIÈCE — tour 5, relecture des
 * documents. Au fond de la cour d'un logement en U, « 1,71 m » (la longueur du
 * mur côté séjour) s'écrivait dans la cour, dont le vide fait 1,57 m : le trait
 * finissait dans les deux ailes. Le DXF cotait déjà ce mur dans la pièce.
 */
import { buildScanPdf, largeurDuTexte } from '../src/export/pdf';
import { detectRooms, splitAtJunctions, type WallSeg } from '../src/geometry/floorplan';

const latin1 = (b: Uint8Array) => {
  let s = '';
  for (let i = 0; i < b.length; i++) s += String.fromCharCode(b[i]);
  return s;
};
const mur = (id: string, ax: number, az: number, bx: number, bz: number): WallSeg => ({
  id, type: 'wall', a: { x: ax, z: az }, b: { x: bx, z: bz }, height: 2.5, yCenter: 1.25, auNu: true,
});
type Coin = [number, number];
const tour = (cs: Coin[]) => cs.map((c, i) => mur(`t${i}`, ...c, ...cs[(i + 1) % cs.length]));
const baie = (id: string, type: 'door' | 'window', ax: number, bx: number, z: number) =>
  ({ id, type, a: { x: ax, z }, b: { x: bx, z }, height: type === 'door' ? 2.04 : 1.2, yCenter: type === 'door' ? 1.02 : 1.5 });

/** Le U du constat ; `cour` : la largeur d'axe à axe ; `prof` : la profondeur de la cour. */
const enU = (cour = 1.71, prof = 4.2, h = 8.2) => {
  const g = 1.93, d = g + cour, l = d + 1.78;
  return [
    ...tour([[0, 0], [g, 0], [g, prof], [d, prof], [d, 0], [l, 0], [l, h], [0, h]]),
    ...(prof > 1.5 ? [mur('g', 0, prof, g, prof), mur('d', d, prof, l, prof)] : []),
  ];
};

const feuille = (bruts: WallSeg[], openings: object[] = [], appareils: { kind: string; mur: string; along: number }[] = []) => {
  const walls = splitAtJunctions(bruts);
  const rooms = detectRooms(walls).map((r, i) => ({ id: `r${i}`, wallIds: r.wallIds }));
  const fixtures = appareils.map((x, i) => ({ id: `a${i}`, kind: x.kind, wallId: x.mur, along: x.along, height: 0.3, side: 1 }));
  const page = latin1(
    buildScanPdf({ name: 'Essai', walls, openings, objects: [], rooms, fixtures, roomNames: {} } as never, false, { metre: true, elevations: true } as never),
  ).split('stream\n')[1];
  const mots = [...page.matchAll(/BT \/(F\d) ([\d.]+) Tf [\d.]+ [\d.]+ [\d.]+ rg ([-\d.]+) ([-\d.]+) [-\d.]+ [-\d.]+ ([-\d.]+) ([-\d.]+) Tm \(((?:\\.|[^\\)])*)\) Tj/g)].map((m) => {
    const t = +m[2];
    const l = largeurDuTexte(m[7], t, m[1] === 'F2');
    const [c, s, x, y] = [+m[3], +m[4], +m[5], +m[6]];
    return { mot: m[7], x: x + (c * l) / 2 - s * t * 0.36, y: y + (s * l) / 2 + c * t * 0.36, l, t, debout: Math.abs(s) > 0.5 };
  });
  return { page, mots, cotes: mots.filter((m) => /^\d+,\d\d( m)?$/.test(m.mot)) };
};
/** Le fond de la cour, sur la feuille : entre les cotes « d'aile » du haut et le séjour. */
const traitsAPlat = (page: string) =>
  [...page.matchAll(/RG [\d.]+ w \[\] 0 d 1 J 1 j ([-\d.]+) ([-\d.]+) m ([-\d.]+) ([-\d.]+) l S/g)]
    .map((m) => m.slice(1).map(Number))
    .filter(([a, b, c, e]) => Math.abs(b - e) < 0.05 && Math.abs(a - c) > 20)
    .map(([a, b, c]) => ({ x0: Math.min(a, c), x1: Math.max(a, c), y: b }));
/** Le bas de la cour : le milieu des murs du fond, repéré par les murs latéraux. */
const PT = (72 / 0.0254) / 50;

const placeDe = (f: ReturnType<typeof feuille>, prof: number, h: number, valeur: string) => {
  // La cote de tout le bas donne le bas du logement ; l'échelle donne le reste.
  const total = f.cotes.filter((c) => c.t === 8.5 && !c.debout).sort((a, b) => a.y - b.y)[0];
  const bas = traitsAPlat(f.page).filter((t) => t.x0 < total.x && t.x1 > total.x && t.y > total.y).sort((a, b) => a.y - b.y)[0].y;
  // Du trait de cote à l'axe du mur du bas : 27 points, plus l'épaisseur du mur.
  const fondDeCour = bas + 27 + (h - prof) * PT;
  // Au-dessus des ailes, ce sont leurs propres façades.
  const enHaut = fondDeCour + (prof - 0.5) * PT;
  return f.cotes.filter((c) => c.mot === valeur && !c.debout && c.y < enHaut).map((c) => (c.y > fondDeCour + 14 ? 'cour' : 'pièce'));
};

it('« 1,71 m » se lit dans le séjour, pas dans la cour', () => {
  const f = feuille(enU());
  expect(f.mots.some((m) => m.mot === '1:50')).toBe(true);
  expect(placeDe(f, 4.2, 8.2, '1,71 m')).toEqual(['pièce']);
});

it('le fond de cour coupé par un refend se cote dans ses deux pièces', () => {
  const f = feuille([...enU(3.6), mur('r', 3.73, 4.2, 3.73, 8.2)]);
  const v = f.cotes.filter((c) => !c.debout && /^1,[78]/.test(c.mot));
  const places = [...new Set(v.map((c) => c.mot))].flatMap((mot) => placeDe(f, 4.2, 8.2, mot));
  expect(places.length).toBeGreaterThanOrEqual(2);
  expect(places).not.toContain('cour');
});

it('la fenêtre du fond de cour garde sa largeur, sans chaîne sous les ailes', () => {
  const f = feuille(enU(), [baie('f', 'window', 2.3, 3.3, 4.2)]);
  expect(f.cotes.filter((c) => c.mot === '1,00').length).toBe(1);
  // Les pleins de part et d'autre finissaient dans l'épaisseur des ailes.
  expect(f.cotes.filter((c) => /^0,[23]\d$/.test(c.mot))).toEqual([]);
});

it('une façade en saillie ou d’un L reste cotée dehors', () => {
  const l = feuille(tour([[0, 0], [2.4, 0], [2.4, 3], [5, 3], [5, 7], [0, 7]]));
  // Cinq façades, une cote en gras dehors pour chacune.
  expect(l.cotes.filter((c) => c.t === 8.5).length).toBe(6);
});

it('elle ne tombe ni sur un appareil, ni sur une porte, ni sur un nom', () => {
  const fautes: string[] = [];
  for (let cour = 1.3; cour <= 4; cour += 0.15) {
    for (const portes of [false, true]) {
      const d = 1.93 + cour;
      const f = feuille(
        enU(cour),
        portes ? [baie('p1', 'door', 0.6, 1.43, 4.2), baie('p2', 'door', d + 0.4, d + 1.23, 4.2)] : [],
        [{ kind: 'prise', mur: 't2', along: cour / 2 }, { kind: 'rj45', mur: 't2', along: cour / 4 }],
      );
      const boite = (m: (typeof f.mots)[0]) => (m.debout ? { w: m.t, h: m.l } : { w: m.l, h: m.t * 0.72 });
      const fond = f.cotes.filter((c) => c.t < 8.5 && c.mot.endsWith(' m') && !c.debout);
      if (fond.length === 0) fautes.push(`${cour.toFixed(2)} ${portes} pas de cote`);
      for (const c of fond) {
        const q = boite(c);
        for (const m of f.mots) {
          if (m === c) continue;
          const r = boite(m);
          if (Math.abs(m.x - c.x) < (q.w + r.w) / 2 && Math.abs(m.y - c.y) < (q.h + r.h) / 2) fautes.push(`${cour.toFixed(2)} ${portes} ${c.mot} sur ${m.mot}`);
        }
      }
    }
  }
  expect(fautes).toEqual([]);
});

it('son trait ne se confond pas avec celui de la fenêtre', () => {
  const f = feuille(enU(2.4), [baie('f', 'window', 2.5, 3.7, 4.2)], [{ kind: 'prise', mur: 't2', along: 1.2 }, { kind: 'rj45', mur: 't2', along: 0.6 }]);
  const ici = traitsAPlat(f.page).filter((t) => t.x0 > 190 && t.x1 < 420);
  const total = ici.filter((t) => Math.abs(t.x1 - t.x0 - 2.4 * PT) < 1).map((t) => t.y);
  const vide = ici.filter((t) => Math.abs(t.x1 - t.x0 - 1.2 * PT) < 1).map((t) => t.y);
  expect(total.length).toBeGreaterThan(0);
  expect(vide.length).toBeGreaterThan(0);
  expect(Math.min(...total.flatMap((y) => vide.map((v) => Math.abs(v - y))))).toBeGreaterThanOrEqual(4);
});
