/**
 * CHAQUE APPUI CHOISIT CE QU'ON VOIT SOUS LE DOIGT, partout sur le plan.
 *
 * `viserjuste` vise des choses une par une, dans des pièces nues. Ici, deux
 * logements entiers et meublés — l'appartement d'exemple, et un relevé bruité
 * passé par la fusion de l'app — où l'on pose le doigt partout, à la règle de
 * l'iPhone. Le juge ne lit que le DESSIN : ce qui est peint sous le doigt, et à
 * combien de points est ce qui ne l'est pas.
 *
 *  - posé sur un dessin, le doigt le choisit, ou la carte « lequel ? » le nomme ;
 *  - posé à côté, c'est le sol, ou la chose la plus proche ; jamais une autre.
 */
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(async () => undefined),
  removeItem: jest.fn(async () => undefined),
}));

import { appendFileSync } from 'node:fs';
import React from 'react';
import { View } from 'react-native';
import type { ObjectData } from 'react-native-room-scan';
import { Path, Rect } from 'react-native-svg';
import TestRenderer, { act, type ReactTestInstance } from 'react-test-renderer';
import { rayonDuPointLumineux } from '../src/components/CeilingLayer';
import { FloorplanEditor } from '../src/components/FloorplanEditor';
import { appartementExemple } from '../src/data/exemple';
import { catalogItem } from '../src/geometry/catalogue';
import type { Pt } from '../src/geometry/floorplan';
import { ecartALaSurface, ecartAuTrait } from '../src/geometry/viserJuste';
import { useScanStore } from '../src/store/scanStore';
import { useUsage } from '../src/store/usage';
import { geste, lignesALEcran, traceSousLeDoigt } from '../tools/epreuves/doigtDansLaToile';
import { aLEcran, encreDe } from '../tools/epreuves/feuille';
import { logement } from '../tools/epreuves/logements';
import { hasard } from '../tools/epreuves/scenesDuScan';

type P = { x: number; y: number };
const ECRAN = { width: 390, height: 700 };
const st = () => useScanStore.getState();

/** Un article du catalogue, posé au sol ou sur un plateau. */
function article(id: string, modele: string, x: number, z: number, cap = 0, sur = 0): ObjectData {
  const m = catalogItem(modele)!;
  const sol = Math.min(...st().walls.map((w) => w.yCenter - w.height / 2));
  const [c, s] = [Math.cos(cap), Math.sin(cap)];
  return { id, category: m.category, modele, width: m.w, depth: m.d, height: m.h, transform: [c, 0, s, 0, 0, 1, 0, 0, -s, 0, c, 0, x, sol + sur + m.h / 2, z, 1] } as ObjectData;
}
const LOGEMENTS = {
  /** Le témoin, et trois petits objets posés : une lampe sur un chevet, un vase sur la table, un portable sur le bureau. */
  exemple: () => {
    st().reset();
    useScanStore.setState(appartementExemple() as never);
    const sur = (id: string) => st().objects.find((o) => o.id === id)!.transform;
    const ids = st().objects.map((o) => [o.id, o.modele ?? '', o.category]);
    const de = (motif: RegExp) => ids.find(([, m]) => motif.test(m))![0];
    const poser = (id: string, modele: string, chez: RegExp, dx: number, dz: number, h: number) => {
      const t = sur(de(chez));
      return article(id, modele, t[12] + dx, t[14] + dz, 0, h);
    };
    useScanStore.setState({ objects: [...st().objects, poser('lampe-posee', 'lampeChevet', /^chevet/, 0, 0, 0.55), poser('vase-pose', 'vaseFleurs', /^table(Repas|Ronde|Extensible)/, 0.45, 0.15, 0.75), poser('portable', 'ordinateur', /^bureau/, 0, 0.3, 0.75)] });
  },
  /** Cinq pièces relevées face par face, à un centimètre et demi près, et passées par la fusion de l'app. */
  releve: () => {
    st().reset();
    useScanStore.setState({ walls: [], openings: [], objects: [], rooms: [], fixtures: [], ceiling: [], saves: [], niveauCourant: 0 } as never);
    const l = logement(hasard(905), 'gaineFacade', { bruit: 0.015 });
    st().finalize({ modelPath: '', passages: 1, objects: [], surfaces: l.surfaces } as never);
    const [[x0, z0]] = l.pieces[0];
    const milieu = (k: number): Pt => ({ x: l.pieces[k].reduce((t, p) => t + p[0], 0) / l.pieces[k].length, z: l.pieces[k].reduce((t, p) => t + p[1], 0) / l.pieces[k].length });
    const loin = l.pieces.map((_, k) => milieu(k));
    useScanStore.setState({
      objects: [
        article('canape', 'canape3', x0 + 1.4, z0 + 2.3, 0.03), article('basse', 'tableBasse', x0 + 1.4, z0 + 1.3, 0.05), article('livres', 'livresPoses', x0 + 1.5, z0 + 1.3, 0.4, 0.45),
        article('lit', 'lit140', loin[3].x, loin[3].z, 0.02), article('chevet', 'chevet', loin[3].x - 1, loin[3].z - 0.7), article('lampe', 'lampeChevet', loin[3].x - 1, loin[3].z - 0.7, 0, 0.55),
      ],
      ceiling: [0, 1, 2].map((i) => ({ id: `spot${i}`, kind: 'spot', roomId: st().rooms[0]?.id, at: { x: x0 + 1 + i * 0.5, z: z0 + 0.6 }, commands: [] })) as never,
      fixtures: st().walls.filter((w) => Math.hypot(w.b.x - w.a.x, w.b.z - w.a.z) > 2).slice(0, 5).map((w, i) => ({ id: `prise${i}`, kind: 'prise', wallId: w.id, along: 0.5 + 0.2 * i, height: 0.3, side: i % 2 ? -1 : 1 })) as never,
    });
  },
};

let arbre: TestRenderer.ReactTestRenderer | null = null;
afterEach(() => {
  act(() => arbre?.unmount());
  arbre = null;
  act(() => useUsage.setState({ modeElec: false }));
});

/** Ce qu'on voit, en points d'écran. `ecart` : nul sur le dessin. */
interface Chose { cle: string; ecart: (p: P) => number; dedans?: (p: P) => boolean }

function monter(vue: { zoom: number; rot: number; ox?: number; oy?: number }, editable: boolean, elec: boolean) {
  const pris: string[] = [];
  let retour = false;
  const note = (quoi: string) => (id: string | null) => void (id && pris.push(`${quoi}:${id}`));
  act(() => useUsage.setState({ modeElec: elec }));
  act(() => {
    arbre?.unmount();
    arbre = TestRenderer.create(
      <FloorplanEditor showMeasures editable={editable} toucherOuvre={!editable} selectedWallId={null} vueInitiale={{ ox: 0, oy: 0, ...vue } as never}
        onSelectWall={note('mur')} onPierChange={(x) => { if (x) retour = true; }} onSelectOpening={note('baie')} onSelectObject={note('meuble')} onSelectRoom={note('sol')} onEditRoomName={note('nom')}
        ceiling={st().ceiling} showCeiling={elec} showFixtures={elec} onSelectCeiling={!elec || editable ? note('plafond') : undefined} onSelectFixture={(id: string) => void pris.push(`appareil:${id}`)} />,
    );
  });
  const r = arbre!.root;
  const hote = r.findAllByType(View).find((n) => typeof n.props.onLayout === 'function' && typeof n.props.onMoveShouldSetResponder === 'function')!;
  act(() => hote.props.onLayout({ nativeEvent: { layout: { x: 0, y: 0, ...ECRAN } } }));

  const choses: Chose[] = [];
  const parTest = (prefixe: string) => r.findAll((n) => typeof n.type !== 'string' && String(n.props.testID ?? '').startsWith(prefixe), { deep: false });
  const ajouter = (cle: string, l: P[][], trait = 0) => choses.push({ cle, ecart: (p) => Math.max(0, (trait ? Math.min(...l.map((x) => ecartAuTrait(p, x))) : ecartALaSurface(p, l)) - trait) });
  const formes = (n: ReactTestInstance) => n.findAll((x) => x.type === (Rect as unknown) || x.type === (Path as unknown));
  const poche = r.findAll((n) => n.props.testID === 'poche-des-murs' && typeof n.type !== 'string')[0];
  const formesDuPoche = formes(poche);
  ajouter('mur', formesDuPoche.flatMap(lignesALEcran));
  for (const n of parTest('trouee-')) ajouter(`baie:${n.props.testID.slice(7)}`, lignesALEcran(n));
  for (const q of ['volet-', 'coulisse-']) for (const n of parTest(q)) ajouter(`baie:${n.props.testID.slice(q.length)}`, lignesALEcran(n), 1);
  for (const n of parTest('doigt-arc-')) {
    const l = lignesALEcran(n);
    choses.push({ cle: `baie:${n.props.testID.slice(10)}`, ecart: (p) => Math.max(0, Math.min(...l.map((x) => ecartAuTrait(p, x))) - 1), dedans: (p) => ecartALaSurface(p, l) === 0 });
  }
  for (const n of parTest('meuble-')) ajouter(`meuble:${n.props.testID.slice(7)}`, lignesALEcran(formes(n)[0]));
  const cerclees = (n: ReactTestInstance) => n.findAll((x) => x.props.corps !== undefined && x.props.cx !== undefined, { deep: false });
  const rond = (cle: string, n: ReactTestInstance) => {
    const c = n.findAll((x) => x.props.cx !== undefined && x.props.r !== undefined && x.props.fill === 'transparent')[0];
    const l = lignesALEcran(c)[0];
    const m = { x: l.reduce((t, q) => t + q.x, 0) / l.length, y: l.reduce((t, q) => t + q.y, 0) / l.length };
    const k = (Math.hypot(l[0].x - m.x, l[0].y - m.y) / c.props.r) * n.props.corps;
    choses.push({ cle, ecart: (p) => Math.max(0, Math.hypot(p.x - m.x, p.y - m.y) - k) });
  };
  for (const n of parTest('lampe-')) {
    const [c] = cerclees(n);
    const barre = n.findAll((x) => x.type === (Rect as unknown)).slice(-1);
    if (c) rond(`plafond:${n.props.testID.slice(6)}`, c);
    else if (barre.length) ajouter(`plafond:${n.props.testID.slice(6)}`, lignesALEcran(barre[0]));
    else for (const t of n.findAll((x) => x.props.large !== undefined, { deep: false })) ajouter(`plafond:${n.props.testID.slice(6)}`, lignesALEcran(formes(t).slice(-1)[0]), 1);
  }
  const [mapping] = r.findAll((n) => typeof n.props.mapping?.toPx === 'function' && n.props.wall && n.props.sansCorps).map((n) => n);
  const plafond = (cl: (ReturnType<typeof st>['ceiling'])[number]) => {
    const t = mapping.findAll((n) => n.props.points !== undefined || n.props.x1 !== undefined)[0];
    const [m, u] = [cl.at, { x: cl.at.x + 1, z: cl.at.z }].map((q) => aLEcran(t, mapping.props.mapping.toPx(q)));
    const e = encreDe(t);
    const k = rayonDuPointLumineux(Math.hypot(u.x - m.x, u.y - m.y) / e) * e;
    choses.push({ cle: `plafond:${cl.id}`, ecart: (p) => Math.max(0, Math.hypot(p.x - m.x, p.y - m.y) - k) });
  };
  // Les points du plafond, dans leur plan à eux : un rond de la taille de leur symbole.
  if (elec) for (const cl of st().ceiling) if (!cl.trace) plafond(cl);
  // Un appareil ou un chiffre dit lui-même qui il est : on appuie dessus une fois.
  const dit = (f: () => void) => { pris.length = 0; act(f); return pris.pop() ?? 'muet'; };
  const ACTES = (n: ReactTestInstance) => typeof n.props.onPress === 'function';
  for (const n of r.findAll((x) => typeof x.type !== 'string' && ACTES(x) && cerclees(x).length === 1 && cerclees(x)[0] !== x && !parTest('lampe-').some((l) => l.findAll((y) => y === x).length), { deep: false }))
    if (elec && n.props.accessibilityLabel) rond(dit(() => n.props.onPress()), cerclees(n)[0]);
  for (const n of parTest('doigt-nom-')) ajouter(`nom:${n.props.testID.slice(10)}`, formes(n).flatMap(lignesALEcran));
  for (const n of r.findAll((x) => /^Mur de /.test(String(x.props.accessibilityLabel ?? '')) && x.props.ancre !== undefined, { deep: false }))
    if (n.props.accessible) ajouter(`cote:${dit(() => n.props.onPress()).slice(4)}`, formes(n).flatMap(lignesALEcran));

  const fond = () => r.findAll((n) => n.type === (Rect as unknown) && n.props.width === ECRAN.width && n.props.height === ECRAN.height && typeof n.props.onPress === 'function')[0];
  const poser = (p: P): string => {
    const h = r.findAll((n) => typeof n.props.onTouchStart === 'function' && typeof n.props.onMoveShouldSetResponder === 'function')[0];
    act(() => h.props.onTouchStart({ nativeEvent: { pageX: p.x, pageY: p.y, locationX: p.x, locationY: p.y, touches: [1] } }));
    pris.length = 0;
    act(() => geste(r, p)?.());
    if (retour) {
      // Le bout de mur entre deux baies : on le lâche avant l'appui suivant.
      act(() => fond().props.onPress());
      retour = false;
      return 'mur';
    }
    const carte = r.findAll((n) => n.props.choix?.cibles && typeof n.props.onFermer === 'function')[0];
    if (carte) {
      const mots = carte.props.choix.cibles.map((x: { cle: string }) => x.cle).join('+');
      act(() => carte.props.onFermer());
      return `carte ${mots}`;
    }
    return pris.pop() ?? 'rien';
  };
  return { choses, poser };
}

/** Ce que ce doigt devait choisir, dit d'une faute ; `null` si tout va bien. */
function juger(p: P, q: string, choses: Chose[], editable: boolean, elec: boolean): string | null {
  const vues = new Map<string, number>();
  for (const x of choses) vues.set(x.cle, Math.min(vues.get(x.cle) ?? Infinity, x.ecart(p)));
  const dessous = [...vues].filter(([, e]) => e === 0).map(([c]) => c);
  const reponses = q.startsWith('carte ') ? q.slice(6).split('+') : [q];
  const est = (cle: string, rep: string) => cle === rep || (cle === 'mur' && rep.startsWith('mur:')) || (cle.startsWith('cote:') && rep === `mur:${cle.slice(5)}`) || (cle.startsWith('nom:') && rep === `sol:${cle.slice(4)}`);
  const sien = Math.min(...[...vues].filter(([c]) => reponses.some((x) => est(c, x))).map(([, e]) => e));
  // En lecture, un mur ne se choisit pas, et un point du plafond non plus sur le plan électrique.
  const sourd = (c: string) => !editable && (c === 'mur' || (elec && c.startsWith('plafond:')));
  const prises = dessous.filter((c) => !sourd(c));
  if (dessous.length > prises.length && !prises.length && q === 'rien') return null;
  if (elec && !editable && q === 'rien' && dessous.some((c) => c.startsWith('plafond:'))) return null;
  // Ce qui est fixé au mur garde ses huit points de marge sur lui.
  if (sien <= 8.7 && reponses.every((x) => /^(appareil|plafond):/.test(x)) && prises.every((c) => c === 'mur')) return null;
  if (reponses.some((x) => prises.some((c) => est(c, x)))) {
    // Un petit objet est peint sur son meuble : il doit être de la réponse.
    const petit = ['meuble:lampe-posee', 'meuble:vase-pose', 'meuble:portable', 'meuble:livres', 'meuble:lampe'].find((c) => dessous.includes(c));
    const devant = dessous.some((c) => /^(plafond|appareil|nom|cote|baie|mur)/.test(c));
    return petit && !devant && !reponses.includes(petit) ? `${petit} vu, ${q}` : null;
  }
  // À un point du bord, l'œil ne départage pas deux dessins qui se touchent.
  if (prises.length && sien > 1) return `${prises.join(',')} vu, ${q} à ${sien.toFixed(1)}`;
  if (prises.length || q === 'rien' || q.startsWith('sol:')) return null;
  // L'arc d'une porte répond partout où son vantail balaie.
  if (choses.some((x) => x.cle === q && x.dedans?.(p))) return null;
  // Une cote ne répond qu'à douze points : plus loin, elle ne retient personne.
  const [autre, pres] = [...vues].filter(([c, e]) => !sourd(c) && !(c.startsWith('cote:') && e > 12)).reduce((m, x) => (x[1] < m[1] ? x : m), ['', Infinity] as [string, number]);
  // En lecture, une porte ne cède pas au chiffre à côté d'elle, tant que le doigt la frôle.
  if (!editable && autre.startsWith('cote:') && sien <= 8.7) return null;
  // Un grand dessin hors de sa marge de huit points n'a pas à répondre ; un symbole, si, jusqu'à dix-huit.
  if (pres > 7.9 && /^(cote|meuble|mur)/.test(autre) && sien <= 18) return null;
  if (sien > 23) return `rien dessous, ${q} à ${sien.toFixed(0)}`;
  return sien > pres + 2.5 ? `${q} à ${sien.toFixed(1)}, ${autre} à ${pres.toFixed(1)}` : null;
}

const qui = (p: P) => {
  const out: string[] = [];
  for (let n = traceSousLeDoigt(arbre!.root, p); n && out.length < 4; n = n.parent) {
    const m = [n.props.testID, n.props.accessibilityLabel, (n as unknown as { _fiber: { key: unknown } })._fiber.key, typeof n.props.onPress === 'function' ? 'PRESS' : ''].filter(Boolean).join('/');
    if (m) out.push(m);
  }
  return `   <${out.join(' < ')}>`;
};
const VUES: [string, { zoom: number; rot: number }][] = [['droit', { zoom: 1, rot: 0 }], ['tourné', { zoom: 1, rot: 0.5 }], ['droit ×4', { zoom: 4, rot: 0 }], ['tourné ×4', { zoom: 4, rot: 0.5 }]];
/** Une grille lâche à chaque vérification ; `APPUIS_PAS=14` pose vingt mille doigts, neuf minutes, et `APPUIS_LOG=fichier` écrit chaque faute. */
const FIN = !!process.env.APPUIS_PAS;
const PAS = Number(process.env.APPUIS_PAS ?? 29);
const CAS = (Object.keys(LOGEMENTS) as (keyof typeof LOGEMENTS)[]).flatMap((l) => VUES.flatMap(([v, vue]) => [false, true].flatMap((e) => [false, true].map((elec) => [l, v, e ? 'Édition' : 'lecture', elec ? 'électricité' : 'déco', vue] as const))));

it.each(CAS)('%s, %s, %s, %s : partout, ce qu’on voit', (l, v, mode, metier, vue) => {
  act(() => LOGEMENTS[l]());
  const fautes: string[] = [];
  const vus = new Map<string, number>();
  const k = vue.zoom > 1 ? [-1, 0, 1] : [0];
  for (const i of k) for (const j of k) {
    if (!FIN && i !== -j) continue;
    const { choses, poser } = monter({ ...vue, ox: i * 380, oy: j * 400 }, mode === 'Édition', metier === 'électricité');
    for (let x = 6; x < ECRAN.width; x += vue.zoom > 1 ? (FIN ? 2.4 : 1.7) * PAS : PAS) for (let y = 6; y < ECRAN.height; y += vue.zoom > 1 ? (FIN ? 2.4 : 1.7) * PAS : PAS) {
      const p = { x: x + ((y * 7) % 5), y };
      if (!choses.some((c) => c.ecart(p) < 30)) continue;
      const q = poser(p);
      const f = juger(p, q, choses, mode === 'Édition', metier === 'électricité');
      for (const c of choses) if (c.ecart(p) === 0) vus.set(c.cle.split(':')[0], (vus.get(c.cle.split(':')[0]) ?? 0) + 1);
      if (f) fautes.push(`[${i},${j}] ${p.x.toFixed(0)},${p.y.toFixed(0)} ${f}${process.env.APPUIS_LOG ? qui(p) : ''}`);
    }
  }
  if (process.env.APPUIS_LOG) appendFileSync(process.env.APPUIS_LOG, `\n## ${l} ${v} ${mode} ${metier} — ${JSON.stringify([...vus])} — ${fautes.length} fautes\n${fautes.join('\n')}\n`);
  expect(fautes).toEqual([]);
});
