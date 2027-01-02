/**
 * AUCUN FAUX MUR, AUCUN TROU, AUCUN MEUBLE DEHORS — une armoire cache un angle,
 * et le plan doit tenir quand même : à l'arrivée du scan, puis après chaque
 * geste. Les pièces sont tirées au hasard (`tools/epreuves/pieceMasquee`).
 *
 * Le grand tableau, sur des milliers de pièces :
 *   PIECES=150 GRAINE=20000 SORTIE=tableau.txt npx jest piecemasquee -t tableau
 */
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(async () => undefined),
  removeItem: jest.fn(async () => undefined),
}));
import type { HautDeMur, ObjectData, ScanResult, SurfaceData } from 'react-native-room-scan';
import { clampFootprint, empriseAuPlan, facesDesMurs, roomParts, segLength, toFootprint } from '../src/geometry/floorplan';
import { faceVue } from '../src/geometry/murEtMeuble';
import { useScanStore } from '../src/store/scanStore';
import { FAMILLES, FAUTES, jugerLaPiece, tirer, type PlanFini, type Releve } from '../tools/epreuves/pieceMasquee';
import { hasard } from '../tools/epreuves/scenesDuScan';

const st = () => useScanStore.getState();
const vide = () => useScanStore.setState({ walls: [], openings: [], objects: [], rooms: [], fixtures: [], ceiling: [], saves: [], currentSaveId: null, niveauCourant: 0 } as never);
const lePlan = (): PlanFini => {
  const { walls, objects, rooms } = st();
  const parts = roomParts(walls, rooms as never);
  const sienne = (o: ObjectData) => parts.find((p) => p.roomId === o.roomId);
  // Le plan le recale contre les murs de sa pièce ; la 3D, contre tous.
  const dessin = new Map(objects.map((o) => {
    const p = sienne(o);
    return [o.id, p ? [empriseAuPlan(o, p, facesDesMurs(walls)), clampFootprint(toFootprint(o), walls, p.labelAt, undefined, undefined, undefined, p.surface?.pts)] : []];
  }));
  return { walls, objects, dessin, faces: facesDesMurs(walls), pieces: parts.flatMap((p) => (p.surface?.exact ? [p.surface.nu ?? p.surface.pts] : [])) } as unknown as PlanFini;
};
const arrive = (r: ScanResult) => {
  vide();
  st().finalize(r);
  return lePlan();
};
const NOMS = Object.keys(FAMILLES);
const N = Number(process.env.PIECES ?? 6);
const DEPART = Number(process.env.GRAINE ?? 1000);
/** Un relevé plus mauvais : BRUIT='{"coupes":1,"flanc":0.6}'. */
const BRUIT = JSON.parse(process.env.BRUIT ?? '{}');

it('tableau : pièce fermée, aucun faux mur, aucun vrai mur perdu, tout meuble dedans', () => {
  const lignes: string[] = [];
  const fausses: string[] = [];
  let tout = 0;
  NOMS.forEach((f, k) => {
    const compte = Object.fromEntries(FAUTES.map((x) => [x, 0]));
    let [justes, sansPreuve] = [0, 0];
    const ex: string[] = [];
    for (let i = 0; i < N; i++) {
      const graine = DEPART + 100000 * k + i;
      const r: Releve = tirer(f, hasard(graine), BRUIT);
      const j = jugerLaPiece(r, arrive(r.releve));
      if (j.fautes.size === 0) justes++;
      else {
        // Un flanc dont l'iPhone n'a pas vu le haut : le doute ne retire pas un mur.
        if (r.sansPreuve) sansPreuve++;
        else fausses.push(`${graine} ${f} : ${j.dit.join(' | ')}`);
        ex.push(`     ${graine}${r.sansPreuve ? ' (sans preuve)' : ''} ${j.dit.join(' | ')}`);
      }
      for (const x of j.fautes) compte[x]++;
    }
    tout += justes;
    lignes.push(`${String(justes).padStart(4)}/${N} ${f.padEnd(52)} ${FAUTES.filter((x) => compte[x]).map((x) => `${x} ${compte[x]}`).join(', ')}${sansPreuve ? ` [sans preuve ${sansPreuve}]` : ''}`, ...ex.slice(0, Number(process.env.EX ?? 2)));
  });
  if (process.env.SORTIE) require('fs').writeFileSync(process.env.SORTIE, `${tout}/${N * NOMS.length}\n${lignes.join('\n')}\n`);
  else expect(fausses).toEqual([]);
}, 900000);

// --------------------------------------------------- une chambre, à la main

type Pt2 = [number, number];
const uuid = (k: number) => `a0000000-0000-4000-8000-${String(k).padStart(12, '0')}`;
const mur = (k: number, a: Pt2, b: Pt2, height = 2.5): SurfaceData => {
  const L = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const u = [(b[0] - a[0]) / L, (b[1] - a[1]) / L];
  return { id: uuid(k), type: 'wall', category: 'wall', confidence: 'high', length: L, height, transform: [u[0], 0, u[1], 0, 0, 1, 0, 0, -u[1], 0, u[0], 0, (a[0] + b[0]) / 2, height / 2, (a[1] + b[1]) / 2, 1] } as unknown as SurfaceData;
};
const meuble = (k: number, category: string, x: number, z: number, width: number, depth: number, height: number): ObjectData =>
  ({ id: uuid(50 + k), category, confidence: 'high', width, depth, height, transform: [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, x, height / 2, z, 1] }) as unknown as ObjectData;
const haut = (k: number, longueur: number, tranches: number[]): HautDeMur => ({ mur: uuid(k), longueur, cote: 1, etat: 'pasRegarde', tranches }) as unknown as HautDeMur;
const VU = [1, 1, 1, 1, 1, 1, 1];
/** Rien au-dessus de 2,10 m : on voit la cloison d'en face, pas une surface ici. */
const JUSQU_AU_MEUBLE = [0, 0, 0, 0.1, 1, 1, 1];

/**
 * Une chambre de 2,90 sur 3,90. Le mur de la porte s'arrête à x = 1,10 ; au-delà,
 * une niche de 32 cm, qu'une armoire de 2,10 m remplit. L'iPhone n'a vu ni le fond
 * de la niche près de l'angle, ni son côté. `joue` : ce que le haut du bout de mur
 * de 34 cm montre, contre le flanc de l'armoire.
 */
const chambre = (joue: number[] | undefined): ScanResult =>
  ({
    modelPath: '', passages: 1,
    surfaces: [mur(1, [0, 0], [1.1, 0]), mur(2, [1.36, 0.32], [2.9, 0.32]), mur(3, [2.9, 0.32], [2.9, -3.9]), mur(4, [2.9, -3.9], [0, -3.9]), mur(5, [0, -3.9], [0, 0]), mur(6, [1.1, -0.01], [1.1, -0.35])],
    objects: [meuble(1, 'storage', 1.99, 0.01, 1.86, 0.62, 2.1), meuble(2, 'bed', 1.5, -2.88, 1.4, 1.98, 0.5), meuble(3, 'table', 0.36, -2, 0.7, 1.1, 0.74)],
    ...(joue ? { hautsDesMurs: [haut(6, 0.34, joue)] } : {}),
  }) as unknown as ScanResult;
const leMur = (k: number) => st().walls.filter((w) => w.id.startsWith(uuid(k)));
const armoire = () => st().objects.find((o) => o.id === uuid(51))!;
const dansLaNiche = (gauche: number) => {
  const o = armoire();
  expect(o.transform[12] - o.width / 2).toBeGreaterThan(gauche - 0.01);
  expect(o.transform[12] + o.width / 2).toBeLessThan(2.91);
  expect(o.transform[14] + o.depth / 2).toBeLessThan(0.33);
  expect(o.width).toBeGreaterThan(1.68);
  for (const d of lePlan().dessin!.get(o.id)!) expect(Math.hypot(d.cx - o.transform[12], d.cz - o.transform[14])).toBeLessThan(0.01);
};

describe('une armoire dans une niche, son bord contre un bout de mur', () => {
  it('le mur vu au-dessus de l’armoire reste ; derrière elle, la niche se ferme d’équerre', () => {
    const p = arrive(chambre(VU));
    expect(p.pieces).toHaveLength(1);
    expect(leMur(6)).toHaveLength(1);
    // Le retour caché, à l'aplomb de la porte, et le fond jusqu'à lui.
    const cache = st().walls.filter((w) => /-[de]\d+$/.test(w.id));
    expect(cache).toHaveLength(1);
    expect(segLength(cache[0])).toBeCloseTo(0.32, 1);
    expect(Math.abs(cache[0].a.x - cache[0].b.x)).toBeLessThan(0.02);
    expect(segLength(leMur(2)[0])).toBeCloseTo(1.8, 1);
    expect(st().walls).toHaveLength(7);
    // La joue est une cloison : son épaisseur est du côté de l'armoire.
    dansLaNiche(1.16);
  });

  it('le flanc de l’armoire, que rien ne prolonge au-dessus d’elle, n’est pas un mur', () => {
    const p = arrive(chambre(JUSQU_AU_MEUBLE));
    expect(p.pieces).toHaveLength(1);
    expect(leMur(6)).toHaveLength(0);
    expect(st().walls).toHaveLength(6);
    dansLaNiche(1.1);
  });

  it('sans preuve, le mur reste : un vrai mur perdu coûte une pièce', () => {
    const p = arrive(chambre(undefined));
    expect(p.pieces).toHaveLength(1);
    expect(leMur(6)).toHaveLength(1);
  });

  it('à l’étage du dessus, et scannée une deuxième fois : la même pièce', () => {
    arrive(chambre(VU));
    st().finalizeEtage(chambre(VU), 1);
    const fermees = () => roomParts(st().walls, st().rooms as never).filter((p) => p.surface?.exact).length;
    expect(st().walls).toHaveLength(14);
    for (const n of [0, 1]) expect(st().walls.filter((w) => (w.niveau ?? 0) === n && /-[de]\d+/.test(w.id))).toHaveLength(1);
    expect(fermees()).toBe(2);
    arrive(chambre(VU));
    st().finalizeMerge({ ...chambre(VU), passages: 2 } as never);
    expect(st().walls).toHaveLength(7);
    expect(fermees()).toBe(1);
  });

  it('on ne pose pas de mur là où l’iPhone est passé', () => {
    const r = { ...chambre(VU), trajet: [1.5, -1, 1.3, 0.15, 0.9, 0.15] } as unknown as ScanResult;
    arrive(r);
    expect(st().walls.filter((w) => /-[de]\d+$/.test(w.id))).toHaveLength(0);
  });
});

describe('ce que l’app a complété se retouche, et ne se défait pas', () => {
  const caches = () => st().walls.filter((w) => /-[de]\d+$/.test(w.id));
  it('se déplace d’un geste, et s’annule d’un seul', () => {
    arrive(chambre(VU));
    const avant = JSON.stringify(st().walls);
    st().bougerLeMur(caches()[0].id, -0.1, 0);
    expect(JSON.stringify(st().walls)).not.toBe(avant);
    expect(lePlan().pieces).toHaveLength(1);
    st().undo();
    expect(JSON.stringify(st().walls)).toBe(avant);
  });
  it('retiré, il ne revient pas ; gardé, il reste après l’enregistrement et la relecture des pièces', () => {
    arrive(chambre(VU));
    const id = caches()[0].id;
    st().redetectRooms();
    expect(st().walls.some((w) => w.id === id)).toBe(true);
    st().commitCurrent();
    const saves = st().saves;
    st().openSave(saves[0].id);
    expect(st().walls.some((w) => w.id === id)).toBe(true);
    st().removeWall(id);
    expect(st().walls.some((w) => w.id === id)).toBe(false);
    st().commitCurrent();
    st().openSave(st().saves[0].id);
    st().redetectRooms();
    expect(st().walls.some((w) => w.id === id)).toBe(false);
  });
});

it('le haut d’un mur, tranche par tranche', () => {
  const points = (jusqua: number) =>
    Array.from({ length: 1400 }, (_, i) => ({ u: ((i * 37) % 100) / 100, v: -((i * 13) % 70) / 100, w: -((i * 13) % 70) / 100 > -jusqua ? 0.45 : 0.01, quoi: 1, moyen: false, loin: false }));
  const mur_ = faceVue(points(0) as never, 1)!;
  expect(Math.min(...mur_)).toBeGreaterThan(0.9);
  const flanc = faceVue(points(0.4) as never, 1)!;
  expect(Math.max(...flanc.slice(0, 4))).toBe(0);
  expect(Math.min(...flanc.slice(4))).toBeGreaterThan(0.9);
  expect(faceVue(points(0).slice(0, 50) as never, 1)).toBeUndefined();
});

// ------------------------------------------------------------ les gestes

describe('après un geste, aucun meuble dans un mur ni dehors', () => {
  const GESTES = ['flèche', 'quart de tour', 'taille', 'côté tiré', 'mur', 'épaisseur', 'copie'] as const;
  it.each(GESTES)('%s', (nom) => {
    const mauvais: string[] = [];
    NOMS.forEach((f, k) => {
      for (let i = 0; i < 2; i++) {
        const graine = 5000 + 100000 * k + i;
        const h = hasard(graine);
        const r = tirer(f, h);
        arrive(r.releve);
        const fautes = () => jugerLaPiece(r, lePlan()).dit.filter((d) => /^meubleDehors/.test(d));
        if (fautes().length || st().objects.length === 0) continue;
        const depart = useScanStore.getState();
        for (let n = 0; n < 3; n++) {
          useScanStore.setState(depart, true);
          const o = st().objects[Math.floor(h.nu() * st().objects.length)];
          const w = st().walls[Math.floor(h.nu() * st().walls.length)];
          const [L, d] = [segLength(w), h.entre(-0.2, 0.2)];
          const faire: Record<(typeof GESTES)[number], () => void> = {
            flèche: () => st().setObjectCenter(o.id, o.transform[12] + d / 2, o.transform[14] - d / 2),
            'quart de tour': () => st().rotateObject(o.id, 1),
            taille: () => st().resizeObject(o.id, o.width + h.entre(0.05, 0.5), o.depth),
            'côté tiré': () => { st().resizeObjectSide(o.id, (['largeur+', 'largeur-', 'profondeur+', 'profondeur-'] as const)[Math.floor(h.nu() * 4)], h.entre(0, 0.4)); },
            mur: () => st().bougerLeMur(w.id, (-(w.b.z - w.a.z) / L) * d, ((w.b.x - w.a.x) / L) * d),
            épaisseur: () => st().setEpaisseurDuMur(w.id, 0.2),
            copie: () => { st().dupliquerMeuble(o.id); },
          };
          faire[nom]();
          for (const x of fautes()) mauvais.push(`${graine}.${n} ${x}`);
        }
      }
    });
    expect(mauvais).toEqual([]);
  });

  it('élargie dans sa niche, l’armoire prend toute la place et s’arrête au mur', () => {
    arrive(chambre(VU));
    st().resizeObject(uuid(51), 2.6, 0.62);
    dansLaNiche(1.16);
  });
});
