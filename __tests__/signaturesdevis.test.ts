/**
 * ON NE SIGNE PAS UNE PAGE SANS MONTANT.
 *
 * Quand le bas du devis ne tient plus, les signatures partent seules à la page
 * suivante : le client écrivait « bon pour accord » sur une feuille qui ne
 * disait ni le total, ni l'acompte. La page rappelle maintenant les deux,
 * au-dessus des cases. Et quand les signatures suivent le total sur la même
 * feuille, rien ne se répète.
 */
import { buildDevisPdf } from '../src/export/pdf';
import type { Devis, LigneDevis } from '../src/geometry/devis';
import { POSE_VIDE, vendreLeDevis } from '../src/geometry/mainDOeuvre';
import { GAMMES } from '../src/geometry/prix';

const latin1 = (b: Uint8Array) => {
  let s = '';
  for (let i = 0; i < b.length; i++) s += String.fromCharCode(b[i]);
  return s;
};
const E = String.fromCharCode(0x80);
const enEuros = (v: number) => {
  const [e, c] = v.toFixed(2).split('.');
  return `${e.replace(/\B(?=(\d{3})+(?!\d))/g, ' ')},${c} ${E}`;
};

/** Les mots de chaque page du devis, avec leur hauteur sur la feuille. */
const pagesDe = (nLignes: number, acompte: number, exclusions: string[] = []) => {
  const lignes: LigneDevis[] = Array.from({ length: nLignes }, (_, i) => ({
    famille: 'Prises',
    code: 'prise',
    libelle: `Prise ${i + 1}`,
    quantite: 1,
    unite: 'u',
    pu: 12,
    total: 12,
  }));
  const total = 12 * nLignes;
  const devis: Devis = {
    gamme: GAMMES[0].id,
    version: 'test',
    lignes,
    total,
    totalPublic: total,
    parFamille: [],
    sansPrix: [],
    exclusions,
    legende: [],
  };
  const prix = vendreLeDevis(devis, POSE_VIDE, { acompte });
  const src = latin1(
    buildDevisPdf({ numero: 'D-1', date: new Date(2026, 9, 16), chantier: 'Essai', client: 'Claire Martin', devis, prix }),
  );
  const pages = src
    .split('stream\n')
    .filter((_, i) => i % 2 === 1)
    .map((p) =>
      [...p.matchAll(/([-\d.]+) ([-\d.]+) T[dm] \(((?:[^()\\]|\\.)*)\) Tj/g)].map((m) => ({ y: +m[2], mot: m[3] })),
    );
  return { pages, totaux: prix.totaux };
};

const surSaPage = (acompte: number, exclusions?: string[]) =>
  Array.from({ length: 45 }, (_, i) => {
    const { pages, totaux } = pagesDe(i + 1, acompte, exclusions);
    const signatures = pages.findIndex((p) => p.some((m) => m.mot.startsWith('Bon pour accord')));
    const total = pages.findIndex((p) => p.some((m) => m.mot === 'Fournitures HT'));
    return { n: i + 1, page: pages[signatures], tous: pages.flat(), seules: signatures !== total, totaux };
  });

it('lit bien les deux cas : signatures seules, et signatures sous le total', () => {
  const cas = surSaPage(30);
  expect(cas.some((c) => c.seules)).toBe(true);
  expect(cas.some((c) => !c.seules)).toBe(true);
});

it('seules sur leur page, elles rappellent le total et l’acompte au-dessus des cases', () => {
  for (const { page, totaux } of surSaPage(30).filter((c) => c.seules)) {
    const cases = page.find((m) => m.mot.startsWith('Bon pour accord'))!;
    const total = page.find((m) => m.mot === enEuros(totaux.ttc));
    const acompte = page.find((m) => m.mot.startsWith('Acompte') && m.mot.includes(enEuros(totaux.acompte)));
    expect(page.some((m) => m.mot === 'TOTAL TTC')).toBe(true);
    expect(total!.y).toBeGreaterThan(cases.y + 10);
    expect(acompte!.y).toBeGreaterThan(cases.y + 10);
  }
});

it('sous le total, rien ne se répète', () => {
  for (const { tous } of surSaPage(30).filter((c) => !c.seules)) {
    expect(tous.filter((m) => m.mot === 'TOTAL TTC')).toHaveLength(1);
  }
});

it('sans acompte réglé, le rappel ne parle que du total', () => {
  for (const { page } of surSaPage(0).filter((c) => c.seules)) {
    expect(page.some((m) => m.mot === 'TOTAL TTC')).toBe(true);
    expect(page.some((m) => /acompte/i.test(m.mot))).toBe(false);
  }
});

it('des mentions si longues qu’elles changent de page : le rappel vient aussi', () => {
  // Le total sur une feuille, la fin des mentions et les signatures sur la suivante.
  const longues = Array.from({ length: 60 }, (_, i) => `Réserve numéro ${i + 1}.`);
  const cas = surSaPage(30, longues).filter((c) => c.seules);
  expect(cas.length).toBeGreaterThan(0);
  for (const { page } of cas) expect(page.some((m) => m.mot === 'TOTAL TTC')).toBe(true);
});
