/**
 * TOUTE PIÈCE ARRIVE AVEC SA PORTE, DANS TOUS LES CAS.
 *
 * Retour du patron (01/01/2027) : « sur le plan d'exemple, j'ai ajouté une
 * pièce de WC, on ne m'a pas demandé quelle porte je voulais, j'ai dû
 * l'installer moi-même ». Ici, le tableau entier : chaque pièce du tiroir ×
 * chaque plan × chaque chemin (rien de touché, chaque mur touché, glissée
 * partout), puis chaque porte du catalogue sur celle qu'elle a reçue.
 */
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(async () => undefined),
  removeItem: jest.fn(async () => undefined),
}));

import { useScanStore } from '../src/store/scanStore';
import { MODELES_DE_PIECE } from '../src/screens/result/AddRoomSheet';
import { ceQuElleA, motDeLaPiece } from '../src/ui/motDeLaPiece';
import { battantsDesPortes, dansLeBattant, meublesQuiBloquent } from '../src/geometry/passage';
import { placesLibres } from '../src/geometry/placeDePiece';
import { CATALOGUE, modeleDe } from '../src/geometry/modelesOuvertures';
import { niveauDe, pointOnSeg, segLength, solDesMurs, type WallSeg } from '../src/geometry/floorplan';
import { SNAPSHOT_OPENINGS, SNAPSHOT_ROOMS, SNAPSHOT_WALLS } from '../src/export/snapshotFixture';
import type { Pt } from '../src/geometry/floorplan';

const st = () => useScanStore.getState();
const PLANS: Record<string, () => void> = {
  vierge: () => st().commencerAuClavier(),
  exemple: () => st().ouvrirExemple(),
  Studio: () => st().ouvrirLogement('studio'),
  T2: () => st().ouvrirLogement('t2'),
  T3: () => st().ouvrirLogement('t3'),
  scanné: () => {
    st().reset();
    useScanStore.setState({ screen: 'result', walls: SNAPSHOT_WALLS, openings: SNAPSHOT_OPENINGS, objects: [], rooms: SNAPSHOT_ROOMS.map((r, i) => ({ ...r, name: i ? 'Chambre' : 'Séjour', floor: null })) as never });
  },
  'étage neuf': () => {
    st().ouvrirLogement('t2');
    st().allerAuNiveau(1);
  },
};
type Ou = { mur?: string | null; doigt?: Pt } | undefined;
const PORTES = CATALOGUE.filter((f) => f.famille === 'portes');

/** `TABLEAU=1` : les onze pièces, des lâchers serrés, et les nombres imprimés ; la suite de tous les jours en prend une part. */
const PAS = process.env.TABLEAU ? 1.5 : 3.7;

const garde = () => {
  const { walls, openings, rooms, fixtures, photos, objects } = st();
  return { walls, openings, rooms, fixtures, photos, objects };
};
/** Ce qui cloche dans la place d'une ouverture : hors de son mur, sur une voisine, devant une cloison. */
const defaut = (id: string): string | null => {
  const o = st().openings.find((x) => x.id === id)!;
  const l = segLength(o);
  const u = { x: (o.b.x - o.a.x) / l, z: (o.b.z - o.a.z) / l };
  const t = (p: Pt) => (p.x - o.a.x) * u.x + (p.z - o.a.z) * u.z;
  const hors = (p: Pt) => Math.abs((p.x - o.a.x) * u.z - (p.z - o.a.z) * u.x);
  const murs = st().walls.filter((w) => w.type === 'wall' && niveauDe(w) === niveauDe(o));
  const portee = (w: WallSeg) => hors(w.a) < 0.12 && hors(w.b) < 0.12 && Math.min(t(w.a), t(w.b)) < 0.01 && Math.max(t(w.a), t(w.b)) > l - 0.01;
  if (!murs.some(portee)) return 'dépasse de son mur';
  for (const w of murs) for (const p of [w.a, w.b]) if (hors(p) < 0.12 && t(p) > 0.02 && t(p) < l - 0.02 && Math.abs((w.b.x - w.a.x) * u.x + (w.b.z - w.a.z) * u.z) < 0.5 * segLength(w)) return 'une cloison y bute';
  for (const v of st().openings)
    if (v.id !== id && niveauDe(v) === niveauDe(o) && hors(v.a) < 0.12 && hors(v.b) < 0.12 && Math.min(l, Math.max(t(v.a), t(v.b))) - Math.max(0, Math.min(t(v.a), t(v.b))) > 0.01) return 'sur une autre ouverture';
  return null;
};

/** Ce que cette porte heurte, comme le bouclier du plan le compte : 2, dans sa course ; 1, derrière elle ; 0, rien. */
const gene = (porte: WallSeg): 0 | 1 | 2 => {
  const murs = st().walls.filter((w) => niveauDe(w) === niveauDe(porte));
  const meubles = st().objects.filter((o) => niveauDe(st().rooms.find((r) => r.id === o.roomId)) === niveauDe(porte));
  const battants = battantsDesPortes([porte], murs, st().rooms);
  const heurtes = meublesQuiBloquent(battants, meubles, solDesMurs(murs)).get(porte.id);
  if (!heurtes) return 0;
  return meubles.some((o) => heurtes.includes(o.id) && dansLeBattant(battants, porte.id, o)) ? 2 : 1;
};
/** Sur ce même mur, un autre sens, un autre côté ou une autre place où elle ne heurterait rien. */
const mieuxAilleurs = (o: WallSeg): string | null => {
  const ici = gene(o);
  const m = { x: (o.a.x + o.b.x) / 2, z: (o.a.z + o.b.z) / 2 };
  const w = st().walls.find((x) => x.type === 'wall' && niveauDe(x) === niveauDe(o) && pointOnSeg(m, x.a, x.b).dist < 0.05)!;
  const [L, l] = [segLength(w), segLength(o)];
  const en = (t: number): Pt => ({ x: w.a.x + ((w.b.x - w.a.x) * t) / L, z: w.a.z + ((w.b.z - w.a.z) * t) / L });
  const chez = st().rooms.filter((r) => r.wallIds?.includes(w.id)).map((r) => r.id);
  for (const [s, e] of placesLibres(w, { walls: st().walls, openings: st().openings.filter((x) => x.id !== o.id) }))
    for (let d = s; d <= e - l + 1e-9; d += 0.05)
      for (const pivot of ['a', 'b'] as const)
        for (const roomId of chez) if (gene({ ...o, a: en(d), b: en(d + l), pivot, roomId }) < ici) return `${d.toFixed(2)} ${pivot} ${roomId}`;
  return null;
};

describe.each(Object.keys(PLANS))('sur un plan : %s', (plan) => {
  it('chaque pièce, par chaque chemin, a sa porte ou le dit ; chaque porte du catalogue la remplace', () => {
    PLANS[plan]();
    const depart = garde();
    const murs = st().walls.filter((w) => w.type === 'wall' && niveauDe(w) === st().niveauCourant);
    const xs = murs.flatMap((w) => [w.a.x, w.b.x]);
    const zs = murs.flatMap((w) => [w.a.z, w.b.z]);
    const chemins: Ou[] = [undefined, ...murs.map((w) => ({ mur: w.id }))];
    if (murs.length > 0)
      for (let x = Math.min(...xs) - 1.5; x <= Math.max(...xs) + 1.5; x += PAS)
        for (let z = Math.min(...zs) - 1.5; z <= Math.max(...zs) + 1.5; z += PAS) chemins.push({ doigt: { x, z } });
    const vu: Record<string, number> = { poses: 0, avecPorte: 0, passageLibre: 0, sansPorte: 0, genees: 0, encombrees: 0, elargies: 0, murPlein: 0, changees: 0, bridees: 0 };
    const mal: string[] = [];
    for (const m of MODELES_DE_PIECE.filter((x) => process.env.TABLEAU || /^(Chambre|WC|Couloir|Garage)$/.test(x.nom)))
      for (const ou of chemins) {
        useScanStore.setState(depart);
        const id = st().poserUnePiece(m.largeur, m.profondeur, m.nom, ou);
        const cas = `${m.nom} ${JSON.stringify(ou ?? 'rien')}`;
        if (!id) {
          mal.push(`${cas} : rien de posé`);
          continue;
        }
        vu.poses++;
        const quoi = ceQuElleA(st(), id);
        const mot = motDeLaPiece(m.nom, quoi, { seule: st().rooms.length === 1 });
        if (!quoi.porte) {
          vu[quoi.entree ? 'passageLibre' : 'sansPorte']++;
          if (!quoi.entree) mal.push(`${cas} : ${mot}`);
          if (!/sans porte/.test(mot)) mal.push(`${cas} : sans porte, et le mot dit « ${mot} »`);
          continue;
        }
        vu.avecPorte++;
        const neuve = st().rooms.find((r) => r.id === id)!.baiesPosees?.some((b) => b.id === quoi.entree);
        if (neuve && defaut(quoi.entree!)) mal.push(`${cas} : porte ${defaut(quoi.entree!)}`);
const porte = st().openings.find((o) => o.id === quoi.entree)!;
        // Elle ne bat sur un meuble que si ce mur n'offre rien d'autre.
        if (neuve && gene(porte)) {
          vu[gene(porte) === 2 ? 'genees' : 'encombrees']++;
          const mieux = mieuxAilleurs(porte);
          if (mieux) mal.push(`${cas} : bat sur un meuble, et il y avait ${mieux}`);
        }
        const pose = garde();
        if (ou?.doigt) continue;
        // Élargie ensuite à la main, de quinze centimètres : elle grandit, ou le mur est plein.
        st().resizeOpening(quoi.entree!, 0.98);
        vu[segLength(st().openings.find((x) => x.id === quoi.entree)!) > 0.97 ? 'elargies' : 'murPlein']++;
        for (const f of PORTES) {
          useScanStore.setState(pose);
          const obtenue = st().choisirLaPorte(quoi.entree!, f.cle)!;
          const o = st().openings.find((x) => x.id === quoi.entree)!;
          vu.changees++;
          if (obtenue < f.largeur - 0.01) vu.bridees++;
          if (modeleDe(o, 0) !== f.cle && niveauDe(o) === 0) mal.push(`${cas} : ${f.cle} → ${modeleDe(o, 0)}`);
          if (Math.abs(segLength(o) - obtenue) > 1e-6 || obtenue < (st().adaptee?.id === o.id ? 0.63 - 1e-6 : 0.7)) mal.push(`${cas} : ${f.cle} à ${obtenue.toFixed(2)}`);
          if (neuve && defaut(o.id)) mal.push(`${cas} : ${f.cle} ${defaut(o.id)}`);
        }
      }
    if (process.env.TABLEAU) console.warn(plan, JSON.stringify(vu));
    expect([...new Set(mal)]).toEqual([]);
    expect(vu.sansPorte).toBe(0);
    expect(vu.avecPorte).toBeGreaterThan(0);
  });
});
