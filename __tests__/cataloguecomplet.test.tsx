/**
 * TOUT LE CATALOGUE, ARTICLE PAR ARTICLE.
 *
 * Demande du patron : « Mets un agent sur tout l'équipement normal d'un
 * appartement/maison. Ajoute des meubles aussi dans ce sens pour combler un max
 * de demandes. » Un article est fini quand il est vrai PARTOUT : sa vignette,
 * son symbole au plan, son volume, son nom, la recherche, la pose, la
 * sauvegarde. Cette épreuve échoue si l'un manque à un seul d'entre eux.
 */
const mockMagasin = new Map<string, string>();
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async (k: string) => mockMagasin.get(k) ?? null),
  setItem: jest.fn(async (k: string, v: string) => {
    mockMagasin.set(k, v);
  }),
  removeItem: jest.fn(async (k: string) => {
    mockMagasin.delete(k);
  }),
}));

import { precisionsDe } from '../src/geometry/precisions';
import React from 'react';
import { Image, ScrollView, Text } from 'react-native';
import TestRenderer, { act } from 'react-test-renderer';
import { CATALOGUE, CATALOG_ITEMS, articlesDeLaFamille, catalogItem, catalogTransform, familleDeLaPiece, seFixeAuMur } from '../src/geometry/catalogue';
import type { WallSeg } from '../src/geometry/floorplan';
import { frCategory, furnKind, meridienneDe, nomDuMeuble, symboleDuMeuble } from '../src/geometry/furniture';
import { fabriquer, graineDe, type ModeleLocal } from '../src/geometry/modeles3d';
import { MODELES_MAISON } from '../src/geometry/modelesMaison3d';
import { sAdosse } from '../src/geometry/niche';
import { passageDuMeuble } from '../src/geometry/passage';
import { symboleDuModele } from '../src/geometry/symboles2d';
import { rendreLeMeuble } from '../src/geometry/vignette3d';
import { FurnitureSheet, matchItem } from '../src/screens/result/FurnitureSheet';
import { RegardDuCatalogue } from '../src/screens/result/regardDuCatalogue';
import { useScanStore } from '../src/store/scanStore';

const st = () => useScanStore.getState();
const TOUT = CATALOG_ITEMS.map((i) => [i.key, i] as const);
const plat = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const modele = (key: string): ModeleLocal => {
  const it = catalogItem(key)!;
  return fabriquer(it.category, { W: it.w, D: it.d, H: it.h }, { modele: it.key, attributs: precisionsDe(it.key, []), hasard: graineDe(it.key) });
};

/** Les triangles d'un modèle, sommet par sommet. */
function triangles(m: ModeleLocal): { g: number; p: number[][]; n: number[]; l: number }[] {
  return m.groupes.flatMap((g, k) => {
    const out: { g: number; p: number[][]; n: number[]; l: number }[] = [];
    for (let j = 0; j + 2 < g.i.length; j += 3) {
      const p = [0, 1, 2].map((q) => [0, 1, 2].map((c) => g.v[g.i[j + q] * 8 + c]));
      const [u, w] = [1, 2].map((q) => p[q].map((v, c) => v - p[0][c]));
      const n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]];
      out.push({ g: k, p, n, l: Math.hypot(n[0], n[1], n[2]) });
    }
    return out;
  });
}

/**
 * LES FACES DE DEUX TEINTES DANS LE MÊME PLAN — elles clignotent. On les
 * compare deux à deux, tournées du même côté, dès qu'elles se recouvrent.
 */
function facesConfondues(m: ModeleLocal): string[] {
  const plans = new Map<string, { g: number; q: number[][] }[]>();
  for (const t of triangles(m)) {
    const axe = t.l < 1e-9 ? -1 : t.n.findIndex((c) => Math.abs(c) / t.l > 0.9999);
    if (axe < 0) continue;
    const cle = `${axe}|${Math.sign(t.n[axe])}|${Math.round(t.p[0][axe] * 1e5)}`;
    const [a, b] = [0, 1, 2].filter((c) => c !== axe);
    plans.set(cle, [...(plans.get(cle) ?? []), { g: t.g, q: t.p.map((s) => [s[a], s[b]]) }]);
  }
  const separes = (A: number[][], B: number[][]) =>
    [A, B].some((T) =>
      T.some((p, k) => {
        const q = T[(k + 1) % 3];
        const ax = [q[1] - p[1], p[0] - q[0]];
        const L = Math.hypot(ax[0], ax[1]) || 1;
        const proj = (S: number[][]) => S.map((s) => (s[0] * ax[0] + s[1] * ax[1]) / L);
        const [a, b] = [proj(A), proj(B)];
        return Math.max(...a) - Math.min(...b) <= 1e-4 || Math.max(...b) - Math.min(...a) <= 1e-4;
      }),
    );
  const out = new Set<string>();
  for (const [plan, l] of plans) {
    // Un dessous que personne ne regarde ne clignote pour personne.
    if (plan.startsWith('1|-1')) continue;
    for (let i = 0; i < l.length; i++) {
      for (let j = i + 1; j < l.length; j++) {
        if (l[i].g !== l[j].g && !separes(l[i].q, l[j].q)) out.add(`${plan} ${m.groupes[l[i].g].mat}/${m.groupes[l[j].g].mat}`);
      }
    }
  }
  return [...out];
}

describe('chaque article, partout', () => {
  it('son nom est à lui, et sa clé aussi', () => {
    expect(new Set(CATALOG_ITEMS.map((i) => i.key.toLowerCase())).size).toBe(CATALOG_ITEMS.length);
    expect(new Set(CATALOG_ITEMS.map((i) => plat(i.label))).size).toBe(CATALOG_ITEMS.length);
  });

  it.each(TOUT)('%s : sa vignette se dessine', (_k, it) => {
    const { pixels: rgba } = rendreLeMeuble({ key: it.key, category: it.category, w: it.w, d: it.d, h: it.h }, 74, 52);
    let pleins = 0;
    for (let k = 3; k < rgba.length; k += 4) if (rgba[k] > 20) pleins++;
    expect(pleins).toBeGreaterThan(60);
  });

  it('la vignette montre le meuble dans son sens, pas en miroir', () => {
    // Le dossier haut de la méridienne est du côté −x : à droite, vu de face, comme au plan et en 3D.
    const it = catalogItem('meridienne')!;
    const { pixels, largeur } = rendreLeMeuble({ key: it.key, category: it.category, w: it.w, d: it.d, h: it.h }, 74, 52);
    const premier = Array.from(pixels.filter((_, k) => k % 4 === 3)).findIndex((a) => a > 200);
    expect(premier % largeur).toBeGreaterThan(largeur * 0.6);
  });

  it.each(TOUT)('%s : son symbole au plan dit ce que c’est, et tient dans son emprise', (_k, it) => {
    const s = symboleDuMeuble(it.category, it.w, it.d, meridienneDe({ modele: it.key }), it.key);
    expect(s.traits.length).toBeGreaterThan(0);
    for (const t of s.traits) {
      expect(t.length).toBeGreaterThan(1);
      for (const q of t) {
        expect(Math.abs(q.x)).toBeLessThanOrEqual(it.w / 2 + 0.03);
        expect(Math.abs(q.y)).toBeLessThanOrEqual(it.d / 2 + 0.03);
      }
    }
    // Le scan ne connaît pas sa catégorie : son tracé ne peut venir que de lui.
    if (furnKind(it.category) === 'other') expect(symboleDuModele(it.key, it.w, it.d) ?? /^(lampe|pouf|vase|poele|plante)$/.test(it.category)).toBeTruthy();
  });

  it.each(TOUT)('%s : son volume tient dans ses cotes, et il est posé', (_k, it) => {
    const m = modele(it.key);
    const ys = m.groupes.flatMap((g) => g.v.filter((_, k) => k % 8 === 1));
    expect(ys.reduce((a, b) => Math.min(a, b), 9)).toBeGreaterThan(-0.002);
    // Au sol, ou à sa hauteur de pose ; ce qui se fixe au mur en montant du sol a le droit de flotter.
    // Un store à demi descendu laisse le bas de sa fenêtre.
    if (!/^(storeBateau|storeEnrouleur|lavabo|meubleVasque|doubleVasque|laveMains)$/.test(it.key)) expect(ys.reduce((a, b) => Math.min(a, b), 9)).toBeLessThan(0.03);
    // Le budget : un lit ou un canapé en ont trois mille, le reste deux mille cent.
    expect(m.triangles).toBeLessThanOrEqual(/bed|sofa/.test(it.category) ? 3000 : 2100);
  });

  it.each(CATALOG_ITEMS.filter((i) => MODELES_MAISON[i.key.toLowerCase()]).map((i) => [i.key]))('%s : aucune face n’en dispute une autre', (key) => {
    expect(facesConfondues(modele(key))).toEqual([]);
  });

  it('chaque modèle ajouté a son article, et sa catégorie son nom français', () => {
    for (const k of Object.keys(MODELES_MAISON)) expect([k, CATALOG_ITEMS.some((i) => i.key.toLowerCase() === k)]).toEqual([k, true]);
    for (const i of CATALOG_ITEMS) expect([i.key, frCategory(i.category)]).not.toEqual([i.key, i.category]);
  });

  it.each(TOUT)('%s : son nom tapé le trouve', (_k, it) => {
    expect(matchItem(it, it.label)).toBe(true);
    expect(matchItem(it, plat(it.label))).toBe(true);
  });

  it('ce qui a une hauteur de pose au mur se fixe au mur, le reste s’y pose', () => {
    for (const k of ['hotteInclinee', 'tableauBlanc', 'pateres', 'radiateurVertical', 'chaudiere', 'barreAppui', 'siegeDouche']) expect([k, seFixeAuMur(k)]).toEqual([k, true]);
    for (const i of CATALOG_ITEMS) if (seFixeAuMur(i.key)) expect([i.key, sAdosse(i.key)]).toEqual([i.key, false]);
  });
});

describe('les mots des gens', () => {
  const cherche = (q: string) => CATALOG_ITEMS.filter((i) => matchItem(i, q, CATALOGUE.find((f) => f.items.includes(i))!.name)).map((i) => i.key);
  it.each([
    ['vélo', 'velo'], ['bicyclette', 'velo'], ['clic clac', 'canapeConvertible'], ['bz', 'canapeConvertible'], ['jacuzzi', 'spa'], ['congelo', 'congelateur'],
    ['auto', 'voiture'], ['pellet', 'poeleGranules'], ['sechoir', 'etendoir'], ['psyche', 'miroirSurPied'], ['pac', 'pompeAChaleur'],
    ['poubelles', 'poubelle'], ['vaisselier', 'vitrine'], ['bebe', 'tableLanger'], ['manteau', 'pateres'], ['handicap', 'barreAppui'], ['cabanon', 'abri'],
    ['photocopieuse', 'imprimante'], ['outils', 'etabli'], ['fer à repasser', 'planche'], ['chat', 'arbreChat'], ['gym', 'courseMaison'], ['chauffage', 'chaudiere'],
    ['griffoir', 'arbreChat'], ['chariot', 'desserte'], ['jouets', 'coffreJouets'], ['pare baignoire', 'baignoireDouche'], ['double évier', 'evierDouble'],
    ['ballon thermodynamique', 'ballonThermo'], ['vélo d’appartement', 'veloAppart'],
  ])('« %s » trouve %s', (mot, cle) => {
    expect(cherche(mot)).toContain(cle);
  });
});

describe('la pièce qu’on meuble passe devant', () => {
  it.each([
    ['Chambre enfant', 'Enfant'], ['Chambre bébé', 'Enfant'], ['Chambre', 'Chambre'], ['WC', 'Salle d’eau'], ['Toilettes', 'Salle d’eau'],
    ['Garage', 'Buanderie et garage'], ['Buanderie', 'Buanderie et garage'], ['Cellier', 'Buanderie et garage'], ['Cave', 'Buanderie et garage'],
  ])('%s ouvre %s', (piece, famille) => expect(familleDeLaPiece(piece)).toBe(famille));
  it('la buanderie montre le lave-linge en premier, la chambre d’enfant une armoire', () => {
    const f = (n: string) => articlesDeLaFamille(CATALOGUE.find((x) => x.name === n)!).map((i) => i.key);
    expect(f('Buanderie et garage')[0]).toBe('ll');
    expect(f('Enfant')).toContain('armoire2p');
    for (const x of CATALOGUE) {
      const l = articlesDeLaFamille(x);
      expect(new Set(l.map((i) => i.key)).size).toBe(l.length);
      expect(l.length).toBe(x.items.length + (x.dAbord?.length ?? 0) + (x.aussi?.length ?? 0));
    }
  });
});

const mur = (id: string, ax: number, az: number, bx: number, bz: number): WallSeg => ({
  id, type: 'wall', a: { x: ax, z: az }, b: { x: bx, z: bz }, height: 2.5, yCenter: 1.25, roomId: 'r1',
});
const piece = (cote = 5) =>
  useScanStore.setState({
    walls: [mur('n', 0, 0, cote, 0), mur('e', cote, 0, cote, cote), mur('s', cote, cote, 0, cote), mur('o', 0, cote, 0, 0)],
    rooms: [{ id: 'r1', name: 'Pièce', wallIds: ['n', 'e', 's', 'o'] }] as never,
    openings: [], objects: [], fixtures: [],
  });

describe('la pose et la sauvegarde', () => {
  beforeEach(() => piece());

  it('un meuble d’angle va au coin, dans les quatre coins', () => {
    for (const key of ['meubleAngle', 'banquetteAngle', 'baignoireAngle', 'doucheAngle', 'bureauAngle']) {
      for (const [x, z] of [[1, 0.9], [4, 0.9], [4, 4.1], [1, 4.1]]) {
        piece();
        const id = st().addObject(catalogItem(key)!, x, z);
        const o = st().objects.find((q) => q.id === id)!;
        const t = o.transform;
        // Le coin fermé du meuble (à droite, au fond) sur le coin de la pièce.
        const coin = { x: t[12] + (t[0] * o.width) / 2 + (t[8] * o.depth) / 2, z: t[14] + (t[2] * o.width) / 2 + (t[10] * o.depth) / 2 };
        expect([key, x, z, Math.abs(coin.x - (x < 2.5 ? 0 : 5)) < 0.12, Math.abs(coin.z - (z < 2.5 ? 0 : 5)) < 0.12]).toEqual([key, x, z, true, true]);
      }
    }
  });

  it('enregistré puis rouvert, chacun garde sa clé, ses cotes et son nom', () => {
    act(() => {
      useScanStore.setState({
        objects: CATALOG_ITEMS.map((it, k) => ({
          id: `o${k}`, category: it.category, width: it.w, depth: it.d, height: it.h, roomId: 'r1', modele: it.key, transform: catalogTransform(it, 1 + (k % 4), 1 + (k % 3), 0),
        })) as never,
      });
      st().saveAsCopy('Tout le catalogue');
    });
    const garde = JSON.parse(JSON.stringify(st().saves));
    act(() => {
      useScanStore.setState({ objects: [], saves: garde });
      st().openSave(garde[0].id);
    });
    expect(st().objects.map((o) => [o.modele, o.category, o.width, o.depth, o.height, nomDuMeuble(o)])).toEqual(CATALOG_ITEMS.map((i) => [i.key, i.category, i.w, i.d, i.h, i.label]));
  });

  it('une voiture ou une piscine n’a pas de « ne passe pas par la porte »', () => {
    for (const key of ['voiture', 'piscine', 'spa', 'abri', 'pompeAChaleur', 'billard', 'doucheAngle']) {
      const it = catalogItem(key)!;
      const o = { id: 'x', category: it.category, modele: key, width: it.w, depth: it.d, height: it.h, roomId: 'r1', transform: catalogTransform(it, 2, 2, 0) };
      expect(passageDuMeuble(o as never, st())).toBeNull();
    }
  });
});

describe('le scan reconnaît toujours la même chose', () => {
  it('ses seize catégories gardent leur genre, leur nom et le symbole de leur genre', () => {
    const attendu: [string, string, string][] = [
      ['storage', 'storage', 'Rangement'], ['refrigerator', 'fridge', 'Réfrigérateur'], ['stove', 'stove', frCategory('stove')], ['bed', 'bed', 'Lit'],
      ['sink', 'sink', 'Évier'], ['washerDryer', 'appliance', 'Lave-linge'], ['toilet', 'toilet', 'WC'], ['bathtub', 'bathtub', 'Baignoire'],
      ['oven', 'oven', 'Four'], ['dishwasher', 'appliance', 'Lave-vaisselle'], ['table', 'table', 'Table'], ['sofa', 'sofa', 'Canapé'], ['chair', 'chair', 'Chaise'],
      ['fireplace', 'fireplace', 'Cheminée'], ['television', 'tv', 'Télévision'], ['stairs', 'stairs', 'Escalier'],
    ];
    for (const [c, genre, nom] of attendu) expect([c, furnKind(c), frCategory(c)]).toEqual([c, genre, nom]);
    expect(symboleDuModele(undefined, 1, 1)).toBeNull();
    expect(MODELES_MAISON['']).toBeUndefined();
  });
  it('au plan, le réservoir du WC et le robinet de l’évier sont côté mur (+y)', () => {
    const milieu = (t: { y: number }[]) => t.reduce((n, q) => n + q.y, 0) / t.length;
    expect(milieu(symboleDuMeuble('toilet', 0.4, 0.7).traits[0])).toBeGreaterThan(0);
    expect(milieu(symboleDuMeuble('sink', 0.6, 0.6).traits[1])).toBeGreaterThan(0);
  });
});

describe('la fenêtre s’ouvre vite, et défile sans travailler', () => {
  const ouvrir = () => {
    let t!: TestRenderer.ReactTestRenderer;
    act(() => {
      t = TestRenderer.create(<FurnitureSheet visible quete="" onQuete={() => {}} onClose={() => {}} onPick={() => {}} />);
    });
    return t;
  };
  const image = globalThis.requestAnimationFrame;
  beforeEach(() => {
    jest.useFakeTimers();
    globalThis.requestAnimationFrame = ((cb: (t: number) => void) => setTimeout(() => cb(0), 16)) as never;
  });
  afterEach(() => {
    jest.useRealTimers();
    globalThis.requestAnimationFrame = image;
  });

  it('deux douzaines de tuiles d’abord, le reste ensuite, et chaque vignette est gardée', () => {
    const t = ouvrir();
    // La puce « Bureau » porte le nom d'un article : elle ne compte pas.
    const puces = CATALOGUE.filter((f) => CATALOG_ITEMS.some((i) => i.label === f.name)).length;
    const noms = () => t.root.findAllByType(Text).filter((n) => CATALOG_ITEMS.some((i) => i.label === n.props.children)).length - puces;
    const images = () => t.root.findAllByType(Image).length;
    expect(noms()).toBe(24);
    for (let k = 0; k < 35; k++) act(() => { jest.advanceTimersByTime(25); });
    expect(noms()).toBe(CATALOG_ITEMS.length + puces);

    // Le doigt lance la liste : rien ne se fabrique tant qu'elle file.
    const liste = t.root.findAllByType(ScrollView).find((n) => n.props.onScroll)!;
    let y = 0;
    const filer = (pas: number) => act(() => {
      y += pas;
      liste.props.onScroll({ nativeEvent: { contentOffset: { x: 0, y } } });
      jest.advanceTimersByTime(16);
    });
    filer(60);
    filer(60);
    const avant = images();
    expect(avant).toBeLessThan(CATALOG_ITEMS.length);
    for (let k = 0; k < 60; k++) filer(60);
    expect(images()).toBe(avant);

    // Elle s'arrête : le catalogue finit de se préparer, une fois pour toutes.
    for (let k = 0; k < 80; k++) act(() => { jest.advanceTimersByTime(100); });
    expect(images()).toBe(CATALOG_ITEMS.length);
    act(() => t.unmount());
    const encore = ouvrir();
    expect(encore.root.findAllByType(Image).length).toBe(24);
    act(() => encore.unmount());
  });

  it('au repos : ce qui se voit, puis ce qui vient dans le sens du doigt, puis ce qu’on a dépassé', () => {
    const regard = new RegardDuCatalogue();
    regard.hauteur = 300;
    regard.cadres.set('f', { y: 0, h: 3000 });
    regard.glisse(900);
    jest.advanceTimersByTime(40);
    regard.glisse(1000);
    const ordre: number[] = [];
    for (const rang of [8, 0, 11, 14, 12, 29]) regard.attendre({ famille: 'f', rang, rangs: 30 }, () => ordre.push(rang), () => {});
    jest.advanceTimersByTime(100);
    expect(ordre).toEqual([]);
    jest.advanceTimersByTime(1000);
    expect(ordre).toEqual([11, 12, 14, 8, 29, 0]);
  });

  it('une vignette faite avant de savoir où elle est se montre, même si la dernière faite se voyait', () => {
    const regard = new RegardDuCatalogue();
    regard.hauteur = 300;
    const vues: string[] = [];
    // « inconnue » n'a pas encore sa place : elle passe pour lointaine.
    regard.attendre({ famille: 'inconnue', rang: 1, rangs: 4 }, () => regard.cadres.set('f', { y: 0, h: 100 }), () => vues.push('inconnue'));
    regard.attendre({ famille: 'f', rang: 3, rangs: 4 }, () => {}, () => vues.push('f'));
    jest.advanceTimersByTime(3000);
    expect(vues.sort()).toEqual(['f', 'inconnue']);
  });

  it('les tailles d’un même article se suivent en croissant', () => {
    for (const f of CATALOGUE) {
      const vus = new Map<string, number>();
      for (const i of f.items) {
        const [, nom, taille] = /^(.*) (\d+)$/.exec(i.label) ?? [];
        if (!nom) continue;
        const genre = /^(Lit simple|Lit double|Grand lit|Lit)$/.test(nom) ? 'Lit' : nom;
        expect([i.label, +taille > (vus.get(genre) ?? 0)]).toEqual([i.label, true]);
        vus.set(genre, +taille);
      }
    }
  });

  it('un article n’apporte pas plus de lots de dessin que ses semblables', () => {
    const lots = (i: (typeof CATALOG_ITEMS)[number]) => modele(i.key).groupes.map((g) => `${g.mat}|${g.couleur}`);
    // Une matière et une teinte de plus, c'est un appel de dessin de plus dans toute la scène.
    expect(new Set(CATALOG_ITEMS.flatMap(lots)).size).toBeLessThanOrEqual(165);
    for (const i of CATALOG_ITEMS) if (i.key !== 'bureauEnfant') expect([i.key, lots(i).length <= (/^(murDeCadres|etagereEquerres|etagereCremaillere)$/.test(i.key) ? 12 : 11)]).toEqual([i.key, true]);
  });
});
