/**
 * LE MUR, OU LE RUBAN QUI LE LONGE — défaut 6 du débutant (01/01/2027) : une
 * corniche posée par les idées d'éclairage, et le milieu d'un mur ouvrait
 * « Corniche lumineuse », quatre appuis sur sept.
 *
 *  - posé sur le mur dessiné, le doigt choisit le mur ;
 *  - posé sur le ruban, ou à côté dans la pièce, le ruban répond toujours.
 */
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(async () => undefined),
  removeItem: jest.fn(async () => undefined),
}));

import React from 'react';
import { View } from 'react-native';
import { Path, Rect } from 'react-native-svg';
import TestRenderer, { act } from 'react-test-renderer';
import { FloorplanEditor } from '../src/components/FloorplanEditor';
import { appartementExemple } from '../src/data/exemple';
import { roomParts, type Pt } from '../src/geometry/floorplan';
import { rubanPeripherique } from '../src/geometry/ruban';
import { ecartALaSurface } from '../src/geometry/viserJuste';
import { useScanStore } from '../src/store/scanStore';
import { useUsage } from '../src/store/usage';
import { geste, lignesALEcran } from '../tools/epreuves/doigtDansLaToile';
import { aLEcran } from '../tools/epreuves/feuille';

type P = { x: number; y: number };
const ECRAN = { width: 390, height: 700 };
const st = () => useScanStore.getState();

let arbre: TestRenderer.ReactTestRenderer | null = null;
afterEach(() => {
  act(() => arbre?.unmount());
  arbre = null;
  act(() => useUsage.setState({ modeElec: false }));
});

/** L'exemple sans meubles ni baies dans le passage, chaque pièce avec son ruban, à tant du mur. */
function poser(retrait: number) {
  act(() => {
    st().reset();
    useScanStore.setState(appartementExemple() as never);
    const ceiling = roomParts(st().walls, st().rooms).flatMap((p) => {
      const trace = p.surface ? rubanPeripherique(p.surface.nu ?? p.surface.pts, retrait) : null;
      return trace ? [{ id: `ruban-${p.roomId}`, kind: 'led' as const, roomId: p.roomId, at: trace[0], trace, ferme: true, retrait, commands: [] }] : [];
    });
    useScanStore.setState({ objects: [], fixtures: [], ceiling } as never);
  });
}

function monter(vue: { zoom: number; rot: number }, elec: boolean) {
  const pris: string[] = [];
  let retour = false;
  const note = (quoi: string) => (id: string | null) => void (id && pris.push(`${quoi}:${id}`));
  act(() => useUsage.setState({ modeElec: elec }));
  act(() => {
    arbre = TestRenderer.create(
      <FloorplanEditor showMeasures={false} editable selectedWallId={null} vueInitiale={{ ox: 0, oy: 0, ...vue } as never}
        onSelectWall={note('mur')} onPierChange={(x) => { if (x) retour = true; }} onSelectOpening={note('baie')} onSelectObject={note('meuble')} onSelectRoom={note('sol')} onEditRoomName={note('nom')}
        ceiling={st().ceiling} showCeiling={elec} showFixtures={elec} onSelectCeiling={note('plafond')} onSelectFixture={note('appareil') as never} />,
    );
  });
  const r = arbre!.root;
  const hote = r.findAllByType(View).find((n) => typeof n.props.onLayout === 'function' && typeof n.props.onMoveShouldSetResponder === 'function')!;
  act(() => hote.props.onLayout({ nativeEvent: { layout: { x: 0, y: 0, ...ECRAN } } }));
  const poche = r.findAll((n) => n.props.testID === 'poche-des-murs' && typeof n.type !== 'string')[0]
    .findAll((x) => x.type === (Rect as unknown) || x.type === (Path as unknown)).flatMap(lignesALEcran) as P[][];
  const toucher = (p: P): string => {
    const h = r.findAll((n) => typeof n.props.onTouchStart === 'function' && typeof n.props.onMoveShouldSetResponder === 'function')[0];
    act(() => h.props.onTouchStart({ nativeEvent: { pageX: p.x, pageY: p.y, locationX: p.x, locationY: p.y, touches: [1] } }));
    pris.length = 0;
    act(() => geste(r, p)?.());
    if (retour) {
      // Le bout de mur entre deux baies : on le lâche avant l'appui suivant.
      act(() => r.findAll((n) => n.type === (Rect as unknown) && n.props.width === ECRAN.width && n.props.height === ECRAN.height && typeof n.props.onPress === 'function')[0].props.onPress());
      retour = false;
      return 'mur:entre-deux';
    }
    const carte = r.findAll((n) => n.props.choix?.cibles && typeof n.props.onFermer === 'function')[0];
    if (!carte) return pris.pop() ?? 'rien';
    const mots = carte.props.choix.cibles.map((x: { cle: string }) => x.cle).join('+');
    act(() => carte.props.onFermer());
    return mots;
  };
  return { poche, toucher };
}

const CAS = [0.04, 0.1, 0.3].flatMap((retrait) => [1, 2.5].flatMap((zoom) => [0, 0.5].flatMap((rot) => [false, true].map((elec) => [retrait, zoom, rot, elec] as const))));

it.each(CAS)('ruban à %s m du mur, zoom %s, tourné de %s, électricité %s', (retrait, zoom, rot, elec) => {
  poser(retrait);
  const { poche, toucher } = monter({ zoom, rot }, elec);
  const surLeMur: Record<string, number> = {};
  const fautes: string[] = [];
  let murs = 0;
  let pieces = 0;
  for (let x = 4; x < ECRAN.width; x += 11) for (let y = 4; y < ECRAN.height; y += 11) {
    const p = { x: x + ((y * 7) % 5), y };
    const d = ecartALaSurface(p, poche);
    if (d > 0) continue;
    const q = toucher(p);
    if (q.startsWith('baie:')) continue;
    murs++;
    surLeMur[q.split(':')[0]] = (surLeMur[q.split(':')[0]] ?? 0) + 1;
    if (!q.includes('mur:')) fautes.push(`${p.x},${p.y} ${q}`);
  }
  expect(murs).toBeGreaterThan(20);
  expect({ surLeMur, fautes }).toEqual({ surLeMur: { mur: murs }, fautes: [] });
  // Le ruban, lui, se prend toujours sur son trait.
  const versEcran = (() => {
    const m = arbre!.root.findAll((n) => typeof n.props.mapping?.toPx === 'function' && n.props.wall && n.props.sansCorps)[0];
    const t = m.findAll((n) => n.props.points !== undefined || n.props.x1 !== undefined)[0];
    return (q: Pt) => aLEcran(t, m.props.mapping.toPx(q));
  })();
  for (const cl of st().ceiling) {
    const tour = [...cl.trace!, cl.trace![0]];
    for (let i = 1; i < tour.length; i++) {
      const [a, b] = [tour[i - 1], tour[i]];
      if (Math.hypot(b.x - a.x, b.z - a.z) < 0.6) continue;
      for (const k of [0.35, 0.5, 0.65]) {
        const p = versEcran({ x: a.x + (b.x - a.x) * k, z: a.z + (b.z - a.z) * k });
        if (p.x < 4 || p.y < 4 || p.x > ECRAN.width - 4 || p.y > ECRAN.height - 4) continue;
        pieces++;
        const q = toucher(p);
        if (!q.includes(`plafond:${cl.id}`) && !/^(baie|nom|cote)/.test(q)) fautes.push(`ruban ${cl.id} ${p.x.toFixed(0)},${p.y.toFixed(0)} ${q}, mur à ${ecartALaSurface(p, poche).toFixed(1)}`);
      }
    }
  }
  expect(pieces).toBeGreaterThan(5);
  expect(fautes).toEqual([]);
});
