/**
 * LES CHIFFRES DU PLAN SE LISENT ENSEMBLE — refus du superviseur design
 * (31/12/2026). Chaque famille de cotes se rangeait bien toute seule, et
 * personne ne regardait la voisine : les distances du meuble qu'on règle
 * recouvraient les cotes des murs, les cotes d'une même façade tombaient sur
 * deux hauteurs, et un refend se cotait à l'un ou l'autre de ses côtés selon
 * la largeur du téléphone.
 */
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(async () => undefined),
  removeItem: jest.fn(async () => undefined),
}));

import { G, Rect, Text as SvgText } from 'react-native-svg';
import { act, type ReactTestInstance } from 'react-test-renderer';
import { longueurCotee, roomParts, type Pt } from '../src/geometry/floorplan';
import { pointInPolygon } from '../src/geometry/appearance';
import { EtiquetteDuPlan } from '../src/components/EtiquetteDuPlan';
import { useScanStore } from '../src/store/scanStore';
import { largeurDuMot } from '../src/ui/feuilleDuPlan';
import { aLEcran } from '../tools/epreuves/feuille';
import { cadreDuMot, cotesEcrites, monterLePlan } from '../tools/epreuves/motsDuPlan';

beforeAll(() => jest.useFakeTimers());
afterAll(() => jest.useRealTimers());
let demonter: (() => void) | null = null;
afterEach(() => {
  demonter?.();
  demonter = null;
});
const monter = (...a: Parameters<typeof monterLePlan>) => {
  demonter?.();
  const plan = monterLePlan(...a);
  demonter = plan.demonter;
  return plan;
};
const st = () => useScanStore.getState();

/** Où un rectangle du dessin se voit, rotation comprise. */
const boite = (n: ReactTestInstance) => {
  const { x, y, width: w, height: h, transform } = n.props;
  const t = /rotate\(([-\d.]+), ([-\d.]+), ([-\d.]+)\)/.exec(String(transform ?? ''));
  const [a, cx, cy] = t ? t.slice(1).map(Number) : [0, 0, 0];
  const r = (a * Math.PI) / 180;
  const p = [[x, y], [x + w, y], [x, y + h], [x + w, y + h]].map(([px, py]) =>
    aLEcran(n, { x: cx + (px - cx) * Math.cos(r) - (py - cy) * Math.sin(r), y: cy + (px - cx) * Math.sin(r) + (py - cy) * Math.cos(r) }),
  );
  const [xs, ys] = [p.map((q) => q.x), p.map((q) => q.y)];
  return { x0: Math.min(...xs), y0: Math.min(...ys), x1: Math.max(...xs), y1: Math.max(...ys) };
};
type B = ReturnType<typeof boite>;
const seCroisent = (a: B, b: B) => Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0) > 0.5 && Math.min(a.y1, b.y1) - Math.max(a.y0, b.y0) > 0.5;

describe.each([375, 390, 402])('sur un téléphone de %i', (L) => {
  it('régler un meuble : aucune distance ne recouvre une cote de mur ni un nom', () => {
    const { r, changer } = monter({ editable: true, showObjectDims: true, selectedObjectId: null, onSelectObject: () => {} }, L);
    const fautes: string[] = [];
    let lues = 0;
    for (const o of st().objects) {
      changer({ selectedObjectId: o.id });
      const distances = r.findAll((n) => n.type === G && n.props.testID === 'degagement').map((n) => boite(n.findByType(Rect)));
      lues += distances.length;
      for (const n of cotesEcrites(r)) {
        const b = boite(n.findByProps({ testID: 'plaque-de-cote' }));
        if (distances.some((d) => seCroisent(b, d))) fautes.push(`${o.id} : ${n.props.texte}`);
      }
      // Ni le nom de la pièce d'à côté.
      for (const n of r.findAll((x) => x.type === SvgText && x.props.testID === 'halo-nom')) {
        const [corps, mot] = [Number(n.props.fontSize), String(n.props.children)];
        const l = (largeurDuMot(mot) * corps) / 2;
        const [a, b] = [[-l, -0.73 * corps], [l, 0]].map(([x, y]) => aLEcran(n, { x: Number(n.props.x) + x, y: Number(n.props.y) + y }));
        if (distances.some((d) => seCroisent({ x0: a.x, y0: a.y, x1: b.x, y1: b.y }, d))) fautes.push(`${o.id} : ${mot}`);
      }
    }
    expect(lues).toBeGreaterThan(20);
    expect(fautes).toEqual([]);
  });
});

it.each([375, 390, 402])('à %i, une distance écrite à côté de son trait n’est pas à cheval sur un mur', (L) => {
  const { r, changer } = monter({ editable: true, showObjectDims: true, selectedObjectId: null, onSelectObject: () => {} }, L);
  const parts = roomParts(st().walls, st().rooms);
  const fautes: string[] = [];
  for (const o of st().objects) {
    changer({ selectedObjectId: o.id });
    for (const mot of r.findAll((n) => n.type === (EtiquetteDuPlan as unknown) && n.findAll((m) => m.type === G && m.props.testID === 'degagement').length > 0)) {
      const g = mot.findAllByType(G).find((n) => n.props.testID === 'degagement')!;
      const { ancre, boite: b } = mot.props;
      // Sur son trait, il se lit même au ras d'un mur ; à côté, plus rien ne dit ce qu'il mesure.
      if (Math.hypot(b.x + b.w / 2 - ancre.x, b.y + b.h / 2 - ancre.y) < 1) continue;
      const { x, y, width: w, height: h } = g.findByType(Rect).props;
      const { toMeters } = cadreDuMot(g);
      const coins = [[x, y], [x + w, y], [x, y + h], [x + w, y + h]].map(([px, py]) => toMeters({ x: px, y: py }) as Pt);
      if (!parts.some((p) => coins.every((q) => pointInPolygon(q, p.surface!.pts)))) fautes.push(`${o.id} ${g.findByType(SvgText).props.children}`);
    }
  }
  // Ils étaient vingt-huit. Restent ceux qu'une petite pièce encombrée ne sait pas loger.
  // Trois de plus depuis qu'un chiffre ne s'écrit plus sur le trait d'un autre (jugement du design, 31/12/2026) :
  // à cheval sur un mur il se lit encore, sur le mauvais trait il donne une distance fausse.
  expect(fautes.length).toBeLessThan(18);
  expect(fautes.filter((f) => /lit140.* m$|canape|armoire/.test(f))).toEqual([]);
});

/** Les cotes du dehors d'une façade, et leur distance au nu du mur, sur la feuille. */
function rangsDesFacades(r: ReactTestInstance) {
  const rangs = new Map<string, Map<string, number>>();
  const xs = st().walls.flatMap((w) => [w.a.x, w.b.x]);
  const zs = st().walls.flatMap((w) => [w.a.z, w.b.z]);
  const bords = { ouest: Math.min(...xs), est: Math.max(...xs), nord: Math.min(...zs), sud: Math.max(...zs) };
  for (const n of cotesEcrites(r)) {
    const p = cadreDuMot(n).toMeters(n.props.place);
    const dehors = { ouest: bords.ouest - p.x, est: p.x - bords.est, nord: bords.nord - p.z, sud: p.z - bords.sud };
    for (const [cote, d] of Object.entries(dehors)) {
      if (d <= 0) continue;
      const o = aLEcran(n.findByProps({ testID: 'plaque-de-cote' }), n.props.place);
      const ici = rangs.get(cote) ?? new Map<string, number>();
      ici.set(`${n.props.texte} ${Math.round(cote === 'nord' || cote === 'sud' ? o.x : o.y)}`, cote === 'nord' || cote === 'sud' ? o.y : o.x);
      rangs.set(cote, ici);
    }
  }
  return rangs;
}

it('plan agrandi : les cotes d’une façade sont sur une ligne, sa longueur entière sur la suivante', () => {
  for (const k of [1, 1.7, 2.5, 3.4]) {
    const { r, doigts } = monter({ editable: false }, 390, 1400);
    for (let z = k; z > 1.001; z /= 1.7) doigts.pincer(Math.min(1.7, z))();
    act(() => jest.advanceTimersByTime(400));
    const lignes = [...rangsDesFacades(r)].map(([cote, ici]) => {
      const hauteurs = [...ici.values()].sort((a, b) => a - b);
      const distinctes = hauteurs.filter((h, i) => i === 0 || h - hauteurs[i - 1] > 0.6);
      return { cote, ecarts: distinctes.slice(1).map((h, i) => h - distinctes[i]) };
    });
    expect(lignes.length).toBeGreaterThan(1);
    // Deux lignes trop proches pour en être deux : des cotes désalignées.
    expect(lignes.filter((l) => l.ecarts.some((e) => e < 11)).map((l) => `×${k} ${l.cote} ${l.ecarts.map((e) => e.toFixed(1))}`)).toEqual([]);
  }
});

/** Où se lit chaque refend : « du mur, dans telle pièce, tel chiffre ». */
function refendsLus(r: ReactTestInstance) {
  const parts = roomParts(st().walls, st().rooms);
  const out = new Map<string, string>();
  for (const n of cotesEcrites(r)) {
    const { place, texte } = n.props;
    const { toMeters } = cadreDuMot(n);
    const p = toMeters(place) as Pt;
    const pied = toMeters(place.attache ?? place.pied ?? place) as Pt;
    const piece = parts.find((q) => q.surface?.nu && pointInPolygon(p, q.surface.nu));
    if (!piece) continue;
    const w = st().walls
      .filter((x) => parts.filter((q) => q.walls.some((y) => y.id === x.id)).length > 1)
      .map((x) => {
        const l = Math.hypot(x.b.x - x.a.x, x.b.z - x.a.z);
        const [ux, uz] = [(x.b.x - x.a.x) / l, (x.b.z - x.a.z) / l];
        const t = Math.max(0, Math.min(l, (pied.x - x.a.x) * ux + (pied.z - x.a.z) * uz));
        return { id: x.id, d: Math.hypot(pied.x - x.a.x - ux * t, pied.z - x.a.z - uz * t) };
      })
      .sort((a, b) => a.d - b.d)[0];
    out.set(w.id, `${texte} dans ${st().rooms.find((x) => x.id === piece.roomId)?.name}`);
  }
  return out;
}

it('un refend dit la même longueur sur tous les téléphones, et du même côté si ses faces diffèrent', () => {
  const lus = new Map<string, Set<string>>();
  for (const L of [320, 375, 390, 402, 430, 768]) {
    const { r } = monter({ editable: true }, L);
    for (const [mur, dit] of refendsLus(r)) lus.set(mur, (lus.get(mur) ?? new Set()).add(dit));
  }
  expect(lus.size).toBeGreaterThan(3);
  const longueurs = (dits: Set<string>) => new Set([...dits].map((d) => d.split(' dans ')[0])).size;
  expect([...lus].filter(([, dits]) => longueurs(dits) > 1).map(([mur, dits]) => `${mur} : ${[...dits].join(' ou ')}`)).toEqual([]);
  const parts = roomParts(st().walls, st().rooms);
  for (const w of st().walls) {
    const siennes = parts.filter((p) => p.walls.some((x) => x.id === w.id));
    if (new Set(siennes.map((p) => longueurCotee(st().walls, w, [p]).toFixed(2))).size > 1) expect((lus.get(w.id) ?? new Set()).size).toBeLessThan(2);
  }
  // Coupée au milieu de la face du séjour (4,13 m), la cloison y dirait un morceau : 3,60 m.
  expect([...(lus.get('refend') ?? [])]).toEqual(['3,53 m dans Chambre']);
});
