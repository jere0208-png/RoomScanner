/**
 * LE PLAN COTÉ D'UN LOGEMENT À BALCON — la cote du balcon touchait la cote
 * totale, le garde-corps coupait « 0,33 m », et « 0,47 m », le dessous d'un
 * placard qui dépasse, tombait dans le balcon. L'épreuve relit la feuille comme
 * elle se peint, sur des suites de tuiles posées comme au tiroir : les suites
 * signalées, chaque endroit du balcon dans la suite, puis des suites au hasard.
 */
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(async () => undefined),
  removeItem: jest.fn(async () => undefined),
}));

import { buildScanPdf } from '../src/export/pdf';
import { MODELES_DE_PIECE } from '../src/screens/result/AddRoomSheet';
import { useScanStore } from '../src/store/scanStore';
import { ceQuiBarre, feuillesDuPdf, type FeuillePdf, type MotPdf } from '../tools/epreuves/pagePdf';
import { hasard } from '../tools/epreuves/plansReleves';

const st = () => useScanStore.getState();
const feuille = (noms: string[]): FeuillePdf => {
  st().commencerAuClavier();
  for (const n of noms) {
    const m = MODELES_DE_PIECE.find((x) => x.nom === n)!;
    st().poserUnePiece(m.largeur, m.profondeur, m.nom, undefined);
  }
  const { walls, openings, rooms } = st();
  const scan = { name: 'Essai', walls, openings, rooms, objects: [], fixtures: [], roomNames: Object.fromEntries(rooms.map((r) => [r.id, r.name])) };
  return feuillesDuPdf(buildScanPdf(scan as never, false, { metre: false, showObjects: true, measures2D: true } as never))[0];
};

const estTotale = (m: MotPdf) => m.gras && m.corps === 9 && /^[\d,]+ m$/.test(m.mot);
const estFacade = (m: MotPdf) => !m.gras && m.corps === 8.5 && /^[\d,]+ m$/.test(m.mot);
const centre = (m: MotPdf) => ({ x: (m.x0 + m.x1) / 2, y: (m.y0 + m.y1) / 2 });
const dans = (p: { x: number; y: number }, pts: { x: number; y: number }[]) => {
  let d = false;
  pts.forEach((a, i) => {
    const b = pts[(i + pts.length - 1) % pts.length];
    if (a.y > p.y !== b.y > p.y && p.x < ((b.x - a.x) * (p.y - a.y)) / (b.y - a.y) + a.x) d = !d;
  });
  return d;
};
/** Le sol d'une pièce : le premier aplat peint sous son nom. */
const sols = (f: FeuillePdf) =>
  f.mots.filter((m) => m.gras && /^\p{L}/u.test(m.mot) && m.corps >= 7).flatMap((m) => {
    const sol = f.aplats.filter((a) => a.rang < m.rang && dans(centre(m), a.pts))[0];
    return sol ? [{ nom: m.mot, pts: sol.pts }] : [];
  });

const fautes = (f: FeuillePdf) => {
  const pieces = sols(f);
  return f.mots.filter((m) => estTotale(m) || estFacade(m)).flatMap((m) => {
    // De l'air autour de la cote totale : deux points, sauf pour son propre trait.
    const { traits, mots } = ceQuiBarre(f, m, 0);
    if (estTotale(m)) {
      const autour = ceQuiBarre(f, m, -2);
      traits.push(...autour.traits.filter((t) => t.w !== 1));
      mots.push(...autour.mots.filter((o) => !mots.includes(o)));
    }
    const chez = pieces.find((p) => dans(centre(m), p.pts));
    return [
      ...(traits.length > 0 ? [`« ${m.mot} » barré par ${[...new Set(traits.map((t) => `${t.encre} ${t.w}`))].join(', ')}`] : []),
      ...mots.map((o) => `« ${m.mot} » sur « ${o.mot} »`),
      ...(chez ? [`« ${m.mot} » dans ${chez.nom}`] : []),
    ];
  });
};
const controler = (suites: string[][]) => {
  const mal = suites.flatMap((s) => {
    const f = feuille(s);
    expect(sols(f).length).toBeGreaterThan(0);
    return fautes(f).map((x) => `${s.join(' > ')} : ${x}`);
  });
  expect(mal).toEqual([]);
};

const SIGNALEES = [
  'Cuisine,Séjour,Balcon,Balcon,WC,Buanderie,Placard,Placard',
  'Chambre,Balcon,Salle de bains,Placard,Dressing',
  'Séjour,Cuisine,Chambre,Chambre,Salle de bains,WC,Placard,Balcon',
  'Séjour,Balcon,Placard,Entrée,Couloir,Chambre,Salle de bains',
  'Séjour,Couloir,Chambre,Chambre,Chambre,Salle de bains,WC,Entrée,Cuisine,Placard,Dressing,Balcon',
].map((s) => s.split(','));

it.each(SIGNALEES.map((s) => [s]))('les suites signalées : %s', (s) => controler([s]));

it('les deux cotes du logement entier y sont, au large du balcon', () => {
  for (const s of [['Séjour', 'Balcon'], ['Séjour', 'Chambre', 'Balcon'], SIGNALEES[0], SIGNALEES[1]]) {
    expect([s.join(), feuille(s).mots.filter(estTotale).length]).toEqual([s.join(), s.length > 1 ? 2 : 0]);
  }
});

it('le balcon à chaque rang de la suite', () => {
  const autres = ['Séjour', 'Chambre', 'Cuisine', 'Salle de bains', 'WC', 'Placard'];
  controler(autres.slice(1).map((_, i) => [...autres.slice(0, i + 1), 'Balcon', ...autres.slice(i + 1)]));
});

it('trente suites au hasard, un balcon ou deux dedans', () => {
  const h = hasard(20270102);
  const noms = MODELES_DE_PIECE.map((m) => m.nom);
  controler(
    Array.from({ length: 30 }, () => {
      const s = ['Séjour', ...Array.from({ length: 1 + Math.floor(h() * 6) }, () => noms[Math.floor(h() * noms.length)])];
      s.splice(1 + Math.floor(h() * s.length), 0, 'Balcon');
      return s;
    }),
  );
});
