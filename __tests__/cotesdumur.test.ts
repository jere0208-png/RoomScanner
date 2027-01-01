/** Où s'écrivent les distances d'un objet au mur : voir `geometry/cotesDuMur`. */
import { aplombLibre, cotesDuMur, type Cadre } from '../src/geometry/cotesDuMur';
import { distancesDuMur, type FaceDePose, type Pose, type Repere } from '../src/geometry/poserAuMur';
import { ecartEnClair } from '../src/geometry/floorplan';

const face = (len: number): FaceDePose => ({ mur: 'm', murs: ['m'], A: { x: 0, z: 0 }, ux: 1, uz: 0, nx: 0, nz: 1, len, plafond: [{ x: 0, h: 2.5 }, { x: len, h: 2.5 }] });
const meuble = (id: string, x0: number, x1: number, y0: number, y1: number): Repere => ({ id, nom: id, genre: 'meuble', x0, x1, y0, y1, z0: 0, z1: 0.9 });
const croise = (a: Cadre, b: Cadre) => a.x < b.x + b.w - 0.5 && b.x < a.x + a.w - 0.5 && a.y < b.y + b.h - 0.5 && b.y < a.y + a.h - 0.5;

function poser(len: number, p: Pose, reperes: Repere[] = [], o: { ech?: number; gauche?: number; w?: number; h?: number; doigt?: { x: number; y: number }; grossi?: number; longueur?: boolean } = {}) {
  const ech = o.ech ?? Math.min(170, 370 / len);
  const W = o.w ?? 402;
  const gauche = o.gauche ?? (W - len * ech) / 2;
  const versLEcran = (q: { x: number; y: number }) => ({ sx: gauche + q.x * ech, sy: 130 + (2.5 - q.y) * ech });
  const hg = versLEcran({ x: p.x - p.w / 2, y: p.y + p.h });
  const objet = { x: hg.sx, y: hg.sy, w: p.w * ech, h: p.h * ech };
  const cotes = cotesDuMur({
    face: face(len), pose: p, reperes, distances: distancesDuMur(face(len), p, reperes, { longueur: o.longueur }), versLEcran, objet,
    doigt: o.doigt, zone: { x0: 0, x1: W, y0: 110, y1: o.h ?? 760 }, ecrire: ecartEnClair, grossi: o.grossi,
  });
  return { cotes, objet, versLEcran };
}
const c = { w: 1, h: 0.25, d: 0.22 };

describe('les étiquettes', () => {
  const cas: [string, number, Pose, number][] = [
    ['un mur courant', 3.6, { ...c, x: 1.5, y: 1.4 }, 1],
    ['un mur court : 20 cm de chaque côté', 1.4, { ...c, x: 0.7, y: 1.4 }, 1],
    ['collée à gauche, 8 cm à droite', 1.2, { ...c, w: 1.1, x: 0.56, y: 1.4 }, 1],
    ['un cadre de 20 cm', 3.6, { w: 0.2, h: 0.2, d: 0.03, x: 0.5, y: 1.5 }, 1],
    ['en grand texte', 1.4, { ...c, x: 0.7, y: 1.4 }, 1.6],
    ['tout en haut', 2.5, { ...c, x: 1, y: 2.2 }, 1],
    ['à dix centimètres du sol', 2.5, { ...c, x: 1, y: 0.1 }, 1],
  ];
  test.each(cas)('%s : aucune n’en couvre une autre, ni l’objet, ni le bord de l’écran', (_n, len, p, grossi) => {
    for (const w of [375, 402, 440]) {
      const { cotes, objet } = poser(len, p, [], { w, grossi, longueur: true, ech: Math.min(170, (w - 32) / len) });
      expect(cotes.length).toBeGreaterThanOrEqual(3);
      cotes.forEach((a, i) => {
        expect(a.etiquette.x).toBeGreaterThanOrEqual(16);
        expect(a.etiquette.x + a.etiquette.w).toBeLessThanOrEqual(w - 16);
        expect(croise(a.etiquette, objet)).toBe(false);
        cotes.slice(i + 1).forEach((b) => expect([a.cle, b.cle, croise(a.etiquette, b.etiquette)]).toEqual([a.cle, b.cle, false]));
      });
    }
  });

  test('jamais sous la main', () => {
    const p = { ...c, x: 1.5, y: 1.4 };
    const sans = poser(3.6, p).cotes.find((x) => x.cle === 'sol')!;
    const doigt = { x: sans.etiquette.x + 20, y: sans.etiquette.y + 14 };
    const main = { x: doigt.x - 22, y: doigt.y - 22, w: 44, h: 44 };
    for (const k of poser(3.6, p, [], { doigt }).cotes) expect(croise(k.etiquette, main)).toBe(false);
  });
});

/* Vote 51 : « chaque chiffre entier à l'écran, collé à SON trait, sans couvrir l'objet ». */
describe('le mur proche déborde de l’écran', () => {
  const ecart = (a: Cadre, x0: number, x1: number, y0: number, y1: number) => Math.hypot(Math.max(0, x0 - a.x - a.w, a.x - x1), Math.max(0, y0 - a.y - a.h, a.y - y1));
  const objets: [string, Pose][] = [
    ['une étagère', { ...c, x: 0, y: 1.3 }],
    ['une télé', { w: 1.23, h: 0.71, d: 0.06, x: 0, y: 0.9 }],
    ['un cadre', { w: 0.3, h: 0.4, d: 0.03, x: 0, y: 1.5 }],
    ['un miroir haut', { w: 0.5, h: 1.6, d: 0.03, x: 0, y: 0.3 }],
  ];
  test.each(objets)('%s, partout sur un mur de cinq mètres', (_n, p0) => {
    const ratés: string[] = [];
    for (const [w, ech] of [[375, 138], [393, 150], [440, 165]] as const) {
      for (const grossi of [1, 1.6]) {
        for (let x = p0.w / 2; x <= 5 - p0.w / 2 + 1e-9; x += 0.05) {
          const p = { ...p0, x };
          // La vue, centrée sur lui, s'arrête aux bouts du mur.
          const gauche = Math.min(16, Math.max(w - 16 - 5 * ech, w / 2 - x * ech));
          const { cotes, objet } = poser(5, p, [], { w, ech, gauche, grossi, longueur: true, h: 700 });
          for (const k of cotes) {
            const e = k.etiquette;
            const ou = `${k.cle} x=${x.toFixed(2)} w=${w} g=${grossi}`;
            if (e.x < 15.9 || e.x + e.w > w - 15.9) ratés.push(`${ou} sort`);
            if (croise(e, objet)) ratés.push(`${ou} couvre l’objet`);
            const sien = (q: typeof k) => ecart(e, Math.min(q.de.sx, q.a.sx), Math.max(q.de.sx, q.a.sx), Math.min(q.de.sy, q.a.sy), Math.max(q.de.sy, q.a.sy));
            if (!k.fil && sien(k) > 17) ratés.push(`${ou} loin de son trait`);
            if (!k.fil) for (const q of cotes) if (q !== k && sien(q) < sien(k) - 0.5) ratés.push(`${ou} plus près de ${q.cle}`);
          }
        }
      }
    }
    expect([ratés.length, ...ratés.slice(0, 12)]).toEqual([0]);
  });
});

describe('la hauteur, jusqu’au sol', () => {
  const canape = meuble('canapé', 1, 2.8, 0, 0.85);
  const au = (x: number, w = 1, reperes = [canape]) => aplombLibre(face(3.6), { ...c, w, x, y: 1.4 }, reperes);
  test('rien dessous : sous l’objet', () => expect(au(1.5, 1, [])).toEqual({ x: 1.05, dehors: false }));
  test('le canapé dépasse d’un côté : le trait tombe du côté libre', () => {
    expect(au(1.2).x).toBeLessThan(1);
    expect(au(1.2).dehors).toBe(false);
  });
  test('au-dessus du milieu du canapé : juste à côté de lui, un pointillé la rejoint', () => {
    const a = au(2, 1);
    expect(a.dehors).toBe(true);
    expect(a.x < 1 || a.x > 2.8).toBe(true);
    const k = poser(3.6, { ...c, x: 2, y: 1.4 }, [canape]).cotes.find((x) => x.cle === 'sol')!;
    expect(k.rappel).toBeDefined();
    expect(k.rappel!.a).toEqual(k.a);
  });
  test('une fenêtre dessous n’arrête pas le trait ; un mur plein de meubles le ramène sous l’objet', () => {
    expect(au(1.5, 1, [{ ...canape, genre: 'fenetre' }]).dehors).toBe(false);
    expect(au(1.5, 1, [meuble('cuisine', 0, 3.6, 0, 0.9)])).toEqual({ x: 1.5, dehors: false });
  });
});
