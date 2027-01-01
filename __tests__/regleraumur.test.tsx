/**
 * RÉGLER AU MUR — les pouces d'une télé, la taille d'un cadre ou d'un miroir, un mur de
 * cadres composé. Tout le catalogue qui tient au mur, chaque choix, sur chaque sorte de
 * mur : le choix se voit et tient dans la place, ou l'écran dit pourquoi il ne peut pas.
 */
jest.mock('react-native-room-scan', () => ({
  scanEvents: { addListener: () => ({ remove() {} }) }, RoomScan: {}, RoomScanVisite: null, saitTenir: () => true,
  tenirUnObjet: jest.fn(), bougerUnObjet: jest.fn(), lacherUnObjet: jest.fn(), estomperDesObjets: jest.fn(),
}));
jest.mock('@react-native-async-storage/async-storage', () => ({ getItem: jest.fn(async () => null), setItem: jest.fn(async () => {}), removeItem: jest.fn(async () => {}) }));
import React from 'react';
import type { ObjectData } from 'react-native-room-scan';
import renderer, { act, type ReactTestRenderer } from 'react-test-renderer';
import { PoserAuMur, type AppuiSurLeMur } from '../src/components/mur/PoserAuMur';
import { objetNeuf, rayonsDuMur, vaDevantLaFenetre } from '../src/components/mur/articles';
import { ReglagesMeuble } from '../src/components/ReglagesMeuble';
import { Text } from '../src/components/Texte';
import { catalogItem, type CatalogItem } from '../src/geometry/catalogue';
import { ARTICLE, DISPOSITIONS, disposer, ensembleDe, NOMBRE } from '../src/geometry/ensembleDeCadres';
import type { WallSeg } from '../src/geometry/floorplan';
import { cameraOrbite } from '../src/geometry/maquette3d';
import { faceDePose, obstaclesPour, poseSurLeMur, premierePlace, reperesDuMur, tientLa, type FaceDePose } from '../src/geometry/poserAuMur';
import { reglagesDuMeuble, type Reglage } from '../src/geometry/reglagesDuMeuble';
import { vueDuMur } from '../src/geometry/vueDuMur';
import { useScanStore } from '../src/store/scanStore';

const st = () => useScanStore.getState();
const mur = (id: string, ax: number, az: number, bx: number, bz: number, height = 2.5, type: WallSeg['type'] = 'wall', yCenter = height / 2): WallSeg =>
  ({ id, type, a: { x: ax, z: az }, b: { x: bx, z: bz }, height, yCenter }) as WallSeg;
const salle = (L: number, h = 2.5, coupe = 0) => [
  ...(coupe ? [mur('n', 0, 0, coupe, 0, h), mur('n2', coupe, 0, L, 0, h)] : [mur('n', 0, 0, L, 0, h)]),
  mur('e', L, 0, L, 4, h), mur('s', L, 4, 0, 4, h), mur('o', 0, 4, 0, 0, h),
];
const fenetre = (x: number, l: number) => mur('f', x, 0, x + l, 0, 1.2, 'window', 1.55);
const LIEUX: Record<string, { murs: WallSeg[]; baies?: WallSeg[]; voisin?: number }> = {
  'mur de 5 m': { murs: salle(5) },
  'mur de 1,30 m': { murs: salle(1.3) },
  'mur en deux morceaux, fenêtre': { murs: salle(4, 2.5, 2.4), baies: [fenetre(0.3, 1.2)] },
  'plafond à 2,05 m, voisin': { murs: salle(3, 2.05), voisin: 2.4 },
};
const layout = { w: 375, h: 667 };
let r: ReactTestRenderer | null = null;
let face: FaceDePose;

const ouvrir = (objet?: string) => {
  const V = vueDuMur(face, layout, { haut: 88, bas: 260 });
  const orbite = cameraOrbite(V.vue, V.cadre.centre, V.cadre.rayon, layout, 2.5);
  act(() => {
    r = renderer.create(
      <PoserAuMur
        vue={{ cle: 'c', orbite, layout, scene: { meubles: [], appareils: [], rooms: [] } as never, posee: true, decaler: jest.fn(), rendre: jest.fn() }}
        ouvert={{ mur: 'n', vers: { x: face.len / 2, z: 2 }, piece: 'r', cadre: V.cadre, entier: true, pied: V.pied, pres: false, enFace: [], objet }}
        relais={{ current: null } as React.MutableRefObject<AppuiSurLeMur | null>}
        onHors={jest.fn()}
        onFinir={jest.fn()}
        onCadrer={jest.fn()}
      />,
    );
  });
};
const fermer = () => { act(() => r?.unmount()); r = null; };
const dansLeLieu = (nom: string) => {
  const l = LIEUX[nom];
  st().reset();
  useScanStore.setState({ screen: 'result', walls: l.murs, openings: l.baies ?? [], objects: [], rooms: [{ id: 'r', name: 'Salon', wallIds: l.murs.map((w) => w.id), floor: null }] as never });
  face = faceDePose(l.murs, 'n', { x: l.murs[0].b.x / 2, z: 2 })!;
  if (l.voisin) {
    const i = catalogItem('meubleHaut80') ?? catalogItem('etagereFlottante')!;
    useScanStore.setState({ objects: [{ ...objetNeuf(i, 'r', face, { x: l.voisin, y: 1.3, w: 0.6, h: 0.5, d: 0.3 }, 0), id: 'voisin' }] });
  }
};
const autour = (modele: string | undefined, sauf: string[]) => {
  const rep = reperesDuMur(face, st().walls, st().openings, st().objects.filter((o) => !sauf.includes(o.id)), () => '', 0);
  return vaDevantLaFenetre(modele) ? rep.map((x) => (x.genre === 'fenetre' ? { ...x, z1: 0 } : x)) : rep;
};
const tient = (o: ObjectData, siens: string[]) => tientLa(face, poseSurLeMur(face, o, 0), obstaclesPour(autour(o.modele, siens), o.depth));
const appuyer = (nom: string | RegExp) => {
  const b = r!.root.findAll((n) => typeof n.props.onPress === 'function' && typeof n.props.accessibilityLabel === 'string' && (typeof nom === 'string' ? n.props.accessibilityLabel === nom : nom.test(n.props.accessibilityLabel)))[0];
  if (!b) throw new Error(`Pas de bouton ${nom}`);
  act(() => b.props.onPress());
};
const ecrits = () => r!.root.findAllByType(Text).map((t) => [t.props.children].flat(5).join('')).join(' | ');
const regler = (cle: string, v: string | number) => act(() => r!.root.findByType(ReglagesMeuble).props.onRegler(cle, v));
/** Un article du tiroir : la liste ne monte que ses premières rangées, on touche la sienne par son nom. */
const prendre = (cle: string) => act(() => r!.root.findAll((n) => typeof n.props.onChoisir === 'function')[0].props.onChoisir(catalogItem(cle)));
const DIT = /Place libre|Trop haut|Pas la place|Décalé de|au plus ici/;
/** Ce qu'on peut demander à un réglage : chaque choix, ou les deux bouts et un cran de plus. */
const valeurs = (x: Reglage): (string | number)[] => (x.sorte === 'choix' ? x.choix.map((c) => c.valeur) : [...new Set([x.min, x.max, Math.min(x.max, x.valeur + x.pas)])]);

beforeEach(() => jest.useFakeTimers());
afterEach(() => { fermer(); jest.useRealTimers(); });

const ARTICLES: CatalogItem[] = rayonsDuMur().flatMap((x) => x.articles);

it('un article neuf montre sa taille déjà cochée : celle où il arrive est dans sa liste', () => {
  dansLeLieu('mur de 5 m');
  const muets = ARTICLES.flatMap((i) => reglagesDuMeuble(objetNeuf(i, 'r', face, { x: 2.5, y: i.base ?? 1, w: i.w, h: i.h, d: i.d }, 0))
    .filter((x) => x.cle === 'Taille' && x.valeur === null).map((x) => `${i.key} ${x.cle}`));
  expect(muets).toEqual([]);
});

describe.each(Object.keys(LIEUX))('%s', (lieu) => {
  it('chaque choix de chaque article agit et tient, ou dit pourquoi', () => {
    const vus = { articles: 0, choix: 0, refuses: 0 };
    for (const item of ARTICLES) {
      dansLeLieu(lieu);
      const p = premierePlace(face, { w: item.w, h: item.h, d: item.d }, { x: face.len / 2, y: item.base ?? 0 }, autour(item.key, []));
      if (!p.pose) continue;
      const o = objetNeuf(item, 'r', face, p.pose, 0);
      useScanStore.setState({ objects: [...st().objects, o] });
      const regles = reglagesDuMeuble(o);
      if (regles.length === 0) continue;
      vus.articles++;
      const depart = st().objects;
      ouvrir(o.id);
      appuyer('Régler');
      for (const x of regles) {
        for (const v of valeurs(x)) {
          if (v === x.valeur) continue;
          vus.choix++;
          regler(x.cle, v);
          const neuf = st().objects.find((y) => y.id === o.id)!;
          const fiche = [item.key, x.cle, v];
          expect([...fiche, neuf === o ? DIT.test(ecrits()) : true]).toEqual([...fiche, true]);
          if (neuf === o) { vus.refuses++; continue; }
          expect([...fiche, tient(neuf, [o.id])]).toEqual([...fiche, true]);
          const pris = reglagesDuMeuble(neuf).find((y) => y.cle === x.cle)?.valeur;
          expect([...fiche, typeof v === 'number' ? Math.abs(Number(pris) - v) < 0.06 : pris === v]).toEqual([...fiche, true]);
          // Un seul « Annuler » le rend tel qu'il était.
          appuyer('Annuler');
          expect(st().objects).toEqual(depart);
        }
      }
      fermer();
    }
    expect(vus.articles).toBeGreaterThan(15);
    expect(vus.choix).toBeGreaterThan(100);
    if (process.env.TABLEAU) console.info(lieu, JSON.stringify(vus));
  });

  it('un mur de cadres : chaque disposition, chaque nombre, chaque format tient, ou dit la place', () => {
    dansLeLieu(lieu);
    ouvrir();
    prendre(ARTICLE);
    const siens = () => st().objects.filter((o) => ensembleDe(o));
    if (siens().length === 0) { expect(ecrits()).toMatch(DIT); return; }
    const juge = (quoi: unknown[]) => {
      const l = siens();
      for (const o of l) expect([...quoi, tient(o, l.map((x) => x.id))]).toEqual([...quoi, true]);
      const p = l.map((o) => poseSurLeMur(face, o, 0));
      p.forEach((a, i) => p.slice(i + 1).forEach((b) => expect([...quoi, Math.abs(a.x - b.x) >= (a.w + b.w) / 2 + 0.019 || Math.max(a.y, b.y) - Math.min(a.y + a.h, b.y + b.h) >= 0.019]).toEqual([...quoi, true])));
    };
    juge(['départ']);
    for (const d of DISPOSITIONS) {
      for (const [cle, l] of [['Nombre', [NOMBRE.min, 4, 6, NOMBRE.max]], ['Format', ['20 × 30', '50 × 70']], ['Ecart', [2, 20]], ['Images', []]] as [string, (string | number)[]][]) {
        regler('Disposition', d.valeur);
        for (const v of l) {
          const avant = siens();
          regler(cle, v);
          if (siens().every((o, i) => o === avant[i])) expect(ecrits()).toMatch(DIT);
          juge([d.valeur, cle, v]);
        }
      }
    }
  });
});

it('la télé choisie en pouces garde le centre de son écran ; les distances se lisent pendant qu’on règle', () => {
  dansLeLieu('mur de 5 m');
  const o = objetNeuf(catalogItem('tv')!, 'r', face, { x: 2.5, y: 1, w: 1.23, h: 0.71, d: 0.08 }, 0);
  useScanStore.setState({ objects: [o] });
  ouvrir(o.id);
  appuyer('Régler');
  const milieu = () => { const p = poseSurLeMur(face, st().objects[0], 0); return p.y + p.h / 2; };
  const avant = milieu();
  appuyer(/Diagonale, 75/);
  expect(st().objects[0].width).toBeGreaterThan(1.6);
  expect(milieu()).toBeCloseTo(avant, 2);
  expect(r!.root.findAll((n) => n.props.testID === 'distance-sol').length).toBeGreaterThan(0);
  expect(r!.root.findAll((n) => n.props.testID === 'distance-gauche').length).toBeGreaterThan(0);
});

it('verrouillé, rien ne change, et l’écran le dit ; une place trop courte dit ce qui manque', () => {
  for (const verrou of [true, false]) {
    dansLeLieu('mur de 1,30 m');
    const o = objetNeuf(catalogItem('tv')!, 'r', face, { x: 0.65, y: 1, w: 1.23, h: 0.71, d: 0.08 }, 0);
    useScanStore.setState({ objects: [o] });
    if (verrou) act(() => st().verrouillerMeuble(o.id, true));
    const avant = st().objects;
    ouvrir(o.id);
    appuyer('Régler');
    appuyer(/Diagonale, 75/);
    expect(st().objects).toEqual(avant);
    expect(ecrits()).toMatch(verrou ? /verrouillé/ : /Place libre : 1,30 m\. Il en faut 1,67 m\./);
    fermer();
  }
});

describe('un mur de cadres vit comme un seul objet', () => {
  const siens = () => st().objects.filter((o) => ensembleDe(o));
  beforeEach(() => {
    dansLeLieu('mur de 5 m');
    ouvrir();
    prendre(ARTICLE);
  });
  it('posé, doublé, retiré, séparé : un « Annuler » à chaque fois', () => {
    expect(siens()).toHaveLength(5);
    appuyer('Fermer');
    appuyer('Dupliquer');
    expect(siens()).toHaveLength(10);
    expect(new Set(siens().map(ensembleDe)).size).toBe(2);
    expect(new Set(siens().map((o) => o.id)).size).toBe(10);
    appuyer('Retirer');
    expect(siens()).toHaveLength(5);
    appuyer('Annuler');
    expect(siens()).toHaveLength(10);
    appuyer('Annuler');
    appuyer('Annuler');
    expect(st().objects).toHaveLength(0);
  });
  it('séparé, chaque cadre a sa fiche ; remplacé, les cinq partent', () => {
    const avant = siens().map((o) => o.transform.join());
    const b = r!.root.findAll((n) => typeof n.props.onPress === 'function' && n.findAllByType(Text).some((t) => t.props.children === 'Séparer les cadres'))[0];
    act(() => b.props.onPress());
    expect(siens()).toHaveLength(0);
    expect(st().objects.map((o) => o.transform.join())).toEqual(avant);
    expect(ecrits()).toMatch(/Image/);
    appuyer('Annuler');
    expect(siens()).toHaveLength(5);
    appuyer('Fermer');
    appuyer('Remplacer');
    prendre('miroirRond');
    expect(st().objects.map((o) => o.modele)).toEqual(['miroirRond']);
    appuyer('Annuler');
    expect(siens()).toHaveLength(5);
  });
  it('un nombre changé garde les images déjà là ; une image pour tous se donne aussi aux neufs', () => {
    const images = () => siens().map((o) => o.attributes!.find((a) => a.startsWith('Sujet:')));
    const avant = images();
    regler('Nombre', 7);
    expect(images().slice(0, 5)).toEqual(avant);
    regler('Sujet', 'botanique');
    regler('Nombre', 9);
    expect(new Set(images())).toEqual(new Set(['Sujet:botanique']));
    regler('Sujet', 'melees');
    expect(new Set(images()).size).toBe(7);
    regler('Cadre', 'laiton');
    expect(siens().every((o) => o.attributes!.includes('Cadre:laiton'))).toBe(true);
  });
  it('un cadre copié ou éloigné depuis le plan : l’ensemble se retrouve, se règle, et rien ne se perd', () => {
    fermer();
    const [un, ...reste] = st().objects;
    const pousse = (o: ObjectData, dx: number) => ({ ...o, transform: o.transform.map((v, i) => (i === 12 ? v + dx : v)) }) as ObjectData;
    useScanStore.setState({ objects: [un, ...reste.slice(0, 3), pousse(reste[3], 1.1), { ...pousse(un, -1), id: 'copie' } as ObjectData] });
    const avant = st().objects;
    ouvrir(un.id);
    appuyer('Régler');
    regler('Disposition', 'grille');
    expect(siens()).toHaveLength(6);
    const p = siens().map((o) => poseSurLeMur(face, o, 0));
    p.forEach((a, i) => p.slice(i + 1).forEach((b) => expect(Math.abs(a.x - b.x) >= (a.w + b.w) / 2 || Math.max(a.y, b.y) >= Math.min(a.y + a.h, b.y + b.h)).toBe(true)));
    appuyer('Annuler');
    expect(st().objects).toEqual(avant);
  });
  it('fermé, rouvert : il se retrouve ; un cadre supprimé ailleurs, aussi', () => {
    fermer();
    useScanStore.setState({ objects: st().objects.slice(1) });
    ouvrir(st().objects[0].id);
    appuyer('Régler');
    expect(ecrits()).toMatch(/Mur de cadres/);
    regler('Nombre', 5);
    expect(siens()).toHaveLength(5);
  });
});

it('les cadres d’une composition ne se touchent jamais', () => {
  for (const d of DISPOSITIONS) for (let n = NOMBRE.min; n <= NOMBRE.max; n++) for (const ecart of [0.02, 0.2]) {
    const c = disposer({ disposition: d.valeur, nombre: n, ecart, w: 0.3, h: 0.4 });
    expect(c.cadres).toHaveLength(n);
    c.cadres.forEach((a, i) => c.cadres.slice(i + 1).forEach((b) => {
      const libre = Math.max(a.x0 - b.x0 - b.w, b.x0 - a.x0 - a.w, a.y0 - b.y0 - b.h, b.y0 - a.y0 - a.h);
      expect([d.valeur, n, libre >= ecart - 0.002]).toEqual([d.valeur, n, true]);
    }));
  }
});
