/**
 * BAIE OU DOUBLE PORTE, DE JOUR COMME DE NUIT. Relevé du patron : « la baie
 * vitrée a été considérée comme une porte double, peut-être parce qu'il fait
 * nuit dehors ». La nuit n'y était pour rien : sa pièce ne se fermait pas, et
 * l'app n'avait plus que la largeur pour juger. Logements inventés.
 */
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(async () => undefined),
  removeItem: jest.fn(async () => undefined),
}));
import type { ObjectData, SurfaceData } from 'react-native-room-scan';
import { segLength } from '../src/geometry/floorplan';
import { modeleDe } from '../src/geometry/modelesOuvertures';
import { useScanStore } from '../src/store/scanStore';

const SOL = -1.3;
let n = 0;
type Trait = [number, number, number, number];
const surf = (type: string, [ax, az, bx, bz]: Trait, h: number, bas = 0, plus: object = {}): SurfaceData => {
  const L = Math.hypot(bx - ax, bz - az);
  const [ux, uz] = [(bx - ax) / L, (bz - az) / L];
  return {
    id: `${type}-${++n}`, type, length: L, height: h, confidence: 'high',
    category: type === 'door' ? 'door(isOpen: false)' : type,
    transform: [ux, 0, uz, 0, 0, 1, 0, 0, -uz, 0, ux, 0, (ax + bx) / 2, SOL + bas + h / 2, (az + bz) / 2, 1],
    ...plus,
  } as unknown as SurfaceData;
};
const obj = (category: string, x: number, z: number, width: number, depth: number, height: number): ObjectData =>
  ({ id: `o${++n}`, category, width, depth, height, transform: [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, x, SOL + height / 2, z, 1] }) as ObjectData;
const st = () => useScanStore.getState();

/** Ce que la caméra a lu du mur d'en face : ses six colonnes, la baie dans celles du milieu. */
type Image = 'rien lu' | 'nuit' | 'jour' | 'volet blanc' | 'porte foncée' | 'miroir' | 'pas de retour';
const gris = (v: number) => `#${v.toString(16).padStart(2, '0').repeat(3)}`.toUpperCase();
const MUR = 140;
const BAIE: Record<Exclude<Image, 'rien lu'>, number[]> = {
  nuit: [120, 30, 44, 150, 25, 52, 36, 160, 28, 47, 33, 90],
  jour: [255, 252, 255, 180, 255, 254, 255, 250, 120, 255, 90, 200],
  'volet blanc': [176, 170, 172, 178, 174, 171, 169, 175, 172, 170, 168, 173],
  'porte foncée': [52, 48, 50, 55, 47, 45, 51, 49, 46, 50, 44, 48],
  miroir: [150, 110, 95, 170, 130, 88, 120, 160, 105, 140, 100, 92],
  'pas de retour': Array(12).fill(MUR),
};
const peau = (image: Image, L: number, longueur: number) => {
  if (image === 'rien lu') return {};
  const dans = (c: number) => Math.abs(((c + 0.5) / 6) * longueur - longueur / 2) < L / 2;
  let k = 0;
  const cases = Array.from({ length: 24 }, (_, i) => (dans(i % 6) ? 2 : 1));
  // Les cases jamais lues portent la teinte du mur entier.
  const texels = cases.map((c, i) => gris(c === 2 ? BAIE[image][k++ % 12] : 130 + (i % 5)));
  return { color: gris(MUR), texture: { cols: 6, rows: 4, texels, cases } };
};

interface Cas {
  L: number;
  /** Le tour de la pièce a un trou de 1,80 m. */
  ouverte?: boolean;
  piece?: 'séjour' | 'chambre' | 'vide';
  fenetre?: boolean;
  /** Une autre porte y mène. */
  entree?: boolean;
  coffre?: boolean;
  image?: Image;
  /** Ce qu'il y a de l'autre côté. */
  derriere?: 'rien' | 'pièce' | 'pièce aperçue' | 'mur d’en face';
  type?: 'door' | 'opening';
  meubleDevant?: boolean;
  h?: number;
  /** Le logement tourné dans le repère du relevé (degrés), la baie rendue de B vers A. */
  tour?: number;
  retournee?: boolean;
}
/** La pièce fait 5 × 4 ; la baie essayée est au nord (z = 4), centrée, et la pièce est dessous. */
const lire = (c: Cas) => {
  const { L, ouverte, piece = 'séjour', fenetre, entree = true, coffre, image = 'rien lu', derriere = 'rien', type = 'door', meubleDevant, h = 2.11, tour = 0, retournee } = c;
  const baie = surf(type, retournee ? [2.5 + L / 2, 4, 2.5 - L / 2, 4] : [2.5 - L / 2, 4, 2.5 + L / 2, 4], h);
  const dessus = coffre ? { hauts: { [baie.id]: { etat: 'coffre', avance: 0.2, bas: 0.02, haut: 0.27, de: -L / 2, a: L / 2 } } } : {};
  const surfaces = [
    surf('wall', [0, 4, 5, 4], 2.5, 0, peau(image, L, 5)),
    surf('wall', [5, 4, 5, 0], 2.5),
    // Ouverte : il manque au sud la moitié du mur, comme un couloir jamais longé.
    surf('wall', ouverte ? [5, 0, 1.8, 0] : [5, 0, 0, 0], 2.5),
    surf('wall', [0, 0, 0, 4], 2.5),
    ...(fenetre ? [surf('window', [5, 2.6, 5, 1.4], 1.2, 0.95)] : []),
    ...(entree && !ouverte ? [surf('door', [0, 0.4, 0, 1.23], 2.04)] : []),
    ...(derriere === 'pièce' ? [surf('wall', [0, 4, 0, 7], 2.5), surf('wall', [0, 7, 5, 7], 2.5), surf('wall', [5, 7, 5, 4], 2.5)] : []),
    // Un couloir dont on n'a que le mur d'en face, par la porte d'à côté.
    ...(derriere === 'mur d’en face' ? [surf('wall', [0, 5.3, 5, 5.3], 2.5)] : []),
    baie,
  ];
  const objets = [
    ...(piece === 'séjour' ? [obj('sofa', 1, 1, 1.9, 0.9, 0.8), obj('television', 4.4, 0.3, 1.2, 0.08, 0.7)] : []),
    ...(piece === 'chambre' ? [obj('bed', 1.2, 1.2, 1.6, 2, 0.5)] : []),
    ...(meubleDevant ? [obj('sofa', 2.5, 3.2, 2.2, 0.9, 0.8)] : []),
  ];
  const [cos, sin] = [Math.cos((tour * Math.PI) / 180), Math.sin((tour * Math.PI) / 180)];
  for (const x of [...surfaces, ...objets]) {
    const t = x.transform!;
    for (const k of [0, 8, 12]) [t[k], t[k + 2]] = [t[k] * cos - t[k + 2] * sin, t[k] * sin + t[k + 2] * cos];
  }
  useScanStore.setState({ walls: [], openings: [], objects: [], rooms: [], fixtures: [], ceiling: [], saves: [], niveauCourant: 0 } as never);
  st().finalize({
    modelPath: '', surfaces, objects: objets, trajet: [], ...dessus,
    ...(derriere === 'pièce aperçue' ? { portesVersNonReleve: [baie.id] } : {}),
  } as never);
  const o = st().openings.find((x) => x.id === baie.id)!;
  // Les mesures ne bougent jamais.
  expect(segLength(o)).toBeCloseTo(L, 2);
  expect(o.height).toBeCloseTo(h, 2);
  return o.type === 'window' ? modeleDe(o, SOL) : o.type === 'opening' ? 'passage' : o.placard ? 'placard' : o.vantaux === 2 ? 'double porte' : modeleDe(o, SOL);
};

describe('les vraies baies', () => {
  const IMAGES: Image[] = ['rien lu', 'nuit', 'jour', 'volet blanc', 'pas de retour'];
  it.each(IMAGES)('le séjour mal refermé, sans une fenêtre, sa baie de 1,63 m — %s', (image) => {
    expect(lire({ L: 1.63, ouverte: true, image })).toBe('portefenetre');
    expect(lire({ L: 1.63, ouverte: true, image, coffre: true })).toBe('portefenetre');
    // La même pièce, refermée.
    expect(lire({ L: 1.63, image })).toBe('portefenetre');
    expect(lire({ L: 1.63, image, fenetre: true })).toBe('portefenetre');
  });
  it('un coffre au-dessus suffit à 1,63 m, même dans une pièce qui a sa fenêtre', () => {
    for (const piece of ['séjour', 'chambre', 'vide'] as const)
      for (const fenetre of [false, true]) expect([piece, fenetre, lire({ L: 1.63, ouverte: true, piece, fenetre, coffre: true })]).toEqual([piece, fenetre, 'portefenetre']);
  });
  it('la petite porte-fenêtre de 1,20 et 1,40 m, sous son coffre ou la nuit derrière la vitre', () => {
    for (const L of [1.2, 1.4]) expect([L, lire({ L, coffre: true })]).toEqual([L, 'portefenetre']);
    expect(lire({ L: 1.4, image: 'nuit' })).toBe('portefenetre');
    expect(lire({ L: 1.4, image: 'jour' })).toBe('portefenetre');
  });
  it('la chambre mal refermée, sa vitre noire ou éblouie', () => {
    for (const image of ['nuit', 'jour'] as const) expect(lire({ L: 1.63, ouverte: true, piece: 'chambre', image })).toBe('portefenetre');
  });
  it('un canapé là où ses battants passeraient : elle coulisse', () => {
    expect(lire({ L: 1.63, ouverte: true, meubleDevant: true })).toBe('baie2');
    expect(lire({ L: 1.63, meubleDevant: true })).toBe('baie2');
    // Trop étroite pour coulisser : on pousse le canapé.
    expect(lire({ L: 1.2, coffre: true, meubleDevant: true })).toBe('portefenetre');
  });
  it('tournée, retournée, à toutes les largeurs : la même réponse', () => {
    for (const tour of [0, 27, 90, 200])
      for (const retournee of [false, true]) {
        for (const L of [1.57, 1.6, 1.7, 1.78]) {
          expect([tour, retournee, L, lire({ L, ouverte: true, tour, retournee })]).toEqual([tour, retournee, L, 'portefenetre']);
          expect([tour, retournee, L, lire({ L, ouverte: true, tour, retournee, meubleDevant: true })]).toEqual([tour, retournee, L, 'baie2']);
        }
        for (const L of [1.1, 1.3, 1.46, 1.53]) expect([tour, retournee, L, lire({ L, ouverte: true, tour, retournee })]).toEqual([tour, retournee, L, 'double porte']);
      }
  });
  it('à partir de 1,80 m, rien ne change', () => {
    for (const L of [1.8, 2.4]) for (const ouverte of [true, false]) expect(lire({ L, ouverte })).toBe('baie2');
  });
});

describe('les fausses', () => {
  const IMAGES: Image[] = ['rien lu', 'nuit', 'jour', 'volet blanc', 'porte foncée', 'miroir', 'pas de retour'];
  it.each(IMAGES)('la double porte vers une autre pièce relevée reste une porte — %s', (image) => {
    for (const L of [1.2, 1.46, 1.63]) for (const coffre of [false, true]) expect([L, coffre, lire({ L, derriere: 'pièce', image, coffre })]).toEqual([L, coffre, 'double porte']);
  });
  it.each(IMAGES)('la chambre dont on n’a pas vu la fenêtre ne change pas sa double porte en baie — %s', (image) => {
    expect(lire({ L: 1.46, ouverte: true, piece: 'chambre', image })).toBe('double porte');
    expect(lire({ L: 1.46, piece: 'chambre', image })).toBe('double porte');
    if (image !== 'nuit' && image !== 'jour' && image !== 'pas de retour') expect(lire({ L: 1.63, ouverte: true, piece: 'chambre', image })).toBe('double porte');
  });
  it('la double porte du salon vers un couloir aperçu par elle', () => {
    for (const ouverte of [true, false]) for (const fenetre of [true, false]) expect([ouverte, fenetre, lire({ L: 1.63, ouverte, fenetre, derriere: 'pièce aperçue' })]).toEqual([ouverte, fenetre, 'double porte']);
  });
  it('la double porte vers un couloir dont on n’a que le mur d’en face', () => {
    for (const ouverte of [true, false]) for (const fenetre of [true, false]) expect([ouverte, fenetre, lire({ L: 1.63, ouverte, fenetre, derriere: 'mur d’en face' })]).toEqual([ouverte, fenetre, 'double porte']);
  });
  it('la seule porte d’une pièce refermée qui a sa fenêtre : on entre par elle', () => {
    expect(lire({ L: 1.63, fenetre: true, entree: false })).toBe('double porte');
  });
  it('la porte d’entrée à deux vantaux, claire ou foncée', () => {
    for (const L of [1.1, 1.3, 1.46]) for (const image of ['rien lu', 'volet blanc', 'porte foncée'] as const) expect([L, image, lire({ L, image })]).toEqual([L, image, 'double porte']);
  });
  it('un seul indice ne suffit jamais', () => {
    // La largeur ; l'image ; la pièce sans fenêtre ; le coffre.
    expect(lire({ L: 1.63, ouverte: true, piece: 'vide' })).toBe('double porte');
    expect(lire({ L: 1.46, ouverte: true, piece: 'vide', image: 'nuit' })).toBe('double porte');
    expect(lire({ L: 1.46, ouverte: true })).toBe('double porte');
    expect(lire({ L: 1.2, ouverte: true, piece: 'vide', coffre: true })).toBe('double porte');
  });
  it('un grand passage sans porte, un placard toute hauteur', () => {
    expect(lire({ L: 1.63, ouverte: true, type: 'opening' })).toBe('passage');
    expect(lire({ L: 1.63, ouverte: true, h: 2.45 })).toBe('placard');
  });
  it('une porte simple reste simple, même la nuit', () => {
    for (const L of [0.83, 1.03]) expect([L, lire({ L, ouverte: true, image: 'nuit' })]).toEqual([L, 'porte']);
  });
});
