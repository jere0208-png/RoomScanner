/**
 * LA COTE DE CE QU'ON A CHOISI SE LIT — constats du banc navigateur, sur
 * l'appartement d'exemple.
 *
 *   — le mur nord choisi écrivait « 5,00 m » par-dessus « 4,93 m » : le mur
 *     repassait au-dessus du voile avec sa longueur d'axe, au milieu, sans
 *     connaître la cote au nu déjà posée ni sa place ;
 *   — un RETOUR choisi (le trumeau entre deux fenêtres) écrivait « 0,90 m »
 *     sur ce même « 4,93 m » ;
 *
 * Sa sœur, la cote d'un tronçon de refend : `troncondanssapiece.test.tsx`.
 */
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(async () => undefined),
  removeItem: jest.fn(async () => undefined),
}));

import React from 'react';
import { View } from 'react-native';
import { Polygon, Text as SvgText } from 'react-native-svg';
import TestRenderer, { act } from 'react-test-renderer';
import { FloorplanEditor, type VuePlan } from '../src/components/FloorplanEditor';
import { encombrement } from '../src/geometry/cotes';
import { roomParts } from '../src/geometry/floorplan';
import { murEntier, type MurEntier } from '../src/geometry/murEntier';
import { useScanStore } from '../src/store/scanStore';
import { aLEcran, encreDe } from '../tools/epreuves/feuille';

type Px = { x: number; y: number };
const st = () => useScanStore.getState();
const CADRE = { width: 366, height: 682 };
const DE_LOIN: VuePlan = { zoom: 1, ox: 0, oy: 0, rot: 0 };
/** De près, sur l'Entrée : la chaîne des tronçons remplace la cote globale. */
const DE_PRES: VuePlan = { zoom: 3.2, ox: -60, oy: -250, rot: 0 };

let arbre: TestRenderer.ReactTestRenderer | null = null;
afterEach(() => {
  act(() => arbre?.unmount());
  arbre = null;
});

const RIEN = () => {};
const MARGES = { haut: 48, bas: 170 };
const plan = (vue: VuePlan, choisi: string | null, partieDe: MurEntier | null = null) => (
  <FloorplanEditor
    showMeasures
    editable
    selectedWallId={choisi}
    partieDe={partieDe}
    onSelectWall={RIEN}
    vueInitiale={vue}
    marges={MARGES}
  />
);

function monter(vue: VuePlan) {
  act(() => arbre?.unmount());
  act(() => st().ouvrirExemple());
  act(() => {
    arbre = TestRenderer.create(plan(vue, null));
  });
  const t = arbre!;
  act(() =>
    t.root
      .findAllByType(View)
      .find((n) => typeof n.props.onLayout === 'function')!
      .props.onLayout({ nativeEvent: { layout: { x: 0, y: 0, ...CADRE } } }),
  );
  return t;
}

interface Cote extends Px {
  texte: string;
  angle: number;
  boite: { x: number; y: number; w: number; h: number };
}

/** Les cotes écrites : le chiffre, le centre de sa plaque, sa boîte à l'écran. */
function cotes(t: TestRenderer.ReactTestRenderer): Cote[] {
  return t.root
    .findAllByType(SvgText)
    .map((n) => ({ n, texte: String([n.props.children].flat().join('')) }))
    .filter(({ texte }) => /^\d+,\d\d( m)?$/.test(texte))
    .map(({ n, texte }) => {
      const [, angle] = /rotate\((-?[\d.e-]+)/.exec(String(n.props.transform)) ?? [null, '0'];
      const { x, y } = aLEcran(n, { x: Number(n.props.x), y: Number(n.props.y) - Number(n.props.fontSize) * 0.35 });
      const e = encombrement(texte, Number(n.props.fontSize) * encreDe(n), Number(angle));
      return { texte, angle: Number(angle), x, y, boite: { x: x - e.w / 2, y: y - e.h / 2, w: e.w, h: e.h } };
    });
}

/** Deux nombres DIFFÉRENTS l'un sur l'autre. Le même au même endroit se lit. */
function superposees(liste: Cote[]): string[] {
  const out: string[] = [];
  const nombre = (c: Cote) => c.texte.replace(' m', '');
  liste.forEach((p, i) =>
    liste.slice(i + 1).forEach((q) => {
      if (nombre(p) === nombre(q) && Math.hypot(p.x - q.x, p.y - q.y) < 2) return;
      const [a, b] = [p.boite, q.boite];
      const ox = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x);
      const oy = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y);
      // Un point de recouvrement est l'arrondi de la hauteur de ligne.
      if (ox > 1 && oy > 1) out.push(`${p.texte} / ${q.texte}`);
    }),
  );
  return out;
}

/** Choisit un mur, comme l'écran le fait : par la prop. */
const choisir = (t: TestRenderer.ReactTestRenderer, vue: VuePlan, id: string) =>
  act(() => t.update(plan(vue, id)));

describe('le mur choisi', () => {
  it('la sonde sait voir une superposition', () => {
    const c = (texte: string, x: number): Cote => ({
      texte, x, y: 100, angle: 0, boite: { x: x - 14, y: 93, w: 28, h: 14 },
    });
    expect(superposees([c('4,93 m', 100), c('5,00 m', 104)])).toHaveLength(1);
    expect(superposees([c('4,93 m', 100), c('4,93 m', 100)])).toHaveLength(0);
  });

  it('écrit la cote qu’il portait déjà, à sa place : jamais deux chiffres l’un sur l’autre', () => {
    const fautes: string[] = [];
    for (const [nom, vue] of [['loin', DE_LOIN], ['près', DE_PRES]] as const) {
      const t = monter(vue);
      for (const w of st().walls) {
        choisir(t, vue, w.id);
        superposees(cotes(t)).forEach((f) => fautes.push(`${nom} ${w.id} : ${f}`));
      }
    }
    expect(fautes).toEqual([]);
  });

  it('vu de loin, il ne dit pas un autre nombre que sans sélection', () => {
    const t = monter(DE_LOIN);
    const avant = new Set(cotes(t).map((c) => c.texte));
    for (const w of st().walls) {
      choisir(t, DE_LOIN, w.id);
      // Une cote que l'arbitre avait sacrifiée peut paraître : elle est neuve,
      // mais c'est la face de ce mur-là, pas sa longueur d'axe.
      const neuves = cotes(t).filter((c) => !avant.has(c.texte)).map((c) => c.texte);
      expect(`${w.id} ${neuves.length > 1 ? neuves.join(' ') : ''}`).toBe(`${w.id} `);
      expect(neuves).not.toContain('5,00 m');
    }
  });
});

/** « Une partie » d'un mur se demande ; l'appui choisit alors le bout sous le doigt. */
describe('le bout de mur choisi', () => {
  it('écrit sa longueur à côté des autres cotes, pas dessus', () => {
    const fautes: string[] = [];
    let essais = 0;
    let repassees = 0;
    for (const [nom, vue] of [['loin', DE_LOIN], ['près', DE_PRES]] as const) {
      const t = monter(vue);
      const avant = cotes(t).length;
      const parts = roomParts(st().walls, st().rooms);
      const bouts = () => t.root.findAllByType(Polygon).filter((p) => p.props.accessibilityLabel === 'Une partie de ce mur');
      const hote = t.root.findAllByType(View).find((n) => typeof n.props.onTouchStart === 'function')!;
      const suite = st().walls.flatMap((w) => {
        act(() => t.update(plan(vue, null, murEntier(st().walls, parts, w.id))));
        return bouts().map((_, i) => ({ w, i }));
      });
      for (const { w, i } of suite) {
        act(() => t.update(plan(vue, null)));
        act(() => t.update(plan(vue, null, murEntier(st().walls, parts, w.id))));
        const bout = bouts()[i];
        const pts = String(bout.props.points).split(' ').map((q) => q.split(',').map(Number));
        const m = aLEcran(bout, { x: pts.reduce((v, q) => v + q[0], 0) / pts.length, y: pts.reduce((v, q) => v + q[1], 0) / pts.length });
        act(() => hote.props.onTouchStart({ nativeEvent: { pageX: m.x, pageY: m.y, locationX: m.x, locationY: m.y, touches: [1] } }));
        act(() => bouts()[i].props.onPress());
        const apres = cotes(t);
        expect(apres.length).toBe(avant + 1);
        essais++;
        superposees(apres).forEach((f) => fautes.push(`${nom} ${w.id} n°${i} : ${f}`));
        // Repassée sur la sienne, elle se peint APRÈS : dessous, on lisait
        // « 0,33 » en gris au milieu de son propre « 0,33 m » en bleu.
        const k = apres.findIndex((q) => apres.some((r) => r !== q && r.texte === `${q.texte} m` && Math.hypot(r.x - q.x, r.y - q.y) < 2));
        if (k >= 0) {
          repassees++;
          expect(apres.slice(k + 1).map((r) => r.texte)).toContain(`${apres[k].texte} m`);
        }
      }
    }
    expect(essais).toBeGreaterThan(20);
    expect(repassees).toBeGreaterThan(0);
    expect(fautes).toEqual([]);
  });
});
