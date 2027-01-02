/**
 * LE SCAN TRANCHE SEUL — consigne du patron, 31/12/2026 : « si rien de détecté
 * autour d'une fenêtre, ça doit être sûrement qu'il n'y a rien à détecter si le
 * scan a bien fait son travail ».
 *
 * « Regardé, rien » et « pas regardé » ne se confondent jamais ; un coffre se
 * pose sans rien demander ; un doute ne dessine rien ; une seule question reste
 * possible, la boîte de 30 à 50 cm au ras de la baie et de sa largeur.
 */
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(async () => undefined),
  removeItem: jest.fn(async () => undefined),
}));

import type { AbordsDeBaie, HautDeBaie, ScanResult, SurfaceData } from 'react-native-room-scan';
import { COFFRES_LUS, coffresADemander } from '../src/geometry/coffreLidar';
import { avecLesHautsLus, lireLeHaut, trancher, type HautLu } from '../src/geometry/hautDeBaie';
import { bilanDesReliefs, phrasesDesMesures } from '../src/geometry/reliefs';
import { useScanStore } from '../src/store/scanStore';
import { balayer, CONDITIONS, filmerLaBaie, hasard, MISES_EN_SCENE, NUS, PIEGES, tirer, type Famille } from '../tools/epreuves/scenesDuScan';

// Ces épreuves jugent deux lectures livrées éteintes, voir `coffreeteint`.
Object.assign(COFFRES_LUS, { poser: true, parLaBaie: true, parLaCarte: true });

const st = () => useScanStore.getState();
const idDe = (court: string) =>
  `00000000-0000-4000-8000-${[...court].map((x) => x.charCodeAt(0).toString(16)).join('').padEnd(12, '0').slice(0, 12)}`;
const lire = (f: Famille, n: number, condition: string, graine = 5) => {
  const h = hasard(graine);
  return Array.from({ length: n }, (_, i) => {
    const s = tirer(f, h, i % 3 === 2);
    const r = balayer(s, 'profondeur', h, CONDITIONS[condition]);
    return { s, r, l: lireLeHaut(r.points, r.largeur) };
  });
};
const compter = (x: { l: HautLu }[], etat: HautLu['etat']) => x.filter((y) => y.l.etat === etat).length;

describe('le lecteur, sur des fenêtres simulées', () => {
  it('deux secondes devant la fenêtre : les coffres se posent, à leur place', () => {
    const x = lire('coffre', 20, 'scan court');
    expect(compter(x, 'coffre')).toBeGreaterThanOrEqual(13);
    for (const { s, l } of x) if (l.coffre) expect(Math.abs(l.coffre.avance - s.boites[0].w[1])).toBeLessThan(0.015);
  });
  it.each(PIEGES)('%s : jamais un coffre', (f) => {
    expect(compter(lire(f, 6, 'bon scan'), 'coffre')).toBe(0);
  });
  it('un mur nu regardé est « rien », jamais un doute', () => {
    expect(compter(lire('murNu', 8, 'bon scan'), 'rien')).toBe(8);
  });
  it('le haut jamais visé : « pas regardé », coffre ou non — jamais « rien »', () => {
    for (const f of ['coffre', 'murNu'] as Famille[]) expect(compter(lire(f, 8, 'haut jamais visé'), 'pasRegarde')).toBe(8);
  });
  it('le dessous illisible : un doute, pas un coffre', () => {
    expect(compter(lire('coffre', 8, 'dessous illisible'), 'coffre')).toBe(0);
  });
  it('la boîte profonde de la largeur de la baie se demande ; le meuble haut qui la déborde, non', () => {
    const demandes = (f: Famille) => lire(f, 10, 'bon scan').filter((x) => x.l.raison === 'profond' && x.l.etat === 'doute');
    expect(demandes('coffreProfond').length).toBeGreaterThanOrEqual(4);
    expect(demandes('meubleProfond')).toHaveLength(0);
  });
});

describe('les mises en scène du contre-expert, par une caméra simulée', () => {
  const filme = (nom: string, n: number, vue: Parameters<typeof filmerLaBaie>[2] = {}, graine = 7) => {
    const h = hasard(graine);
    return Array.from({ length: n }, (_, i) => {
      const s = MISES_EN_SCENE[nom].faire(h, i);
      const r = filmerLaBaie(s, h, { images: 12, ...vue });
      return { s, r, l: lireLeHaut(r.points, r.largeur) };
    });
  };
  it('une poutre qui déborde la baie de 30 cm : un doute, jamais un coffre', () => {
    const x = filme('poutre qui déborde', 5);
    expect(compter(x, 'coffre')).toBe(0);
    expect(x.some((y) => y.l.etat === 'doute' && y.l.raison === 'deborde')).toBe(true);
  });
  it('des rideaux ouverts à côté du coffre ne l’allongent pas', () => {
    const x = filme('coffre, rideaux ouverts', 5).filter((y) => y.l.etat === 'coffre');
    expect(x.length).toBeGreaterThanOrEqual(3);
    for (const { l, r } of x) expect(Math.max(-l.coffre!.gauche, l.coffre!.droite) - r.largeur / 2).toBeLessThan(0.2);
  });
  it('la fenêtre au ras du plafond : rien, et on sait pourquoi', () => {
    for (const { l } of filme('fenêtre jusqu’au plafond', 4)) expect([l.etat, l.raison]).toEqual(['rien', 'plafond']);
    for (const { l } of filme('coffre jusqu’au plafond', 4)) expect(l.raison).not.toBe('plafond');
  });
});

/** Un relevé dont le suivi a glissé entre deux passages : la face en double, le dessous bien là. */
it('une face qui ondule avec un dessous est un doute ; sans dessous, un rideau : rien', () => {
  const h = hasard(9);
  const de = (dessous: boolean) => {
    const p: [number, number, number][] = [];
    for (let i = 0; i < 5000; i++) {
      const [u, v] = [h.entre(-1.3, 1.3), h.entre(-0.55, 0.75)];
      if (Math.abs(u) < 0.6 && v < 0) continue;
      const coffre = Math.abs(u) < 0.64 && v > 0 && v < 0.24;
      p.push([u, v, (coffre ? 0.15 + ((i % 3) - 1) * 0.022 : 0) + h.bruit(0.003)]);
    }
    if (dessous) for (let i = 0; i < 400; i++) p.push([h.entre(-0.64, 0.64), h.bruit(0.004), h.entre(0, 0.15)]);
    const l = lireLeHaut(p, 1.2);
    return [l.etat, l.raison];
  };
  expect(de(true)).toEqual(['doute', 'plis']);
  expect(de(false)).toEqual(['rien', 'plis']);
});

describe('les deux matières, croisées', () => {
  const coffre: HautLu = { etat: 'coffre', vu: 1, coffre: { avance: 0.15, bas: 0, haut: 0.24, gauche: -0.6, droite: 0.6 } };
  const de = (etat: HautLu['etat'], raison?: HautLu['raison']): HautLu => ({ etat, raison, vu: 0.9 });
  it.each([
    ['la profondeur suffit', coffre, null, 'coffre', undefined],
    ['le maillage confirme', coffre, coffre, 'coffre', true],
    ['le dessous manquait, le maillage l’a', de('doute', 'sansDessous'), coffre, 'coffre', true],
    ['le maillage seul ne pose rien', de('pasRegarde'), coffre, 'doute', undefined],
    ['il ne contredit pas la profondeur', de('rien', 'plis'), coffre, 'rien', false],
    ['aplati, il ne conclut jamais « rien »', de('pasRegarde'), de('rien'), 'pasRegarde', undefined],
  ])('%s', (_, p, m, etat, accord) => {
    const t = trancher(p as HautLu, m as HautLu | null);
    expect([t.etat, t.accord]).toEqual([etat, accord]);
  });
});

// ------------------------------------------------- jusqu'au plan

const surface = (id: string, type: string, [ax, az, bx, bz]: number[], h = 2.5, yc = 0): SurfaceData => {
  const L = Math.hypot(bx - ax, bz - az);
  const [ux, uz] = [(bx - ax) / L, (bz - az) / L];
  return { id: idDe(id), type, length: L, height: h, confidence: 'high', category: type,
    transform: [ux, 0, uz, 0, 0, 1, 0, 0, -uz, 0, ux, 0, (ax + bx) / 2, yc, (az + bz) / 2, 1] } as unknown as SurfaceData;
};
const REGARD = { champ: 12, pres: 12, lent: 10, lus: 5000, faibles: 40 };
/** Les points d'une boîte (ou d'un mur nu) au-dessus d'une baie de 1,20 m, comme le natif les rend. */
const points = (boite: [avance: number, haut: number] | null, jusque = 0.7) => {
  const h = hasard(3);
  const out: number[] = [];
  const mm = (...x: number[]) => out.push(...x.map((y) => Math.round((y + h.bruit(0.004)) * 1000)));
  for (let i = 0; i < 6000; i++) {
    const [u, v] = [h.entre(-1.3, 1.3), h.entre(-0.55, 0.75)];
    if (v > jusque || (Math.abs(u) < 0.6 && v < 0)) continue;
    mm(u, v, boite && Math.abs(u) < 0.64 && v < boite[1] ? boite[0] : 0);
  }
  if (boite) for (let i = 0; i < 300; i++) mm(h.entre(-0.64, 0.64), 0, h.entre(0, boite[0]));
  return out;
};
const abord = (profondeur: number[], regard: Partial<AbordsDeBaie['regard']> = {}): AbordsDeBaie => ({ profondeur, maillage: [], regard: { ...REGARD, ...regard } });
const ABORDS = {
  f0: abord(points([0.15, 0.24])),
  f1: abord(points(null)),
  f2: abord([], { champ: 0, pres: 0, lent: 0, lus: 0 }),
  f3: abord(points([0.38, 0.32])),
};
const releve = (abords: Record<string, AbordsDeBaie> = ABORDS): ScanResult => ({
  modelPath: '', passages: 1, objects: [],
  surfaces: [
    ...[[0, 0, 8, 0], [8, 0, 8, 3], [8, 3, 0, 3], [0, 3, 0, 0]].map((m, i) => surface(`m${i}`, 'wall', m)),
    ...[0, 1, 2, 3].map((i) => surface(`f${i}`, 'window', [0.5 + 1.9 * i, 0, 1.7 + 1.9 * i, 0], 1.2, 0.2)),
  ],
  abords: Object.fromEntries(Object.entries(abords).map(([k, v]) => [idDe(k), v])),
}) as unknown as ScanResult;
const baie = (id: string) => st().openings.find((o) => o.id === idDe(id))!;

describe('du relevé au plan', () => {
  beforeEach(() => {
    st().reset();
    useScanStore.setState({ walls: [], openings: [], objects: [], rooms: [], fixtures: [], ceiling: [], saves: [], niveauCourant: 0 } as never);
  });

  it('les points s’arrêtent à l’arrivée ; les conclusions restent', () => {
    const r = avecLesHautsLus(releve());
    expect(r.abords).toBeUndefined();
    expect(Object.values(r.hauts!).map((x) => x.etat)).toEqual(['coffre', 'rien', 'pasRegarde', 'doute']);
    expect(JSON.stringify(r).length).toBeLessThan(6000);
  });

  it('des points moyens ne posent pas un coffre seuls ; confirmés par le maillage, si', () => {
    const r = releve();
    const f0 = r.abords![idDe('f0')];
    const seuls = { ...f0, profondeur: [], moyens: f0.profondeur, maillage: [] };
    const lire = (a: typeof f0) => avecLesHautsLus({ ...r, abords: { [idDe('f0')]: a } }).hauts![idDe('f0')];
    expect(lire(seuls)).toMatchObject({ etat: 'doute', raison: 'moyens' });
    expect(lire(seuls).coffre).toBeUndefined();
    expect(lire({ ...seuls, maillage: f0.profondeur })).toMatchObject({ etat: 'coffre', accord: true });
    // Des points sûrs : les moyens ne changent rien.
    expect(lire({ ...f0, moyens: f0.profondeur.map((x) => x + 200) })).toEqual(lire(f0));
  });

  it('quatre fenêtres, quatre états, et une seule question', () => {
    st().finalize(avecLesHautsLus(releve()));
    expect(baie('f0')).toMatchObject({ hautVu: 'coffre' });
    expect(baie('f0').coffreSaillie).toBeCloseTo(0.15, 2);
    expect(baie('f0').coffre).toBeCloseTo(0.24, 1);
    expect(baie('f1')).toMatchObject({ hautVu: 'rien' });
    expect(baie('f2')).toMatchObject({ hautVu: 'pasRegarde' });
    for (const id of ['f1', 'f2', 'f3']) expect([baie(id).coffre, baie(id).coffreSaillie]).toEqual([undefined, undefined]);
    expect(coffresADemander(st().openings).map((o) => o.id)).toEqual([idDe('f3')]);
  });

  it('éteint (`COFFRES_LUS`) : aucune boîte, aucune question ; l’indice qu’il y a un coffre reste', () => {
    COFFRES_LUS.poser = false;
    try { st().finalize(avecLesHautsLus(releve())); } finally { COFFRES_LUS.poser = true; }
    expect(baie('f0')).toMatchObject({ hautVu: 'coffre' });
    for (const id of ['f0', 'f1', 'f2', 'f3']) expect([baie(id).coffre, baie(id).coffreSaillie]).toEqual([undefined, undefined]);
    expect(coffresADemander(st().openings)).toEqual([]);
  });

  it('« Oui » pose la boîte profonde, et se défait ; « Non » se retient', () => {
    st().finalize(avecLesHautsLus(releve()));
    st().repondreCoffre(idDe('f3'), true);
    expect(baie('f3').coffreSaillie).toBeCloseTo(0.38, 2);
    st().undo();
    expect(baie('f3').coffre).toBeUndefined();
    st().repondreCoffre(idDe('f3'), false);
    expect(baie('f3').coffreRefuse).toBe(true);
    expect(coffresADemander(st().openings)).toEqual([]);
  });

  it('retiré à la main, il ne se redemande pas', () => {
    st().finalize(avecLesHautsLus(releve()));
    st().toggleCoffre(idDe('f0'));
    expect(baie('f0')).toMatchObject({ coffreRefuse: true });
    expect(baie('f0').coffre).toBeUndefined();
  });

  it('le diagnostic compte les quatre états, dit pourquoi, et n’emporte aucune place', () => {
    const b = bilanDesReliefs(avecLesHautsLus(releve()));
    expect(b.hauts).toMatchObject({ coffre: 1, rien: 1, pasRegarde: 1, doute: 1, raisons: { horsChamp: 1, profond: 1 } });
    expect(phrasesDesMesures(undefined, b)).toEqual([
      'Haut de 4 baies : 1 coffre · 1 regardée, rien · 1 avancée non posée (plus de 30 cm) · 1 pas regardée (jamais dans l’image)',
    ]);
    expect(JSON.stringify(b)).not.toMatch(/gauche|droite|"bas"|"haut"/);
    // De quoi régler le lecteur sur le premier vrai relevé.
    const m = b.hauts!.mesures[0];
    expect(Math.abs(m.avance! - 150)).toBeLessThan(4);
    expect([m.tremble! < 12, Math.abs(m.hauteur! - 240) < 20, m.deborde! < 80, m.marche! < 30]).toEqual([true, true, true, true]);
  });

  it.each([
    [{ champ: 0, pres: 0, lent: 0 }, 'horsChamp'],
    [{ pres: 0, lent: 0 }, 'loin'],
    [{ lent: 0 }, 'vite'],
    [{}, 'sansPoint'],
  ])('pas regardé, et pourquoi : %j → %s', (regard, raison) => {
    const h = avecLesHautsLus(releve({ f1: abord([], regard) })).hauts!;
    expect(h[idDe('f1')]).toMatchObject({ etat: 'pasRegarde', raison });
    // Une baie sans abord : le natif ne savait pas de quel côté est la pièce.
    expect(h[idDe('f0')] as HautDeBaie).toMatchObject({ etat: 'pasRegarde', raison: 'cote' });
  });

  it('un meuble haut que RoomPlan a vu là : ce n’est pas un coffre, et rien ne se demande', () => {
    const meuble = (x: number) => ({ id: 'o', category: 'storage', width: 1.3, height: 0.4, depth: 0.35, transform: [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, x, 1, 0.18, 1] });
    const hauts = (x: number) => Object.values(avecLesHautsLus({ ...releve(), objects: [meuble(x)] } as unknown as ScanResult).hauts!).map((h) => h.etat);
    expect(hauts(1.1)).toEqual(['rien', 'rien', 'pasRegarde', 'doute']);
    expect(hauts(6.8)).toEqual(['coffre', 'rien', 'pasRegarde', 'rien']);
    expect(hauts(4)).toEqual(['coffre', 'rien', 'pasRegarde', 'doute']);
  });

  it('un relevé d’avant passe comme avant', () => {
    const r = { ...releve() };
    delete r.abords;
    expect(avecLesHautsLus(r)).toBe(r);
  });
});

/*
  LE TABLEAU DE `docs/qualite/scan.md`, à refaire sur d'autres tirages :
  MESURER=1 GRAINES=601,602 npx jest --runTestsByPath __tests__/hautdebaie.test.ts -t tableau
  (deux à trois minutes par condition).
*/
if (process.env.MESURER) {
  it.each(Object.keys(CONDITIONS))('tableau — %s', (condition) => {
    const n: Record<string, number> = {};
    const noter = (c: string) => { n[c] = (n[c] ?? 0) + 1; };
    for (const g of (process.env.GRAINES ?? '601').split(',').map(Number)) {
      const lots: [Famille, number][] = [['coffre', 40], ['coffreProfond', 14], ['meubleProfond', 14], ...PIEGES.map((f) => [f, 14] as [Famille, number]), ...NUS.map((f) => [f, 10] as [Famille, number])];
      for (const [f, combien] of lots) {
        const h = hasard(g * 100 + f.length);
        for (let i = 0; i < combien; i++) {
          const s = tirer(f, h, i % 3 === 2);
          const de = (m: 'profondeur' | 'fin') => { const r = balayer(s, m, h, CONDITIONS[condition]); return lireLeHaut(r.points, r.largeur); };
          const p = de('profondeur');
          const groupe = f === 'coffre' ? (s.boites[0].w[1] < 0.12 ? 'coffre de moins de 12 cm' : 'coffre de 12 cm et plus')
            : PIEGES.includes(f) ? 'piège' : NUS.includes(f) ? 'mur nu' : f;
          const mot = (l: HautLu) => (l.etat === 'doute' && l.raison === 'profond' ? 'QUESTION' : l.etat);
          noter(`profondeur · ${groupe} · ${mot(p)}`);
          noter(`avec un maillage fin · ${groupe} · ${mot(trancher(p, de('fin')))}`);
        }
      }
    }
    console.log(`${condition}\n${Object.entries(n).sort().map((e) => e.join(' : ')).join('\n')}`);
  }, 900000);
}
