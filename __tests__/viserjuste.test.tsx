/**
 * CE QUI EST DESSINÉ SE TOUCHE, SUR TOUTE SON ÉPAISSEUR ET À TOUS LES ZOOMS.
 *
 * Vu sur l'iPhone simulé le 1/1/2027 : plan agrandi 2,2 fois, un appui sur la
 * moitié extérieure de la fenêtre n'ouvrait rien. Ici, une grille d'appuis, à la
 * règle de l'iPhone (`doigtDansLaToile`), à trois zooms, sur les quatre côtés du
 * logement et sur un plan de biais.
 *
 *  - la baie répond partout où on la voit, d'une face du mur à l'autre ;
 *  - sa cible fait au moins quarante-quatre points quand la place existe ;
 *  - entre deux choses, la plus proche du doigt gagne ;
 *  - le mur reste choisissable juste à côté d'une fenêtre.
 */
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(async () => undefined),
  removeItem: jest.fn(async () => undefined),
}));

import React from 'react';
import { View } from 'react-native';
import { G, Path, Svg } from 'react-native-svg';
import TestRenderer, { act } from 'react-test-renderer';
import { FloorplanEditor } from '../src/components/FloorplanEditor';
import { LigneAViser, SurLaFeuille } from '../src/components/SurLaFeuille';
import { appartementExemple } from '../src/data/exemple';
import type { Pt, WallSeg } from '../src/geometry/floorplan';
import { pocheDesMurs } from '../src/geometry/poche';
import { useScanStore } from '../src/store/scanStore';
import { useUsage } from '../src/store/usage';
import { geste, traceSousLeDoigt } from '../tools/epreuves/doigtDansLaToile';
import { aLEcran } from '../tools/epreuves/feuille';

type P = { x: number; y: number };
const ZOOMS = [1, 2.2, 5];
const ECRAN = { width: 390, height: 700 };

/** Une pièce de 5 × 4 m, tournée de `biais` : une fenêtre par façade. */
function piece(biais: number) {
  const [c, s] = [Math.cos(biais), Math.sin(biais)];
  const p = (x: number, z: number): Pt => ({ x: x * c - z * s, z: x * s + z * c });
  const seg = (id: string, type: string, a: Pt, b: Pt, plus: object = {}) => ({ id, type, a, b, height: type === 'wall' ? 2.5 : 1.2, yCenter: type === 'wall' ? 1.25 : 1.5, roomId: 'r1', ...plus }) as unknown as WallSeg;
  const murs = [
    seg('haut', 'wall', p(0, 0), p(5, 0)),
    seg('droite', 'wall', p(5, 0), p(5, 4)),
    seg('bas', 'wall', p(5, 4), p(0, 4)),
    seg('gauche', 'wall', p(0, 4), p(0, 0)),
  ];
  const baies = [
    seg('f-haut', 'window', p(1.9, 0), p(3.1, 0)),
    seg('f-droite', 'window', p(5, 1.4), p(5, 2.6)),
    seg('f-bas', 'window', p(3.1, 4), p(1.9, 4)),
    seg('f-gauche', 'window', p(0, 2.6), p(0, 1.4)),
  ];
  return { murs, baies, p };
}
const meuble = (id: string, x: number, z: number, width: number, depth: number, tour = 0, plus: object = {}) => ({
  id, category: 'storage', width, depth, height: 0.5, confidence: 'high', roomId: 'r1',
  transform: [Math.cos(tour), 0, Math.sin(tour), 0, 0, 1, 0, 0, -Math.sin(tour), 0, Math.cos(tour), 0, x, 0.25, z, 1], ...plus,
});

let arbre: TestRenderer.ReactTestRenderer | null = null;
afterEach(() => {
  act(() => arbre?.unmount());
  arbre = null;
  act(() => useUsage.setState({ modeElec: false }));
});

function monter(scene: { walls: WallSeg[]; openings: WallSeg[]; objects?: unknown[]; fixtures?: unknown[] }, zoom: number, autour: Pt, editable: boolean, rot = 0, props: object = {}) {
  const pris: string[] = [];
  const note = (quoi: string) => (id: string | null) => void pris.push(id ? `${quoi}:${id}` : 'rien');
  act(() => {
    useScanStore.getState().reset();
    useScanStore.setState({ rooms: [{ id: 'r1', name: 'Chambre', floor: null }], ceiling: [], photos: [], notes: [], niveauCourant: 0, objects: [], fixtures: [], ...scene } as never);
  });
  const rendre = (vueInitiale: object) => {
    act(() => {
      arbre?.unmount();
      arbre = TestRenderer.create(
        <FloorplanEditor showMeasures={false} editable={editable} toucherOuvre={!editable} selectedWallId={null} vueInitiale={vueInitiale as never}
          onSelectWall={note('mur')} onSelectOpening={note('baie')} onSelectObject={note('meuble')} onSelectRoom={note('sol')}
          onSelectFixture={(id: string) => void pris.push(`appareil:${id}`)} {...props} />,
      );
    });
    const hote = arbre!.root.findAllByType(View).find((n) => typeof n.props.onLayout === 'function' && typeof n.props.onMoveShouldSetResponder === 'function')!;
    act(() => hote.props.onLayout({ nativeEvent: { layout: { x: 0, y: 0, ...ECRAN } } }));
    const mur = arbre!.root.findAll((n) => n.props.wall?.type === 'wall' && typeof n.props.mapping?.toPx === 'function' && n.props.sansCorps)[0];
    const trace = mur.findAll((n) => n.props.points !== undefined || n.props.x1 !== undefined)[0];
    return (q: Pt) => aLEcran(trace, mur.props.mapping.toPx(q));
  };
  // Un premier rendu dit où tombe ce qu'on vise ; le second l'amène au milieu de l'écran.
  const la = rendre({ zoom, ox: 0, oy: 0, rot })(autour);
  const vers = rendre({ zoom, ox: ECRAN.width / 2 - la.x, oy: ECRAN.height / 2 - la.y, rot });
  const poser = (p: P) => {
    const hote = arbre!.root.findAll((n) => typeof n.props.onTouchStart === 'function' && typeof n.props.onMoveShouldSetResponder === 'function')[0];
    act(() => hote.props.onTouchStart({ nativeEvent: { pageX: p.x, pageY: p.y, locationX: p.x, locationY: p.y, touches: [1] } }));
    pris.length = 0;
    // Un mur percé se touche par ses retours : un bout de mur à la fois.
    if (traceSousLeDoigt(arbre!.root, p)?.props.accessibilityLabel === 'Retour de mur') return 'mur';
    act(() => geste(arbre!.root, p)?.());
    return pris.filter((x) => x !== 'rien').pop() ?? 'rien';
  };
  return { vers, poser };
}
/** La baie telle qu'elle se dessine : son milieu, ses deux directions, sa demi-largeur et sa demi-épaisseur (m). */
function dessinDe(murs: WallSeg[], baies: WallSeg[], id: string) {
  const b = pocheDesMurs(murs, baies, useScanStore.getState().rooms).baies.find((x) => x.id === id)!;
  const L = Math.hypot(b.b.x - b.a.x, b.b.z - b.a.z);
  const u = { x: (b.b.x - b.a.x) / L, z: (b.b.z - b.a.z) / L };
  const k = (b.plus - b.moins) / 2;
  const m = { x: (b.a.x + b.b.x) / 2 + b.n.x * k, z: (b.a.z + b.b.z) / 2 + b.n.z * k };
  return { en: (t: number, d: number): Pt => ({ x: m.x + u.x * t + b.n.x * d, z: m.z + u.z * t + b.n.z * d }), demi: L / 2, demiEp: (b.plus + b.moins) / 2, m };
}

const PLANS: [string, number][] = [['d’équerre', 0], ['de biais', 0.5]];
const COTES = ['haut', 'droite', 'bas', 'gauche'];
const CAS = PLANS.flatMap(([plan, biais]) => COTES.flatMap((cote) => ZOOMS.map((zoom) => [cote, plan, zoom, biais] as const)));

describe.each([['en lecture', false], ['en Édition', true]] as const)('%s', (_, editable) => {
  it.each(CAS)('la fenêtre du mur %s, plan %s, zoom %d : d’une face à l’autre, et quarante-quatre points', (cote, _plan, zoom, biais) => {
    const { murs, baies } = piece(biais);
    const d = dessinDe(murs, baies, `f-${cote}`);
    const { vers, poser } = monter({ walls: murs, openings: baies }, zoom, d.m, editable);
    const [o, n] = [vers(d.m), vers(d.en(0, 1))];
    const echelle = Math.hypot(n.x - o.x, n.y - o.y);
    const rates: string[] = [];
    // Ce qu'on voit du dessin ; puis jusqu'à vingt et un points de son milieu : dehors il n'y a rien, dedans le sol.
    const demi = Math.max(d.demiEp * echelle - 0.5, 21);
    for (const t of [-0.9, -0.5, 0, 0.5, 0.9])
      for (let i = -8; i <= 8; i++) {
        const ecart = (demi * i) / 8;
        const p = vers(d.en(t * d.demi, ecart / echelle));
        const q = poser(p);
        if (q !== `baie:f-${cote}`) rates.push(`${(t * 100).toFixed(0)} % à ${ecart.toFixed(0)} points : ${q}`);
      }
    expect(rates).toEqual([]);
    // À côté, dans le noir du mur : le mur en Édition, et jamais la fenêtre quand le doigt est vraiment loin d'elle.
    for (const s of [-1, 1]) {
      const p = vers(d.en(s * (d.demi + 5 / echelle), 0));
      if (editable) expect(poser(p)).toBe('mur');
      expect(poser(vers(d.en(s * (d.demi + 30 / echelle), 0)))).toBe(editable ? 'mur' : 'rien');
    }
  });
});

/** Du plus près au plus loin : l'écart (points) du doigt à un rectangle posé au sol. */
const ecartAu = (p: P, coins: P[]) => {
  let dedans = false;
  let min = Infinity;
  for (let i = 0, j = coins.length - 1; i < coins.length; j = i++) {
    const [a, b] = [coins[j], coins[i]];
    if (a.y > p.y !== b.y > p.y && p.x < ((a.x - b.x) * (p.y - b.y)) / (a.y - b.y) + b.x) dedans = !dedans;
    const [dx, dy] = [b.x - a.x, b.y - a.y];
    const t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / (dx * dx + dy * dy)));
    min = Math.min(min, Math.hypot(a.x + dx * t - p.x, a.y + dy * t - p.y));
  }
  return dedans ? 0 : min;
};

describe('un petit meuble contre le mur, sous la fenêtre', () => {
  it.each(ZOOMS.flatMap((z) => [[z, false], [z, true]] as const))('zoom %d, édition %s : partout, le plus proche du doigt gagne', (zoom, editable) => {
    const { murs, baies } = piece(0);
    // Un chevet de trente centimètres, contre le mur du haut, à cheval sur le bord de la fenêtre.
    const chevet = meuble('chevet', 1.9, 0.07 + 0.15, 0.3, 0.3);
    const d = dessinDe(murs, baies, 'f-haut');
    const { vers, poser } = monter({ walls: murs, openings: baies, objects: [chevet] }, zoom, { x: 1.9, z: 0.2 }, editable);
    const coins = (a: Pt, b: Pt) => [a, { x: b.x, z: a.z }, b, { x: a.x, z: b.z }].map(vers);
    const choses: [string, P[]][] = [
      ['baie:f-haut', coins(d.en(-d.demi, -d.demiEp), d.en(d.demi, d.demiEp))],
      ['meuble:chevet', coins({ x: 1.75, z: 0.07 }, { x: 2.05, z: 0.37 })],
    ];
    const murDessine = coins({ x: -0.17, z: -0.17 }, { x: 5.17, z: 0.07 });
    const o = vers({ x: 1.9, z: 0.1 });
    const rates: string[] = [];
    let vus = 0;
    for (let i = -7; i <= 7; i++)
      for (let j = -5; j <= 9; j++) {
        const p = { x: o.x + i * 5, y: o.y + j * 5 };
        const q = poser(p);
        const [un, deux] = choses.map(([nom, c]) => ({ nom, e: ecartAu(p, c) })).sort((a, b) => a.e - b.e);
        const auMur = ecartAu(p, murDessine);
        // Trop près du bord pour trancher : un doigt n'est pas si précis.
        if (deux.e - un.e < 1.5 || Math.abs(auMur - un.e) < 1.5) continue;
        vus++;
        // Dessiné sous le doigt, il répond. Ailleurs, jamais l'autre, plus loin.
        if (un.e === 0 ? q !== un.nom : q === deux.nom) rates.push(`${p.x.toFixed(0)},${p.y.toFixed(0)} : ${q}, pas ${un.nom} à ${un.e.toFixed(1)}`);
      }
    expect(vus).toBeGreaterThan(60);
    expect(rates).toEqual([]);
  });

  it.each([false, true])('loin de tout, trente centimètres font quarante-quatre points (édition : %s)', (editable) => {
    const { murs } = piece(0);
    const { vers, poser } = monter({ walls: murs, openings: [], objects: [meuble('chevet', 1, 3, 0.3, 0.3)] }, 1, { x: 1, z: 3 }, editable);
    // Loin du nom de la pièce, qui se touche aussi.
    const o = vers({ x: 1, z: 3 });
    for (const [dx, dy] of [[0, 0], [20, 0], [-20, 0], [0, 20], [0, -20]]) expect([dx, dy, poser({ x: o.x + dx, y: o.y + dy })]).toEqual([dx, dy, 'meuble:chevet']);
    expect(poser({ x: o.x + 40, y: o.y })).toBe(editable ? 'sol:r1' : 'rien');
  });
});

it('des toilettes vues de loin : leur milieu reste à la pièce, la porte n’y vole rien', () => {
  const { murs } = piece(0);
  const grand = murs.map((m) => ({ ...m, a: { x: m.a.x * 2.4, z: m.a.z * 2 }, b: { x: m.b.x * 2.4, z: m.b.z * 2 } }) as WallSeg);
  const wc = ([[0, 0, 0.9, 0], [0.9, 0, 0.9, 2.5], [0.9, 2.5, 0, 2.5], [0, 2.5, 0, 0]] as const).map(([ax, az, bx, bz], i) => ({ ...murs[0], id: `wc${i}`, roomId: 'r2', a: { x: 5 + ax, z: 3 + az }, b: { x: 5 + bx, z: 3 + bz } }) as WallSeg);
  const porte = { ...murs[0], id: 'porte', type: 'door', roomId: 'r2', height: 2, yCenter: 1, a: { x: 5.1, z: 5.5 }, b: { x: 5.8, z: 5.5 } } as WallSeg;
  const rooms = [{ id: 'r1', name: 'Chambre', floor: null }, { id: 'r2', name: 'WC', floor: null }];
  const { vers, poser } = monter({ walls: [...grand, ...wc], openings: [porte], rooms } as never, 1, { x: 5.45, z: 4.25 }, true);
  expect(poser(vers({ x: 5.45, z: 4.35 }))).toBe('sol:r2');
  expect(poser(vers({ x: 5.45, z: 5.5 }))).toBe('baie:porte');
});

describe('ce qui se dessine hors du mur', () => {
  const avec = (plus: object, type = 'window') => {
    const { murs, baies } = piece(0);
    return { murs, baies: baies.map((b) => (b.id === 'f-haut' ? ({ ...b, type, ...plus } as unknown as WallSeg) : b)) };
  };
  /** Le milieu de chaque trait de la baie, tel que l'écran le montre. */
  const traits = (testID: string) =>
    arbre!.root.findAll((n) => n.props.testID === testID && typeof n.props.d === 'string' && typeof n.type !== 'string', { deep: false }).map((n) => {
      const q = [...String(n.props.d).matchAll(/(-?[\d.]+)[ ,](-?[\d.]+)/g)].map((m) => ({ x: +m[1], y: +m[2] }));
      const xs = q.map((p) => p.x), ys = q.map((p) => p.y);
      return aLEcran(n, { x: (Math.min(...xs) + Math.max(...xs)) / 2, y: (Math.min(...ys) + Math.max(...ys)) / 2 });
    });
  it.each(ZOOMS.flatMap((z) => [[z, false], [z, true]] as const))('les volets battants, rabattus contre la façade (zoom %d, édition %s)', (zoom, editable) => {
    const { murs, baies } = avec({ volet: 'battant' });
    const { poser } = monter({ walls: murs, openings: baies }, zoom, { x: 2.5, z: -0.2 }, editable);
    const la = traits('volet-f-haut');
    expect(la.length).toBe(2);
    for (const p of la.filter((q) => q.x > 0 && q.x < ECRAN.width)) expect(poser(p)).toBe('baie:f-haut');
  });
  it.each(ZOOMS.flatMap((z) => [[z, false], [z, true]] as const))('le panneau d’une porte coulissante, hors de sa baie (zoom %d, édition %s)', (zoom, editable) => {
    const { murs, baies } = avec({ modele: 'coulissante', height: 2, yCenter: 1 }, 'door');
    const { poser } = monter({ walls: murs, openings: baies }, zoom, { x: 2.5, z: 0.1 }, editable);
    const la = traits('coulisse-f-haut');
    expect(la.length).toBeGreaterThan(0);
    for (const p of la.filter((q) => q.x > 0 && q.x < ECRAN.width)) expect(poser(p)).toBe('baie:f-haut');
  });
});

it.each(ZOOMS.flatMap((z) => [[z, false], [z, true]] as const))('deux prises côte à côte et la fenêtre : la plus proche du doigt (zoom %d, édition %s)', (zoom, editable) => {
  act(() => useUsage.setState({ modeElec: true }));
  const { murs, baies } = piece(0);
  const prise = (id: string, along: number) => ({ id, kind: 'prise', wallId: 'haut', along, height: 0.3, side: 1 });
  const { poser } = monter({ walls: murs, openings: baies, fixtures: [prise('p1', 3.4), prise('p2', 4.1)] }, zoom, { x: 3.4, z: 0.1 }, editable, 0, { showFixtures: true });
  const la = arbre!.root.findAll((n) => n.props.accessibilityLabel && typeof n.props.onPress === 'function' && n.findAll((x) => x.props.corps !== undefined && x.props.cx !== undefined).length === 1 && !n.props.corps, { deep: false })
    .map((n) => { const c = n.findAll((x) => x.props.corps !== undefined && x.props.cx !== undefined)[0]; return aLEcran(c, { x: c.props.cx, y: c.props.cy }); })
    .sort((a, b) => a.x - b.x);
  expect(la.length).toBe(2);
  la.forEach((p, i) => { if (p.x < ECRAN.width) expect(poser(p)).toBe(`appareil:p${i + 1}`); });
  // Vers la pièce, rien d'autre : vingt points plus loin, c'est encore elle.
  expect(poser({ x: la[0].x, y: la[0].y + 20 })).toBe('appareil:p1');
});

it.each([['d’aplomb', 100, 100], ['de biais', 200, 250]])('une ligne à viser, %s : son groupe répond sur toute sa largeur, et pas au-delà', (_, y1, y2) => {
  const oui = jest.fn();
  act(() => {
    arbre = TestRenderer.create(
      <Svg width={390} height={700}>
        <G onPress={oui}>
          <LigneAViser x1={100} y1={y1} x2={200} y2={y2} marge={26} />
        </G>
      </Svg>,
    );
  });
  const L = Math.hypot(100, y2 - y1);
  const n = { x: (y1 - y2) / L, y: 100 / L };
  const a = (d: number) => geste(arbre!.root, { x: 150 + n.x * d, y: (y1 + y2) / 2 + n.y * d });
  for (const d of [-12, -6, 0, 6, 12]) expect([d, a(d)]).toEqual([d, oui]);
  for (const d of [-14, 14]) expect([d, a(d)]).toEqual([d, null]);
});

/** Le même appui que sur l'iPhone simulé : agrandi 2,2 fois, de la fenêtre de la chambre vers le lit. Dehors, à vingt points, sa cote. */
it.each([0, 0.5])('l’appartement d’exemple, en lecture, tourné de %s : la fenêtre répond aussi côté pièce', (rot) => {
  const ex = appartementExemple();
  const f = ex.openings.find((o) => o.id === 'fenetre-chambre')!;
  const { vers, poser } = monter(ex as never, 2.2, { x: (f.a.x + f.b.x) / 2, z: (f.a.z + f.b.z) / 2 }, false, rot, { showMeasures: true });
  const d = dessinDe(ex.walls as WallSeg[], ex.openings as WallSeg[], f.id);
  const [o, n] = [vers(d.m), vers(d.en(0, 1))];
  const e = Math.hypot(n.x - o.x, n.y - o.y);
  const reponses = [-10, 0, 10, 15, 20].map((k) => [k, poser(vers(d.en(0, k / e)))]);
  expect(reponses).toEqual([-10, 0, 10, 15, 20].map((k) => [k, `baie:${f.id}`]));
});

/**
 * Après un pincement, la feuille reste agrandie : le groupe du poché se testait
 * alors lui-même, sans ses trous, et la fenêtre restait muette côté pièce.
 */
it('le poché, dessiné par-dessus le sol, n’avale pas les appuis faits au milieu des pièces', () => {
  const sol = jest.fn();
  const f = { transform: 'translate(-50 -40) scale(1.3)', encre: 1.3 } as React.ComponentProps<typeof SurLaFeuille>['f'];
  act(() => {
    arbre = TestRenderer.create(
      <Svg width={390} height={700}>
        <G onPress={sol}>
          <SurLaFeuille f={f}>
            <Path d="M100 100H300V300H100Z" fill="#EEEEEE" />
          </SurLaFeuille>
        </G>
        <SurLaFeuille f={f}>
          <Path d="M90 90H310V310H90ZM100 100H300V300H100Z" fill="#000000" fillRule="evenodd" />
        </SurLaFeuille>
      </Svg>,
    );
  });
  expect(geste(arbre!.root, { x: 210, y: 220 })).toBe(sol);
  // Dans le noir du mur, rien ne passe.
  expect(geste(arbre!.root, { x: 73.5, y: 220 })).toBeNull();
});
